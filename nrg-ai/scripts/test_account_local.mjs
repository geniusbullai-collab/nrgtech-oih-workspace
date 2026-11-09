// Local account harness (go-live step 3): export, delete, purge, caps, support, honeypot + rate limit. Needs nrgtech-local :8790 and nrg-agent-local :8791.
import { execFileSync } from "child_process"; import path from "path";
const PUB = "http://127.0.0.1:8790", APP = "http://127.0.0.1:8791", S = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
let fails = 0; const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 400)))); if (!c) fails++; };
const sql = (q) => JSON.parse(execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "sql", q], { encoding: "utf8" }).replace(/^RUN:/, ""));
const j = async (base, p, body, cookie, headers) => { const r = await fetch(base + p, { method: body ? "POST" : "GET", headers: Object.assign({ "content-type": "application/json", origin: base }, cookie ? { cookie } : {}, headers || {}), body: body ? JSON.stringify(body) : undefined }); let d = null; try { d = await r.clone().json(); } catch (e) { d = { text: (await r.text()).slice(0, 200) }; } return { status: r.status, d, headers: r.headers }; };
const signin = async (em, code) => { execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", em, code]); const r = await j(APP, "/api/auth/verify", { email: em, code }); return { cookie: (r.headers.get("set-cookie") || "").split(";")[0], d: r.d }; };
const em = "acct.owner@example.com", mem = "acct.member@example.com";
for (const e of [em, mem, "hp.bot@example.com", "rl1@example.com", "rl2@example.com", "rl3@example.com", "rl4@example.com", "old.trial@example.com"]) { sql("DELETE FROM ag_sessions WHERE user_id IN (SELECT id FROM ag_users WHERE email = '" + e + "')"); sql("DELETE FROM ag_tenants WHERE owner_user_id IN (SELECT id FROM ag_users WHERE email = '" + e + "')"); sql("DELETE FROM ag_users WHERE email = '" + e + "'"); sql("DELETE FROM nrg_agent_waitlist WHERE email = '" + e + "'"); sql("DELETE FROM nrg_customers WHERE email = '" + e + "'"); }
// --- honeypot + rate limit on the public form
let r = await j(PUB, "/api/nrg-agent/trial", { name: "Bot", email: "hp.bot@example.com", segment: "solo", consent: true, website: "http://spam" });
ok(r.status === 200 && r.d.ok && sql("SELECT COUNT(*) c FROM nrg_agent_waitlist WHERE email='hp.bot@example.com'")[0].c === 0, "honeypot: fake success, no row");
for (const n of [1, 2, 3]) { r = await j(PUB, "/api/nrg-agent/trial", { name: "RL " + n, email: "rl" + n + "@example.com", segment: "solo", consent: true }, null, { "cf-connecting-ip": "203.0.113.9" }); }
ok(r.status === 200 && r.d.ok, "rate limit: third sign-up from one IP still accepted");
r = await j(PUB, "/api/nrg-agent/trial", { name: "RL 4", email: "rl4@example.com", segment: "solo", consent: true }, null, { "cf-connecting-ip": "203.0.113.9" });
ok(r.status === 429 && /Too many sign-ups/.test(r.d.error), "rate limit: fourth from the same IP refused", r);
ok(sql("SELECT ip_hash FROM nrg_agent_waitlist WHERE email='rl1@example.com'")[0].ip_hash && sql("SELECT ip_hash FROM nrg_agent_waitlist WHERE email='rl1@example.com'")[0].ip_hash.length === 32, "ip stored as a hash only");
// --- a team owner with a member, a texting number and an active Stripe sub
sql("INSERT INTO nrg_customers (created_at, updated_at, email, name, segment, billing, package_id, service_ids, stripe_session_id, stripe_subscription_id, status, agent_tier) VALUES ('2026-11-05T00:00:00Z','2026-11-05T00:00:00Z','" + em + "','Acct Owner','team','monthly',NULL,'','cs_test_local_acct','sub_local_acct','active','team')");
let s = await signin(em, "445566"); const C = s.cookie; ok(s.d.ok && s.d.access.plan === "team", "owner signed in");
r = await j(APP, "/api/setup/sms", { area_code: "343" }, C); ok(r.d.ok, "owner bought a number", r.d);
r = await j(APP, "/api/setup/team/invite", { email: mem, name: "Acct Member" }, C); ok(r.d.ok, "member invited");
r = await j(APP, "/api/chat", { message: "Remind me to call Priya Friday at 10" }, C); ok(r.d.ok, "owner chat works", r.d);
sql("INSERT INTO ag_tasks (user_id, title, status, created_at) VALUES ((SELECT id FROM ag_users WHERE email='" + em + "'),'Call Priya','open','2026-11-09T00:00:00Z')");
r = await j(APP, "/api/support", { message: "" }, C); ok(r.status === 400, "support: empty refused");
r = await j(APP, "/api/support", { message: "The morning brief did not arrive today." }, C); ok(r.d.ok && /A person replies to acct.owner/.test(r.d.text), "support: sent", r.d);
// export
const ex = await fetch(APP + "/api/account/export", { headers: { cookie: C } }); const exj = await ex.json();
ok(ex.status === 200 && /attachment; filename="nrg-agent-export-/.test(ex.headers.get("content-disposition") || "") && exj.profile.email === em && Array.isArray(exj.tasks) && exj.tasks.length >= 1 && exj.connections.some((c) => c.kind === "twilio") && !JSON.stringify(exj).includes("cred_enc"), "export: file with profile, tasks, connections, no credentials", { cd: ex.headers.get("content-disposition"), tasks: exj.tasks && exj.tasks.length });
// delete: wrong confirm, then real
r = await j(APP, "/api/account/delete", { confirm: "nope" }, C); ok(r.status === 400, "delete: wrong confirmation refused");
const tid = s.d.user.tenant.id;
r = await j(APP, "/api/account/delete", { confirm: em.toUpperCase() }, C);
ok(r.d.ok && r.d.owner && r.d.deleted === 2 && /cancels at period end|cancel/.test(r.d.subscription || ""), "delete: owner + member removed, Stripe cancel attempted", r.d);
ok(sql("SELECT COUNT(*) c FROM ag_users WHERE email IN ('" + em + "','" + mem + "')")[0].c === 0 && sql("SELECT COUNT(*) c FROM ag_tenants WHERE id=" + tid)[0].c === 0 && sql("SELECT COUNT(*) c FROM ag_connections WHERE tenant_id=" + tid)[0].c === 0, "delete: users, tenant and connections gone");
ok(sql("SELECT status FROM nrg_customers WHERE email='" + em + "'")[0].status === "canceling" && sql("SELECT COUNT(*) c FROM ag_events WHERE type='account_deleted'")[0].c >= 1, "delete: customer marked canceling, event logged");
r = await j(APP, "/api/me", null, C); ok(r.status === 401, "delete: session gone");
// internal account refuses deletion
let jt = await signin("journey-test@nrgtech.ca", "445567"); r = await j(APP, "/api/account/delete", { confirm: "journey-test@nrgtech.ca" }, jt.cookie); ok(r.status === 400 && /NRGTech-managed/.test(r.d.error), "delete: internal account refused");
// --- purge: a trial that ended 40 days ago
sql("INSERT INTO nrg_agent_waitlist (created_at, updated_at, email, name, segment, status, trial_ends, consent_text, consent_at) VALUES ('2026-09-01T00:00:00Z','2026-09-01T00:00:00Z','old.trial@example.com','Old Trial','solo','trial','" + new Date(Date.now() - 40 * 86400000).toISOString() + "','c','2026-09-01T00:00:00Z')");
sql("INSERT INTO ag_users (email, name, segment, settings_json, created_at) VALUES ('old.trial@example.com','Old Trial','solo','{}','2026-09-01T00:00:00Z')");
const oid = sql("SELECT id FROM ag_users WHERE email='old.trial@example.com'")[0].id;
sql("INSERT INTO ag_clients (user_id, name, created_at, updated_at) VALUES (" + oid + ",'Ghost Client','2026-09-02T00:00:00Z','2026-09-02T00:00:00Z')");
sql("DELETE FROM ag_jobs WHERE name='purge'");
r = await j(APP, "/api/cron/run", { purge: true }, jt.cookie); ok(r.d.ok && r.d.purged === 1, "purge: the 40-day-old trial account was deleted", r.d);
ok(sql("SELECT COUNT(*) c FROM ag_users WHERE email='old.trial@example.com'")[0].c === 0 && sql("SELECT COUNT(*) c FROM ag_clients WHERE user_id=" + oid)[0].c === 0 && sql("SELECT status FROM nrg_agent_waitlist WHERE email='old.trial@example.com'")[0].status === "removed", "purge: user, clients gone; waitlist row marked removed");
r = await j(APP, "/api/cron/run", { purge: true }, jt.cookie); ok(r.d.ok && !r.d.purged && sql("SELECT COUNT(*) c FROM ag_users WHERE email='journey-test@nrgtech.ca'")[0].c === 1, "purge: second run deletes nothing more, internal accounts untouched", r.d);
// --- trial caps: a trial user over the daily message count is told so
const tem = "capped.trial@example.com"; sql("DELETE FROM ag_users WHERE email='" + tem + "'"); sql("DELETE FROM nrg_agent_waitlist WHERE email='" + tem + "'");
await j(PUB, "/api/nrg-agent/trial", { name: "Capped Trial", email: tem, segment: "solo", consent: true });
const ct = await signin(tem, "445568");
const cid = sql("SELECT id FROM ag_users WHERE email='" + tem + "'")[0].id;
for (let i = 0; i < 150; i++) sql("INSERT INTO ag_messages (user_id, role, text, created_at) VALUES (" + cid + ",'user','m','" + new Date().toISOString() + "')");
r = await j(APP, "/api/chat", { message: "one more" }, ct.cookie); ok(r.status === 429 && r.d.cap && /150 trial messages/.test(r.d.error), "cap: 151st trial message of the day refused", r.d);
sql("DELETE FROM ag_messages WHERE user_id=" + cid); sql("INSERT INTO ag_events (user_id, type, detail, created_at) VALUES (" + cid + ",'chat_usage','{\"cost_usd\":5.5}','" + new Date(Date.now() - 3 * 86400000).toISOString() + "')"); /* dated 3 days ago so the daily ceiling does not fire first */
r = await j(APP, "/api/chat", { message: "hello" }, ct.cookie); ok(r.status === 429 && /AI allowance/.test(r.d.error), "cap: trial over US$5 refused", r.d);
sql("DELETE FROM ag_events WHERE user_id=" + cid + " AND type='chat_usage'");
r = await j(APP, "/api/chat", { message: "hello" }, ct.cookie); ok(r.d.ok, "cap: cleared trial chats again");
console.log(fails ? "\n" + fails + " FAILED" : "\nALL PASSED"); process.exit(fails ? 1 : 0);
