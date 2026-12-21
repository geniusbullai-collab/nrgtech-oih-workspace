/* ---------- CASL unsubscribe on NRG Agent's own outgoing messages + PIPEDA "exportable any time" (2026-11-30, Tech; approved by Roozbeh 2026-11-30) ----------
   CLASSIFICATION (what gets the identification + unsubscribe line; agCaslClass):
     reply          a reply to an email or text the person sent (Outlook reply_to / SMS reply_to): exempt from s.6 entirely
                    (Electronic Commerce Protection Regulations SOR/2013-221 s.3(b): sent in response to a request or inquiry).
     inquiry_reply  the drafted first reply to a new web/portal lead (ag_approvals with lead_source, no ref_kind): same exemption.
     showings       messages built by b0_showings.js (ref_kind set): the seller report already carries its own identification and
                    unsubscribe link (/api/showings/unsubscribe); the feedback note to a co-op agent is an inquiry to a person engaged in a
                    commercial activity (CASL s.6(5)(b)) and carries its own "reply no thanks" opt-out. Left exactly as they are.
     internal       a teammate on the same NRG Agent account (same tenant): not a CEM to a client.
     cem            EVERYTHING ELSE sent as a new message: follow-ups, check-ins, market updates, newsletters, listing suggestions, and also
                    deal/transaction emails. Messages that only facilitate an agreed transaction (s.6(6)) are exempt from CONSENT but still
                    need the identification and unsubscribe mechanism (s.6(2)), and the app cannot tell the two apart reliably, so the default
                    is the line on every new email and text.
   The line is added at SEND time on the server (agMailSend / agSmsSend / Gmail), never put in the editable draft, so editing a draft can't
   remove it; a body that already carries this message's unsubscribe link is not given a second one.
   Opted out (agCaslOptedOut): the matching client's consent_type = 'none' (tenant-wide, by email or phone), or, for an address that is
   not a client, a row in ag_casl_optouts. A CEM to an opted-out person is refused (error code casl_opted_out); the agent may confirm it
   is only about a deal or showing that person agreed to (casl_ack), which is logged, and it still carries the line.
   D1 only (never KV). */
