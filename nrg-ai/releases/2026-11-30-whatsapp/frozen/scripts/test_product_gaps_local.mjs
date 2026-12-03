// Offline harness for the 2026-11-30 product-gaps bundle (CASL unsubscribe, PIPEDA export, MLS Phase 2 + admin flag, Gmail send,
// calendar events + Google scopes/revoke, privacy copy). Self-contained: loads src/worker.js into Node with its own throwaway SQLite
// (never the shared local DB), an in-memory R2, and mocked Graph / Gmail / Google OAuth / Google Calendar / Twilio / Stripe / Resend.
// Nothing leaves the machine; every address is @example.com or @nrgtech.ca. Run: node scripts/test_product_gaps_local.mjs
import fs from "fs"; import os from "os"; import path from "path"; import zlib from "zlib"; import crypto from "crypto";
import { DatabaseSync } from "node:sqlite"; import { pathToFileURL, fileURLToPath } from "url";
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, "..", "src", "worker.js");
let passes = 0, fails = 0;
const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 600)))); if (c) passes++; else fails++; };
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "nrg-gaps-"));
const EXPORTS = "\nexport { agApprovalSend as __agApprovalSend, agMimeBuild as __agMimeBuild, agMimeWord as __agMimeWord, agConnectionSave as __agConnectionSave, agCaslPrepare as __agCaslPrepare, a4MlsAutoRemove as __a4MlsAutoRemove, a4HandleWebhookEvent as __a4HandleWebhookEvent, ensureNrgCustomersTable as __ensureNrgCustomersTable, agGoogleNeedsReconnect as __agGoogleNeedsReconnect };\n";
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
await req("/api/showings", { cookie: O1.cookie }); // the showings module adds its columns (ref_kind, attach_json, send_after) on first use
const graphSends = () => sent(/graph\.microsoft\.com\/v1\.0\/me\/(sendMail|messages\/.+\/reply)/);
const lastGraphHtml = () => { const c = graphSends().pop(); const b = JSON.parse(c.body); return (b.message && b.message.body && b.message.body.content) || b.comment || ""; };

