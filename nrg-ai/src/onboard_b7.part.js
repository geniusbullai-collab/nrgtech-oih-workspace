/* ---------- B7 Per-tenant sending domain (ONBOARD-B7, 2026-12-17; Andrade Phase 1 plan; generic) ----------
   Staff add a tenant's own domain in Admin → Customers → "Sending domain": NRG Agent creates it in Resend and shows the DNS records
   (DKIM, SPF, MX for bounces), "Check now" asks Resend to verify. Once VERIFIED and switched ON by staff, and only for team members who have
   a From address set here, emails that cannot or should not go through the agent's own mailbox go out through Resend:
     From: "<agent name>" <their address at the domain>   Reply-To: the agent's real mailbox   Bcc: the agent (optional)
   That is: automatic sends (autopilot, showings, B4 cadences) and sends by an agent with no Outlook/Gmail connected (e.g. a brokerage
   mailbox NRG Agent cannot send as). A tap-to-send by an agent with a connected mailbox, and every reply to an inbox email, stay in the mailbox.
   Never sends before verification: the route is skipped unless the last check said "verified"; the 5-minute cron re-checks.
   Setting: ag_tenants.settings_json.send_domain = { domain, resend_id, status, records, checked_at, on, bcc, senders: { "<user id>": address }, set_at, set_by }.
   Route (staff): POST /api/admin/agent/tenants/<id>/senddomain  action = add | check | on | off | senders | bcc | test | remove.
   Key: RESEND_DOMAINS_KEY when set (a full-access key), else RESEND_API_KEY (if that key can only send, adding a domain says so). */