let agPrivReady = false;
async function agPrivEnsure(env) {
  if (agPrivReady) return;
  const stmts = [
    "CREATE TABLE IF NOT EXISTS ag_casl_links (id INTEGER PRIMARY KEY AUTOINCREMENT, tenant_id INTEGER NOT NULL, user_id INTEGER NOT NULL, addr TEXT NOT NULL, channel TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE (tenant_id, user_id, addr))",
    "CREATE TABLE IF NOT EXISTS ag_casl_optouts (id INTEGER PRIMARY KEY AUTOINCREMENT, tenant_id INTEGER NOT NULL, user_id INTEGER, addr TEXT NOT NULL, channel TEXT NOT NULL, via TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE (tenant_id, addr))"
  ];
  for (let i = 0; i < stmts.length; i++) await env.DB.prepare(stmts[i]).run();
  agPrivReady = true;
}
/* An address in one comparable form: lower-case email, or the last 10 digits of a phone. */
function agCaslAddr(channel, to) {
  if (channel === "sms") { const d = String(to || "").replace(/\D/g, ""); return d.length >= 10 ? d.slice(-10) : ""; }
  return String(to || "").trim().toLowerCase();
}
const AG_CASL_PHONE_SQL = "substr(replace(replace(replace(replace(replace(replace(phone, '-', ''), ' ', ''), '(', ''), ')', ''), '.', ''), '+', ''), -10)";
async function agCaslKey(env) {
  const src = String(env.AG_TOKEN_KEY || "").trim();
  if (!src) return null;
  const raw = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("nrg-agent-casl-v1|" + src)));
  return await crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
}
async function agCaslSig(env, id, addr) {
  const key = await agCaslKey(env); if (!key) return null;
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode("u:" + id + ":" + addr)));
  return Array.from(mac.slice(0, 12)).map(function(b) { return b.toString(16).padStart(2, "0"); }).join("");
}
/* The signed unsubscribe URL for (tenant, sender, address): one row per address, reused for every message. Null without AG_TOKEN_KEY. */
async function agCaslLink(env, tenant, user, channel, addr) {
  await agPrivEnsure(env);
  if (!addr || !env.AG_TOKEN_KEY) return null;
  await env.DB.prepare("INSERT OR IGNORE INTO ag_casl_links (tenant_id, user_id, addr, channel, created_at) VALUES (?,?,?,?,?)").bind(tenant.id, user.id, addr, channel, agNow()).run();
  const row = await env.DB.prepare("SELECT id FROM ag_casl_links WHERE tenant_id = ? AND user_id = ? AND addr = ?").bind(tenant.id, user.id, addr).first();
  if (!row) return null;
  return "https://" + AG_HOST + "/api/casl/unsubscribe?t=" + row.id.toString(36) + "." + (await agCaslSig(env, row.id, addr));
}
async function agCaslLinkRow(env, t) {
  const m = /^([0-9a-z]{1,10})\.([0-9a-f]{24})$/.exec(String(t || ""));
  if (!m) return null;
  const id = parseInt(m[1], 36);
  const row = await env.DB.prepare("SELECT * FROM ag_casl_links WHERE id = ?").bind(id).first();
  if (!row) return null;
  const want = await agCaslSig(env, row.id, row.addr);
  if (!want || want.length !== m[2].length) return null;
  let diff = 0; for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ m[2].charCodeAt(i);
  return diff === 0 ? row : null;
}
/* The client this address belongs to, across the tenant (the same rule as agTeamScope). */
async function agCaslClient(env, tenant, channel, addr) {
  if (!addr) return null;
  const scope = "(user_id = ? OR user_id IN (SELECT id FROM ag_users WHERE tenant_id = ?))";
  const direct = channel === "sms" ? await env.DB.prepare("SELECT id, name, consent_type, user_id FROM ag_clients WHERE " + scope + " AND phone IS NOT NULL AND " + AG_CASL_PHONE_SQL + " = ? ORDER BY CASE consent_type WHEN 'none' THEN 0 ELSE 1 END LIMIT 1").bind(tenant.owner_user_id || 0, tenant.id, addr).first()
    : await env.DB.prepare("SELECT id, name, consent_type, user_id FROM ag_clients WHERE " + scope + " AND lower(email) = ? ORDER BY CASE consent_type WHEN 'none' THEN 0 ELSE 1 END LIMIT 1").bind(tenant.owner_user_id || 0, tenant.id, addr).first();
  if (direct) return direct;
  /* QA part 8 #1: a merged-away email or phone still belongs to the survivor, so an opt-out survives a merge */
  try { return await env.DB.prepare("SELECT c.id, c.name, c.consent_type, c.user_id FROM ag_client_aliases a JOIN ag_clients c ON c.id = a.client_id WHERE a.kind = ? AND a.value = ? AND (c.user_id = ? OR c.user_id IN (SELECT id FROM ag_users WHERE tenant_id = ?)) ORDER BY CASE c.consent_type WHEN 'none' THEN 0 ELSE 1 END LIMIT 1").bind(channel === "sms" ? "phone" : "email", addr, tenant.owner_user_id || 0, tenant.id).first(); } catch (e) { return null; } /* no aliases table yet */
}
async function agCaslOptedOut(env, tenant, channel, addr) {
  await agPrivEnsure(env);
  const c = await agCaslClient(env, tenant, channel, addr);
  if (c && c.consent_type === "none") return { client: c };
  const o = await env.DB.prepare("SELECT via, created_at FROM ag_casl_optouts WHERE tenant_id = ? AND addr = ?").bind(tenant.id, addr).first();
  if (o && channel === "sms") return { optout: o, client: c || null }; /* a texted opt-out stands until the person texts START */
  if (c) return null; /* email: the client's own record is the truth (an agent can record new consent there) */
  return o ? { optout: o } : null;
}
/* Who the message is from (CASL s.6(2) + the Regulations s.2: name, the business it is sent for, a mailing address, and an email, phone or
   web address). The signature's own fields come first; the profile's brokerage address and phone fill the gaps. */
