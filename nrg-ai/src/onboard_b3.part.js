/* ---------- B3 Calendly bookings (ONBOARD-B3, 2026-12-17; Andrade Phase 1 plan; generic) ----------
   Staff connect a team's Calendly in Admin → Customers → "Calendly bookings" with a personal access token the team creates (Calendly →
   Integrations → API & Webhooks; given to Roozbeh by phone or a password manager, pasted here, kept sealed like every connection). NRG Agent
   checks the token, then creates a webhook subscription (invitee.created + invitee.canceled) to https://app.nrgtech.ca/api/calendly/<tenant id>
   with its own signing key: organization scope when the token's user is a Calendly admin/owner, else that user's events only. Calendly
   webhooks need the Standard plan or higher; on a free plan Calendly refuses and the card says so. Ships OFF: events that arrive while off
   are counted and dropped; staff switch it on.
   A booking (signed, checked within 5 minutes) becomes a lead through agLeadProcess, like a website inquiry: the client (matched by email
   or phone across the team), team routing, a drafted first reply on Today (never sent by itself unless after-hours autopilot is on), the
   copy to the team's CRM (B2), the chat card and the push. Differences: the host of the event gets it when the host is a team member;
   no follow-up run (a booking stops any active run, like a reply); the lead's to-do becomes "<event> with <name>" at the booking time, so it sits in Today's
   schedule (Calendly itself already puts it in the host's calendar). A reschedule moves that to-do; a cancellation turns it into "Follow
   up: <name> cancelled ..." due today, withdraws the booking's still-waiting reply draft, and adds a note and a push. Each invitee is handled once (Calendly retries are ignored).
   Connection: ag_connections kind 'calendly', tenant scope; credentials { token, signing_key }; meta { name, scheduling_url, scope,
   user_uri, org_uri, webhook_uri, on, connected_at, by, events, ignored, last_event_at, last_error }. Bookings: ag_bookings.
   Routes: POST /api/calendly/<tenant id> (Calendly), POST /api/admin/agent/tenants/<id>/calendly action = connect | on | off | check | remove (staff). */
