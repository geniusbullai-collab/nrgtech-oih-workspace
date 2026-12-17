// Local harness: B7 per-tenant sending domain (ONBOARD-B7, 2026-12-17). Needs the onboard build copy's servers (site :8792, app :8793, same
// AG_LOCAL_DB, Resend emails + domains mocked: a domain named *pending* never verifies, *refuse* answers like a send-only key). Uses
// journey-test@nrgtech.ca's own tenant (no Outlook/Gmail connected locally) and @nrgtech.ca recipients; restores its settings at the end.
//   AG_LOCAL_DB=<sqlite> node scripts/test_senddomain_local.mjs
import { execFileSync } from "child_process"; import path from "path";
const APP = process.env.AG_APP || "http://127.0.0.1:8793", SITE = process.env.AG_SITE || "http://127.0.0.1:8792", S = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
let fails = 0, passes = 0; const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 600)))); if (!c) fails++; else passes++; };
const sql = (q, params) => JSON.parse(execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "sql", q].concat(params ? [JSON.stringify(params)] : []), { encoding: "utf8" }).replace(/^RUN:/, ""));
const one = (q, p) => sql(q, p)[0];
const signin = async (em, code) => { execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", em, code]); const r = await fetch(APP + "/api/auth/verify", { method: "POST", headers: { "content-type": "application/json", origin: APP }, body: JSON.stringify({ email: em, code }) }); return (r.headers.get("set-cookie") || "").split(";")[0]; };
const logs = async () => [await (await fetch(SITE + "/__local/sent")).json(), await (await fetch(APP + "/__local/sent")).json()];
const mark = async () => (await logs()).map((l) => l.length);
const since = async (n) => (await logs()).flatMap((l, i) => l.slice(n[i]));
const adm = async (tid, form) => { const r = await fetch(SITE + "/api/admin/agent/tenants/" + tid + "/senddomain", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: SITE, cookie: "nrg_admin_session=sd-harness-tok" }, body: new URLSearchParams(form || {}).toString(), redirect: "manual" }); const loc = r.headers.get("location") || ""; return { status: r.status, loc, ok: /sd=ok/.test(loc), msg: decodeURIComponent((/msg=([^&#]*)/.exec(loc) || [])[1] || "") }; };
const page = async () => (await fetch(SITE + "/admin/customers", { headers: { cookie: "nrg_admin_session=sd-harness-tok" } })).text();
const JT = "journey-test@nrgtech.ca", CLIENT = "onboard-sd-client@nrgtech.ca", DOM = "journeyteam.example", FROM = "agent@journeyteam.example";

await fetch(APP + "/api/health"); await fetch(SITE + "/");
sql("CREATE TABLE IF NOT EXISTS admin_users (id INTEGER PRIMARY KEY, username TEXT)"); sql("CREATE TABLE IF NOT EXISTS admin_sessions (token TEXT, user_id INTEGER, created_at TEXT, expires_at TEXT)");
sql("INSERT OR IGNORE INTO admin_users (id, username) VALUES (77, 'sd-harness')"); sql("DELETE FROM admin_sessions WHERE token = 'sd-harness-tok'"); sql("INSERT INTO admin_sessions (token, user_id, created_at, expires_at) VALUES ('sd-harness-tok', 77, '2026-01-01T00:00:00Z', '2099-01-01T00:00:00Z')");
const C = await signin(JT, "772200");
await fetch(APP + "/api/me", { headers: { cookie: C } });
const me = one("SELECT id, tenant_id FROM ag_users WHERE email = ?", [JT]), tid = me.tenant_id;
const settings0 = one("SELECT settings_json FROM ag_tenants WHERE id = ?", [tid]).settings_json;
sql("UPDATE ag_tenants SET settings_json = json_remove(COALESCE(settings_json, '{}'), '$.send_domain', '$.lead_copy') WHERE id = ?", [tid]);
const cfg = () => JSON.parse(one("SELECT settings_json FROM ag_tenants WHERE id = ?", [tid]).settings_json || "{}").send_domain;
const conns = sql("SELECT kind FROM ag_connections WHERE user_id = ? AND kind IN ('microsoft','google')", [me.id]);
ok(conns.length === 0, "journey owner has no mailbox connected locally (the case B7 is for)", conns);
const draft = () => { sql("INSERT INTO ag_approvals (user_id, kind, to_addr, subject, body, lead_source, status, created_at, updated_at) VALUES (?, 'email', ?, 'Your showing', 'Hi, see you Saturday.', 'harness', 'waiting', '2026-12-17T00:00:00Z', '2026-12-17T00:00:00Z')", [me.id, CLIENT]); return one("SELECT max(id) AS id FROM ag_approvals WHERE user_id = ?", [me.id]).id; };
const tap = async (id) => { const r = await fetch(APP + "/api/approvals/" + id + "/send", { method: "POST", headers: { "content-type": "application/json", origin: APP, cookie: C }, body: "{}" }); let d = null; try { d = await r.json(); } catch (e) { d = null; } return { status: r.status, d }; };
const toClient = (n0) => since(n0).then((s) => s.filter((m) => m.kind === "resend" && m.to && m.to[0] === CLIENT));

// ---------- card + validation ----------
let h = await page();
ok(h.indexOf('id="senddomain"') > 0 && h.indexOf('data-senddomain-tenant="' + tid + '"') > 0, "Customers page: Sending domain card with this tenant");
let a = await adm(tid, { action: "add", domain: "not a domain" }); ok(!a.ok && /Enter a domain/.test(a.msg), "bad domain refused", a.msg);
a = await adm(tid, { action: "add", domain: "mail.nrgtech.ca" }); ok(!a.ok, "an nrgtech.ca domain refused", a.msg);
a = await adm(tid, { action: "add", domain: "refuse-test.example" }); ok(!a.ok && /RESEND_DOMAINS_KEY/.test(a.msg) && !cfg(), "a send-only Resend key is explained, nothing saved", a.msg);
a = await adm(tid, { action: "check" }); ok(!a.ok && /add a domain first/.test(a.msg), "check without a domain refused");

// ---------- a domain that never verifies ----------
let n0 = await mark();
a = await adm(tid, { action: "add", domain: "https://www.Team-Pending.example/" });
let c = cfg();
ok(a.ok && c && c.domain === "team-pending.example" && c.on === false && c.records.length === 3 && !!c.set_by, "domain added (URL cleaned), 3 DNS records stored, OFF", { msg: a.msg, c });
h = await page();
ok(h.indexOf("resend._domainkey") > 0 && h.indexOf("v=spf1 include:amazonses.com") > 0 && h.indexOf("feedback-smtp.us-east-1.amazonses.com") > 0, "card shows the DNS records");
a = await adm(tid, { action: "check" }); c = cfg();
ok(/is pending/.test(a.msg) && c.status === "pending", "Check now: pending", a.msg);
ok(h.indexOf('name="action" value="on"') < 0, "no Turn on button before verification");
a = await adm(tid, { action: "on" }); ok(!a.ok && /not verified yet/.test(a.msg) && !cfg().on, "Turn on refused while pending", a.msg);
a = await adm(tid, { action: "test", test_to: "onboard-sd-test@nrgtech.ca" }); ok(!a.ok && /not verified/.test(a.msg), "test refused while pending", a.msg);
/* a domain that drops out of "verified": the cron switches it off */
sql("UPDATE ag_tenants SET settings_json = json_set(settings_json, '$.send_domain.status', 'verified', '$.send_domain.on', json('true'), '$.send_domain.checked_at', '2026-01-01T00:00:00Z', '$.send_domain.senders', json(?)) WHERE id = ?", [JSON.stringify({ [me.id]: "agent@team-pending.example" }), tid]);
await fetch(APP + "/api/cron/run", { method: "POST", headers: { "content-type": "application/json", origin: APP, cookie: C }, body: "{}" });
c = cfg(); ok(c.on === false && c.status !== "verified" && /Resend says/.test(c.off_reason || ""), "cron: a domain no longer verified (here: unknown to Resend) is switched off", c);
a = await adm(tid, { action: "add", domain: DOM }); ok(!a.ok && /Remove it first/.test(a.msg), "a second domain needs Remove first");
a = await adm(tid, { action: "remove" });
let del = (await since(n0)).filter((m) => m.kind === "resend-domains" && m.method === "DELETE");
ok(a.ok && !cfg() && del.length === 1, "Remove: gone here and deleted in Resend", a.msg);

// ---------- a domain that verifies ----------
a = await adm(tid, { action: "add", domain: DOM });
a = await adm(tid, { action: "check" }); c = cfg();
ok(/is verified/.test(a.msg) && c.status === "verified" && c.on === false, "Check now: verified, still OFF", a.msg);
let id = draft(); n0 = await mark();
let r = await tap(id);
ok(r.status !== 200 && (await toClient(n0)).length === 0 && one("SELECT status FROM ag_approvals WHERE id = ?", [id]).status === "waiting", "verified but OFF: nothing goes out through the domain, draft back to waiting", r);
a = await adm(tid, { action: "on" }); ok(!a.ok && /From address first/.test(a.msg), "Turn on needs a From address", a.msg);
a = await adm(tid, { ["action"]: "senders", ["from_" + me.id]: "agent@otherdomain.example" }); ok(!a.ok && /not addresses at/.test(a.msg), "From address at another domain refused", a.msg);
a = await adm(tid, { ["action"]: "senders", ["from_" + me.id]: FROM.toUpperCase() }); ok(a.ok && cfg().senders[String(me.id)] === FROM, "From address saved (lower-cased)", a.msg);
n0 = await mark();
a = await adm(tid, { action: "test", test_to: "onboard-sd-test@nrgtech.ca" });
let t = (await since(n0)).filter((m) => m.kind === "resend" && m.to[0] === "onboard-sd-test@nrgtech.ca");
ok(a.ok && t.length === 1 && /<agent@journeyteam\.example>$/.test(t[0].from) && t[0].reply_to === JT && /journeyteam\.example/.test(t[0].subject), "Send test: from the domain, Reply-To the agent", { msg: a.msg, t });
n0 = await mark();
a = await adm(tid, { action: "test", test_to: "journey-sd@nrgtech.ca" });
ok(a.ok && (await since(n0)).filter((m) => m.kind === "resend").length === 0, "a journey address as test target is never emailed", a.msg);
a = await adm(tid, { action: "on" }); ok(a.ok && cfg().on === true, "Turn on", a.msg);

// ---------- routing ----------
id = draft(); n0 = await mark();
r = await tap(id);
let m = await toClient(n0);
ok(r.status === 200 && r.d.ok && m.length === 1, "ON: a member without a mailbox sends through the domain", r);
ok(m[0] && /^"[^"]*" <agent@journeyteam\.example>$/.test(m[0].from) && m[0].reply_to === JT && !m[0].bcc && /see you Saturday/.test(m[0].html), "From the agent at the domain, Reply-To the agent's mailbox, no Bcc", m[0]);
ok(one("SELECT status FROM ag_approvals WHERE id = ?", [id]).status === "sent" && one("SELECT COUNT(*) AS c FROM ag_events WHERE user_id = ? AND type = 'mail_sent' AND detail LIKE ?", [me.id, "domain agent@journeyteam.example new to " + CLIENT + "%"]).c >= 1, "draft sent + logged as a domain send");
await adm(tid, { action: "bcc", bcc: "1" });
id = draft(); n0 = await mark(); await tap(id); m = await toClient(n0);
ok(cfg().bcc === true && m.length === 1 && Array.isArray(m[0].bcc) && m[0].bcc[0] === JT, "Copy to agent: Bcc the agent's mailbox", m[0] && m[0].bcc);
await adm(tid, { action: "bcc", bcc: "0" });
/* a member without a From address keeps the mailbox route */
sql("UPDATE ag_tenants SET settings_json = json_set(settings_json, '$.send_domain.senders', json('{}')) WHERE id = ?", [tid]);
id = draft(); n0 = await mark(); r = await tap(id);
ok(r.status !== 200 && (await toClient(n0)).length === 0, "no From address for this member: mailbox route (not the domain)", r);
await adm(tid, { ["action"]: "senders", ["from_" + me.id]: FROM });
a = await adm(tid, { action: "off" });
id = draft(); n0 = await mark(); r = await tap(id);
ok(a.ok && cfg().on === false && r.status !== 200 && (await toClient(n0)).length === 0, "Turn off: back to the mailbox route", a.msg);

// ---------- cleanup ----------
n0 = await mark();
a = await adm(tid, { action: "remove" });
ok(a.ok && (await since(n0)).some((x) => x.kind === "resend-domains" && x.method === "DELETE"), "removed (Resend DELETE)");
sql("DELETE FROM ag_approvals WHERE user_id = ? AND to_addr = ?", [me.id, CLIENT]);
sql("UPDATE ag_tenants SET settings_json = ? WHERE id = ?", [settings0, tid]);
sql("DELETE FROM admin_sessions WHERE token = 'sd-harness-tok'");
ok(!one("SELECT id FROM ag_approvals WHERE to_addr = ?", [CLIENT]), "cleanup: no harness drafts left");
console.log("\n" + passes + " passed, " + fails + " failed");
process.exit(fails ? 1 : 0);
