// Local harness: B5 birthdays + home anniversaries (ONBOARD-B5, 2026-12-17). Needs the onboard build copy's servers (app :8793, same AG_LOCAL_DB).
// Uses journey-test@nrgtech.ca's own clients (onboard-dt-*@nrgtech.ca and "* Dates" names) and deletes every row it made. Nothing is sent.
//   AG_LOCAL_DB=<sqlite> node scripts/test_dates_local.mjs
import { execFileSync } from "child_process"; import path from "path";
const APP = process.env.AG_APP || "http://127.0.0.1:8793", S = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
let fails = 0, passes = 0; const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 700)))); if (!c) fails++; else passes++; };
const sql = (q, params) => JSON.parse(execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "sql", q].concat(params ? [JSON.stringify(params)] : []), { encoding: "utf8" }).replace(/^RUN:/, ""));
const one = (q, p) => sql(q, p)[0];
const signin = async (em, code) => { execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", em, code]); const r = await fetch(APP + "/api/auth/verify", { method: "POST", headers: { "content-type": "application/json", origin: APP }, body: JSON.stringify({ email: em, code }) }); return (r.headers.get("set-cookie") || "").split(";")[0]; };
const JT = "journey-test@nrgtech.ca", em = (n) => "onboard-dt-" + n + "@nrgtech.ca";
const C = await signin(JT, "774411");
await fetch(APP + "/api/me", { headers: { cookie: C } });
const me = one("SELECT id, tenant_id FROM ag_users WHERE email = ?", [JT]);
const other = one("SELECT id FROM ag_users WHERE id <> ? AND email LIKE 'journey-%' ORDER BY id LIMIT 1", [me.id]);
const clean = () => { sql("DELETE FROM ag_clients WHERE email LIKE 'onboard-dt-%' OR name LIKE '% Dates' OR name = 'Nora New'"); };
await fetch(APP + "/import-dates", { headers: { cookie: C } }); /* adds the columns */
clean();
const page = async (form, cookie) => { const r = await fetch(APP + "/import-dates", form ? { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: APP, cookie: cookie === undefined ? C : cookie }, body: new URLSearchParams(form).toString(), redirect: "manual" } : { headers: cookie === undefined ? { cookie: C } : (cookie ? { cookie } : {}), redirect: "manual" }); return { status: r.status, loc: r.headers.get("location") || "", body: await r.text() }; };
const ins = (uid, name, email, phone, extra) => sql("INSERT INTO ag_clients (user_id, name, email, phone, kind, stage, created_at, updated_at" + (extra ? ", " + Object.keys(extra).join(", ") : "") + ") VALUES (?,?,?,?, 'past client', 'closed', '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z'" + (extra ? ", " + Object.keys(extra).map(() => "?").join(", ") : "") + ")", [uid, name, email, phone].concat(extra ? Object.values(extra) : []));
const row = (name) => one("SELECT * FROM ag_clients WHERE user_id = ? AND name = ?", [me.id, name]);
const tool = async (name, input) => (await (await fetch(APP + "/api/tools/run", { method: "POST", headers: { "content-type": "application/json", origin: APP, cookie: C }, body: JSON.stringify({ name, input }) })).json()).result;
const status = (b) => (b.match(/role="status">([^<]*)/) || [])[1] || "";
const summary = (b) => (b.match(/<b>\d+ rows[^<]*<\/b><div class="sub">([^<]*)/) || [])[1] || "";

