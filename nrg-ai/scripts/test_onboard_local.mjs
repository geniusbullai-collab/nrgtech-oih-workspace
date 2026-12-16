// Local harness: B1 "Prepare a customer" (ONBOARD-B1, src/b0_onboard.js, 2026-12-16).
// Needs a site-host server (admin) and an app-host server on the SAME sqlite, with Resend mocked (the onboard build copy's
// a2_local_server.mjs records api.resend.com calls in /__local/sent). Run:
//   AG_SITE=http://127.0.0.1:8792 AG_APP=http://127.0.0.1:8793 AG_LOCAL_DB=<sqlite> node scripts/test_onboard_local.mjs
// Every address is @nrgtech.ca (onboard-test-*, journey-*); every row it makes is deleted at the end. Nothing leaves the machine.
import { execFileSync } from "child_process"; import path from "path";
const APP = process.env.AG_APP || "http://127.0.0.1:8793", SITE = process.env.AG_SITE || "http://127.0.0.1:8792", S = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
let fails = 0, passes = 0; const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 600)))); if (!c) fails++; else passes++; };
const sql = (q, params) => JSON.parse(execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "sql", q].concat(params ? [JSON.stringify(params)] : []), { encoding: "utf8" }).replace(/^RUN:/, ""));
const one = (q, p) => sql(q, p)[0];
const j = async (p, body, cookie, base) => { const r = await fetch((base || APP) + p, { method: body !== undefined ? "POST" : "GET", headers: Object.assign({ "content-type": "application/json", origin: base || APP }, cookie ? { cookie } : {}), body: body !== undefined ? JSON.stringify(body) : undefined, redirect: "manual" }); let d = null; try { d = await r.clone().json(); } catch (e) { d = null; } return { status: r.status, d, r }; };
const signin = async (em, code) => { execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", em, code]); const r = await j("/api/auth/verify", { email: em, code }); return { status: r.status, d: r.d, cookie: (r.r.headers.get("set-cookie") || "").split(";")[0] }; };
const sentFrom = async (base) => (await (await fetch(base + "/__local/sent")).json()).filter((m) => m.kind === "resend");
const sent = async () => sentFrom(SITE); /* invitations go out from the admin (site) host */
const codesSent = async () => sentFrom(APP); /* sign-in codes from the app host */
const OWNER = "onboard-test-owner@nrgtech.ca", MEMBER = "onboard-test-member@nrgtech.ca", SOLO = "onboard-test-solo@nrgtech.ca", GONE = "onboard-test-gone@nrgtech.ca", JT = "journey-test@nrgtech.ca";
const ALL = [OWNER, MEMBER, SOLO, GONE];
const day = (n) => { const d = new Date(Date.now() + n * 86400000); return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(d); };
const cleanup = () => {
  for (const em of ALL) { const u = one("SELECT id, tenant_id FROM ag_users WHERE email = ?", [em]); if (u) { sql("DELETE FROM ag_sessions WHERE user_id = ?", [u.id]); sql("DELETE FROM ag_users WHERE id = ?", [u.id]); } }
  sql("DELETE FROM ag_tenants WHERE name LIKE 'Onboard Test%'");
  for (const em of ALL) sql("DELETE FROM nrg_agent_waitlist WHERE email = ?", [em]);
  sql("DELETE FROM ag_login_codes WHERE email LIKE 'onboard-test-%'");
};

await j("/api/health"); await fetch(SITE + "/");
sql("CREATE TABLE IF NOT EXISTS nrg_agent_waitlist (id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, email TEXT NOT NULL UNIQUE, name TEXT, segment TEXT, company TEXT, source TEXT, consent_text TEXT, consent_at TEXT, country TEXT, status TEXT NOT NULL DEFAULT 'waiting', notes TEXT)");
cleanup();
sql("CREATE TABLE IF NOT EXISTS admin_users (id INTEGER PRIMARY KEY, username TEXT)"); sql("CREATE TABLE IF NOT EXISTS admin_sessions (token TEXT, user_id INTEGER, created_at TEXT, expires_at TEXT)");
sql("INSERT OR IGNORE INTO admin_users (id, username) VALUES (78, 'onboard-harness')"); sql("DELETE FROM admin_sessions WHERE token = 'onboard-harness-tok'"); sql("INSERT INTO admin_sessions (token, user_id, created_at, expires_at) VALUES ('onboard-harness-tok', 78, '2026-01-01T00:00:00Z', '2099-01-01T00:00:00Z')");
const adm = async (p, form, noSession) => { const r = await fetch(SITE + p, { method: "POST", headers: Object.assign({ "content-type": "application/x-www-form-urlencoded", origin: SITE }, noSession ? {} : { cookie: "nrg_admin_session=onboard-harness-tok" }), body: new URLSearchParams(form).toString(), redirect: "manual" }); const loc = r.headers.get("location") || ""; return { status: r.status, loc, msg: decodeURIComponent((/msg=([^&#]*)/.exec(loc) || [])[1] || "") }; };
const page = async () => (await fetch(SITE + "/admin/customers", { headers: { cookie: "nrg_admin_session=onboard-harness-tok" } })).text();
const sent0 = (await sent()).length, codes0 = (await codesSent()).length;
const start = day(20);
const base = { name: "Onboard Test Team", segment: "team", brokerage: "Test Brokerage Inc.", trial_start: start, owner_name: "Olive Owner", owner_email: OWNER, members: "Sam Member, " + MEMBER };

// ---------- guards ----------
let a = await adm("/api/admin/agent/prepare", base, true);
ok(!/prep=ok/.test(a.loc) && !one("SELECT id FROM ag_users WHERE email = ?", [OWNER]), "no admin session: nothing created", a);
a = await adm("/api/admin/agent/prepare", Object.assign({}, base, { segment: "solo" }));
ok(/prep=error/.test(a.loc) && /solo account has no members/.test(a.msg), "solo with members refused", a.msg);
a = await adm("/api/admin/agent/prepare", Object.assign({}, base, { members: [1, 2, 3, 4, 5].map((i) => "M" + i + ", onboard-test-m" + i + "@nrgtech.ca").join("\n") }));
ok(/prep=error/.test(a.loc) && /5 seats; this list has 6/.test(a.msg), "team over 5 seats refused", a.msg);
a = await adm("/api/admin/agent/prepare", Object.assign({}, base, { owner_email: JT, members: "" }));
ok(/prep=error/.test(a.loc) && /already has/.test(a.msg), "an address that already has access is refused", a.msg);
a = await adm("/api/admin/agent/prepare", Object.assign({}, base, { members: "Sam, " + MEMBER + "\nSam again, " + MEMBER }));
ok(/prep=error/.test(a.loc) && /listed twice/.test(a.msg), "duplicate address refused", a.msg);
a = await adm("/api/admin/agent/prepare", Object.assign({}, base, { trial_start: "2026-02-30" }));
ok(/prep=error/.test(a.loc) && /trial start/.test(a.msg), "impossible date refused", a.msg);
ok(!one("SELECT id FROM ag_users WHERE email = ?", [OWNER]) && !one("SELECT id FROM ag_tenants WHERE name = 'Onboard Test Team'"), "refusals created nothing");

// ---------- prepare ----------
a = await adm("/api/admin/agent/prepare", base);
ok(a.status === 303 && /prep=ok/.test(a.loc) && /Nobody can sign in and nothing was emailed/.test(a.msg) && /#prepare$/.test(a.loc), "prepare: team created", a);
const t = one("SELECT * FROM ag_tenants WHERE name = 'Onboard Test Team'");
const ou = one("SELECT * FROM ag_users WHERE email = ?", [OWNER]), mu = one("SELECT * FROM ag_users WHERE email = ?", [MEMBER]);
ok(t && t.segment === "team" && t.owner_user_id === ou.id, "tenant: team, owner set", t);
ok(ou.tenant_id === t.id && ou.role === "owner" && ou.name === "Olive Owner" && ou.brokerage === "Test Brokerage Inc.", "owner row: tenant_id + role owner + brokerage", ou);
ok(mu.tenant_id === t.id && mu.role === "member" && mu.name === "Sam Member" && mu.segment === "team", "member row: tenant_id + role member", mu);
const p0 = JSON.parse(t.settings_json).prepared;
ok(p0 && p0.trial_start === start && p0.by === "onboard-harness" && !p0.invited_at && p0.reminders === false, "prepared state stored", p0);
ok(!one("SELECT id FROM nrg_agent_waitlist WHERE email = ?", [OWNER]), "no waitlist row yet");
ok((await sent()).length === sent0, "prepare sent no email");
a = await adm("/api/admin/agent/prepare", Object.assign({}, base, { name: "Onboard Test Again" }));
ok(/prep=error/.test(a.loc) && /already has an NRG Agent account/.test(a.msg), "preparing the same owner twice is refused", a.msg);

// ---------- before invitations: sign-in refused, purge leaves them alone ----------
let r = await j("/api/auth/start", { email: OWNER });
ok(r.status === 403 && r.d.reason === "no_account" && /being set up by NRGTech/.test(r.d.error), "owner sign-in refused (no_account, set-up message)", r.d);
r = await j("/api/auth/start", { email: MEMBER });
ok(r.status === 403 && r.d.reason === "no_account" && /being set up/.test(r.d.error), "member sign-in refused", r.d);
r = await j("/api/auth/start", { email: "onboard-test-nobody@nrgtech.ca" });
ok(r.status === 403 && /Start the free/.test(r.d.error), "an unknown address still gets the trial message", r.d);
ok((await sent()).length === sent0 && (await codesSent()).length === codes0, "no sign-in code was emailed");
let html = await page();
ok(html.indexOf("Prepare a customer") > 0 && html.indexOf('data-prepared-tenant="' + t.id + '"') > 0 && /prepared, not invited/.test(html) && html.indexOf("/api/admin/agent/tenants/" + t.id + "/invite") > 0, "Customers page: card + prepared row + Send invitations");
const jt = await signin(JT, "551200");
ok(jt.status === 200 && jt.cookie, "journey-test signs in (cron runner)", jt.d);
sql("UPDATE ag_users SET created_at = '2026-10-01T00:00:00Z' WHERE email IN (?, ?)", [OWNER, MEMBER]);
const pr = await j("/api/cron/run", { purge: true }, jt.cookie);
ok(pr.d && pr.d.ok && one("SELECT id FROM ag_users WHERE email = ?", [OWNER]) && one("SELECT id FROM ag_users WHERE email = ?", [MEMBER]) && one("SELECT id FROM ag_tenants WHERE id = ?", [t.id]), "purge skips a prepared, not-invited customer (75 days old)", pr.d);

// ---------- send invitations ----------
a = await adm("/api/admin/agent/tenants/" + t.id + "/invite", { resend: "1" });
ok(/prep=error/.test(a.loc) && /nothing to resend/.test(a.msg), "resend before sending refused", a.msg);
a = await adm("/api/admin/agent/tenants/" + t.id + "/invite", {});
ok(a.status === 303 && /prep=ok/.test(a.loc) && /invitations sent/.test(a.msg) && /2 emailed/.test(a.msg), "Send invitations", a.msg);
const w = one("SELECT * FROM nrg_agent_waitlist WHERE email = ?", [OWNER]);
const wantEnds = new Date(new Date(start + "T05:00:00Z").getTime() + 14 * 86400000).toISOString();
ok(w && w.status === "trial" && w.segment === "team" && w.plan === "trial" && w.trial_ends === wantEnds && w.company === "Test Brokerage Inc.", "owner waitlist row: trial, team, ends start + 14 days", { w, wantEnds });
ok(w && /skipped/.test(w.reminder_json || "") && /prepared by NRGTech/.test(w.source), "self-serve trial reminders switched off, source noted", w);
ok(!one("SELECT id FROM nrg_agent_waitlist WHERE email = ?", [MEMBER]), "members get no waitlist row (access through the owner)");
let mails = (await sent()).slice(sent0);
const om = mails.find((m) => m.to[0] === OWNER), mm = mails.find((m) => m.to[0] === MEMBER);
ok(mails.length === 2 && om && mm, "two invitation emails", mails.map((m) => m.to));
ok(om && om.subject === "Your NRG Agent account is ready" && /app\.nrgtech\.ca/.test(om.html) && om.html.indexOf(OWNER) > 0 && /Sam Member/.test(om.html) && /hello@send\.nrgtech\.ca/.test(om.from), "owner email: subject, sign-in steps, own address, team list", om && om.subject);
ok(mm && /Olive Owner added you to NRG Agent/.test(mm.subject) && mm.html.indexOf(MEMBER) > 0 && /Onboard Test Team/.test(mm.html), "member email: added by the owner", mm && mm.subject);
const p1 = JSON.parse(one("SELECT settings_json FROM ag_tenants WHERE id = ?", [t.id]).settings_json).prepared;
ok(p1.invited_at && p1.trial_ends === wantEnds && p1.invites[OWNER].sent && p1.invites[MEMBER].sent, "invited state stored", p1);
a = await adm("/api/admin/agent/tenants/" + t.id + "/invite", {});
ok(/prep=error/.test(a.loc) && /already went out/.test(a.msg), "a second Send invitations is refused", a.msg);
a = await adm("/api/admin/agent/tenants/" + t.id + "/invite", { resend: "1" });
ok(/prep=ok/.test(a.loc) && /emailed again/.test(a.msg) && (await sent()).length === sent0 + 4, "Resend emails both again", a.msg);
ok(one("SELECT trial_ends FROM nrg_agent_waitlist WHERE email = ?", [OWNER]).trial_ends === wantEnds, "Resend leaves the trial dates alone");
a = await adm("/api/admin/agent/tenants/" + t.id + "/unprepare", {});
ok(/prep=error/.test(a.loc) && /invitations went out/.test(a.msg) && one("SELECT id FROM ag_tenants WHERE id = ?", [t.id]), "Remove refused after invitations", a.msg);

// ---------- after invitations: both sign in to the prepared tenant ----------
r = await j("/api/auth/start", { email: OWNER });
ok(r.status === 200 && r.d.ok && (await codesSent()).length === codes0 + 1, "owner sign-in code now sent", r.d);
const os_ = await signin(OWNER, "662301"), ms = await signin(MEMBER, "662302");
ok(os_.status === 200 && os_.d.user.tenant.id === t.id && os_.d.user.tenant.role === "owner" && os_.d.access.allowed && os_.d.access.plan === "trial", "owner signs in: own prepared tenant, trial", os_.d);
ok(ms.status === 200 && ms.d.user.tenant.id === t.id && ms.d.user.tenant.role === "member" && ms.d.access.allowed && ms.d.access.via_owner === OWNER, "member signs in: same tenant, access via the owner", ms.d);
ok(one("SELECT COUNT(*) AS c FROM ag_tenants WHERE name = 'Onboard Test Team'").c === 1 && one("SELECT segment FROM ag_tenants WHERE id = ?", [t.id]).segment === "team", "no second tenant was made at first sign-in; still team");
html = await page();
ok(/invited /.test(html) && /signed in/.test(html) && html.indexOf("Resend invitations") > 0, "Customers page: invited, signed in, Resend button");

// ---------- start date already passed: trial = today + 14 ----------
a = await adm("/api/admin/agent/prepare", { name: "Onboard Test Solo", segment: "solo", brokerage: "", trial_start: day(-3), owner_name: "Solo Test", owner_email: SOLO, members: "" });
ok(/prep=ok/.test(a.loc), "prepare a solo with a past start date", a.msg);
const ts = one("SELECT id FROM ag_tenants WHERE name = 'Onboard Test Solo'");
a = await adm("/api/admin/agent/tenants/" + ts.id + "/invite", {});
const ws = one("SELECT trial_ends FROM nrg_agent_waitlist WHERE email = ?", [SOLO]);
const drift = Math.abs(new Date(ws.trial_ends).getTime() - (Date.now() + 14 * 86400000));
ok(/prep=ok/.test(a.loc) && drift < 120000, "past start: trial ends today + 14 days", { msg: a.msg, ends: ws.trial_ends });

// ---------- remove before invitations ----------
a = await adm("/api/admin/agent/prepare", { name: "Onboard Test Gone", segment: "solo", trial_start: start, owner_name: "Gone Test", owner_email: GONE });
const tg = one("SELECT id FROM ag_tenants WHERE name = 'Onboard Test Gone'");
a = await adm("/api/admin/agent/tenants/" + tg.id + "/unprepare", {});
ok(/prep=ok/.test(a.loc) && !one("SELECT id FROM ag_tenants WHERE id = ?", [tg.id]) && !one("SELECT id FROM ag_users WHERE email = ?", [GONE]), "Remove before invitations deletes tenant + users", a.msg);
a = await adm("/api/admin/agent/tenants/1/invite", {});
ok(/prep=error/.test(a.loc) && /not prepared here|No such tenant/.test(a.msg), "invite on a self-serve tenant is refused", a.msg);

cleanup();
sql("DELETE FROM admin_sessions WHERE token = 'onboard-harness-tok'");
ok(!one("SELECT id FROM ag_users WHERE email LIKE 'onboard-test-%'") && !one("SELECT id FROM ag_tenants WHERE name LIKE 'Onboard Test%'"), "cleanup: no onboard-test rows left");
console.log("\n" + passes + " passed, " + fails + " failed");
process.exit(fails ? 1 : 0);