const AG_SD_API = "https://api.resend.com";
function agSdKey(env) { return env.RESEND_DOMAINS_KEY || env.RESEND_API_KEY || null; }
function agSdCfg(tenant) { const s = agTenantSettings(tenant); return s.send_domain && typeof s.send_domain === "object" && s.send_domain.domain ? s.send_domain : null; }
function agSdDomainOk(d) { d = String(d || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, ""); return /^(?=.{4,190}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(d) && !/(^|\.)nrgtech\.ca$/.test(d) ? d : null; }
function agSdRecords(list) { return (Array.isArray(list) ? list : []).slice(0, 8).map(function(r) { return { record: agClip(r.record, 20) || "", type: agClip(r.type, 10) || "", name: agClip(r.name, 200) || "", value: agClip(r.value, 1200) || "", priority: r.priority != null ? Number(r.priority) : null, ttl: agClip(String(r.ttl || "Auto"), 10), status: agClip(r.status, 30) || "" }; }); }
async function agSdCall(env, method, path, body) {
  const key = agSdKey(env);
  if (!key) return { ok: false, status: 0, d: { message: "No Resend key on the Worker." } };
  let r = null, d = {};
  try { r = await fetch(AG_SD_API + path, { method: method, headers: Object.assign({ "Authorization": "Bearer " + key }, body ? { "content-type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000) }); try { d = await r.json(); } catch (e) { d = {}; } }
  catch (e) { return { ok: false, status: 0, d: { message: String(e && e.message || e) } }; }
  return { ok: r.ok, status: r.status, d: d || {} };
}
function agSdErr(res) { const m = agClip((res.d && (res.d.message || res.d.error)) || ("Resend HTTP " + res.status), 200); return res.status === 401 || res.status === 403 || /restricted|full access|permission/i.test(m) ? m + " (the Worker's Resend key can only send: add a full-access key as the secret RESEND_DOMAINS_KEY)" : m; }
/* asks Resend to verify, then reads the status; saves both on the tenant */
async function agSdRefresh(env, tenant, cfg, kick) {
  if (kick) await agSdCall(env, "POST", "/domains/" + encodeURIComponent(cfg.resend_id) + "/verify");
  const res = await agSdCall(env, "GET", "/domains/" + encodeURIComponent(cfg.resend_id));
  const ts = agTenantSettings(tenant), cur = ts.send_domain || cfg;
  cur.checked_at = agNow();
  if (res.ok) { cur.status = agClip(res.d.status, 30) || "unknown"; if (Array.isArray(res.d.records)) cur.records = agSdRecords(res.d.records); cur.error = null; }
  else if (res.status === 404) { cur.status = "not_found"; cur.error = "Resend no longer has this domain: remove it here and add it again."; } /* deleted in Resend: never send */
  else cur.error = agSdErr(res); /* a passing error (network, 5xx) keeps the last status */
  if (cur.status !== "verified" && cur.on) { cur.on = false; cur.off_reason = "Resend says " + cur.status + " at " + cur.checked_at; await agLog(env, tenant.owner_user_id, "send_domain_off", cur.domain + " " + cur.status); }
  ts.send_domain = cur; await agTenantSettingsSave(env, tenant, ts);
  return cur;
}
/* which route an email takes: null = the existing mailbox route */
async function agSendDomainPick(env, tenant, user, via, auto) {
  const cfg = agSdCfg(tenant);
  if (!cfg || cfg.on !== true || cfg.status !== "verified") return null;
  const from = cfg.senders ? cfg.senders[String(user.id)] : null;
  if (!from || String(from).toLowerCase().split("@")[1] !== cfg.domain) return null;
  if (!auto && via && via.via) return null; /* a tap with a connected mailbox stays in the mailbox */
  return { from: from, name: agClip(user.name, 80) || from, reply_to: (via && via.account && agEmailOk(String(via.account).toLowerCase()) ? String(via.account).toLowerCase() : String(user.email || "").toLowerCase()), bcc: !!cfg.bcc, domain: cfg.domain };
}
async function agSendDomainMail(env, tenant, user, sd, o) {
  const casl = typeof agCaslPrepare === "function" ? await agCaslPrepare(env, tenant, user, { channel: "email", to: o.to, reply: false, cls: o.casl_class || null, ack: o.casl_ack === true, account: sd.reply_to, body: o.body }) : { html: "" };
  if (casl.error) return { error: casl.error, code: casl.code };
  const msg = { from: "\"" + sd.name.replace(/["\\]/g, "") + "\" <" + sd.from + ">", to: [o.to], reply_to: sd.reply_to, subject: o.subject, html: agMailHtml(tenant, user, o.body) + casl.html };
  if (sd.bcc && sd.reply_to && sd.reply_to !== String(o.to).toLowerCase()) msg.bcc = [sd.reply_to];
  if (o.files && o.files.attachments && o.files.attachments.length) msg.attachments = o.files.attachments.map(function(a) { return { filename: a.name, content: a.contentBytes }; });
  if (AG_ONBOARD_TEST_EMAIL.test(String(o.to).toLowerCase())) { await agLog(env, user.id, "mail_sent", "domain test address not emailed: " + o.to); return { ok: true, to: o.to, replied: false, via: "domain", from: sd.from }; }
  const res = await agSdCall(env, "POST", "/emails", msg);
  if (!res.ok) {
    const err = new Error("Couldn't send from " + sd.from + ": " + agSdErr(res));
    if (res.status >= 400 && res.status < 500) return { error: err.message }; /* refused: certainly not sent, the draft goes back */
    err.status = res.status; throw err; /* may have gone: the approval sweep decides */
  }
  await env.DB.prepare("UPDATE ag_clients SET last_contact_at = ?, updated_at = ? WHERE user_id = ? AND lower(email) = ?").bind(agNow(), agNow(), user.id, String(o.to).toLowerCase()).run();
  await agLog(env, user.id, "mail_sent", "domain " + sd.from + " new to " + o.to + (casl.cem ? " (casl line)" : ""));
  return { ok: true, to: o.to, replied: false, via: "domain", from: sd.from };
}
/* cron, owner's pass: pending domains every 30 min, verified ones daily (a domain whose DNS was changed is switched off) */
async function agSendDomainJob(env, tenant) {
  const cfg = agSdCfg(tenant);
  if (!cfg || !cfg.resend_id) return null;
  const age = cfg.checked_at ? Date.now() - new Date(cfg.checked_at).getTime() : Infinity;
  if (age < (cfg.status === "verified" ? 24 * 3600000 : 30 * 60000)) return null;
  const was = cfg.status, cur = await agSdRefresh(env, tenant, cfg, cfg.status !== "verified");
  if (was !== "verified" && cur.status === "verified") { try { await agAlert(env, "send_domain_" + tenant.id, "Sending domain verified for " + tenant.name, "<p>" + agEsc(cur.domain) + " is verified in Resend. It stays OFF until you switch it on in Admin → Customers → Sending domain.</p>", 60); } catch (e) { /* best effort */ } }
  return cur.status;
}

/* ---------- B7 admin ---------- */
function agSdBack(ok, text) { return new Response(null, { status: 303, headers: { "Location": "/admin/customers?sd=" + (ok ? "ok" : "error") + "&msg=" + encodeURIComponent(text) + "#senddomain" } }); }
async function agAdminSendDomain(request, env, tenantId, session) {
  await agEnsureTables(env);
  const tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(tenantId).first();
  if (!tenant) return agSdBack(false, "No such tenant.");
  let form; try { form = await request.formData(); } catch (e) { return agSdBack(false, "Bad form."); }
  const action = String(form.get("action") || ""), by = agOnboardBy(session), ts = agTenantSettings(tenant), cfg = agSdCfg(tenant), name = tenant.name;
  const save = async function(c, what) { ts.send_domain = c; await agTenantSettingsSave(env, tenant, ts); await agLog(env, tenant.owner_user_id, "send_domain_set", JSON.stringify({ tenant_id: tenant.id, action: what, domain: c ? c.domain : null, on: c ? !!c.on : false, by: by })); };
  if (action === "add") {
    if (cfg) return agSdBack(false, name + " already has " + cfg.domain + ". Remove it first.");
    const d = agSdDomainOk(form.get("domain"));
    if (!d) return agSdBack(false, "Enter a domain such as andradehometeam.ca (not nrgtech.ca).");
    const others = ((await env.DB.prepare("SELECT id, name, settings_json FROM ag_tenants WHERE id <> ?").bind(tenant.id).all()).results) || [];
    const taken = others.find(function(t) { const c = agSdCfg(t); return c && c.domain === d; });
    if (taken) return agSdBack(false, d + " is already used by " + taken.name + ".");
    const res = await agSdCall(env, "POST", "/domains", { name: d });
    if (!res.ok || !res.d.id) return agSdBack(false, "Resend refused " + d + ": " + agSdErr(res));
    await save({ domain: d, resend_id: String(res.d.id), status: agClip(res.d.status, 30) || "not_started", records: agSdRecords(res.d.records), checked_at: agNow(), on: false, bcc: false, senders: {}, set_at: agNow(), set_by: by }, "add");
    return agSdBack(true, name + ": " + d + " added in Resend. Send the DNS records below to whoever manages the domain, then press Check now. It stays OFF until it is verified and you switch it on.");
  }
  if (!cfg) return agSdBack(false, name + ": add a domain first.");
  if (action === "check") { const c = await agSdRefresh(env, tenant, cfg, true); await agLog(env, tenant.owner_user_id, "send_domain_check", cfg.domain + " " + c.status); return agSdBack(!c.error, name + ": " + cfg.domain + " is " + (c.error ? "not checked: " + c.error : c.status.replace(/_/g, " ") + (c.status === "verified" ? ". You can switch it on." : ". DNS can take a few hours; check again later."))); }
  if (action === "senders") {
    const users = ((await env.DB.prepare("SELECT id, name, email FROM ag_users WHERE tenant_id = ? ORDER BY id").bind(tenant.id).all()).results) || [];
    const senders = {}, bad = [];
    users.forEach(function(u) { const v = String(form.get("from_" + u.id) || "").trim().toLowerCase(); if (!v) return; if (!agEmailOk(v) || v.split("@")[1] !== cfg.domain) bad.push(v); else senders[String(u.id)] = v; });
    if (bad.length) return agSdBack(false, "These are not addresses at " + cfg.domain + ": " + bad.join(", "));
    cfg.senders = senders; await save(cfg, "senders");
    return agSdBack(true, name + ": " + Object.keys(senders).length + " From address" + (Object.keys(senders).length === 1 ? "" : "es") + " saved. Members without one keep using their own mailbox.");
  }
  if (action === "bcc") { cfg.bcc = form.get("bcc") === "1"; await save(cfg, "bcc"); return agSdBack(true, name + ": copy to the agent is " + (cfg.bcc ? "on" : "off") + "."); }
  if (action === "on") {
    if (cfg.status !== "verified") return agSdBack(false, name + ": " + cfg.domain + " is not verified yet (" + String(cfg.status).replace(/_/g, " ") + "). Nothing is sent from it until it is.");
    if (!cfg.senders || !Object.keys(cfg.senders).length) return agSdBack(false, name + ": set at least one From address first.");
    cfg.on = true; delete cfg.off_reason; await save(cfg, "on");
    return agSdBack(true, name + ": sending from " + cfg.domain + " is ON for automatic sends and for members without a connected mailbox.");
  }
  if (action === "off") { cfg.on = false; await save(cfg, "off"); return agSdBack(true, name + ": sending from " + cfg.domain + " is OFF. Every email uses the agent's own mailbox again."); }
  if (action === "test") {
    const to = String(form.get("test_to") || "").trim().toLowerCase();
    if (!agEmailOk(to)) return agSdBack(false, "Enter the address the test should go to.");
    if (cfg.status !== "verified") return agSdBack(false, name + ": " + cfg.domain + " is not verified yet, so nothing can be sent from it.");
    const uid = Object.keys(cfg.senders || {})[0];
    if (!uid) return agSdBack(false, name + ": set a From address first.");
    const user = await env.DB.prepare("SELECT * FROM ag_users WHERE id = ?").bind(parseInt(uid, 10)).first();
    if (!user) return agSdBack(false, "That From address belongs to a removed user.");
    const sd = { from: cfg.senders[uid], name: agClip(user.name, 80) || cfg.senders[uid], reply_to: String(user.email || "").toLowerCase(), bcc: false, domain: cfg.domain };
    let r; try { r = await agSendDomainMail(env, tenant, user, sd, { to: to, subject: "NRG Agent test from " + cfg.domain, body: "This is a test email from NRG Agent, sent from " + cfg.domain + " for " + name + ".\n\nReplies go to " + sd.reply_to + ".", casl_class: "internal" }); } catch (e) { r = { error: String(e && e.message || e) }; }
    await agLog(env, tenant.owner_user_id, "send_domain_test", JSON.stringify({ tenant_id: tenant.id, ok: !r.error, by: by }));
    return agSdBack(!r.error, r.error ? name + ": test failed: " + r.error : name + ": test sent to " + to + " from " + sd.from + " (Reply-To " + sd.reply_to + "). Check it arrived and was not marked as spam.");
  }
  if (action === "remove") {
    const res = await agSdCall(env, "DELETE", "/domains/" + encodeURIComponent(cfg.resend_id));
    delete ts.send_domain; await agTenantSettingsSave(env, tenant, ts);
    await agLog(env, tenant.owner_user_id, "send_domain_set", JSON.stringify({ tenant_id: tenant.id, action: "remove", domain: cfg.domain, resend_deleted: res.ok, by: by }));
    return agSdBack(true, name + ": " + cfg.domain + " removed" + (res.ok || res.status === 404 ? " (also deleted in Resend)." : "; Resend did not delete it (" + agSdErr(res) + "), delete it there by hand."));
  }
  return agSdBack(false, "Unknown action.");
}
async function agSendDomainCardHtml(env, url) {
  await agEnsureTables(env);
  const esc = agEsc, inp = "background:#111;color:#f5f5f7;border:1px solid #333;border-radius:8px;padding:6px 8px;";
  const tenants = ((await env.DB.prepare("SELECT * FROM ag_tenants ORDER BY id").all()).results) || [];
  const act = function(tid, action, label, extra, primary, confirmText) { return "<form method=\"POST\" action=\"/api/admin/agent/tenants/" + tid + "/senddomain\" style=\"display:inline;\"><input type=\"hidden\" name=\"action\" value=\"" + action + "\">" + (extra || "") + "<button class=\"admin-btn" + (primary ? " primary" : "") + "\" type=\"submit\"" + (confirmText ? " onclick=\"return confirm('" + esc(confirmText).replace(/'/g, "") + "')\"" : "") + ">" + label + "</button></form>"; };
  const rows = [];
  for (let i = 0; i < tenants.length; i++) {
    const t = tenants[i], c = agSdCfg(t);
    if (!c) { rows.push("<tr data-senddomain-tenant=\"" + t.id + "\"><td><b>" + esc(t.name) + "</b><div style=\"font-size:12px;color:#a1a1a6;\">#" + t.id + " · " + esc(t.segment) + "</div></td><td><span class=\"admin-badge\">not set</span></td><td><form method=\"POST\" action=\"/api/admin/agent/tenants/" + t.id + "/senddomain\" style=\"display:flex;gap:6px;flex-wrap:wrap;\"><input type=\"hidden\" name=\"action\" value=\"add\"><input name=\"domain\" placeholder=\"theirdomain.ca\" autocomplete=\"off\" style=\"" + inp + "min-width:200px;\"><button class=\"admin-btn\" type=\"submit\">Add in Resend</button></form></td></tr>"); continue; }
    const users = ((await env.DB.prepare("SELECT id, name, email, role FROM ag_users WHERE tenant_id = ? ORDER BY CASE role WHEN 'owner' THEN 0 ELSE 1 END, id").bind(t.id).all()).results) || [];
    const verified = c.status === "verified";
    const badge = c.on ? "<span class=\"admin-badge won\">ON</span>" : verified ? "<span class=\"admin-badge\" style=\"white-space:nowrap;\">verified · OFF</span>" : "<span class=\"admin-badge\" style=\"color:#ffd60a;white-space:nowrap;\">" + esc(String(c.status || "").replace(/_/g, " ")) + "</span>";
    const recs = (c.records || []).map(function(r) { return "<tr><td>" + esc(r.type) + "</td><td style=\"word-break:break-all;\"><code>" + esc(r.name) + "</code></td><td style=\"word-break:break-all;max-width:360px;\"><code style=\"font-size:11px;\">" + esc(r.value) + "</code></td><td>" + (r.priority != null ? r.priority : "") + "</td><td>" + esc(r.status || "") + "</td></tr>"; }).join("");
    const senders = "<form method=\"POST\" action=\"/api/admin/agent/tenants/" + t.id + "/senddomain\"><input type=\"hidden\" name=\"action\" value=\"senders\">" + users.map(function(u) { const cur = c.senders ? c.senders[String(u.id)] || "" : ""; const guess = String(u.email || "").split("@")[0] + "@" + c.domain; return "<div style=\"display:flex;gap:6px;align-items:center;margin:3px 0;font-size:12px;\"><span style=\"width:130px;flex:none;\">" + esc(u.name || u.email) + (u.role === "owner" ? " (owner)" : "") + "</span><input name=\"from_" + u.id + "\" value=\"" + esc(cur) + "\" placeholder=\"" + esc(guess) + "\" autocomplete=\"off\" style=\"" + inp + "width:190px;font-size:12px;\"></div>"; }).join("") + "<button class=\"admin-btn\" type=\"submit\" style=\"margin-top:4px;\">Save From addresses</button></form>";
    rows.push("<tr data-senddomain-tenant=\"" + t.id + "\"><td><b>" + esc(t.name) + "</b><div style=\"font-size:12px;color:#a1a1a6;\">#" + t.id + " · " + esc(t.segment) + "</div></td><td style=\"min-width:170px;\">" + badge + "<div style=\"font-size:12px;color:#a1a1a6;margin-top:4px;text-transform:none;word-break:break-all;\">" + esc(c.domain) + "<br>checked " + esc(String(c.checked_at || "").slice(0, 16).replace("T", " ")) + " UTC" + (c.error ? "<br><span style=\"color:#ffd60a;\">" + esc(c.error) + "</span>" : "") + (c.off_reason ? "<br><span style=\"color:#ffd60a;\">switched off: " + esc(c.off_reason) + "</span>" : "") + "</div></td>" +
      "<td>" + senders + "<div style=\"display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;\">" + act(t.id, "check", "Check now") +
        (verified ? (c.on ? act(t.id, "off", "Turn off") : act(t.id, "on", "Turn on", "", true, "Send automatic emails and emails of members without a mailbox from " + c.domain + "?")) : "") +
        act(t.id, "bcc", c.bcc ? "Copy to agent: on" : "Copy to agent: off", "<input type=\"hidden\" name=\"bcc\" value=\"" + (c.bcc ? "0" : "1") + "\">") +
        act(t.id, "remove", "Remove", "", false, "Remove " + c.domain + " here and in Resend?") + "</div>" +
        (verified ? "<form method=\"POST\" action=\"/api/admin/agent/tenants/" + t.id + "/senddomain\" style=\"display:flex;gap:6px;margin-top:6px;\"><input type=\"hidden\" name=\"action\" value=\"test\"><input name=\"test_to\" placeholder=\"send a test to…\" autocomplete=\"off\" style=\"" + inp + "font-size:12px;\"><button class=\"admin-btn\" type=\"submit\">Send test</button></form>" : "") + "</td></tr><tr data-senddomain-dns=\"" + t.id + "\">" + "<td colspan=\"3\" style=\"padding-top:0;\">" + (recs ? "<table class=\"admin-table\" style=\"font-size:12px;\"><thead><tr><th>Type</th><th>Name</th><th>Value</th><th>Prio</th><th>Status</th></tr></thead><tbody>" + recs + "</tbody></table>" : "<span style=\"font-size:12px;color:#a1a1a6;\">No records returned yet.</span>") + "<div style=\"font-size:12px;color:#a1a1a6;margin-top:6px;\">Keep their DMARC record as it is (DKIM above aligns with " + esc(c.domain) + ").</div></td>" + "</tr>");
  }
  const q = url && url.searchParams ? url.searchParams : new URLSearchParams();
  const notice = q.get("sd") ? { ok: q.get("sd") === "ok", text: q.get("msg") || "" } : null;
  return "<div class=\"admin-card\" id=\"senddomain\" style=\"margin-top:18px;\"><h2 style=\"margin:0 0 4px;font-size:17px;\">Sending domain</h2>" +
    "<p style=\"margin:0 0 12px;color:#a1a1a6;font-size:13px;\">Send a team's automatic emails from its own domain through Resend: From the agent's address there, Reply-To the agent's real mailbox. Add the domain, give the three DNS records to whoever manages it, press Check now. Nothing is sent from a domain until Resend says it is verified and you switch it on. It is used for automatic sends (autopilot, showings, follow-up cadences) and for members with no Outlook or Gmail connected; taps by members with a mailbox, and replies to their inbox, stay in their mailbox.</p>" +
    (notice ? "<div class=\"admin-badge " + (notice.ok ? "won" : "lost") + "\" data-sd-notice style=\"display:inline-block;margin:0 0 12px;text-transform:none;letter-spacing:0;font-size:13px;font-weight:600;line-height:1.7;white-space:normal;max-width:100%;\">" + agAdminNoticeHtml(notice.text) + "</div>" : "") +
    "<div class=\"admin-table-wrap\"><table class=\"admin-table\"><thead><tr><th>Tenant</th><th>Domain</th><th>From addresses + actions</th></tr></thead><tbody>" + (rows.join("") || "<tr><td colspan=\"3\"><div class=\"admin-empty\">No tenants yet.</div></td></tr>") + "</tbody></table></div></div>";
}
