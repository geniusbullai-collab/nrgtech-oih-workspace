// Offline harness for part 7 (WhatsApp through Twilio's WhatsApp sender). Self-contained: its own throwaway SQLite, mocked Twilio
// (Messages + Senders API), nothing leaves the machine. Covers: per-tenant connection (main account + subaccount), signature check,
// cross-tenant routing, 24-hour window, templates (pending / consent / marketing block / variables), STOP, status callbacks, the SMS-route
// guard, approvals of kind whatsapp (A1/F1), draft card, Today, export, Admin, and the Senders-API script against a mock server.
// Run: node scripts/test_whatsapp_local.mjs
import fs from "fs"; import os from "os"; import path from "path"; import crypto from "crypto"; import http from "http"; import { execFileSync } from "child_process";
import { DatabaseSync } from "node:sqlite"; import { pathToFileURL, fileURLToPath } from "url";
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, "..", "src", "worker.js");
let passes = 0, fails = 0;
const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 600)))); if (c) passes++; else fails++; };
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "nrg-wa-")), f = path.join(TMP, "w.mjs");
fs.writeFileSync(f, fs.readFileSync(SRC, "utf8") + "\nexport { agConnectionSave as __agConnectionSave, agApprovalSend as __agApprovalSend };\n");
const W = await import(pathToFileURL(f).href), worker = W.default;
const sqlite = new DatabaseSync(path.join(TMP, "d1.sqlite")); const plain = (o) => o ? Object.assign({}, o) : null;
const st = (sql, args) => ({ bind: (...a) => st(sql, a), first: async () => plain(sqlite.prepare(sql).get(...(args || []))) || null, all: async () => ({ results: sqlite.prepare(sql).all(...(args || [])).map(plain) }), run: async () => { const r = sqlite.prepare(sql).run(...(args || [])); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } }; } });
const db = { prepare: (sql) => st(sql, []), batch: async (l) => { const o = []; for (const s of l) o.push(await s.run()); return o; } };
const q = (sql, p) => sqlite.prepare(sql).all(...(p || [])), run = (sql, p) => sqlite.prepare(sql).run(...(p || []));
const MAIN = "AC" + "a".repeat(32), SUB = "AC" + "b".repeat(32), MAIN_TOK = "c".repeat(32), SUB_TOK = "d".repeat(32);
const sent = []; let twilioFail = 0;
globalThis.fetch = async function(input, init) {
  const url = typeof input === "string" ? input : input.url, json = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: { "content-type": "application/json" } });
  if (/api\.twilio\.com\/2010-04-01\/Accounts\/[^/]+\/Messages\.json$/.test(url)) {
    sent.push({ url, body: Object.fromEntries(new URLSearchParams(init.body)), auth: init.headers.Authorization });
    if (twilioFail) { const s = twilioFail; twilioFail = 0; return json({ message: "mock Twilio error", code: 63016 }, s); }
    return json({ sid: "SM" + crypto.randomBytes(16).toString("hex"), status: "queued" }, 201);
  }
  if (url.startsWith("https://api.anthropic.com/")) return json({ content: [{ type: "text", text: "ok" }], usage: { input_tokens: 1, output_tokens: 1 } });
  return json({ error: "harness: no mock for " + url }, 404);
};
const env = { DB: db, AG_TOKEN_KEY: "e".repeat(64), TWILIO_ACCOUNT_SID: MAIN, TWILIO_AUTH_TOKEN: MAIN_TOK, ANTHROPIC_API_KEY: "h" }, ctx = { waitUntil() {} };
async function req(p, o) {
  o = o || {}; const host = o.host || "app.nrgtech.ca";
  const r = await worker.fetch(new Request("https://" + host + p, { method: o.method || (o.json !== undefined || o.form !== undefined ? "POST" : "GET"), headers: Object.assign({ origin: "https://" + host }, o.json !== undefined ? { "content-type": "application/json" } : {}, o.form !== undefined ? { "content-type": "application/x-www-form-urlencoded" } : {}, o.cookie ? { cookie: o.cookie } : {}, o.headers || {}), body: o.json !== undefined ? JSON.stringify(o.json) : o.form }), env, ctx);
  const t = await r.text(); let d = null; try { d = JSON.parse(t); } catch (e) { d = null; } return { status: r.status, d, text: t, headers: r.headers };
}
const sig = (token, url, params) => { let data = url; Object.keys(params).sort().forEach((k) => { data += k + params[k]; }); return crypto.createHmac("sha1", token).update(data).digest("base64"); };
const twPost = (p, params, token) => req(p, { form: new URLSearchParams(params).toString(), headers: { origin: "", "x-twilio-signature": sig(token, "https://app.nrgtech.ca" + p, params) } });
await req("/api/health"); await req("/api/health");
const now = new Date().toISOString(), allowed = JSON.stringify({ allowed: true, plan: "internal", mls: true, checked_at: now }), sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
async function mkUser(email, name, tid, role) { run("INSERT INTO ag_users (email, name, segment, settings_json, created_at, tenant_id, role, access_json, brokerage, brokerage_address) VALUES (?,?,?,?,?,?,?,?,?,?)", [email, name, "solo", "{}", now, tid, role, allowed, "Harness Realty", "1 Wa St, Ottawa"]); const id = q("SELECT id FROM ag_users WHERE email = ?", [email])[0].id, tok = crypto.randomBytes(32).toString("hex"); run("INSERT INTO ag_sessions (token_hash, user_id, created_at, expires_at) VALUES (?,?,?,?)", [sha(tok), id, now, "2099-01-01T00:00:00Z"]); return { id, cookie: "ag_session=" + tok }; }
run("INSERT INTO ag_tenants (id, slug, name, segment, settings_json, created_at, updated_at) VALUES (701,'wa-a','Ottawa Ideal Homes (harness)','solo','{}',?,?)", [now, now]);
run("INSERT INTO ag_tenants (id, slug, name, segment, settings_json, created_at, updated_at) VALUES (702,'wa-b','Other Realty (harness)','solo','{}',?,?)", [now, now]);
const A = await mkUser("journey-test@nrgtech.ca", "Narges Harness", 701, "owner"), B = await mkUser("journey-wa-b@nrgtech.ca", "Bea Other", 702, "owner");
run("UPDATE ag_tenants SET owner_user_id = ? WHERE id = 701", [A.id]); run("UPDATE ag_tenants SET owner_user_id = ? WHERE id = 702", [B.id]);
await req("/api/showings", { cookie: A.cookie }); await req("/api/clients", { cookie: A.cookie }); await req("/api/whatsapp", { cookie: A.cookie });
const cl = (uid, name, phone, extra) => { run("INSERT INTO ag_clients (user_id, name, phone, kind, stage, consent_type, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)", [uid, name, phone, "buyer", "active", (extra || {}).consent || "express", now, now]); return q("SELECT max(id) AS id FROM ag_clients")[0].id; };
const sara = cl(A.id, "Sara Buyer", "613-555-0201"), mo = cl(A.id, "Mo None", "613-555-0202", { consent: "none" });
cl(A.id, "Office One", "613-555-0900"); cl(A.id, "Office Two", "613-555-0900");
const bClient = cl(B.id, "B Client", "613-555-0201"); // same number, other tenant

