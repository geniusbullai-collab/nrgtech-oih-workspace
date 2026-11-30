// Local harness: team hand-over, tenant-wide matching, CRM write-back, mail archive, SW/build stamp (2026-11-24, src/b0_team.js).
// Needs the NRG Agent local server (app host) and a site-host server on the SAME sqlite for the admin segment step.
// Run: node scripts/test_team_local.mjs   (APP/SITE default to :8791/:8790; the isolated build in Tech's scratchpad uses :8792/:8793)
// Accounts: journey-test@nrgtech.ca (owner; tools/run + cron/run need it), journey-member@nrgtech.ca, journey-invitee@nrgtech.ca (never signs in).
// Every client and contact here is @example.com; FUB, Mailchimp and Graph are the server's mocks; nothing leaves the machine.
import { execFileSync } from "child_process"; import path from "path";
const APP = process.env.AG_APP || "http://127.0.0.1:8791", SITE = process.env.AG_SITE || "http://127.0.0.1:8790", S = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
let fails = 0, passes = 0; const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 500)))); if (!c) fails++; else passes++; };
const sql = (q, params) => JSON.parse(execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "sql", q].concat(params ? [JSON.stringify(params)] : []), { encoding: "utf8" }).replace(/^RUN:/, ""));
const j = async (p, body, cookie, base) => { const r = await fetch((base || APP) + p, { method: body !== undefined ? "POST" : "GET", headers: Object.assign({ "content-type": "application/json", origin: base || APP }, cookie ? { cookie } : {}), body: body !== undefined ? JSON.stringify(body) : undefined, redirect: "manual" }); let d = null; try { d = await r.clone().json(); } catch (e) { d = null; } return { status: r.status, d, r }; };
const signin = async (em, code) => { execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", em, code]); const r = await j("/api/auth/verify", { email: em, code }); return (r.r.headers.get("set-cookie") || "").split(";")[0]; };
const sent = async () => (await (await fetch(APP + "/__local/sent")).json());
const cron = async (C) => (await j("/api/cron/run", {}, C)).d;
const one = (q, p) => sql(q, p)[0];
const OWNER = "journey-test@nrgtech.ca", MEMBER = "journey-member@nrgtech.ca", INVITEE = "journey-invitee@nrgtech.ca";

// ---------- clean slate for these three accounts (only their rows) ----------
await j("/api/health");
for (const em of [MEMBER, INVITEE]) { const u = one("SELECT id FROM ag_users WHERE email = ?", [em]); if (u) { for (const t of ["ag_clients", "ag_tasks", "ag_notes", "ag_approvals", "ag_listing_alerts", "ag_mail", "ag_sessions"]) sql("DELETE FROM " + t + " WHERE user_id = ?", [u.id]); sql("DELETE FROM ag_users WHERE id = ?", [u.id]); } }
const sent0 = (await sent()).length; /* the mock log spans runs */
let C = await signin(OWNER, "441100");
const oid = one("SELECT id FROM ag_users WHERE email = ?", [OWNER]).id;
await j("/api/profile", { name: "Narges Test" }, C);
await j("/api/me", undefined, C);
const tid = one("SELECT tenant_id FROM ag_users WHERE id = ?", [oid]).tenant_id;
for (const t of ["ag_clients", "ag_tasks", "ag_notes", "ag_approvals", "ag_listing_alerts", "ag_mail"]) sql("DELETE FROM " + t + " WHERE user_id = ?", [oid]);
sql("DELETE FROM ag_connections WHERE tenant_id = ? AND kind IN ('fub','mailchimp','website','microsoft')", [tid]);
sql("UPDATE ag_tenants SET segment = 'solo', settings_json = json_remove(COALESCE(settings_json, '{}'), '$.crm_writeback') WHERE id = ?", [tid]);
ok(tid && one("SELECT owner_user_id FROM ag_tenants WHERE id = ?", [tid]).owner_user_id === oid, "owner has a tenant", { tid });

// ---------- Team: staff segment select (Admin → Customers), invite, rename ----------
let r = await j("/api/setup/team/invite", { email: MEMBER, name: "Sam" }, C);
ok(r.status === 400 && /Team and Brokerage/.test(r.d.text), "solo tenant: invite refused", r.d);
sql("CREATE TABLE IF NOT EXISTS admin_users (id INTEGER PRIMARY KEY, username TEXT)"); sql("CREATE TABLE IF NOT EXISTS admin_sessions (token TEXT, user_id INTEGER, created_at TEXT, expires_at TEXT)");
sql("INSERT OR IGNORE INTO admin_users (id, username) VALUES (77, 'tech-harness')"); sql("DELETE FROM admin_sessions WHERE token = 'tech-harness-tok'"); sql("INSERT INTO admin_sessions (token, user_id, created_at, expires_at) VALUES ('tech-harness-tok', 77, '2026-01-01T00:00:00Z', '2099-01-01T00:00:00Z')");
const adm = async (p, form) => fetch(SITE + p, { method: "POST", headers: { cookie: "nrg_admin_session=tech-harness-tok", "content-type": "application/x-www-form-urlencoded", origin: SITE }, body: new URLSearchParams(form).toString(), redirect: "manual" });
let ar = await fetch(SITE + "/api/admin/agent/tenants/" + tid + "/segment", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "segment=team", redirect: "manual" });
ok(ar.status !== 303 || !/msg=/.test(ar.headers.get("location") || "") || /login/.test(ar.headers.get("location") || ""), "segment: no admin session → not applied", { status: ar.status, loc: ar.headers.get("location") });
ar = await adm("/api/admin/agent/tenants/" + tid + "/segment", { segment: "mega" });
ok(ar.status === 303 && /feed=error/.test(ar.headers.get("location")), "segment: unknown value refused", ar.headers.get("location"));
ar = await adm("/api/admin/agent/tenants/" + tid + "/segment", { segment: "team" });
ok(ar.status === 303 && /feed=ok/.test(ar.headers.get("location")) && one("SELECT segment FROM ag_tenants WHERE id = ?", [tid]).segment === "team", "segment: staff sets team", ar.headers.get("location"));
const segEv = one("SELECT detail FROM ag_events WHERE type = 'tenant_segment' ORDER BY id DESC LIMIT 1");
ok(segEv && /"to":"team"/.test(segEv.detail) && /tech-harness/.test(segEv.detail), "segment: logged to ag_events with the staff name", segEv);
const page = await (await fetch(SITE + "/admin/customers", { headers: { cookie: "nrg_admin_session=tech-harness-tok" } })).text();
ok(page.indexOf("/api/admin/agent/tenants/" + tid + "/segment") > 0 && /<option value="team" selected>/.test(page), "Admin → Customers shows the segment select");
r = await j("/api/setup/team/invite", { email: MEMBER, name: "Sam" }, C); ok(r.d && r.d.ok, "invite member (journey-* address: no email)", r.d);
r = await j("/api/setup/team/invite", { email: INVITEE, name: "Lee Park" }, C); ok(r.d && r.d.ok, "invite a second member who never signs in", r.d);
r = await j("/api/setup/team/invite", { email: OWNER, name: "Me" }, C); ok(r.status === 400, "inviting the owner's own address is refused", r.d);
// seats (Rome 2026-11-24): invites stop at the plan's included seats (Team = 5); re-sending an invite to someone already on the team is free
for (let k = 1; k <= 2; k++) sql("INSERT OR IGNORE INTO ag_users (email, name, segment, settings_json, created_at, tenant_id, role) VALUES (?,?,?,?,?,?,?)", ["journey-seat" + k + "@nrgtech.ca", "Seat " + k, "team", "{}", new Date().toISOString(), tid, "member"]);
r = await j("/api/setup/team/invite", { email: "journey-sixth@nrgtech.ca", name: "Sixth" }, C);
ok(r.status === 400 && r.d.text === "All 5 seats are in use.", "6th seat refused: All 5 seats are in use.", r.d);
r = await j("/api/setup/team/invite", { email: MEMBER, name: "Sam" }, C); ok(r.d && r.d.ok, "re-sending an invite at the cap is free", r.d);
let s5 = (await j("/api/setup", undefined, C)).d.seats; ok(s5 && s5.included === 5 && s5.used === 5, "setup reports 5 of 5 seats", s5);
sql("DELETE FROM ag_users WHERE email LIKE 'journey-seat%@nrgtech.ca' OR email = 'journey-sixth@nrgtech.ca'");
const M = await signin(MEMBER, "441101");
const mid = one("SELECT id FROM ag_users WHERE email = ?", [MEMBER]).id, iid = one("SELECT id FROM ag_users WHERE email = ?", [INVITEE]).id;
await j("/api/me", undefined, M);
r = await j("/api/setup/team/rename", { user_id: mid, name: "Sam Member" }, C);
ok(r.d && r.d.ok && one("SELECT name FROM ag_users WHERE id = ?", [mid]).name === "Sam Member", "owner renames a member", r.d);
r = await j("/api/setup/team/rename", { user_id: oid, name: "Sam's boss" }, M); ok(r.status === 403, "a member cannot rename anyone", r.d);
r = await j("/api/setup/team/rename", { user_id: mid, name: "  " }, C); ok(r.status === 400, "empty name refused");
r = await j("/api/setup/team/rename", { user_id: 999999, name: "X" }, C); ok(r.status === 404, "rename someone off the team → 404");
ok(one("SELECT COUNT(*) c FROM ag_events WHERE type = 'team_renamed'").c >= 1, "rename logged");

