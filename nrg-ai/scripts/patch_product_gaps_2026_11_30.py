#!/usr/bin/env python3
"""Product gaps bundle (2026-11-30, Tech): CASL unsubscribe, PIPEDA export, Gmail send, calendar events, Google revoke.
New modules src/b0_google.js + src/b0_privacy.js (spliced by patch_b0_agent.py). This script applies the small hooks they need
in src/b0_agent_app.js and src/b0_agent_client.js. Re-runnable: each hook is applied once (skipped when its marker is present);
an anchor that is missing or not unique stops the script without writing anything. Run patch_b0_agent.py afterwards."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP, CLI = os.path.join(ROOT, "src", "b0_agent_app.js"), os.path.join(ROOT, "src", "b0_agent_client.js")
files = {APP: open(APP, encoding="utf-8").read(), CLI: open(CLI, encoding="utf-8").read()}
done = []
def hook(path, label, marker, old, new):
    s = files[path]
    if marker in s: return
    n = s.count(old)
    if n != 1: sys.exit("anchor for %s found %d times; nothing written" % (label, n))
    files[path] = s.replace(old, new, 1); done.append(label)

# ---------- b0_agent_app.js ----------
hook(APP, "H1 Google label", "Google Calendar and Gmail sending",
  '{ kind: "google", label: "Google Calendar and Drive", scope: "user", stage: "next" },',
  '{ kind: "google", label: "Google Calendar and Gmail sending", scope: "user", stage: "next" }, /* no Drive scope (2026-11-30, part 5c) */')
hook(APP, "H2 Google reconnect text", "const gText = ",
  '  const msText = def.kind === "microsoft" && row ?',
  '  const gText = def.kind === "google" && row ? row.account + (typeof agGoogleNeedsReconnect === "function" && agGoogleNeedsReconnect(row) ? " · reconnect to enable Gmail sending" : " · calendar and Gmail sending") : null; /* parts 4-5: granted scopes differ -> More shows Reconnect */\n  const msText = def.kind === "microsoft" && row ?')
hook(APP, "H2b Google text in account", 'def.kind === "google" ? gText : def.kind === "microsoft" ? msText',
  'def.kind === "microsoft" ? msText : def.kind === "mailchimp" ? mcText :',
  'def.kind === "google" ? gText : def.kind === "microsoft" ? msText : def.kind === "mailchimp" ? mcText :')
hook(APP, "H3 Google scopes", "AG_GOOGLE_CAL_SCOPE + \" \" + AG_GOOGLE_GMAIL_SCOPE",
  'scopes: "openid email https://www.googleapis.com/auth/calendar.events" };',
  'scopes: "openid email https://www.googleapis.com/auth/calendar.events.owned https://www.googleapis.com/auth/gmail.send" }; /* = "openid email " + AG_GOOGLE_CAL_SCOPE + " " + AG_GOOGLE_GMAIL_SCOPE (b0_google.js); 2026-11-30 parts 4-5 */')
hook(APP, "H4 revoke on disconnect", "agGoogleRevoke(env, tenant, user)",
  '  if (m[2] === "disconnect") return agJson({ ok: await agConnectionDisconnect(env, tenant, user, m[1]) });',
  '  if (m[2] === "disconnect" && m[1] === "google" && typeof agGoogleRevoke === "function") { try { await agGoogleRevoke(env, tenant, user); } catch (e) { /* tokens are deleted below either way */ } } /* part 5d */\n  if (m[2] === "disconnect") return agJson({ ok: await agConnectionDisconnect(env, tenant, user, m[1]) });')
hook(APP, "H5 mail_via setting", "mail_via: s.mail_via",
  'evening_wrap: s.evening_wrap !== false, setup_hidden: s.setup_hidden === true };',
  'evening_wrap: s.evening_wrap !== false, setup_hidden: s.setup_hidden === true, mail_via: s.mail_via === "gmail" ? "gmail" : "outlook" }; /* part 4: Outlook unless the agent picks Gmail */')
hook(APP, "H6 save mail_via", "cur.mail_via = b.mail_via",
  '    if (typeof b.evening_wrap === "boolean") cur.evening_wrap = b.evening_wrap;\n',
  '    if (typeof b.evening_wrap === "boolean") cur.evening_wrap = b.evening_wrap;\n    if (b.mail_via === "gmail" || b.mail_via === "outlook") cur.mail_via = b.mail_via;\n')
hook(APP, "H7 approval CASL class", "casl_class: a.ref_kind",
  '''r = await agMailSend(env, tenant, user, { to: a.to_addr, subject: a.subject || "Thanks for reaching out", body: a.body, attach: att }); }
    else r = await agSmsSend(env, tenant, user, { to: a.to_addr, body: a.body });''',
  '''r = await agMailSend(env, tenant, user, { to: a.to_addr, subject: a.subject || "Thanks for reaching out", body: a.body, attach: att, casl_class: a.ref_kind ? "showings" : a.lead_source ? "inquiry_reply" : null, auto: !!auto }); }
    else r = await agSmsSend(env, tenant, user, { to: a.to_addr, body: a.body, casl_class: a.ref_kind ? "showings" : a.lead_source ? "inquiry_reply" : null }); /* CASL class (b0_privacy.js) */''')
hook(APP, "H8 mail send CASL + Gmail", "agCaslPrepare(env, tenant, user, { channel: \"email\"",
  '''  if (!agEmailOk(to)) return { error: "Add the recipient's email address first." };
  await agGraph(env, tenant, user, "/me/sendMail", "POST", { message: Object.assign({ subject: subject, body: { contentType: "HTML", content: agMailHtml(tenant, user, body) }, toRecipients: [{ emailAddress: { address: to } }] }, files.attachments.length ? { attachments: files.attachments } : {}), saveToSentItems: true });''',
  '''  if (!agEmailOk(to)) return { error: "Add the recipient's email address first." };
  /* parts 1 + 4 (2026-11-30): the CASL identification + unsubscribe line is added here, at send time, and Gmail sends when it is the agent's mail route */
  let via = typeof agMailVia === "function" ? await agMailVia(env, tenant, user) : { via: "outlook" };
  if (input.auto && via.via === "gmail") { if (!via.outlook) return { error: "Automatic sends go through Outlook only; Gmail sends after a Send tap. Tap Send on Today to send this one.", code: "gmail_tap_only" }; via = Object.assign({}, via, { via: "outlook" }); } /* QA 3: autopilot + showings auto-send never use Gmail (privacy copy: tap only) */
  const casl = typeof agCaslPrepare === "function" ? await agCaslPrepare(env, tenant, user, { channel: "email", to: to, reply: false, cls: input.casl_class || null, ack: input.casl_ack === true, account: via.account, body: body }) : { html: "" };
  if (casl.error) return { error: casl.error, code: casl.code };
  if (!via.via && via.google) return { error: "Gmail sending isn't on your Google connection yet. Reconnect Google in More to turn it on." };
  if (via.via === "gmail") {
    await agGmailSend(env, tenant, user, { to: to, subject: subject, html: agMailHtml(tenant, user, body) + casl.html, attachments: files.attachments });
    await env.DB.prepare("UPDATE ag_clients SET last_contact_at = ?, updated_at = ? WHERE user_id = ? AND lower(email) = ?").bind(agNow(), agNow(), user.id, to.toLowerCase()).run();
    await agLog(env, user.id, "mail_sent", "gmail new to " + to + (casl.cem ? " (casl line)" : ""));
    return { ok: true, to: to, replied: false, via: "gmail" };
  }
  await agGraph(env, tenant, user, "/me/sendMail", "POST", { message: Object.assign({ subject: subject, body: { contentType: "HTML", content: agMailHtml(tenant, user, body) + casl.html }, toRecipients: [{ emailAddress: { address: to } }] }, files.attachments.length ? { attachments: files.attachments } : {}), saveToSentItems: true });''')
hook(APP, "H9 mail api CASL class + code", "b.casl_class = null;",
  '''    let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
    try {
      if (b.replaces_approval_id && typeof agShowReworkCheck === "function")''',
  '''    let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
    b.casl_class = null; b.casl_ack = b.casl_ack === true; /* the class is never taken from the browser; a reworked lead reply or showings draft keeps its own */
    if (b.replaces_approval_id) { const ra = await env.DB.prepare("SELECT ref_kind, lead_source FROM ag_approvals WHERE id = ? AND user_id = ?").bind(Number(b.replaces_approval_id) || 0, user.id).first(); if (ra) b.casl_class = ra.ref_kind ? "showings" : ra.lead_source ? "inquiry_reply" : null; }
    try {
      if (b.replaces_approval_id && typeof agShowReworkCheck === "function")''')
hook(APP, "H9b mail api code passthrough", "return agJson(r.error ? { ok: false, error: r.error, code: r.code || undefined } : r, r.error ? 400 : 200);\n    }",
  '''      return agJson(r.error ? { ok: false, error: r.error } : r, r.error ? 400 : 200);
    }
    catch (e) { return agJson({ ok: false, error: "Couldn't send: "''',
  '''      return agJson(r.error ? { ok: false, error: r.error, code: r.code || undefined } : r, r.error ? 400 : 200);
    }
    catch (e) { return agJson({ ok: false, error: "Couldn't send: "''')
hook(APP, "H10 SMS CASL", "agCaslPrepare(env, tenant, user, { channel: \"sms\"",
  '''  if (client && client.consent_type === "none") return { error: "This person's consent is recorded as none, so NRG Agent won't text them (CASL)." };
  const r = await agTwilioCall(env, "/Messages.json", { From: conn.account, To: to, Body: body });''',
  '''  if (client && client.consent_type === "none") return { error: "This person's consent is recorded as none, so NRG Agent won't text them (CASL)." };
  if (!replyTo && typeof agCaslPrepare === "function") { /* part 1: sender + "Reply STOP to opt out" on every new text that isn't a lead's first reply */
    const casl = await agCaslPrepare(env, tenant, user, { channel: "sms", to: to, reply: false, cls: input.casl_class || null, ack: false, body: body });
    if (casl.error) return { error: casl.error, code: casl.code };
    if (casl.text) body = agClip(body, 1600 - casl.text.length) + casl.text;
  }
  const r = await agTwilioCall(env, "/Messages.json", { From: conn.account, To: to, Body: body });''')
hook(APP, "H10b SMS body is reassigned", "let body = agClip(input.body, 1600); /* H10",
  '''  const body = agClip(input.body, 1600);''',
  '''  let body = agClip(input.body, 1600); /* H10: the CASL line is appended */''')
hook(APP, "H11 SMS api code passthrough", "b.casl_class = null; const r = await agSmsSend",
  '''    try { const r = await agSmsSend(env, tenant, user, b); return agJson(r.error ? { ok: false, error: r.error } : r, r.error ? 400 : 200); }''',
  '''    try { b.casl_class = null; const r = await agSmsSend(env, tenant, user, b); return agJson(r.error ? { ok: false, error: r.error, code: r.code || undefined } : r, r.error ? 400 : 200); }''')
hook(APP, "H12 STOP keyword", "agCaslSmsKeyword(env",
  '''  await env.DB.prepare("UPDATE ag_clients SET last_contact_at = ?, updated_at = ? WHERE id = ?").bind(now, now, client.id).run();
  await agPushUser(env, userId, { title: "Text from " + client.name,''',
  '''  await env.DB.prepare("UPDATE ag_clients SET last_contact_at = ?, updated_at = ? WHERE id = ?").bind(now, now, client.id).run();
  if (typeof agCaslSmsKeyword === "function") { try { await agCaslSmsKeyword(env, conn.tenant_id, userId, from, body); } catch (e) { await agLog(env, userId, "casl_error", agClip(String(e && e.message || e), 200)); } } /* part 1: STOP -> consent none */
  await agPushUser(env, userId, { title: "Text from " + client.name,''')
hook(APP, "H12b SMS webhook guard", "agSmsInboundGuard(request, env, url, form)",
  '''  if (!(await agTwilioSignatureOk(env, publicUrl, form, request.headers.get("x-twilio-signature")))) return new Response("forbidden", { status: 403 });''',
  '''  if (!(await agTwilioSignatureOk(env, publicUrl, form, request.headers.get("x-twilio-signature")))) return new Response("forbidden", { status: 403 });
  if (typeof agSmsInboundGuard === "function") { const g = await agSmsInboundGuard(request, env, url, form); if (g) return g; } /* WhatsApp never filed as a text; Meta's verification code never makes a client (b0_privacy.js) */''')
# H13 dropped (2026-11-30): the after-hours autopilot first reply stays Outlook-only, so Gmail sends only after a Send tap (matches the Google scope justification).
hook(APP, "H14 chat context Gmail", "user._mailVia = ",
  '''  try { const gc = await agConnectionGet(env, user._tenant, user, "google"); user._google = !!gc; user._googleAccount = gc ? gc.account : null; } catch (e) { user._google = false; }''',
  '''  try { const gc = await agConnectionGet(env, user._tenant, user, "google"); user._google = !!gc; user._googleAccount = gc ? gc.account : null; } catch (e) { user._google = false; }
  try { user._mailVia = typeof agMailVia === "function" ? (await agMailVia(env, user._tenant, user)).via : (user._outlook ? "outlook" : null); } catch (e) { user._mailVia = user._outlook ? "outlook" : null; } /* part 4 */''')
hook(APP, "H15 draft canSend + CASL flag", "let caslOut = null;",
  '''    const canSend = (channel === "email" && !!user._outlook && (!!replyTo || agEmailOk(to))) || (isText && !!user._sms && (!!replySms || !!agE164(to)));''',
  '''    const canSend = (channel === "email" && (replyTo ? !!user._outlook : (!!(user._mailVia || user._outlook) && agEmailOk(to)))) || (isText && !!user._sms && (!!replySms || !!agE164(to))); /* part 4: a new email can go through Gmail; replies need Outlook */
    let caslOut = null; /* part 1: flag a draft to someone who opted out */
    if (!replyTo && !replySms && to && typeof agCaslOptedOut === "function") { try { caslOut = await agCaslOptedOut(env, user._tenant || await agTenantFor(env, user), isText ? "sms" : "email", agCaslAddr(isText ? "sms" : "email", to)); } catch (e) { caslOut = null; } }''')
hook(APP, "H15b draft card fields", "casl_opted_out: caslOut ? true : undefined",
  '''    cards.push({ type: "draft", channel: isText ? "text" : channel, to: to, subject: agClip(input.subject, 200), body: body, reply_to: replyTo || null, reply_to_sms: replySms || null, can_send: canSend, attach: attach });''',
  '''    cards.push({ type: "draft", channel: isText ? "text" : channel, to: to, subject: agClip(input.subject, 200), body: body, reply_to: replyTo || null, reply_to_sms: replySms || null, can_send: canSend, attach: attach, via: channel === "email" && !replyTo ? (user._mailVia || "outlook") : undefined, casl_opted_out: caslOut ? true : undefined });''')
hook(APP, "H15c draft result note", "casl_note: caslOut",
  '''    return { ok: true, shown_to_agent: true, attached: attach.map(function(a) { return a.name; }),''',
  '''    if (caslOut) return { ok: true, shown_to_agent: true, casl_note: caslOut, reply_rule: "This person has opted out of the agent's " + (isText ? "texts" : "emails") + " (CASL). Say so in one sentence: NRG Agent will only send it if the agent confirms it's only about a deal or showing that person agreed to." };
    return { ok: true, shown_to_agent: true, attached: attach.map(function(a) { return a.name; }),''')
hook(APP, "H16 calendar tool list", "typeof AG_CAL_TOOLS !== \"undefined\"",
  '''].concat(AG_DEAL_TOOLS, typeof AG_SHOWING_TOOLS !== "undefined" ? AG_SHOWING_TOOLS : []);''',
  '''].concat(AG_DEAL_TOOLS, typeof AG_SHOWING_TOOLS !== "undefined" ? AG_SHOWING_TOOLS : [], typeof AG_CAL_TOOLS !== "undefined" ? AG_CAL_TOOLS : []); /* AG_CAL_TOOLS: calendar_event (b0_google.js, spliced before this file) */''')
hook(APP, "H17 calendar tool dispatch", 'name === "calendar_event"',
  '''  if (name === "draft_message") {''',
  '''  if (name === "calendar_event" && typeof agCalTool === "function") return await agCalTool(env, user, input, cards); /* part 5a (b0_google.js) */
  if (name === "draft_message") {''')
hook(APP, "H18 CASL public route", '"/api/casl/unsubscribe"',
  '''  const user = await agSessionUser(request, env);
  if (path === "/api/sms/twilio" && request.method === "POST") return agSmsInbound(request, env, url);''',
  '''  if (path === "/api/casl/unsubscribe" && (request.method === "GET" || request.method === "POST") && typeof agCaslUnsubscribe === "function") return agCaslUnsubscribe(request, env, url); /* part 1: public, signed link; GET = confirm page, POST = opt out */
  const user = await agSessionUser(request, env);
  if (path === "/api/sms/twilio" && request.method === "POST") return agSmsInbound(request, env, url);''')
hook(APP, "H18b calendar route", "return agCalendarApi(request, env, user, path)",
  '''  if (path === "/api/mail" || path.indexOf("/api/mail/") === 0) return agMailApi(request, env, user, path);''',
  '''  if (path === "/api/mail" || path.indexOf("/api/mail/") === 0) return agMailApi(request, env, user, path);
  if ((path === "/api/calendar/events" || path.indexOf("/api/calendar/events/") === 0) && typeof agCalendarApi === "function") return agCalendarApi(request, env, user, path); /* part 5a */''')
hook(APP, "H19 export zip + rate limit", "agExportApi(request, env, user, tenant",
  '''  if (path === "/api/account/export" && request.method === "GET") {
    const data = await agAccountExport(env, user, tenant);''',
  '''  if (path === "/api/account/export" && request.method === "GET") {
    if (typeof agExportApi === "function") { const z = await agExportApi(request, env, user, tenant, new URL(request.url)); if (z) return z; } /* part 2: ?format=zip, rate limit, owner = whole account */
    const data = await agAccountExport(env, user, tenant);''')
hook(APP, "H20 prompt CASL + calendar", "added automatically when it is sent",
  '''" Never invent names. No hype and no exclamation marks unless the agent writes that way." +''',
  '''" Never invent names. No hype and no exclamation marks unless the agent writes that way. The sender identification and unsubscribe line (CASL) is added automatically when it is sent, to new emails and texts; never write one into a draft." + (user._mailVia === "gmail" ? " New emails go out from the agent's Gmail; replies to inbox emails need Outlook." : "") +
    "\\n\\nCALENDAR: calendar_event proposes an event for the agent's own Outlook or Google calendar as a card; it is added only when they tap Add (no one is invited). Use it when they ask to put a showing, meeting or call in their calendar." +''')

hook(APP, "H21 export after the trial ends", 'path !== "/api/account/export"',
  '''  if (!access.allowed && path !== "/api/auth/logout") return agJson(''',
  '''  if (!access.allowed && path !== "/api/auth/logout" && path !== "/api/account/export") return agJson(''')  # QA 7: PIPEDA, the data stays exportable after a trial or plan ends
hook(APP, "H22 revoke Google on account delete", "agGoogleRevoke(env, tenant, { id: users[gi].id })",
  '''  for (let i = 0; i < users.length; i++) {
    await agDeleteUserData(env, users[i].id);''',
  '''  if (typeof agGoogleRevoke === "function") { for (let gi = 0; gi < users.length; gi++) { try { await agGoogleRevoke(env, tenant, { id: users[gi].id }); } catch (e) { /* tokens are deleted below either way */ } } } /* QA 8: the Google grant is revoked, not just forgotten */
  for (let i = 0; i < users.length; i++) {
    await agDeleteUserData(env, users[i].id);''')
# ---------- b0_agent_client.js ----------
hook(CLI, "C1 Gmail off the later list", 'var LATER_CONNECTIONS = [["Canva"',
  'var LATER_CONNECTIONS = [["Gmail", "launch"], ["Canva", "launch"],',
  'var LATER_CONNECTIONS = [["Canva", "launch"],')
hook(CLI, "C2 Google notice + reconnect", "It never reads your inbox.",
  '''    if (on && c.kind === "microsoft" && /reconnect to add OneDrive/.test(c.account || "")) right = h("button", { class: "btn pri", onclick: function() { window.location.href = CONNECTABLE.microsoft; } }, "Reconnect");''',
  '''    if (on && c.kind === "microsoft" && /reconnect to add OneDrive/.test(c.account || "")) right = h("button", { class: "btn pri", onclick: function() { window.location.href = CONNECTABLE.microsoft; } }, "Reconnect");
    if (on && c.kind === "google" && /reconnect to enable Gmail sending/.test(c.account || "")) right = h("button", { class: "btn pri", onclick: function() { window.location.href = CONNECTABLE.google; } }, "Reconnect");
    if (c.kind === "google") { var gsub = on ? (c.account ? "Connected as " + c.account : "Connected") : err ? (c.error || "Reconnect to continue.") : null; return h("div", { class: "item" }, [h("span", { class: "status-dot" + (on ? " on" : "") }), h("div", { class: "grow" }, [h("div", { class: "t" }, c.label), gsub ? h("div", { class: "sub" }, gsub) : null, h("div", { class: "sub" }, "NRG Agent will see your calendar events, add the ones you approve, and send the emails you approve from your Gmail. It never reads your inbox.")]), right]); } /* parts 4-5: what Google access is for, shown before the Connect tap */''')
hook(CLI, "C3 draft send via + CASL confirm", "var go = function(ack)",
  '''        if (!window.confirm(isText ? "Send this text" + (c.to ? " to " + c.to : "") + " from your NRG Agent number?" : "Send this email" + (c.to ? " to " + c.to : "") + " from your Outlook?")) return;
        sendBtn.disabled = true; note.textContent = "Sending…";
        (isText ? api("/api/sms/send", { to: c.to, body: c.body, reply_to: c.reply_to_sms || "" }) : api("/api/mail/send", { to: c.to, subject: c.subject, body: c.body, reply_to: c.reply_to || "", attach: c.attach || [], replaces_approval_id: c.replaces_approval_id || null })).then(function(d) {
          if (d.ok) { sendBtn.textContent = "Sent"; note.textContent = "Sent to " + (d.to || c.to) + "."; c.sent = true; }
          else { sendBtn.disabled = false; note.textContent = d.error || "Couldn't send."; }
        });''',
  '''        if (!window.confirm(isText ? "Send this text" + (c.to ? " to " + c.to : "") + " from your NRG Agent number?" : "Send this email" + (c.to ? " to " + c.to : "") + " from your " + (c.via === "gmail" ? "Gmail" : "Outlook") + "?")) return;
        sendBtn.disabled = true; note.textContent = "Sending…";
        var go = function(ack) { return (isText ? api("/api/sms/send", { to: c.to, body: c.body, reply_to: c.reply_to_sms || "" }) : api("/api/mail/send", { to: c.to, subject: c.subject, body: c.body, reply_to: c.reply_to || "", attach: c.attach || [], replaces_approval_id: c.replaces_approval_id || null, casl_ack: ack === true })).then(function(d) {
          if (d.ok) { sendBtn.textContent = "Sent"; note.textContent = "Sent to " + (d.to || c.to) + (d.via === "gmail" ? " from Gmail." : "."); c.sent = true; return; }
          if (d.code === "casl_opted_out" && !isText && !ack && window.confirm((d.error || "This person opted out.") + "\\n\\nSend it anyway because it is only about a deal or showing they agreed to?")) return go(true); /* part 1: logged on the server; the unsubscribe line stays */
          sendBtn.disabled = false; note.textContent = d.error || "Couldn't send.";
        }); };
        go(false);''')
hook(CLI, "C4 draft card CASL + connect hint", 'c.casl_opted_out ? h("div", { class: "sub", style: "color:var(--amber)" }',
  '''        h("div", { class: "row-btns", style: "align-items:center" }, [sendBtn, copyBtn, note]), c.can_send ? null : h("div", { class: "sub" }, c.channel === "email" ? "Connect Outlook under More to send email from here."''',
  '''        c.casl_opted_out ? h("div", { class: "sub", style: "color:var(--amber)" }, "This person opted out of your " + (isText ? "texts" : "emails") + " (CASL). NRG Agent sends it only if you confirm it's about a deal or showing they agreed to.") : null,
        h("div", { class: "row-btns", style: "align-items:center" }, [sendBtn, copyBtn, note]), c.can_send ? null : h("div", { class: "sub" }, c.channel === "email" ? (c.reply_to ? "Replying to an inbox email needs Outlook connected under More." : "Connect Outlook or Google under More to send email from here.")''')
hook(CLI, "C5 event card", 'if (c.type === "event") return eventCard(c);',
  '''    if (c.type === "route") return''',
  '''    if (c.type === "event") return eventCard(c); /* part 5a: Add / Update on the agent's own calendar */
    if (c.type === "route") return''')
hook(CLI, "C5b event card fn", "function eventCard(c)",
  '''  function docCard(d, stats, c) {''',
  '''  function eventCard(c) {
    var e = c.event || {}, note = h("span", { class: "note" }), provs = c.providers || [];
    var when = String(e.start_at || "").slice(0, 10) + " · " + String(e.start_at || "").slice(11, 16) + "–" + (String(e.end_at || "").slice(0, 10) === String(e.start_at || "").slice(0, 10) ? String(e.end_at || "").slice(11, 16) : String(e.end_at || "").replace(" ", " "));
    var label = function(p) { return p === "google" ? "Google" : "Outlook"; };
    var btns = (c.done ? [] : provs).map(function(p) { var b = h("button", { class: "btn pri", onclick: function() {
      b.disabled = true; note.textContent = "Saving…";
      var body = { provider: p, title: e.title, date: String(e.start_at).slice(0, 10), start: String(e.start_at).slice(11, 16), end: String(e.end_at).slice(0, 10) === String(e.start_at).slice(0, 10) ? String(e.end_at).slice(11, 16) : undefined, duration_min: String(e.end_at).slice(0, 10) === String(e.start_at).slice(0, 10) ? undefined : Math.round((Date.parse(String(e.end_at).replace(" ", "T") + ":00Z") - Date.parse(String(e.start_at).replace(" ", "T") + ":00Z")) / 60000), location: e.location || "", notes: e.notes || "", client_id: e.client_id || null };
      api(e.event_id ? "/api/calendar/events/" + e.event_id + "/update" : "/api/calendar/events", body).then(function(d) {
        if (d.ok) { c.done = true; e.event_id = d.event_id; note.textContent = (d.updated ? "Updated in " : "Added to ") + label(d.provider) + "."; b.textContent = d.updated ? "Updated" : "Added"; }
        else { b.disabled = false; note.textContent = d.error || "Couldn't save it."; }
      }); } }, (e.event_id ? "Update in " : "Add to ") + label(p)); return b; });
    return h("div", { class: "card" }, [h("span", { class: "k" }, (e.event_id ? "Change event" : "Calendar event") + (e.client ? " · " + e.client : "")), h("div", { class: "t" }, e.title || ""), h("div", { class: "sub" }, when + (e.location ? " · " + e.location : "")),
      e.notes ? h("div", { class: "body" }, e.notes) : null,
      h("div", { class: "row-btns", style: "align-items:center" }, btns.concat([note])),
      provs.length ? h("div", { class: "sub" }, "Nothing is on your calendar until you tap. No one is invited.") : h("div", { class: "sub" }, "Connect Outlook or Google under More to add events.")]);
  }
  function docCard(d, stats, c) {''')
hook(CLI, "C6 export zip", "/api/account/export?format=zip",
  '''        h("a", { class: "btn", href: "/api/account/export", download: "" }, "Export my data"),''',
  '''        h("a", { class: "btn", href: "/api/account/export?format=zip", download: "" }, u.tenant && u.tenant.role === "owner" ? "Export account data (ZIP)" : "Export my data (ZIP)"), /* part 2: CSV + JSON + document files; owner = whole account */''')

hook(CLI, "C7 export on the paywall", "Export my data (ZIP)\") /* QA 7 */",
  '''      h("a", { class: "btn pri block", href: a.pricing_url || "https://nrgtech.ca/pricing?tab=agent", target: "_blank", rel: "noopener" }, "See the plans"),''',
  '''      h("a", { class: "btn pri block", href: a.pricing_url || "https://nrgtech.ca/pricing?tab=agent", target: "_blank", rel: "noopener" }, "See the plans"),
      h("a", { class: "btn block", style: "margin-top:10px;text-decoration:none;text-align:center", href: "/api/account/export?format=zip", download: "" }, "Export my data (ZIP)") /* QA 7 */,''')

for p, s in files.items(): open(p, "w", encoding="utf-8").write(s)
print("hooks applied: %d%s" % (len(done), (" (" + ", ".join(done) + ")") if done else " (all already present)"))
