/* ---------- B2 Lead copy to the team's CRM (ONBOARD-B2, 2026-12-17; Andrade Phase 1 plan; generic) ----------
   Per tenant (Admin → Customers → "Lead copy"): copy every new lead to an email address (e.g. a BoldTrail Lead Dropbox) or an https
   webhook (e.g. a Zapier catch hook). Ships OFF: staff set the target, send a test, then switch it on. Only leads that arrive while it is on
   are copied (no back-fill). Same queue rules as the Follow Up Boss write-back (b0_team.js): queued row, up to AG_FUB_PUSH_MAX_TRIES tries
   with 10/20/40/80-minute backoff on the 5-minute cron, then "failed" + an info@ alert. A copy is tried once right away when the lead lands.
   Setting: ag_tenants.settings_json.lead_copy = { target, kind: email|webhook, on, set_at, set_by }. Queue: ag_lead_copies.
   Routes (staff): POST /api/admin/agent/tenants/<id>/leadcopy {target, on, remove}, POST /api/admin/agent/tenants/<id>/leadcopy/test,
   POST /api/admin/agent/leadcopy/<copy id>/retry. */
let agLeadCopyReady = false;
async function agLeadCopyEnsure(env) {
  if (agLeadCopyReady) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS ag_lead_copies (id INTEGER PRIMARY KEY AUTOINCREMENT, tenant_id INTEGER NOT NULL, client_id INTEGER, kind TEXT NOT NULL, target TEXT NOT NULL, payload_json TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'queued', tries INTEGER NOT NULL DEFAULT 0, last_at TEXT, error TEXT, test INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, sent_at TEXT)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS ag_lead_copies_tenant ON ag_lead_copies (tenant_id, status, id)").run();
  agLeadCopyReady = true;
}
function agLeadCopyCfg(tenant) { const s = agTenantSettings(tenant); return s.lead_copy && typeof s.lead_copy === "object" && s.lead_copy.target ? s.lead_copy : null; }
function agLeadCopyTarget(v) {
  const t = String(v || "").trim();
  if (agEmailOk(t.toLowerCase())) return { kind: "email", target: t.toLowerCase() };
  if (/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(:\d+)?(\/\S*)?$/i.test(t) && t.length <= 500 && !/^https:\/\/([a-z0-9-]+\.)*nrgtech\.ca(\/|:|$)/i.test(t)) return { kind: "webhook", target: t };
  return null;
}
/* parser-friendly: one "Field: value" per line, same order every time */
function agLeadCopyPayload(tenant, client, lead, info) {
  const parts = String(client.name || "").trim().split(/\s+/).filter(Boolean);
  return { event: "lead.created", tenant: tenant.name, received_at: agNow(), first_name: parts[0] || "", last_name: parts.slice(1).join(" "), name: client.name || "",
    email: client.email || "", phone: client.phone || "", source: lead.source || "website", lead_type: String(lead.category || "lead").replace(/_/g, " "), request: (info && info.request) || "",
    property: (info && info.property) || "", listing_url: (info && info.url) || "", message: lead.message || "", consent: lead.consent ? "express (ticked the consent box)" : "implied (inquiry only, no marketing consent)",
    nrg_client_id: client.id || null };
}
function agLeadCopyText(p, id) {
  return ["First Name: " + p.first_name, "Last Name: " + p.last_name, "Email: " + p.email, "Phone: " + p.phone, "Source: " + p.source, "Lead Type: " + p.lead_type, "Request: " + p.request,
    "Property: " + p.property, "Listing URL: " + p.listing_url, "Message: " + String(p.message || "").replace(/\r?\n/g, " "), "Consent: " + p.consent, "Received: " + p.received_at, "Lead ID: NRG-" + id, "Sent by NRG Agent for " + p.tenant].join("\n");
}
async function agLeadCopySend(env, row) {
  let p = {}; try { p = JSON.parse(row.payload_json); } catch (e) { return { ok: false, error: "bad payload" }; }
  try {
    if (row.kind === "email") {
      if (AG_ONBOARD_TEST_EMAIL.test(row.target)) return { ok: true }; /* journey address: logged as sent, never emailed */
      if (!env.RESEND_API_KEY) return { ok: false, error: "email is not configured" };
      const text = agLeadCopyText(p, row.id);
      const body = { from: "NRG Agent Leads <hello@send.nrgtech.ca>", to: [row.target], subject: (row.test ? "[TEST] " : "") + "New lead: " + (p.name || p.email || p.phone) + " (" + p.source + ")", text: text,
        html: "<pre style=\"font-family:ui-monospace,Menlo,monospace;font-size:13px;line-height:1.5;white-space:pre-wrap\">" + agEsc(text) + "</pre>" };
      if (p.email && agEmailOk(p.email)) body.reply_to = p.email; /* replying in the CRM reaches the lead */
      const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { "content-type": "application/json", "Authorization": "Bearer " + env.RESEND_API_KEY }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
      if (r.ok) return { ok: true };
      let d = {}; try { d = await r.json(); } catch (e) { d = {}; }
      return { ok: false, error: agClip(d.message || ("Resend HTTP " + r.status), 200) };
    }
    const r = await fetch(row.target, { method: "POST", headers: { "content-type": "application/json", "user-agent": "NRG-Agent-LeadCopy/1" }, body: JSON.stringify(Object.assign({ id: "NRG-" + row.id, test: !!row.test }, p)), redirect: "manual", signal: AbortSignal.timeout(15000) });
    return r.status >= 200 && r.status < 300 ? { ok: true } : { ok: false, error: "webhook HTTP " + r.status };
  } catch (e) { return { ok: false, error: agClip(String(e && e.message || e), 200) }; }
}
async function agLeadCopyTry(env, tenant, row) {
  const n = (Number(row.tries) || 0) + 1, now = agNow(), res = await agLeadCopySend(env, row);
  if (res.ok) { await env.DB.prepare("UPDATE ag_lead_copies SET status = 'sent', tries = ?, last_at = ?, sent_at = ?, error = NULL WHERE id = ?").bind(n, now, now, row.id).run(); return true; }
  const failed = n >= AG_FUB_PUSH_MAX_TRIES;
  await env.DB.prepare("UPDATE ag_lead_copies SET status = ?, tries = ?, last_at = ?, error = ? WHERE id = ?").bind(failed ? "failed" : "queued", n, now, res.error, row.id).run();
  if (failed && !row.test) { try { await agAlert(env, "lead_copy_" + tenant.id, "Lead copy failed for " + tenant.name, "<p>Lead copy NRG-" + row.id + " to " + agEsc(row.target) + " failed after " + n + " tries: " + agEsc(res.error) + "</p><p>Retry it in Admin → Customers → Lead copy.</p>", 24 * 60); } catch (e) { /* best effort */ } }
  return false;
}
/* called from agLeadProcess for every lead (web form, portal email); never blocks the lead */
async function agLeadCopyQueue(env, tenant, client, lead, info) {
  const cfg = agLeadCopyCfg(tenant);
  if (!cfg || cfg.on !== true) return null;
  await agLeadCopyEnsure(env);
  const r = await env.DB.prepare("INSERT INTO ag_lead_copies (tenant_id, client_id, kind, target, payload_json, status, created_at) VALUES (?,?,?,?,?,?,?)").bind(tenant.id, client.id, cfg.kind, cfg.target, JSON.stringify(agLeadCopyPayload(tenant, client, lead, info)), "queued", agNow()).run();
  const row = await env.DB.prepare("SELECT * FROM ag_lead_copies WHERE id = ?").bind(r.meta.last_row_id).first();
  const ok = await agLeadCopyTry(env, tenant, row);
  await agLog(env, tenant.owner_user_id, "lead_copied", "NRG-" + row.id + " " + (ok ? "sent" : "queued for retry"));
  return { id: row.id, sent: ok };
}
/* cron (owner's pass, next to the FUB write-back): retries with backoff 10/20/40/80 min; works off too, so nothing queued is lost */
async function agLeadCopyPending(env, tenant, opts) {
  opts = opts || {};
  await agLeadCopyEnsure(env);
  const rows = ((await env.DB.prepare("SELECT * FROM ag_lead_copies WHERE tenant_id = ? AND status = 'queued' ORDER BY id LIMIT 10").bind(tenant.id).all()).results) || [];
  const out = { sent: 0, failed: 0, waiting: 0 };
  for (let i = 0; i < rows.length; i++) {
    const c = rows[i], tries = Number(c.tries) || 0;
    if (!opts.force && tries > 0 && c.last_at && new Date(c.last_at).getTime() > Date.now() - Math.pow(2, tries) * 5 * 60000) { out.waiting++; continue; }
    if (await agLeadCopyTry(env, tenant, c)) out.sent++; else out.failed++;
  }
  return out;
}

