#!/usr/bin/env python3
"""Part 7 (next bundle after the 2026-11-30 product-gaps bundle): WhatsApp through Twilio's WhatsApp sender, per tenant.
New module src/b0_whatsapp.js (spliced by patch_b0_agent.py, after b0_privacy). This script applies the hooks it needs in
src/b0_agent_app.js, src/b0_agent_client.js, src/b0_privacy.js and src/a5_admin.js. Re-runnable: a hook is skipped when its marker is
present; a missing or repeated anchor stops the script before anything is written. Run after the product-gaps and clients-list scripts,
then patch_a5_admin.py and patch_b0_agent.py."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = lambda n: os.path.join(ROOT, "src", n)
APP, CLI, PRIV, A5 = P("b0_agent_app.js"), P("b0_agent_client.js"), P("b0_privacy.js"), P("a5_admin.js")
files = {p: open(p, encoding="utf-8").read() for p in (APP, CLI, PRIV, A5)}
done = []
def hook(path, label, marker, old, new):
    s = files[path]
    if marker in s: return
    if marker not in new: sys.exit("%s: marker not in its new text" % label)
    n = s.count(old)
    if n != 1: sys.exit("anchor for %s found %d times; nothing written" % (label, n))
    files[path] = s.replace(old, new, 1); done.append(label)

# ---------- b0_agent_app.js ----------
hook(APP, "W1 connection text + managed", "const waText = ",
  '''  const smsText = def.kind === "twilio" && row ?''',
  '''  const waText = def.kind === "whatsapp" && row ? (meta.pretty || row.account) + " · " + (meta.status === "live" ? "live" : "pending Meta approval") + " · " + Object.keys(meta.templates || {}).length + " template" + (Object.keys(meta.templates || {}).length === 1 ? "" : "s") + " approved" : null; /* part 7 */
  const smsText = def.kind === "twilio" && row ?''')
hook(APP, "W1b whatsapp account text", 'def.kind === "whatsapp" ? waText : def.kind === "google" ? gText',
  '''def.kind === "google" ? gText : def.kind === "microsoft" ? msText''',
  '''def.kind === "whatsapp" ? waText : def.kind === "google" ? gText : def.kind === "microsoft" ? msText''')
hook(APP, "W1c whatsapp is staff-managed", 'def.kind === "mailchimp" || def.kind === "whatsapp" };',
  '''def.kind === "website" || def.kind === "mailchimp" };''',
  '''def.kind === "website" || def.kind === "mailchimp" || def.kind === "whatsapp" };''')
hook(APP, "W2 approvals of kind whatsapp", 'a.kind === "whatsapp" && typeof agWaSend === "function"',
  '''    else r = await agSmsSend(env, tenant, user, { to: a.to_addr, body: a.body, casl_class:''',
  '''    else if (a.kind === "whatsapp" && typeof agWaSend === "function") { let wx = {}; try { wx = a.attach_json ? JSON.parse(a.attach_json) : {}; } catch (e) { wx = {}; } r = await agWaSend(env, tenant, user, { to: a.to_addr, client_id: a.client_id, body: a.body, template: wx.template || null, vars: wx.vars || null }); } /* part 7: never falls through to SMS */
    else r = await agSmsSend(env, tenant, user, { to: a.to_addr, body: a.body, casl_class:''')
hook(APP, "W3 public WhatsApp webhooks", '"/api/whatsapp/twilio"',
  '''  if (path === "/api/sms/twilio" && request.method === "POST") return agSmsInbound(request, env, url);''',
  '''  if (path === "/api/sms/twilio" && request.method === "POST") return agSmsInbound(request, env, url);
  if (path === "/api/whatsapp/twilio" && request.method === "POST" && typeof agWaInbound === "function") return agWaInbound(request, env, url, null, {}); /* part 7: signed by Twilio, tenant by To */
  if (path === "/api/whatsapp/status" && request.method === "POST" && typeof agWaStatus === "function") return agWaStatus(request, env, url);''')
hook(APP, "W4 WhatsApp API", "return agWaApi(request, env, user, path)",
  '''  if (path === "/api/sms" || path.indexOf("/api/sms/") === 0) return agSmsApi(request, env, user, path);''',
  '''  if (path === "/api/sms" || path.indexOf("/api/sms/") === 0) return agSmsApi(request, env, user, path);
  if ((path === "/api/whatsapp" || path.indexOf("/api/whatsapp/") === 0) && typeof agWaApi === "function") return agWaApi(request, env, user, path); /* part 7 */''')
hook(APP, "W5 draft_message whatsapp", "return await agWaDraft(env, user, input, cards)",
  '''  if (name === "draft_message") {
    const channel = agClip(input.channel, 20),''',
  '''  if (name === "draft_message" && agClip(input.channel, 20) === "whatsapp" && typeof agWaDraft === "function") return await agWaDraft(env, user, input, cards); /* part 7 */
  if (name === "draft_message") {
    const channel = agClip(input.channel, 20),''')
hook(APP, "W5b draft_message template params", 'template: { type: "string", description: "WhatsApp only',
  '''attach_file_ids: { type: "array", items: { type: "string" }, description: "OneDrive file ids from find_files to attach (email only)" } }, required: ["channel", "body"]''',
  '''attach_file_ids: { type: "array", items: { type: "string" }, description: "OneDrive file ids from find_files to attach (email only)" }, template: { type: "string", description: "WhatsApp only: an approved template name, needed to start a conversation outside the 24-hour window" }, template_vars: { type: "array", items: { type: "string" }, description: "WhatsApp template values, in order" } }, required: ["channel", "body"]''')
hook(APP, "W6 Today WhatsApp list", "whatsapp: await (async function() { if (typeof agWaList",
  '''    outlook: outlook, google: google, calendar: outlook || google, events: events,''',
  '''    whatsapp: await (async function() { if (typeof agWaList !== "function") return []; try { return await agWaList(env, await agTenantFor(env, user), user); } catch (e) { return []; } })(), /* part 7 */
    outlook: outlook, google: google, calendar: outlook || google, events: events,''')
hook(APP, "W7 prompt: the 24-hour rule", "WHATSAPP: ",
  '''    "\\n\\nCALENDAR: calendar_event proposes''',
  '''    "\\n\\nWHATSAPP: draft_message with channel whatsapp makes a card the agent taps. WhatsApp allows a normal message only within 24 hours of the client's last WhatsApp message; outside that window only an approved template (template + template_vars) can start the conversation, and only for a client whose WhatsApp consent is recorded. When the window is closed and no template fits or none is approved yet, say so in plain words and offer a text or an email instead. Never promise a WhatsApp message went out." +
    "\\n\\nCALENDAR: calendar_event proposes''')
hook(APP, "W8 account delete removes WhatsApp rows", 'DELETE FROM ag_wa WHERE user_id = ?',
  '''  if (typeof agShowDeleteUserData === "function") { try { await agShowDeleteUserData(env, userId); } catch (e) { /* tables may not exist */ } }''',
  '''  try { await env.DB.prepare("DELETE FROM ag_wa WHERE user_id = ?").bind(userId).run(); } catch (e) { /* table may not exist yet */ } /* part 7 */
  if (typeof agShowDeleteUserData === "function") { try { await agShowDeleteUserData(env, userId); } catch (e) { /* tables may not exist */ } }''')
hook(APP, "W9 admin tenant rows carry WhatsApp", "wa: (function() { const r = conns.filter(function(c) { return c.tenant_id === t.id && c.kind === \"whatsapp\"",
  '''      sms: (function() { const r = conns.filter(function(c) { return c.tenant_id === t.id && c.kind === "twilio"; })[0];''',
  '''      wa: (function() { const r = conns.filter(function(c) { return c.tenant_id === t.id && c.kind === "whatsapp"; })[0]; if (!r) return null; let m = {}; try { m = r.meta_json ? JSON.parse(r.meta_json) : {}; } catch (e) { m = {}; } return { status: r.status, account: r.account, meta: m }; })(), /* part 7 */
      sms: (function() { const r = conns.filter(function(c) { return c.tenant_id === t.id && c.kind === "twilio"; })[0];''')
hook(APP, "W10 admin WhatsApp card", "(typeof agWaAdminHtml === \"function\" ? agWaAdminHtml(rows) : \"\")",
  '''<th>Text number</th><th>Website leads</th><th>Mailchimp</th></tr></thead><tbody>" + body + "</tbody></table></div></div>";''',
  '''<th>Text number</th><th>Website leads</th><th>Mailchimp</th></tr></thead><tbody>" + body + "</tbody></table></div></div>" + (typeof agWaAdminHtml === "function" ? agWaAdminHtml(rows) : ""); /* part 7 */''')
# ---------- b0_privacy.js: the SMS-route guard hands WhatsApp to its handler; the export includes WhatsApp ----------
hook(PRIV, "G1 SMS route hands WhatsApp over", "return await agWaInbound(request, env, url, form, { verified: true })",
  '''  /* part 7 (next bundle) hands kind "whatsapp" to its WhatsApp handler here */''',
  '''  if (kind === "whatsapp" && typeof agWaInbound === "function") return await agWaInbound(request, env, url, form, { verified: true }); /* part 7: filed as WhatsApp, never as a text; the SMS route already checked the signature */''')
hook(PRIV, "G2 export WhatsApp", "whatsapp: await rows(",
  '''    calendar_events: await rows(''',
  '''    whatsapp: await rows("SELECT id, user_id, client_id, direction, from_number, to_number, body, template, status, created_at FROM ag_wa WHERE user_id IN (" + ph + ") ORDER BY created_at"), /* part 7 */
    calendar_events: await rows(''')
# ---------- a5_admin.js: the admin route ----------
hook(A5, "R1 admin WhatsApp route", "return agAdminSetWhatsApp(request, env",
  '''  const sm = path.match(/^\\/api\\/admin\\/agent\\/tenants\\/(\\d+)\\/sms$/);''',
  '''  const wam = path.match(/^\\/api\\/admin\\/agent\\/tenants\\/(\\d+)\\/whatsapp$/); /* part 7: WhatsApp sender per tenant */
  if (wam && request.method === "POST" && typeof agAdminSetWhatsApp === "function") return agAdminSetWhatsApp(request, env, parseInt(wam[1], 10));
  const sm = path.match(/^\\/api\\/admin\\/agent\\/tenants\\/(\\d+)\\/sms$/);''')
# ---------- b0_agent_client.js ----------
hook(CLI, "C1 Today WhatsApp section", "function waRow(w, onDone)",
  '''  function textRow(t, onDone) {''',
  '''  /* part 7: a WhatsApp message on Today, labelled, with an inline reply while the 24-hour window is open */
  function waRow(w, onDone) {
    var open = String(w.window_closes_at || "") > new Date().toISOString();
    var ta = h("textarea", { rows: "2", placeholder: open ? "Reply on WhatsApp" : "The 24-hour window has closed", "aria-label": "WhatsApp reply", style: "width:100%;margin-top:6px" }), note = h("div", { class: "note", role: "status", style: "width:100%" });
    if (!open) ta.disabled = true;
    var sendB = h("button", { class: "btn pri", onclick: function() { var v = ta.value.trim(); if (!v) return; sendB.disabled = true; note.textContent = "Sending…"; api("/api/whatsapp/send", { reply_to: w.id, body: v }).then(function(r) { if (r.ok) { note.textContent = "Sent on WhatsApp."; if (onDone) setTimeout(onDone, 600); } else { sendB.disabled = false; note.textContent = r.error || "Couldn't send."; } }); } }, "Send");
    if (!open) sendB.disabled = true;
    return h("div", { class: "item", style: "flex-wrap:wrap" }, [h("div", { class: "grow", style: "min-width:60%" }, [h("div", { class: "t" }, [h("span", { class: "pill ok" }, "WhatsApp"), " " + w.client]), h("div", { class: "sub", style: "white-space:pre-wrap" }, w.body), h("div", { class: "sub" }, String(w.at).slice(0, 16).replace("T", " ") + (open ? " · you can reply until " + new Date(w.window_closes_at).toLocaleString("en-CA", { weekday: "short", hour: "numeric", minute: "2-digit" }) : " · reply window closed: use a text, an email or an approved template"))]),
      ta, h("div", { class: "row-btns", style: "width:100%;align-items:center" }, [sendB, onDone ? h("button", { class: "btn", onclick: function() { api("/api/whatsapp/" + encodeURIComponent(w.id) + "/status", { status: "done" }).then(function() { onDone(); }); } }, "Done") : null]), note]);
  }
  function textRow(t, onDone) {''')
hook(CLI, "C2 Today shows WhatsApp", 'h("h2", { class: "sec" }, "WhatsApp")',
  '''    if (d.sms) {
      view.appendChild(h("h2", { class: "sec" }, "Texts"));''',
  '''    if (d.whatsapp && d.whatsapp.length) { view.appendChild(h("h2", { class: "sec" }, "WhatsApp")); view.appendChild(h("div", { class: "list" }, d.whatsapp.map(function(w) { return waRow(w, function() { render(); }); }))); } /* part 7 */
    if (d.sms) {
      view.appendChild(h("h2", { class: "sec" }, "Texts"));''')
hook(CLI, "C3 draft card sends WhatsApp", 'c.channel === "whatsapp" ? api("/api/whatsapp/send"',
  '''        var go = function(ack) { return (isText ? api("/api/sms/send", { to: c.to, body: c.body, reply_to: c.reply_to_sms || "" }) : api("/api/mail/send",''',
  '''        var go = function(ack) { return (c.channel === "whatsapp" ? api("/api/whatsapp/send", { to: c.to, body: c.body, template: c.template || null, vars: c.template_vars || null }) : isText ? api("/api/sms/send", { to: c.to, body: c.body, reply_to: c.reply_to_sms || "" }) : api("/api/mail/send",''')
hook(CLI, "C3b WhatsApp confirm text + fallback", 'c.channel === "whatsapp" ? "Send this WhatsApp message"',
  '''        if (!window.confirm(isText ? "Send this text"''',
  '''        if (!window.confirm(c.channel === "whatsapp" ? "Send this WhatsApp message" + (c.to ? " to " + c.to : "") + "?" : isText ? "Send this text"''')
hook(CLI, "C3c WhatsApp hint under the card", 'c.channel === "whatsapp" ? (c.wa && !c.wa.connected',
  '''        h("div", { class: "row-btns", style: "align-items:center" }, [sendBtn, copyBtn, note]), c.can_send ? null : h("div", { class: "sub" }, c.channel === "email" ?''',
  '''        h("div", { class: "row-btns", style: "align-items:center" }, [sendBtn, copyBtn, note]), c.can_send ? null : h("div", { class: "sub" }, c.channel === "whatsapp" ? (c.wa && !c.wa.connected ? "WhatsApp isn't set up for your account yet." : c.wa && !c.wa.live ? "Your WhatsApp number is waiting for Meta's approval." : c.template ? "This template needs Meta's approval and the client's WhatsApp consent on record." : "WhatsApp only allows a normal message within 24 hours of the client's last WhatsApp message. " + (c.wa && c.wa.templates_pending ? "Templates are pending approval, so send a text or an email instead." : "Use an approved template, a text or an email.")) : c.channel === "email" ?''')
hook(CLI, "C4 client WhatsApp consent", "WhatsApp consent: ",
  '''      if (c.consent_note) { box.appendChild(h("h2", { class: "sec" }, "Consent record"));''',
  '''      if (c.phone) { var waNote = h("span", { class: "note", role: "status" }); var waSet = function(v) { api("/api/whatsapp/consent", { client_id: c.id, consent: v }).then(function(r) { waNote.textContent = r.ok ? "Saved." : (r.error || "Couldn't save."); if (r.ok) { c.wa_consent = v; } }); }; /* part 7 */
        box.appendChild(h("div", { class: "row-btns", style: "align-items:center;margin-top:6px" }, [h("span", { class: "pill " + (c.wa_consent === "express" ? "ok" : c.wa_consent === "none" ? "bad" : "") }, "WhatsApp consent: " + (c.wa_consent || "not recorded")),
          c.wa_consent !== "express" ? h("button", { class: "btn", onclick: function() { if (window.confirm(c.name + " agreed to get WhatsApp messages from you?")) waSet("express"); } }, "They agreed to WhatsApp") : h("button", { class: "btn", onclick: function() { waSet("none"); } }, "Stop WhatsApp"), waNote])); }
      if (c.consent_note) { box.appendChild(h("h2", { class: "sec" }, "Consent record"));''')

for p, s in files.items(): open(p, "w", encoding="utf-8").write(s)
print("hooks applied: %d%s" % (len(done), (" (" + ", ".join(done) + ")") if done else " (all already present)"))
