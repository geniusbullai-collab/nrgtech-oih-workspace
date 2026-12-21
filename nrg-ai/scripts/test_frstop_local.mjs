// Offline harness: B8 French opt-out words for texts (ONBOARD-B8, 2026-12-21). Self-contained like test_product_gaps_local.mjs:
// loads src/worker.js into Node with its own throwaway SQLite, Twilio mocked, signed inbound texts. Nothing leaves the machine.
// Run: node scripts/test_frstop_local.mjs
import fs from "fs"; import os from "os"; import path from "path"; import zlib from "zlib"; import crypto from "crypto";
import { DatabaseSync } from "node:sqlite"; import { pathToFileURL, fileURLToPath } from "url";
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, "..", "src", "worker.js");
let passes = 0, fails = 0;
const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 600)))); if (c) passes++; else fails++; };
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "nrg-gaps-"));
const EXPORTS = "\nexport { AG_WA_STOP_RE as __agWaStopRe, agApprovalSend as __agApprovalSend, agMimeBuild as __agMimeBuild, agMimeWord as __agMimeWord, agConnectionSave as __agConnectionSave, agCaslPrepare as __agCaslPrepare, a4MlsAutoRemove as __a4MlsAutoRemove, a4HandleWebhookEvent as __a4HandleWebhookEvent, ensureNrgCustomersTable as __ensureNrgCustomersTable, agGoogleNeedsReconnect as __agGoogleNeedsReconnect };\n";
async function load(tag, transform) {
  let code = fs.readFileSync(SRC, "utf8"); if (transform) code = transform(code);
  const f = path.join(TMP, "w-" + tag + ".mjs"); fs.writeFileSync(f, code + EXPORTS); return await import(pathToFileURL(f).href);
}
// ---------- D1 / R2 stand-ins ----------
function makeDb(file) {
  const sqlite = new DatabaseSync(file); const plain = (o) => o ? Object.assign({}, o) : null;
  const st = (sql, args) => ({ bind: (...a) => st(sql, a), first: async () => plain(sqlite.prepare(sql).get(...(args || []))) || null, all: async () => ({ results: sqlite.prepare(sql).all(...(args || [])).map(plain) }), run: async () => { const r = sqlite.prepare(sql).run(...(args || [])); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } }; } });
  return { prepare: (sql) => st(sql, []), batch: async (a) => Promise.all(a.map((s) => s.run())), _q: (sql, p) => sqlite.prepare(sql).all(...(p || [])), _r: (sql, p) => sqlite.prepare(sql).run(...(p || [])) };
}
const R2 = new Map();
const FILES = { put: async (k, b) => { R2.set(k, Buffer.from(b instanceof ArrayBuffer ? new Uint8Array(b) : b)); }, get: async (k) => R2.has(k) ? { arrayBuffer: async () => { const b = R2.get(k); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); }, body: R2.get(k), httpMetadata: {} } : null, delete: async (k) => { R2.delete(k); }, list: async () => ({ objects: [] }) };
// ---------- mocked outside world ----------
const calls = []; let mode = {};
const json = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: { "content-type": "application/json" } });
const STRIPE_SUBS = {};
globalThis.fetch = async function(input, init) {
  const url = typeof input === "string" ? input : input.url, method = (init && init.method) || "GET", body = init && init.body;
  const hdr = (init && init.headers) || {};
  calls.push({ url, method, body: typeof body === "string" ? body : body ? "[bytes]" : null, headers: hdr });
  if (url.startsWith("https://login.microsoftonline.com/")) return json({ access_token: "ms-access-" + Date.now(), refresh_token: "ms-refresh", expires_in: 3600, scope: "Mail.Send Calendars.ReadWrite" });
  if (url.startsWith("https://graph.microsoft.com/v1.0/me/sendMail") || /\/reply$/.test(url)) return new Response(null, { status: mode.graph5xx ? 503 : 202 });
  if (url === "https://graph.microsoft.com/v1.0/me/events" && method === "POST") return json({ id: "OUTLOOK-EV-1", webLink: "https://outlook.office.com/calendar/item/1" }, 201);
  if (url.startsWith("https://graph.microsoft.com/v1.0/me/events/") && method === "PATCH") return json({ id: url.split("/").pop(), webLink: "https://outlook.office.com/calendar/item/1" });
  if (url.startsWith("https://oauth2.googleapis.com/token")) { if (mode.googleRevoked) return json({ error: "invalid_grant", error_description: "Token has been expired or revoked." }, 400); return json({ access_token: "g-access-new-" + (calls.length), expires_in: 3599, scope: "openid email https://www.googleapis.com/auth/calendar.events.owned https://www.googleapis.com/auth/gmail.send" }); }
  if (url.startsWith("https://oauth2.googleapis.com/revoke")) return new Response("", { status: 200 });
  if (url.startsWith("https://www.googleapis.com/upload/gmail/v1/users/me/messages/send")) {
    if (mode.gmail401Once) { mode.gmail401Once = false; return json({ error: { message: "Invalid Credentials" } }, 401); }
    if (mode.gmail5xx) return json({ error: { message: "backend error" } }, 503);
    return json({ id: "GM" + calls.length, threadId: "T1", labelIds: ["SENT"] });
  }
  if (url.startsWith("https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=none") && method === "POST") return json({ id: "GOOGLE-EV-1", htmlLink: "https://calendar.google.com/event?eid=1" });
  if (url.startsWith("https://www.googleapis.com/calendar/v3/calendars/primary/events/") && method === "PATCH") return json({ id: "GOOGLE-EV-1", htmlLink: "https://calendar.google.com/event?eid=1" });
  if (url.startsWith("https://api.twilio.com/")) return json({ sid: "SM" + calls.length, status: "queued" }, 201);
  if (url.startsWith("https://api.resend.com/")) return json({ id: "re_" + calls.length });
  if (url.startsWith("https://api.stripe.com/v1/subscriptions/")) { const id = decodeURIComponent(url.split("/subscriptions/")[1].split("?")[0]); const s = STRIPE_SUBS[id]; return s ? json(s) : json({ error: { message: "No such subscription" } }, 404); }
  if (url.startsWith("https://api.stripe.com/v1/subscription_items/") && method === "DELETE") { const id = url.split("/").pop(); for (const s of Object.values(STRIPE_SUBS)) s.items.data = s.items.data.filter((i) => i.id !== id); return json({ id, object: "subscription_item", deleted: true }); }
  if (url.startsWith("https://api.anthropic.com/")) return json({ content: [{ type: "text", text: "ok" }], usage: { input_tokens: 1, output_tokens: 1 } });
  return json({ error: { message: "harness: no mock for " + method + " " + url } }, 404);
};
const sent = (re) => calls.filter((c) => re.test(c.url));
// ---------- worker + env ----------
const W = await load("main"), worker = W.default;
const db = makeDb(path.join(TMP, "d1.sqlite"));
const env = { DB: db, FILES, AG_TOKEN_KEY: "a".repeat(64), MS_CLIENT_ID: "ms-id", MS_CLIENT_SECRET: "ms-secret", GOOGLE_OAUTH_CLIENT_ID: "g-id", GOOGLE_OAUTH_CLIENT_SECRET: "g-secret", TWILIO_ACCOUNT_SID: "ACHARNESS", TWILIO_AUTH_TOKEN: "twilio-harness-token", STRIPE_SECRET_KEY: "rk_live_harnessmock", RESEND_API_KEY: "re_harness", ANTHROPIC_API_KEY: "harness" };
const ctx = { waitUntil() {} };
async function req(p, opts) {
  opts = opts || {}; const host = opts.host || "app.nrgtech.ca";
  const headers = Object.assign({ origin: "https://" + host }, opts.json !== undefined ? { "content-type": "application/json" } : {}, opts.cookie ? { cookie: opts.cookie } : {}, opts.headers || {});
  const r = await worker.fetch(new Request("https://" + host + p, { method: opts.method || (opts.json !== undefined || opts.form ? "POST" : "GET"), headers, body: opts.json !== undefined ? JSON.stringify(opts.json) : opts.form }), env, ctx);
  const buf = Buffer.from(await r.arrayBuffer()); let d = null; try { d = JSON.parse(buf.toString("utf8")); } catch (e) { d = null; }
  return { status: r.status, d, text: buf.toString("utf8"), buf, headers: r.headers };
}
const q = (sql, p) => db._q(sql, p), run = (sql, p) => db._r(sql, p);
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
const now = new Date().toISOString(), allowed = JSON.stringify({ allowed: true, plan: "internal", mls: true, checked_at: now });
await req("/api/health"); // creates the ag_* tables
await worker.fetch(new Request("https://app.nrgtech.ca/api/health"), env, ctx);
async function mkUser(email, name, tenantId, role, extra) {
  run("INSERT INTO ag_users (email, name, segment, settings_json, created_at, tenant_id, role, access_json, brokerage) VALUES (?,?,?,?,?,?,?,?,?)", [email, name, "team", "{}", now, tenantId, role, allowed, "Harness Realty Brokerage"]);
  const id = q("SELECT id FROM ag_users WHERE email = ?", [email])[0].id;
  if (extra) for (const k of Object.keys(extra)) run("UPDATE ag_users SET " + k + " = ? WHERE id = ?", [extra[k], id]);
  const tok = crypto.randomBytes(32).toString("hex"); run("INSERT INTO ag_sessions (token_hash, user_id, created_at, expires_at) VALUES (?,?,?,?)", [sha(tok), id, now, "2099-01-01T00:00:00Z"]);
  return { id, cookie: "ag_session=" + tok, email };
}
run("INSERT INTO ag_tenants (id, slug, name, segment, owner_user_id, settings_json, created_at, updated_at) VALUES (501, 'harness-a', 'Harness Team A', 'team', NULL, '{}', ?, ?)", [now, now]);
run("INSERT INTO ag_tenants (id, slug, name, segment, owner_user_id, settings_json, created_at, updated_at) VALUES (502, 'harness-b', 'Harness Team B', 'solo', NULL, '{}', ?, ?)", [now, now]);
const O1 = await mkUser("journey-test@nrgtech.ca", "Jordan Harness", 501, "owner", { brokerage_address: "100 Harness Street, Ottawa, ON K1A 0A1", brokerage_phone: "613-555-0100" });
const M1 = await mkUser("journey-member@nrgtech.ca", "Sam Member", 501, "member");
const O2 = await mkUser("journey-other@nrgtech.ca", "Other Owner", 502, "owner");
const G1 = await mkUser("journey-gmail@nrgtech.ca", "Gabi Gmail", 502, "member", { brokerage_address: "200 Gmail Road, Ottawa, ON K2B 0B2" });
run("UPDATE ag_tenants SET owner_user_id = ? WHERE id = 501", [O1.id]); run("UPDATE ag_tenants SET owner_user_id = ? WHERE id = 502", [O2.id]);
const tA = q("SELECT * FROM ag_tenants WHERE id = 501")[0], tB = q("SELECT * FROM ag_tenants WHERE id = 502")[0];
const future = Date.now() + 3600e3;
await W.__agConnectionSave(env, tA, { id: O1.id }, "microsoft", { credentials: { access_token: "ms-a", refresh_token: "ms-r", expires_at: future }, account: "jordan@harness.example.com", scopes: "Mail.Send Calendars.ReadWrite" });
await W.__agConnectionSave(env, tA, { id: null }, "twilio", { credentials: { sid: "PNX" }, account: "+13435550000", scopes: "sms", meta: { pretty: "(343) 555-0000" } });
const client = (uid, name, email, phone, consent) => { run("INSERT INTO ag_clients (user_id, name, email, phone, kind, stage, consent_type, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)", [uid, name, email, phone, "buyer", "active", consent, now, now]); return q("SELECT id FROM ag_clients WHERE user_id = ? AND name = ?", [uid, name])[0].id; };
const alice = client(O1.id, "Alice Express", "alice@example.com", "613-555-0101", "express");
const bob = client(O1.id, "Bob None", "bob@example.com", "613-555-0102", "none");
const mclient = client(M1.id, "=Member Client", "member.client@example.com", "613-555-0103", "implied");
const aliceB = client(O2.id, "Alice In B", "alice@example.com", "613-555-0101", "express");