console.log("# Admin: per-tenant sender");
run("CREATE TABLE IF NOT EXISTS admin_users (id INTEGER PRIMARY KEY, username TEXT)"); run("CREATE TABLE IF NOT EXISTS admin_sessions (token TEXT, user_id INTEGER, created_at TEXT, expires_at TEXT)");
run("INSERT OR IGNORE INTO admin_users (id, username) VALUES (91, 'wa-harness')"); run("INSERT INTO admin_sessions (token, user_id, created_at, expires_at) VALUES ('wa-adm', 91, '2026-01-01T00:00:00Z', '2099-01-01T00:00:00Z')");
const adm = (tid, form) => req("/api/admin/agent/tenants/" + tid + "/whatsapp", { host: "nrgtech.ca", form: new URLSearchParams(form).toString(), headers: { cookie: "nrg_admin_session=wa-adm", origin: "https://nrgtech.ca" } });
let r = await adm(701, { number: "+1 343 459 4450", waba_id: "4771330069816906", display_name: "Ottawa Ideal Homes", status: "pending" });
ok(r.status === 303 && /pending Meta approval/.test(decodeURIComponent(r.headers.get("location") || "")), "OIH sender saved on the main account, pending", r.headers.get("location"));
r = await adm(702, { number: "+16135559999", account_sid: SUB, auth_token: SUB_TOK, status: "live", cs_oih_showing_follow_up: "HX" + "1".repeat(32) });
ok(r.status === 303 && /live, 1 of 8/.test(decodeURIComponent(r.headers.get("location"))), "tenant B on its own subaccount, live, one template approved");
r = await adm(702, { number: "+13434594450", status: "live" }); ok(/already the WhatsApp sender of tenant 701/.test(decodeURIComponent(r.headers.get("location"))), "one sender can't be on two tenants");
r = await adm(702, { number: "+16135559999", account_sid: "ACnope", status: "live" }); ok(/feed=error/.test(r.headers.get("location")), "bad account SID refused");
r = await req("/admin/customers", { host: "nrgtech.ca", headers: { cookie: "nrg_admin_session=wa-adm" } });
ok(r.status === 200 && /NRG Agent WhatsApp senders/.test(r.text) && /data-wa-status="pending"/.test(r.text) && /data-wa-status="live"/.test(r.text) && r.text.indexOf(SUB_TOK) < 0, "Admin card lists both senders with status; the token never appears");
r = await req("/api/connections", { cookie: A.cookie }); const wc = r.d.connections.find((c) => c.kind === "whatsapp");
ok(wc.status === "connected" && /pending Meta approval/.test(wc.account) && wc.managed === true, "More: WhatsApp shows 'pending Meta approval', staff-managed", wc);