// ---------- page + access ----------
let p = await page(null, null); ok(p.status === 302 && /\/$/.test(p.loc), "signed out: /import-dates goes to sign-in", p.status);
p = await page(); ok(p.status === 200 && p.body.indexOf("Birthdays and home anniversaries") > 0 && /enctype="multipart\/form-data"/.test(p.body) && p.body.indexOf("<script") < 0, "signed in: upload page, no inline script");
const appJs = await (await fetch(APP + "/app.js")).text();
ok(appJs.indexOf('location.href = "/import-dates"') > 0 && appJs.indexOf('location.href = "/follow-ups"') > 0, "More: Import birthdays button next to Follow-ups in /app.js");
p = await page({ action: "preview", csv: "" }); ok(/No rows found/.test(status(p.body)), "empty upload refused");
p = await page({ action: "preview", csv: "PK\u0003\u0004 binary" }); ok(/looks like an Excel file/.test(status(p.body)), "Excel file refused with Save as CSV help");
p = await page({ action: "preview", csv: "Name,Email\nA,b@c.ca" }); ok(/No birthday or anniversary column/.test(p.body), "no date column: asks to pick one");

// ---------- fixtures ----------
ins(me.id, "Dina Dates", em(1), null); ins(me.id, "Omar Dates", null, "613-555-0441"); ins(me.id, "Lena Dates", em(3), null, { birthday: "1970-01-01" });
if (other) ins(other.id, "Dina Dates", em(1), null); /* a teammate's client with the same email is never touched */
const CSV = [
  "First Name,Last Name,Email,Mobile Phone,Birthday,Closing Date",
  "Dina,Dates," + em(1).toUpperCase() + ",,03/04/1980,\"June 30, 2021\"",
  "Omar,Dates,,(613) 555-0441,4 mars,",
  "Lena,Dates," + em(3) + ",,1975-05-05,",
  "Nora,New," + em(4) + ",,12/25,",
  "Bad,Dates,,,31/31/1990,",
  "Dina,Dates," + em(1) + ",,1/1/1981,",
  "Zed,Dates,,,,"
].join("\r\n");

// ---------- preview ----------
p = await page({ action: "preview", csv: CSV });
ok(/7 rows/.test(p.body) && /2 clients get dates · 0 new clients · 5 skipped \(1 match no client\) · 1 with a date not understood/.test(summary(p.body)), "preview counts: 2 updates, 5 skipped, 1 unmatched, 1 bad date", summary(p.body));
ok(/<option value="4" selected>Birthday<\/option>/.test(p.body) && /<option value="5" selected>Closing Date<\/option>/.test(p.body) && /<option value="3" selected>Mobile Phone<\/option>/.test(p.body), "columns guessed: Birthday, Closing Date, Mobile Phone");
ok(p.body.indexOf("Mar 4, 1980") > 0 && p.body.indexOf("Jun 30, 2021") > 0 && p.body.indexOf("Mar 4<") > 0 && p.body.indexOf("dates already on file") > 0 && p.body.indexOf("same person as row 2") > 0 && p.body.indexOf("not understood: birthday") > 0 && p.body.indexOf("(by phone)") > 0, "rows: month-first date, French month without year, phone match, kept date, duplicate, bad date");
ok(!row("Dina Dates").birthday, "preview changes nothing");
let q = await page({ action: "preview", csv: CSV, map_name: "-1", map_first: "0", map_last: "1", map_email: "2", map_phone: "3", map_birthday: "4", map_anniversary: "5", order: "dmy" });
ok(q.body.indexOf("Apr 3, 1980") > 0 && /value="dmy" selected/.test(q.body), "day-first order: 03/04/1980 = 3 April");