async function twilioPost(params, good) {
  const u = "https://app.nrgtech.ca/api/sms/twilio"; const keys = Object.keys(params).sort(); let data = u; keys.forEach((k) => { data += k + params[k]; });
  const sig = crypto.createHmac("sha1", good ? env.TWILIO_AUTH_TOKEN : "wrong").update(data).digest("base64");
  return req("/api/sms/twilio", { form: new URLSearchParams(params).toString(), headers: { "content-type": "application/x-www-form-urlencoded", "x-twilio-signature": sig, origin: "" } });
}
const optout = (digits) => q("SELECT via, channel FROM ag_casl_optouts WHERE tenant_id = 501 AND addr = ?", [digits])[0] || null;
const consent = (id) => q("SELECT consent_type, consent_note FROM ag_clients WHERE id = ?", [id])[0];
const CONFIRM = "Harness Team A : c'est noté, vous ne recevrez plus de textos de notre part. Pour en recevoir de nouveau, répondez START.";
// ---------- ARRÊT from a known client ----------
let r = await twilioPost({ MessageSid: "SMFR1", From: "+16135550101", To: "+13435550000", Body: "ARRÊT" }, true);
ok(r.status === 200 && optout("6135550101") && optout("6135550101").via === "stop_fr" && consent(alice).consent_type === "none", "ARRÊT: full opt-out recorded (via stop_fr), consent none", { s: r.status, o: optout("6135550101"), c: consent(alice) });
ok(r.headers.get("content-type") === "text/xml" && r.text.indexOf("<Message>" + CONFIRM + "</Message>") > 0, "ARRÊT: French confirmation in the TwiML reply, naming the team", r.text);
ok(q("SELECT COUNT(*) AS c FROM ag_tasks WHERE user_id = ? AND title LIKE 'Alice Express opted out of your texts%'", [O1.id])[0].c === 1, "the agent gets the opt-out to-do");
r = await req("/api/sms/send", { cookie: O1.cookie, json: { to: "613-555-0101", body: "New listing on your street" } });
ok(r.status === 400, "no new text after ARRÊT", r.d);
// email consent is gone too (full opt-out, unlike CANCEL/END)
ok(!/texts-only/i.test(consent(alice).consent_note || ""), "ARRÊT is a full opt-out, not texts-only");
// ---------- variants ----------
const variants = [["désabonner", "+16135550111"], ["DESABONNER", "+16135550112"], ["Arret.", "+16135550113"], ["  arrête !", "+16135550114"], ["Désinscrire", "+16135550115"], ["De\u0301sabonner", "+16135550116"]];
for (const [w, ph] of variants) {
  r = await twilioPost({ MessageSid: "SMV" + ph.slice(-3), From: ph, To: "+13435550000", Body: w }, true);
  ok(r.status === 200 && optout(ph.slice(2)) && optout(ph.slice(2)).via === "stop_fr" && r.text.indexOf(CONFIRM) > 0, "'" + w + "' counts like STOP, with the French reply", { t: r.text.slice(0, 120), o: optout(ph.slice(2)) });
}
// ---------- not opt-outs ----------
r = await twilioPost({ MessageSid: "SMN1", From: "+16135550121", To: "+13435550000", Body: "On peut se voir à l'arrêt d'autobus?" }, true);
ok(!optout("6135550121") && r.text.indexOf("<Message>") < 0, "'arrêt' inside a sentence is not an opt-out and gets no reply");
r = await twilioPost({ MessageSid: "SMN2", From: "+16135550122", To: "+13435550000", Body: "STOP" }, true);
ok(optout("6135550122") && optout("6135550122").via === "stop" && r.text.indexOf("<Message>") < 0, "English STOP unchanged: recorded as stop, no reply from us (Twilio confirms it)");
r = await twilioPost({ MessageSid: "SMN3", From: "+16135550123", To: "+13435550000", Body: "Cancel" }, true);
ok(optout("6135550123") && optout("6135550123").via === "sms_keyword" && r.text.indexOf("<Message>") < 0, "CANCEL unchanged: texts-only opt-out, no reply");
r = await twilioPost({ MessageSid: "SMN4", From: "+16135550124", To: "+13435550000", Body: "ARRÊT" }, false);
ok(r.status === 403 && !optout("6135550124"), "an unsigned ARRÊT is refused (403), nothing recorded");
// ---------- START after ARRÊT ----------
r = await twilioPost({ MessageSid: "SMS1", From: "+16135550101", To: "+13435550000", Body: "START" }, true);
ok(optout("6135550101") && q("SELECT COUNT(*) AS c FROM ag_tasks WHERE user_id = ? AND title LIKE '%texted START'", [O1.id])[0].c === 1, "START after ARRÊT: still opted out, the agent gets a 'texted START' to-do");
// ---------- a stranger who texts ARRÊT first ----------
r = await twilioPost({ MessageSid: "SMNEW", From: "+16135550131", To: "+13435550000", Body: "arret" }, true);
const nc = q("SELECT * FROM ag_clients WHERE phone = '+16135550131'")[0];
ok(nc && nc.consent_type === "none" && optout("6135550131").via === "stop_fr" && r.text.indexOf(CONFIRM) > 0, "a new number texting ARRET: client made, consent none, French reply", nc);
const lang = (() => { try { return q("SELECT language FROM ag_clients WHERE id = ?", [nc.id])[0].language; } catch (e) { return "no column"; } })();
ok(lang === "fr" || lang === "no column", "the client is marked French-speaking when the language column exists", lang);
// ---------- XML safety of the team name ----------
run("UPDATE ag_tenants SET name = 'A & B <Team>' WHERE id = 501");
r = await twilioPost({ MessageSid: "SMX1", From: "+16135550141", To: "+13435550000", Body: "ARRÊT" }, true);
ok(r.text.indexOf("A &amp; B &lt;Team&gt; : c'est noté") > 0, "the team name is escaped in the TwiML", r.text);
run("UPDATE ag_tenants SET name = 'Harness Team A' WHERE id = 501");
// ---------- WhatsApp knows the French words ----------
const waRe = W.__agWaStopRe;
ok(waRe && ["désabonner", "DESABONNER", "arrête", "ARRÊT", "stop"].every((w) => waRe.test(w)) && !waRe.test("à l'arrêt d'autobus"), "WhatsApp STOP list includes the French words", waRe && String(waRe));
console.log("\n" + passes + " passed, " + fails + " failed");
fs.rmSync(TMP, { recursive: true, force: true });
process.exit(fails ? 1 : 0);
