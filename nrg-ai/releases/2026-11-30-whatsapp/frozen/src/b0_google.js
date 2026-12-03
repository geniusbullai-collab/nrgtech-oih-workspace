/* ---------- Google: Gmail sending (gmail.send) + calendar events on Outlook and Google + revoke on disconnect (2026-11-30, Tech; parts 4 and 5) ----------
   Scopes asked (AG_GOOGLE.scopes in b0_agent_app.js): openid, email, calendar.events.owned (the agent's own calendars: read the day, add
   and change the events they approve) and gmail.send (send only; NRG Agent can't read, change or draft anything in Gmail).
   Sending: Outlook stays the default when both are connected; More → "Send email from" switches to Gmail (settings.mail_via). Gmail is used
   when only Google is connected. Every Gmail send follows a Send tap (draft card, Today approval); the after-hours autopilot first
   reply stays Outlook-only (agLeadProcess checks the Microsoft connection), so Gmail never sends on its own; the A1 claim, A2 timeout and F1 not-sent rules in agApprovalSend apply unchanged because errors carry the same
   status / notSent shape as agGraph's.
   Replies: gmail.send can't read the inbox, so replies to the person's emails need Outlook (or a Gmail forward, proposed in the release note). */
const AG_GOOGLE_GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.send";
const AG_GOOGLE_CAL_SCOPE = "https://www.googleapis.com/auth/calendar.events.owned";
const AG_GOOGLE_CAL_WRITE = [AG_GOOGLE_CAL_SCOPE, "https://www.googleapis.com/auth/calendar.events", "https://www.googleapis.com/auth/calendar"];
function agGoogleScopes(conn) { return String(conn && conn.scopes || "").split(/\s+/).filter(Boolean); }
function agGoogleGmailReady(conn) { return !!conn && agGoogleScopes(conn).indexOf(AG_GOOGLE_GMAIL_SCOPE) >= 0; }
function agGoogleCalWriteReady(conn) { const s = agGoogleScopes(conn); return !!conn && AG_GOOGLE_CAL_WRITE.some(function(x) { return s.indexOf(x) >= 0; }); }
/* A connected Google row that lacks something NRG Agent now asks for (Gmail sending, or calendar access to add events): More shows Reconnect. */
function agGoogleNeedsReconnect(conn) { return !!conn && (!agGoogleGmailReady(conn) || !agGoogleCalWriteReady(conn)); }
/* How email goes out for this user: { via: 'outlook' | 'gmail' | null, outlook, gmail, account }. */
async function agMailVia(env, tenant, user) {
  let ms = null, g = null;
  try { ms = await agConnectionGet(env, tenant, user, "microsoft"); } catch (e) { ms = null; }
  try { g = await agConnectionGet(env, tenant, user, "google"); } catch (e) { g = null; }
  const gmail = agGoogleGmailReady(g);
  let pref = "outlook"; try { const s = user.settings_json ? JSON.parse(user.settings_json) : {}; if (s.mail_via === "gmail") pref = "gmail"; } catch (e) { pref = "outlook"; }
  const via = ms && gmail ? (pref === "gmail" ? "gmail" : "outlook") : ms ? "outlook" : gmail ? "gmail" : null;
  return { via: via, outlook: !!ms, gmail: gmail, google: !!g, account: via === "gmail" ? g.account : ms ? ms.account : null };
}
/* ---------- MIME (RFC 2822 / 2045 / 2047 / 2231) ---------- */
function agMimeB64Bytes(bytes) { return agB64(bytes).replace(/(.{76})/g, "$1\r\n"); }
function agMimeB64Text(s) { return agMimeB64Bytes(new TextEncoder().encode(String(s))); }
function agMimeOneLine(s) { return String(s == null ? "" : s).replace(/[\r\n]+/g, " ").trim(); }
/* RFC 2047 encoded-words: plain printable ASCII stays as it is; anything else is UTF-8 base64 in chunks that never split a character. */
function agMimeWord(s) {
  s = agMimeOneLine(s);
  if (/^[\x20-\x7e]*$/.test(s)) return s;
  const out = []; let cur = "";
  for (const ch of s) { const next = cur + ch; if (new TextEncoder().encode(next).length > 42) { out.push(cur); cur = ch; } else cur = next; }
  if (cur) out.push(cur);
  return out.map(function(p) { return "=?UTF-8?B?" + agB64(new TextEncoder().encode(p)) + "?="; }).join("\r\n ");
}
function agMimeAddr(name, email) {
  const e = agMimeOneLine(email).replace(/[<>",;]/g, "");
  const n = agMimeOneLine(name);
  if (!n) return e;
  return (/^[\x20-\x7e]*$/.test(n) ? "\"" + n.replace(/["\\]/g, "") + "\"" : agMimeWord(n)) + " <" + e + ">";
}
function agMimeFilename(name) {
  const n = agMimeOneLine(name).replace(/["\\]/g, "") || "file";
  if (/^[\x20-\x7e]*$/.test(n)) return "filename=\"" + n + "\"";
  return "filename*=UTF-8''" + encodeURIComponent(n).replace(/['()*]/g, function(c) { return "%" + c.charCodeAt(0).toString(16).toUpperCase(); });
}
/* Plain-text version of an email body: block ends become new lines, links keep their address, entities decoded. */
function agHtmlToText(html) {
  return String(html || "").replace(/<(style|script)[\s\S]*?<\/\1>/gi, "").replace(/<a\s[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, function(m, href, txt) { const t = txt.replace(/<[^>]+>/g, "").trim(); return /^mailto:/i.test(href) || t === href ? t : t + " (" + href + ")"; })
    .replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|tr|li|h[1-6]|table)>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&middot;/g, "·").replace(/&reg;/g, "®").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/&amp;/g, "&")
    .replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
/* o: { fromName, from, to, subject, html, text?, attachments: [{ name, contentType, contentBytes (base64) }] } → the whole message as a string. */
function agMimeBuild(o) {
  const head = ["From: " + agMimeAddr(o.fromName, o.from), "To: " + agMimeAddr("", o.to), "Subject: " + agMimeWord(o.subject || "(no subject)"), "MIME-Version: 1.0", "Date: " + new Date().toUTCString().replace("GMT", "+0000")];
  /* QA 8: multipart/alternative, a text/plain part first (from the same HTML), then the HTML */
  const alt = "nrga_" + agRandomHex(12);
  const textPart = "Content-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" + agMimeB64Text(o.text != null ? o.text : agHtmlToText(o.html || ""));
  const htmlPart = "Content-Type: multipart/alternative; boundary=\"" + alt + "\"\r\n\r\n--" + alt + "\r\n" + textPart + "\r\n--" + alt + "\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" + agMimeB64Text(o.html || "") + "\r\n--" + alt + "--";
  const atts = Array.isArray(o.attachments) ? o.attachments : [];
  if (!atts.length) return head.join("\r\n") + "\r\n" + htmlPart + "\r\n";
  const b = "nrg_" + agRandomHex(12);
  let s = head.join("\r\n") + "\r\nContent-Type: multipart/mixed; boundary=\"" + b + "\"\r\n\r\nThis is a multi-part message in MIME format.\r\n--" + b + "\r\n" + htmlPart + "\r\n";
  atts.forEach(function(a) {
    const type = agMimeOneLine(a.contentType || "application/octet-stream").replace(/[^A-Za-z0-9.+/-]/g, "") || "application/octet-stream";
    const fn = agMimeFilename(a.name);
    s += "--" + b + "\r\nContent-Type: " + type + "; " + fn.replace(/^filename/, "name") + "\r\nContent-Disposition: attachment; " + fn + "\r\nContent-Transfer-Encoding: base64\r\n\r\n" + String(a.contentBytes || "").replace(/\s+/g, "").replace(/(.{76})/g, "$1\r\n") + "\r\n";
  });
  return s + "--" + b + "--\r\n";
}
/* ---------- Gmail send ---------- */
function agGoogleNotSent(msg) { const e = new Error(msg); e.notSent = true; return e; } /* F1: nothing reached Google, so the approval goes back to waiting */
async function agGmailPost(token, mime) {
  const r = await fetch(AG_GOOGLE.api + "/upload/gmail/v1/users/me/messages/send?uploadType=media", { method: "POST", headers: { "Authorization": "Bearer " + token, "content-type": "message/rfc822" }, body: mime });
  let d = {}; try { d = await r.json(); } catch (e) { d = {}; }
  if (!r.ok) { const err = new Error(agClip((d.error && (d.error.message || d.error)) || ("Gmail HTTP " + r.status), 200)); err.status = r.status; throw err; }
  return d;
}
async function agGmailSend(env, tenant, user, o) {
  let t = await agGoogleAccessToken(env, tenant, user, false);
  if (!t) throw agGoogleNotSent("Gmail isn't connected. Reconnect Google in More.");
  if (!agGoogleGmailReady(t.conn)) throw agGoogleNotSent("Gmail sending isn't on your Google connection yet. Reconnect Google in More to turn it on.");
  const mime = agMimeBuild({ fromName: user.name || "", from: t.conn.account || user.email, to: o.to, subject: o.subject, html: o.html, attachments: o.attachments });
  try { return await agGmailPost(t.token, mime); }
  catch (e) {
    if (e.status !== 401) throw e;
    t = await agGoogleAccessToken(env, tenant, user, true);
    if (!t) throw agGoogleNotSent("Google sign-in expired. Reconnect Google in More.");
    return await agGmailPost(t.token, mime);
  }
}
/* Revoke the grant at Google when the agent disconnects (best effort; the stored tokens are deleted either way). */
async function agGoogleRevoke(env, tenant, user) {
  const c = await agConnectionGet(env, tenant, user, "google");
  const tok = c && c.credentials ? (c.credentials.refresh_token || c.credentials.access_token) : null;
  if (!tok) return { revoked: false };
  try {
    const r = await fetch("https://oauth2.googleapis.com/revoke", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: tok }).toString() });
    await agLog(env, user.id, "google_revoked", "HTTP " + r.status);
    return { revoked: r.ok, status: r.status };
  } catch (e) { await agLog(env, user.id, "google_revoke_error", agClip(String(e && e.message || e), 200)); return { revoked: false }; }
}
/* ---------- Calendar events (Outlook and Google): proposed by the chat, written only when the agent taps Add / Update ---------- */
let agCalReady = false;
async function agCalEnsure(env) {
  if (agCalReady) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS ag_cal_events (id INTEGER PRIMARY KEY AUTOINCREMENT, tenant_id INTEGER NOT NULL, user_id INTEGER NOT NULL, provider TEXT NOT NULL, ext_id TEXT NOT NULL, title TEXT NOT NULL, start_at TEXT NOT NULL, end_at TEXT NOT NULL, location TEXT, notes TEXT, client_id INTEGER, link TEXT, status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
  agCalReady = true;
}
const AG_CAL_TOOLS = [
  { name: "calendar_event", description: "Propose an event for the agent's own calendar (Outlook or Google): a showing, a meeting, a call, an open house. Shows a card with an Add button; nothing is written until the agent taps it. To change an event NRG Agent added before, pass its event_id (from the earlier card) or existing_title with only the fields that change; the card then has an Update button. No one is invited and no email goes out. Times are Toronto local time.", input_schema: { type: "object", properties: {
    title: { type: "string" }, date: { type: "string", description: "YYYY-MM-DD" }, start: { type: "string", description: "HH:MM, 24-hour" }, end: { type: "string", description: "HH:MM, 24-hour; omit to use duration_min" }, duration_min: { type: "number", description: "default 60" },
    location: { type: "string" }, notes: { type: "string" }, client_name: { type: "string" }, event_id: { type: "integer", description: "an event NRG Agent added earlier (the id from its card), to update it" }, existing_title: { type: "string", description: "to update an event NRG Agent added earlier when the id isn't known: words from its title" } }, additionalProperties: false } }
];
function agCalHm(v) { const m = /^(\d{1,2}):(\d{2})$/.exec(String(v || "").trim()); if (!m) return null; const h = parseInt(m[1], 10), mi = parseInt(m[2], 10); return h < 24 && mi < 60 ? String(h).padStart(2, "0") + ":" + m[2] : null; }
function agCalPlus(date, hm, minutes) { const d = new Date(date + "T" + hm + ":00Z"); d.setUTCMinutes(d.getUTCMinutes() + minutes); return d.toISOString().slice(0, 16).replace("T", " "); }
/* Validated event fields: { title, date, start, end ('YYYY-MM-DD HH:MM' local), location, notes } or { error }. */
function agCalFields(input, prev) {
  const base = prev || {}, has = !!(prev && prev.start_at && prev.end_at);
  const title = agClip(input.title, 200) || base.title || "";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(input.date || "") ? input.date : (base.start_at ? base.start_at.slice(0, 10) : null);
  const start = agCalHm(input.start) || (base.start_at ? base.start_at.slice(11, 16) : null);
  if (!title) return { error: "The event needs a title." };
  if (!date || !start) return { error: "The event needs a date (YYYY-MM-DD) and a start time (HH:MM)." };
  const end = agCalHm(input.end), startAt = date + " " + start;
  const keepEnd = has && !input.date && !input.start && !input.end && !input.duration_min;
  const baseDur = has ? Math.round((Date.parse(base.end_at.replace(" ", "T") + ":00Z") - Date.parse(base.start_at.replace(" ", "T") + ":00Z")) / 60000) : 0;
  let endAt;
  if (keepEnd) endAt = base.end_at;
  else if (end) { endAt = date + " " + end; if (endAt <= startAt) endAt = agCalPlus(date, end, 24 * 60); }
  else endAt = agCalPlus(date, start, Math.max(5, Math.min(24 * 60, Number(input.duration_min) || baseDur || 60)));
  return { title: title, start_at: startAt, end_at: endAt, location: input.location !== undefined ? agClip(input.location, 200) : (base.location || ""), notes: input.notes !== undefined ? agClip(input.notes, 2000) : (base.notes || "") };
}
async function agCalTool(env, user, input, cards) {
  await agCalEnsure(env);
  const tenant = user._tenant || await agTenantFor(env, user);
  let base = null;
  if (input.event_id) { base = await env.DB.prepare("SELECT * FROM ag_cal_events WHERE id = ? AND user_id = ?").bind(Number(input.event_id), user.id).first(); if (!base) return { error: "That event isn't one NRG Agent added for you, so it can't be changed from here." }; }
  else if (input.existing_title) { base = await env.DB.prepare("SELECT * FROM ag_cal_events WHERE user_id = ? AND status = 'active' AND title LIKE ? ORDER BY id DESC LIMIT 1").bind(user.id, "%" + agClip(input.existing_title, 120) + "%").first(); if (!base) return { error: "NRG Agent didn't add an event called that, so it can't change it from here; the agent can edit it in their calendar app." }; }
  const f = agCalFields(input, base);
  if (f.error) return { error: f.error };
  const prov = await agCalProviders(env, tenant, user);
  if (!prov.length && !base) return { error: "No calendar is connected for adding events. The agent can connect Outlook or Google under More.", reply_rule: "Say that in one sentence." };
  const c = input.client_name ? await agFindClient(env, user.id, input.client_name) : null;
  cards.push({ type: "event", event: Object.assign({}, f, { client: c ? c.name : null, client_id: c ? c.id : null, event_id: base ? base.id : null, provider: base ? base.provider : null }), providers: base ? [base.provider] : prov });
  return { ok: true, shown_to_agent: true, not_added_yet: true, reply_rule: "The event is on screen as a card with " + (base ? "an Update" : "an Add") + " button; nothing is on the calendar until the agent taps it. Say so in one short sentence." };
}
async function agCalProviders(env, tenant, user) {
  const out = [];
  try { if (await agConnectionGet(env, tenant, user, "microsoft")) out.push("outlook"); } catch (e) { /* not connected */ }
  try { const g = await agConnectionGet(env, tenant, user, "google"); if (agGoogleCalWriteReady(g)) out.push("google"); } catch (e) { /* not connected */ }
  return out;
}
function agCalBody(provider, f) {
  const dt = function(v) { return v.replace(" ", "T") + ":00"; };
  if (provider === "google") return { summary: f.title, location: f.location || undefined, description: f.notes || undefined, start: { dateTime: dt(f.start_at), timeZone: AG_TZ }, end: { dateTime: dt(f.end_at), timeZone: AG_TZ } };
  return { subject: f.title, location: { displayName: f.location || "" }, body: { contentType: "text", content: f.notes || "" }, start: { dateTime: dt(f.start_at), timeZone: AG_TZ }, end: { dateTime: dt(f.end_at), timeZone: AG_TZ } };
}
/* POST /api/calendar/events {provider, title, date, start, end|duration_min, location, notes, client_id}; POST /api/calendar/events/<id>/update {...}. */
async function agCalendarApi(request, env, user, path) {
  await agCalEnsure(env);
  if (request.method !== "POST") return agJson({ ok: false, error: "Not found." }, 404);
  const tenant = await agTenantFor(env, user);
  let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
  const up = path.match(/^\/api\/calendar\/events\/(\d+)\/update$/);
  if (path !== "/api/calendar/events" && !up) return agJson({ ok: false, error: "Not found." }, 404);
  const base = up ? await env.DB.prepare("SELECT * FROM ag_cal_events WHERE id = ? AND user_id = ?").bind(Number(up[1]), user.id).first() : null;
  if (up && !base) return agJson({ ok: false, error: "That event isn't one NRG Agent added for you." }, 404);
  const f = agCalFields(b, base);
  if (f.error) return agJson({ ok: false, error: f.error }, 400);
  const provider = base ? base.provider : (b.provider === "google" ? "google" : b.provider === "outlook" ? "outlook" : null);
  const prov = await agCalProviders(env, tenant, user);
  if (!provider || prov.indexOf(provider) < 0) return agJson({ ok: false, error: provider === "google" ? "Google Calendar isn't connected with permission to add events. Reconnect Google in More." : provider === "outlook" ? "Outlook isn't connected." : "Pick Outlook or Google." }, 400);
  let res;
  try {
    if (provider === "google") res = base ? await agGoogle(env, tenant, user, "/calendar/v3/calendars/primary/events/" + encodeURIComponent(base.ext_id) + "?sendUpdates=none", "PATCH", agCalBody("google", f)) : await agGoogle(env, tenant, user, "/calendar/v3/calendars/primary/events?sendUpdates=none", "POST", agCalBody("google", f));
    else res = base ? await agGraph(env, tenant, user, "/me/events/" + encodeURIComponent(base.ext_id), "PATCH", agCalBody("outlook", f)) : await agGraph(env, tenant, user, "/me/events", "POST", agCalBody("outlook", f));
  } catch (e) { return agJson({ ok: false, error: "The calendar didn't take it: " + agClip(String(e && e.message || e), 160) }, 502); }
  const now = agNow(), link = (res && (res.htmlLink || res.webLink)) || (base && base.link) || null;
  const clientId = b.client_id ? Number(b.client_id) || null : (base ? base.client_id : null);
  let id;
  if (base) { await env.DB.prepare("UPDATE ag_cal_events SET title = ?, start_at = ?, end_at = ?, location = ?, notes = ?, link = ?, updated_at = ? WHERE id = ?").bind(f.title, f.start_at, f.end_at, f.location || null, f.notes || null, link, now, base.id).run(); id = base.id; }
  else {
    const ext = String(res && res.id || "");
    if (!ext) return agJson({ ok: false, error: "The calendar didn't return the event." }, 502);
    const r = await env.DB.prepare("INSERT INTO ag_cal_events (tenant_id, user_id, provider, ext_id, title, start_at, end_at, location, notes, client_id, link, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(tenant.id, user.id, provider, ext, f.title, f.start_at, f.end_at, f.location || null, f.notes || null, clientId, link, "active", now, now).run();
    id = r.meta.last_row_id;
  }
  await agLog(env, user.id, base ? "calendar_updated" : "calendar_added", provider + " · " + f.start_at);
  return agJson({ ok: true, event_id: id, provider: provider, link: link, start_at: f.start_at, end_at: f.end_at, updated: !!base });
}