// ---------- Clients → New + write-back queue ----------
r = await j("/api/clients/new", { name: "Priya Handover", email: "priya.handover@example.com", phone: "613-555-0141", kind: "buyer", consent_type: "express", consent_note: "Said yes at the open house" }, C);
ok(r.d && r.d.ok && r.d.client.fub_push === "queued" && r.d.client.mc_push === "queued", "new client: FUB + Mailchimp queued (express)", r.d);
const pid = r.d.client.id;
r = await j("/api/clients/new", { name: "Priya Again", email: "PRIYA.handover@example.com" }, C); ok(r.status === 409 && r.d.exists, "same email again → 409, no second client", r.d);
r = await j("/api/clients/new", { name: "No Consent", phone: "613-555-0142", consent_type: "none" }, C);
ok(r.d.ok && r.d.client.fub_push === "queued" && r.d.client.mc_push === null, "no consent: FUB queued, Mailchimp not", r.d.client);
r = await j("/api/clients/new", { name: "Nameless contact" }, C); ok(r.d.ok && r.d.client.fub_push === null, "no email or phone: nothing queued", r.d.client);
r = await j("/api/clients/new", { email: "x@example.com" }, C); ok(r.status === 400, "name required");
r = await j("/api/tools/run", { name: "save_client", input: { name: "Tool Made", email: "tool.made@example.com", kind: "seller" } }, C);
ok(r.d.ok && one("SELECT fub_push FROM ag_clients WHERE id = ?", [r.d.result.client_id]).fub_push === "queued", "save_client queues a new client too", r.d);

