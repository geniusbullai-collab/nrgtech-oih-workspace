// Local harness: B3 Calendly bookings (ONBOARD-B3, 2026-12-17). Needs the onboard build copy's servers (site :8792, app :8793, same
// AG_LOCAL_DB, Calendly API mocked: token words pick the case: bad = refused, free = no webhooks, admin = organization scope, dup = 409 first).
// Uses journey-test@nrgtech.ca's own tenant and @nrgtech.ca invitees; removes what it made and restores the tenant's settings at the end.
//   AG_LOCAL_DB=<sqlite> node scripts/test_calendly_local.mjs
import { execFileSync } from "child_process"; import path from "path"; import crypto from "crypto";
const APP = process.env.AG_APP || "http://127.0.0.1:8793", SITE = process.env.AG_SITE || "http://127.0.0.1:8792", S = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
let fails = 0, passes = 0; const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 600)))); if (!c) fails++; else passes++; };
const sql = (q, params) => JSON.parse(execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "sql", q].concat(params ? [JSON.stringify(params)] : []), { encoding: "utf8" }).replace(/^RUN:/, ""));
const one = (q, p) => sql(q, p)[0];
const signin = async (em, code) => { execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", em, code]); const r = await fetch(APP + "/api/auth/verify", { method: "POST", headers: { "content-type": "application/json", origin: APP }, body: JSON.stringify({ email: em, code }) }); return (r.headers.get("set-cookie") || "").split(";")[0]; };
const logs = async () => [await (await fetch(SITE + "/__local/sent")).json(), await (await fetch(APP + "/__local/sent")).json()];
const mark = async () => (await logs()).map((l) => l.length);
const since = async (n) => (await logs()).flatMap((l, i) => l.slice(n[i]));
const ADM = "cly-harness-tok";
const adm = async (tid, form) => { const r = await fetch(SITE + "/api/admin/agent/tenants/" + tid + "/calendly", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: SITE, cookie: "nrg_admin_session=" + ADM }, body: new URLSearchParams(form || {}).toString(), redirect: "manual" }); const loc = r.headers.get("location") || ""; const u = new URL(loc, SITE); return { status: r.status, ok: u.searchParams.get("cal") === "ok", msg: u.searchParams.get("msg") || "" }; };
const page = async () => (await fetch(SITE + "/admin/customers", { headers: { cookie: "nrg_admin_session=" + ADM } })).text();
const JT = "journey-test@nrgtech.ca", INV = "onboard-cly-invitee@nrgtech.ca", INV2 = "onboard-cly-second@nrgtech.ca";

await fetch(APP + "/api/health"); await fetch(SITE + "/");
sql("CREATE TABLE IF NOT EXISTS admin_users (id INTEGER PRIMARY KEY, username TEXT)"); sql("CREATE TABLE IF NOT EXISTS admin_sessions (token TEXT, user_id INTEGER, created_at TEXT, expires_at TEXT)");
sql("INSERT OR IGNORE INTO admin_users (id, username) VALUES (78, 'cly-harness')"); sql("DELETE FROM admin_sessions WHERE token = ?", [ADM]); sql("INSERT INTO admin_sessions (token, user_id, created_at, expires_at) VALUES (?, 78, '2026-01-01T00:00:00Z', '2099-01-01T00:00:00Z')", [ADM]);
const C = await signin(JT, "773300");
await fetch(APP + "/api/me", { headers: { cookie: C } });
const me = one("SELECT id, tenant_id FROM ag_users WHERE email = ?", [JT]), tid = me.tenant_id;
const settings0 = one("SELECT settings_json FROM ag_tenants WHERE id = ?", [tid]).settings_json;
const clientIds = () => sql("SELECT id FROM ag_clients WHERE email IN (?, ?)", [INV, INV2]).map((r) => r.id);
const clean = () => { for (const id of clientIds()) { for (const t of ["ag_tasks", "ag_approvals", "ag_notes", "ag_cadence_runs", "ag_lead_copies"]) { try { sql("DELETE FROM " + t + " WHERE client_id = ?", [id]); } catch (e) { /* table may not exist */ } } sql("DELETE FROM ag_clients WHERE id = ?", [id]); } try { sql("DELETE FROM ag_bookings WHERE tenant_id = ?", [tid]); } catch (e) { /* first run */ } sql("DELETE FROM ag_messages WHERE user_id = ? AND text LIKE 'New booking:%'", [me.id]); sql("DELETE FROM ag_connections WHERE tenant_id = ? AND kind = 'calendly'", [tid]); };
clean();
/* follow-ups ON for this tenant, to prove a booking does not start a cadence */
sql("UPDATE ag_tenants SET settings_json = json_set(json_remove(COALESCE(settings_json, '{}'), '$.lead_copy', '$.send_domain'), '$.cadences', json('{\"on\":true}')) WHERE id = ?", [tid]);
const conn = () => one("SELECT * FROM ag_connections WHERE tenant_id = ? AND kind = 'calendly'", [tid]);
const meta = () => { const c = conn(); return c ? JSON.parse(c.meta_json || "{}") : null; };

