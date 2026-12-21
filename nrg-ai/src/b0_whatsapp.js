/* ---------- WhatsApp through Twilio's WhatsApp sender (part 7, 2026-11-30, Tech; Roozbeh "Turn it on now") ----------
   Per tenant: one ag_connections row, kind 'whatsapp' (tenant scope). account = the sender number in E.164; sealed credentials
   { account_sid: the Twilio (sub)account that owns the sender, auth_token: that account's token, only when it isn't the main account
   (Twilio signs webhooks with the owning account's token) }; meta { status: 'pending' | 'live', waba_id, display_name, sender_sid,
   templates: { <name>: content_sid } }. Never one global sender.
   Rules:
     - every send is a Send tap (draft card, Today reply, or a Today approval of kind 'whatsapp'); same A1 claim / F1 not-sent rules as SMS
       (Twilio errors carry status; 4xx = nothing sent = back to waiting);
     - free-form text only inside the 24-hour window that the client's last inbound WhatsApp message opened;
     - outside it, only an approved template (Content API: ContentSid + ContentVariables). No ContentSid yet = "templates pending";
     - every template needs the client's recorded WhatsApp consent (ag_clients.wa_consent = 'express'); Marketing templates are also
       blocked when the client's general consent is 'none'. An inbound message is consent to reply inside its window only;
     - STOP-type replies are handled here (Twilio's automatic STOP handling is documented for SMS only: treated as not covering WhatsApp);
     - an inbound message is filed by phone only when that number is on exactly one client in the tenant (shared office lines are never
       attached); otherwise it waits on Today unlinked. D1 only. */
