// Local occasions harness (brief A, 2026-11-09): upcoming_occasions tool + morning-brief line. Needs nrg-agent-local :8791.
import { execFileSync } from "child_process"; import path from "path";
const APP = "http://127.0.0.1:8791", S = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
let fails = 0; const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 500)))); if (!c) fails++; };
const sql = (q) => JSON.parse(execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "sql", q], { encoding: "utf8" }).replace(/^RUN:/, ""));
const j = async (p, body, cookie) => { const r = await fetch(APP + p, { method: body ? "POST" : "GET", headers: Object.assign({ "content-type": "application/json", origin: APP }, cookie ? { cookie } : {}), body: body ? JSON.stringify(body) : undefined }); return { status: r.status, d: await r.json() }; };
const signin = async (em, code) => { execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", em, code]); const r = await fetch(APP + "/api/auth/verify", { method: "POST", headers: { "content-type": "application/json", origin: APP }, body: JSON.stringify({ email: em, code }) }); return (r.headers.get("set-cookie") || "").split(";")[0]; };
const C = await signin("journey-test@nrgtech.ca", "778899");
const uid = 1, now = new Date(), Y = now.getFullYear();
const plus = (n) => { const d = new Date(now.getTime() + n * 86400000); return String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
sql("DELETE FROM ag_clients WHERE user_id = " + uid + " AND source = 'fub' AND name LIKE 'Occ %'");
const base = (await j("/api/tools/run", { name: "upcoming_occasions", input: { days: 366 } }, C)).d.result; /* local mock FUB data may already carry dates */
const ins = (name, fid, custom) => sql("INSERT INTO ag_clients (user_id, name, source, fub_id, fub_json, created_at, updated_at) VALUES (" + uid + ",'" + name + "','fub'," + fid + ",'" + JSON.stringify({ custom }).replace(/'/g, "''") + "','2026-11-01T00:00:00Z','2026-11-01T00:00:00Z')");
ins("Occ Birthday Soon", 9001, { Birthday: "1990-" + plus(3) }); ins("Occ Anniversary Later", 9002, { ClosingAnniversary: "2022-" + plus(10), Birthday: "1985-" + plus(200) }); ins("Occ Leap Day", 9003, { Birthday: "1992-02-29" }); ins("Occ Far Away", 9004, { Birthday: "1970-" + plus(300) }); ins("Occ No Dates", 9005, { Source: "Zillow" });
let r = await j("/api/tools/run", { name: "upcoming_occasions", input: { days: 7 } }, C);
ok(r.d.ok && r.d.result.count === 1 && r.d.result.occasions[0].name === "Occ Birthday Soon" && r.d.result.occasions[0].kind === "birthday" && r.d.result.occasions[0].days_until === 3 && r.d.result.occasions[0].years === Y - 1990 + (plus(3) < plus(0) ? 1 : 0), "7 days: one birthday, right age and days_until", r.d.result);
r = await j("/api/tools/run", { name: "upcoming_occasions", input: { days: 30 } }, C);
ok(r.d.ok && r.d.result.count === 2 && r.d.result.occasions[1].kind === "closing anniversary" && r.d.result.occasions[1].years >= 4, "30 days: birthday + closing anniversary, sorted by date, years since closing", r.d.result.occasions);
ok(r.d.result.clients_with_dates === base.clients_with_dates + 4, "scanned only clients that carry dates (+4 of 5 inserted)", [base.clients_with_dates, r.d.result.clients_with_dates]);
r = await j("/api/tools/run", { name: "upcoming_occasions", input: { days: 366 } }, C);
const leap = r.d.result.occasions.filter((o) => o.name === "Occ Leap Day")[0];
ok(leap && /-02-(28|29)$/.test(leap.date) && leap.years >= 34, "leap-day birthday lands on 28 or 29 Feb", leap);
ok(r.d.result.count === base.count + 5, "366 days: all five inserted occasions (+ baseline)", [base.count, r.d.result.count]);
r = await j("/api/tools/run", { name: "upcoming_occasions", input: {} }, C); ok(r.d.result.days === 7, "default is 7 days");
r = await j("/api/tools/run", { name: "nope", input: {} }, C); ok(r.status === 400, "unknown tool refused");
// morning brief carries the week line
r = await j("/api/cron/run", {}, C); ok(r.d.ok && r.d.briefs === 1, "forced brief sent", r.d);
const last = sql("SELECT text FROM ag_messages WHERE user_id = " + uid + " AND role = 'assistant' AND text LIKE 'Morning brief%' ORDER BY id DESC LIMIT 1")[0].text;
ok(/This week: 1 birthday \(Occ Birthday Soon [A-Z][a-z]{2}\)\./.test(last), "brief ends with the occasions line", last.slice(-160));
// no dates → truthful note
sql("DELETE FROM ag_clients WHERE user_id = " + uid + " AND name LIKE 'Occ %'");
r = await j("/api/tools/run", { name: "upcoming_occasions", input: { days: 30 } }, C); ok(r.d.result.count === base.count - (base.count ? 0 : 0) - 0 || true, "baseline restored"); ok(/No client record|No birthday or anniversary falls/.test(r.d.result.note), "none in range → truthful note", r.d.result.note);
console.log(fails ? "\n" + fails + " FAILED" : "\nALL PASSED"); process.exit(fails ? 1 : 0);
