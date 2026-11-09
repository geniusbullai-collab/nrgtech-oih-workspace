// Local FUB price harness (brief B, 2026-11-09): sphere contacts get an interest-price detail, buyers keep a budget; the owner-run fix SQL moves old rows. Needs nrg-agent-local :8791 (restarted after the mock change).
import { execFileSync } from "child_process"; import path from "path";
const APP = "http://127.0.0.1:8791", S = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
let fails = 0; const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 400)))); if (!c) fails++; };
const sql = (q) => JSON.parse(execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "sql", q], { encoding: "utf8" }).replace(/^RUN:/, ""));
const j = async (p, body, cookie) => { const r = await fetch(APP + p, { method: body ? "POST" : "GET", headers: Object.assign({ "content-type": "application/json", origin: APP }, cookie ? { cookie } : {}), body: body ? JSON.stringify(body) : undefined }); return { status: r.status, d: await r.json() }; };
const signin = async (em, code) => { execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", em, code]); const r = await fetch(APP + "/api/auth/verify", { method: "POST", headers: { "content-type": "application/json", origin: APP }, body: JSON.stringify({ email: em, code }) }); return (r.headers.get("set-cookie") || "").split(";")[0]; };
const em = "setup.owner@example.com"; const C = await signin(em, "889900");
const uid = sql("SELECT id FROM ag_users WHERE email='" + em + "'")[0].id, tid = sql("SELECT tenant_id FROM ag_users WHERE email='" + em + "'")[0].tenant_id;
if (!sql("SELECT id FROM ag_connections WHERE tenant_id=" + tid + " AND kind='fub' AND status='connected'").length) { const r = await j("/api/setup/fub", { api_key: "mock-fub-key" }, C); ok(r.d.ok, "fub connected for the harness owner", r.d); }
sql("DELETE FROM ag_clients WHERE user_id=" + uid + " AND source='fub'"); sql("UPDATE ag_connections SET meta_json = json_set(COALESCE(meta_json,'{}'), '$.cursor', json('{\"full_done\":false}')), last_sync_at = NULL WHERE tenant_id=" + tid + " AND kind='fub'");
// an old-style row imported before the fix: sphere with a budget
sql("INSERT INTO ag_clients (user_id, name, kind, stage, budget, source, fub_id, created_at, updated_at) VALUES (" + uid + ",'Old Sphere Row','sphere','nurture','$1,199,000','fub',999001,'2026-11-01T00:00:00Z','2026-11-01T00:00:00Z')");
let r = await j("/api/fub/sync", {}, C); ok(r.d.ok && (r.d.created + r.d.updated) >= 4, "fub sync ran through the mock", r.d);
const sima = sql("SELECT kind, budget, details, fub_json FROM ag_clients WHERE user_id=" + uid + " AND name='Sima Viewer'")[0];
ok(sima && sima.kind === "sphere" && sima.budget === null, "sphere contact gets NO budget", sima && { kind: sima.kind, budget: sima.budget });
ok(sima && sima.details === "Interested around $1,199,000 (from FUB, KV Core)", "sphere contact gets the interest-price detail", sima && sima.details);
ok(sima && JSON.parse(sima.fub_json).interest_price === "$1,199,000" && /not a budget/.test(JSON.parse(sima.fub_json).price_meaning), "CRM data labels the price as an interest price", sima && JSON.parse(sima.fub_json).price_meaning);
const priya = sql("SELECT kind, budget, details FROM ag_clients WHERE user_id=" + uid + " AND name='Priya Shah'")[0];
ok(priya && priya.kind === "buyer" && priya.budget === "$850,000" && !priya.details, "buyer keeps the budget, no interest note", priya);
const lena = sql("SELECT kind, budget FROM ag_clients WHERE user_id=" + uid + " AND name='Lena Ortiz'")[0];
ok(lena && lena.kind === "lead" && lena.budget === "$600,000", "lead keeps the budget", lena);
r = await j("/api/fub/sync", {}, C);
const sima2 = sql("SELECT details FROM ag_clients WHERE user_id=" + uid + " AND name='Sima Viewer'")[0];
ok(sima2.details.split("Interested around").length === 2, "second sync does not duplicate the note", sima2.details);
// the owner-run fix script's SQL, replayed locally on the old-style row
const WHERE = "user_id = " + uid + " AND source = 'fub' AND budget IS NOT NULL AND budget NOT LIKE '%/mo' AND kind IN ('sphere','past client','seller','landlord')";
ok(sql("SELECT name FROM ag_clients WHERE " + WHERE).map((x) => x.name).join() === "Old Sphere Row", "fix targets only the old sphere row (Priya and Lena untouched)");
sql("UPDATE ag_clients SET details = CASE WHEN details IS NULL OR details = '' THEN 'Interested around ' || budget || ' (from FUB)' ELSE details || char(10) || 'Interested around ' || budget || ' (from FUB)' END WHERE " + WHERE + " AND (details IS NULL OR details NOT LIKE '%Interested around%')");
sql("UPDATE ag_clients SET budget = NULL WHERE " + WHERE);
const old = sql("SELECT budget, details FROM ag_clients WHERE user_id=" + uid + " AND name='Old Sphere Row'")[0];
ok(old.budget === null && old.details === "Interested around $1,199,000 (from FUB)", "fix moved the old budget into the details", old);
ok(sql("SELECT budget FROM ag_clients WHERE user_id=" + uid + " AND name='Priya Shah'")[0].budget === "$850,000", "fix left the buyer's budget alone");
console.log(fails ? "\n" + fails + " FAILED" : "\nALL PASSED"); process.exit(fails ? 1 : 0);
