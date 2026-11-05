// Local go-live harness: needs both local servers (nrgtech-local :8790 and nrg-agent-local :8791). Run: node scripts/test_golive_local.mjs
import { execFileSync } from "child_process"; import fs from "fs"; import os from "os"; import path from "path";
const PUB = "http://127.0.0.1:8790", APP = "http://127.0.0.1:8791", S = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
const CRON = process.argv[2] || "/api/cron/run";
let fails = 0; const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 300)))); if (!c) fails++; };
const sql = (q) => JSON.parse(execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "sql", q], { encoding: "utf8" }).replace(/^RUN:/, ""));
const j = async (base, p, body, cookie, method) => { const r = await fetch(base + p, { method: method || (body ? "POST" : "GET"), headers: Object.assign({ "content-type": "application/json", origin: base }, cookie ? { cookie } : {}), body: body ? JSON.stringify(body) : undefined, redirect: "manual" }); let d = null; try { d = await r.clone().json(); } catch (e) { d = { text: (await r.text()).slice(0, 200) }; } return { status: r.status, d, headers: r.headers }; };
const em = "trial.tester@example.com";
sql("DELETE FROM nrg_agent_waitlist WHERE email IN ('" + em + "','trial.soon@example.com')"); sql("DELETE FROM ag_users WHERE email = '" + em + "'"); sql("DELETE FROM nrg_customers WHERE email = '" + em + "'");
// 1. public trial sign-up
let r = await j(PUB, "/api/nrg-agent/trial", { name: "Trial Tester", email: em, segment: "solo", consent: true, source: "harness" });
ok(r.status === 200 && r.d.ok && !r.d.already && r.d.trial_ends, "trial sign-up creates a trial", r);
const ends = r.d.trial_ends; ok(Math.round((new Date(ends) - Date.now()) / 86400000) === 14, "trial ends in 14 days", ends);
r = await j(PUB, "/api/nrg-agent/trial", { name: "Trial Tester", email: em, segment: "solo", consent: true }); ok(r.status === 200 && r.d.already, "second sign-up says already running", r);
r = await j(PUB, "/api/nrg-agent/trial", { name: "x", email: "x@example.com", segment: "solo", consent: false }); ok(r.status === 400, "no consent → 400", r);
r = await j(PUB, "/api/nrg-agent/trial", { name: "x", email: "not-an-email", segment: "solo", consent: true }); ok(r.status === 400, "bad email → 400", r);
ok(sql("SELECT status, plan FROM nrg_agent_waitlist WHERE email = '" + em + "'")[0].status === "trial", "row status trial");
// 2. app gate
r = await j(APP, "/api/auth/start", { email: "nobody.here@example.com" }); ok(r.status === 403 && r.d.reason === "no_account" && r.d.waitlist, "unknown email refused with no_account", r);
r = await j(APP, "/api/auth/start", { email: em }); ok(r.status !== 403, "trial email passes the gate (" + r.status + ")", r);
execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", em, "246810"]);
r = await j(APP, "/api/auth/verify", { email: em, code: "246810" }); const cookie = (r.headers.get("set-cookie") || "").split(";")[0];
ok(r.status === 200 && r.d.ok && r.d.access && r.d.access.plan === "trial" && r.d.access.mls && r.d.access.days_left === 14, "sign-in returns trial access", r.d.access);
r = await j(APP, "/api/me", null, cookie); ok(r.d.ok && r.d.access.plan === "trial" && r.d.access.label === "Free trial", "/api/me carries trial access", r.d.access);
r = await j(APP, "/api/today", null, cookie); ok(r.status === 200 && r.d.ok, "today works on trial", r.status);
// 3. trial ends
sql("UPDATE nrg_agent_waitlist SET trial_ends = '2026-01-01T00:00:00.000Z' WHERE email = '" + em + "'");
r = await j(APP, "/api/me", null, cookie); ok(r.d.access.allowed === true, "cached access still allowed within the hour (cache)", r.d.access);
r = await j(APP, "/api/me?recheck=1", null, cookie); ok(r.d.ok && r.d.access.allowed === false && r.d.access.reason === "trial_ended", "recheck → trial_ended", r.d.access);
r = await j(APP, "/api/today", null, cookie); ok(r.status === 402 && r.d.paywall && r.d.access.reason === "trial_ended", "today → 402 paywall", r);
r = await j(APP, "/api/auth/start", { email: em }); ok(r.status === 403 && r.d.reason === "trial_ended", "sign-in refused with trial_ended", r.d);
// 4. subscribes (as the Stripe webhook would write it)
sql("INSERT INTO nrg_customers (created_at, updated_at, email, name, segment, billing, package_id, service_ids, stripe_session_id, status, agent_tier) VALUES ('2026-11-05T00:00:00Z','2026-11-05T00:00:00Z','" + em + "','Trial Tester','solo','monthly',NULL,'','cs_test_local_golive','active','solo-assist')");
r = await j(APP, "/api/me?recheck=1", null, cookie); ok(r.d.access.allowed && r.d.access.plan === "solo-assist" && r.d.access.mls === false && r.d.access.renews, "Assist plan: allowed, no MLS", r.d.access);
r = await j(APP, "/api/today", null, cookie); ok(r.status === 200, "today works again", r.status);
r = await j(APP, "/api/auth/logout", {}, cookie); ok(r.status === 200, "logout on a paid account");
// 5. canceled
sql("UPDATE nrg_customers SET status = 'canceling', period_end = '2027-01-01T00:00:00.000Z' WHERE email = '" + em + "'");
execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", em, "246811"]);
r = await j(APP, "/api/auth/verify", { email: em, code: "246811" }); const c2 = (r.headers.get("set-cookie") || "").split(";")[0];
ok(r.d.ok && r.d.access.allowed && r.d.access.status === "canceling" && r.d.access.until === "2027-01-01T00:00:00.000Z", "canceling: allowed until period end", r.d.access);
sql("UPDATE nrg_customers SET status = 'canceled', period_end = '2026-01-01T00:00:00.000Z' WHERE email = '" + em + "'");
r = await j(APP, "/api/me?recheck=1", null, c2); ok(r.d.access.allowed === false && r.d.access.reason === "subscription_ended", "canceled past period end → subscription_ended", r.d.access);
sql("UPDATE nrg_customers SET agent_tier = 'solo-pro', status = 'active', period_end = NULL WHERE email = '" + em + "'");
r = await j(APP, "/api/me?recheck=1", null, c2); ok(r.d.access.plan === "solo-pro" && r.d.access.mls, "Pro: MLS included", r.d.access);
// 6. cron with a trial ending soon: no RESEND key locally, so no mail, but the job must not error and blocked users are skipped
sql("INSERT INTO nrg_agent_waitlist (created_at, updated_at, email, name, segment, status, trial_ends, consent_text, consent_at) VALUES ('2026-11-05T00:00:00Z','2026-11-05T00:00:00Z','trial.soon@example.com','Soon Ending','solo','trial','" + new Date(Date.now() + 20 * 3600e3).toISOString() + "','c','2026-11-05T00:00:00Z')");
execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", "journey-test@nrgtech.ca", "246812"]);
r = await j(APP, "/api/auth/verify", { email: "journey-test@nrgtech.ca", code: "246812" }); const cj = (r.headers.get("set-cookie") || "").split(";")[0];
ok(r.d.ok && r.d.access.plan === "internal", "journey account is internal", r.d.access);
r = await j(APP, CRON, {}, cj); ok(r.status === 200 && r.d.ok !== false && !(r.d.errors || r.d.result && r.d.result.errors || []).length, "forced cron runs clean", r.d);
// 7. public pages + checkout lines
let t = await (await fetch(PUB + "/nrg-agent")).text(); ok(t.includes("Start your free 14-day trial") && !t.includes("Join the waitlist") && t.includes("/api/nrg-agent/trial") && t.includes('name="agent" value="solo-pro"'), "nrg-agent page: trial + subscribe forms");
t = await (await fetch(PUB + "/pricing?tab=agent")).text(); ok(t.includes('name="agent" value="solo-assist"') && t.includes(">Subscribe<") && !t.includes("Join the waitlist"), "pricing page: agent tiers purchasable");
t = await (await fetch(PUB + "/")).text(); ok(!t.includes("Join the waitlist"), "homepage has no waitlist CTA left");
const co = await fetch(PUB + "/checkout", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: PUB }, body: "segment=solo&agent=solo-pro&billing=annual", redirect: "manual" });
const loc = co.headers.get("location") || ""; ok(co.status === 303 && /checkout\.stripe\.com/.test(loc), "checkout for Pro yearly redirects to Stripe (" + co.status + ")", loc.slice(0, 60) || (await co.text()).slice(0, 200));
const keym = fs.readFileSync(path.join(os.homedir(), ".config/nrgtech/credentials.env"), "utf8").match(/^STRIPE_ADMIN_KEY=((rk|sk)_test_[A-Za-z0-9]+)$/m);
if (co.status === 303 && keym) {
  const sid = sql("SELECT stripe_session_id FROM nrg_customers WHERE segment='solo' ORDER BY id DESC LIMIT 1")[0].stripe_session_id;
  const li = await (await fetch("https://api.stripe.com/v1/checkout/sessions/" + sid + "/line_items", { headers: { Authorization: "Bearer " + keym[1] } })).json();
  const lines = (li.data || []).map((l) => l.description + " " + (l.amount_total / 100) + " /" + (l.price && l.price.recurring ? l.price.recurring.interval : "?"));
  ok(lines.length === 2 && /NRG Agent Pro 499 \/year/.test(lines[0]) && /MLS® data connection .* 948 \/year/.test(lines[1]), "Stripe lines: Pro $499/yr + MLS $948/yr", lines);
  const ss = await (await fetch("https://api.stripe.com/v1/checkout/sessions/" + sid, { headers: { Authorization: "Bearer " + keym[1] } })).json();
  ok(ss.metadata && ss.metadata.agent_tier === "solo-pro" && ss.metadata.kind === "nrg27_subscription", "session metadata carries agent_tier", ss.metadata);
}
const co2 = await fetch(PUB + "/checkout", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: PUB }, body: "segment=solo&agent=nope&billing=monthly", redirect: "manual" });
ok(co2.status !== 303, "unknown agent tier is refused (" + co2.status + ")");
// 8. app bundle still parses
fs.writeFileSync(path.join(os.tmpdir(), "golive_app.js"), await (await fetch(APP + "/app.js")).text()); execFileSync(process.execPath, ["--check", path.join(os.tmpdir(), "golive_app.js")]); ok(true, "app.js parses");
t = await (await fetch(APP + "/app.js")).text(); ok(t.includes("renderPaywall") && t.includes("planCard") && t.includes("I've subscribed, let me in"), "client has paywall + plan card");
console.log(fails ? "\n" + fails + " FAILED" : "\nALL PASSED"); process.exit(fails ? 1 : 0);
