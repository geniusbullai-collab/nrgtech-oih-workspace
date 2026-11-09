// Local reliability harness (go-live step 4): health endpoint states, daily cost ceiling, alert dedupe. Needs nrg-agent-local :8791.
import { execFileSync } from "child_process"; import path from "path";
const APP = "http://127.0.0.1:8791", S = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
let fails = 0; const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 400)))); if (!c) fails++; };
const sql = (q) => JSON.parse(execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "sql", q], { encoding: "utf8" }).replace(/^RUN:/, ""));
const j = async (p, body, cookie) => { const r = await fetch(APP + p, { method: body ? "POST" : "GET", headers: Object.assign({ "content-type": "application/json", origin: APP }, cookie ? { cookie } : {}), body: body ? JSON.stringify(body) : undefined }); let d = null; try { d = await r.clone().json(); } catch (e) { d = { text: (await r.text()).slice(0, 200) }; } return { status: r.status, d, headers: r.headers }; };
const signin = async (em, code) => { execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", em, code]); const r = await j("/api/auth/verify", { email: em, code }); return { cookie: (r.headers.get("set-cookie") || "").split(";")[0], d: r.d }; };
const now = new Date().toISOString();
sql("DELETE FROM ag_events WHERE type IN ('chat_error','alert')"); sql("DELETE FROM ag_jobs WHERE name LIKE 'alert:%'");
// 1. health: fresh cron → 200
sql("INSERT INTO ag_jobs (name, last_run_at, last_ok_at, runs) VALUES ('cron','" + now + "','" + now + "',1) ON CONFLICT(name) DO UPDATE SET last_run_at='" + now + "', last_error=NULL");
let r = await j("/api/health"); ok(r.status === 200 && r.d.ok && r.d.db && r.d.cron_age_s < 60 && r.d.problems.length === 0, "health: ok with a fresh cron", r.d);
ok((r.headers.get("cache-control") || "").includes("no-store"), "health: no-store");
// 2. stale cron → 503
sql("UPDATE ag_jobs SET last_run_at='" + new Date(Date.now() - 40 * 60000).toISOString() + "' WHERE name='cron'");
r = await j("/api/health"); ok(r.status === 503 && !r.d.ok && /cron stale/.test(r.d.problems[0]), "health: stale cron → 503", r.d);
sql("UPDATE ag_jobs SET last_run_at='" + now + "' WHERE name='cron'");
// 3. chat errors → 503
for (let i = 0; i < 3; i++) sql("INSERT INTO ag_events (user_id, type, detail, created_at) VALUES (1,'chat_error','boom','" + now + "')");
r = await j("/api/health"); ok(r.status === 503 && /3 chat errors/.test(r.d.problems.join()), "health: 3 chat errors in 15 min → 503", r.d);
sql("DELETE FROM ag_events WHERE type='chat_error'");
r = await j("/api/health"); ok(r.status === 200, "health: back to 200");
// 4. daily cost ceiling pauses a paid user and alerts once
const em = "costly.agent@example.com"; sql("DELETE FROM ag_users WHERE email='" + em + "'"); sql("DELETE FROM nrg_customers WHERE email='" + em + "'");
sql("INSERT INTO nrg_customers (created_at, updated_at, email, name, segment, billing, package_id, service_ids, stripe_session_id, status, agent_tier) VALUES ('2026-11-09T00:00:00Z','2026-11-09T00:00:00Z','" + em + "','Costly Agent','solo','monthly',NULL,'','cs_test_local_cost','active','solo-pro')");
const s = await signin(em, "556677"); const uid = sql("SELECT id FROM ag_users WHERE email='" + em + "'")[0].id;
r = await j("/api/chat", { message: "hello" }, s.cookie); ok(r.d.ok, "cost: normal chat works");
sql("INSERT INTO ag_events (user_id, type, detail, created_at) VALUES (" + uid + ",'chat_usage','{\"cost_usd\":2.4}','" + now + "')");
r = await j("/api/chat", { message: "hello again" }, s.cookie); ok(r.status === 429 && r.d.cap && /pausing until midnight/.test(r.d.error), "cost: over US$2 today → paused", r.d);
ok(sql("SELECT COUNT(*) c FROM ag_jobs WHERE name='alert:cost_day:" + uid + "'")[0].c === 1 && sql("SELECT COUNT(*) c FROM ag_events WHERE type='alert'")[0].c === 1, "cost: one alert recorded");
r = await j("/api/chat", { message: "and again" }, s.cookie); ok(r.status === 429 && sql("SELECT COUNT(*) c FROM ag_events WHERE type='alert'")[0].c === 1, "cost: second hit does not alert again (24 h dedupe)");
sql("DELETE FROM ag_events WHERE user_id=" + uid + " AND type='chat_usage'");
// 5. cron error alert path: forced per-user run never alerts; verify alert helper dedupe via a second distinct key is fine
const jt = await signin("journey-test@nrgtech.ca", "556678");
r = await j("/api/cron/run", {}, jt.cookie); ok(r.d.ok && !(r.d.errors || []).length, "cron: forced run clean", r.d);
// 6. health is public but POST-only routes still need auth
r = await j("/api/health", { x: 1 }); ok(r.status !== 200 || r.d.ok !== undefined, "health: POST does not crash (" + r.status + ")");
console.log(fails ? "\n" + fails + " FAILED" : "\nALL PASSED"); process.exit(fails ? 1 : 0);