const AG_WA_WINDOW_MS = 24 * 3600 * 1000;
const AG_WA_STATUS_PATH = "/api/whatsapp/status";
/* Content's v1 drafts (_team/reports/2026-11-30-whatsapp-templates.md). ContentSids are added per tenant in Admin once Meta approves. */
const AG_WA_TEMPLATES = [
  { name: "oih_new_lead_reply", category: "utility", vars: ["first name", "what they asked about"], body: "Hi {{1}}, thank you for reaching out about {{2}}. This is Narges from Ottawa Ideal Homes. When is a good time for a quick call?" },
  { name: "oih_showing_confirmation", category: "utility", vars: ["first name", "address", "MLS® number", "day", "time"], body: "Hi {{1}}, this is to confirm your showing at {{2}} (MLS® {{3}}) on {{4}} at {{5}}. If anything changes, just reply here.\n\nNarges" },
  { name: "oih_showing_follow_up", category: "utility", vars: ["first name", "address", "MLS® number"], body: "Hi {{1}}, thank you for coming to see {{2}} (MLS® {{3}}) with me. What did you think? If you have any questions about the home, just reply here.\n\nNarges" },
  { name: "oih_new_listing_match", category: "marketing", vars: ["first name", "address", "MLS® number"], body: "Hi {{1}}, a new listing matches the search you shared with me: {{2}} (MLS® {{3}}). Would you like the details or a time to see it?\n\nNarges\n\nReply STOP to opt out." },
  { name: "oih_document_ready", category: "utility", vars: ["first name", "the document (name only)"], body: "Hi {{1}}, I've emailed you {{2}} to review. Have a look when you can, and reply here if you'd like to go through it together.\n\nNarges" },
  { name: "oih_conversation_check_in", category: "utility", vars: ["first name", "their question"], body: "Hi {{1}}, I have an update on your question about {{2}}. Reply to this message and we can continue our conversation here.\n\nNarges" },
  { name: "oih_appointment_reschedule", category: "utility", vars: ["first name", "showing, consultation or meeting", "old day", "new day and time"], body: "Hi {{1}}, our {{2}} on {{3}} needs a new time. Would {{4}} work for you? Reply here and I'll confirm, or suggest a time that suits you better.\n\nNarges" },
  { name: "oih_market_update", category: "marketing", vars: ["first name", "month"], body: "Hi {{1}}, my Ottawa market update for {{2}} is ready, based on the latest monthly figures. Would you like me to send you a copy?\n\nNarges\n\nReply STOP to opt out." }
];
let agWaReady = false;
async function agWaEnsure(env) {
  if (agWaReady) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS ag_wa (id TEXT PRIMARY KEY, tenant_id INTEGER NOT NULL, user_id INTEGER, client_id INTEGER, direction TEXT NOT NULL, from_number TEXT, to_number TEXT, body TEXT, template TEXT, status TEXT NOT NULL DEFAULT 'new', error TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS ag_wa_peer ON ag_wa (tenant_id, from_number, direction, created_at)").run();
  const cols = (((await env.DB.prepare("PRAGMA table_info(ag_clients)").all()).results) || []).map(function(c) { return c.name; });
  for (const col of [["wa_consent", "TEXT"], ["wa_consent_note", "TEXT"], ["wa_consent_at", "TEXT"]]) {
    if (cols.indexOf(col[0]) < 0) { try { await env.DB.prepare("ALTER TABLE ag_clients ADD COLUMN " + col[0] + " " + col[1]).run(); } catch (e) { if (!/duplicate column/i.test(String(e && e.message || e))) throw e; } }
  }
  agWaReady = true;
}
function agWaAddr(v) { return agE164(String(v || "").replace(/^whatsapp:/i, "")); }
function agWaMeta(conn) { const m = (conn && conn.meta) || {}; return { status: m.status === "live" ? "live" : "pending", waba_id: m.waba_id || null, display_name: m.display_name || null, sender_sid: m.sender_sid || null, templates: m.templates && typeof m.templates === "object" ? m.templates : {} }; }
/* The template list for a tenant: Content's drafts, each with this tenant's ContentSid when Meta has approved it. */
function agWaTemplates(meta) { return AG_WA_TEMPLATES.map(function(t) { const sid = meta.templates[t.name]; return Object.assign({}, t, { content_sid: /^HX[0-9a-f]{32}$/i.test(String(sid || "")) ? sid : null }); }); }
function agWaTemplatesPublic(meta) { return agWaTemplates(meta).map(function(t) { return { name: t.name, category: t.category, vars: t.vars, body: t.body, approved: !!t.content_sid }; }); }
async function agWaConn(env, tenant) { return await agConnectionGet(env, tenant, { id: null }, "whatsapp"); }
/* The tenant row for an inbound/status webhook, found by OUR sender number (To for inbound, From for status). Read only. */
async function agWaConnByNumber(env, number) {
  if (!number) return null;
  const row = await env.DB.prepare("SELECT c.tenant_id, t.owner_user_id FROM ag_connections c JOIN ag_tenants t ON t.id = c.tenant_id WHERE c.kind = 'whatsapp' AND c.status = 'connected' AND c.user_id IS NULL AND c.account = ?").bind(number).first();
  if (!row) return null;
  const tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(row.tenant_id).first();
  const conn = tenant ? await agWaConn(env, tenant) : null;
  return conn ? { tenant: tenant, conn: conn, owner_user_id: row.owner_user_id } : null;
}
/* Twilio signs with the auth token of the account that owns the sender: the tenant's subaccount token when stored, else the main one. */
async function agWaVerify(env, w, publicUrl, form, header) {
  const token = (w.conn.credentials && w.conn.credentials.auth_token) || env.TWILIO_AUTH_TOKEN;
  if (!(await agTwilioSignatureOk({ TWILIO_AUTH_TOKEN: token }, publicUrl, form, header))) return false;
  const acct = (w.conn.credentials && w.conn.credentials.account_sid) || env.TWILIO_ACCOUNT_SID;
  return !form.get("AccountSid") || String(form.get("AccountSid")) === String(acct); /* a message for another (sub)account never lands here */
}
/* The 24-hour customer-service window for one client number: opened by their last inbound WhatsApp message. */
async function agWaWindow(env, tenantId, peer) {
  const r = await env.DB.prepare("SELECT MAX(created_at) AS at FROM ag_wa WHERE tenant_id = ? AND direction = 'in' AND from_number = ?").bind(tenantId, peer).first();
  const at = r && r.at ? r.at : null, closes = at ? new Date(new Date(at).getTime() + AG_WA_WINDOW_MS).toISOString() : null;
  return { open: !!(closes && closes > agNow()), last_in_at: at, closes_at: closes };
}
/* The one client this number belongs to in the tenant, or { ambiguous } when it is on several rows (a shared office line). */
async function agWaClientFor(env, tenant, peer) {
  const d = String(peer || "").replace(/\D/g, "").slice(-10);
  const rows = ((await env.DB.prepare("SELECT * FROM ag_clients WHERE " + agTeamScope() + " AND phone IS NOT NULL AND " + AG_PHONE10_SQL + " = ? AND archived_at IS NULL LIMIT 3").bind(tenant.owner_user_id || 0, tenant.id, d).all()).results) || [];
  if (rows.length === 1) return { client: rows[0] };
  if (rows.length > 1) return { ambiguous: rows.length };
  const al = typeof agAliasClient === "function" ? await agAliasClient(env, tenant.id, tenant.owner_user_id || 0, "phone", d) : null;
  return al ? { client: al } : {};
}
const AG_WA_STOP_RE = /^\s*(stop|stopall|stop all|unsubscribe|optout|opt out|opt-out|cancel|end|quit|arret|arrêt|arr[eêé]te|d[eé]sabonner|d[eé]sabonnement|d[eé]sinscrire)\s*[.!]*\s*$/i; /* ONBOARD-B8 French words */
const AG_WA_START_RE = /^\s*(start|unstop)\s*[.!]*\s*$/i;
function agWaTwiml() { return new Response("<?xml version=\"1.0\" encoding=\"UTF-8\"?><Response></Response>", { headers: { "content-type": "text/xml" } }); }
/* POST /api/whatsapp/twilio (pre-auth). opts.verified: the SMS route already checked the signature against its own URL (b0_privacy guard). */
async function agWaInbound(request, env, url, form, opts) {
  opts = opts || {};
  if (!agTwilioReady(env)) return new Response("not configured", { status: 503 });
  if (!form) { try { form = await request.formData(); } catch (e) { return new Response("bad request", { status: 400 }); } }
  const ours = agWaAddr(form.get("To")), peer = agWaAddr(form.get("From"));
  const w = await agWaConnByNumber(env, ours);
  if (!w) { await agLog(env, null, "whatsapp_unrouted", "to " + agClip(String(form.get("To") || ""), 40)); return opts.verified ? agWaTwiml() : new Response("forbidden", { status: 403 }); }
  if (!opts.verified && !(await agWaVerify(env, w, "https://" + AG_HOST + url.pathname, form, request.headers.get("x-twilio-signature")))) return new Response("forbidden", { status: 403 });
  await agWaEnsure(env);
  const sid = agClip(form.get("MessageSid"), 64), now = agNow();
  if (!sid || !peer) return agWaTwiml();
  let body = agClip(form.get("Body"), 1600);
  const media = parseInt(form.get("NumMedia") || "0", 10) || 0;
  if (media) body = (body ? body + " " : "") + "[" + media + " photo" + (media === 1 ? "" : "s") + " attached, see Twilio]";
  if (!body && form.get("ButtonText")) body = agClip(form.get("ButtonText"), 200); /* a quick-reply button tap */
  const tenant = w.tenant, ownerId = w.owner_user_id;
  const found = await agWaClientFor(env, tenant, peer);
  let client = found.client || null;
  if (!client && !found.ambiguous && !AG_WA_STOP_RE.test(body)) {
    const name = agClip(form.get("ProfileName"), 120) || "WhatsApp from " + agPrettyPhone(peer);
    const r = await env.DB.prepare("INSERT INTO ag_clients (user_id, name, phone, kind, stage, details, consent_note, created_at, updated_at, source) VALUES (?,?,?,?,?,?,?,?,?,?)")
      .bind(ownerId, name, peer, "lead", "new", "First messaged on WhatsApp " + agLocalParts().date + ".", "They messaged on WhatsApp first (consent to reply within 24 hours; no WhatsApp marketing consent recorded)", now, now, "whatsapp").run();
    client = { id: r.meta.last_row_id, name: name, user_id: ownerId };
  }
  const holder = client ? client.user_id : ownerId;
  const ins = await env.DB.prepare("INSERT OR IGNORE INTO ag_wa (id, tenant_id, user_id, client_id, direction, from_number, to_number, body, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)").bind(sid, tenant.id, holder, client ? client.id : null, "in", peer, ours, body, "new", now, now).run();
  if (!(ins.meta && ins.meta.changes === 1)) return agWaTwiml(); /* Twilio retried: already filed */
  if (AG_WA_STOP_RE.test(body)) { await agWaOptOut(env, tenant, holder, peer, client); return agWaTwiml(); }
  if (AG_WA_START_RE.test(body)) await env.DB.prepare("INSERT INTO ag_tasks (user_id, title, notes, due_date, client_id, status, source, created_at) VALUES (?,?,?,?,?,?,?,?)").bind(holder, (client ? client.name : agPrettyPhone(peer)) + " texted START on WhatsApp", "They opted out earlier. Replies inside 24 hours are fine; record their WhatsApp consent on the client before any template.", now.slice(0, 10), client ? client.id : null, "open", "whatsapp", now).run();
  if (client) await env.DB.prepare("UPDATE ag_clients SET last_contact_at = ?, updated_at = ? WHERE id = ?").bind(now, now, client.id).run();
  await agPushUser(env, holder, { title: "WhatsApp from " + (client ? client.name : agPrettyPhone(peer)), body: agClip(body, 120), url: "/?tab=today", tag: "wa-" + sid.slice(-10), urgency: "high", ttl: 3600 });
  await agLog(env, holder, "whatsapp_in", client ? "client " + client.id : found.ambiguous ? "shared number (" + found.ambiguous + " clients), not attached" : "new");
  return agWaTwiml();
}
async function agWaOptOut(env, tenant, holder, peer, client) {
  const now = agNow(), d = String(peer).replace(/\D/g, "").slice(-10);
  if (typeof agPrivEnsure === "function") await agPrivEnsure(env);
  try { await env.DB.prepare("INSERT OR IGNORE INTO ag_casl_optouts (tenant_id, user_id, addr, channel, via, created_at) VALUES (?,?,?,?,?,?)").bind(tenant.id, holder || null, "wa:" + d, "whatsapp", "stop", now).run(); } catch (e) { /* the client row below is the record */ }
  if (client) await env.DB.prepare("UPDATE ag_clients SET wa_consent = 'none', wa_consent_note = ?, wa_consent_at = ? WHERE id = ?").bind("Replied STOP on WhatsApp on " + now.slice(0, 10), now, client.id).run();
  await env.DB.prepare("INSERT INTO ag_tasks (user_id, title, notes, due_date, client_id, status, source, created_at) VALUES (?,?,?,?,?,?,?,?)").bind(holder, (client ? client.name : agPrettyPhone(peer)) + " opted out of WhatsApp", "NRG Agent won't send them WhatsApp messages. Their email and text consent is unchanged.", now.slice(0, 10), client ? client.id : null, "open", "whatsapp", now).run();
  await agLog(env, holder, "whatsapp_optout", "stop");
}
/* POST /api/whatsapp/status (pre-auth): Twilio's delivery callbacks for messages we sent. From = our sender. */
async function agWaStatus(request, env, url) {
  if (!agTwilioReady(env)) return new Response("not configured", { status: 503 });
  let form; try { form = await request.formData(); } catch (e) { return new Response("bad request", { status: 400 }); }
  const w = await agWaConnByNumber(env, agWaAddr(form.get("From")));
  if (!w || !(await agWaVerify(env, w, "https://" + AG_HOST + url.pathname, form, request.headers.get("x-twilio-signature")))) return new Response("forbidden", { status: 403 });
  await agWaEnsure(env);
  const st = String(form.get("MessageStatus") || "").toLowerCase();
  if (["queued", "sent", "delivered", "read", "failed", "undelivered"].indexOf(st) >= 0) {
    const err = form.get("ErrorCode") ? agClip(form.get("ErrorCode") + " " + (form.get("ErrorMessage") || ""), 200) : null;
    await env.DB.prepare("UPDATE ag_wa SET status = ?, error = COALESCE(?, error), updated_at = ? WHERE id = ? AND tenant_id = ? AND direction = 'out'").bind(st, err, agNow(), agClip(form.get("MessageSid"), 64), w.tenant.id).run();
  }
  return new Response(null, { status: 204 });
}
/* Sends one WhatsApp message. input: { to | client_id | reply_to (an inbound ag_wa id), body, template, vars: [..] }.
   Returns { ok, sid, to, template } or { error, code }; throws Twilio errors with .status (agApprovalSend's F1 rule). */
async function agWaSend(env, tenant, user, input) {
  await agWaEnsure(env);
  const conn = await agWaConn(env, tenant);
  if (!conn) return { error: "WhatsApp isn't set up for this account yet.", code: "wa_not_connected" };
  const meta = agWaMeta(conn);
  if (meta.status !== "live") return { error: "Your WhatsApp number is waiting for Meta's approval, so NRG Agent can't send WhatsApp messages yet. Send it as a text or an email instead.", code: "wa_pending" };
  if (!agTwilioReady(env)) return { error: "WhatsApp isn't configured on the server.", code: "wa_not_connected" };
  let to = null, client = null;
  if (input.reply_to) { const m = await env.DB.prepare("SELECT * FROM ag_wa WHERE id = ? AND tenant_id = ? AND direction = 'in'").bind(agClip(input.reply_to, 64), tenant.id).first(); if (!m) return { error: "That WhatsApp message isn't in your inbox any more." }; to = m.from_number; if (m.client_id) client = await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ?").bind(m.client_id).first(); }
  else if (input.client_id) { client = await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ? AND " + agTeamScope()).bind(Number(input.client_id), user.id, tenant.id).first(); to = client ? agE164(client.phone) : null; }
  else { to = agE164(input.to); if (to) { const f = await agWaClientFor(env, tenant, to); client = f.client || null; } }
  if (!to) return { error: "Add the client's mobile number first." };
  const d = to.replace(/\D/g, "").slice(-10);
  const stopped = await env.DB.prepare("SELECT id FROM ag_casl_optouts WHERE tenant_id = ? AND addr = ?").bind(tenant.id, "wa:" + d).first().catch(function() { return null; });
  if (stopped || (client && client.wa_consent === "none")) return { error: (client ? client.name : agPrettyPhone(to)) + " opted out of WhatsApp, so NRG Agent won't message them there. Use a text or an email if they're still open to it.", code: "wa_opted_out" };
  const win = await agWaWindow(env, tenant.id, to);
  const creds = conn.credentials || {}, acct = creds.account_sid || env.TWILIO_ACCOUNT_SID;
  const form = { From: "whatsapp:" + conn.account, To: "whatsapp:" + to, StatusCallback: "https://" + AG_HOST + AG_WA_STATUS_PATH };
  let tplName = null;
  if (input.template) {
    const t = agWaTemplates(meta).filter(function(x) { return x.name === input.template; })[0];
    if (!t) return { error: "There's no WhatsApp template called " + agClip(input.template, 60) + "." };
    if (!t.content_sid) return { error: "WhatsApp templates are still pending Meta's approval, so NRG Agent can't start a WhatsApp conversation yet." + (win.open ? " You can reply normally: they messaged in the last 24 hours." : " Send it as a text or an email instead."), code: "wa_templates_pending" };
    if (!client || client.wa_consent !== "express") return { error: "WhatsApp templates need the client's WhatsApp consent on record first (CASL and Meta's opt-in rule). Record it on the client, or send a text or an email instead.", code: "wa_no_consent" };
    if (t.category === "marketing" && client.consent_type === "none") return { error: client.name + " opted out of marketing messages, so this marketing template can't go to them.", code: "wa_marketing_blocked" };
    const vars = Array.isArray(input.vars) ? input.vars.map(function(v) { return agClip(v, 200); }) : [];
    if (vars.length !== t.vars.length || vars.some(function(v) { return !v; })) return { error: "This template needs " + t.vars.length + " values: " + t.vars.join(", ") + "." };
    const cv = {}; vars.forEach(function(v, i) { cv[String(i + 1)] = v; });
    form.ContentSid = t.content_sid; form.ContentVariables = JSON.stringify(cv); tplName = t.name;
  } else {
    if (!win.open) return { error: "WhatsApp only allows a free-form message within 24 hours of the client's last WhatsApp message" + (win.last_in_at ? " (theirs was " + win.last_in_at.slice(0, 16).replace("T", " ") + " UTC)" : " (they haven't messaged you on WhatsApp)") + ". Use an approved template to start the conversation, or send a text or an email instead.", code: "wa_window_closed", templates: agWaTemplatesPublic(meta).filter(function(x) { return x.approved; }).map(function(x) { return x.name; }) };
    const body = agClip(input.body, 1600);
    if (!body) return { error: "The message is empty." };
    form.Body = body;
  }
  const r = await fetch(AG_TWILIO_API + "/Accounts/" + encodeURIComponent(acct) + "/Messages.json", { method: "POST", headers: { "Authorization": agTwilioAuth(env), "Accept": "application/json", "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(form).toString() });
  let res = {}; try { res = await r.json(); } catch (e) { res = {}; }
  if (!r.ok) { const err = new Error(agClip(res.message || ("Twilio HTTP " + r.status), 200)); err.status = r.status; throw err; }
  const now = agNow();
  await env.DB.prepare("INSERT OR IGNORE INTO ag_wa (id, tenant_id, user_id, client_id, direction, from_number, to_number, body, template, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
    .bind(res.sid || "out-" + agRandomHex(8), tenant.id, user.id, client ? client.id : null, "out", conn.account, to, form.Body || null, tplName, res.status || "queued", now, now).run();
  if (input.reply_to) await env.DB.prepare("UPDATE ag_wa SET status = 'done', updated_at = ? WHERE id = ? AND tenant_id = ?").bind(now, agClip(input.reply_to, 64), tenant.id).run();
  if (client) await env.DB.prepare("UPDATE ag_clients SET last_contact_at = ?, updated_at = ? WHERE id = ?").bind(now, now, client.id).run();
  await agLog(env, user.id, "whatsapp_sent", (tplName ? "template " + tplName : "free-form") + " to " + (client ? "client " + client.id : "number"));
  return { ok: true, sid: res.sid || null, to: to, client: client ? client.name : null, template: tplName };
}
/* What the draft card and Today need for one number: connected, live, window, consent, approved templates. */
async function agWaState(env, tenant, user, to, clientId) {
  await agWaEnsure(env);
  const conn = await agWaConn(env, tenant);
  if (!conn) return { connected: false };
  const meta = agWaMeta(conn), peer = agE164(to);
  let client = null;
  if (clientId) client = await env.DB.prepare("SELECT id, name, wa_consent, consent_type FROM ag_clients WHERE id = ?").bind(clientId).first();
  else if (peer) { const f = await agWaClientFor(env, tenant, peer); client = f.client || null; }
  const win = peer ? await agWaWindow(env, tenant.id, peer) : { open: false };
  const tpls = agWaTemplatesPublic(meta);
  return { connected: true, live: meta.status === "live", window_open: win.open, closes_at: win.closes_at || null, wa_consent: client ? client.wa_consent || null : null,
    templates_pending: !tpls.some(function(t) { return t.approved; }), templates: tpls.filter(function(t) { return t.approved; }).map(function(t) { return { name: t.name, category: t.category, vars: t.vars }; }) };
}
async function agWaList(env, tenant, user) {
  await agWaEnsure(env);
  const rows = ((await env.DB.prepare("SELECT w.*, c.name AS client_name FROM ag_wa w LEFT JOIN ag_clients c ON c.id = w.client_id WHERE w.tenant_id = ? AND w.user_id = ? AND w.direction = 'in' AND w.status = 'new' ORDER BY w.created_at DESC LIMIT 30").bind(tenant.id, user.id).all()).results) || [];
  return rows.map(function(r) { return { id: r.id, channel: "whatsapp", client_id: r.client_id, client: r.client_name || agPrettyPhone(r.from_number), from: r.from_number, body: r.body, at: r.created_at, window_closes_at: new Date(new Date(r.created_at).getTime() + AG_WA_WINDOW_MS).toISOString() }; });
}
/* /api/whatsapp (GET list + state), /api/whatsapp/send, /api/whatsapp/<id>/status, /api/whatsapp/consent {client_id, consent, note} */
async function agWaApi(request, env, user, path) {
  const tenant = await agTenantFor(env, user);
  await agWaEnsure(env);
  if (path === "/api/whatsapp" && request.method === "GET") { const conn = await agWaConn(env, tenant); return agJson({ ok: true, connected: !!conn, status: conn ? agWaMeta(conn).status : null, templates: conn ? agWaTemplatesPublic(agWaMeta(conn)) : [], messages: await agWaList(env, tenant, user) }); }
  if (request.method !== "POST") return agJson({ ok: false, error: "Not found." }, 404);
  let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
  if (path === "/api/whatsapp/send") {
    try { const r = await agWaSend(env, tenant, user, b); return agJson(r.error ? { ok: false, error: r.error, code: r.code, templates: r.templates } : r, r.error ? 400 : 200); }
    catch (e) { return agJson({ ok: false, error: "Couldn't send: " + agClip(String(e && e.message || e), 200) }, 502); }
  }
  if (path === "/api/whatsapp/state") return agJson(Object.assign({ ok: true }, await agWaState(env, tenant, user, b.to, b.client_id)));
  if (path === "/api/whatsapp/consent") {
    const c = typeof agClientReach === "function" ? await agClientReach(env, user, Number(b.client_id) || 0) : null;
    if (!c) return agJson({ ok: false, error: "That client isn't on your account." }, 404);
    const v = b.consent === "express" ? "express" : b.consent === "none" ? "none" : null;
    if (!v) return agJson({ ok: false, error: "Consent is express or none." }, 400);
    const note = agClip(b.note, 300) || (v === "express" ? "Agreed to WhatsApp messages (recorded in NRG Agent)" : "Asked not to be messaged on WhatsApp");
    await env.DB.prepare("UPDATE ag_clients SET wa_consent = ?, wa_consent_note = ?, wa_consent_at = ?, updated_at = ? WHERE id = ?").bind(v, note, agNow(), agNow(), c.id).run();
    if (v === "express" && c.phone) { try { await env.DB.prepare("DELETE FROM ag_casl_optouts WHERE tenant_id = ? AND addr = ? AND channel = 'whatsapp'").bind(tenant.id, "wa:" + agDigits(c.phone)).run(); } catch (e) { /* none */ } }
    await agLog(env, user.id, "whatsapp_consent", JSON.stringify({ client_id: c.id, consent: v }));
    return agJson({ ok: true, client_id: c.id, wa_consent: v });
  }
  const m = path.match(/^\/api\/whatsapp\/([A-Za-z0-9-]+)\/status$/);
  if (m) { await env.DB.prepare("UPDATE ag_wa SET status = ?, updated_at = ? WHERE id = ? AND tenant_id = ? AND user_id = ? AND direction = 'in'").bind(b.status === "new" ? "new" : "done", agNow(), m[1], tenant.id, user.id).run(); return agJson({ ok: true }); }
  return agJson({ ok: false, error: "Not found." }, 404);
}
/* ---------- Admin → Customers: WhatsApp sender per tenant (staff only; mirrors "Text number") ---------- */
async function agAdminSetWhatsApp(request, env, tenantId) {
  await agEnsureTables(env); await agWaEnsure(env);
  const back = function(ok, text) { return new Response(null, { status: 303, headers: { "Location": "/admin/customers?feed=" + (ok ? "ok" : "error") + "&msg=" + encodeURIComponent(text) } }); };
  const tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(tenantId).first();
  if (!tenant) return back(false, "No such tenant.");
  let f; try { f = await request.formData(); } catch (e) { return back(false, "Bad form."); }
  if (f.get("remove") === "1") { await env.DB.prepare("DELETE FROM ag_connections WHERE tenant_id = ? AND kind = 'whatsapp'").bind(tenant.id).run(); return back(true, "WhatsApp removed for " + tenant.name + "."); }
  const number = agE164(String(f.get("number") || "").replace(/^whatsapp:/i, ""));
  if (!number) return back(false, "Enter the WhatsApp sender as +1 followed by 10 digits.");
  const clash = await env.DB.prepare("SELECT tenant_id FROM ag_connections WHERE kind = 'whatsapp' AND account = ? AND tenant_id <> ?").bind(number, tenant.id).first();
  if (clash) return back(false, number + " is already the WhatsApp sender of tenant " + clash.tenant_id + ".");
  const old = await agWaConn(env, tenant), oldCreds = (old && old.credentials) || {};
  const acct = String(f.get("account_sid") || "").trim() || oldCreds.account_sid || env.TWILIO_ACCOUNT_SID || "";
  if (!/^AC[0-9a-f]{32}$/i.test(acct)) return back(false, "The Twilio account SID starts with AC and has 32 more characters.");
  const tokIn = String(f.get("auth_token") || "").trim();
  if (tokIn && !/^[0-9a-f]{32}$/i.test(tokIn)) return back(false, "That doesn't look like a Twilio auth token.");
  const meta = agWaMeta(old || { meta: {} });
  const templates = Object.assign({}, meta.templates);
  AG_WA_TEMPLATES.forEach(function(t) { const v = String(f.get("cs_" + t.name) || "").trim(); if (v === "-") delete templates[t.name]; else if (v) { if (!/^HX[0-9a-f]{32}$/i.test(v)) return; templates[t.name] = v; } });
  const status = f.get("status") === "live" ? "live" : "pending";
  await agConnectionSave(env, tenant, { id: null }, "whatsapp", { credentials: { account_sid: acct, auth_token: tokIn || oldCreds.auth_token || null }, account: number, scopes: "whatsapp",
    meta: { status: status, waba_id: agClip(f.get("waba_id"), 40) || meta.waba_id, display_name: agClip(f.get("display_name"), 80) || meta.display_name, sender_sid: agClip(f.get("sender_sid"), 64) || meta.sender_sid, templates: templates, pretty: agPrettyPhone(number), main_account: acct === env.TWILIO_ACCOUNT_SID } });
  await agLog(env, null, "whatsapp_admin", JSON.stringify({ tenant: tenant.id, status: status, templates: Object.keys(templates).length }));
  return back(true, "WhatsApp for " + tenant.name + ": " + agPrettyPhone(number) + ", " + (status === "live" ? "live" : "pending Meta approval") + ", " + Object.keys(templates).length + " of " + AG_WA_TEMPLATES.length + " templates approved.");
}
function agWaAdminHtml(rows) {
  const esc = agEsc, inp = "background:#111;color:#f5f5f7;border:1px solid #333;border-radius:8px;padding:6px 8px;";
  const body = rows.map(function(t) {
    const w = t.wa || null, m = (w && w.meta) || {}, tp = m.templates || {};
    return "<tr><td><b>" + esc(t.name) + "</b><div style=\"font-size:12px;color:#a1a1a6;\">tenant " + t.id + "</div></td><td><form method=\"POST\" action=\"/api/admin/agent/tenants/" + t.id + "/whatsapp\" style=\"display:grid;gap:6px;min-width:260px;\">" +
      (w ? "<div><span class=\"admin-badge " + (m.status === "live" ? "won" : "") + "\" data-wa-status=\"" + (m.status === "live" ? "live" : "pending") + "\">" + esc(m.pretty || w.account) + " · " + (m.status === "live" ? "live" : "pending Meta approval") + "</span></div>" : "<span class=\"admin-badge\">no WhatsApp sender</span>") +
      "<input name=\"number\" placeholder=\"+1 343 459 4450\" value=\"" + esc(w ? w.account : "") + "\" style=\"" + inp + "\">" +
      "<input name=\"account_sid\" placeholder=\"" + (w ? (m.main_account ? "On the main Twilio account" : "On a subaccount") + " · blank keeps it" : "Twilio (sub)account SID AC…; blank = main account") + "\" style=\"" + inp + "\">" +
      "<input name=\"auth_token\" type=\"password\" autocomplete=\"off\" placeholder=\"Subaccount auth token (only for a subaccount; kept sealed)\" style=\"" + inp + "\">" +
      "<input name=\"waba_id\" placeholder=\"WABA id\" value=\"" + esc(m.waba_id || "") + "\" style=\"" + inp + "\"><input name=\"display_name\" placeholder=\"Display name\" value=\"" + esc(m.display_name || "") + "\" style=\"" + inp + "\">" +
      "<input name=\"sender_sid\" placeholder=\"Sender SID (XE…)\" value=\"" + esc(m.sender_sid || "") + "\" style=\"" + inp + "\">" +
      "<select name=\"status\" style=\"" + inp + "\"><option value=\"pending\"" + (m.status !== "live" ? " selected" : "") + ">Pending Meta approval</option><option value=\"live\"" + (m.status === "live" ? " selected" : "") + ">Live</option></select>" +
      "<details><summary style=\"font-size:12.5px;\">Templates (ContentSid once Meta approves; \"-\" clears)</summary>" + AG_WA_TEMPLATES.map(function(x) { return "<label style=\"display:block;font-size:12px;margin-top:4px;\">" + esc(x.name) + " · " + x.category + "<input name=\"cs_" + esc(x.name) + "\" value=\"" + esc(tp[x.name] || "") + "\" placeholder=\"HX…\" style=\"" + inp + "width:100%;\"></label>"; }).join("") + "</details>" +
      "<div style=\"display:flex;gap:8px;flex-wrap:wrap;\"><button class=\"admin-btn primary\" type=\"submit\">Save</button>" + (w ? "<button class=\"admin-btn\" type=\"submit\" name=\"remove\" value=\"1\" onclick=\"return confirm('Remove this WhatsApp sender?')\">Remove</button>" : "") + "</div></form></td></tr>";
  }).join("");
  return "<div class=\"admin-card\" style=\"margin-top:18px;\"><h2 style=\"margin:0 0 4px;font-size:17px;\">NRG Agent WhatsApp senders</h2><p style=\"margin:0 0 12px;font-size:12.5px;color:#a1a1a6;\">One sender per tenant, on the tenant's own Twilio subaccount and WABA (OIH: the main account). Webhooks are set with scripts/set_whatsapp_webhook.py. Status stays \"pending Meta approval\" until you set Live.</p>" +
    "<div class=\"admin-table-wrap\"><table class=\"admin-table\"><thead><tr><th>Tenant</th><th>WhatsApp sender</th></tr></thead><tbody>" + body + "</tbody></table></div></div>";
}

/* draft_message with channel "whatsapp": a card the agent taps; never sends. Explains the 24-hour rule when the window is closed. */
async function agWaDraft(env, user, input, cards) {
  const tenant = user._tenant || await agTenantFor(env, user);
  const to = agClip(input.to, 40), st = await agWaState(env, tenant, user, to, null);
  const tplName = agClip(input.template, 60) || null, vars = Array.isArray(input.template_vars) ? input.template_vars.map(function(v) { return agClip(v, 200); }) : [];
  const tpl = tplName ? AG_WA_TEMPLATES.filter(function(t) { return t.name === tplName; })[0] : null;
  if (tplName && !tpl) return { error: "There's no WhatsApp template called " + tplName + ". The templates are: " + AG_WA_TEMPLATES.map(function(t) { return t.name; }).join(", ") + "." };
  const approved = !!(tpl && st.templates && st.templates.some(function(t) { return t.name === tpl.name; }));
  const body = tpl ? tpl.body.replace(/\{\{(\d)\}\}/g, function(m0, n) { return vars[parseInt(n, 10) - 1] || "[" + tpl.vars[parseInt(n, 10) - 1] + "]"; }) : agClip(input.body, 1600);
  const canSend = !!(st.connected && st.live && agE164(to) && (tpl ? approved && st.wa_consent === "express" && vars.length === tpl.vars.length : st.window_open));
  cards.push({ type: "draft", channel: "whatsapp", to: to, body: body, template: tpl ? tpl.name : null, template_vars: tpl ? vars : undefined, can_send: canSend, sms_ok: !!user._sms, wa: st });
  let rule;
  if (!st.connected) rule = "WhatsApp isn't set up for this account. Say so in one sentence and offer to send it as a text or an email.";
  else if (!st.live) rule = "The WhatsApp number is waiting for Meta's approval, so it can't send yet. Say so in one sentence and offer a text or an email instead.";
  else if (tpl && !approved) rule = "WhatsApp templates are still pending Meta's approval. Say so plainly and offer a text or an email instead" + (st.window_open ? ", or a normal WhatsApp reply since they messaged in the last 24 hours." : ".");
  else if (tpl && st.wa_consent !== "express") rule = "A WhatsApp template needs the client's WhatsApp consent on record first. Say so in one sentence; the agent records it on the client page, or sends a text or an email instead.";
  else if (!tpl && !st.window_open) rule = "WhatsApp only allows a normal message within 24 hours of the client's last WhatsApp message, and that window is closed. Say so in plain words, then offer " + (st.templates && st.templates.length ? "one of the approved templates (" + st.templates.map(function(t) { return t.name; }).join(", ") + ")" : "a text or an email instead (the WhatsApp templates are still pending approval)") + ".";
  else rule = "The WhatsApp draft is on screen with a Send button the agent taps" + (st.closes_at && !tpl ? "; the 24-hour window closes " + st.closes_at.slice(0, 16).replace("T", " ") + " UTC" : "") + ". Reply in one short sentence; don't repeat the message.";
  return { ok: true, shown_to_agent: true, can_send: canSend, window_open: !!st.window_open, templates_pending: !!st.templates_pending, reply_rule: rule };
}
