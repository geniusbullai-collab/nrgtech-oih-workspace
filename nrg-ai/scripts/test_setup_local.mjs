// Local Set-up harness (go-live step 1): needs nrg-agent-local :8791 (shares $TMPDIR/nrg-agent-local.sqlite). Run: node scripts/test_setup_local.mjs
import { execFileSync } from "child_process"; import path from "path";
const APP = "http://127.0.0.1:8791", S = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
let fails = 0; const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 400)))); if (!c) fails++; };
const sql = (q) => JSON.parse(execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "sql", q], { encoding: "utf8" }).replace(/^RUN:/, ""));
const j = async (p, body, cookie, method) => { const r = await fetch(APP + p, { method: method || (body ? "POST" : "GET"), headers: Object.assign({ "content-type": "application/json", origin: APP }, cookie ? { cookie } : {}), body: body ? JSON.stringify(body) : undefined }); let d = null; try { d = await r.clone().json(); } catch (e) { d = { text: (await r.text()).slice(0, 200) }; } return { status: r.status, d, headers: r.headers }; };
const signin = async (em, code) => { execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", em, code]); const r = await j("/api/auth/verify", { email: em, code }); return { cookie: (r.headers.get("set-cookie") || "").split(";")[0], d: r.d }; };
const em = "setup.owner@example.com";
sql("DELETE FROM ag_sessions WHERE user_id IN (SELECT id FROM ag_users WHERE email IN ('" + em + "','setup.member@example.com'))");
sql("DELETE FROM ag_connections WHERE tenant_id IN (SELECT tenant_id FROM ag_users WHERE email = '" + em + "')");
sql("DELETE FROM ag_tenants WHERE owner_user_id IN (SELECT id FROM ag_users WHERE email = '" + em + "')");
sql("DELETE FROM ag_users WHERE email IN ('" + em + "','setup.member@example.com')"); sql("DELETE FROM nrg_agent_waitlist WHERE email IN ('" + em + "','setup.member@example.com')"); sql("DELETE FROM nrg_customers WHERE email = '" + em + "'");
// a Team-plan subscriber
sql("INSERT INTO nrg_customers (created_at, updated_at, email, name, segment, billing, package_id, service_ids, stripe_session_id, status, agent_tier) VALUES ('2026-11-05T00:00:00Z','2026-11-05T00:00:00Z','" + em + "','Setup Owner','team','monthly',NULL,'','cs_test_local_setup','active','team')");
sql("INSERT INTO nrg_agent_waitlist (created_at, updated_at, email, name, segment, status, consent_text, consent_at) VALUES ('2026-11-05T00:00:00Z','2026-11-05T00:00:00Z','" + em + "','Setup Owner','team','converted','c','2026-11-05T00:00:00Z')");
let s = await signin(em, "334455"); const C = s.cookie;
ok(s.d.ok && s.d.access.plan === "team" && s.d.user.tenant && s.d.user.tenant.role === "owner", "team owner signs in with a tenant", s.d);
let r = await j("/api/setup", null, C);
const keys = (r.d.items || []).map((i) => i.key);
ok(r.d.ok && r.d.owner && keys.join() === "profile,notify,calendar,signature,client,sms,crm,leads,mls,library,mailchimp,team" && r.d.done === 0, "checklist has the 12 owner steps, none done", r.d);
ok(r.d.seats && r.d.seats.included === 5 && r.d.seats.max === 15 && r.d.seats.used === 1, "seats 1 of 5 (max 15)", r.d.seats);
// profile names the tenant
r = await j("/api/profile", { name: "Setup Owner", brokerage: "Test Realty" }, C); ok(r.d.ok, "profile saved");
const tn = sql("SELECT name FROM ag_tenants WHERE owner_user_id = (SELECT id FROM ag_users WHERE email = '" + em + "')")[0].name; ok(tn === "Setup Owner", "tenant renamed after the owner", tn);
// FUB
r = await j("/api/setup/fub", { api_key: "" }, C); ok(r.status === 400 && /Enter the Follow Up Boss/.test(r.d.text), "fub: empty key refused");
r = await j("/api/setup/fub", { api_key: "mock-fub-key" }, C); ok(r.status === 200 && r.d.ok && /connected/.test(r.d.text), "fub: connected through the mock", r.d);
// Mailchimp: two audiences → choose
r = await j("/api/setup/mailchimp", { api_key: "localkey-us18" }, C); ok(r.status === 200 && r.d.choose && r.d.lists.length === 2, "mailchimp: asks to pick an audience", r.d);
r = await j("/api/setup/mailchimp", { api_key: "localkey-us18", list_id: "list1" }, C); ok(r.status === 200 && r.d.ok && /Local Audience/.test(r.d.text), "mailchimp: audience chosen + first page", r.d);
// SMS buy
r = await j("/api/setup/sms", { area_code: "999" }, C); ok(r.status === 400 && /area code/i.test(r.d.text), "sms: unknown area code refused", r.d);
r = await j("/api/setup/sms", { area_code: "613" }, C); ok(r.status === 200 && r.d.ok && /^\+1613/.test(r.d.number), "sms: 613 number bought + saved", r.d);
r = await j("/api/setup/sms", { area_code: "613" }, C); ok(r.status === 400 && /already/.test(r.d.text), "sms: second number refused");
// website key
r = await j("/api/setup/website", { label: "Squarespace site" }, C); ok(r.d.ok && /^nrgl_[a-f0-9]{32}$/.test(r.d.key) && /\/api\/leads\/in$/.test(r.d.endpoint), "website: lead key made", r.d);
const leadKey = r.d.key;
r = await fetch(APP + "/api/leads/in", { method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + leadKey }, body: JSON.stringify({ name: "Web Lead", email: "web.lead@example.com", message: "Looking in Kanata" }) }); ok(r.status === 200, "website: the new key accepts a lead (" + r.status + ")");
// feed request
r = await j("/api/setup/feed", { board: "" }, C); ok(r.status === 400, "feed: board required");
r = await j("/api/setup/feed", { board: "OREB (Ottawa Real Estate Board)", notes: "member 12345" }, C); ok(r.d.ok && r.d.requested && r.d.requested.board, "feed: request recorded", r.d);
r = await j("/api/connections", null, C); const feed = r.d.connections.filter((c) => c.kind === "simplyrets")[0];
ok(r.d.owner === true && feed.requested && feed.requested.board && r.d.connections.filter((c) => c.kind === "twilio")[0].status === "connected", "connections: owner flag, feed pending, twilio on", { owner: r.d.owner, feed });
r = await j("/api/setup/feed", { key: "mock-key", secret: "mock-secret" }, C); ok(r.d.ok, "feed: own SimplyRETS credentials connect (mock)", r.d);
// checklist progress
r = await j("/api/setup", null, C); { const dn = r.d.items.filter((i) => i.done).map((i) => i.key).join(","); ok(dn === "profile,client,sms,crm,leads,mls,mailchimp" && r.d.done === 7, "checklist: 7 of 10 done (the lead made the first client)", dn); }
// team
r = await j("/api/setup/team/invite", { email: "bad", name: "x" }, C); ok(r.status === 400, "team: bad email refused");
r = await j("/api/setup/team/invite", { email: "setup.member@example.com", name: "Sam Member" }, C); ok(r.d.ok && /Added Sam Member/.test(r.d.text), "team: member invited", r.d);
r = await j("/api/setup/team", null, C); ok(r.d.members.length === 2 && r.d.members[1].role === "member", "team: 2 members listed", r.d.members);
let m = await signin("setup.member@example.com", "334456"); const M = m.cookie;
ok(m.d.ok && m.d.access.allowed && m.d.access.plan === "team" && m.d.access.via_owner === em && m.d.user.tenant.id === s.d.user.tenant.id, "member signs in on the owner's team plan + tenant", m.d.access);
r = await j("/api/setup", null, M); ok(r.d.ok && !r.d.owner && r.d.items.length === 6, "member checklist has the 6 personal steps only", r.d.items && r.d.items.map((i) => i.key));
r = await j("/api/setup/fub", { api_key: "x" }, M); ok(r.status === 403, "member cannot change tenant connections");
r = await j("/api/connections/fub/disconnect", {}, M); ok(r.status === 403, "member cannot disconnect tenant connections");
r = await j("/api/connections", null, M); ok(r.d.owner === false && r.d.connections.filter((c) => c.kind === "fub")[0].status === "connected", "member sees shared connections, no owner flag");
r = await j("/api/setup/team/remove", { user_id: r.d.tenant && 0 }, C); ok(r.status === 400, "remove: needs a teammate id");
const mid = sql("SELECT id FROM ag_users WHERE email = 'setup.member@example.com'")[0].id;
r = await j("/api/setup/team/remove", { user_id: mid }, C); ok(r.d.ok, "team: member removed", r.d);
r = await j("/api/me", null, M); ok(r.status === 401, "removed member's session is gone");
// dismiss
r = await j("/api/setup/dismiss", { hidden: true }, C); ok(r.d.ok && r.d.hidden, "checklist hidden");
r = await j("/api/setup", null, C); ok(r.d.hidden === true, "checklist reports hidden");
// solo trial owner: no invites, no sms yet
r = await j("/api/setup/team/invite", { email: "a@example.com", name: "A" }, (await (async () => { sql("UPDATE ag_tenants SET segment = 'solo' WHERE owner_user_id = (SELECT id FROM ag_users WHERE email = '" + em + "')"); sql("UPDATE nrg_customers SET agent_tier = 'solo-pro' WHERE email = '" + em + "'"); sql("UPDATE ag_users SET access_json = NULL WHERE email = '" + em + "'"); return C; })())); ok(r.status === 400 && /Team and Brokerage/.test(r.d.text), "solo tenant (solo plan) cannot invite", r.d);
// app bundle
const js = await (await fetch(APP + "/app.js")).text(); ok(/renderSetup/.test(js) && /Get my number/.test(js) && /Request my feed/.test(js) && /Invite a teammate/.test(js) && /renderTeam/.test(js), "client has the set-up view and forms (team invites live on the Team page since 2026-11-24)");
console.log(fails ? "\n" + fails + " FAILED" : "\nALL PASSED"); process.exit(fails ? 1 : 0);