console.log("\n# Part 1: CASL");
let r = await req("/api/mail/send", { cookie: O1.cookie, json: { to: "alice@example.com", subject: "Spring market check-in", body: "Hi Alice, a quick check-in on the spring market." } });
let html = lastGraphHtml();
ok(r.status === 200 && /data-casl="1"/.test(html) && /api\/casl\/unsubscribe\?t=[0-9a-z]+\.[0-9a-f]{24}/.test(html), "new email to a client gets the CASL line with a signed unsubscribe link", r.d);
ok(/Jordan Harness/.test(html) && /100 Harness Street/.test(html) && /jordan@harness\.example\.com/.test(html) && /613-555-0100/.test(html), "line identifies the sender: name, brokerage, mailing address, mailbox, phone");
const unsubUrl = /https:\/\/app\.nrgtech\.ca(\/api\/casl\/unsubscribe\?t=[0-9a-z.]+)/.exec(html)[1];
r = await req("/api/mail/send", { cookie: O1.cookie, json: { to: "alice@example.com", subject: "x", body: "Second note, link already here: https://app.nrgtech.ca" + unsubUrl } });
ok((lastGraphHtml().match(/data-casl/g) || []).length === 0, "a body that already carries the same link gets no second line");
run("INSERT INTO ag_mail (id, user_id, received_at, from_name, from_email, subject, status, outlook_id, created_at, updated_at) VALUES ('M1', ?, ?, 'Alice', 'alice@example.com', 'Question', 'new', 'OUT-M1', ?, ?)", [O1.id, now, now, now]);
r = await req("/api/mail/send", { cookie: O1.cookie, json: { reply_to: "M1", body: "Yes, Saturday works." } });
ok(r.status === 200 && !/data-casl/.test(lastGraphHtml()), "a reply to the person's own email is exempt (no line)", r.d);
const appr = (uid, to, extra) => { run("INSERT INTO ag_approvals (user_id, kind, to_addr, subject, body, client_id, lead_source, status, ref_kind, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)", [uid, "email", to, "Hello", "Body text", alice, extra.lead || null, "waiting", extra.ref || null, now, now]); return q("SELECT max(id) AS id FROM ag_approvals")[0].id; };
let a1 = appr(O1.id, "alice@example.com", { lead: "website" });
r = await req("/api/approvals/" + a1 + "/send", { cookie: O1.cookie, json: {} });
ok(r.status === 200 && !/data-casl/.test(lastGraphHtml()), "lead first reply (approval with lead_source) is exempt as a reply to an inquiry", r.d);
let a2 = appr(O1.id, "alice@example.com", { ref: "showing" });
r = await req("/api/approvals/" + a2 + "/send", { cookie: O1.cookie, json: {} });
ok(r.status === 200 && !/data-casl/.test(lastGraphHtml()), "showings-module draft keeps its own handling (no second line)", r.d);
let a3 = appr(O1.id, "alice@example.com", {});
r = await req("/api/approvals/" + a3 + "/send", { cookie: O1.cookie, json: {} });
ok(r.status === 200 && /data-casl/.test(lastGraphHtml()), "any other approval gets the line", r.d);
r = await req("/api/mail/send", { cookie: O1.cookie, json: { to: "journey-member@nrgtech.ca", subject: "Team note", body: "Can you cover the 3 pm?" } });
ok(r.status === 200 && !/data-casl/.test(lastGraphHtml()), "a teammate on the same account is internal (no line)");
let before = graphSends().length;
r = await req("/api/mail/send", { cookie: O1.cookie, json: { to: "bob@example.com", subject: "Market update", body: "Prices moved." } });
ok(r.status === 400 && r.d.code === "casl_opted_out" && graphSends().length === before, "client with consent none: CEM refused with code casl_opted_out, nothing sent", r.d);
r = await req("/api/mail/send", { cookie: O1.cookie, json: { to: "bob@example.com", subject: "Your closing documents", body: "The lawyer needs your ID.", casl_ack: true } });
ok(r.status === 200 && /data-casl/.test(lastGraphHtml()) && q("SELECT COUNT(*) c FROM ag_events WHERE type = 'casl_override'")[0].c === 1, "confirmed transactional send goes, keeps the line, and is logged", r.d);
r = await req("/api/mail/send", { cookie: O1.cookie, json: { to: "bob@example.com", subject: "x", body: "y", casl_class: "internal" } });
ok(r.status === 400 && r.d.code === "casl_opted_out", "the browser can't pick its own CASL class");
// draft_message flags it
r = await req("/api/tools/run", { cookie: O1.cookie, json: { name: "draft_message", input: { channel: "email", to: "bob@example.com", subject: "Hi", body: "Checking in" } } });
ok(r.d && r.d.ok && r.d.result.casl_note && /opted out/.test(r.d.result.reply_rule), "draft_message to an opted-out client tells the assistant", r.d);
// unsubscribe page
r = await req(unsubUrl, { headers: { origin: "" } });
ok(r.status === 200 && /Unsubscribe<\/button>/.test(r.text) && /Jordan Harness/.test(r.text) && /100 Harness Street/.test(r.text) && q("SELECT consent_type FROM ag_clients WHERE id = ?", [alice])[0].consent_type === "express", "GET shows a confirm page with the sender's identification and changes nothing", r.status);
const tok = new URL("https://x" + unsubUrl).searchParams.get("t");
r = await req("/api/casl/unsubscribe", { form: new URLSearchParams({ t: tok }).toString(), headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://app.nrgtech.ca" } });
ok(r.status === 200 && /Done\./.test(r.text), "POST records the opt-out", r.text.slice(0, 200));
ok(q("SELECT consent_type FROM ag_clients WHERE id = ?", [alice])[0].consent_type === "none" && q("SELECT COUNT(*) c FROM ag_casl_optouts WHERE tenant_id = 501 AND addr = 'alice@example.com'")[0].c === 1, "client consent set to none + opt-out row");
ok(q("SELECT COUNT(*) c FROM ag_tasks WHERE user_id = ? AND source = 'casl'", [O1.id])[0].c === 1, "the realtor gets one to-do about it");
ok(q("SELECT consent_type FROM ag_clients WHERE id = ?", [aliceB])[0].consent_type === "express", "another tenant's client with the same email is untouched (cross-tenant)");
r = await req("/api/casl/unsubscribe", { form: new URLSearchParams({ t: tok }).toString(), headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://app.nrgtech.ca" } });
ok(r.status === 200 && q("SELECT COUNT(*) c FROM ag_tasks WHERE user_id = ? AND source = 'casl'", [O1.id])[0].c === 1, "repeat POST is idempotent (no second to-do)");
const badTok = tok.slice(0, -1) + (tok.slice(-1) === "0" ? "1" : "0");
r = await req("/api/casl/unsubscribe?t=" + badTok, { headers: { origin: "" } });
ok(r.status === 404, "tampered token: 404 page", r.status);
r = await req("/api/casl/unsubscribe", { form: new URLSearchParams({ t: tok }).toString(), headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://evil.example.com" } });
ok(r.status === 403 || r.status === 404, "cross-origin POST refused", r.status);
r = await req("/api/mail/send", { cookie: O1.cookie, json: { to: "alice@example.com", subject: "Another update", body: "x" } });
ok(r.status === 400 && r.d.code === "casl_opted_out", "after unsubscribing, a new CEM to her is refused");
// non-client address
r = await req("/api/mail/send", { cookie: O1.cookie, json: { to: "stranger@example.com", subject: "Open house", body: "Sunday 2-4" } });
const sUrl = /https:\/\/app\.nrgtech\.ca(\/api\/casl\/unsubscribe\?t=[0-9a-z.]+)/.exec(lastGraphHtml())[1];
await req("/api/casl/unsubscribe", { form: new URLSearchParams({ t: new URL("https://x" + sUrl).searchParams.get("t") }).toString(), headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://app.nrgtech.ca" } });
r = await req("/api/mail/send", { cookie: O1.cookie, json: { to: "Stranger@Example.com", subject: "Open house 2", body: "Sunday 2-4" } });
ok(r.status === 400 && r.d.code === "casl_opted_out", "a non-client address that unsubscribed is refused too (case-insensitive)");
// SMS
r = await req("/api/sms/send", { cookie: O1.cookie, json: { to: "613-555-0103", body: "New listing on your street, want details?" } });
let tw = sent(/api\.twilio\.com\/.*Messages\.json/).pop(); let twBody = new URLSearchParams(tw.body).get("Body");
ok(r.status === 200 && /Jordan Harness, Harness Realty Brokerage/.test(twBody) && /Reply STOP to opt out\. https:\/\/app\.nrgtech\.ca\/api\/casl\/unsubscribe/.test(twBody), "new text gets sender + Reply STOP + info link", twBody);
run("INSERT INTO ag_sms (id, user_id, client_id, direction, from_number, to_number, body, status, created_at, updated_at) VALUES ('SMIN1', ?, ?, 'in', '+16135550103', '+13435550000', 'hi', 'new', ?, ?)", [O1.id, mclient, now, now]);
r = await req("/api/sms/send", { cookie: O1.cookie, json: { reply_to: "SMIN1", body: "Hi! Yes." } });
twBody = new URLSearchParams(sent(/Messages\.json/).pop().body).get("Body");
ok(r.status === 200 && twBody === "Hi! Yes.", "a reply text is exempt (no footer)", twBody);
async function twilioPost(params, good) {
  const u = "https://app.nrgtech.ca/api/sms/twilio"; const keys = Object.keys(params).sort(); let data = u; keys.forEach((k) => { data += k + params[k]; });
  const sig = crypto.createHmac("sha1", good ? env.TWILIO_AUTH_TOKEN : "wrong").update(data).digest("base64");
  return req("/api/sms/twilio", { form: new URLSearchParams(params).toString(), headers: { "content-type": "application/x-www-form-urlencoded", "x-twilio-signature": sig, origin: "" } });
}
r = await twilioPost({ MessageSid: "SMSTOP1", From: "+16135550103", To: "+13435550000", Body: "STOP" }, false);
ok(r.status === 403, "unsigned/wrongly signed inbound text refused", r.status);
r = await twilioPost({ MessageSid: "SMSTOP1", From: "+16135550103", To: "+13435550000", Body: "Stop" }, true);
ok(r.status === 200 && q("SELECT consent_type FROM ag_clients WHERE id = ?", [mclient])[0].consent_type === "none" && q("SELECT via FROM ag_casl_optouts WHERE addr = '6135550103'")[0].via === "stop", "inbound STOP sets the teammate's client to none and records it", r.status);
r = await req("/api/sms/send", { cookie: O1.cookie, json: { to: "+16135550103", body: "One more thing" } });
ok(r.status === 400, "no new text after STOP", r.d);
r = await twilioPost({ MessageSid: "SMSTOP2", From: "+16135550199", To: "+13435550000", Body: "Please stop by at 5" }, true);
ok(q("SELECT COUNT(*) c FROM ag_casl_optouts WHERE addr = '6135550199'")[0].c === 0, "'stop' inside a sentence is not an opt-out");

// SMS webhook guard (ahead of WhatsApp)
const cBefore = q("SELECT COUNT(*) c FROM ag_clients")[0].c, sBefore = q("SELECT COUNT(*) c FROM ag_sms")[0].c, tBefore = q("SELECT COUNT(*) c FROM ag_tasks")[0].c, twBefore = sent(/api\.twilio\.com/).length;
r = await twilioPost({ MessageSid: "SMWA1", From: "whatsapp:+16135550177", To: "whatsapp:+13435550000", Body: "Hi, is 18 Elm still available?" }, true);
ok(r.status === 200 && q("SELECT COUNT(*) c FROM ag_clients")[0].c === cBefore && q("SELECT COUNT(*) c FROM ag_sms")[0].c === sBefore && sent(/api\.twilio\.com/).length === twBefore && q("SELECT COUNT(*) c FROM ag_events WHERE type IN ('whatsapp_on_sms_webhook', 'whatsapp_unrouted')")[0].c === 1, "WhatsApp message on the SMS webhook: not filed as a text, no client, no SMS reply, logged" /* with part 7 it goes to the WhatsApp handler, which logs whatsapp_unrouted when the tenant has no sender */);
r = await twilioPost({ MessageSid: "SMWA2", From: "+16135550177", To: "whatsapp:+13435550000", Body: "hello" }, true);
ok(q("SELECT COUNT(*) c FROM ag_sms")[0].c === sBefore, "a whatsapp: To alone is enough to divert it");
r = await twilioPost({ MessageSid: "SMVER1", From: "+16505550123", To: "+13435550000", Body: "Your WhatsApp Business code is 482-913. Don't share this code with anyone." }, true);
const vev = q("SELECT detail FROM ag_events WHERE type = 'sms_verification_code'");
ok(q("SELECT COUNT(*) c FROM ag_clients")[0].c === cBefore && q("SELECT COUNT(*) c FROM ag_tasks")[0].c === tBefore && q("SELECT COUNT(*) c FROM ag_sms")[0].c === sBefore && vev.length === 1 && vev[0].detail.indexOf("482") < 0, "Meta verification code SMS: no client, no Today item, logged without the code", vev);
r = await twilioPost({ MessageSid: "SMREAL1", From: "+16135550188", To: "+13435550000", Body: "Can we see the condo at 4? My code for the lockbox is 123 456" }, true);
ok(q("SELECT COUNT(*) c FROM ag_sms")[0].c === sBefore + 1, "an ordinary text that mentions a code is still filed");
console.log("\n# QA fixes 2026-11-30");
// QA 1: a real lead that mentions Facebook, a code and a phone number is filed as a text
r = await twilioPost({ MessageSid: "SMQA1", From: "+16135550191", To: "+13435550000", Body: "saw your listing on Facebook, what's the lockbox code? Call me 613-555-0150" }, true);
ok(q("SELECT COUNT(*) c FROM ag_sms WHERE id = 'SMQA1'")[0].c === 1 && q("SELECT COUNT(*) c FROM ag_clients WHERE phone = '+16135550191'")[0].c === 1, "QA 1: Facebook + 'code' + a phone number is a real lead, filed as a text");
r = await twilioPost({ MessageSid: "SMQA1b", From: "+16135550192", To: "+13435550000", Body: "WhatsApp code 123456 for the Meta account? My number is 6135550192" }, true);
ok(q("SELECT COUNT(*) c FROM ag_sms WHERE id = 'SMQA1b'")[0].c === 1, "QA 1: two numbers in the message = unsure = filed as a text");
r = await twilioPost({ MessageSid: "SMQA1c", From: "+15005550006", To: "+13435550000", Body: "123456 is your WhatsApp Business verification code." }, true);
ok(q("SELECT COUNT(*) c FROM ag_sms WHERE id = 'SMQA1c'")[0].c === 0, "QA 1: '123456 is your WhatsApp Business verification code.' is dropped as a code");
// QA 2: teammate without an address uses the owner's; nobody with one = refused
r = await req("/api/sms/send", { cookie: O1.cookie, json: { to: "613-555-0101", body: "x" } }); // alice opted out earlier: just make sure no crash
await W.__agConnectionSave(env, tA, { id: M1.id }, "microsoft", { credentials: { access_token: "ms-m", refresh_token: "ms-mr", expires_at: future }, account: "sam@harness.example.com", scopes: "Mail.Send" });
r = await req("/api/mail/send", { cookie: M1.cookie, json: { to: "teammate.lead@example.com", subject: "Hi", body: "Checking in." } });
ok(r.status === 200 && /100 Harness Street/.test(lastGraphHtml()) && /sam@harness\.example\.com/.test(lastGraphHtml()), "QA 2: a teammate with no address on file sends with the account owner's mailing address", r.d);
run("UPDATE ag_users SET brokerage_address = NULL WHERE id = ?", [O1.id]); before = graphSends().length;
r = await req("/api/mail/send", { cookie: M1.cookie, json: { to: "teammate.lead@example.com", subject: "Hi", body: "Checking in." } });
ok(r.status === 400 && r.d.code === "casl_no_address" && /mailing address/.test(r.d.error) && graphSends().length === before, "QA 2: no mailing address anywhere: CEM refused with 'add your mailing address', nothing sent", r.d);
r = await req("/api/mail/send", { cookie: M1.cookie, json: { reply_to: "NOPE", body: "x" } });
ok(r.d.code !== "casl_no_address", "QA 2: replies are not blocked by a missing address (exempt)");
run("UPDATE ag_users SET brokerage_address = '100 Harness Street, Ottawa, ON K1A 0A1' WHERE id = ?", [O1.id]);
// QA 4: a body that already says Reply STOP still gets the identification and link, STOP not doubled
r = await req("/api/sms/send", { cookie: O1.cookie, json: { to: "613-555-0144", body: "Open house Sunday. Reply STOP to opt out" } });
twBody = new URLSearchParams(sent(/Messages\.json/).pop().body).get("Body");
ok(r.status === 200 && /Jordan Harness, Harness Realty Brokerage/.test(twBody) && (twBody.match(/Reply STOP to opt out/gi) || []).length === 1 && /api\/casl\/unsubscribe/.test(twBody), "QA 4: SMS keeps identification + link when the body already has the STOP line", twBody);
// QA 8: one-word CANCEL by text = texts only
const carl = client(O1.id, "Carl Cancel", "carl@example.com", "613-555-0155", "express");
r = await twilioPost({ MessageSid: "SMCAN1", From: "+16135550155", To: "+13435550000", Body: "Cancel" }, true);
ok(q("SELECT consent_type FROM ag_clients WHERE id = ?", [carl])[0].consent_type === "express" && q("SELECT via FROM ag_casl_optouts WHERE addr = '6135550155'")[0].via === "sms_keyword", "QA 8: one-word CANCEL records a texts-only opt-out; email consent unchanged");
r = await req("/api/sms/send", { cookie: O1.cookie, json: { to: "613-555-0155", body: "Quick question" } });
ok(r.status === 400 && r.d.code === "casl_opted_out", "QA 8: no texts after CANCEL", r.d);
r = await req("/api/mail/send", { cookie: O1.cookie, json: { to: "carl@example.com", subject: "Market note", body: "x" } });
ok(r.status === 200, "QA 8: email to the same client still allowed", r.d);
r = await twilioPost({ MessageSid: "SMSTART1", From: "+16135550155", To: "+13435550000", Body: "START" }, true);
r = await req("/api/sms/send", { cookie: O1.cookie, json: { to: "613-555-0155", body: "Welcome back" } });
ok(r.status === 200, "QA 8: START undoes a texts-only CANCEL", r.d);

console.log("\n# Part 2: export");
run("INSERT INTO ag_documents (tenant_id, user_id, client_id, kind, title, format, key, size, created_at) VALUES (501, ?, ?, 'cma', 'CMA 1 Harness St', 'pdf', 'docs/501/h/cma1.pdf', 15, ?)", [O1.id, alice, now]);
R2.set("docs/501/h/cma1.pdf", Buffer.from("%PDF-1.4 harness"));
run("INSERT INTO ag_documents (tenant_id, user_id, client_id, kind, title, format, key, size, created_at) VALUES (502, ?, NULL, 'doc', 'Other tenant doc', 'pdf', 'docs/502/x.pdf', 10, ?)", [O2.id, now]);
R2.set("docs/502/x.pdf", Buffer.from("%PDF other"));
function unzip(buf) {
  const out = {}; let e = buf.length - 22; while (buf.readUInt32LE(e) !== 0x06054b50) e--;
  let p = buf.readUInt32LE(e + 16); const n = buf.readUInt16LE(e + 10);
  for (let i = 0; i < n; i++) {
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nlen).toString("utf8"); const lnl = buf.readUInt16LE(off + 26), lxl = buf.readUInt16LE(off + 28);
    const data = buf.slice(off + 30 + lnl + lxl, off + 30 + lnl + lxl + csize); out[name] = method === 8 ? zlib.inflateRawSync(data) : data; p += 46 + nlen + xlen + clen;
  }
  return out;
}
r = await req("/api/account/export?format=zip", { cookie: O1.cookie });
let z = r.status === 200 ? unzip(r.buf) : {};
ok(r.status === 200 && r.headers.get("content-type") === "application/zip" && /attachment; filename="nrg-agent-export-/.test(r.headers.get("content-disposition")), "owner: ZIP download", r.status);
ok(z["README.txt"] && z["data.json"] && z["clients.csv"] && z["tasks.csv"] && z["messages_and_drafts.csv"] && z["texts.csv"], "ZIP has README, data.json and CSVs", Object.keys(z));
let cl = z["clients.csv"] ? z["clients.csv"].toString("utf8") : "";
ok(/Alice Express/.test(cl) && /member\.client@example\.com/.test(cl) && !/Alice In B/.test(cl), "owner export = whole account (own + teammate's clients), never the other tenant's");
ok(/'=Member Client/.test(cl), "CSV formula injection guarded");
ok(z["documents/" + q("SELECT id FROM ag_documents WHERE title = 'CMA 1 Harness St'")[0].id + "-" + "CMA 1 Harness St.pdf"] || Object.keys(z).some((k) => /^documents\/\d+-.*\.pdf$/.test(k) && z[k].toString().indexOf("harness") > 0), "document file included", Object.keys(z));
ok(!Object.keys(z).some((k) => z[k].toString().indexOf("PDF other") >= 0), "no other tenant's document file");
const dj = JSON.parse(z["data.json"].toString("utf8"));
ok(dj.scope === "whole account (owner)" && !/ms-r|cred_enc|token_hash/.test(z["data.json"].toString()), "data.json scope stated; no credentials or session tokens", dj.scope);
r = await req("/api/account/export?format=zip", { cookie: M1.cookie }); z = unzip(r.buf); cl = z["clients.csv"].toString("utf8");
ok(r.status === 200 && /member\.client@example\.com/.test(cl) && !/Alice Express/.test(cl) && !z["casl_optouts.csv"], "member export = own records only");
r = await req("/api/account/export?format=zip&user_id=" + O2.id + "&tenant_id=502", { cookie: M1.cookie }); z = unzip(r.buf);
ok(!/Other Owner|Alice In B/.test(z["data.json"].toString()), "IDOR: ids in the query are ignored, no other tenant's data");
r = await req("/api/account/export?format=zip"); ok(r.status === 401, "signed out: 401", r.status);
{ const cols = q("PRAGMA table_info(ag_seller_listings)"); const vals = { tenant_id: 501, user_id: M1.id, address: "9 Token Way", address_key: "9 token way", unsub_token: "deadbeefdeadbeefdeadbeefdeadbeef", created_at: now, updated_at: now };
  cols.filter((c) => c.notnull && c.dflt_value === null && !c.pk && vals[c.name] === undefined).forEach((c) => { vals[c.name] = c.type === "INTEGER" ? 0 : "x"; });
  run("INSERT INTO ag_seller_listings (" + Object.keys(vals).join(",") + ") VALUES (" + Object.keys(vals).map(() => "?").join(",") + ")", Object.values(vals)); }
run("INSERT INTO ag_documents (tenant_id, user_id, client_id, kind, title, format, key, size, created_at) VALUES (501, ?, NULL, 'doc', 'Huge file', 'pdf', 'docs/501/huge.pdf', 10, ?)", [M1.id, now]);
R2.set("docs/501/huge.pdf", Buffer.alloc(21 * 1024 * 1024, 65));
r = await req("/api/account/export?format=zip", { cookie: M1.cookie }); z = unzip(r.buf);
ok(r.status === 200 && z["seller_listings.csv"] && !/unsub_token|deadbeef/.test(z["seller_listings.csv"].toString() + z["data.json"].toString()), "QA 7: token columns never exported (ag_seller_listings.unsub_token)");
ok(!Object.keys(z).some((k) => /Huge/.test(k)) && /too large/.test(z["README.txt"].toString()) && /Huge/.test(z["README.txt"].toString()), "QA 7: 20 MB cap checked on the real bytes (stored size said 10 B)");
run("UPDATE ag_users SET access_json = ? WHERE id = ?", [JSON.stringify({ allowed: false, reason: "trial_ended", plan: "trial", checked_at: new Date().toISOString() }), M1.id]);
r = await req("/api/account/export?format=zip", { cookie: M1.cookie }); const r2 = await req("/api/today", { cookie: M1.cookie });
ok(r.status === 200 && r.headers.get("content-type") === "application/zip" && r2.status === 402, "QA 7: export still works after the trial ends (the rest of the app is 402)", { exp: r.status, today: r2.status });
run("UPDATE ag_users SET access_json = ? WHERE id = ?", [allowed, M1.id]);
r = await req("/api/account/export", { cookie: O2.cookie }); ok(r.status === 200 && r.d && r.d.profile && r.d.profile.email === O2.email, "JSON export unchanged (journey contract)");
for (let i = 0; i < 9; i++) await req("/api/account/export", { cookie: O2.cookie });
r = await req("/api/account/export?format=zip", { cookie: O2.cookie }); ok(r.status === 429, "rate limit: 11th export in 10 minutes refused", r.status);

console.log("\n# Part 3: MLS Phase 2 + admin flag");
await W.__ensureNrgCustomersTable(env);
const mkSub = (id, status, mlsUnit, qty, interval) => { STRIPE_SUBS[id] = { id, status, livemode: true, items: { data: [{ id: "si_plan_" + id, quantity: 1, price: { product: "nrg27_agent_pro", unit_amount: 12899, recurring: { interval: "month" } } }].concat(mlsUnit ? [{ id: "si_mls_" + id, quantity: qty || 1, price: { product: "nrg27_mls", unit_amount: mlsUnit * 100 * (interval === "year" ? 12 : 1), recurring: { interval: interval || "month" } } }] : []) } }; };
mkSub("sub_keep1", "active", 79); mkSub("sub_drop1", "active", 79);
let x = await W.__a4MlsAutoRemove(env, { email: "c1@example.com", dropSub: "sub_drop1", keepSub: "sub_keep1", rowId: 1, livemode: 1 });
ok(x.done === false && /off/.test(x.why) && sent(/subscription_items/).length === 0, "constant OFF (shipped state): nothing removed", x);
x = await W.__a4MlsAutoRemove(env, { email: "c1@example.com", dropSub: "sub_drop1", keepSub: "sub_keep1", rowId: 1, livemode: 1, force: true });
let del = sent(/subscription_items\/si_mls_sub_drop1/);
ok(x.done === true && del.length === 1 && del[0].method === "DELETE" && /proration_behavior=create_prorations/.test(del[0].body) && del[0].headers["Idempotency-Key"] === "nrg-mls-dedupe-sub_drop1", "ON: removes only the duplicate MLS item, prorated, with an idempotency key", x);
ok(q("SELECT status, item_id FROM nrg_mls_dedupe WHERE drop_subscription_id = 'sub_drop1'")[0].status === "removed", "logged in D1 nrg_mls_dedupe");
x = await W.__a4MlsAutoRemove(env, { email: "c1@example.com", dropSub: "sub_drop1", keepSub: "sub_keep1", force: true });
ok(x.done === false && x.repeat && sent(/subscription_items/).length === 1, "retry never touches the subscription twice");
mkSub("sub_keep2", "active", 79); mkSub("sub_drop2", "active", 149);
x = await W.__a4MlsAutoRemove(env, { dropSub: "sub_drop2", keepSub: "sub_keep2", force: true });
ok(!x.done && /cheaper/.test(x.why) && sent(/subscription_items/).length === 1, "never under-bills: won't remove a $149 line when the kept one is $79", x);
mkSub("sub_keep3", "canceled", 79); mkSub("sub_drop3", "active", 79);
x = await W.__a4MlsAutoRemove(env, { dropSub: "sub_drop3", keepSub: "sub_keep3", force: true }); ok(!x.done && /canceled/.test(x.why), "carrier not active in Stripe: left for a person", x);
mkSub("sub_keep4", "active", 79); mkSub("sub_drop4", "active", 79, 2);
x = await W.__a4MlsAutoRemove(env, { dropSub: "sub_drop4", keepSub: "sub_keep4", force: true }); ok(!x.done && /quantity/.test(x.why), "quantity > 1: left for a person", x);
mkSub("sub_keepc", "active", 79); STRIPE_SUBS.sub_keepc.cancel_at_period_end = true; mkSub("sub_dropc", "active", 79);
x = await W.__a4MlsAutoRemove(env, { dropSub: "sub_dropc", keepSub: "sub_keepc", force: true }); ok(!x.done && /set to cancel/.test(x.why), "QA 6: a subscription set to cancel is never the one kept", x);
mkSub("sub_keepd", "active", 79); STRIPE_SUBS.sub_keepd.cancel_at = 1893456000; mkSub("sub_dropd", "active", 79);
x = await W.__a4MlsAutoRemove(env, { dropSub: "sub_dropd", keepSub: "sub_keepd", force: true }); ok(!x.done && /set to cancel/.test(x.why), "QA 6: cancel_at set: same", x);
mkSub("sub_keep5", "active", 79, 1, "year"); mkSub("sub_drop5", "active", 79);
x = await W.__a4MlsAutoRemove(env, { dropSub: "sub_drop5", keepSub: "sub_keep5", force: true }); ok(x.done, "annual $948 carrier covers a monthly $79 line", x);
// webhook end to end with the constant ON (a separate build of the same source)
const WON = await load("on", (c) => c.replace("const A4_MLS_AUTO_REMOVE = false;", "const A4_MLS_AUTO_REMOVE = true;"));
run("INSERT INTO nrg_customers (created_at, updated_at, email, name, segment, billing, agent_tier, stripe_session_id, stripe_subscription_id, livemode, status, has_mls, notes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)", [now, now, "dup@example.com", "Dup Client", "solo", "monthly", "solo-pro", "cs_old", "sub_keep6", 1, "active", 1, "NRG Agent Pro + MLS"]);
mkSub("sub_keep6", "active", 79); mkSub("sub_new6", "active", 79);
const ev = { type: "checkout.session.completed", data: { object: { id: "cs_new6", livemode: true, customer: "cus_6", subscription: "sub_new6", customer_details: { email: "dup@example.com", name: "Dup Client" }, amount_subtotal: 16899, metadata: { kind: "nrg27_subscription", segment: "solo", billing: "monthly", service_ids: "presence,idx" } } } };
const resendBefore = sent(/api\.resend\.com/).length;
await WON.__a4HandleWebhookEvent(env, ev, null); await WON.__a4HandleWebhookEvent(env, ev, null);
const mails = sent(/api\.resend\.com/).slice(resendBefore).map((c) => JSON.parse(c.body).subject);
ok(sent(/subscription_items\/si_mls_sub_new6/).length === 1 && mails.filter((s) => /Duplicate MLS line removed/.test(s)).length === 1 && !mails.some((s) => /Duplicate MLS charge/.test(s)), "webhook (ON): removes the new line once, emails info@ what it did, retry sends nothing more", mails);
const newRow = q("SELECT mls_alert FROM nrg_customers WHERE stripe_session_id = 'cs_new6'")[0];
ok(/removed automatically/.test(newRow.mls_alert || ""), "customer row records it", newRow);
run("INSERT INTO nrg_customers (created_at, updated_at, email, name, segment, billing, agent_tier, stripe_session_id, stripe_subscription_id, livemode, status, has_mls, notes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)", [now, now, "dup2@example.com", "Dup Two", "solo", "monthly", "solo-pro", "cs_old7", "sub_keep7", 1, "active", 1, "NRG Agent Pro + MLS"]);
mkSub("sub_keep7", "active", 79); mkSub("sub_new7", "active", 79);
const ev7 = JSON.parse(JSON.stringify(ev)); ev7.data.object.id = "cs_new7"; ev7.data.object.subscription = "sub_new7"; ev7.data.object.customer_details.email = "dup2@example.com";
const r7 = sent(/api\.resend\.com/).length; await W.__a4HandleWebhookEvent(env, ev7, null);
ok(sent(/subscription_items\/si_mls_sub_new7/).length === 0 && sent(/api\.resend\.com/).slice(r7).some((c) => /Duplicate MLS charge/.test(JSON.parse(c.body).subject)), "webhook (shipped OFF): Phase 1 manual alert, no Stripe change");
// admin flag
run("CREATE TABLE IF NOT EXISTS admin_users (id INTEGER PRIMARY KEY, username TEXT)"); run("CREATE TABLE IF NOT EXISTS admin_sessions (token TEXT, user_id INTEGER, created_at TEXT, expires_at TEXT)");
run("INSERT OR IGNORE INTO admin_users (id, username) VALUES (77, 'tech-harness')"); run("INSERT INTO admin_sessions (token, user_id, created_at, expires_at) VALUES ('gaps-admin-tok', 77, '2026-01-01T00:00:00Z', '2099-01-01T00:00:00Z')");
r = await req("/admin/customers", { host: "nrgtech.ca", cookie: "nrg_admin_session=gaps-admin-tok" });
ok(r.status === 200 && /data-mls-alert="open"/.test(r.text) && /MLS® cover alert/.test(r.text) && /data-mls-alert="auto"/.test(r.text) && /data-mls-open-alerts/.test(r.text), "Admin → Customers shows the MLS cover alert flag (open + auto-removed)", r.status);
const openId = q("SELECT id FROM nrg_customers WHERE stripe_session_id = 'cs_new7'")[0].id;
r = await req("/api/admin/customers/" + openId + "/mls-alert", { host: "nrgtech.ca", method: "POST", cookie: "nrg_admin_session=gaps-admin-tok", form: "", headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://nrgtech.ca" } });
ok(/^Handled \d{4}-\d{2}-\d{2}: /.test(q("SELECT mls_alert FROM nrg_customers WHERE id = ?", [openId])[0].mls_alert), "Mark handled keeps the text, prefixed", r.status);
r = await req("/api/admin/customers/" + openId + "/mls-alert", { host: "nrgtech.ca", method: "POST", form: "", headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://nrgtech.ca" } });
ok(!/^Handled \d{4}-\d{2}-\d{2}: Handled/.test(q("SELECT mls_alert FROM nrg_customers WHERE id = ?", [openId])[0].mls_alert) && r.status !== 200, "no admin session: refused / not applied", r.status);
const pg = await req("/admin/customers", { host: "nrgtech.ca", cookie: "nrg_admin_session=gaps-admin-tok" });
const scripts = [...pg.text.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]); let bad = 0; scripts.forEach((s) => { try { new Function(s); } catch (e) { bad++; } });
ok(bad === 0, "admin Customers inline scripts parse (" + scripts.length + ")");

console.log("\n# Part 4: Gmail");
const gsave = async (u, t, scopes, creds) => W.__agConnectionSave(env, t, { id: u.id }, "google", { credentials: Object.assign({ access_token: "g-a", refresh_token: "g-r", expires_at: future }, creds || {}), account: "gabi.gmail@example.com", scopes });
const FULL = "openid email https://www.googleapis.com/auth/calendar.events.owned https://www.googleapis.com/auth/gmail.send";
await gsave(G1, tB, FULL);
const gmailSends = () => sent(/upload\/gmail\/v1\/users\/me\/messages\/send/);
run("INSERT INTO ag_documents (tenant_id, user_id, client_id, kind, title, format, key, size, created_at) VALUES (502, ?, NULL, 'doc', 'Résumé du marché', 'pdf', 'docs/502/g/r.pdf', 12, ?)", [G1.id, now]); R2.set("docs/502/g/r.pdf", Buffer.from("%PDF-1.4 gmail"));
const gdoc = q("SELECT id FROM ag_documents WHERE key = 'docs/502/g/r.pdf'")[0].id;
r = await req("/api/mail/send", { cookie: G1.cookie, json: { to: "buyer.one@example.com", subject: "Café et visite – samedi à 10 h, très bientôt confirmé pour vous", body: "Bonjour, voici le résumé.", attach: [{ doc: gdoc }] } });
let gs = gmailSends().pop();
ok(r.status === 200 && r.d.via === "gmail" && gs && gs.headers["content-type"] === "message/rfc822" && gs.headers.Authorization === "Bearer g-a", "only Google connected: sends through the Gmail API (upload, message/rfc822)", r.d);
// the MIME is a string body; read it from the mock log by re-building expectations
const mimeCall = calls.filter((c) => /upload\/gmail/.test(c.url)).pop();
const mime = typeof mimeCall.body === "string" ? mimeCall.body : "";
const subj = (/^Subject: ([\s\S]*?)\r\n(?! )/m.exec(mime) || [])[1] || "";
const decSubj = subj.split(/\r\n /).map((w) => { const m = /^=\?UTF-8\?B\?([^?]+)\?=$/.exec(w.trim()); return m ? Buffer.from(m[1], "base64").toString("utf8") : w; }).join("");
ok(decSubj === "Café et visite – samedi à 10 h, très bientôt confirmé pour vous" && subj.split(/\r\n /).every((w) => w.length <= 76), "UTF-8 subject as RFC 2047 encoded-words, folded, decodes exactly", decSubj);
ok(/^To: buyer\.one@example\.com\r$/m.test(mime) && /^From: "Gabi Gmail" <gabi\.gmail@example\.com>\r$/m.test(mime) && /^MIME-Version: 1\.0\r$/m.test(mime), "From / To / MIME-Version headers");
const parts = mime.split(/\r\n--nrga?_[0-9a-f]{24}(?:--)?\r\n/);
const htmlPart = parts.find((p) => /^Content-Type: text\/html; charset=UTF-8/.test(p)) || ""; const htmlDec = Buffer.from(htmlPart.split("\r\n\r\n")[1].replace(/\r\n/g, ""), "base64").toString("utf8");
ok(/Bonjour, voici le résumé\./.test(htmlDec) && /data-casl="1"/.test(htmlDec) && /gabi\.gmail@example\.com/.test(htmlDec), "HTML part (base64 UTF-8) carries the body and the CASL line from part 1");
const attPart = parts.find((p) => /Content-Disposition: attachment/.test(p)) || "";
ok(/Content-Disposition: attachment; filename="Rsum-du-march\.pdf"/.test(attPart) && Buffer.from(attPart.split("\r\n\r\n")[1].replace(/\r\n/g, ""), "base64").toString() === "%PDF-1.4 gmail", "attachment part: document file with its exact bytes", attPart.slice(0, 300));
const m2 = W.__agMimeBuild({ fromName: "Zoë Agent", from: "z@example.com", to: "b@example.com", subject: "Hi", html: "<p>x</p>", attachments: [{ name: "Résumé du marché.pdf", contentType: "application/pdf", contentBytes: Buffer.from("abc").toString("base64") }] });
ok(/filename\*=UTF-8''R%C3%A9sum%C3%A9%20du%20march%C3%A9\.pdf/.test(m2) && /^From: =\?UTF-8\?B\?[A-Za-z0-9+/=]+\?= <z@example\.com>\r$/m.test(m2) && /^--nrg_[0-9a-f]{24}--\r$/m.test(m2), "MIME unit: RFC 2231 UTF-8 filename, encoded display name, closing boundary");
ok(W.__agMimeBuild({ from: "a@example.com", to: "b@example.com\r\nBcc: evil@example.com", subject: "Hi\r\nBcc: evil@example.com", html: "x" }).indexOf("\r\nBcc:") < 0, "header injection: CR/LF in To or Subject can't add a header");
const plainPart = mime.split(/\r\n--nrga_[0-9a-f]{24}(?:--)?\r\n/).find((p) => /^Content-Type: text\/plain; charset=UTF-8/.test(p)) || "";
const plainDec = plainPart ? Buffer.from(plainPart.split("\r\n\r\n")[1].replace(/\r\n/g, ""), "base64").toString("utf8") : "";
ok(/multipart\/alternative/.test(mime) && /Bonjour, voici le résumé\./.test(plainDec) && /Unsubscribe \(https:\/\/app\.nrgtech\.ca\/api\/casl\/unsubscribe/.test(plainDec) && !/<[a-z]/.test(plainDec), "QA 8: text/plain alternative carries the body and the unsubscribe link", plainDec.slice(-300));
// QA 3: automatic sends never through Gmail
{ const aa = (() => { run("INSERT INTO ag_approvals (user_id, kind, to_addr, subject, body, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)", [G1.id, "email", "auto.one@example.com", "Hi", "Body", "sending", now, now]); return q("SELECT max(id) AS id FROM ag_approvals")[0].id; })();
  const gb = gmailSends().length; let res = null; try { res = await W.__agApprovalSend(env, tB, Object.assign({}, q("SELECT * FROM ag_users WHERE id = ?", [G1.id])[0]), aa, true, { claimed: true }); } catch (e) { res = { thrown: String(e) }; }
  ok(res && res.code === "gmail_tap_only" && gmailSends().length === gb && q("SELECT status FROM ag_approvals WHERE id = ?", [aa])[0].status === "waiting", "QA 3: an automatic send for a Gmail-only user is refused and goes back to Today", res); }
// token refresh
run("UPDATE ag_connections SET updated_at = updated_at WHERE kind = 'google'");
await gsave(G1, tB, FULL, { access_token: "g-old", expires_at: Date.now() - 1000 });
let tokBefore = sent(/oauth2\.googleapis\.com\/token/).length;
r = await req("/api/mail/send", { cookie: G1.cookie, json: { to: "buyer.one@example.com", subject: "Refresh", body: "x" } });
gs = gmailSends().pop();
ok(r.status === 200 && sent(/oauth2\.googleapis\.com\/token/).length === tokBefore + 1 && /^Bearer g-access-new-/.test(gs.headers.Authorization) && /grant_type=refresh_token/.test(sent(/oauth2\.googleapis\.com\/token/).pop().body), "expired access token: refreshed with the refresh token, then sent", r.d);
mode.gmail401Once = true; tokBefore = sent(/oauth2\.googleapis\.com\/token/).length;
r = await req("/api/mail/send", { cookie: G1.cookie, json: { to: "buyer.one@example.com", subject: "401", body: "x" } });
ok(r.status === 200 && sent(/oauth2\.googleapis\.com\/token/).length === tokBefore + 1, "Gmail 401: one forced refresh, then sent");
// approvals: F1 rules through Gmail
const gappr = () => { run("INSERT INTO ag_approvals (user_id, kind, to_addr, subject, body, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)", [G1.id, "email", "buyer.two@example.com", "Hi", "Body", "waiting", now, now]); return q("SELECT max(id) AS id FROM ag_approvals")[0].id; };
let ga = gappr(); r = await req("/api/approvals/" + ga + "/send", { cookie: G1.cookie, json: {} });
ok(r.status === 200 && q("SELECT status FROM ag_approvals WHERE id = ?", [ga])[0].status === "sent", "Today approval sends through Gmail (A1 claim → sent)");
r = await req("/api/approvals/" + ga + "/send", { cookie: G1.cookie, json: {} }); ok(r.status === 400, "double tap: second send refused (A1)");
mode.gmail5xx = true; ga = gappr(); r = await req("/api/approvals/" + ga + "/send", { cookie: G1.cookie, json: {} }); mode.gmail5xx = false;
ok(r.status === 502 && q("SELECT status FROM ag_approvals WHERE id = ?", [ga])[0].status === "sending", "Gmail 5xx: may have gone, so the row stays 'sending' for the sweep (F1)", r.d);
mode.googleRevoked = true; await gsave(G1, tB, FULL, { access_token: "g-dead", expires_at: Date.now() - 1000 });
ga = gappr(); r = await req("/api/approvals/" + ga + "/send", { cookie: G1.cookie, json: {} }); mode.googleRevoked = false;
ok(r.status === 502 && /Reconnect Google/.test(r.d.error) && q("SELECT status FROM ag_approvals WHERE id = ?", [ga])[0].status === "waiting" && q("SELECT status FROM ag_connections WHERE kind = 'google' AND user_id = ?", [G1.id])[0].status === "error", "revoked token: not sent, approval back to waiting, connection flagged for Reconnect", r.d);
// old calendar-only token
await gsave(G1, tB, "openid email https://www.googleapis.com/auth/calendar.events");
r = await req("/api/mail/send", { cookie: G1.cookie, json: { to: "buyer.one@example.com", subject: "x", body: "y" } });
ok(r.status === 400 && /Reconnect Google/.test(r.d.error), "calendar-only Google token: no Gmail send, clear reconnect message", r.d);
r = await req("/api/connections", { cookie: G1.cookie }); let gc = r.d.connections.find((c) => c.kind === "google");
ok(gc.label === "Google Calendar and Gmail sending" && /reconnect to enable Gmail sending/.test(gc.account), "More: label renamed; old grant shows the reconnect prompt", gc);
ok(W.__agGoogleNeedsReconnect({ scopes: FULL }) === false && W.__agGoogleNeedsReconnect({ scopes: "openid email https://www.googleapis.com/auth/gmail.send" }) === true, "scope check: full grant OK, missing calendar = reconnect");
// both connected: Outlook default, Gmail on request
await gsave(O1, tA, FULL);
r = await req("/api/mail/send", { cookie: O1.cookie, json: { to: "new.lead@example.com", subject: "x", body: "y" } }); ok(r.d.via !== "gmail" && graphSends().length > 0, "both connected: Outlook by default");
await req("/api/settings", { cookie: O1.cookie, json: { mail_via: "gmail" } });
const gBefore = gmailSends().length; r = await req("/api/mail/send", { cookie: O1.cookie, json: { to: "new.lead@example.com", subject: "x", body: "y" } });
ok(r.d.via === "gmail" && gmailSends().length === gBefore + 1, "settings mail_via=gmail: Gmail");
r = await req("/api/mail/send", { cookie: O1.cookie, json: { reply_to: "M1", body: "reply" } }); ok(r.status === 200 && r.d.replied, "replies still go through Outlook");
await req("/api/settings", { cookie: O1.cookie, json: { mail_via: "outlook" } });

console.log("\n# Part 5: Google scopes, calendar events, revoke");
r = await req("/api/connect/google", { cookie: O1.cookie });
const scope = new URL(r.headers.get("location")).searchParams.get("scope");
ok(r.status === 302 && scope === "openid email https://www.googleapis.com/auth/calendar.events.owned https://www.googleapis.com/auth/gmail.send", "connect asks exactly: openid email calendar.events.owned gmail.send", scope);
const wBefore = calls.length; const errBefore = q("SELECT COUNT(*) c FROM ag_events")[0].c;
r = await req("/api/tools/run", { cookie: O1.cookie, json: { name: "calendar_event", input: { title: "Showing 18 Elm St", date: "2026-12-05", start: "10:30", duration_min: 45, location: "18 Elm St, Kanata", client_name: "Alice Express" } } });
ok(r.d.ok && r.d.result.not_added_yet && calls.slice(wBefore).filter((c) => c.method !== "GET" && /graph|googleapis\.com\/calendar/.test(c.url)).length === 0, "calendar_event tool: card only, nothing written", r.d);
r = await req("/api/calendar/events", { cookie: O1.cookie, json: { provider: "google", title: "Showing 18 Elm St", date: "2026-12-05", start: "10:30", duration_min: 45, location: "18 Elm St, Kanata" } });
let gEv = sent(/calendar\/v3\/calendars\/primary\/events\?sendUpdates=none/).pop(); let gb = gEv ? JSON.parse(gEv.body) : {};
ok(r.status === 200 && gb.start.dateTime === "2026-12-05T10:30:00" && gb.end.dateTime === "2026-12-05T11:15:00" && gb.start.timeZone === "America/Toronto" && !gb.attendees, "Add to Google: event on the primary calendar, Toronto time, no attendees", r.d);
const evId = r.d.event_id;
r = await req("/api/calendar/events/" + evId + "/update", { cookie: O1.cookie, json: { start: "11:00" } });
const gp = sent(/calendar\/v3\/calendars\/primary\/events\/GOOGLE-EV-1\?sendUpdates=none/).pop();
ok(r.status === 200 && gp && gp.method === "PATCH" && JSON.parse(gp.body).end.dateTime === "2026-12-05T11:45:00", "Update: PATCH keeps the 45-minute length", r.d);
r = await req("/api/calendar/events/" + evId + "/update", { cookie: G1.cookie, json: { start: "12:00" } }); ok(r.status === 404, "another user can't change my event (IDOR)");
r = await req("/api/calendar/events", { cookie: O1.cookie, json: { provider: "outlook", title: "Lender call", date: "2026-12-06", start: "09:00", end: "09:30" } });
let oEv = sent(/graph\.microsoft\.com\/v1\.0\/me\/events$/).pop();
ok(r.status === 200 && JSON.parse(oEv.body).start.timeZone === "America/Toronto" && JSON.parse(oEv.body).subject === "Lender call", "Add to Outlook: /me/events", r.d);
await gsave(G1, tB, "openid email https://www.googleapis.com/auth/gmail.send");
r = await req("/api/calendar/events", { cookie: G1.cookie, json: { provider: "google", title: "x", date: "2026-12-06", start: "09:00" } });
ok(r.status === 400 && /Reconnect Google/.test(r.d.error), "Google grant without a calendar scope: refused with a reconnect message", r.d);
await gsave(G1, tB, "openid email https://www.googleapis.com/auth/calendar.events");
r = await req("/api/calendar/events", { cookie: G1.cookie, json: { provider: "google", title: "Legacy grant", date: "2026-12-06", start: "09:00" } });
ok(r.status === 200, "an existing calendar.events grant keeps working for calendar (until the agent reconnects)", r.d);
const revBefore = sent(/oauth2\.googleapis\.com\/revoke/).length;
r = await req("/api/connections/google/disconnect", { cookie: O1.cookie, json: {} });
const rv = sent(/oauth2\.googleapis\.com\/revoke/);
ok(r.d.ok && rv.length === revBefore + 1 && /token=g-r/.test(rv.pop().body) && q("SELECT status FROM ag_connections WHERE kind = 'google' AND user_id = ?", [O1.id])[0].status === "disconnected", "Disconnect revokes at Google and deletes the tokens");

{ await gsave(G1, tB, FULL); const rb = sent(/oauth2\.googleapis\.com\/revoke/).length;
  r = await req("/api/account/delete", { cookie: G1.cookie, json: { confirm: G1.email } });
  ok(r.d && r.d.ok && sent(/oauth2\.googleapis\.com\/revoke/).length === rb + 1 && q("SELECT COUNT(*) c FROM ag_users WHERE id = ?", [G1.id])[0].c === 0, "QA 8: deleting the account revokes the Google grant", r.d); }

console.log("\n# Part 6: pages");
for (const [p, must] of [["/privacy", ["calendar.events.owned", "gmail.send", "asks Google to revoke", "Last updated: 30 November 2026", "Cloudflare D1, KV and R2"]], ["/nrg-agent", ["Gmail sending coming soon"]], ["/", ["Gmail sending coming soon"]]]) {
  r = await req(p, { host: "nrgtech.ca" });
  const sc = [...r.text.matchAll(/<script(?![^>]*src=)(?![^>]*type="application\/ld\+json")[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]); let broken = 0; sc.forEach((s) => { try { new Function(s); } catch (e) { broken++; } });
  ok(r.status === 200 && must.every((m) => r.text.indexOf(m) >= 0) && broken === 0 && r.text.indexOf("Gmail planned") < 0, p + ": copy present, " + sc.length + " inline scripts parse", { status: r.status, missing: must.filter((m) => r.text.indexOf(m) < 0), broken });
}
r = await req("/app.js"); let appBad = 0; try { new Function(r.text); } catch (e) { appBad = 1; }
ok(r.status === 200 && !appBad && /It never reads your inbox\./.test(r.text) && /casl_opted_out/.test(r.text) && /export\?format=zip/.test(r.text) && !/\["Gmail", "launch"\]/.test(r.text), "app.js parses; Google notice, CASL confirm, ZIP export, Gmail off the later list");

try { const ex = q("SELECT meta FROM nrg_ai_events WHERE event_type = 'request_exception'"); ok(ex.length === 0, "no server exceptions during the run", ex.map((e) => JSON.parse(e.meta).error + " @ " + JSON.parse(e.meta).path)); } catch (e) { ok(true, "no server exceptions table (none logged)"); }
console.log("\nPRODUCT GAPS HARNESS: " + (fails ? "FAIL" : "ALL PASS") + " (" + passes + "/" + (passes + fails) + ")");
fs.rmSync(TMP, { recursive: true, force: true });
process.exit(fails ? 1 : 0);
