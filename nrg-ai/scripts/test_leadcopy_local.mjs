// Local harness: B2 lead copy to the team's CRM (ONBOARD-B2, 2026-12-17). Needs the onboard build copy's servers (site :8792, app :8793,
// same AG_LOCAL_DB, Resend + hooks.example.com mocked; nothing leaves the machine). Uses journey-test@nrgtech.ca's own tenant (the cron
// test route only runs for that account) and @nrgtech.ca lead addresses; restores the tenant's settings and deletes its rows at the end.
//   AG_LOCAL_DB=<sqlite> node scripts/test_leadcopy_local.mjs
import { execFileSync } from "child_process"; import path from "path";
const APP = process.env.AG_APP || "http://127.0.0.1:8793", SITE = process.env.AG_SITE || "http://127.0.0.1:8792", S = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
let fails = 0, passes = 0; const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 600)))); if (!c) fails++; else passes++; };
const sql = (q, params) => JSON.parse(execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "sql", q].concat(params ? [JSON.stringify(params)] : []), { encoding: "utf8" }).replace(/^RUN:/, ""));
const one = (q, p) => sql(q, p)[0];
const j = async (p, body, cookie, headers) => { const r = await fetch(APP + p, { method: body !== undefined ? "POST" : "GET", headers: Object.assign({ "content-type": "application/json", origin: APP }, cookie ? { cookie } : {}, headers || {}), body: body !== undefined ? JSON.stringify(body) : undefined, redirect: "manual" }); let d = null; try { d = await r.clone().json(); } catch (e) { d = null; } return { status: r.status, d }; };
const signin = async (em, code) => { execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", em, code]); const r = await fetch(APP + "/api/auth/verify", { method: "POST", headers: { "content-type": "application/json", origin: APP }, body: JSON.stringify({ email: em, code }) }); return (r.headers.get("set-cookie") || "").split(";")[0]; };
const log = async (base) => (await (await fetch(base + "/__local/sent")).json());
const mark = async () => [(await log(SITE)).length, (await log(APP)).length];
const since = async (n) => (await log(SITE)).slice(n[0]).concat((await log(APP)).slice(n[1]));
const adm = async (p, form) => { const r = await fetch(SITE + p, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: SITE, cookie: "nrg_admin_session=lc-harness-tok" }, body: new URLSearchParams(form || {}).toString(), redirect: "manual" }); const loc = r.headers.get("location") || ""; return { status: r.status, loc, msg: decodeURIComponent((/msg=([^&#]*)/.exec(loc) || [])[1] || "") }; };
const JT = "journey-test@nrgtech.ca", DROP = "onboard-lc-dropbox@nrgtech.ca";
const leadEmail = (n) => "onboard-lc-lead" + n + "@nrgtech.ca";

await j("/api/health"); await fetch(SITE + "/");
sql("CREATE TABLE IF NOT EXISTS admin_users (id INTEGER PRIMARY KEY, username TEXT)"); sql("CREATE TABLE IF NOT EXISTS admin_sessions (token TEXT, user_id INTEGER, created_at TEXT, expires_at TEXT)");
sql("INSERT OR IGNORE INTO admin_users (id, username) VALUES (79, 'lc-harness')"); sql("DELETE FROM admin_sessions WHERE token = 'lc-harness-tok'"); sql("INSERT INTO admin_sessions (token, user_id, created_at, expires_at) VALUES ('lc-harness-tok', 79, '2026-01-01T00:00:00Z', '2099-01-01T00:00:00Z')");
const C = await signin(JT, "771100");
await j("/api/me", undefined, C);
const tid = one("SELECT tenant_id FROM ag_users WHERE email = ?", [JT]).tenant_id;
const settings0 = one("SELECT settings_json FROM ag_tenants WHERE id = ?", [tid]).settings_json;
const cleanClients = () => { const ids = sql("SELECT id FROM ag_clients WHERE email LIKE 'onboard-lc-lead%'").map((r) => r.id); for (const id of ids) { for (const t of ["ag_tasks", "ag_approvals", "ag_notes"]) sql("DELETE FROM " + t + " WHERE client_id = ?", [id]); sql("DELETE FROM ag_clients WHERE id = ?", [id]); } };
cleanClients(); try { sql("DELETE FROM ag_lead_copies WHERE tenant_id = ?", [tid]); } catch (e) { /* table made by the first request */ }
sql("UPDATE ag_tenants SET settings_json = json_remove(COALESCE(settings_json, '{}'), '$.lead_copy') WHERE id = ?", [tid]);
const kr = await j("/api/setup/website", { label: "lead copy harness" }, C);
ok(kr.d && kr.d.ok && /^nrgl_/.test(kr.d.key), "lead key made for the journey tenant", kr.d);
const KEY = kr.d.key;
const lead = (n, extra) => j("/api/leads/in", Object.assign({ name: "Lena Lead" + n, email: leadEmail(n), phone: "613-555-01" + String(10 + n), message: "Interested in 12 Test Lane,\nplease call.", category: "buyer", source: "harness site", details: { address: "12 Test Lane", city: "Ottawa", listingId: "X0000001" }, consent: true }, extra || {}), undefined, { Authorization: "Bearer " + KEY });
const copies = () => sql("SELECT * FROM ag_lead_copies WHERE tenant_id = ? ORDER BY id", [tid]);
const page = async () => (await fetch(SITE + "/admin/customers", { headers: { cookie: "nrg_admin_session=lc-harness-tok" } })).text();

await page(); /* the card creates ag_lead_copies on a fresh database */
// ---------- not set: nothing copied ----------
let r = await lead(1);
ok(r.status === 200 && r.d.ok, "lead 1 accepted", r.d);
ok(copies().length === 0, "no target: no copy");
let h = await page();
ok(h.indexOf("Lead copy to the team's CRM") > 0 && h.indexOf('data-leadcopy-tenant="' + tid + '"') > 0 && h.indexOf("/api/admin/agent/tenants/" + tid + "/leadcopy") > 0, "Customers page: Lead copy card with this tenant");

// ---------- target validation ----------
let a = await adm("/api/admin/agent/tenants/" + tid + "/leadcopy", { target: "ftp://example.com/x" });
ok(/lc=error/.test(a.loc) && /email address or an https/.test(a.msg), "ftp target refused", a.msg);
a = await adm("/api/admin/agent/tenants/" + tid + "/leadcopy", { target: "https://app.nrgtech.ca/api/leads/in" });
ok(/lc=error/.test(a.loc), "a webhook on nrgtech.ca refused (no loops)", a.msg);
a = await adm("/api/admin/agent/tenants/" + tid + "/leadcopy", { target: DROP }, true);
ok(/lc=ok/.test(a.loc) && /saved and OFF/.test(a.msg), "email target saved, starts OFF", a.msg);
let cfg = JSON.parse(one("SELECT settings_json FROM ag_tenants WHERE id = ?", [tid]).settings_json).lead_copy;
ok(cfg && cfg.kind === "email" && cfg.target === DROP && cfg.on === false && cfg.set_by === "lc-harness", "setting stored: email, off, by staff", cfg);
r = await lead(2);
ok(copies().length === 0, "OFF: a lead is not copied");

// ---------- test send ----------
let n0 = await mark();
a = await adm("/api/admin/agent/tenants/" + tid + "/leadcopy/test");
let s = (await since(n0)).filter((m) => m.kind === "resend" && m.to[0] === DROP);
ok(/lc=ok/.test(a.loc) && s.length === 1 && /^\[TEST\] New lead: Test Lead NRG Agent/.test(s[0].subject) && /First Name: Test\nLast Name: Lead NRG Agent\nEmail: lead-copy-test@nrgtech\.ca/.test(s[0].text), "Send test: [TEST] email in Field: value lines", { msg: a.msg, s: s.map((m) => m.subject) });
ok(copies().length === 1 && copies()[0].test === 1 && copies()[0].status === "sent", "test copy logged as test, sent");

// ---------- ON: every lead copied ----------
a = await adm("/api/admin/agent/tenants/" + tid + "/leadcopy", { on: "1" });
ok(/lc=ok/.test(a.loc) && /is ON/.test(a.msg), "turned on", a.msg);
n0 = await mark();
r = await lead(3);
s = (await since(n0)).filter((m) => m.kind === "resend" && m.to[0] === DROP);
ok(r.d.ok && s.length === 1, "lead 3 copied by email at once", s.map((m) => m.subject));
const m3 = s[0] || { text: "" };
ok(m3.subject === "New lead: Lena Lead3 (harness site)" && m3.reply_to === leadEmail(3), "subject + Reply-To the lead", { subject: m3.subject, reply_to: m3.reply_to });
ok(/\nEmail: onboard-lc-lead3@nrgtech\.ca\n/.test(m3.text) && /\nPhone: \+16135550113\n/.test(m3.text) && /\nSource: harness site\n/.test(m3.text) && /\nLead Type: buyer\n/.test(m3.text) && /\nProperty: 12 Test Lane, Ottawa · MLS® X0000001\n/.test(m3.text) && /\nMessage: Interested in 12 Test Lane, please call\.\n/.test(m3.text) && /\nConsent: express/.test(m3.text) && /\nLead ID: NRG-\d+\n/.test(m3.text), "body: one field per line, message on one line", m3.text);
let c3 = copies().filter((c) => !c.test);
ok(c3.length === 1 && c3[0].status === "sent" && c3[0].tries === 1 && c3[0].client_id, "copy row sent after 1 try, linked to the client", c3);
ok(one("SELECT COUNT(*) AS c FROM ag_events WHERE type = 'lead_copied' AND detail LIKE ?", ["NRG-" + c3[0].id + " sent"]).c === 1, "lead_copied logged");
r = await lead(3, { message: "Second question" });
ok(copies().filter((c) => !c.test).length === 2, "a second inquiry from the same person is copied too");

// ---------- webhook target ----------
a = await adm("/api/admin/agent/tenants/" + tid + "/leadcopy", { target: "https://hooks.example.com/zap/123" });
cfg = JSON.parse(one("SELECT settings_json FROM ag_tenants WHERE id = ?", [tid]).settings_json).lead_copy;
ok(cfg.kind === "webhook" && cfg.on === false, "a new target goes back OFF", cfg);
await adm("/api/admin/agent/tenants/" + tid + "/leadcopy", { on: "1" });
n0 = await mark();
r = await lead(4);
s = (await since(n0)).filter((m) => m.kind === "webhook");
ok(s.length === 1 && s[0].body.event === "lead.created" && s[0].body.email === leadEmail(4) && s[0].body.first_name === "Lena" && s[0].body.last_name === "Lead4" && /^NRG-\d+$/.test(s[0].body.id) && s[0].body.test === false, "webhook got JSON with the lead", s[0] && s[0].body);

// ---------- failures: retries with backoff, then failed + alert, Retry ----------
await adm("/api/admin/agent/tenants/" + tid + "/leadcopy", { target: "https://hooks.example.com/fail" });
await adm("/api/admin/agent/tenants/" + tid + "/leadcopy", { on: "1" });
r = await lead(5);
ok(r.status === 200 && r.d.ok, "a failing target never blocks the lead", r.d);
let f = copies().filter((c) => !c.test).pop();
ok(f.status === "queued" && f.tries === 1 && f.error === "webhook HTTP 500", "first try failed: queued, tries 1", f);
let cr = await j("/api/cron/run", {}, C);
f = one("SELECT * FROM ag_lead_copies WHERE id = ?", [f.id]);
ok(cr.d && cr.d.ok && f.tries === 1, "cron inside the 10-minute backoff leaves it alone", { tries: f.tries, err: cr.d && cr.d.errors });
for (let i = 0; i < 4; i++) { sql("UPDATE ag_lead_copies SET last_at = '2026-01-01T00:00:00Z' WHERE id = ?", [f.id]); await j("/api/cron/run", {}, C); }
f = one("SELECT * FROM ag_lead_copies WHERE id = ?", [f.id]);
ok(f.status === "failed" && f.tries === 5, "after 5 tries: failed", f);
h = await page();
ok(h.indexOf("/api/admin/agent/leadcopy/" + f.id + "/retry") > 0, "failed copy shows a Retry button");
a = await adm("/api/admin/agent/leadcopy/" + f.id + "/retry");
ok(/lc=error/.test(a.loc) && /failed again/.test(a.msg) && one("SELECT status FROM ag_lead_copies WHERE id = ?", [f.id]).status === "queued", "Retry on a still-broken target: queued again", a.msg);
sql("UPDATE ag_lead_copies SET status = 'failed', target = 'https://hooks.example.com/zap/123' WHERE id = ?", [f.id]);
a = await adm("/api/admin/agent/leadcopy/" + f.id + "/retry");
ok(/lc=ok/.test(a.loc) && one("SELECT status FROM ag_lead_copies WHERE id = ?", [f.id]).status === "sent", "Retry after the target is fixed: sent", a.msg);
a = await adm("/api/admin/agent/leadcopy/" + copies()[0].id + "/retry");
ok(/lc=error/.test(a.loc), "a sent/test copy cannot be retried", a.msg);

// ---------- journey address: logged as sent, never emailed ----------
await adm("/api/admin/agent/tenants/" + tid + "/leadcopy", { target: "journey-leadcopy@nrgtech.ca" });
n0 = await mark();
a = await adm("/api/admin/agent/tenants/" + tid + "/leadcopy/test");
ok(/lc=ok/.test(a.loc) && (await since(n0)).filter((m) => m.kind === "resend").length === 0 && copies().pop().status === "sent", "journey target: test logged sent, nothing emailed", a.msg);

// ---------- turn off / remove ----------
await adm("/api/admin/agent/tenants/" + tid + "/leadcopy", { target: DROP });
a = await adm("/api/admin/agent/tenants/" + tid + "/leadcopy", { remove: "1" });
const before = copies().length; r = await lead(6);
ok(/lc=ok/.test(a.loc) && copies().length === before && !JSON.parse(one("SELECT settings_json FROM ag_tenants WHERE id = ?", [tid]).settings_json).lead_copy, "removed: nothing copied", a.msg);

// ---------- cleanup ----------
cleanClients(); sql("DELETE FROM ag_lead_copies WHERE tenant_id = ?", [tid]);
sql("UPDATE ag_tenants SET settings_json = ? WHERE id = ?", [settings0, tid]);
sql("DELETE FROM ag_connections WHERE tenant_id = ? AND kind = 'website'", [tid]);
sql("DELETE FROM admin_sessions WHERE token = 'lc-harness-tok'");
ok(!one("SELECT id FROM ag_clients WHERE email LIKE 'onboard-lc-%'") && !one("SELECT id FROM ag_lead_copies WHERE tenant_id = ?", [tid]), "cleanup: no lead-copy test rows left");
console.log("\n" + passes + " passed, " + fails + " failed");
process.exit(fails ? 1 : 0);