// ---------- import ----------
p = await page({ action: "import", csv: CSV, order: "mdy" });
ok(/Imported: 2 clients got dates, 5 rows skipped/.test(status(p.body)), "import: 2 updated", status(p.body));
let d = row("Dina Dates"), o = row("Omar Dates"), l = row("Lena Dates");
ok(d.birthday === "1980-03-04" && d.home_anniversary === "2021-06-30" && o.birthday === "--03-04" && !o.home_anniversary && l.birthday === "1970-01-01", "stored: 1980-03-04 + 2021-06-30, --03-04 (no year), existing date kept", { d: [d.birthday, d.home_anniversary], o: o.birthday, l: l.birthday });
ok(!one("SELECT id FROM ag_clients WHERE name = 'Nora New'"), "unmatched row not created without the tick");
if (other) ok(!one("SELECT birthday FROM ag_clients WHERE user_id = ? AND email = ?", [other.id, em(1)]).birthday, "a teammate's client with the same email untouched");
p = await page({ action: "import", csv: CSV, order: "mdy", replace: "1", create: "1", kind: "sphere" });
const nora = one("SELECT * FROM ag_clients WHERE name = 'Nora New'");
ok(/1 new client added/.test(status(p.body)) && nora && nora.user_id === me.id && nora.kind === "sphere" && nora.stage === "nurture" && nora.source === "csv" && !nora.consent_type && nora.birthday === "--12-25" && /no consent record/.test(nora.consent_note), "create ticked: new sphere client, source csv, no consent, birthday --12-25", nora);
ok(row("Lena Dates").birthday === "1975-05-05", "replace ticked: existing date replaced");
ok(one("SELECT COUNT(*) AS c FROM ag_events WHERE user_id = ? AND type = 'occasions_import'", [me.id]).c >= 2, "imports logged");

// ---------- occasions engine ----------
const local = new Date(Date.now() - 5 * 3600000), plus = (n) => { const x = new Date(local.getTime() + n * 86400000); return String(x.getUTCMonth() + 1).padStart(2, "0") + "-" + String(x.getUTCDate()).padStart(2, "0"); };
sql("UPDATE ag_clients SET birthday = ?, home_anniversary = ? WHERE id = ?", ["--" + plus(3), "2020-" + plus(5), d.id]);
sql("UPDATE ag_clients SET birthday = NULL, dob = ? WHERE id = ?", ["1990-" + plus(2), o.id]);
ins(me.id, "Fubby Dates", null, null, { source: "fub", fub_id: 99551, fub_json: JSON.stringify({ custom: { Birthday: "1985-" + plus(4) } }), birthday: "1985-" + plus(1) });
let r = await tool("upcoming_occasions", { days: 7 });
const mine = (r.occasions || []).filter((x) => / Dates$/.test(x.name));
const find = (n, k) => mine.find((x) => x.name === n && x.kind === k);
ok(find("Dina Dates", "birthday") && find("Dina Dates", "birthday").years === null, "yearless birthday in 3 days, years null", mine);
ok(find("Dina Dates", "home anniversary") && find("Dina Dates", "home anniversary").years === new Date(find("Dina Dates", "home anniversary").date).getUTCFullYear() - 2020, "home anniversary in 5 days with years since 2020");
ok(find("Omar Dates", "birthday") && find("Omar Dates", "birthday").years > 30, "dob (forms) counts as a birthday");
const fb = mine.filter((x) => x.name === "Fubby Dates");
ok(fb.length === 1 && fb[0].original.slice(0, 4) === "1985" && fb[0].date.slice(5) === plus(4), "Follow Up Boss date wins over the NRG Agent field", fb);
r = await tool("upcoming_occasions", { days: 1 });
ok(!(r.occasions || []).some((x) => x.name === "Dina Dates"), "outside the window: not listed");

// ---------- chat: save_client ----------
r = await tool("save_client", { name: "Omar Dates", birthday: "--07-01", home_anniversary: "2019-08-15" });
o = row("Omar Dates");
ok(r.ok && o.birthday === "--07-01" && o.home_anniversary === "2019-08-15", "save_client sets birthday (no year) and home anniversary", { r, b: o.birthday, a: o.home_anniversary });
r = await tool("save_client", { name: "Omar Dates", birthday: "not a date" });
ok(r.ok && row("Omar Dates").birthday === "--07-01", "save_client ignores a date it can't read");

// ---------- page stats ----------
p = await page();
ok(/with a birthday/.test(p.body) && /with dates from Follow Up Boss/.test(p.body), "upload page shows counts");

clean();
ok(!one("SELECT id FROM ag_clients WHERE email LIKE 'onboard-dt-%' OR name LIKE '% Dates' OR name = 'Nora New'"), "cleanup: no test clients left");
console.log("\n" + passes + " passed, " + fails + " failed");
process.exit(fails ? 1 : 0);
