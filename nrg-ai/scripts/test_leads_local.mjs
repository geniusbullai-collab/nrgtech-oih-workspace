// Local lead-key harness (brief G, 2026-11-09): uppercased/padded key accepted, refusals logged, lead jobs metered. Needs nrg-agent-local :8791.
import { execFileSync } from "child_process"; import path from "path";
const APP = "http://127.0.0.1:8791", S = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
let fails = 0; const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 400)))); if (!c) fails++; };
const sql = (q) => JSON.parse(execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "sql", q], { encoding: "utf8" }).replace(/^RUN:/, ""));
const j = async (p, body, cookie, headers, raw) => { const r = await fetch(APP + p, { method: body !== undefined ? "POST" : "GET", headers: Object.assign({ "content-type": "application/json", origin: APP }, cookie ? { cookie } : {}, headers || {}), body: raw !== undefined ? raw : body !== undefined ? JSON.stringify(body) : undefined }); let d = null; try { d = await r.clone().json(); } catch (e) { d = { text: (await r.text()).slice(0, 200) }; } return { status: r.status, d }; };
const signin = async (em, code) => { execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", em, code]); const r = await fetch(APP + "/api/auth/verify", { method: "POST", headers: { "content-type": "application/json", origin: APP }, body: JSON.stringify({ email: em, code }) }); return (r.headers.get("set-cookie") || "").split(";")[0]; };
const em = "leadkey.owner@example.com";
sql("DELETE FROM ag_sessions WHERE user_id IN (SELECT id FROM ag_users WHERE email='" + em + "')"); sql("DELETE FROM ag_connections WHERE tenant_id IN (SELECT tenant_id FROM ag_users WHERE email='" + em + "')"); sql("DELETE FROM ag_tenants WHERE owner_user_id IN (SELECT id FROM ag_users WHERE email='" + em + "')"); sql("DELETE FROM ag_users WHERE email='" + em + "'"); sql("DELETE FROM nrg_customers WHERE email='" + em + "'"); sql("DELETE FROM ag_events WHERE type='lead_refused'");
sql("INSERT INTO nrg_customers (created_at, updated_at, email, name, segment, billing, package_id, service_ids, stripe_session_id, status, agent_tier) VALUES ('2026-11-09T00:00:00Z','2026-11-09T00:00:00Z','" + em + "','Lead Owner','solo','monthly',NULL,'','cs_test_local_leadkey','active','solo-pro')");
const C = await signin(em, "667788");
let r = await j("/api/setup/website", { label: "harness site" }, C); ok(r.d.ok && /^nrgl_[a-f0-9]{32}$/.test(r.d.key), "lead key made", r.d);
const key = r.d.key, tid = sql("SELECT tenant_id FROM ag_users WHERE email='" + em + "'")[0].tenant_id;
r = await j("/api/leads/in", { name: "Upper Case", email: "upper.case@example.com", message: "Looking in Barrhaven" }, null, { Authorization: "Bearer " + key.toUpperCase() }); ok(r.status === 200 && r.d.ok, "UPPERCASED key accepted (200)", r.d);
r = await j("/api/leads/in", { name: "Padded", email: "padded@example.com" }, null, { Authorization: "Bearer   " + key + "  " }); ok(r.status === 200 && r.d.ok, "padded key accepted (200)", r.d);
r = await j("/api/leads/in", { name: "x", email: "x@example.com" }, null, { Authorization: "Bearer nrgl_" + "0".repeat(32) }); ok(r.status === 401, "wrong key → 401");
let ev = sql("SELECT detail FROM ag_events WHERE type='lead_refused' ORDER BY id DESC LIMIT 1")[0]; ok(ev && /^Unknown lead key\. · nrgl_0000… \(37 chars\)$/.test(ev.detail), "refusal logged with key prefix + length, no tenant", ev);
r = await fetch(APP + "/api/leads/in", { method: "POST", headers: { Authorization: "Bearer " + key, "content-type": "application/json" }, body: "not json" }); ok(r.status === 400, "bad JSON with a good key → 400");
ev = sql("SELECT detail FROM ag_events WHERE type='lead_refused' ORDER BY id DESC LIMIT 1")[0]; ok(ev && new RegExp("^Send JSON\\. · nrgl_.* · tenant " + tid + "$").test(ev.detail), "bad-JSON refusal names the tenant", ev);
r = await j("/api/leads/in", { name: "No Contact" }, null, { Authorization: "Bearer " + key }); ok(r.status === 400 && /email or a phone/.test(r.d.error), "lead without email/phone → 400");
ok(sql("SELECT COUNT(*) c FROM ag_events WHERE type='lead_refused'")[0].c === 3, "three refusals logged in all");
// brief D: a kvCore placeholder email is no email; the lead falls back to the phone, or is refused without one
const uid = sql("SELECT id FROM ag_users WHERE email='" + em + "'")[0].id; sql("DELETE FROM ag_clients WHERE user_id=" + uid + " AND (email LIKE '%kvleads%' OR phone='+16478045602')");
r = await j("/api/leads/in", { name: "Kv Lead", email: "6478045602@kvleads.com", phone: "647-804-5602", message: "hi" }, null, { Authorization: "Bearer " + key }); ok(r.status === 200 && r.d.ok, "placeholder email + phone → accepted via phone", r.d);
const kv = sql("SELECT email, phone FROM ag_clients WHERE user_id=" + uid + " AND name='Kv Lead'")[0]; ok(kv && kv.email === null && kv.phone === "+16478045602", "client stored with no email and the phone", kv);
r = await j("/api/leads/in", { name: "Kv Only", email: "4165550000@kvleads.com" }, null, { Authorization: "Bearer " + key }); ok(r.status === 400 && /CRM placeholder/.test(r.d.error), "placeholder email alone → refused with the reason", r.d);
// drafts and sends to a placeholder are refused with one line (journey account runs tools directly)
const jt = await signin("journey-test@nrgtech.ca", "667799");
r = await j("/api/tools/run", { name: "draft_message", input: { channel: "email", to: "6478045602@kvleads.com", body: "Hello" } }, jt); ok(r.d.ok && r.d.result.error && /not a real mailbox/.test(r.d.result.error), "draft_message to a placeholder → one-line refusal", r.d.result);
r = await j("/api/tools/run", { name: "draft_message", input: { channel: "text", to: "+16478045602", body: "Hello" } }, jt); ok(r.d.ok && !r.d.result.error, "text draft to the phone still works");
r = await j("/api/mail/send", { to: "6478045602@kvleads.com", subject: "x", body: "Hello" }, jt); ok(r.status !== 200 || (r.d.error && /not a real mailbox/.test(r.d.error)), "mail send to a placeholder refused", r.d);
const metered = sql("SELECT detail FROM ag_events WHERE type='job_usage' AND detail LIKE '%\"job\":\"lead_reply\"%' ORDER BY id DESC LIMIT 1")[0];
ok(metered && JSON.parse(metered.detail).model === "claude-haiku-5-5" && typeof JSON.parse(metered.detail).cost_usd === "number", "lead_reply job_usage carries model + cost", metered);
const js = await (await fetch(APP + "/app.js")).text(); ok(js.length > 1000, "app still serves");
console.log(fails ? "\n" + fails + " FAILED" : "\nALL PASSED"); process.exit(fails ? 1 : 0);
