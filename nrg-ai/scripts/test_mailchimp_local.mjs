// Local Mailchimp harness (brief C, 2026-11-09): members differing only by case/whitespace become ONE client; a second overlapping run is skipped. Needs nrg-agent-local :8791 restarted after the mock change.
import { execFileSync } from "child_process"; import path from "path";
const APP = "http://127.0.0.1:8791", S = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
let fails = 0; const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 400)))); if (!c) fails++; };
const sql = (q) => JSON.parse(execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "sql", q], { encoding: "utf8" }).replace(/^RUN:/, ""));
const j = async (p, body, cookie) => { const r = await fetch(APP + p, { method: body ? "POST" : "GET", headers: Object.assign({ "content-type": "application/json", origin: APP }, cookie ? { cookie } : {}), body: body ? JSON.stringify(body) : undefined }); return { status: r.status, d: await r.json() }; };
const signin = async (em, code) => { execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", em, code]); const r = await fetch(APP + "/api/auth/verify", { method: "POST", headers: { "content-type": "application/json", origin: APP }, body: JSON.stringify({ email: em, code }) }); return (r.headers.get("set-cookie") || "").split(";")[0]; };
const em = "setup.owner@example.com"; const C = await signin(em, "990011");
const uid = sql("SELECT id FROM ag_users WHERE email='" + em + "'")[0].id, tid = sql("SELECT tenant_id FROM ag_users WHERE email='" + em + "'")[0].tenant_id;
sql("DELETE FROM ag_clients WHERE user_id=" + uid + " AND lower(email) = 'mark.lalonde@example.com'"); sql("DELETE FROM ag_connections WHERE tenant_id=" + tid + " AND kind='mailchimp'");
let r = await j("/api/setup/mailchimp", { api_key: "localkey-us18", list_id: "list1" }, C); ok(r.d.ok, "mailchimp connected + first page synced", r.d);
ok(sql("SELECT COUNT(*) c FROM ag_clients WHERE user_id=" + uid + " AND lower(trim(email)) = 'mark.lalonde@example.com'")[0].c === 1, "two members differing only by case/whitespace → ONE client");
const row = sql("SELECT email, name, consent_type FROM ag_clients WHERE user_id=" + uid + " AND lower(trim(email)) = 'mark.lalonde@example.com'")[0];
ok(row.email === "mark.lalonde@example.com" && row.name === "Mark Lalonde" && row.consent_type === "express", "stored normalised (lowercase, trimmed) with express consent", row);
const meta = JSON.parse(sql("SELECT meta_json FROM ag_connections WHERE tenant_id=" + tid + " AND kind='mailchimp'")[0].meta_json);
ok(meta.stats && meta.stats.duplicates === 1 && !meta.running_since, "run stats count the duplicate; lock released", meta.stats);
ok(sql("SELECT COUNT(*) c FROM ag_clients WHERE user_id=" + uid + " AND email LIKE '%@kvleads.com'")[0].c === 0 && meta.stats.placeholders === 1, "kvCore placeholder member becomes no client (brief D)", meta.stats);
// overlapping run is skipped while a run is marked in progress
sql("UPDATE ag_connections SET meta_json = json_set(meta_json, '$.running_since', '" + new Date().toISOString() + "') WHERE tenant_id=" + tid + " AND kind='mailchimp'");
r = await j("/api/setup/mailchimp", { api_key: "localkey-us18", list_id: "list1" }, C);
const m2 = JSON.parse(sql("SELECT meta_json FROM ag_connections WHERE tenant_id=" + tid + " AND kind='mailchimp'")[0].meta_json);
ok(sql("SELECT COUNT(*) c FROM ag_clients WHERE user_id=" + uid + " AND lower(trim(email)) = 'mark.lalonde@example.com'")[0].c === 1, "still one client after a second pass", m2.stats);
sql("UPDATE ag_connections SET meta_json = json_remove(meta_json, '$.running_since') WHERE tenant_id=" + tid + " AND kind='mailchimp'");
console.log(fails ? "\n" + fails + " FAILED" : "\nALL PASSED"); process.exit(fails ? 1 : 0);