function agCaslIdentity(tenant, user, account, owner) {
  const sig = typeof agSigGet === "function" ? agSigGet(user) : { fields: {} }, f = sig.fields || {};
  const of = owner && owner.id !== user.id && typeof agSigGet === "function" ? (agSigGet(owner).fields || {}) : {}; /* QA 2: a teammate without an address uses the account owner's (same team office) */
  const name = agClip(user.name, 120) || agClip(user.email, 120);
  const business = [agClip(user.brokerage, 160), tenant && tenant.name && tenant.name !== user.brokerage && tenant.name !== user.name ? agClip(tenant.name, 120) : ""].filter(Boolean).join(", ");
  const address = agClip(f.address, 200) || agClip(user.brokerage_address, 300) || agClip(of.address, 200) || agClip(owner && owner.id !== user.id ? owner.brokerage_address : "", 300);
  const phone = agClip(f.phone, 40) || agClip(user.brokerage_phone, 40) || agClip(of.phone, 40) || agClip(owner && owner.id !== user.id ? owner.brokerage_phone : "", 40);
  return { name: name, first: String(name).split(/\s+/)[0], business: business, address: address, phone: phone, email: agClip(account || user.email, 200) };
}
function agCaslClass(o) {
  if (o.reply) return "reply";
  if (o.cls === "inquiry_reply" || o.cls === "showings" || o.cls === "internal") return o.cls;
  return "cem";
}
/* Decides and builds the line for one outgoing message. o: { channel: 'email'|'sms', to, reply, cls, ack, account, body }.
   Returns { ok, cem, html, text, url } or { error, code: 'casl_opted_out' }. */
async function agCaslPrepare(env, tenant, user, o) {
  await agPrivEnsure(env);
  const channel = o.channel === "sms" ? "sms" : "email", addr = agCaslAddr(channel, o.to);
  let cls = agCaslClass(o);
  if (cls === "cem" && channel === "email" && addr) {
    const mate = await env.DB.prepare("SELECT id FROM ag_users WHERE tenant_id = ? AND lower(email) = ?").bind(tenant.id, addr).first();
    if (mate) cls = "internal";
  }
  if (cls !== "cem") return { ok: true, cem: false, cls: cls, html: "", text: "" };
  const out = await agCaslOptedOut(env, tenant, channel, addr);
  if (out && !o.ack) {
    const who = out.client ? out.client.name : (channel === "sms" ? agPrettyPhone(o.to) || o.to : o.to);
    return { error: who + " has opted out of your " + (channel === "sms" ? "texts" : "emails") + " (CASL), so NRG Agent won't send this. If it's only about a deal or showing they agreed to, confirm and send it anyway.", code: "casl_opted_out" };
  }
  const owner = tenant.owner_user_id && tenant.owner_user_id !== user.id ? await env.DB.prepare("SELECT id, name, email, sig_json, brokerage_address, brokerage_phone FROM ag_users WHERE id = ?").bind(tenant.owner_user_id).first() : null;
  const id = agCaslIdentity(tenant, user, o.account, owner);
  if (!id.address) { /* QA 2: CASL needs a mailing address on every CEM; nothing goes out without one */
    await agLog(env, user.id, "casl_no_address", "CEM refused: no mailing address in the signature or profile (sender or account owner)");
    return { error: "Add your mailing address first: More → Your profile → Brokerage address (or the address in your email signature). Canadian anti-spam law (CASL) requires it on every marketing " + (channel === "sms" ? "text" : "email") + ", so NRG Agent won't send this until it's there.", code: "casl_no_address" };
  }
  if (out && o.ack) await agLog(env, user.id, "casl_override", channel + " to an opted-out address, confirmed as transactional");
  const url = await agCaslLink(env, tenant, user, channel, addr);
  if (channel === "sms") {
    const b = String(o.body || ""), hasStop = /reply stop to opt out/i.test(b), hasUrl = !!url && b.indexOf(url) >= 0; /* QA 4: only the STOP phrase is never doubled; identification is always added */
    return { ok: true, cem: true, cls: cls, html: "", text: "\n\n" + id.name + (id.business ? ", " + id.business : "") + "." + (hasStop ? "" : " Reply STOP to opt out.") + (url && !hasUrl ? " " + url : ""), url: url };
  }
  if (url && String(o.body || "").indexOf(url) >= 0) return { ok: true, cem: true, cls: cls, html: "", text: "", url: url };
  const bits = [agEsc(id.name) + (id.business ? ", " + agEsc(id.business) : "")];
  if (id.address) bits.push(agEsc(id.address));
  bits.push("<a href=\"mailto:" + agEsc(id.email) + "\" style=\"color:#6e6e73;\">" + agEsc(id.email) + "</a>" + (id.phone ? " &middot; " + agEsc(id.phone) : ""));
  const html = "<p style=\"margin:22px 0 0 0;font-family:-apple-system,Segoe UI,Arial,sans-serif;font-size:11.5px;line-height:1.5;color:#6e6e73;\" data-casl=\"1\">This email is from " + bits.join(" &middot; ") + ". " +
    (url ? "Don't want emails like this? <a href=\"" + agEsc(url) + "\" style=\"color:#6e6e73;text-decoration:underline;\">Unsubscribe</a>." : "To stop these emails, reply \"unsubscribe\".") + "</p>";
  return { ok: true, cem: true, cls: cls, html: html, text: "", url: url };
}
/* Records an opt-out: the link's address goes on the tenant's opt-out list, every matching client across the tenant gets consent 'none',
   the sender gets a to-do and a push. Safe to repeat. */