/* ---------- B2 admin ---------- */
function agLeadCopyBack(ok, text) { return new Response(null, { status: 303, headers: { "Location": "/admin/customers?lc=" + (ok ? "ok" : "error") + "&msg=" + encodeURIComponent(text) + "#leadcopy" } }); }
async function agAdminLeadCopySet(request, env, tenantId, session) {
  await agEnsureTables(env);
  const tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(tenantId).first();
  if (!tenant) return agLeadCopyBack(false, "No such tenant.");
  let form; try { form = await request.formData(); } catch (e) { return agLeadCopyBack(false, "Bad form."); }
  const ts = agTenantSettings(tenant), cur = agLeadCopyCfg(tenant), by = agOnboardBy(session);
  if (form.get("remove") === "1") { delete ts.lead_copy; await agTenantSettingsSave(env, tenant, ts); await agLog(env, tenant.owner_user_id, "lead_copy_set", JSON.stringify({ tenant_id: tenant.id, removed: true, by: by })); return agLeadCopyBack(true, tenant.name + ": lead copy removed. Nothing is copied."); }
  const raw = String(form.get("target") || "").trim();
  const t = raw ? agLeadCopyTarget(raw) : (cur ? { kind: cur.kind, target: cur.target } : null);
  if (!t) return agLeadCopyBack(false, raw ? "Enter an email address or an https:// webhook link (not on nrgtech.ca)." : "Enter where the leads should go first.");
  const on = form.get("on") === "1" ? true : form.get("on") === "0" ? false : (cur && cur.target === t.target ? cur.on === true : false); /* a new target always starts OFF */
  ts.lead_copy = { target: t.target, kind: t.kind, on: on, set_at: agNow(), set_by: by };
  await agTenantSettingsSave(env, tenant, ts);
  await agLog(env, tenant.owner_user_id, "lead_copy_set", JSON.stringify({ tenant_id: tenant.id, kind: t.kind, on: on, by: by }));
  return agLeadCopyBack(true, tenant.name + ": lead copy to " + t.target + " is " + (on ? "ON. Every new lead is copied there." : "saved and OFF. Send a test, then switch it on."));
}
async function agAdminLeadCopyTest(request, env, tenantId, session) {
  await agEnsureTables(env); await agLeadCopyEnsure(env);
  const tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(tenantId).first();
  if (!tenant) return agLeadCopyBack(false, "No such tenant.");
  const cfg = agLeadCopyCfg(tenant);
  if (!cfg) return agLeadCopyBack(false, tenant.name + ": set the target first.");
  const p = agLeadCopyPayload(tenant, { id: null, name: "Test Lead NRG Agent", email: "lead-copy-test@nrgtech.ca", phone: "+16135550100" }, { source: "NRG Agent test", category: "buyer", message: "This is a test lead from NRG Agent. You can delete it.", consent: false }, { request: "Test", property: "123 Example Street, Ottawa", url: "" });
  const r = await env.DB.prepare("INSERT INTO ag_lead_copies (tenant_id, client_id, kind, target, payload_json, status, test, created_at) VALUES (?,?,?,?,?,?,?,?)").bind(tenant.id, null, cfg.kind, cfg.target, JSON.stringify(p), "queued", 1, agNow()).run();
  const row = await env.DB.prepare("SELECT * FROM ag_lead_copies WHERE id = ?").bind(r.meta.last_row_id).first();
  const ok = await agLeadCopyTry(env, tenant, row);
  if (!ok) await env.DB.prepare("UPDATE ag_lead_copies SET status = 'failed' WHERE id = ?").bind(row.id).run(); /* a test is never retried */
  await agLog(env, tenant.owner_user_id, "lead_copy_test", JSON.stringify({ tenant_id: tenant.id, id: row.id, ok: ok, by: agOnboardBy(session) }));
  const after = await env.DB.prepare("SELECT error FROM ag_lead_copies WHERE id = ?").bind(row.id).first();
  return agLeadCopyBack(ok, tenant.name + ": test lead NRG-" + row.id + (ok ? " sent to " + cfg.target + ". Check that it arrived in the CRM." : " failed: " + ((after && after.error) || "unknown error")));
}
async function agAdminLeadCopyRetry(request, env, copyId, session) {
  await agEnsureTables(env); await agLeadCopyEnsure(env);
  const row = await env.DB.prepare("SELECT * FROM ag_lead_copies WHERE id = ?").bind(copyId).first();
  if (!row) return agLeadCopyBack(false, "No such lead copy.");
  if (row.status !== "failed" || row.test) return agLeadCopyBack(false, "Only a failed lead copy can be retried.");
  const tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(row.tenant_id).first();
  await env.DB.prepare("UPDATE ag_lead_copies SET status = 'queued', tries = 0, error = NULL WHERE id = ?").bind(row.id).run();
  const ok = await agLeadCopyTry(env, tenant, Object.assign({}, row, { tries: 0 }));
  await agLog(env, tenant.owner_user_id, "lead_copy_retry", JSON.stringify({ id: row.id, ok: ok, by: agOnboardBy(session) }));
  return agLeadCopyBack(ok, "NRG-" + row.id + (ok ? " sent." : " failed again; it retries on the next runs."));
}
async function agLeadCopyCardHtml(env, url) {
  await agEnsureTables(env); await agLeadCopyEnsure(env);
  const esc = agEsc, inp = "background:#111;color:#f5f5f7;border:1px solid #333;border-radius:8px;padding:6px 8px;";
  const tenants = ((await env.DB.prepare("SELECT * FROM ag_tenants ORDER BY id").all()).results) || [];
  const rows = [];
  for (let i = 0; i < tenants.length; i++) {
    const t = tenants[i], c = agLeadCopyCfg(t);
    const recent = ((await env.DB.prepare("SELECT id, status, tries, error, test, created_at, sent_at, json_extract(payload_json, '$.name') AS name FROM ag_lead_copies WHERE tenant_id = ? ORDER BY id DESC LIMIT 5").bind(t.id).all()).results) || [];
    const counts = await env.DB.prepare("SELECT SUM(CASE WHEN status = 'sent' AND test = 0 THEN 1 ELSE 0 END) AS sent, SUM(CASE WHEN status = 'queued' THEN 1 ELSE 0 END) AS queued, SUM(CASE WHEN status = 'failed' AND test = 0 THEN 1 ELSE 0 END) AS failed FROM ag_lead_copies WHERE tenant_id = ?").bind(t.id).first();
    const state = !c ? "<span class=\"admin-badge\">not set</span>" : c.on ? "<span class=\"admin-badge won\">ON</span>" : "<span class=\"admin-badge\">OFF</span>";
    const list = recent.map(function(r) { return "<div style=\"font-size:12px;color:" + (r.status === "failed" ? "#ffd60a" : "#a1a1a6") + ";\">NRG-" + r.id + (r.test ? " (test)" : "") + " · " + esc(r.name || "") + " · " + esc(r.status) + (r.status === "sent" ? " " + esc(String(r.sent_at || "").slice(0, 16).replace("T", " ")) + " UTC" : r.tries ? " after " + r.tries + " tr" + (r.tries === 1 ? "y" : "ies") : "") + (r.error ? " · " + esc(agClip(r.error, 80)) : "") +
      (r.status === "failed" && !r.test ? " <form method=\"POST\" action=\"/api/admin/agent/leadcopy/" + r.id + "/retry\" style=\"display:inline;\"><button class=\"admin-btn\" type=\"submit\" style=\"font-size:11px;padding:2px 8px;\">Retry</button></form>" : "") + "</div>"; }).join("");
    rows.push("<tr data-leadcopy-tenant=\"" + t.id + "\"><td><b>" + esc(t.name) + "</b><div style=\"font-size:12px;color:#a1a1a6;\">#" + t.id + " · " + esc(t.segment) + "</div></td><td>" + state + (c ? "<div style=\"font-size:12px;color:#a1a1a6;margin-top:4px;text-transform:none;\">" + esc(c.kind) + " · " + esc(c.target) + "</div>" : "") +
      "<div style=\"font-size:12px;color:#a1a1a6;\">" + (Number(counts && counts.sent) || 0) + " copied · " + (Number(counts && counts.queued) || 0) + " queued · " + (Number(counts && counts.failed) || 0) + " failed</div></td>" +
      "<td><form method=\"POST\" action=\"/api/admin/agent/tenants/" + t.id + "/leadcopy\" style=\"display:flex;gap:6px;flex-wrap:wrap;align-items:center;\"><input name=\"target\" placeholder=\"Lead Dropbox email or https:// webhook\" value=\"" + esc(c ? c.target : "") + "\" autocomplete=\"off\" style=\"" + inp + "min-width:260px;\"><button class=\"admin-btn\" type=\"submit\">Save</button></form>" +
      (c ? "<div style=\"display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;\"><form method=\"POST\" action=\"/api/admin/agent/tenants/" + t.id + "/leadcopy/test\"><button class=\"admin-btn\" type=\"submit\">Send test</button></form>" +
        "<form method=\"POST\" action=\"/api/admin/agent/tenants/" + t.id + "/leadcopy\"><input type=\"hidden\" name=\"on\" value=\"" + (c.on ? "0" : "1") + "\"><button class=\"admin-btn" + (c.on ? "" : " primary") + "\" type=\"submit\"" + (c.on ? "" : " onclick=\"return confirm('Copy every new lead of " + esc(t.name).replace(/'/g, "") + " to " + esc(c.target) + " from now on?')\"") + ">" + (c.on ? "Turn off" : "Turn on") + "</button></form>" +
        "<form method=\"POST\" action=\"/api/admin/agent/tenants/" + t.id + "/leadcopy\"><input type=\"hidden\" name=\"remove\" value=\"1\"><button class=\"admin-btn\" type=\"submit\" onclick=\"return confirm('Remove the lead copy target?')\">Remove</button></form></div>" : "") + "</td><td>" + (list || "<span style=\"font-size:12px;color:#a1a1a6;\">No copies yet.</span>") + "</td></tr>");
  }
  const q = url && url.searchParams ? url.searchParams : new URLSearchParams();
  const notice = q.get("lc") ? { ok: q.get("lc") === "ok", text: q.get("msg") || "" } : null;
  return "<div class=\"admin-card\" id=\"leadcopy\" style=\"margin-top:18px;\"><h2 style=\"margin:0 0 4px;font-size:17px;\">Lead copy to the team's CRM</h2>" +
    "<p style=\"margin:0 0 12px;color:#a1a1a6;font-size:13px;\">Copy every new lead (website form or portal email) to the customer's own CRM: an email address such as a BoldTrail Lead Dropbox, or an https webhook such as a Zapier catch hook. Each copy is plain \"Field: value\" lines (JSON for a webhook), retried up to " + AG_FUB_PUSH_MAX_TRIES + " times, and listed here. A new target starts OFF: send a test, check it arrived, then turn it on. Leads that came in before it was on are not copied.</p>" +
    (notice ? "<div class=\"admin-badge " + (notice.ok ? "won" : "lost") + "\" data-lc-notice style=\"display:inline-block;margin:0 0 12px;text-transform:none;letter-spacing:0;font-size:13px;font-weight:600;line-height:1.7;white-space:normal;max-width:100%;\">" + agAdminNoticeHtml(notice.text) + "</div>" : "") +
    "<div class=\"admin-table-wrap\"><table class=\"admin-table\"><thead><tr><th>Tenant</th><th>Copy</th><th>Target</th><th>Recent copies</th></tr></thead><tbody>" + (rows.join("") || "<tr><td colspan=\"4\"><div class=\"admin-empty\">No tenants yet.</div></td></tr>") + "</tbody></table></div></div>";
}