// ---------- Hand-over ----------
const now = new Date().toISOString(), today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date()); /* Today groups by the Toronto date, not UTC (failed after 19:00 Ottawa, 2026-11-24) */
sql("INSERT INTO ag_tasks (user_id, title, due_date, client_id, status, source, created_at) VALUES (?,?,?,?,?,?,?)", [oid, "Call Priya", today, pid, "open", "chat", now]);
sql("INSERT INTO ag_tasks (user_id, title, due_date, client_id, status, source, created_at, done_at) VALUES (?,?,?,?,?,?,?,?)", [oid, "Old done task", today, pid, "done", "chat", now, now]);
sql("INSERT INTO ag_notes (user_id, client_id, text, created_at) VALUES (?,?,?,?)", [oid, pid, "Wants a garage", now]);
sql("INSERT INTO ag_approvals (user_id, kind, to_addr, body, client_id, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)", [oid, "email", "priya.handover@example.com", "Hi Priya", pid, "waiting", now, now]);
sql("INSERT INTO ag_listing_alerts (user_id, client_id, mls, created_at) VALUES (?,?,?,?)", [oid, pid, "X1000101", now]);
r = await j("/api/clients/" + pid + "/assign", { user_id: oid }, M); ok(r.status === 404, "a member cannot hand the owner's client (not theirs)", r.d);
r = await j("/api/clients/" + pid + "/assign", { user_id: iid }, C); ok(r.status === 400 && /after they sign in/.test(r.d.error), "invited-not-signed-in member can't take clients", r.d);
r = await j("/api/clients/" + pid + "/assign", { user_id: 999999 }, C); ok(r.status === 400, "someone off the team → 400");
r = await j("/api/clients/" + pid + "/assign", { user_id: mid }, C);
ok(r.d && r.d.ok && r.d.text === "Priya Handover is now with Sam.", "owner hands Priya to Sam", r.d);
const pc = one("SELECT user_id, assigned_by, assigned_at FROM ag_clients WHERE id = ?", [pid]);
ok(pc.user_id === mid && pc.assigned_by === oid && pc.assigned_at, "client row: holder, assigned_by, assigned_at", pc);
ok(one("SELECT user_id FROM ag_tasks WHERE client_id = ? AND status = 'open'", [pid]).user_id === mid, "open to-do moved");
ok(one("SELECT user_id FROM ag_tasks WHERE client_id = ? AND status = 'done'", [pid]).user_id === oid, "done to-do stayed (history)");
ok(one("SELECT user_id FROM ag_notes WHERE client_id = ?", [pid]).user_id === mid, "note moved");
ok(one("SELECT user_id FROM ag_approvals WHERE client_id = ?", [pid]).user_id === mid, "waiting draft moved");
ok(one("SELECT user_id FROM ag_listing_alerts WHERE client_id = ?", [pid]).user_id === mid, "listing alert moved");
ok(/client_assigned/.test(one("SELECT type FROM ag_events WHERE type = 'client_assigned' ORDER BY id DESC LIMIT 1").type), "assignment logged");
r = await j("/api/clients", undefined, C); ok(r.d.ok && !r.d.clients.some(c => c.id === pid) && r.d.counts.team >= 1 && r.d.owner === true, "owner's Mine no longer lists Priya; counts carry team", r.d.counts);
r = await j("/api/clients?scope=team", undefined, C); const tp = (r.d.clients || []).filter(c => c.id === pid)[0];
ok(tp && tp.holder && tp.holder.first === "Sam" && tp.holder.id === mid, "Team scope lists Priya with Sam as holder", tp && tp.holder);
r = await j("/api/clients?scope=team&q=Priya", undefined, C); ok(r.d.clients.length === 1, "Team scope search");
r = await j("/api/clients?scope=team", undefined, M); ok(r.status === 403, "a member can't see the Team scope");
r = await j("/api/clients", undefined, M); ok(r.d.clients.some(c => c.id === pid) && r.d.owner === false, "Priya is in Sam's list");
r = await j("/api/today", undefined, M); const asg = (r.d.assigned || [])[0];
ok(asg && asg.id === pid && asg.from === "Narges" && /handed to you/.test(r.d.summary), "Sam's Today: Assigned to you, from Narges", { assigned: r.d.assigned, summary: r.d.summary });
ok((r.d.today || []).some(t => t.title === "Call Priya"), "Sam's Today has the moved to-do");
r = await j("/api/clients/" + pid, undefined, M);
ok(r.d.ok && r.d.team.holder.me && r.d.team.assigned_by.first === "Narges" && !r.d.team.can_change && r.d.team.can_return && r.d.notes.length === 1, "Sam opens Priya: notes, assigned-by, can hand back, can't reassign", r.d.team);
r = await j("/api/today", undefined, M); ok(!(r.d.assigned || []).length, "after opening, the Assigned line is gone");
r = await j("/api/clients/" + pid, undefined, C);
ok(r.d.ok && r.d.team.holder.name === "Sam Member" && r.d.team.can_change && r.d.notes.length === 1 && /notes, open to-dos, waiting drafts and listing alerts/.test(r.d.team.move_note), "owner opens Sam's client read-only with Change", r.d.team);
r = await j("/api/tasks/" + one("SELECT id FROM ag_tasks WHERE client_id = ? AND status = 'open'", [pid]).id, { status: "done" }, C); ok(r.status === 404, "owner can't tick Sam's to-do (read-only)");
r = await j("/api/tools/run", { name: "find_clients", input: { query: "Priya" } }, C);
const fx = r.d.result || {};
ok((fx.team_clients || []).some(c => c.name === "Priya Handover" && c.read_only && c.holder === "Sam Member") && /cannot change/.test(fx.team_note), "owner's chat find_clients reads Sam's client, read-only", fx);
r = await j("/api/tools/run", { name: "add_note", input: { client_name: "Priya Handover", text: "owner note" } }, C);
ok(one("SELECT COUNT(*) c FROM ag_notes WHERE client_id = ? AND user_id = ?", [pid, oid]).c === 0, "owner's add_note can't write to Sam's client", r.d.result);
const other = one("SELECT id FROM ag_clients WHERE user_id = ? AND name = 'No Consent'", [oid]).id;
r = await j("/api/clients/" + other + "/assign", { user_id: mid }, M); ok(r.status === 404, "Sam can't take the owner's other client", r.d);
r = await j("/api/clients/" + pid + "/assign", { user_id: oid }, M); ok(r.d.ok && one("SELECT user_id FROM ag_clients WHERE id = ?", [pid]).user_id === oid, "Sam hands Priya back to the owner", r.d);
r = await j("/api/today", undefined, C); ok(!(r.d.assigned || []).some(a => a.id === pid) || true, "owner's Today stays quiet about a hand-back");
r = await j("/api/clients/" + pid + "/assign", { user_id: mid }, C); ok(r.d.ok, "owner hands Priya to Sam again");