console.log("# Inbound: signature, routing, filing");
const inParams = (from, to, body, sid, extra) => Object.assign({ MessageSid: sid, AccountSid: MAIN, From: "whatsapp:" + from, To: "whatsapp:" + to, Body: body, NumMedia: "0", ProfileName: "Sara on WA" }, extra || {});
r = await req("/api/whatsapp/twilio", { form: new URLSearchParams(inParams("+16135550201", "+13434594450", "hi", "SMw1")).toString(), headers: { origin: "" } });
ok(r.status === 403, "unsigned inbound: 403");
r = await twPost("/api/whatsapp/twilio", inParams("+16135550201", "+13434594450", "hi", "SMw1"), "f".repeat(32)); ok(r.status === 403, "wrong token: 403");
r = await twPost("/api/whatsapp/twilio", inParams("+16135550201", "+13434594450", "Is 18 Elm still available?", "SMw1"), MAIN_TOK);
let row = q("SELECT * FROM ag_wa WHERE id = 'SMw1'")[0];
ok(r.status === 200 && row && row.tenant_id === 701 && row.client_id === sara && row.direction === "in", "signed inbound filed to the one client with that number, on the right tenant", row);
r = await twPost("/api/whatsapp/twilio", inParams("+16135550201", "+13434594450", "Is 18 Elm still available?", "SMw1"), MAIN_TOK);
ok(q("SELECT COUNT(*) c FROM ag_wa WHERE id = 'SMw1'")[0].c === 1, "Twilio retry: filed once");
r = await twPost("/api/whatsapp/twilio", inParams("+16135550900", "+13434594450", "hello from the office line", "SMw2"), MAIN_TOK);
row = q("SELECT * FROM ag_wa WHERE id = 'SMw2'")[0];
ok(row && row.client_id === null && q("SELECT COUNT(*) c FROM ag_clients WHERE phone = '+16135550900'")[0].c === 0, "shared office number: not attached to either client, no new client", row);
r = await twPost("/api/whatsapp/twilio", inParams("+16135550333", "+13434594450", "Hi, I saw your listing", "SMw3"), MAIN_TOK);
row = q("SELECT w.client_id, c.name, c.source FROM ag_wa w JOIN ag_clients c ON c.id = w.client_id WHERE w.id = 'SMw3'")[0];
ok(row && row.name === "Sara on WA" && row.source === "whatsapp", "unknown number: a new lead named from the WhatsApp profile", row);
const bp = inParams("+16135550201", "+16135559999", "Hi B", "SMw4", { AccountSid: SUB });
r = await twPost("/api/whatsapp/twilio", bp, MAIN_TOK); ok(r.status === 403, "subaccount sender: the main token's signature is refused");
r = await twPost("/api/whatsapp/twilio", bp, SUB_TOK); row = q("SELECT * FROM ag_wa WHERE id = 'SMw4'")[0];
ok(r.status === 200 && row.tenant_id === 702 && row.client_id === bClient, "cross-tenant: same client number, B's sender → B's client only", row);
r = await twPost("/api/whatsapp/twilio", Object.assign({}, bp, { MessageSid: "SMw5", AccountSid: MAIN }), SUB_TOK); ok(r.status === 403, "AccountSid that isn't the sender's account: 403");