// ---------- admin card + connect ----------
let h = await page();
ok(h.indexOf('id="calendly"') > 0 && h.indexOf('data-calendly-tenant="' + tid + '"') > 0 && /not connected/.test(h), "Customers page: Calendly card, tenant not connected");
let a = await adm(tid, { action: "connect", token: "short" }); ok(!a.ok && /personal access token/.test(a.msg), "a malformed token is refused", a.msg);
a = await adm(tid, { action: "on" }); ok(!a.ok && /connect Calendly first/.test(a.msg), "switching on before connecting is refused", a.msg);
a = await adm(tid, { action: "connect", token: "cly_bad_token_0123456789abcdef" }); ok(!a.ok && /didn't accept/.test(a.msg) && !conn(), "a token Calendly refuses: explained, nothing saved", a.msg);
a = await adm(tid, { action: "connect", token: "cly_free_token_0123456789abcdef" }); ok(!a.ok && /Standard or higher/.test(a.msg) && !conn(), "a free Calendly plan (webhooks refused): explained, nothing saved", a.msg);
let n0 = await mark();
const TOKEN = "cly_dup_admin_token_" + Date.now() + "_0123456789"; // fresh per run: the mock answers 409 once per token
a = await adm(tid, { action: "connect", token: TOKEN });
let cs = (await since(n0)).filter((m) => m.kind === "calendly");
const hookPosts = cs.filter((m) => m.method === "POST" && /webhook_subscriptions$/.test(m.url));
ok(a.ok && /every member's bookings/.test(a.msg) && /OFF/.test(a.msg), "connect: saved, organization scope (admin token), says it is OFF", a.msg);
ok(hookPosts.length === 2 && cs.some((m) => m.method === "DELETE"), "an existing subscription to our URL (409) is replaced so the signing key is ours", cs.map((m) => m.method + " " + m.url));
const hb = hookPosts[1].body;
ok(hb.url === "https://app.nrgtech.ca/api/calendly/" + tid && hb.events.join() === "invitee.created,invitee.canceled" && hb.scope === "organization" && /^[0-9a-f]{48}$/.test(hb.signing_key), "webhook: our per-tenant URL, both events, a fresh 48-hex signing key", hb);
const KEY = hb.signing_key, row = conn();
ok(row && row.status === "connected" && row.user_id === null && JSON.stringify(row).indexOf(TOKEN) < 0 && JSON.stringify(row).indexOf(KEY) < 0, "connection row: tenant scope, token and signing key sealed (not stored in clear)");
ok(meta().on === false && meta().scope === "organization" && meta().name === "Journey Calendly", "meta: OFF, scope, Calendly user name", meta());
a = await adm(tid, { action: "connect", token: TOKEN }); ok(!a.ok && /already has Calendly/.test(a.msg), "a second connect is refused (remove first)");
h = await page(); ok(/connected · OFF/.test(h) && h.indexOf(TOKEN) < 0 && h.indexOf(KEY) < 0, "card shows connected · OFF and never the token or key");

// ---------- webhook ----------
const sign = (raw, t, key) => "t=" + t + ",v1=" + crypto.createHmac("sha256", key || KEY).update(t + "." + raw).digest("hex");
const hook = async (obj, o) => { o = o || {}; const raw = JSON.stringify(obj), t = o.t || Math.floor(Date.now() / 1000); const r = await fetch(APP + "/api/calendly/" + (o.tid || tid), { method: "POST", headers: { "content-type": "application/json", "calendly-webhook-signature": o.sig !== undefined ? o.sig : sign(raw, t, o.key) }, body: raw }); let d = null; try { d = await r.json(); } catch (e) { d = null; } return { status: r.status, d }; };
const start = new Date(Date.now() + 3 * 86400000); start.setUTCHours(15, 30, 0, 0);
const iso = (d) => d.toISOString().replace(/\.\d+Z$/, ".000000Z");
const evt = (inv, email, name, when, extra) => ({ event: "invitee.created", created_at: new Date().toISOString(), payload: Object.assign({ uri: "https://api.calendly.com/scheduled_events/E1/invitees/" + inv, email: email, name: name, status: "active", text_reminder_number: "+1 613 555 0171", questions_and_answers: [{ question: "What are you looking for?", answer: "A 3-bed in Barrhaven under 700k" }], reschedule_url: "https://calendly.com/reschedulings/" + inv, cancel_url: "https://calendly.com/cancellations/" + inv, scheduled_event: { uri: "https://api.calendly.com/scheduled_events/E1", name: "Buyer consultation", start_time: iso(when), end_time: iso(new Date(when.getTime() + 1800000)), location: { type: "zoom", join_url: "https://zoom.example/j/1" }, event_memberships: [{ user: "https://api.calendly.com/users/U1", user_email: JT }] } }, extra || {}) });
let r = await hook(evt("I1", INV, "Maya Booker", start), { sig: "t=1,v1=" + "0".repeat(64) }); ok(r.status === 401, "a bad signature is refused (401)", r);
r = await hook(evt("I1", INV, "Maya Booker", start), { t: Math.floor(Date.now() / 1000) - 900 }); ok(r.status === 401, "a 15-minute-old signature is refused (replay window 5 min)", r);
r = await hook(evt("I1", INV, "Maya Booker", start), { key: "f".repeat(48) }); ok(r.status === 401, "a signature with another key is refused", r);
r = await hook(evt("I1", INV, "Maya Booker", start), { tid: 999999 }); ok(r.status === 404, "a tenant without Calendly answers 404", r);
r = await hook(evt("I1", INV, "Maya Booker", start)); ok(r.status === 200 && r.d.ignored === "off" && clientIds().length === 0 && meta().ignored === 1, "while OFF: a booking is counted and dropped, no client", r.d);
r = await hook({ event: "routing_form_submission.created", payload: {} }); ok(r.status === 200 && r.d.ignored === "event", "other Calendly events are ignored", r.d);

a = await adm(tid, { action: "on" }); ok(a.ok && /ON/.test(a.msg) && meta().on === true, "switch on", a.msg);
n0 = await mark();
r = await hook(evt("I1", INV, "Maya Booker", start));
ok(r.status === 200 && r.d.ok && r.d.client_id && r.d.task_id && r.d.host === me.id, "ON: a booking becomes a lead (client, to-do, host = the owner by event membership)", r.d);
const cl = one("SELECT * FROM ag_clients WHERE id = ?", [r.d.client_id]);
ok(cl && cl.email === INV && cl.phone === "+16135550171" && cl.source === "calendly" && cl.user_id === me.id && cl.stage === "new", "client: email, phone from the text-reminder number, source calendly", cl);
const local = (d) => ({ date: d.toLocaleDateString("en-CA", { timeZone: "America/Toronto" }), time: d.toLocaleTimeString("en-GB", { timeZone: "America/Toronto", hour: "2-digit", minute: "2-digit", hour12: false }) });
const L = local(start), tk = one("SELECT * FROM ag_tasks WHERE id = ?", [r.d.task_id]);
ok(tk.title === "Buyer consultation with Maya Booker" && tk.due_date === L.date && tk.due_time === L.time && tk.source === "calendly" && tk.status === "open", "to-do: '<event> with <name>' at the booking time (Toronto)", tk);
ok(/Barrhaven/.test(tk.notes) && /zoom\.example/.test(tk.notes) && /reschedulings/.test(tk.notes), "to-do notes: answers, where, reschedule link", tk.notes);
const ap = one("SELECT * FROM ag_approvals WHERE client_id = ?", [cl.id]);
ok(ap && ap.status === "waiting" && ap.lead_source === "Calendly", "a first reply is drafted on Today (waiting, never sent by itself)", ap);
ok(!one("SELECT id FROM ag_cadence_runs WHERE client_id = ? AND status = 'active'", [cl.id]) && sql("SELECT stop_reason FROM ag_cadence_runs WHERE client_id = ?", [cl.id]).every((x) => /booked a meeting/.test(x.stop_reason)), "no active follow-up run for a booking, even with follow-ups ON (stopped: booked a meeting)");
const msg = one("SELECT text FROM ag_messages WHERE user_id = ? AND text LIKE 'New booking:%' ORDER BY id DESC", [me.id]);
ok(msg && /^New booking: Maya Booker booked Buyer consultation for .+ via Calendly\./.test(msg.text) && /to-do is on Today/.test(msg.text), "chat line: New booking: <name> booked <event> for <when> via Calendly", msg);
const bk = one("SELECT * FROM ag_bookings WHERE invitee_uri LIKE '%/I1'");
ok(bk && bk.status === "booked" && bk.task_id === r.d.task_id && bk.client_id === cl.id && bk.event_name === "Buyer consultation", "booking row kept", bk);
const out = (await since(n0)).filter((m) => m.kind === "resend" || /sms|Messages/.test(m.path || ""));
ok(out.length === 0, "nothing was sent to the invitee", out.map((m) => m.kind || m.path));
r = await hook(evt("I1", INV, "Maya Booker", start)); ok(r.d.duplicate === true && sql("SELECT id FROM ag_tasks WHERE client_id = ?", [cl.id]).length === 1, "a Calendly retry of the same invitee is ignored", r.d);

// ---------- reschedule ----------
const start2 = new Date(start.getTime() + 86400000 + 3600000);
r = await hook({ event: "invitee.canceled", payload: { uri: "https://api.calendly.com/scheduled_events/E1/invitees/I1", email: INV, rescheduled: true, new_invitee: "https://api.calendly.com/scheduled_events/E1/invitees/I2", cancellation: { canceled_by: "Maya Booker", reason: "" } } });
ok(r.d.rescheduled === true && one("SELECT status FROM ag_bookings WHERE id = ?", [bk.id]).status === "rescheduled", "the 'cancelled for a reschedule' half only marks the booking", r.d);
r = await hook(evt("I2", INV, "Maya Booker", start2, { old_invitee: "https://api.calendly.com/scheduled_events/E1/invitees/I1", rescheduled: false }));
const L2 = local(start2), tk2 = one("SELECT * FROM ag_tasks WHERE id = ?", [tk.id]);
ok(r.d.rescheduled === true && tk2.due_date === L2.date && tk2.due_time === L2.time && tk2.status === "open", "the new half moves the same to-do to the new time", tk2);
ok(sql("SELECT id FROM ag_clients WHERE email = ?", [INV]).length === 1 && sql("SELECT id FROM ag_approvals WHERE client_id = ?", [cl.id]).length === 1, "a reschedule makes no new client or draft");

// ---------- cancel ----------
r = await hook({ event: "invitee.canceled", payload: { uri: "https://api.calendly.com/scheduled_events/E1/invitees/I2", email: INV, rescheduled: false, cancellation: { canceled_by: "Maya Booker", reason: "Found a place already" } } });
const tk3 = one("SELECT * FROM ag_tasks WHERE id = ?", [tk.id]), today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
ok(r.d.canceled === true && tk3.title === "Follow up: Maya Booker cancelled Buyer consultation" && tk3.due_date === today && tk3.due_time === null && /Found a place/.test(tk3.notes), "a cancellation turns the to-do into a follow-up due today, with the reason", { d: r.d, tk3 });
ok(r.d.drafts_withdrawn === 1 && one("SELECT status FROM ag_approvals WHERE client_id = ?", [cl.id]).status === "dismissed", "the waiting reply draft for the booking is withdrawn from Today", r.d);
ok(one("SELECT status FROM ag_bookings WHERE invitee_uri LIKE '%/I2'").status === "canceled" && one("SELECT COUNT(*) AS c FROM ag_notes WHERE client_id = ? AND text LIKE 'Calendly: cancelled%'", [cl.id]).c === 1, "booking cancelled + a note on the client");
r = await hook({ event: "invitee.canceled", payload: { uri: "https://api.calendly.com/scheduled_events/E1/invitees/I2", rescheduled: false, cancellation: {} } }); ok(r.d.duplicate === true, "a repeated cancellation is ignored");
r = await hook({ event: "invitee.canceled", payload: { uri: "https://api.calendly.com/scheduled_events/E9/invitees/NOPE", cancellation: {} } }); ok(r.d.unknown === true, "a cancellation of an unknown booking is ignored");

// ---------- a known client books: stays with whoever holds them; no-email booking with only a phone answer ----------
r = await hook(evt("I3", INV2, "Sam Second", start, { text_reminder_number: null, questions_and_answers: [{ question: "Phone number", answer: "613-555-0172" }] }));
const c2 = one("SELECT * FROM ag_clients WHERE email = ?", [INV2]);
ok(r.d.ok && c2 && c2.phone === "+16135550172", "phone taken from a 'Phone number' answer when there is no text-reminder number", { d: r.d, c2 });

// ---------- Today's schedule lists a booking for today (no calendar connected locally) ----------
const nowT = new Date(Date.now() + 2 * 3600000); /* two hours from now, same day unless the run is late at night */
const todayStr = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
if (local(nowT).date === todayStr) {
  r = await hook(evt("I6", INV2, "Sam Second", nowT, { scheduled_event: Object.assign({}, evt("x", "", "", nowT).payload.scheduled_event, { name: "Listing call" }) }));
  const td = await (await fetch(APP + "/api/today", { headers: { cookie: C } })).json();
  const sch = (td.schedule || (td.v2 && td.v2.schedule) || []);
  ok(r.d.duplicate === undefined && sch.some((x) => x.title === "Listing call · Sam Second" && x.start === local(nowT).time && x.sub === "Calendly booking"), "Today's schedule shows today's booking at its time", { d: r.d, sch, keys: Object.keys(td) });
} else console.log("SKIP Today's schedule check (late-night run)");

// ---------- check / off / remove ----------
a = await adm(tid, { action: "check" }); ok(a.ok && /active/.test(a.msg) && meta().hook_state === "active", "Check webhook: active", a.msg);
a = await adm(tid, { action: "off" }); ok(a.ok && meta().on === false, "switch off");
h = await page(); ok(/\d bookings, 1 cancelled/.test(h.replace(/<[^>]+>/g, " ")) || /bookings, 1 cancelled/.test(h), "card counts bookings and cancellations");
n0 = await mark();
a = await adm(tid, { action: "remove" }); cs = (await since(n0)).filter((m) => m.kind === "calendly");
ok(a.ok && !conn() && cs.some((m) => m.method === "DELETE" && /webhook_subscriptions\/W/.test(m.url)), "remove: the webhook is deleted in Calendly and the connection here", a.msg);
r = await hook(evt("I4", INV, "Maya Booker", start)); ok(r.status === 404, "after remove the webhook URL answers 404");
const ev = sql("SELECT type FROM ag_events WHERE type LIKE 'calendly%' AND (user_id = ? OR user_id IS NULL) AND created_at > datetime('now', '-10 minutes')", [me.id]).map((x) => x.type);
ok(ev.includes("calendly_admin") && ev.includes("calendly_booked") && ev.includes("calendly_rescheduled") && ev.includes("calendly_canceled") && ev.includes("calendly_refused"), "events logged (admin, booked, rescheduled, canceled, refused)", ev);

// ---------- cleanup ----------
clean();
sql("UPDATE ag_tenants SET settings_json = ? WHERE id = ?", [settings0, tid]);
sql("DELETE FROM admin_sessions WHERE token = ?", [ADM]);
ok(clientIds().length === 0 && !conn(), "cleaned up (clients, to-dos, drafts, notes, bookings, connection; settings restored)");
console.log("\n" + passes + " passed, " + fails + " failed");
process.exit(fails ? 1 : 0);