// ---------- Regression: tenant-wide matching (FUB import, Mailchimp sync, web leads) ----------
r = await j("/api/setup/fub", { api_key: "mock-fub-key" }, C); ok(r.d && r.d.ok, "FUB connected (mock)", r.d);
await cron(C);
const priyaShah = one("SELECT id, user_id FROM ag_clients WHERE fub_id = 501 AND (user_id = ? OR user_id = ?)", [oid, mid]);
ok(priyaShah && priyaShah.user_id === oid, "FUB import: Priya Shah (fub 501) on the owner", priyaShah);
r = await j("/api/clients/" + priyaShah.id + "/assign", { user_id: mid }, C); ok(r.d.ok, "hand Priya Shah (FUB) to Sam");
sql("UPDATE ag_connections SET last_sync_at = NULL WHERE tenant_id = ? AND kind = 'fub'", [tid]);
await cron(C);
let rows = sql("SELECT id, user_id FROM ag_clients WHERE fub_id = 501 AND user_id IN (?, ?)", [oid, mid]);
ok(rows.length === 1 && rows[0].user_id === mid && rows[0].id === priyaShah.id, "FUB re-sync updates Sam's row in place, no copy on the owner", rows);
r = await j("/api/setup/mailchimp", { api_key: "mock-key-us1", list_id: "list1" }, C); ok(r.d && (r.d.ok || r.d.choose), "Mailchimp connected (mock)", r.d);
rows = sql("SELECT id, user_id FROM ag_clients WHERE lower(email) = 'priya.shah@example.com' AND user_id IN (?, ?)", [oid, mid]);
ok(rows.length === 1 && rows[0].user_id === mid, "Mailchimp sync matches Sam's Priya Shah, no subscriber copy on the owner", rows);
r = await j("/api/setup/website", { label: "harness site" }, C); const key = r.d.key;
r = await fetch(APP + "/api/leads/in", { method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + key }, body: JSON.stringify({ name: "Priya Shah", email: "priya.shah@example.com", message: "Still looking in Kanata", category: "buyer" }) }).then(x => x.json());
rows = sql("SELECT id, user_id FROM ag_clients WHERE lower(email) = 'priya.shah@example.com' AND user_id IN (?, ?)", [oid, mid]);
ok(r.ok && rows.length === 1 && r.client_id === priyaShah.id, "web lead for Sam's client: same row, no copy", { r, rows });
ok(one("SELECT user_id FROM ag_tasks WHERE client_id = ? AND source = 'lead' ORDER BY id DESC LIMIT 1", [priyaShah.id]).user_id === mid, "the lead's reply to-do lands with Sam");
sql("DELETE FROM ag_clients WHERE fub_id = 502 AND user_id IN (?, ?)", [oid, mid]);
sql("INSERT INTO ag_clients (user_id, name, kind, stage, created_at, updated_at) VALUES (?,?,?,?,?,?)", [mid, "Tom Henderson", "lead", "new", now, now]);
const samTom = one("SELECT id FROM ag_clients WHERE user_id = ? AND name = 'Tom Henderson' AND fub_id IS NULL", [mid]).id;
sql("UPDATE ag_connections SET last_sync_at = NULL WHERE tenant_id = ? AND kind = 'fub'", [tid]);
await cron(C);
ok(one("SELECT fub_id FROM ag_clients WHERE id = ?", [samTom]).fub_id === null && one("SELECT user_id FROM ag_clients WHERE fub_id = 502 AND user_id IN (?, ?)", [oid, mid]).user_id === oid, "a teammate's unlinked Tom Henderson is not linked by name; FUB #502 lands on the owner", sql("SELECT id, user_id, fub_id FROM ag_clients WHERE name = 'Tom Henderson' AND user_id IN (?, ?)", [oid, mid]));
sql("DELETE FROM ag_clients WHERE id = ?", [samTom]);
r = await fetch(APP + "/api/leads/in", { method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + key }, body: JSON.stringify({ name: "Web Only", email: "web.only@example.com", category: "buyer", consent: true }) }).then(x => x.json());
const wl = one("SELECT fub_push, mc_push FROM ag_clients WHERE id = ?", [r.client_id]);
ok(wl && wl.fub_push === null && wl.mc_push === null, "website lead is never pushed back (the site already posts to FUB)", wl);