const AG_CLY_API = "https://api.calendly.com", AG_CLY_MAX_BODY = 65536, AG_CLY_SKEW_S = 300;
let agClyReady = false;
async function agClyEnsure(env) {
  if (agClyReady) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS ag_bookings (id INTEGER PRIMARY KEY AUTOINCREMENT, tenant_id INTEGER NOT NULL, user_id INTEGER, client_id INTEGER, task_id INTEGER, invitee_uri TEXT NOT NULL UNIQUE, event_uri TEXT, event_name TEXT, start_at TEXT, end_at TEXT, status TEXT NOT NULL DEFAULT 'booked', created_at TEXT, updated_at TEXT, canceled_at TEXT)").run();
  agClyReady = true;
}
async function agClyConn(env, tenant) { return await agConnectionGet(env, tenant, { id: null }, "calendly"); }
function agClyHookUrl(tenantId) { return "https://" + AG_HOST + "/api/calendly/" + tenantId; }
async function agClyCall(token, method, path, body) {
  const url = /^https:\/\/api\.calendly\.com\//.test(path) ? path : AG_CLY_API + path;
  try {
    const r = await fetch(url, { method: method, headers: { "Authorization": "Bearer " + token, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    let d = {}; try { d = await r.json(); } catch (e) { d = {}; }
    return { ok: r.ok, status: r.status, d: d || {} };
  } catch (e) { return { ok: false, status: 0, d: { message: String(e && e.message || e) } }; }
}
function agClyErr(res) { const d = res.d || {}; return agClip(d.message || d.title || ("Calendly HTTP " + res.status), 200) + (Array.isArray(d.details) && d.details[0] && d.details[0].message ? " (" + agClip(d.details[0].message, 120) + ")" : ""); }
async function agClySave(env, tenant, conn, meta) {
  await agConnectionSave(env, tenant, { id: null }, "calendly", { credentials: conn.credentials, account: conn.account, scopes: "webhooks", meta: meta });
}
/* Calendly-Webhook-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<raw body>" with the signing key> */
async function agClySignatureOk(key, header, raw) {
  const parts = {}; String(header || "").split(",").forEach(function(p) { const i = p.indexOf("="); if (i > 0) parts[p.slice(0, i).trim()] = p.slice(i + 1).trim(); });
  if (!key || !parts.t || !/^[0-9a-f]{64}$/i.test(parts.v1 || "")) return false;
  const t = parseInt(parts.t, 10); if (!isFinite(t) || Math.abs(Date.now() / 1000 - t) > AG_CLY_SKEW_S) return false;
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(parts.t + "." + raw)));
  const hex = Array.from(sig).map(function(b) { return b.toString(16).padStart(2, "0"); }).join(""), want = parts.v1.toLowerCase();
  let diff = 0; for (let i = 0; i < 64; i++) diff |= hex.charCodeAt(i) ^ want.charCodeAt(i);
  return diff === 0;
}
function agClyWhen(iso) { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleString("en-CA", { timeZone: AG_TZ, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); }
function agClyLocal(iso) { const d = new Date(iso); if (isNaN(d)) return { date: null, time: null }; return { date: d.toLocaleDateString("en-CA", { timeZone: AG_TZ }), time: d.toLocaleTimeString("en-GB", { timeZone: AG_TZ, hour: "2-digit", minute: "2-digit", hour12: false }) }; }
function agClyPhone(p) {
  if (p.text_reminder_number) return agE164(p.text_reminder_number) || agClip(p.text_reminder_number, 40);
  const qa = (Array.isArray(p.questions_and_answers) ? p.questions_and_answers : []).find(function(x) { return x && /phone|mobile|cell|t[eé]l[eé]phone/i.test(x.question || "") && x.answer; });
  return qa ? agE164(qa.answer) || agClip(qa.answer, 40) : null;
}
function agClyWhere(ev) { const l = ev && ev.location ? ev.location : {}; return l.join_url ? agClip(l.join_url, 300) : l.location ? agClip(String(l.location), 200) : l.type ? String(l.type).replace(/_/g, " ") : ""; }
/* ---------- the webhook: POST /api/calendly/<tenant id> ---------- */
async function agCalendlyInbound(request, env, tenantId) {
  await agEnsureTables(env); await agClyEnsure(env);
  const tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(tenantId).first();
  const conn = tenant ? await agClyConn(env, tenant) : null;
  if (!conn) return agJson({ ok: false, error: "Calendly isn't connected for this team." }, 404);
  const raw = await request.text();
  if (raw.length > AG_CLY_MAX_BODY) return agJson({ ok: false, error: "Too large." }, 413);
  if (!(await agClySignatureOk(conn.credentials && conn.credentials.signing_key, request.headers.get("calendly-webhook-signature"), raw))) {
    await agLog(env, tenant.owner_user_id, "calendly_refused", "bad or stale signature · tenant " + tenant.id);
    return agJson({ ok: false, error: "Calendly signature didn't check out." }, 401);
  }
  let b = {}; try { b = JSON.parse(raw); } catch (e) { return agJson({ ok: false, error: "Send JSON." }, 400); }
  const meta = Object.assign({}, conn.meta || {}), ev = String(b.event || ""), p = b.payload && typeof b.payload === "object" ? b.payload : {};
  if (ev !== "invitee.created" && ev !== "invitee.canceled") return agJson({ ok: true, ignored: "event" });
  meta.last_event_at = agNow();
  if (!meta.on) { meta.ignored = (meta.ignored || 0) + 1; await agClySave(env, tenant, conn, meta); return agJson({ ok: true, ignored: "off" }); }
  meta.events = (meta.events || 0) + 1;
  let out = {};
  try { out = ev === "invitee.created" ? await agClyBooked(env, tenant, p) : await agClyCanceled(env, tenant, p); meta.last_error = null; }
  catch (e) { meta.last_error = agClip(String(e && e.message || e), 200); await agLog(env, tenant.owner_user_id, "calendly_error", meta.last_error); out = { error: meta.last_error }; }
  await agClySave(env, tenant, conn, meta);
  return agJson(Object.assign({ ok: !out.error }, out), out.error ? 500 : 200);
}
async function agClyHost(env, tenant, ev) {
  const emails = (Array.isArray(ev.event_memberships) ? ev.event_memberships : []).map(function(m) { return String(m && m.user_email || "").toLowerCase(); }).filter(Boolean);
  for (let i = 0; i < emails.length; i++) { const u = await env.DB.prepare("SELECT * FROM ag_users WHERE tenant_id = ? AND lower(email) = ?").bind(tenant.id, emails[i]).first(); if (u) return u; }
  return null;
}
async function agClyBooked(env, tenant, p) {
  const inv = agClip(p.uri, 300); if (!inv) return { error: "No invitee in the payload." };
  if (await env.DB.prepare("SELECT id FROM ag_bookings WHERE invitee_uri = ?").bind(inv).first()) return { duplicate: true };
  const ev = p.scheduled_event && typeof p.scheduled_event === "object" ? p.scheduled_event : {}, now = agNow();
  const evName = agClip(ev.name, 120) || "Meeting", when = agClyWhen(ev.start_time), at = agClyLocal(ev.start_time), where = agClyWhere(ev);
  const name = agClip(p.name || [p.first_name, p.last_name].filter(Boolean).join(" "), 120);
  const answers = (Array.isArray(p.questions_and_answers) ? p.questions_and_answers : []).filter(function(x) { return x && x.answer; }).slice(0, 10).map(function(x) { return agClip(x.question, 120) + ": " + agClip(x.answer, 400); });
  const old = p.old_invitee ? await env.DB.prepare("SELECT * FROM ag_bookings WHERE invitee_uri = ? AND tenant_id = ?").bind(agClip(p.old_invitee, 300), tenant.id).first() : null;
  if (old) { /* a reschedule: move the same to-do, no new lead */
    const title = evName + " with " + (name || "your client");
    if (old.task_id) await env.DB.prepare("UPDATE ag_tasks SET title = ?, due_date = ?, due_time = ?, status = 'open', notes = ? WHERE id = ?").bind(agClip(title, 200), at.date, at.time, agClip("Calendly · " + when + (where ? " · " + where : "") + (answers.length ? "\n" + answers.join("\n") : "") + (p.reschedule_url ? "\nReschedule: " + p.reschedule_url : ""), 1000), old.task_id).run();
    await env.DB.prepare("UPDATE ag_bookings SET status = 'rescheduled', updated_at = ? WHERE id = ?").bind(now, old.id).run();
    await env.DB.prepare("INSERT INTO ag_bookings (tenant_id, user_id, client_id, task_id, invitee_uri, event_uri, event_name, start_at, end_at, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?, 'booked', ?, ?)").bind(tenant.id, old.user_id, old.client_id, old.task_id, inv, agClip(ev.uri, 300), evName, ev.start_time || null, ev.end_time || null, now, now).run();
    if (old.client_id) { try { await env.DB.prepare("INSERT INTO ag_notes (user_id, client_id, text, created_at) VALUES (?,?,?,?)").bind(old.user_id, old.client_id, agClip("Calendly: moved " + evName + " to " + when + ".", 1000), now).run(); } catch (e) { /* the note is a convenience */ } }
    if (old.user_id) await agPushUser(env, old.user_id, { title: (name || "A client") + " moved their booking", body: evName + " is now " + when + ".", url: "/?tab=today", tag: "booking-" + old.id, ttl: 12 * 3600 });
    await agLog(env, old.user_id, "calendly_rescheduled", "booking " + old.id + " → " + (ev.start_time || ""));
    return { rescheduled: true, client_id: old.client_id };
  }
  const owner = await env.DB.prepare("SELECT * FROM ag_users WHERE id = ?").bind(tenant.owner_user_id).first();
  if (!owner) return { error: "Team has no owner." };
  const host = await agClyHost(env, tenant, ev);
  const message = "Booked through Calendly: " + evName + " on " + when + " (Toronto time)" + (where ? " · " + where : "") + "." + (answers.length ? "\n" + answers.join("\n") : "");
  const lead = { category: "booking", source: "Calendly", message: agClip(message, 2000), details: agClip(JSON.stringify({ event: evName, start: ev.start_time || null, where: where || null }), 1500), details_obj: { requestType: evName }, url: "", consent: false, external_id: null, origin: "calendly", host_user: host, booking_line: evName + " for " + when };
  const out = await agLeadProcess(env, tenant, owner, lead, { name: name, email: agClip(p.email, 160).toLowerCase() || null, phone: agClyPhone(p) });
  if (out.error) return { error: out.error };
  const c = await env.DB.prepare("SELECT id, user_id, name FROM ag_clients WHERE id = ?").bind(out.client_id).first();
  try { await env.DB.prepare("UPDATE ag_cadence_runs SET status = 'stopped', stop_reason = 'booked a meeting (Calendly)', updated_at = ? WHERE client_id = ? AND status = 'active'").bind(now, c.id).run(); } catch (e) { /* no follow-up table yet */ } /* they booked: no follow-up run (B4) */
  if (out.task_id) await env.DB.prepare("UPDATE ag_tasks SET title = ?, due_date = ?, due_time = ?, notes = ?, source = 'calendly' WHERE id = ?").bind(agClip(evName + " with " + c.name, 200), at.date, at.time, agClip("Calendly · " + when + (where ? " · " + where : "") + (answers.length ? "\n" + answers.join("\n") : "") + (p.reschedule_url ? "\nReschedule: " + p.reschedule_url : "") + (p.cancel_url ? "\nCancel: " + p.cancel_url : ""), 1000), out.task_id).run();
  await env.DB.prepare("INSERT INTO ag_bookings (tenant_id, user_id, client_id, task_id, invitee_uri, event_uri, event_name, start_at, end_at, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?, 'booked', ?, ?)").bind(tenant.id, c.user_id, c.id, out.task_id || null, inv, agClip(ev.uri, 300), evName, ev.start_time || null, ev.end_time || null, now, now).run();
  await agLog(env, c.user_id, "calendly_booked", evName + " · client " + c.id + (host ? " · host " + host.id : ""));
  return { client_id: c.id, task_id: out.task_id || null, approval_id: out.approval_id || null, host: host ? host.id : null };
}
async function agClyCanceled(env, tenant, p) {
  const bk = await env.DB.prepare("SELECT * FROM ag_bookings WHERE invitee_uri = ? AND tenant_id = ?").bind(agClip(p.uri, 300), tenant.id).first();
  if (!bk) return { unknown: true };
  const now = agNow();
  if (p.rescheduled) { if (bk.status === "booked") await env.DB.prepare("UPDATE ag_bookings SET status = 'rescheduled', updated_at = ? WHERE id = ?").bind(now, bk.id).run(); return { rescheduled: true }; }
  if (bk.status === "canceled") return { duplicate: true };
  const c = bk.client_id ? await env.DB.prepare("SELECT name FROM ag_clients WHERE id = ?").bind(bk.client_id).first() : null, name = c ? c.name : "A client";
  const cn = p.cancellation && typeof p.cancellation === "object" ? p.cancellation : {}, why = agClip(cn.reason, 300), by = agClip(cn.canceled_by, 120);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: AG_TZ });
  await env.DB.prepare("UPDATE ag_bookings SET status = 'canceled', canceled_at = ?, updated_at = ? WHERE id = ?").bind(now, now, bk.id).run();
  let withdrawn = 0; /* the first reply drafted for the booking would now be wrong: it leaves Today */
  if (bk.client_id) { const w = await env.DB.prepare("UPDATE ag_approvals SET status = 'dismissed', updated_at = ? WHERE client_id = ? AND status = 'waiting' AND lead_source = 'Calendly'").bind(now, bk.client_id).run(); withdrawn = (w.meta && w.meta.changes) || 0; }
  if (bk.task_id) await env.DB.prepare("UPDATE ag_tasks SET title = ?, due_date = ?, due_time = NULL, status = 'open', notes = ? WHERE id = ?").bind(agClip("Follow up: " + name + " cancelled " + (bk.event_name || "the meeting"), 200), today, agClip("Calendly: " + (bk.event_name || "meeting") + " on " + agClyWhen(bk.start_at) + " was cancelled" + (by ? " by " + by : "") + "." + (why ? "\nReason: " + why : ""), 1000), bk.task_id).run();
  if (bk.client_id) { try { await env.DB.prepare("INSERT INTO ag_notes (user_id, client_id, text, created_at) VALUES (?,?,?,?)").bind(bk.user_id, bk.client_id, agClip("Calendly: cancelled " + (bk.event_name || "meeting") + " (" + agClyWhen(bk.start_at) + ")" + (why ? ". Reason: " + why : "."), 1000), now).run(); } catch (e) { /* the note is a convenience */ } }
  if (bk.user_id) await agPushUser(env, bk.user_id, { title: name + " cancelled", body: (bk.event_name || "Meeting") + " on " + agClyWhen(bk.start_at) + (why ? ": " + why : "") + ". The to-do is now a follow-up" + (withdrawn ? " and the drafted reply was withdrawn" : "") + ".", url: "/?tab=today", tag: "booking-" + bk.id, ttl: 12 * 3600 });
  await agLog(env, bk.user_id, "calendly_canceled", "booking " + bk.id);
  return { canceled: true, client_id: bk.client_id, drafts_withdrawn: withdrawn };
}
/* ---------- Admin → Customers → "Calendly bookings" (staff) ---------- */
function agClyBack(ok, text) { return new Response(null, { status: 303, headers: { "Location": "/admin/customers?cal=" + (ok ? "ok" : "error") + "&msg=" + encodeURIComponent(text) + "#calendly" } }); }
async function agAdminCalendly(request, env, tenantId, session) {
  await agEnsureTables(env); await agClyEnsure(env);
  const tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(tenantId).first();
  if (!tenant) return agClyBack(false, "No such tenant.");
  let form; try { form = await request.formData(); } catch (e) { return agClyBack(false, "Bad form."); }
  const action = String(form.get("action") || ""), by = agOnboardBy(session), name = tenant.name, conn = await agClyConn(env, tenant);
  const log = async function(what, extra) { await agLog(env, tenant.owner_user_id, "calendly_admin", JSON.stringify(Object.assign({ tenant_id: tenant.id, action: what, by: by }, extra || {}))); };
  if (action === "connect") {
    if (conn) return agClyBack(false, name + " already has Calendly connected. Remove it first to use another token.");
    const token = String(form.get("token") || "").trim();
    if (!/^[A-Za-z0-9._-]{20,4000}$/.test(token)) return agClyBack(false, "Paste the personal access token from Calendly → Integrations → API & Webhooks.");
    const me = await agClyCall(token, "GET", "/users/me");
    if (!me.ok || !me.d.resource || !me.d.resource.uri) return agClyBack(false, "Calendly didn't accept that token: " + agClyErr(me));
    const u = me.d.resource, org = u.current_organization;
    let scope = "user";
    const mem = await agClyCall(token, "GET", "/organization_memberships?user=" + encodeURIComponent(u.uri) + "&organization=" + encodeURIComponent(org));
    const role = mem.ok && Array.isArray(mem.d.collection) && mem.d.collection[0] ? String(mem.d.collection[0].role || "") : "";
    if (role === "owner" || role === "admin") scope = "organization";
    const key = agRandomHex(24), body = { url: agClyHookUrl(tenant.id), events: ["invitee.created", "invitee.canceled"], organization: org, scope: scope, signing_key: key };
    if (scope === "user") body.user = u.uri;
    let hook = await agClyCall(token, "POST", "/webhook_subscriptions", body);
    if (hook.status === 409) { /* our URL is already subscribed (an earlier connect): replace it so the signing key is ours */
      const list = await agClyCall(token, "GET", "/webhook_subscriptions?organization=" + encodeURIComponent(org) + "&scope=" + scope + (scope === "user" ? "&user=" + encodeURIComponent(u.uri) : ""));
      const same = (list.ok && Array.isArray(list.d.collection) ? list.d.collection : []).filter(function(w) { return w && w.callback_url === body.url; });
      for (let i = 0; i < same.length; i++) await agClyCall(token, "DELETE", same[i].uri);
      hook = await agClyCall(token, "POST", "/webhook_subscriptions", body);
    }
    if (hook.status === 403 || hook.status === 402) return agClyBack(false, name + ": Calendly refused the webhook (" + agClyErr(hook) + "). Webhooks need Calendly Standard or higher; nothing was saved.");
    if (!hook.ok || !hook.d.resource || !hook.d.resource.uri) return agClyBack(false, name + ": Calendly didn't create the webhook: " + agClyErr(hook) + ". Nothing was saved.");
    try {
      await agConnectionSave(env, tenant, { id: null }, "calendly", { credentials: { token: token, signing_key: key }, account: agClip(String(u.scheduling_url || u.name || "Calendly").replace(/^https:\/\//, ""), 300), scopes: "webhooks",
        meta: { name: agClip(u.name, 120), scheduling_url: agClip(u.scheduling_url, 300), scope: scope, user_uri: agClip(u.uri, 300), org_uri: agClip(org, 300), webhook_uri: agClip(hook.d.resource.uri, 300), on: false, connected_at: agNow(), by: by, events: 0, ignored: 0, last_event_at: null, last_error: null } });
    } catch (e) { /* nothing half-made: take the webhook back off Calendly */
      await agClyCall(token, "DELETE", hook.d.resource.uri); await log("connect_error", { error: agClip(String(e && e.message || e), 200) });
      return agClyBack(false, name + ": Calendly couldn't be saved here (" + agClip(String(e && e.message || e), 160) + "). The webhook was taken back off; nothing was saved.");
    }
    await log("connect", { scope: scope });
    return agClyBack(true, name + ": Calendly connected (" + (scope === "organization" ? "every member's bookings" : "bookings of " + (u.name || "this user")) + "). It is OFF: switch it on, then make a test booking.");
  }
  if (!conn) return agClyBack(false, name + ": connect Calendly first.");
  const meta = Object.assign({}, conn.meta || {}), token = conn.credentials && conn.credentials.token;
  if (action === "on" || action === "off") { meta.on = action === "on"; await agClySave(env, tenant, conn, meta); await log(action); return agClyBack(true, name + ": Calendly bookings are " + (meta.on ? "ON. New bookings become leads with a to-do at the booking time." : "OFF. Bookings are counted but not added.")); }
  if (action === "check") {
    const w = meta.webhook_uri ? await agClyCall(token, "GET", meta.webhook_uri) : { ok: false, status: 0, d: { message: "no webhook" } };
    const state = w.ok && w.d.resource ? String(w.d.resource.state || "") : "";
    meta.checked_at = agNow(); meta.hook_state = state || ("error: " + agClyErr(w)); await agClySave(env, tenant, conn, meta); await log("check", { state: meta.hook_state });
    return agClyBack(state === "active", name + ": the Calendly webhook is " + (state || "not reachable (" + agClyErr(w) + ")") + ".");
  }
  if (action === "remove") {
    let note = "";
    if (meta.webhook_uri && token) { const d = await agClyCall(token, "DELETE", meta.webhook_uri); if (!d.ok && d.status !== 404) note = " (Calendly said " + agClyErr(d) + "; delete the webhook there if it is still listed)"; }
    await env.DB.prepare("DELETE FROM ag_connections WHERE tenant_id = ? AND user_id IS NULL AND kind = 'calendly'").bind(tenant.id).run();
    await log("remove");
    return agClyBack(true, name + ": Calendly removed" + note + ". Bookings already added stay.");
  }
  return agClyBack(false, "Unknown action.");
}
async function agCalendlyCardHtml(env, url) {
  await agEnsureTables(env); await agClyEnsure(env);
  const esc = agEsc, inp = "background:#111;color:#f5f5f7;border:1px solid #333;border-radius:8px;padding:6px 8px;";
  const tenants = ((await env.DB.prepare("SELECT * FROM ag_tenants ORDER BY id").all()).results) || [];
  const act = function(tid, action, label, primary, confirmText) { return "<form method=\"POST\" action=\"/api/admin/agent/tenants/" + tid + "/calendly\" style=\"display:inline;\"><input type=\"hidden\" name=\"action\" value=\"" + action + "\"><button class=\"admin-btn" + (primary ? " primary" : "") + "\" type=\"submit\"" + (confirmText ? " onclick=\"return confirm('" + esc(confirmText).replace(/'/g, "") + "')\"" : "") + ">" + label + "</button></form>"; };
  const rows = [];
  for (let i = 0; i < tenants.length; i++) {
    const t = tenants[i], c = await agClyConn(env, t), m = (c && c.meta) || {};
    const head = "<td><b>" + esc(t.name) + "</b><div style=\"font-size:12px;color:#a1a1a6;\">#" + t.id + " · " + esc(t.segment) + "</div></td>";
    if (!c) { rows.push("<tr data-calendly-tenant=\"" + t.id + "\">" + head + "<td><span class=\"admin-badge\">not connected</span></td><td><form method=\"POST\" action=\"/api/admin/agent/tenants/" + t.id + "/calendly\" style=\"display:flex;gap:6px;flex-wrap:wrap;\"><input type=\"hidden\" name=\"action\" value=\"connect\"><input name=\"token\" type=\"password\" autocomplete=\"off\" placeholder=\"Calendly personal access token\" style=\"" + inp + "min-width:240px;\"><button class=\"admin-btn primary\" type=\"submit\">Connect</button></form></td></tr>"); continue; }
    const n = await env.DB.prepare("SELECT COUNT(*) AS c, SUM(CASE WHEN status = 'canceled' THEN 1 ELSE 0 END) AS x FROM ag_bookings WHERE tenant_id = ?").bind(t.id).first();
    rows.push("<tr data-calendly-tenant=\"" + t.id + "\">" + head + "<td style=\"min-width:180px;\">" + (m.on ? "<span class=\"admin-badge won\">ON</span>" : "<span class=\"admin-badge\">connected · OFF</span>") +
      "<div style=\"font-size:12px;color:#a1a1a6;margin-top:4px;text-transform:none;word-break:break-all;\">" + esc(m.name || "") + (m.scheduling_url ? "<br>" + esc(m.scheduling_url) : "") + "<br>" + (m.scope === "organization" ? "all members' events" : "this user's events") +
      "<br>" + ((n && n.c) || 0) + " bookings, " + ((n && n.x) || 0) + " cancelled · " + (m.ignored || 0) + " ignored while off" + (m.last_event_at ? "<br>last event " + esc(String(m.last_event_at).slice(0, 16).replace("T", " ")) + " UTC" : "") + (m.hook_state ? "<br>webhook " + esc(m.hook_state) : "") + (m.last_error ? "<br><span style=\"color:#ffd60a;\">" + esc(m.last_error) + "</span>" : "") + "</div></td>" +
      "<td><div style=\"display:flex;gap:6px;flex-wrap:wrap;\">" + (m.on ? act(t.id, "off", "Turn off") : act(t.id, "on", "Turn on", true, "Add new Calendly bookings of " + t.name + " as leads with a to-do?")) + act(t.id, "check", "Check webhook") + act(t.id, "remove", "Remove", false, "Remove Calendly for " + t.name + " and delete its webhook?") + "</div></td></tr>");
  }
  const q = url && url.searchParams ? url.searchParams : new URLSearchParams();
  const notice = q.get("cal") ? { ok: q.get("cal") === "ok", text: q.get("msg") || "" } : null;
  return "<div class=\"admin-card\" id=\"calendly\" style=\"margin-top:18px;\"><h2 style=\"margin:0 0 4px;font-size:17px;\">Calendly bookings</h2>" +
    "<p style=\"margin:0 0 12px;color:#a1a1a6;font-size:13px;\">Paste the team's Calendly personal access token (they create it under Integrations → API &amp; Webhooks; needs Calendly Standard or higher). NRG Agent adds a signed webhook; each booking then becomes a lead like a website inquiry, with a drafted reply on Today and a to-do at the booking time; a cancellation turns the to-do into a follow-up. Starts OFF.</p>" +
    (notice ? "<div class=\"admin-badge " + (notice.ok ? "won" : "lost") + "\" data-cal-notice style=\"display:inline-block;margin:0 0 12px;text-transform:none;letter-spacing:0;font-size:13px;font-weight:600;line-height:1.7;white-space:normal;max-width:100%;\">" + agAdminNoticeHtml(notice.text) + "</div>" : "") +
    "<div class=\"admin-table-wrap\"><table class=\"admin-table\"><thead><tr><th>Tenant</th><th>Calendly</th><th>Actions</th></tr></thead><tbody>" + (rows.join("") || "<tr><td colspan=\"3\"><div class=\"admin-empty\">No tenants yet.</div></td></tr>") + "</tbody></table></div></div>";
}
/* Today's schedule (b0_today.js): the user's bookings for that day, so they show even with no calendar connected. When Calendly also
   wrote the meeting into a connected Outlook/Google calendar, the calendar's own event (same start, naming the event or the client) wins. */
async function agClyToday(env, userId, date, schedule, who) {
  try {
    await agClyEnsure(env);
    const d0 = new Date(date + "T00:00:00Z"), lo = new Date(d0.getTime() - 86400000).toISOString(), hi = new Date(d0.getTime() + 2 * 86400000).toISOString();
    const rows = ((await env.DB.prepare("SELECT b.event_name, b.start_at, c.name AS client FROM ag_bookings b LEFT JOIN ag_clients c ON c.id = b.client_id WHERE b.user_id = ? AND b.status = 'booked' AND b.start_at >= ? AND b.start_at < ? ORDER BY b.start_at LIMIT 20").bind(userId, lo, hi).all()).results) || [];
    rows.forEach(function(b) {
      const at = agClyLocal(b.start_at); if (at.date !== date) return;
      const ev = String(b.event_name || "Meeting"), cl = String(b.client || "");
      if (schedule.some(function(s) { const t = String(s.title || "").toLowerCase(); return s.start === at.time && (t.indexOf(ev.toLowerCase()) >= 0 || (cl && t.indexOf(cl.split(" ")[0].toLowerCase()) >= 0)); })) return;
      const row = { start: at.time, all_day: false, title: ev + (cl ? " · " + cl : ""), sub: "Calendly booking", kind: "event", link: null };
      if (who) row.who = who;
      schedule.push(row);
    });
  } catch (e) { /* the schedule never fails for this */ }
}