console.log("# Send: pending, window, templates, consent");
r = await req("/api/whatsapp/send", { cookie: A.cookie, json: { to: "613-555-0201", body: "Yes, Saturday works" } });
ok(r.status === 400 && r.d.code === "wa_pending" && sent.length === 0, "pending sender: nothing sent, plain message", r.d);
await adm(701, { number: "+13434594450", status: "live" });
r = await req("/api/whatsapp/send", { cookie: A.cookie, json: { reply_to: "SMw1", body: "Yes, Saturday works" } });
let m = sent.pop();
ok(r.d.ok && m.url.indexOf("/Accounts/" + MAIN + "/Messages.json") > 0 && m.body.From === "whatsapp:+13434594450" && m.body.To === "whatsapp:+16135550201" && m.body.Body === "Yes, Saturday works" && m.body.StatusCallback === "https://app.nrgtech.ca/api/whatsapp/status", "inside the 24-hour window: free-form reply on WhatsApp", { d: r.d, m });
ok(q("SELECT status FROM ag_wa WHERE id = 'SMw1'")[0].status === "done", "the inbound message leaves Today");
run("UPDATE ag_wa SET created_at = ? WHERE tenant_id = 701 AND direction = 'in'", [new Date(Date.now() - 25 * 3600e3).toISOString()]);
r = await req("/api/whatsapp/send", { cookie: A.cookie, json: { to: "613-555-0201", body: "Following up" } });
ok(r.status === 400 && r.d.code === "wa_window_closed" && /24 hours/.test(r.d.error) && /text or an email/.test(r.d.error) && sent.length === 0, "window closed: refused, explained, offers a template/text/email", r.d);
r = await req("/api/whatsapp/send", { cookie: A.cookie, json: { to: "613-555-0201", template: "oih_showing_follow_up", vars: ["Sara", "18 Elm St", "X12345678"] } });
ok(r.status === 400 && r.d.code === "wa_templates_pending" && /pending Meta's approval/.test(r.d.error), "no ContentSid yet: 'templates pending'", r.d);
await adm(701, { number: "+13434594450", status: "live", cs_oih_showing_follow_up: "HX" + "2".repeat(32), cs_oih_new_listing_match: "HX" + "3".repeat(32) });
r = await req("/api/whatsapp/send", { cookie: A.cookie, json: { to: "613-555-0201", template: "oih_showing_follow_up", vars: ["Sara", "18 Elm St", "X12345678"] } });
ok(r.status === 400 && r.d.code === "wa_no_consent", "approved template, no WhatsApp consent recorded: refused", r.d);
r = await req("/api/whatsapp/consent", { cookie: A.cookie, json: { client_id: sara, consent: "express", note: "Said yes at the showing" } }); ok(r.d.ok, "record WhatsApp consent");
r = await req("/api/whatsapp/send", { cookie: A.cookie, json: { to: "613-555-0201", template: "oih_showing_follow_up", vars: ["Sara", "18 Elm St"] } }); ok(r.status === 400 && /needs 3 values/.test(r.d.error), "template variables counted");
r = await req("/api/whatsapp/send", { cookie: A.cookie, json: { to: "613-555-0201", template: "oih_showing_follow_up", vars: ["Sara", "18 Elm St", "X12345678"] } });
m = sent.pop(); ok(r.d.ok && m.body.ContentSid === "HX" + "2".repeat(32) && JSON.parse(m.body.ContentVariables)["3"] === "X12345678" && !m.body.Body, "template sent via ContentSid + ContentVariables", m.body);
run("UPDATE ag_clients SET wa_consent = 'express' WHERE id = ?", [mo]);
r = await req("/api/whatsapp/send", { cookie: A.cookie, json: { to: "613-555-0202", template: "oih_new_listing_match", vars: ["Mo", "45 Birch", "X1"] } });
ok(r.status === 400 && r.d.code === "wa_marketing_blocked", "marketing template to a client whose consent is none: blocked", r.d);
r = await req("/api/whatsapp/send", { cookie: A.cookie, json: { to: "613-555-0202", template: "oih_showing_follow_up", vars: ["Mo", "45 Birch", "X1"] } }); ok(r.d.ok, "...a utility template still goes (WhatsApp consent recorded)"); sent.pop();

console.log("# STOP, status callbacks, SMS-route guard");
r = await twPost("/api/whatsapp/twilio", inParams("+16135550201", "+13434594450", "STOP", "SMstop1"), MAIN_TOK);
ok(q("SELECT wa_consent FROM ag_clients WHERE id = ?", [sara])[0].wa_consent === "none" && q("SELECT COUNT(*) c FROM ag_casl_optouts WHERE addr = 'wa:6135550201' AND channel = 'whatsapp'")[0].c === 1 && q("SELECT consent_type FROM ag_clients WHERE id = ?", [sara])[0].consent_type === "express", "STOP on WhatsApp: WhatsApp consent none + opt-out row; email/text consent untouched");
r = await req("/api/whatsapp/send", { cookie: A.cookie, json: { reply_to: "SMstop1", body: "ok" } }); ok(r.status === 400 && r.d.code === "wa_opted_out", "nothing goes after STOP, even inside the window", r.d);
r = await req("/api/whatsapp/consent", { cookie: A.cookie, json: { client_id: sara, consent: "express", note: "Asked to restart on the phone" } });
ok(q("SELECT COUNT(*) c FROM ag_casl_optouts WHERE addr = 'wa:6135550201'")[0].c === 0, "recording consent again clears the WhatsApp opt-out");
const outSid = q("SELECT id FROM ag_wa WHERE tenant_id = 701 AND direction = 'out' ORDER BY created_at DESC LIMIT 1")[0].id;
const sp = { MessageSid: outSid, MessageStatus: "delivered", AccountSid: MAIN, From: "whatsapp:+13434594450", To: "whatsapp:+16135550201" };
r = await req("/api/whatsapp/status", { form: new URLSearchParams(sp).toString(), headers: { origin: "" } }); ok(r.status === 403, "unsigned status callback: 403");
r = await twPost("/api/whatsapp/status", sp, MAIN_TOK); ok(r.status === 204 && q("SELECT status FROM ag_wa WHERE id = ?", [outSid])[0].status === "delivered", "signed status callback updates the message");
await W.__agConnectionSave(env, q("SELECT * FROM ag_tenants WHERE id = 701")[0], { id: null }, "twilio", { credentials: { sid: "PN1" }, account: "+13434594450", scopes: "sms", meta: { pretty: "(343) 459-4450" } });
const sp2 = { MessageSid: "SMviaSms", AccountSid: MAIN, From: "whatsapp:+16135550444", To: "whatsapp:+13434594450", Body: "Hi via the SMS webhook", NumMedia: "0" };
const smsBefore = q("SELECT COUNT(*) c FROM ag_sms")[0].c;
r = await twPost("/api/sms/twilio", sp2, MAIN_TOK);
ok(r.status === 200 && q("SELECT COUNT(*) c FROM ag_wa WHERE id = 'SMviaSms'")[0].c === 1 && q("SELECT COUNT(*) c FROM ag_sms")[0].c === smsBefore, "WhatsApp arriving on the SMS webhook is filed as WhatsApp, never as a text");

console.log("# Approvals, draft card, Today, export");
run("UPDATE ag_wa SET created_at = ? WHERE id = 'SMviaSms'", [new Date().toISOString()]);
const newbie = q("SELECT client_id FROM ag_wa WHERE id = 'SMviaSms'")[0].client_id;
run("INSERT INTO ag_approvals (user_id, kind, to_addr, body, client_id, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)", [A.id, "whatsapp", "+16135550444", "Thanks for the message!", newbie, "waiting", now, now]);
let aid = q("SELECT max(id) id FROM ag_approvals")[0].id, smsSends = sent.filter((x) => !/whatsapp:/.test(x.body.From || "")).length;
r = await req("/api/approvals/" + aid + "/send", { cookie: A.cookie, json: {} }); m = sent.pop();
ok(r.d.ok && m.body.From === "whatsapp:+13434594450" && q("SELECT status FROM ag_approvals WHERE id = ?", [aid])[0].status === "sent", "Today approval of kind whatsapp sends on WhatsApp (A1 → sent), never SMS", r.d);
r = await req("/api/approvals/" + aid + "/send", { cookie: A.cookie, json: {} }); ok(r.status === 400, "A1: a second tap is refused");
run("INSERT INTO ag_approvals (user_id, kind, to_addr, body, client_id, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)", [A.id, "whatsapp", "+16135550444", "Second", newbie, "waiting", now, now]); aid = q("SELECT max(id) id FROM ag_approvals")[0].id;
twilioFail = 400; r = await req("/api/approvals/" + aid + "/send", { cookie: A.cookie, json: {} });
ok(r.status === 502 && q("SELECT status FROM ag_approvals WHERE id = ?", [aid])[0].status === "waiting", "F1: Twilio 4xx = not sent, back to waiting", r.d);
twilioFail = 503; r = await req("/api/approvals/" + aid + "/send", { cookie: A.cookie, json: {} });
ok(q("SELECT status FROM ag_approvals WHERE id = ?", [aid])[0].status === "sending", "F1: Twilio 5xx = may have gone, stays 'sending' for the sweep");
r = await req("/api/tools/run", { cookie: A.cookie, json: { name: "draft_message", input: { channel: "whatsapp", to: "+16135550444", body: "Hi again" } } });
ok(r.d.ok && r.d.result.can_send === true && r.d.result.window_open === true, "draft_message whatsapp inside the window: Send-able card", r.d.result);
r = await req("/api/tools/run", { cookie: A.cookie, json: { name: "draft_message", input: { channel: "whatsapp", to: "+16135550202", body: "Hi Mo" } } });
ok(r.d.ok && r.d.result.can_send === false && /24 hours/.test(r.d.result.reply_rule) && /text or an email|templates/.test(r.d.result.reply_rule), "window closed: no Send, the assistant explains the 24-hour rule and offers alternatives", r.d.result);
r = await req("/api/today", { cookie: A.cookie });
ok(r.d.ok && Array.isArray(r.d.whatsapp) && r.d.whatsapp.some((w) => w.channel === "whatsapp" && w.id === "SMviaSms"), "Today lists WhatsApp messages, labelled");
r = await req("/api/account/export?format=zip", { cookie: A.cookie }); ok(r.status === 200 && r.headers.get("content-type") === "application/zip" && r.text.indexOf("whatsapp.csv") >= 0, "export includes whatsapp.csv");
r = await req("/app.js"); let bad = 0; try { new Function(r.text); } catch (e) { bad = 1; }
ok(!bad && /function waRow/.test(r.text) && /WhatsApp consent: /.test(r.text) && /api\/whatsapp\/send/.test(r.text), "app.js parses; WhatsApp row, consent control, draft send present");

console.log("# Senders-API script (mock Twilio, mock app)");
let updated = null;
const srv = http.createServer((rq, rs) => {
  let b = ""; rq.on("data", (c) => { b += c; }); rq.on("end", () => {
    const j = (o, s) => { rs.writeHead(s || 200, { "content-type": "application/json" }); rs.end(JSON.stringify(o)); };
    if (rq.url.startsWith("/app/api/whatsapp/")) { rs.writeHead(403); rs.end("forbidden"); return; }
    if (rq.headers.authorization !== "Basic " + Buffer.from(MAIN + ":" + MAIN_TOK).toString("base64")) return j({ message: "auth" }, 401);
    if (rq.method === "GET" && rq.url.startsWith("/senders?")) return j({ senders: [{ sid: "XE" + "9".repeat(32), sender_id: "whatsapp:+13434594450", status: "ONLINE", profile: { name: "Ottawa Ideal Homes" }, webhook: updated || { callback_url: null, status_callback_url: null } }], meta: {} });
    if (rq.method === "POST" && rq.url === "/senders/XE" + "9".repeat(32)) { updated = JSON.parse(b).webhook; return j({ sid: "XE" + "9".repeat(32) }); }
    j({ message: "no route " + rq.url }, 404);
  });
});
await new Promise((res) => srv.listen(0, "127.0.0.1", res)); const port = srv.address().port;
const senv = Object.assign({}, process.env, { TWILIO_SUB_ACCOUNT_SID: MAIN, TWILIO_SUB_AUTH_TOKEN: MAIN_TOK, NRG_SENDERS_API_BASE: "http://127.0.0.1:" + port + "/senders", NRG_APP_BASE: "http://127.0.0.1:" + port + "/app" });
const runPy = (a) => new Promise((res) => { import("child_process").then(({ execFile }) => execFile("python3", [path.join(HERE, "set_whatsapp_webhook.py")].concat(a), { env: senv }, (err, out) => res({ code: err ? err.code : 0, out: String(out) }))); });
let py = await runPy([]);
ok(py.code === 0 && /Dry run: nothing changed/.test(py.out) && updated === null && py.out.indexOf(MAIN_TOK) < 0, "script dry run: shows the sender, changes nothing, prints no secret", py.out.slice(0, 300));
py = await runPy(["--apply"]);
ok(py.code === 0 && /RESULT: OK/.test(py.out) && updated && updated.callback_url === "https://app.nrgtech.ca/api/whatsapp/twilio" && updated.status_callback_url === "https://app.nrgtech.ca/api/whatsapp/status" && py.out.indexOf(MAIN_TOK) < 0 && py.out.indexOf(MAIN) < 0, "script --apply: preflight, sets both URLs, reads them back; account SID masked", py.out.slice(-400));
srv.close();
console.log("\nWHATSAPP HARNESS: " + (fails ? "FAIL" : "ALL PASS") + " (" + passes + "/" + (passes + fails) + ")");
fs.rmSync(TMP, { recursive: true, force: true });
process.exit(fails ? 1 : 0);