async function agCaslRecordOptOut(env, tenantId, userId, channel, addr, via, opts) {
  opts = opts || {};
  await agPrivEnsure(env);
  const now = agNow(), tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(tenantId).first();
  if (!tenant || !addr) return { ok: false };
  const ins = await env.DB.prepare("INSERT OR IGNORE INTO ag_casl_optouts (tenant_id, user_id, addr, channel, via, created_at) VALUES (?,?,?,?,?,?)").bind(tenantId, userId || null, addr, channel, via, now).run();
  const fresh = !!(ins && ins.meta && ins.meta.changes === 1);
  const note = (channel === "sms" ? "Replied STOP to a text" : "Unsubscribed with the link in an email") + " on " + now.slice(0, 10) + " (CASL: no marketing messages)";
  const scope = "(user_id = ? OR user_id IN (SELECT id FROM ag_users WHERE tenant_id = ?))";
  const match = channel === "sms" ? "phone IS NOT NULL AND " + AG_CASL_PHONE_SQL + " = ?" : "lower(email) = ?";
  const clients = ((await env.DB.prepare("SELECT id, name, user_id, consent_type FROM ag_clients WHERE " + scope + " AND " + match).bind(tenant.owner_user_id || 0, tenantId, addr).all()).results) || [];
  try { (((await env.DB.prepare("SELECT c.id, c.name, c.user_id, c.consent_type FROM ag_client_aliases a JOIN ag_clients c ON c.id = a.client_id WHERE a.kind = ? AND a.value = ? AND (c.user_id = ? OR c.user_id IN (SELECT id FROM ag_users WHERE tenant_id = ?))").bind(channel === "sms" ? "phone" : "email", addr, tenant.owner_user_id || 0, tenantId).all()).results) || []).forEach(function(r) { if (!clients.some(function(x) { return x.id === r.id; })) clients.push(r); }); } catch (e) { /* no aliases table yet */ } /* an opt-out from a merged-away address reaches the survivor */
  for (let i = 0; i < clients.length && !opts.smsOnly; i++) { /* SMS-only keywords leave email consent alone; the opt-out row blocks texts */
    if (clients[i].consent_type === "none" && !fresh) continue;
    await env.DB.prepare("UPDATE ag_clients SET consent_type = 'none', consent_note = ?, consent_at = ?, updated_at = ? WHERE id = ?").bind(note, now, now, clients[i].id).run();
  }
  if (fresh && userId) {
    const who = clients[0] ? clients[0].name : (channel === "sms" ? agPrettyPhone("+1" + addr) : addr);
    await env.DB.prepare("INSERT INTO ag_tasks (user_id, title, notes, due_date, client_id, status, source, created_at) VALUES (?,?,?,?,?,?,?,?)")
      .bind(userId, who + " opted out of your " + (channel === "sms" ? "texts" : "emails"), opts.smsOnly ? "They replied with a one-word opt-out to a text. NRG Agent won't text them again; their email consent is unchanged." : "NRG Agent recorded it (CASL) and won't send them marketing. A message only about a deal or showing they agreed to still needs your OK.", now.slice(0, 10), clients[0] ? clients[0].id : null, "open", "casl", now).run();
    try { await agPushUser(env, userId, { title: who + " opted out", body: "They won't get marketing " + (channel === "sms" ? "texts" : "emails") + " from NRG Agent.", url: "/?tab=today", tag: "casl-" + addr.slice(-6), ttl: 3600 }); } catch (e) { /* the to-do is the record */ }
    await agLog(env, userId, "casl_optout", channel + " via " + via);
  }
  return { ok: true, fresh: fresh, clients: clients.length };
}
/* Public unsubscribe page (pre-auth). GET shows a confirm button (link scanners never unsubscribe anyone), POST records it. */
async function agCaslUnsubscribe(request, env, url) {
  await agPrivEnsure(env);
  const post = request.method === "POST";
  let t = String(url.searchParams.get("t") || "");
  if (post) {
    const origin = request.headers.get("origin");
    if (origin && origin !== url.origin && origin !== "null") t = "";
    else { try { const fd = await request.formData(); t = String(fd.get("t") || t); } catch (e) { /* the query string token stands */ } }
  }
  const page = function(msg, idHtml, form, status) { return new Response("<!doctype html><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"robots\" content=\"noindex\"><title>Unsubscribe</title><body style=\"font-family:-apple-system,Segoe UI,Arial,sans-serif;max-width:520px;margin:48px auto;padding:0 16px;color:#13131a\">" + (idHtml || "") + "<p>" + msg + "</p>" + (form || "") + "</body>", { status: status || 200, headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store", "X-Robots-Tag": "noindex" } }); };
  const L = await agCaslLinkRow(env, t);
  if (!L) return page("This link no longer works. To stop the messages, reply \"unsubscribe\" (or STOP to a text) and the sender will take you off.", "", "", 404);
  const user = await env.DB.prepare("SELECT * FROM ag_users WHERE id = ?").bind(L.user_id).first();
  const tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(L.tenant_id).first();
  if (!user || !tenant) return page("This link no longer works.", "", "", 404);
  const owner = tenant.owner_user_id && tenant.owner_user_id !== user.id ? await env.DB.prepare("SELECT id, name, email, sig_json, brokerage_address, brokerage_phone FROM ag_users WHERE id = ?").bind(tenant.owner_user_id).first() : null;
  const id = agCaslIdentity(tenant, user, null, owner);
  const idHtml = "<p><strong>" + agEsc(id.name) + "</strong>" + (id.business ? "<br>" + agEsc(id.business) : "") + (id.address ? "<br>" + agEsc(id.address) : "") + "<br>" + agEsc(id.email) + (id.phone ? " &middot; " + agEsc(id.phone) : "") + "</p>";
  const what = L.channel === "sms" ? "texts" : "emails";
  if (!post) return page("Stop marketing " + what + " from " + agEsc(id.first) + " sent through NRG Agent?", idHtml, "<form method=\"post\" action=\"/api/casl/unsubscribe\"><input type=\"hidden\" name=\"t\" value=\"" + agEsc(t) + "\"><button type=\"submit\" style=\"font:inherit;padding:10px 18px;border-radius:8px;border:1px solid #13131a;background:#13131a;color:#fff;cursor:pointer\">Unsubscribe</button></form>");
  await agCaslRecordOptOut(env, L.tenant_id, L.user_id, L.channel, L.addr, "link");
  return page("Done. You won't get marketing " + what + " from " + agEsc(id.first) + " through NRG Agent. Messages about a purchase or sale you're part of may still come.", idHtml);
}
/* Inbound text: STOP-type keywords record the opt-out (Twilio also blocks further texts to that number on its side). START only notes it. */
const AG_CASL_STOP_RE = /^\s*(stop|stopall|stop all|unsubscribe|optout|opt out|opt-out)\s*[.!]*\s*$/i;
const AG_CASL_SMSONLY_RE = /^\s*(cancel|end|quit|arret|arrêt)\s*[.!]*\s*$/i; /* QA 8: one-word CANCEL/END stop texts only (Twilio's keywords), never email */
const AG_CASL_START_RE = /^\s*(start|unstop)\s*[.!]*\s*$/i;
async function agCaslSmsKeyword(env, tenantId, userId, from, body) {
  if (typeof agCaslFrStop === "function" && agCaslFrStop(body)) { await agCaslRecordOptOut(env, tenantId, userId, "sms", agCaslAddr("sms", from), "stop_fr"); return "stop_fr"; } /* ONBOARD-B8: French opt-out words count like STOP */
  if (AG_CASL_STOP_RE.test(String(body || ""))) { await agCaslRecordOptOut(env, tenantId, userId, "sms", agCaslAddr("sms", from), "stop"); return "stop"; }
  if (AG_CASL_SMSONLY_RE.test(String(body || ""))) { await agCaslRecordOptOut(env, tenantId, userId, "sms", agCaslAddr("sms", from), "sms_keyword", { smsOnly: true }); return "sms_only"; }
  if (AG_CASL_START_RE.test(String(body || ""))) {
    await agPrivEnsure(env);
    const addr = agCaslAddr("sms", from), o = await env.DB.prepare("SELECT id, via FROM ag_casl_optouts WHERE tenant_id = ? AND addr = ?").bind(tenantId, addr).first();
    if (o && o.via === "sms_keyword") { await env.DB.prepare("DELETE FROM ag_casl_optouts WHERE id = ?").bind(o.id).run(); return "start"; } /* a one-word CANCEL/END undone by START */
    if (o && userId) await env.DB.prepare("INSERT INTO ag_tasks (user_id, title, notes, due_date, status, source, created_at) VALUES (?,?,?,?,?,?,?)").bind(userId, agPrettyPhone("+1" + addr) + " texted START", "They opted out earlier. Twilio lets texts through again; NRG Agent keeps them opted out until you record their consent on the client.", agNow().slice(0, 10), "open", "casl", agNow()).run();
    return "start";
  }
  return null;
}

/* ---------- PIPEDA export (More → Your data → Export): ZIP of CSV + JSON + document files ----------
   Owner = the whole tenant (every user on the account); a member = their own rows only. The scope comes from the session alone: the
   route takes no ids, so no other tenant's rows can be asked for. Credentials, sessions and tokens are never exported.
   Rate limit (D1 ag_events): 10 per 10 minutes and 50 a day per user (journey reruns stay under it). Files: up to AG_EXPORT_FILE_CAP bytes; the rest listed with a note. */
const AG_EXPORT_FILE_CAP = 20 * 1024 * 1024;
async function agExportRateOk(env, user) {
  const ten = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_events WHERE user_id = ? AND type = 'account_exported' AND created_at >= ?").bind(user.id, new Date(Date.now() - 10 * 60 * 1000).toISOString()).first();
  const day = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_events WHERE user_id = ? AND type = 'account_exported' AND created_at >= ?").bind(user.id, new Date(Date.now() - 86400 * 1000).toISOString()).first();
  return !((ten && ten.c >= 10) || (day && day.c >= 50));
}
function agCsv(rows) {
  if (!rows.length) return "";
  const cols = []; rows.forEach(function(r) { Object.keys(r).forEach(function(k) { if (cols.indexOf(k) < 0) cols.push(k); }); });
  const cell = function(v) { if (v === null || v === undefined) return ""; let s = typeof v === "object" ? JSON.stringify(v) : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\r\n]/.test(s) ? "\"" + s.replace(/"/g, "\"\"") + "\"" : s; };
  return "﻿" + cols.join(",") + "\r\n" + rows.map(function(r) { return cols.map(function(k) { return cell(r[k]); }).join(","); }).join("\r\n") + "\r\n";
}
async function agExportData(env, user, tenant) {
  const owner = agIsOwner(tenant, user);
  const uids = owner ? ((((await env.DB.prepare("SELECT id FROM ag_users WHERE tenant_id = ? OR id = ?").bind(tenant.id, user.id).all()).results) || []).map(function(r) { return r.id; })) : [user.id];
  const ph = uids.map(function() { return "?"; }).join(",");
  const rows = async function(sql, extra) { try { const st = env.DB.prepare(sql); return ((await st.bind.apply(st, uids.concat(extra || [])).all()).results) || []; } catch (e) { return []; } };
  const out = {
    users: await rows("SELECT id, email, name, role, segment, brokerage, brokerage_legal, brokerage_address, brokerage_phone, reco_number, created_at, last_seen_at FROM ag_users WHERE id IN (" + ph + ") ORDER BY id"),
    clients: await rows("SELECT * FROM ag_clients WHERE user_id IN (" + ph + ") ORDER BY id"),
    deals: await rows("SELECT * FROM ag_deals WHERE user_id IN (" + ph + ") ORDER BY id"),
    deal_parties: await rows("SELECT p.* FROM ag_deal_parties p JOIN ag_deals d ON d.id = p.deal_id WHERE d.user_id IN (" + ph + ") ORDER BY p.id"),
    tasks: await rows("SELECT * FROM ag_tasks WHERE user_id IN (" + ph + ") ORDER BY id"),
    notes: await rows("SELECT id, user_id, client_id, text, created_at FROM ag_notes WHERE user_id IN (" + ph + ") ORDER BY id"),
    messages_and_drafts: await rows("SELECT id, user_id, kind, to_addr, subject, body, context, client_id, lead_source, status, auto, sent_at, created_at, updated_at FROM ag_approvals WHERE user_id IN (" + ph + ") ORDER BY id"),
    texts: await rows("SELECT id, user_id, client_id, direction, from_number, to_number, body, status, created_at FROM ag_sms WHERE user_id IN (" + ph + ") ORDER BY created_at"),
    inbox_triage: await rows("SELECT id, user_id, received_at, from_name, from_email, subject, preview, urgency, status FROM ag_mail WHERE user_id IN (" + ph + ") ORDER BY received_at"),
    chat: await rows("SELECT id, user_id, role, text, created_at FROM ag_messages WHERE user_id IN (" + ph + ") ORDER BY id"),
    memory: await rows("SELECT id, user_id, text, created_at FROM ag_memory WHERE user_id IN (" + ph + ") ORDER BY id"),
    listing_alerts: await rows("SELECT * FROM ag_listing_alerts WHERE user_id IN (" + ph + ") ORDER BY id"),
    seller_listings: await rows("SELECT * FROM ag_seller_listings WHERE user_id IN (" + ph + ") ORDER BY id"),
    showings: await rows("SELECT * FROM ag_showings WHERE user_id IN (" + ph + ") ORDER BY id"),
    showing_agents: await rows("SELECT * FROM ag_showing_agents WHERE user_id IN (" + ph + ") ORDER BY id"),
    seller_reports: await rows("SELECT * FROM ag_seller_reports WHERE user_id IN (" + ph + ") ORDER BY id"),
    forms: await rows("SELECT id, user_id, deal_id, form_type, title, source, document_id, esign_status, sent_at, completed_at, created_at FROM ag_forms WHERE user_id IN (" + ph + ") ORDER BY id"),
    documents: await rows("SELECT id, user_id, client_id, kind, title, format, size, created_at, key FROM ag_documents WHERE user_id IN (" + ph + ") ORDER BY id"),
    library: owner ? await rows("SELECT id, user_id, title, name, type, size, category, created_at FROM ag_library WHERE user_id IN (" + ph + ") ORDER BY id") : [],
    whatsapp: await rows("SELECT id, user_id, client_id, direction, from_number, to_number, body, template, status, created_at FROM ag_wa WHERE user_id IN (" + ph + ") ORDER BY created_at"), /* part 7 */
    calendar_events: await rows("SELECT * FROM ag_cal_events WHERE user_id IN (" + ph + ") ORDER BY id"),
    casl_optouts: []
  };
  if (owner) { try { out.casl_optouts = ((await env.DB.prepare("SELECT addr, channel, via, created_at FROM ag_casl_optouts WHERE tenant_id = ? ORDER BY id").bind(tenant.id).all()).results) || []; } catch (e) { out.casl_optouts = []; } }
  return { scope: owner ? "account" : "user", owner: owner, uids: uids, tables: out };
}
const AG_EXPORT_DENY_RE = /token|secret|cred|password|passcode|_enc$|hash|api_key|apikey|access_json|session/i; /* QA 7: never export a column that can act as a key (e.g. ag_seller_listings.unsub_token) */
function agExportClean(rows) { return rows.map(function(r) { const x = {}; Object.keys(r).forEach(function(k) { if (!AG_EXPORT_DENY_RE.test(k)) x[k] = r[k]; }); return x; }); }
async function agExportZip(env, user, tenant) {
  const d = await agExportData(env, user, tenant), t = d.tables, entries = [], skipped = [];
  let bytes = 0;
  const docs = t.documents.map(function(r) { const x = Object.assign({}, r); delete x.key; return x; });
  if (env.FILES) {
    for (let i = 0; i < t.documents.length; i++) {
      const r = t.documents[i], name = "documents/" + r.id + "-" + (typeof agDocFileName === "function" ? agDocFileName(r.title, r.format) : String(r.id) + "." + r.format);
      if (bytes + (Number(r.size) || 0) > AG_EXPORT_FILE_CAP) { skipped.push(name); continue; } /* cheap pre-check on the stored size */
      try { const obj = await env.FILES.get(r.key); if (!obj) { skipped.push(name + " (missing)"); continue; } const b = new Uint8Array(await obj.arrayBuffer()); if (bytes + b.length > AG_EXPORT_FILE_CAP) { skipped.push(name); continue; } bytes += b.length; entries.push({ name: name, data: b }); } catch (e) { skipped.push(name + " (unreadable)"); } /* QA 7: the cap is checked on the real bytes */
    }
  }
  t.documents = docs;
  Object.keys(t).forEach(function(k) { t[k] = agExportClean(t[k]); });
  const counts = {};
  Object.keys(t).forEach(function(k) { counts[k] = t[k].length; if (t[k].length) entries.push({ name: k + ".csv", data: agCsv(t[k]) }); });
  const meta = { exported_at: agNow(), format: "NRG Agent export v2", scope: d.scope === "account" ? "whole account (owner)" : "your own records", account: { id: tenant.id, name: tenant.name }, exported_by: user.email, counts: counts, document_files: entries.filter(function(e) { return e.name.indexOf("documents/") === 0; }).length, files_not_included: skipped };
  entries.unshift({ name: "data.json", data: JSON.stringify(Object.assign({}, meta, { tables: t }), null, 2) });
  entries.unshift({ name: "README.txt", data: "NRG Agent data export\r\n\r\nExported " + meta.exported_at + " by " + user.email + " (" + meta.scope + ").\r\nEach table is a CSV file (UTF-8, opens in Excel or Numbers); data.json has everything in one file.\r\nDocuments NRG Agent made for you are in the documents folder" + (skipped.length ? "; " + skipped.length + " were too large to include here (download them from Documents in the app): " + skipped.join(", ") : "") + ".\r\nPasswords, sign-in tokens and connection keys are never exported.\r\n" });
  return { zip: await agZip(entries), meta: meta };
}
async function agExportApi(request, env, user, tenant, url) {
  await agPrivEnsure(env);
  if (!(await agExportRateOk(env, user))) return agJson({ ok: false, error: "That's a lot of exports in a short time. Try again in ten minutes." }, 429);
  const fmt = url.searchParams.get("format");
  if (fmt !== "zip") return null; /* the JSON export (agAccountExport) answers as before */
  const r = await agExportZip(env, user, tenant);
  await agLog(env, user.id, "account_exported", "zip · " + r.meta.scope + " · " + r.meta.counts.clients + " clients · " + r.meta.document_files + " files");
  return new Response(r.zip, { headers: { "content-type": "application/zip", "content-disposition": "attachment; filename=\"nrg-agent-export-" + agNow().slice(0, 10) + ".zip\"", "cache-control": "no-store" } });
}
/* ---------- SMS webhook guard (2026-11-30, ahead of WhatsApp, part 7) ----------
   (1) Twilio may post an inbound WhatsApp message to the number's SMS webhook while the WhatsApp sender has no webhook of its own
   (UNVERIFIED). Its From/To start with "whatsapp:"; agE164 would strip that and file it as a text, and a reply would go out as SMS.
   It is never filed as a text: until the WhatsApp handler ships (part 7) it is logged and dropped.
   (2) Meta's sender-registration verification code may arrive as an SMS: it never creates a client or a Today item. Only the sender is
   logged (never the code); the code is readable in Twilio's Messaging logs. */
const AG_SMS_VERIFY_BRAND = /\b(whatsapp|facebook|meta)\b/i;
const AG_SMS_VERIFY_PHRASE = /\b(verification|registration|confirmation|security|login) code\b|\bcode is\b|\bcode:\s|\bis your (whatsapp|facebook|meta)\b|\bdon't share (this|the) code\b|\bdo not share (this|the) code\b/i;
/* QA 1: every run of digits (with the separators a phone number uses) counts; a code is one run of 4-8 digits, nothing else numeric. */
function agSmsDigitRuns(b) { return (String(b).match(/\d(?:[\d\s().+-]*\d)?/g) || []).map(function(r) { return r.replace(/\D/g, "").length; }); }
function agSmsInboundKind(form) {
  const f = String(form.get("From") || ""), t = String(form.get("To") || ""), b = String(form.get("Body") || "");
  if (/^whatsapp:/i.test(f) || /^whatsapp:/i.test(t)) return "whatsapp";
  const runs = agSmsDigitRuns(b);
  if (b.length <= 320 && AG_SMS_VERIFY_BRAND.test(b) && AG_SMS_VERIFY_PHRASE.test(b) && runs.length === 1 && runs[0] >= 4 && runs[0] <= 8) return "verification"; /* when unsure it is filed as a normal text */
  return null;
}
async function agSmsInboundGuard(request, env, url, form) {
  const kind = agSmsInboundKind(form);
  if (!kind) return null;
  const empty = new Response("<?xml version=\"1.0\" encoding=\"UTF-8\"?><Response></Response>", { headers: { "content-type": "text/xml" } });
  if (kind === "whatsapp" && typeof agWaInbound === "function") return await agWaInbound(request, env, url, form, { verified: true }); /* part 7: filed as WhatsApp, never as a text; the SMS route already checked the signature */
  await agLog(env, null, kind === "whatsapp" ? "whatsapp_on_sms_webhook" : "sms_verification_code", "from " + agClip(String(form.get("From") || ""), 40) + " to " + agClip(String(form.get("To") || ""), 40) + (kind === "whatsapp" ? " (not filed as a text; no WhatsApp handler yet)" : " (code not logged; see Twilio Messaging logs)"));
  return empty;
}