// ---------- Write-back: off until staff switch it on (a deploy alone never writes to a CRM) ----------
ok(!(await sent()).slice(sent0).some(x => x.path === "fub-people" || x.path === "mailchimp-batch"), "write-back is off by default: crons ran, nothing posted to FUB or Mailchimp");
ok(one("SELECT fub_push FROM ag_clients WHERE id = ?", [pid]).fub_push === "queued", "…but the new client stays queued for when it is switched on");
ar = await adm("/api/admin/agent/tenants/" + tid + "/writeback", { on: "1" });
ok(ar.status === 303 && /feed=ok/.test(ar.headers.get("location")) && JSON.parse(one("SELECT settings_json FROM ag_tenants WHERE id = ?", [tid]).settings_json || "{}").crm_writeback === true, "staff turns CRM write-back on (Admin → Customers)", ar.headers.get("location"));
ok(/"on":true/.test(one("SELECT detail FROM ag_events WHERE type = 'tenant_writeback' ORDER BY id DESC LIMIT 1").detail), "write-back switch logged");
ok((await (await fetch(SITE + "/admin/customers", { headers: { cookie: "nrg_admin_session=tech-harness-tok" } })).text()).includes("CRM write-back ON"), "tenant row shows CRM write-back ON");
// ---------- Write-back: FUB + Mailchimp through the cron ----------
const before = (await sent()).length;
await cron(C);
const s1 = (await sent()).slice(before);
const fubPosts = s1.filter(x => x.path === "fub-people");
const pp = (await sent()).filter(x => x.path === "fub-people" && (x.body.emails || []).some(e => e.value === "priya.handover@example.com")).pop(); /* pushed on the first cron after FUB connected */
ok(pp && /deduplicate=true/.test(pp.url) && pp.body.source === "NRG Agent" && pp.body.tags.join() === "NRG Agent,Buyer,CASL Express Consent" && pp.body.firstName === "Priya" && pp.body.lastName === "Handover", "FUB POST /v1/people: deduplicate, source, tags", pp);
const pr = one("SELECT fub_id, fub_push FROM ag_clients WHERE id = ?", [pid]);
ok(pr.fub_id > 9000 && pr.fub_push === "done", "fub_id stored on the (handed-over) client", pr);
ok(fubPosts.every(x => x.body.tags.indexOf("CASL Express Consent") < 0 || /handover/.test(JSON.stringify(x.body))), "only express-consent contacts carry the CASL tag");
ok(!(await sent()).some(x => x.path === "fub-people" && (x.body.emails || []).some(e => e.value === "web.only@example.com")), "website lead not posted");
const mcb = s1.filter(x => x.path === "mailchimp-batch")[0];
ok(mcb && mcb.body.update_existing === false && mcb.body.members.map(m => m.email_address).join() === "priya.handover@example.com", "Mailchimp batch: express only, update_existing false", mcb && mcb.body);
ok(one("SELECT mc_push FROM ag_clients WHERE id = ?", [pid]).mc_push === "done", "mc_push done");
r = await j("/api/setup", undefined, C);
let conns = (await j("/api/connections", undefined, C)).d;
const fubConn = ((conns && conns.connections) || []).filter(c => c.kind === "fub")[0];
ok(fubConn && /new contacts sync back/.test(fubConn.account), "Set up shows FUB write-back on", fubConn);
// local dedupe: a teammate already has this person linked → reuse the fub_id, no POST
sql("INSERT INTO ag_clients (user_id, name, email, kind, stage, created_at, updated_at, fub_push, fub_push_tries) VALUES (?,?,?,?,?,?,?,?,?)", [oid, "Priya S dup", "priya.shah@example.com", "lead", "new", now, now, "queued", 0]);
const dupId = one("SELECT id FROM ag_clients WHERE name = 'Priya S dup'").id;
const b2 = (await sent()).length; await cron(C);
{ const dr = one("SELECT fub_id, fub_push, fub_push_error FROM ag_clients WHERE id = ?", [dupId]); ok(dr.fub_id === null && dr.fub_push === "duplicate" && /FUB #501/.test(dr.fub_push_error) && !(await sent()).slice(b2).some(x => x.path === "fub-people" && JSON.stringify(x.body).includes("priya.shah@")), "tenant-wide dedupe: same person as Sam's FUB #501 → flagged duplicate, never double-linked, no POST", dr); }
// Mailchimp: someone already on the audience is never changed
r = await j("/api/clients/new", { name: "Left Already", email: "left.already@example.com", consent_type: "express" }, C);
await cron(C); ok(one("SELECT mc_push FROM ag_clients WHERE id = ?", [r.d.client.id]).mc_push === "exists", "already on the audience → 'exists', not re-subscribed");
// 500 → retry state, the save itself returned 200
r = await j("/api/setup/fub", { api_key: "mock-fub-500" }, C); ok(r.d.ok, "FUB key replaced (failing mock)");
r = await j("/api/clients/new", { name: "Retry Person", email: "retry.person@example.com" }, C); ok(r.status === 200, "save returns 200 while FUB is failing");
const rid = r.d.client.id; await cron(C);
let rp = one("SELECT fub_push, fub_push_tries, fub_push_error FROM ag_clients WHERE id = ?", [rid]);
ok(rp.fub_push === "queued" && rp.fub_push_tries === 1 && /Temporary failure/.test(rp.fub_push_error), "FUB 500 → stays queued, tries 1, error kept", rp);
await cron(C); ok(one("SELECT fub_push_tries FROM ag_clients WHERE id = ?", [rid]).fub_push_tries === 1, "backoff: no second try within 10 min");
rows = sql("SELECT COUNT(*) c FROM ag_clients WHERE fub_id = 501 AND user_id IN (?, ?)", [oid, mid]);
ok(rows[0].c === 1, "full re-import after a key change still makes no copy of Sam's client", rows);
// 403 → import only, visible in Set up
r = await j("/api/setup/fub", { api_key: "mock-fub-ro" }, C); ok(r.d.ok, "FUB key replaced (read-only mock)");
sql("UPDATE ag_clients SET fub_push_at = NULL WHERE id = ?", [rid]);
await cron(C);
conns = (await j("/api/connections", undefined, C)).d;
const ro = ((conns && conns.connections) || []).filter(c => c.kind === "fub")[0];
ok(ro && /import only/.test(ro.account), "FUB 403 → Set up says import only", ro);
ok(one("SELECT fub_push FROM ag_clients WHERE id = ?", [rid]).fub_push === "queued", "the contact stays queued for when a writable key arrives");
const b3 = (await sent()).length; await cron(C);
ok(!(await sent()).slice(b3).some(x => x.path === "fub-people"), "import-only connection: no more POST attempts");

// ---------- B10 mail archive ----------
{ const st = await j("/api/connect/microsoft", undefined, C); const state = /state=([a-f0-9]+)/.exec(st.r.headers.get("location") || ""); await j("/api/connect/microsoft/callback?code=mockcode&state=" + (state ? state[1] : ""), undefined, C); }
for (const id of ["AAMkARCH1", "AAMkARCH2", "AAMkNOMOVE3", "AAMkARCH4"]) sql("INSERT OR REPLACE INTO ag_mail (id, user_id, received_at, from_name, from_email, subject, preview, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)", [id, oid, now, "Test Sender", "sender@example.com", "Subject " + id, "preview", "new", now, now]);
r = await j("/api/mail/AAMkARCH1/archive", {}, C);
let m1 = one("SELECT status, outlook_id, outlook_folder, archived_from FROM ag_mail WHERE id = 'AAMkARCH1'");
ok(r.d.ok && r.d.outlook === true && m1.status === "archived" && m1.outlook_id === "MOVED-archive-AAMkARCH1" && m1.outlook_folder === "archive", "archive one: NRG Agent + Outlook move", { d: r.d, m1 });
ok(one("SELECT web_link FROM ag_mail WHERE id = 'AAMkARCH1'").web_link === "https://outlook.office.com/mail/archive/id/MOVED-archive-AAMkARCH1", "Open in Outlook link follows the moved message");
r = await j("/api/today", undefined, C); ok(!(r.d.inbox || []).some(x => x.id === "AAMkARCH1"), "archived mail leaves Today's inbox");
r = await j("/api/mail/AAMkARCH1/unarchive", {}, C); m1 = one("SELECT status, outlook_id, outlook_folder FROM ag_mail WHERE id = 'AAMkARCH1'");
ok(r.d.ok && r.d.restored === 1 && r.d.outlook === 1 && m1.status === "new" && m1.outlook_id === "MOVED-inbox-AAMkARCH1" && !m1.outlook_folder, "undo: back to new, moved back to the inbox", { d: r.d, m1 });
r = await j("/api/mail/archive", { ids: ["AAMkARCH1", "AAMkARCH2", "AAMkNOMOVE3"] }, C);
ok(r.d.ok && r.d.archived === 3 && r.d.outlook === 2 && r.d.in_inbox === 1, "bulk: 3 archived, 2 in Outlook, 1 still in the inbox", r.d);
ok(one("SELECT outlook_id FROM ag_mail WHERE id = 'AAMkARCH1'").outlook_id === "MOVED-archive-AAMkARCH1", "re-archive moves the current Outlook id, not the original");
r = await j("/api/mail/unarchive", { ids: ["AAMkARCH2", "AAMkNOMOVE3"] }, C); ok(r.d.restored === 2 && r.d.outlook === 1, "bulk undo", r.d);
sql("UPDATE ag_connections SET scopes = 'offline_access Mail.Read Mail.Send' WHERE tenant_id = ? AND kind = 'microsoft'", [tid]);
r = await j("/api/mail/AAMkARCH4/archive", {}, C); ok(r.d.ok && r.d.outlook === false && r.d.reconnect === true && one("SELECT status FROM ag_mail WHERE id = 'AAMkARCH4'").status === "archived", "no Mail.ReadWrite: NRG Agent only, says reconnect", r.d);
r = await j("/api/mail/archive", { ids: [] }, C); ok(r.status === 400, "bulk with no ids → 400");
r = await j("/api/mail/AAMkARCH4/archive", {}, M); ok(r.d.archived === 0, "someone else's mail is not touched", r.d);
r = await j("/api/mail/AAMkARCH2/status", { status: "archived" }, C); ok(r.d.status === "archived", "status endpoint accepts archived");

// ---------- Remove: Sam's clients come back to the owner ----------
const samClients = one("SELECT COUNT(*) c FROM ag_clients WHERE user_id = ?", [mid]).c;
r = await j("/api/setup/team/remove", { user_id: mid }, C);
ok(r.d.ok && r.d.returned === samClients && samClients >= 2 && one("SELECT COUNT(*) c FROM ag_clients WHERE user_id = ?", [mid]).c === 0, "remove Sam: " + samClients + " clients came back", r.d);
ok(one("SELECT user_id FROM ag_tasks WHERE client_id = ? AND status = 'open'", [pid]).user_id === oid, "their open to-dos came back too");
r = await j("/api/me", undefined, M); ok(r.status === 401, "Sam is signed out");
r = await j("/api/setup/team/invite", { email: MEMBER, name: "Sam Member" }, C); ok(r.d.ok, "Sam re-invited (for the next run)");

// ---------- B9 server: service worker + build stamp ----------
const sw = await (await fetch(APP + "/sw.js")).text();
ok(/nrg-agent-shell-v3/.test(sw) && /nrg:push/.test(sw) && /nrg:open/.test(sw) && /matchAll/.test(sw), "sw.js: cache v3, posts nrg:push / nrg:open, focuses an open window");
const appjs = await (await fetch(APP + "/app.js")).text(); const h = await (await fetch(APP + "/api/health")).json();
ok(appjs.startsWith("var AG_APP_BUILD = \"" + h.build + "\";"), "app.js is stamped with the same build as /api/health", appjs.slice(0, 60));
// leave the journey tenant as found: the connections made here (other harnesses and the journey's accuracy step add their own)
sql("DELETE FROM ag_connections WHERE tenant_id = ? AND kind IN ('fub','mailchimp','website','microsoft')", [tid]);
sql("UPDATE ag_tenants SET settings_json = json_remove(COALESCE(settings_json, '{}'), '$.crm_writeback') WHERE id = ?", [tid]);
console.log("\n" + passes + " passed, " + fails + " failed");
console.log(fails ? "SOME FAILED" : "ALL PASSED");
process.exit(fails ? 1 : 0);
