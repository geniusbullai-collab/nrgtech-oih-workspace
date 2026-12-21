/* ---------- Customer onboarding (Andrade Phase 1 plan, approved 2026-12-16; generic for every tenant) ----------
   B1 "Prepare a customer" (Admin → Customers): staff create a tenant ahead of time with its owner and members. The ag_users rows exist
   (tenant_id + role) but nothing gives them access yet (no waitlist trial, no paid tier), so agAuthStart keeps refusing them with
   no_account and no email goes out. "Send invitations" turns the owner's nrg_agent_waitlist row into a trial (trial_ends = start + 14 days,
   or today + 14 when the start date has passed), then emails each user to sign in at app.nrgtech.ca with that address.
   State: ag_tenants.settings_json.prepared = { at, by, trial_start, brokerage, reminders, invited_at, trial_ends, invites: { email: { at, sent } } }.
   Routes (staff only, admin router in a5_admin.js): POST /api/admin/agent/prepare, POST /api/admin/agent/tenants/<id>/invite (resend=1 re-emails
   only), POST /api/admin/agent/tenants/<id>/unprepare (before invitations and before any sign-in only). Marker ONBOARD-B1. */
const AG_ONBOARD_TEST_EMAIL = /^journey-[a-z0-9-]+@nrgtech\.ca$/; /* journey/harness addresses: never emailed */
function agOnboardState(tenant) { const s = agTenantSettings(tenant); return s.prepared && typeof s.prepared === "object" ? s.prepared : null; }
/* true while the user's tenant is prepared and its invitations are not sent (sign-in stays refused, the purge leaves them alone) */
async function agOnboardWaiting(env, email) {
  try {
    const u = await env.DB.prepare("SELECT t.settings_json FROM ag_users u JOIN ag_tenants t ON t.id = u.tenant_id WHERE u.email = ?").bind(String(email || "").toLowerCase()).first();
    if (!u) return false;
    const p = agOnboardState(u);
    return !!(p && !p.invited_at);
  } catch (e) { return false; }
}
/* "Name, email" / "Name <email>" / "email" per line */
function agOnboardParseMembers(text) {
  const out = [], lines = String(text || "").split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const m = /([^\s<>,;]+@[^\s<>,;]+\.[^\s<>,;]+)/.exec(line);
    if (!m) return { error: "Line " + (i + 1) + " has no email address: " + agClip(line, 60) };
    const email = m[1].toLowerCase(), name = agClip(line.replace(m[0], "").replace(/[<>,;]/g, " ").replace(/\s+/g, " ").trim(), 120);
    if (!agEmailOk(email)) return { error: "Line " + (i + 1) + ": " + email + " is not a valid email address." };
    out.push({ name: name || null, email: email });
  }
  return { members: out };
}
function agOnboardDateOk(d) { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d || ""))) return false; const t = new Date(d + "T12:00:00Z"); return !isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d; }
/* start in the future: midnight Ottawa (EST, UTC-5; an hour off in summer, which does not matter for a 14-day trial) + trial days; start passed or today: now + trial days */
function agOnboardTrialEnds(start, today) {
  const days = OFFER_2027.terms.trialDays;
  if (start > today) return new Date(new Date(start + "T05:00:00Z").getTime() + days * 86400000).toISOString();
  return new Date(Date.now() + days * 86400000).toISOString();
}
function agOnboardDay(iso) { try { return new Date(iso).toLocaleDateString("en-CA", { timeZone: AG_TZ, weekday: "short", month: "short", day: "numeric", year: "numeric" }); } catch (e) { return String(iso || "").slice(0, 10); } }
function agOnboardBack(ok, text) { return new Response(null, { status: 303, headers: { "Location": "/admin/customers?prep=" + (ok ? "ok" : "error") + "&msg=" + encodeURIComponent(text) + "#prepare" } }); }
function agOnboardBy(session) { return session && (session.username || session.email || session.user) ? String(session.username || session.email || session.user) : "staff"; }

async function agAdminPrepareCustomer(request, env, session) {
  await agEnsureTables(env);
  let form; try { form = await request.formData(); } catch (e) { return agOnboardBack(false, "Bad form."); }
  const g = function(k, n) { return agClip(String(form.get(k) || "").trim(), n || 200); };
  const name = g("name", 120), segment = g("segment", 20), brokerage = g("brokerage", 160), start = g("trial_start", 10);
  const ownerName = g("owner_name", 120), ownerEmail = g("owner_email", 200).toLowerCase(), reminders = form.get("reminders") === "1";
  if (!name) return agOnboardBack(false, "Add the customer's name (the team or agent name).");
  if (["solo", "team", "brokerage"].indexOf(segment) < 0) return agOnboardBack(false, "Pick solo, team or brokerage.");
  if (!ownerName || !agEmailOk(ownerEmail)) return agOnboardBack(false, "Add the owner's name and a valid email address.");
  if (!agOnboardDateOk(start)) return agOnboardBack(false, "Pick the trial start date.");
  const today = agLocalParts().date;
  if (start > agAddDays(today, 180)) return agOnboardBack(false, "The trial start is more than 6 months away.");
  const parsed = agOnboardParseMembers(form.get("members"));
  if (parsed.error) return agOnboardBack(false, parsed.error);
  const members = parsed.members.filter(function(m) { return m.email !== ownerEmail; });
  const seg = OFFER_2027.segments[segment];
  if (segment === "solo" && members.length) return agOnboardBack(false, "A solo account has no members. Pick team or brokerage, or clear the members.");
  if (1 + members.length > seg.seatsIncluded) return agOnboardBack(false, seg.label + " includes " + seg.seatsIncluded + " seats; this list has " + (1 + members.length) + " people.");
  const all = [ownerEmail].concat(members.map(function(m) { return m.email; }));
  for (let i = 0; i < all.length; i++) {
    if (all.indexOf(all[i]) !== i) return agOnboardBack(false, all[i] + " is listed twice.");
    const u = await env.DB.prepare("SELECT id, tenant_id FROM ag_users WHERE email = ?").bind(all[i]).first();
    if (u) return agOnboardBack(false, all[i] + " already has an NRG Agent account" + (u.tenant_id ? " (tenant #" + u.tenant_id + ")" : "") + ". Nothing was created.");
    const a = await agAccess(env, all[i]);
    if (a.allowed) return agOnboardBack(false, all[i] + " already has NRG Agent access (" + (a.label || a.plan) + "). Nothing was created.");
  }
  const now = agNow(), by = agOnboardBy(session);
  const prepared = { at: now, by: by, trial_start: start, brokerage: brokerage || null, reminders: reminders, invited_at: null, trial_ends: null, invites: {} };
  let ownerId = null, tenantId = null;
  try {
    await env.DB.prepare("INSERT INTO ag_users (email, name, segment, brokerage, settings_json, created_at, role) VALUES (?,?,?,?,?,?,?)").bind(ownerEmail, ownerName, segment, brokerage || null, "{}", now, "owner").run();
    ownerId = (await env.DB.prepare("SELECT id FROM ag_users WHERE email = ?").bind(ownerEmail).first()).id;
    const r = await env.DB.prepare("INSERT INTO ag_tenants (slug, name, segment, owner_user_id, settings_json, created_at, updated_at) VALUES (?,?,?,?,?,?,?)").bind(null, name, segment, ownerId, JSON.stringify({ prepared: prepared }), now, now).run();
    tenantId = r.meta.last_row_id;
    await env.DB.prepare("UPDATE ag_users SET tenant_id = ? WHERE id = ?").bind(tenantId, ownerId).run();
    for (let i = 0; i < members.length; i++) {
      await env.DB.prepare("INSERT INTO ag_users (email, name, segment, brokerage, settings_json, created_at, tenant_id, role) VALUES (?,?,?,?,?,?,?,?)").bind(members[i].email, members[i].name, segment, brokerage || null, "{}", now, tenantId, "member").run();
    }
  } catch (e) {
    /* undo a half-made customer so the form can simply be sent again */
    try { if (tenantId) { await env.DB.prepare("DELETE FROM ag_users WHERE tenant_id = ?").bind(tenantId).run(); await env.DB.prepare("DELETE FROM ag_tenants WHERE id = ?").bind(tenantId).run(); } if (ownerId) await env.DB.prepare("DELETE FROM ag_users WHERE id = ?").bind(ownerId).run(); } catch (e2) { /* reported below */ }
    return agOnboardBack(false, "Could not create the customer: " + agClip(String(e && e.message || e), 140));
  }
  await agLog(env, ownerId, "tenant_prepared", JSON.stringify({ tenant_id: tenantId, segment: segment, users: all.length, trial_start: start, by: by }));
  return agOnboardBack(true, name + " is prepared as tenant #" + tenantId + " (" + all.length + " user" + (all.length === 1 ? "" : "s") + "). Nobody can sign in and nothing was emailed. Set the lead key, texting number and feed below, then press Send invitations on " + agOnboardDay(start + "T17:00:00Z") + ".");
}

function agOnboardMailHtml(first, intro, email, endsIso, extra) {
  return "<div style=\"font-family:Inter,Arial,sans-serif;font-size:15px;line-height:1.6;color:#13131a;max-width:560px\"><p>Hi " + agEsc(first || "there") + ",</p><p>" + intro + "</p>" +
    "<p><b>To start:</b> open <a href=\"https://app.nrgtech.ca\" style=\"color:#1f7d90\">app.nrgtech.ca</a> on your phone, enter this email address (" + agEsc(email) + "), and we send you a 6-digit code. On iPhone tap Share, then Add to Home Screen, and turn on notifications in More.</p>" +
    "<p>Your " + OFFER_2027.terms.trialDays + "-day trial runs until <b>" + agEsc(agOnboardDay(endsIso)) + "</b>.</p>" + (extra || "") +
    "<p>Questions? Reply to this email; a person answers.</p><p style=\"color:#676a76\">NRG Agent by NRGTech · Ottawa</p></div>";
}
async function agAdminInviteCustomer(request, env, tenantId, session) {
  await agEnsureTables(env);
  let form; try { form = await request.formData(); } catch (e) { return agOnboardBack(false, "Bad form."); }
  const resend = form.get("resend") === "1";
  const tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(tenantId).first();
  if (!tenant) return agOnboardBack(false, "No such tenant.");
  const ts = agTenantSettings(tenant), p = agOnboardState(tenant);
  if (!p) return agOnboardBack(false, tenant.name + " was not prepared here; its owner signed up on their own.");
  if (p.invited_at && !resend) return agOnboardBack(false, tenant.name + ": invitations already went out on " + agOnboardDay(p.invited_at) + ". Use Resend to email them again.");
  if (!p.invited_at && resend) return agOnboardBack(false, tenant.name + ": nothing to resend yet. Press Send invitations.");
  const owner = await env.DB.prepare("SELECT * FROM ag_users WHERE id = ?").bind(tenant.owner_user_id).first();
  if (!owner) return agOnboardBack(false, tenant.name + " has no owner row.");
  const users = ((await env.DB.prepare("SELECT id, email, name, role FROM ag_users WHERE tenant_id = ? ORDER BY CASE WHEN id = ? THEN 0 ELSE 1 END, id").bind(tenant.id, owner.id).all()).results) || [];
  const now = agNow(), by = agOnboardBy(session);
  let ends = p.trial_ends;
  if (!resend) {
    ends = agOnboardTrialEnds(p.trial_start, agLocalParts().date);
    await ensureNrgAgentTrialColumns(env);
    const w = await env.DB.prepare("SELECT id, status FROM nrg_agent_waitlist WHERE email = ?").bind(owner.email).first();
    const skip = p.reminders ? null : JSON.stringify({ four_days: "skipped: prepared customer", last_day: "skipped: prepared customer", ended: "skipped: prepared customer" }); /* custom agreements: no self-serve "see the plans" mails */
    const consent = "Customer agreement with NRGTech; account prepared by staff (" + by + ")";
    if (w && w.status === "converted") { /* already paying: leave the row alone, access comes from the plan */ }
    else if (w) await env.DB.prepare("UPDATE nrg_agent_waitlist SET updated_at = ?, name = COALESCE(name, ?), segment = ?, company = COALESCE(?, company), status = 'trial', trial_ends = ?, plan = 'trial', reminder_json = ? WHERE id = ?").bind(now, owner.name || null, tenant.segment, p.brokerage || null, ends, skip, w.id).run();
    else await env.DB.prepare("INSERT INTO nrg_agent_waitlist (created_at, updated_at, email, name, segment, company, source, consent_text, consent_at, country, status, trial_ends, plan, reminder_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(now, now, owner.email, owner.name || null, tenant.segment, p.brokerage || null, "prepared by NRGTech (admin)", consent, now, "CA", "trial", ends, "trial", skip).run();
    await env.DB.prepare("UPDATE ag_users SET access_json = NULL WHERE tenant_id = ?").bind(tenant.id).run();
  }
  const others = users.filter(function(u) { return u.id !== owner.id; });
  const teamLine = others.length ? "<p>Your team on NRG Agent: " + others.map(function(u) { return agEsc(u.name || u.email); }).join(", ") + ". Each of them gets their own email with the same steps.</p>" : "";
  const invites = p.invites && typeof p.invites === "object" ? p.invites : {};
  let sent = 0, skipped = 0; const failed = [];
  for (let i = 0; i < users.length; i++) {
    const u = users[i], first = String(u.name || "").split(/\s+/)[0], isOwner = u.id === owner.id;
    const intro = isOwner ? "NRGTech has set up <b>" + agEsc(tenant.name) + "</b> on NRG Agent, the real estate assistant that lives on your phone. Your account is ready."
      : agEsc(owner.name || owner.email) + " added you to <b>" + agEsc(tenant.name) + "</b> on NRG Agent, the real estate assistant that lives on your phone. Your account is ready.";
    const subject = isOwner ? "Your NRG Agent account is ready" : (owner.name || tenant.name) + " added you to NRG Agent";
    let ok;
    if (AG_ONBOARD_TEST_EMAIL.test(u.email)) { ok = true; skipped++; }
    else { ok = await agResend(env, u.email, subject, agOnboardMailHtml(first, intro, u.email, ends, isOwner ? teamLine : "")); if (ok) sent++; else failed.push(u.email); }
    invites[u.email] = { at: now, sent: ok, test: AG_ONBOARD_TEST_EMAIL.test(u.email) || undefined };
  }
  p.invites = invites;
  if (!resend) { p.invited_at = now; p.invited_by = by; p.trial_ends = ends; } else p.resent_at = now;
  ts.prepared = p;
  await agTenantSettingsSave(env, tenant, ts);
  await agLog(env, owner.id, resend ? "tenant_reinvited" : "tenant_invited", JSON.stringify({ tenant_id: tenant.id, sent: sent, skipped_test: skipped, failed: failed.length, trial_ends: ends, by: by }));
  return agOnboardBack(!failed.length, tenant.name + ": " + (resend ? "invitations emailed again" : "invitations sent, trial until " + agOnboardDay(ends)) + ". " + sent + " emailed" + (skipped ? ", " + skipped + " test address" + (skipped === 1 ? "" : "es") + " not emailed" : "") + (failed.length ? ". Email failed for " + failed.join(", ") + ": press Resend" : "") + ".");
}
async function agAdminUnprepareCustomer(request, env, tenantId, session) {
  await agEnsureTables(env);
  const tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(tenantId).first();
  if (!tenant) return agOnboardBack(false, "No such tenant.");
  const p = agOnboardState(tenant);
  if (!p) return agOnboardBack(false, tenant.name + " was not prepared here.");
  if (p.invited_at) return agOnboardBack(false, tenant.name + ": invitations went out, so it can't be removed here.");
  const users = ((await env.DB.prepare("SELECT id, email FROM ag_users WHERE tenant_id = ?").bind(tenant.id).all()).results) || [];
  for (let i = 0; i < users.length; i++) { const s = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_sessions WHERE user_id = ?").bind(users[i].id).first(); if (s && s.c) return agOnboardBack(false, users[i].email + " has signed in, so " + tenant.name + " can't be removed here."); }
  for (let i = 0; i < users.length; i++) { await agDeleteUserData(env, users[i].id); await env.DB.prepare("DELETE FROM ag_users WHERE id = ?").bind(users[i].id).run(); }
  await env.DB.prepare("DELETE FROM ag_connections WHERE tenant_id = ?").bind(tenant.id).run();
  await env.DB.prepare("DELETE FROM ag_tenants WHERE id = ?").bind(tenant.id).run();
  await agLog(env, null, "tenant_unprepared", JSON.stringify({ tenant_id: tenant.id, users: users.length, by: agOnboardBy(session) }));
  return agOnboardBack(true, tenant.name + " (tenant #" + tenant.id + ") and its " + users.length + " user" + (users.length === 1 ? "" : "s") + " were removed.");
}

/* Admin → Customers card: the form, then every prepared tenant with its state and buttons */
async function agOnboardCardHtml(env, url) {
  await agEnsureTables(env);
  const esc = agEsc, inp = "background:#111;color:#f5f5f7;border:1px solid #333;border-radius:8px;padding:7px 9px;";
  const tenants = (((await env.DB.prepare("SELECT * FROM ag_tenants WHERE settings_json LIKE '%\"prepared\"%' ORDER BY id DESC LIMIT 50").all()).results) || []).filter(function(t) { return !!agOnboardState(t); });
  const rows = [];
  for (let i = 0; i < tenants.length; i++) {
    const t = tenants[i], p = agOnboardState(t);
    const users = ((await env.DB.prepare("SELECT u.id, u.email, u.name, u.role, u.last_seen_at, (SELECT COUNT(*) FROM ag_sessions s WHERE s.user_id = u.id) AS sessions FROM ag_users u WHERE u.tenant_id = ? ORDER BY CASE WHEN u.id = ? THEN 0 ELSE 1 END, u.id").bind(t.id, t.owner_user_id).all()).results) || [];
    const state = p.invited_at ? "<span class=\"admin-badge won\">invited " + esc(agOnboardDay(p.invited_at)) + "</span><div style=\"font-size:12px;color:#a1a1a6;margin-top:4px;\">Trial until " + esc(agOnboardDay(p.trial_ends)) + "</div>"
      : "<span class=\"admin-badge\">prepared, not invited</span><div style=\"font-size:12px;color:#a1a1a6;margin-top:4px;\">Trial start " + esc(agOnboardDay(p.trial_start + "T17:00:00Z")) + " · sign-in refused until invitations</div>";
    const list = users.map(function(u) { const inv = p.invites && p.invites[u.email]; return "<div style=\"font-size:12.5px;\">" + esc(u.name || "(no name)") + " · <span style=\"text-transform:none;\">" + esc(u.email) + "</span> · " + esc(u.role || "member") + (u.sessions ? " · <span style=\"color:#30d158;\">signed in</span>" : "") + (inv ? (inv.test ? " · test address" : inv.sent ? " · emailed" : " · <span style=\"color:#ffd60a;\">email failed</span>") : "") + "</div>"; }).join("");
    const act = p.invited_at
      ? "<form method=\"POST\" action=\"/api/admin/agent/tenants/" + t.id + "/invite\" onsubmit=\"return confirm('Email the sign-in steps to everyone on " + esc(t.name).replace(/'/g, "") + " again? The trial dates do not change.')\"><input type=\"hidden\" name=\"resend\" value=\"1\"><button class=\"admin-btn\" type=\"submit\">Resend invitations</button></form>"
      : "<div style=\"display:flex;gap:8px;flex-wrap:wrap;\"><form method=\"POST\" action=\"/api/admin/agent/tenants/" + t.id + "/invite\" onsubmit=\"return confirm('Start the trial for " + esc(t.name).replace(/'/g, "") + " and email all " + users.length + " user(s) now?')\"><button class=\"admin-btn primary\" type=\"submit\">Send invitations</button></form>" +
        "<form method=\"POST\" action=\"/api/admin/agent/tenants/" + t.id + "/unprepare\" onsubmit=\"return confirm('Remove " + esc(t.name).replace(/'/g, "") + " and its users? Only possible before invitations.')\"><button class=\"admin-btn\" type=\"submit\">Remove</button></form></div>";
    rows.push("<tr data-prepared-tenant=\"" + t.id + "\"><td><b>" + esc(t.name) + "</b><div style=\"font-size:12px;color:#a1a1a6;\">#" + t.id + " · " + esc(t.segment) + (p.brokerage ? " · " + esc(p.brokerage) : "") + " · by " + esc(p.by || "staff") + " " + esc(String(p.at || "").slice(0, 10)) + (p.reminders ? " · trial reminder emails on" : "") + "</div></td><td>" + state + "</td><td>" + list + "</td><td>" + act + "</td></tr>");
  }
  const q = url && url.searchParams ? url.searchParams : new URLSearchParams();
  const notice = q.get("prep") ? { ok: q.get("prep") === "ok", text: q.get("msg") || "" } : null;
  const today = agLocalParts().date;
  return "<div class=\"admin-card\" id=\"prepare\" style=\"margin-top:18px;\"><h2 style=\"margin:0 0 4px;font-size:17px;\">Prepare a customer</h2>" +
    "<p style=\"margin:0 0 12px;color:#a1a1a6;font-size:13px;\">Set up an NRG Agent account before the customer starts. The users exist but cannot sign in and get no email until you press <b>Send invitations</b>; the " + OFFER_2027.terms.trialDays + "-day trial then counts from the start date below (or from that day, if the date has passed). Configure the lead key, texting number and MLS® feed in the tenants table further down meanwhile.</p>" +
    (notice ? "<div class=\"admin-badge " + (notice.ok ? "won" : "lost") + "\" data-prep-notice style=\"display:inline-block;margin:0 0 12px;text-transform:none;letter-spacing:0;font-size:13px;font-weight:600;line-height:1.7;white-space:normal;max-width:100%;\">" + agAdminNoticeHtml(notice.text) + "</div>" : "") +
    "<form method=\"POST\" action=\"/api/admin/agent/prepare\" style=\"display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;align-items:end;\">" +
    "<label style=\"font-size:12px;color:#a1a1a6;\">Customer name (team or agent)<input name=\"name\" required maxlength=\"120\" style=\"" + inp + "width:100%;margin-top:4px;\"></label>" +
    "<label style=\"font-size:12px;color:#a1a1a6;\">Plan size<select name=\"segment\" style=\"" + inp + "width:100%;margin-top:4px;\"><option value=\"team\">team</option><option value=\"solo\">solo</option><option value=\"brokerage\">brokerage</option></select></label>" +
    "<label style=\"font-size:12px;color:#a1a1a6;\">Brokerage<input name=\"brokerage\" maxlength=\"160\" style=\"" + inp + "width:100%;margin-top:4px;\"></label>" +
    "<label style=\"font-size:12px;color:#a1a1a6;\">Trial start date<input name=\"trial_start\" type=\"date\" required value=\"" + esc(today) + "\" style=\"" + inp + "width:100%;margin-top:4px;\"></label>" +
    "<label style=\"font-size:12px;color:#a1a1a6;\">Owner name<input name=\"owner_name\" required maxlength=\"120\" style=\"" + inp + "width:100%;margin-top:4px;\"></label>" +
    "<label style=\"font-size:12px;color:#a1a1a6;\">Owner email (sign-in address)<input name=\"owner_email\" type=\"email\" required maxlength=\"200\" autocomplete=\"off\" style=\"" + inp + "width:100%;margin-top:4px;\"></label>" +
    "<label style=\"font-size:12px;color:#a1a1a6;grid-column:1/-1;\">Members, one per line: Name, email (leave empty for solo)<textarea name=\"members\" rows=\"3\" style=\"" + inp + "width:100%;margin-top:4px;font-family:inherit;\"></textarea></label>" +
    "<label style=\"font-size:12.5px;color:#a1a1a6;grid-column:1/-1;display:flex;gap:8px;align-items:center;\"><input type=\"checkbox\" name=\"reminders\" value=\"1\"> Send the standard trial reminder emails (4 days left, last day, ended, with the self-serve plans). Leave off for customers on an agreement.</label>" +
    "<div style=\"grid-column:1/-1;\"><button class=\"admin-btn primary\" type=\"submit\">Prepare customer</button> <span style=\"font-size:12px;color:#a1a1a6;\">Creates the tenant and users only. No email goes out.</span></div></form>" +
    (rows.length ? "<div class=\"admin-table-wrap\" style=\"margin-top:16px;\"><table class=\"admin-table\"><thead><tr><th>Customer</th><th>State</th><th>Users</th><th></th></tr></thead><tbody>" + rows.join("") + "</tbody></table></div>" : "") +
    "</div>";
}

/* ONBOARD-B2 START */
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
/* ONBOARD-B2 END */

/* ONBOARD-B7 START */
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
/* ONBOARD-B7 END */

/* ONBOARD-B4 START */
/* ---------- B4 Follow-up cadences (ONBOARD-B4, 2026-12-17; Andrade Phase 1 plan; generic) ----------
   The owner sets follow-up steps per lead type on app.nrgtech.ca/follow-ups (More → Follow-ups): day, email or text, wording, and per step
   "send by itself". Ships OFF. When on, every new web/portal lead starts a run for the client it lands on (B2's hook point in agLeadProcess);
   the first reply stays the existing drafted reply. On the 5-minute cron, a due step becomes a draft on Today for the agent holding the client
   (or goes out by itself when the owner made that step automatic), between 9 am and 7 pm Toronto time.
   A run STOPS on any reply (email in the agent's synced inbox, text, WhatsApp), a new inquiry (a new run starts), an opt-out (CASL), consent
   "none", the agent marking one of that client's drafts "handled", the client being archived, or the owner pressing Stop.
   Safety: a step waits while the previous step's draft is still waiting (drafts never pile up); an automatic EMAIL step is only sent by itself
   when NRG Agent can see replies (the agent's Outlook or Gmail is connected), otherwise it is drafted; an automatic TEXT needs the tenant's
   texting number. Implied consent = replies to the inquiry only: steps are sent as inquiry replies (CASL class inquiry_reply), never marketing.
   Setting: ag_tenants.settings_json.cadences = { on, seqs: { buyer|seller|lead: [ { day, channel, subject, body, auto } ] }, updated_at, updated_by }.
   Runs: ag_cadence_runs (steps snapshotted at the start, so later edits never change a run under way). */
const AG_CAD_TYPES = [["buyer", "Buyer leads"], ["seller", "Seller leads"], ["lead", "Other leads"]];
const AG_CAD_MAX_STEPS = 5;
const AG_CAD_DEFAULTS = {
  buyer: [
    { day: 1, channel: "text", subject: "", body: "Hi {first_name}, it's {agent_first_name}. I sent you an email about {property}. Would a quick call or a showing this week help?", auto: false },
    { day: 3, channel: "email", subject: "Following up on {property}", body: "Hi {first_name},\n\nI wanted to follow up on your inquiry about {property}. I'm happy to answer questions, send similar homes, or book a showing at a time that suits you.\n\nWhat would be most helpful?", auto: false },
    { day: 7, channel: "email", subject: "Still looking?", body: "Hi {first_name},\n\nJust checking in. Are you still looking, or has anything changed? If it's easier, reply with a good time and I'll call you.", auto: false }
  ],
  seller: [
    { day: 1, channel: "text", subject: "", body: "Hi {first_name}, it's {agent_first_name}. I sent you an email about your home. Would a quick call this week work?", auto: false },
    { day: 3, channel: "email", subject: "About your home", body: "Hi {first_name},\n\nFollowing up on your request. I can prepare a home evaluation with recent sales near you and walk you through it, with no obligation.\n\nWhen would be a good time to talk?", auto: false },
    { day: 7, channel: "email", subject: "Checking in", body: "Hi {first_name},\n\nJust checking in on your plans. If now isn't the right time, no problem: reply and let me know when to follow up.", auto: false }
  ],
  lead: [
    { day: 2, channel: "email", subject: "Following up", body: "Hi {first_name},\n\nI wanted to follow up on your message. How can I help?", auto: false },
    { day: 6, channel: "email", subject: "Checking in", body: "Hi {first_name},\n\nJust checking in. Reply any time and I'll get back to you.", auto: false }
  ]
};
let agCadReady = false;
async function agCadEnsure(env) {
  if (agCadReady) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS ag_cadence_runs (id INTEGER PRIMARY KEY AUTOINCREMENT, tenant_id INTEGER NOT NULL, user_id INTEGER NOT NULL, client_id INTEGER NOT NULL, seq TEXT NOT NULL, steps_json TEXT NOT NULL, step INTEGER NOT NULL DEFAULT 0, lead_source TEXT, property TEXT, started_at TEXT NOT NULL, next_due TEXT, approval_id INTEGER, status TEXT NOT NULL DEFAULT 'active', stop_reason TEXT, updated_at TEXT NOT NULL)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS ag_cadence_runs_due ON ag_cadence_runs (status, user_id, next_due)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS ag_cadence_runs_client ON ag_cadence_runs (client_id, status)").run();
  agCadReady = true;
}
function agCadCfg(tenant) {
  const s = agTenantSettings(tenant), c = s.cadences && typeof s.cadences === "object" ? s.cadences : {};
  const seqs = {};
  AG_CAD_TYPES.forEach(function(t) { seqs[t[0]] = Array.isArray(c.seqs && c.seqs[t[0]]) ? c.seqs[t[0]] : AG_CAD_DEFAULTS[t[0]]; });
  return { on: c.on === true, seqs: seqs, saved: !!c.seqs, updated_at: c.updated_at || null };
}
function agCadSeqFor(client) { const k = String(client.kind || "").toLowerCase(); return k === "buyer" || k === "seller" ? k : "lead"; }
function agCadAddDays(iso, days) { return new Date(new Date(iso).getTime() + days * 86400000).toISOString(); }
function agCadHourOk(env) { if (env.AG_FOLLOWUPS_ANY_HOUR === "1") return true; const h = parseInt(new Intl.DateTimeFormat("en-CA", { timeZone: AG_TZ, hour: "numeric", hourCycle: "h23" }).format(new Date()), 10); return h >= 9 && h < 19; }
function agCadFill(tpl, client, user, property) {
  const first = String(client.name || "").trim().split(/\s+/)[0] || "there", af = String(user.name || "").trim().split(/\s+/)[0] || "your agent";
  return String(tpl || "").replace(/\{first_name\}/g, first).replace(/\{agent_first_name\}/g, af).replace(/\{agent_name\}/g, user.name || af).replace(/\{property\}/g, property || "your inquiry");
}
/* agLeadProcess hook: start (or restart) a run for the client this lead landed on */
async function agCadenceEnroll(env, tenant, client, lead, info) {
  const cfg = agCadCfg(tenant);
  if (!cfg.on || !client || client.consent_type === "none") return null;
  await agCadEnsure(env);
  const now = agNow();
  await env.DB.prepare("UPDATE ag_cadence_runs SET status = 'stopped', stop_reason = 'wrote again (a new run started)', updated_at = ? WHERE client_id = ? AND status = 'active'").bind(now, client.id).run();
  const seq = agCadSeqFor(client), steps = (cfg.seqs[seq] || []).filter(function(s) { return s && s.body; });
  if (!steps.length) return null;
  const r = await env.DB.prepare("INSERT INTO ag_cadence_runs (tenant_id, user_id, client_id, seq, steps_json, step, lead_source, property, started_at, next_due, status, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
    .bind(tenant.id, client.user_id, client.id, seq, JSON.stringify(steps), 0, agClip(lead && lead.source, 120) || "website", agClip(info && info.property, 200) || null, now, agCadAddDays(now, Number(steps[0].day) || 1), "active", now).run();
  await agLog(env, client.user_id, "followups_started", "run " + r.meta.last_row_id + " · " + seq + " · " + steps.length + " steps");
  return r.meta.last_row_id;
}
/* why a run must stop now, or null */
async function agCadStopReason(env, tenant, run, client) {
  if (!client) return "client deleted";
  if (client.archived_at) return "client archived";
  if (client.consent_type === "none") return "consent set to none";
  const since = run.started_at;
  if (client.email) { const m = await env.DB.prepare("SELECT id FROM ag_mail WHERE user_id IN (SELECT id FROM ag_users WHERE tenant_id = ?) AND lower(from_email) = ? AND received_at > ? LIMIT 1").bind(tenant.id, String(client.email).toLowerCase(), since).first(); if (m) return "replied by email"; }
  const digits = client.phone ? agDigits(client.phone).slice(-10) : "";
  const sms = await env.DB.prepare("SELECT id FROM ag_sms WHERE direction = 'in' AND created_at > ? AND (client_id = ? OR (? <> '' AND substr(replace(replace(replace(from_number, '+', ''), '-', ''), ' ', ''), -10) = ?)) AND user_id IN (SELECT id FROM ag_users WHERE tenant_id = ?) LIMIT 1").bind(since, client.id, digits, digits, tenant.id).first();
  if (sms) return "replied by text";
  try { const wa = await env.DB.prepare("SELECT id FROM ag_wa WHERE tenant_id = ? AND direction = 'in' AND client_id = ? AND created_at > ? LIMIT 1").bind(tenant.id, client.id, since).first(); if (wa) return "replied on WhatsApp"; } catch (e) { /* no WhatsApp table yet */ }
  const handled = await env.DB.prepare("SELECT id FROM ag_approvals WHERE client_id = ? AND status = 'handled' AND updated_at > ? LIMIT 1").bind(client.id, since).first();
  if (handled) return "marked handled by the agent";
  if (typeof agCaslOptedOut === "function") {
    if (client.email && await agCaslOptedOut(env, tenant, "email", agCaslAddr("email", client.email))) return "opted out of emails";
    if (client.phone && await agCaslOptedOut(env, tenant, "sms", agCaslAddr("sms", client.phone))) return "opted out of texts";
  }
  return null;
}
async function agCadStop(env, run, reason) { await env.DB.prepare("UPDATE ag_cadence_runs SET status = 'stopped', stop_reason = ?, updated_at = ? WHERE id = ? AND status = 'active'").bind(reason, agNow(), run.id).run(); await agLog(env, run.user_id, "followups_stopped", "run " + run.id + " · " + reason); }
/* cron, every user's pass: that user's due steps */
async function agCadenceJob(env, tenant, user) {
  await agCadEnsure(env);
  const out = { drafted: 0, sent: 0, stopped: 0, waiting: 0 };
  const rows = ((await env.DB.prepare("SELECT * FROM ag_cadence_runs WHERE status = 'active' AND user_id = ? AND next_due <= ? ORDER BY next_due LIMIT 10").bind(user.id, agNow()).all()).results) || [];
  if (!rows.length) return out;
  const cfg = agCadCfg(tenant);
  for (let i = 0; i < rows.length; i++) {
    const run = rows[i];
    const client = await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ?").bind(run.client_id).first();
    const why = await agCadStopReason(env, tenant, run, client);
    if (why) { await agCadStop(env, run, why); out.stopped++; continue; }
    if (!cfg.on) { out.waiting++; continue; } /* switched off: runs pause where they are */
    if (!agCadHourOk(env)) { out.waiting++; continue; }
    if (run.approval_id) { const prev = await env.DB.prepare("SELECT status FROM ag_approvals WHERE id = ?").bind(run.approval_id).first(); if (prev && (prev.status === "waiting" || prev.status === "sending")) { out.waiting++; continue; } }
    let steps = []; try { steps = JSON.parse(run.steps_json) || []; } catch (e) { steps = []; }
    const st = steps[run.step];
    if (!st) { await env.DB.prepare("UPDATE ag_cadence_runs SET status = 'done', updated_at = ? WHERE id = ?").bind(agNow(), run.id).run(); continue; }
    const email = client.email && !agPlaceholderEmail(client.email) && agEmailOk(String(client.email).toLowerCase()) ? client.email : null;
    const sms = st.channel === "text" && client.phone ? !!(await agSmsConn(env, tenant)) : false;
    const kind = st.channel === "text" ? (sms ? "text" : email ? "email" : null) : (email ? "email" : null);
    const now = agNow(), nextStep = run.step + 1, nextDue = steps[nextStep] ? agCadAddDays(run.started_at, Number(steps[nextStep].day) || (run.step + 2)) : null;
    if (!kind) { await env.DB.prepare("UPDATE ag_cadence_runs SET step = ?, next_due = ?, status = ?, updated_at = ? WHERE id = ?").bind(nextStep, nextDue, nextDue ? "active" : "done", now, run.id).run(); continue; } /* no way to reach them on that channel: skip the step */
    const body = agClip(agCadFill(st.body, client, user, run.property), kind === "text" ? 600 : 4000);
    const subject = kind === "email" ? agClip(agCadFill(st.subject || "Following up", client, user, run.property), 200) : null;
    const label = (AG_CAD_TYPES.find(function(t) { return t[0] === run.seq; }) || ["", "Lead"])[1].replace(/s$/, "").toLowerCase();
    const r = await env.DB.prepare("INSERT INTO ag_approvals (user_id, kind, to_addr, subject, body, context, client_id, lead_source, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
      .bind(user.id, kind, kind === "email" ? email : client.phone, subject, body, agClip("Follow-up " + nextStep + " of " + steps.length + " (day " + st.day + ") · " + label + " from " + (run.lead_source || "website") + (run.property ? " · " + run.property : "") + ". Stops by itself if they reply.", 600), client.id, run.lead_source || "website", "waiting", now, now).run();
    const aid = r.meta.last_row_id;
    await env.DB.prepare("UPDATE ag_cadence_runs SET step = ?, next_due = ?, approval_id = ?, status = ?, updated_at = ? WHERE id = ?").bind(nextStep, nextDue, aid, nextDue ? "active" : "done", now, run.id).run();
    let sent = false, note = "";
    if (st.auto === true) {
      let canAuto = true;
      if (kind === "email") { const via = typeof agMailVia === "function" ? await agMailVia(env, tenant, user) : { outlook: true }; canAuto = !!(via.outlook || via.gmail); if (!canAuto) note = " (drafted, not sent by itself: NRG Agent can't see replies without your Outlook or Gmail connected)"; }
      if (canAuto) { try { const s = await agApprovalSend(env, tenant, user, aid, true); sent = !!(s && s.ok); if (!sent) note = " (drafted: " + agClip(s && s.error, 120) + ")"; } catch (e) { note = " (drafted: " + agClip(String(e && e.message || e), 120) + ")"; } }
    }
    if (sent) out.sent++; else out.drafted++;
    await agLog(env, user.id, sent ? "followup_sent" : "followup_drafted", "run " + run.id + " step " + nextStep + " " + kind + note);
    if (!sent && typeof agPushUser === "function") { try { await agPushUser(env, user.id, { title: "Follow-up ready: " + client.name, body: "Step " + nextStep + " of " + steps.length + " is drafted on Today" + note + ".", url: "/?tab=today", tag: "followup-" + client.id, ttl: 12 * 3600 }); } catch (e) { /* push is best effort */ } }
  }
  return out;
}

/* ---------- B4 owner page: app.nrgtech.ca/follow-ups ---------- */
function agCadPageShell(title, inner) {
  return "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>" + agEsc(title) + " · NRG Agent</title><meta name=\"robots\" content=\"noindex\">" +
    "<style>:root{--ink:#13131a;--sub:#5f6470;--line:#e3e5ea;--bg:#f6f7f9;--teal:#1f7d90;--red:#c0392b}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 Inter,-apple-system,Segoe UI,Arial,sans-serif}" +
    ".wrap{max-width:760px;margin:0 auto;padding:18px 16px 60px}a.back{color:var(--teal);text-decoration:none;font-size:14px}h1{font-size:22px;margin:10px 0 4px}h2{font-size:16px;margin:22px 0 8px}.sub{color:var(--sub);font-size:13px}" +
    ".card{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px;margin:10px 0}.step{border-top:1px solid var(--line);padding-top:10px;margin-top:10px}.step:first-of-type{border-top:0;margin-top:0;padding-top:0}" +
    ".row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}label{font-size:13px;color:var(--sub)}input[type=number]{width:70px}input,select,textarea{font:inherit;border:1px solid var(--line);border-radius:10px;padding:7px 9px;background:#fff;color:var(--ink)}textarea{width:100%;resize:vertical}input.subj{flex:1;min-width:200px}" +
    ".btn{font:inherit;border:1px solid var(--line);background:#fff;border-radius:980px;padding:8px 16px;cursor:pointer}.btn.pri{background:var(--teal);border-color:var(--teal);color:#fff}.note{padding:10px 12px;border-radius:10px;margin:10px 0;font-size:14px}.ok{background:#e8f5ef}.err{background:#fdecea}" +
    "table{width:100%;border-collapse:collapse;font-size:13px}td,th{text-align:left;padding:6px 4px;border-bottom:1px solid var(--line);vertical-align:top}.pill{display:inline-block;font-size:12px;border-radius:980px;padding:1px 8px;background:#eef0f3}.pill.on{background:#e2f3f6;color:var(--teal)}</style></head><body><div class=\"wrap\">" + inner + "</div></body></html>";
}
function agCadPageHtml(tenant, cfg, runs, notice) {
  const e = agEsc;
  const seqHtml = AG_CAD_TYPES.map(function(t) {
    const steps = (cfg.seqs[t[0]] || []).slice(0, AG_CAD_MAX_STEPS), rows = steps.concat(steps.length < AG_CAD_MAX_STEPS ? [{ day: "", channel: "email", subject: "", body: "", auto: false, blank: true }] : []);
    return "<div class=\"card\"><b>" + e(t[1]) + "</b>" + rows.map(function(s, i) {
      const p = "s_" + t[0] + "_" + i + "_";
      return "<div class=\"step\">" + (s.blank ? "<div class=\"sub\">Add a step (leave the message empty to skip)</div>" : "") + "<div class=\"row\"><label>Day <input type=\"number\" min=\"1\" max=\"60\" name=\"" + p + "day\" value=\"" + e(String(s.day)) + "\"></label>" +
        "<label>by <select name=\"" + p + "channel\"><option value=\"email\"" + (s.channel === "email" ? " selected" : "") + ">email</option><option value=\"text\"" + (s.channel === "text" ? " selected" : "") + ">text</option></select></label>" +
        "<input class=\"subj\" name=\"" + p + "subject\" placeholder=\"Subject (email steps only)\" value=\"" + e(s.subject || "") + "\">" +
        "<label><input type=\"checkbox\" name=\"" + p + "auto\" value=\"1\"" + (s.auto ? " checked" : "") + "> send by itself</label></div>" +
        "<textarea name=\"" + p + "body\" rows=\"" + (s.channel === "text" ? 3 : 5) + "\" placeholder=\"Message (leave empty to remove this step)\">" + e(s.body || "") + "</textarea></div>";
    }).join("") + "</div>";
  }).join("");
  const runRows = runs.map(function(r) {
    let n = 0; try { n = JSON.parse(r.steps_json).length; } catch (x) { n = 0; }
    return "<tr><td>" + e(r.client_name || ("#" + r.client_id)) + "<div class=\"sub\">" + e(r.agent_name || "") + "</div></td><td>" + e(r.seq) + "</td><td>" + Math.min(r.step, n) + " of " + n + "</td><td>" + (r.status === "active" ? "<span class=\"pill on\">active</span><div class=\"sub\">next " + e(String(r.next_due || "").slice(0, 10)) + "</div>" : "<span class=\"pill\">" + e(r.status) + "</span>" + (r.stop_reason ? "<div class=\"sub\">" + e(r.stop_reason) + "</div>" : "")) + "</td><td>" +
      (r.status === "active" ? "<form method=\"POST\" action=\"/follow-ups\"><input type=\"hidden\" name=\"action\" value=\"stop\"><input type=\"hidden\" name=\"run\" value=\"" + r.id + "\"><button class=\"btn\" type=\"submit\">Stop</button></form>" : "") + "</td></tr>";
  }).join("");
  return agCadPageShell("Follow-ups", "<a class=\"back\" href=\"/\">‹ Back to NRG Agent</a><h1>Follow-ups</h1>" +
    "<div class=\"sub\">After the first reply to a new lead, NRG Agent follows up on the days you set. Each step is a draft on Today for the agent who has the client, unless you tick \"send by itself\". It stops on its own when the person replies (email, text or WhatsApp), writes again, opts out, or when the agent marks their draft handled. Only replies about their inquiry, never marketing.</div>" +
    (notice ? "<div class=\"note " + (notice.ok ? "ok" : "err") + "\" role=\"status\">" + e(notice.text) + "</div>" : "") +
    "<form method=\"POST\" action=\"/follow-ups\"><input type=\"hidden\" name=\"action\" value=\"save\">" +
    "<div class=\"card\"><label style=\"display:flex;gap:10px;align-items:center;color:var(--ink);font-size:15px\"><input type=\"checkbox\" name=\"on\" value=\"1\"" + (cfg.on ? " checked" : "") + "> <b>Follow up on new leads</b></label><div class=\"sub\" style=\"margin-top:4px\">Off by default. Turning it on applies to leads that come in from now on. Steps go out between 9 am and 7 pm. A step waits while the previous draft is still on Today, so drafts never pile up. An email step sends by itself only when your Outlook or Gmail is connected (so a reply can stop it); otherwise it is drafted.</div></div>" +
    "<div class=\"sub\">Fill-ins: {first_name}, {agent_first_name}, {agent_name}, {property}.</div>" + seqHtml +
    "<div class=\"row\" style=\"margin-top:12px\"><button class=\"btn pri\" type=\"submit\">Save follow-ups</button>" + (cfg.saved ? "" : "<span class=\"sub\">These are the suggested steps; nothing is saved yet.</span>") + "</div></form>" +
    "<h2>Recent follow-ups</h2>" + (runRows ? "<div class=\"card\"><table><thead><tr><th>Client</th><th>Type</th><th>Step</th><th>Status</th><th></th></tr></thead><tbody>" + runRows + "</tbody></table></div>" : "<div class=\"sub\">None yet.</div>"));
}
async function agCadencePage(request, env, url) {
  if (!env.DB) return new Response("Not available right now.", { status: 503 });
  await agEnsureTables(env); await agCadEnsure(env);
  const html = function(s, st) { return new Response(s, { status: st || 200, headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store", "X-Robots-Tag": "noindex", "X-Frame-Options": "DENY", "Referrer-Policy": "same-origin" } }); };
  const user = await agSessionUser(request, env);
  if (!user) return Response.redirect(url.origin + "/", 302);
  const access = await agAccessFor(env, user, false);
  if (!access.allowed) return Response.redirect(url.origin + "/", 302);
  const tenant = await agTenantFor(env, user);
  if (!agIsOwner(tenant, user)) return html(agCadPageShell("Follow-ups", "<a class=\"back\" href=\"/\">‹ Back to NRG Agent</a><h1>Follow-ups</h1><div class=\"card\">Only the account owner sets follow-ups. Your follow-up drafts appear on Today.</div>"), 403);
  let notice = null;
  if (request.method === "POST") {
    if (request.headers.get("origin") && request.headers.get("origin") !== url.origin) return html("Forbidden.", 403);
    let form; try { form = await request.formData(); } catch (e) { form = new FormData(); }
    const action = String(form.get("action") || "");
    if (action === "stop") {
      const id = parseInt(form.get("run"), 10) || 0;
      const run = await env.DB.prepare("SELECT * FROM ag_cadence_runs WHERE id = ? AND tenant_id = ?").bind(id, tenant.id).first();
      if (run && run.status === "active") { await agCadStop(env, run, "stopped by " + (user.name || "the owner")); notice = { ok: true, text: "Stopped. No more follow-ups for that client from this run." }; }
      else notice = { ok: false, text: "That follow-up is not running." };
    } else if (action === "save") {
      const seqs = {}, problems = [];
      AG_CAD_TYPES.forEach(function(t) {
        const list = [];
        for (let i = 0; i <= AG_CAD_MAX_STEPS; i++) {
          const p = "s_" + t[0] + "_" + i + "_", body = String(form.get(p + "body") || "").trim();
          if (!body) continue;
          const day = parseInt(form.get(p + "day"), 10), channel = form.get(p + "channel") === "text" ? "text" : "email";
          if (!(day >= 1 && day <= 60)) { problems.push(t[1] + ": every step needs a day from 1 to 60."); continue; }
          list.push({ day: day, channel: channel, subject: channel === "email" ? agClip(String(form.get(p + "subject") || "").trim(), 200) || "Following up" : "", body: agClip(body, channel === "text" ? 600 : 4000), auto: form.get(p + "auto") === "1" });
        }
        list.sort(function(a, b) { return a.day - b.day; });
        for (let k = 1; k < list.length; k++) if (list[k].day === list[k - 1].day) problems.push(t[1] + ": two steps on day " + list[k].day + ".");
        seqs[t[0]] = list.slice(0, AG_CAD_MAX_STEPS);
      });
      if (problems.length) notice = { ok: false, text: problems.join(" ") + " Nothing was saved." };
      else {
        const ts = agTenantSettings(tenant), on = form.get("on") === "1";
        ts.cadences = { on: on, seqs: seqs, updated_at: agNow(), updated_by: user.id };
        await agTenantSettingsSave(env, tenant, ts);
        const autos = AG_CAD_TYPES.reduce(function(n, t) { return n + seqs[t[0]].filter(function(s) { return s.auto; }).length; }, 0);
        await agLog(env, user.id, "followups_saved", JSON.stringify({ on: on, steps: AG_CAD_TYPES.map(function(t) { return seqs[t[0]].length; }), auto: autos }));
        notice = { ok: true, text: "Saved. Follow-ups are " + (on ? "ON for new leads" + (autos ? " (" + autos + " step" + (autos === 1 ? "" : "s") + " send by itself)" : ", every step a draft") : "OFF") + "." };
      }
    }
  }
  const cfg = agCadCfg(await agTenantFor(env, user));
  const runs = ((await env.DB.prepare("SELECT r.*, c.name AS client_name, u.name AS agent_name FROM ag_cadence_runs r LEFT JOIN ag_clients c ON c.id = r.client_id LEFT JOIN ag_users u ON u.id = r.user_id WHERE r.tenant_id = ? ORDER BY r.id DESC LIMIT 25").bind(tenant.id).all()).results) || [];
  return html(agCadPageHtml(tenant, cfg, runs, notice));
}
/* ONBOARD-B4 END */

/* ONBOARD-B5 START */
/* ---------- B5 Birthdays and home anniversaries on every client, imported from a CSV (ONBOARD-B5, 2026-12-17; Andrade Phase 1 plan; generic) ----------
   Two columns on ag_clients: birthday ("YYYY-MM-DD", or "--MM-DD" when the year isn't known) and home_anniversary (the day they got the
   keys, "YYYY-MM-DD" or "--MM-DD"). The occasions engine (agOccasions: morning brief, Today's "stay in touch", the upcoming_occasions tool)
   now reads them next to Follow Up Boss custom fields (FUB wins when it has the same kind of date); dob (forms) counts as a birthday too.
   The agent sets them in chat (save_client birthday / home_anniversary) or imports a CSV at app.nrgtech.ca/import-dates (More → Import
   birthdays): upload → preview with the column mapping, date order and outcome per row → import. Only the agent's own clients; matched by
   email, then phone, then exact name; blanks never erase a date; dates already on file are kept unless "replace" is ticked; rows that match
   no client are skipped unless "add them as new clients" is ticked (kind chosen on the page, source csv, no consent recorded). Nothing is
   sent to anyone: the dates only feed the brief, Today and the chat (a greeting is drafted when the agent asks for one). */
const AG_OCC_MAX_BYTES = 2 * 1024 * 1024, AG_OCC_MAX_ROWS = 5000;
const AG_OCC_FIELDS = [["name", "Full name"], ["first", "First name"], ["last", "Last name"], ["email", "Email"], ["phone", "Phone"], ["birthday", "Birthday"], ["anniversary", "Home anniversary (closing date)"]];
const AG_OCC_KINDS = [["past client", "Past clients"], ["sphere", "Sphere (friends, family, contacts)"], ["other", "Other"]];
const AG_OCC_MONTHS = { jan: 1, janv: 1, janvier: 1, january: 1, feb: 2, fev: 2, fevr: 2, february: 2, fevrier: 2, mar: 3, mars: 3, march: 3, apr: 4, avr: 4, april: 4, avril: 4, may: 5, mai: 5, jun: 6, juin: 6, june: 6, jul: 7, juil: 7, july: 7, juillet: 7, aug: 8, aout: 8, august: 8, sep: 9, sept: 9, september: 9, septembre: 9, oct: 10, october: 10, octobre: 10, nov: 11, november: 11, novembre: 11, dec: 12, december: 12, decembre: 12 };
let agOccReady = false;
async function agOccEnsure(env) {
  if (agOccReady) return;
  const cols = ((await env.DB.prepare("SELECT name FROM pragma_table_info('ag_clients')").all()).results || []).map(function(r) { return r.name; });
  if (cols.indexOf("birthday") < 0) { try { await env.DB.prepare("ALTER TABLE ag_clients ADD COLUMN birthday TEXT").run(); } catch (e) { /* added by another request */ } }
  if (cols.indexOf("home_anniversary") < 0) { try { await env.DB.prepare("ALTER TABLE ag_clients ADD COLUMN home_anniversary TEXT").run(); } catch (e) { /* added by another request */ } }
  agOccReady = true;
}
/* One date cell → "YYYY-MM-DD", "--MM-DD" or null. order: "mdy" (US, BoldTrail) or "dmy" for 03/04 style dates. kind: birthday | anniversary. */
function agOccDate(raw, order, kind) {
  let s = String(raw == null ? "" : raw).trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/(\d)(st|nd|rd|th|er)\b/g, "$1").replace(/[.,]/g, " ").replace(/\s+/g, " ").trim();
  if (!s) return null;
  s = s.replace(/[ t]\d{1,2}:\d{2}(:\d{2})?( ?[ap]m)?$/, "").trim(); /* a time after the date */
  let y = null, m = null, d = null, mm;
  if ((mm = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(s))) { y = +mm[1]; m = +mm[2]; d = +mm[3]; }
  else if ((mm = /^--(\d{2})-(\d{2})$/.exec(s))) { m = +mm[1]; d = +mm[2]; }
  else if ((mm = /^(\d{1,2})[-/](\d{1,2})(?:[-/](\d{2}|\d{4}))?$/.exec(s))) {
    const a = +mm[1], b = +mm[2];
    if (a > 12 && b <= 12) { d = a; m = b; } else if (b > 12 && a <= 12) { m = a; d = b; } else if (order === "dmy") { d = a; m = b; } else { m = a; d = b; }
    if (mm[3]) y = mm[3].length === 2 ? (+mm[3] > (new Date().getFullYear() % 100) ? 1900 + +mm[3] : 2000 + +mm[3]) : +mm[3];
  } else {
    const parts = s.split(" "), month = function(w) { return AG_OCC_MONTHS[w] || AG_OCC_MONTHS[String(w).slice(0, 3)] || null; };
    if (parts.length >= 2 && parts.length <= 3) {
      if (month(parts[0]) && /^\d{1,2}$/.test(parts[1])) { m = month(parts[0]); d = +parts[1]; if (parts[2]) y = /^\d{4}$/.test(parts[2]) ? +parts[2] : NaN; }
      else if (/^\d{1,2}$/.test(parts[0]) && month(parts[1])) { d = +parts[0]; m = month(parts[1]); if (parts[2]) y = /^\d{4}$/.test(parts[2]) ? +parts[2] : NaN; }
    }
  }
  if (!m || !d || m > 12 || d < 1 || y !== null && isNaN(y)) return null;
  const leap = y === null ? true : (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0, dim = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  if (d > dim) return null;
  const nowY = new Date().getFullYear();
  if (y !== null && (y < 1900 || y > nowY + (kind === "anniversary" ? 1 : 0))) return null;
  const md = String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
  return y === null ? "--" + md : y + "-" + md;
}
/* agOccasions hook: the client's own fields, unless their FUB record already has that kind of date */
function agOccMerge(custom, c) {
  const out = Object.assign({}, custom || {}), kinds = Object.keys(out).map(function(k) { return agOccasionKind(k); });
  const b = c.birthday || c.dob;
  if (b && kinds.indexOf("birthday") < 0) out.Birthday = b;
  if (c.home_anniversary && !kinds.some(function(k) { return k && k !== "birthday"; })) out.HomeAnniversary = c.home_anniversary;
  return Object.keys(out).length ? out : null;
}
/* save_client hook: birthday / home_anniversary from the chat */
async function agOccSaveFields(env, clientId, input) {
  const b = input.birthday ? agOccDate(input.birthday, "mdy", "birthday") : null, a = input.home_anniversary ? agOccDate(input.home_anniversary, "mdy", "anniversary") : null;
  if (!b && !a) return null;
  await agOccEnsure(env);
  await env.DB.prepare("UPDATE ag_clients SET birthday = COALESCE(?, birthday), home_anniversary = COALESCE(?, home_anniversary) WHERE id = ?").bind(b, a, clientId).run();
  return { birthday: b, home_anniversary: a };
}

/* ---------- CSV ---------- */
function agOccCsv(text) {
  let s = String(text || "").replace(/^﻿/, "");
  const firstLine = s.split(/\r?\n/)[0] || "", count = function(ch) { return firstLine.split(ch).length - 1; };
  const sep = count("\t") > count(",") && count("\t") >= count(";") ? "\t" : count(";") > count(",") ? ";" : ",";
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (ch === "\"") { if (s[i + 1] === "\"") { cell += "\""; i++; } else q = false; } else cell += ch; continue; }
    if (ch === "\"" && cell === "") { q = true; continue; }
    if (ch === sep) { row.push(cell); cell = ""; continue; }
    if (ch === "\n" || ch === "\r") { if (ch === "\r" && s[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some(function(v) { return String(v).trim() !== ""; })) rows.push(row); row = []; if (rows.length > AG_OCC_MAX_ROWS + 1) break; continue; }
    cell += ch;
  }
  row.push(cell); if (row.some(function(v) { return String(v).trim() !== ""; })) rows.push(row);
  return { header: (rows[0] || []).map(function(h) { return agClip(String(h).trim(), 80); }), rows: rows.slice(1, AG_OCC_MAX_ROWS + 1), more: rows.length > AG_OCC_MAX_ROWS + 1 };
}
function agOccGuess(header) {
  const norm = header.map(function(h) { return String(h).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim(); });
  const find = function(re, not) { for (let i = 0; i < norm.length; i++) if (re.test(norm[i]) && !(not && not.test(norm[i]))) return i; return -1; };
  const map = {
    name: find(/^(full name|name|contact name|display name|contact|nom complet)$/),
    first: find(/^(first name|first|given name|prenom|firstname)$/),
    last: find(/^(last name|last|surname|family name|nom de famille|nom|lastname)$/),
    email: (function() { const p = find(/(e ?mail|courriel).*(primary|1|principal)|^(primary )?e ?mail( address)?$|^courriel$/); return p >= 0 ? p : find(/e ?mail|courriel/); })(),
    phone: (function() { const p = find(/(mobile|cell)/); return p >= 0 ? p : find(/phone|telephone|tel$/); })(),
    birthday: find(/birth|^dob$|date of birth|naissance/),
    anniversary: (function() { const p = find(/home anniv|house anniv|closing|close date|purchase date|possession|move in|key date|anniversaire d achat/); return p >= 0 ? p : find(/anniv/, /birth|wedding|mariage/); })()
  };
  return map;
}
/* the shared plan for preview and import: one entry per CSV row */
async function agOccPlan(env, user, csv, opts) {
  const cell = function(r, k) { const i = opts.map[k]; return i >= 0 && i < r.length ? String(r[i] || "").trim() : ""; };
  const clients = ((await env.DB.prepare("SELECT id, name, email, phone, birthday, dob, home_anniversary, fub_id, archived_at FROM ag_clients WHERE user_id = ?").bind(user.id).all()).results) || [];
  const byEmail = {}, byPhone = {}, byName = {};
  clients.forEach(function(c) {
    if (c.email) byEmail[String(c.email).toLowerCase()] = c;
    const p = agDigits(c.phone); if (p.length === 10) (byPhone[p] = byPhone[p] || []).push(c);
    const n = String(c.name || "").trim().toLowerCase(); if (n) (byName[n] = byName[n] || []).push(c);
  });
  const seen = {}, plan = [];
  csv.rows.forEach(function(r, idx) {
    const first = cell(r, "first"), last = cell(r, "last"), name = agClip(cell(r, "name") || [first, last].filter(Boolean).join(" "), 120);
    const emailRaw = cell(r, "email").toLowerCase(), email = emailRaw && agEmailOk(emailRaw) && !agPlaceholderEmail(emailRaw) ? agClip(emailRaw, 160) : null;
    const phoneRaw = cell(r, "phone"), phone = agDigits(phoneRaw).length === 10 ? agClip(phoneRaw, 40) : null;
    const bRaw = cell(r, "birthday"), aRaw = cell(r, "anniversary");
    const b = bRaw ? agOccDate(bRaw, opts.order, "birthday") : null, a = aRaw ? agOccDate(aRaw, opts.order, "anniversary") : null;
    const p = { row: idx + 2, name: name, email: email, birthday: b, anniversary: a, bad: [], outcome: "", client: null };
    if (bRaw && !b) p.bad.push("birthday “" + agClip(bRaw, 24) + "”");
    if (aRaw && !a) p.bad.push("anniversary “" + agClip(aRaw, 24) + "”");
    if (!b && !a) { p.outcome = "skip"; p.why = p.bad.length ? "date not understood" : "no dates"; plan.push(p); return; }
    let c = email ? byEmail[email] : null, how = c ? "email" : "";
    if (!c && phone) { const l = byPhone[agDigits(phone)] || []; if (l.length === 1) { c = l[0]; how = "phone"; } }
    if (!c && name) { const l = byName[name.toLowerCase()] || []; if (l.length === 1) { c = l[0]; how = "name"; } else if (l.length > 1) { p.outcome = "skip"; p.why = l.length + " clients are called " + name; plan.push(p); return; } }
    const key = c ? "c" + c.id : email ? "e" + email : name ? "n" + name.toLowerCase() : null;
    if (key && seen[key]) { p.outcome = "skip"; p.why = "same person as row " + seen[key]; plan.push(p); return; }
    if (key) seen[key] = p.row;
    if (c) {
      p.client = c; p.how = how;
      const curB = c.birthday || null, curA = c.home_anniversary || null;
      p.setB = b && (!curB || (opts.replace && curB !== b)) ? b : null;
      p.setA = a && (!curA || (opts.replace && curA !== a)) ? a : null;
      p.outcome = p.setB || p.setA ? "update" : "skip";
      if (!p.setB && !p.setA) p.why = "dates already on file";
    } else if (!name) { p.outcome = "skip"; p.why = "no name"; }
    else if (!opts.create) { p.outcome = "skip"; p.why = "no matching client"; p.unmatched = true; }
    else { p.outcome = "new"; p.phone = phone; }
    plan.push(p);
  });
  return plan;
}
async function agOccApply(env, user, plan, opts) {
  const now = agNow(), out = { updated: 0, created: 0 }, stmts = [];
  plan.forEach(function(p) {
    if (p.outcome === "update") { stmts.push(env.DB.prepare("UPDATE ag_clients SET birthday = COALESCE(?, birthday), home_anniversary = COALESCE(?, home_anniversary), updated_at = ? WHERE id = ? AND user_id = ?").bind(p.setB, p.setA, now, p.client.id, user.id)); out.updated++; }
    else if (p.outcome === "new") {
      stmts.push(env.DB.prepare("INSERT INTO ag_clients (user_id, name, email, phone, kind, stage, source, consent_type, consent_note, birthday, home_anniversary, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
        .bind(user.id, p.name, p.email, p.phone || null, opts.kind, opts.kind === "past client" ? "closed" : "nurture", "csv", null, "Imported from a CSV of birthdays and anniversaries on " + now.slice(0, 10) + "; no consent record in the file", p.birthday, p.anniversary, now, now));
      out.created++;
    }
  });
  for (let i = 0; i < stmts.length; i += 50) await env.DB.batch(stmts.slice(i, i + 50));
  return out;
}

/* ---------- the page: app.nrgtech.ca/import-dates ---------- */
function agOccShell(title, inner) { return typeof agCadPageShell === "function" ? agCadPageShell(title, inner) : "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>" + agEsc(title) + "</title></head><body>" + inner + "</body></html>"; }
function agOccShow(v) { return !v ? "" : v.indexOf("--") === 0 ? new Date("2000-" + v.slice(2) + "T12:00:00Z").toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" }) : new Date(v + "T12:00:00Z").toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" }); }
function agOccUploadHtml(notice, stats) {
  const e = agEsc;
  return agOccShell("Import birthdays", "<a class=\"back\" href=\"/\">‹ Back to NRG Agent</a><h1>Birthdays and home anniversaries</h1>" +
    "<div class=\"sub\">Bring in your clients' birthdays and home anniversaries from a spreadsheet (a CSV export from your CRM, Excel or Google Sheets). They show in your morning brief and on Today a week ahead, and you can ask the chat to draft a note. Nothing is sent to anyone.</div>" +
    (notice ? "<div class=\"note " + (notice.ok ? "ok" : "err") + "\" role=\"status\">" + e(notice.text) + "</div>" : "") +
    "<div class=\"card\"><b>Your clients now</b><div class=\"sub\">" + stats.total + " clients · " + stats.birthdays + " with a birthday · " + stats.anniversaries + " with a home anniversary" + (stats.fub ? " · " + stats.fub + " with dates from Follow Up Boss" : "") + "</div></div>" +
    "<form method=\"POST\" action=\"/import-dates\" enctype=\"multipart/form-data\"><input type=\"hidden\" name=\"action\" value=\"preview\">" +
    "<div class=\"card\"><b>Choose the file</b><div class=\"row\" style=\"margin-top:8px\"><input type=\"file\" name=\"file\" accept=\".csv,.txt,text/csv\"></div>" +
    "<div class=\"sub\" style=\"margin-top:10px\">or paste the rows (first line = column names):</div><textarea name=\"csv\" rows=\"5\" placeholder=\"First Name,Last Name,Email,Birthday,Home Anniversary\"></textarea>" +
    "<div class=\"sub\" style=\"margin-top:6px\">CSV up to 2 MB and 5,000 rows. Columns are matched by their names (name, email, phone, birthday, closing or home anniversary date); you check them on the next screen before anything changes.</div></div>" +
    "<div class=\"row\"><button class=\"btn pri\" type=\"submit\">Preview</button></div></form>" +
    "<div class=\"sub\" style=\"margin-top:16px\">One client at a time? Tell the chat, e.g. “Maya Chen's birthday is March 4” or “the Patels got their keys on 2021-06-30”.</div>");
}
function agOccPreviewHtml(csvText, csv, opts, plan) {
  const e = agEsc, n = function(o) { return plan.filter(function(p) { return p.outcome === o; }).length; };
  const unmatched = plan.filter(function(p) { return p.unmatched; }).length, bad = plan.filter(function(p) { return p.bad.length; }).length;
  const sel = function(k) { return "<select name=\"map_" + k + "\"><option value=\"-1\">(none)</option>" + csv.header.map(function(h, i) { return "<option value=\"" + i + "\"" + (opts.map[k] === i ? " selected" : "") + ">" + e(h || "column " + (i + 1)) + "</option>"; }).join("") + "</select>"; };
  const rows = plan.slice(0, 25).map(function(p) {
    const what = p.outcome === "update" ? "<span class=\"pill on\">update</span><div class=\"sub\">" + e(p.client.name) + " (by " + e(p.how) + ")</div>" : p.outcome === "new" ? "<span class=\"pill on\">new client</span>" : "<span class=\"pill\">skip</span><div class=\"sub\">" + e(p.why || "") + "</div>";
    return "<tr><td>" + p.row + "</td><td>" + e(p.name || p.email || "") + "</td><td>" + e(agOccShow(p.birthday)) + "</td><td>" + e(agOccShow(p.anniversary)) + (p.bad.length ? "<div class=\"sub\" style=\"color:var(--red)\">not understood: " + e(p.bad.join(", ")) + "</div>" : "") + "</td><td>" + what + "</td></tr>";
  }).join("");
  const willDo = n("update") + n("new");
  return agOccShell("Import birthdays", "<a class=\"back\" href=\"/import-dates\">‹ Start again</a><h1>Check the import</h1>" +
    "<form method=\"POST\" action=\"/import-dates\"><textarea name=\"csv\" hidden>" + e(csvText) + "</textarea>" +
    "<div class=\"card\"><b>" + csv.rows.length + " rows" + (csv.more ? " (only the first " + AG_OCC_MAX_ROWS + " are read)" : "") + "</b><div class=\"sub\">" + n("update") + " clients get dates · " + n("new") + " new clients · " + n("skip") + " skipped" + (unmatched ? " (" + unmatched + " match no client)" : "") + (bad ? " · " + bad + " with a date not understood" : "") + "</div></div>" +
    "<div class=\"card\"><b>Columns</b>" + AG_OCC_FIELDS.map(function(f) { return "<div class=\"row\" style=\"margin-top:6px\"><label style=\"min-width:190px\">" + e(f[1]) + "</label>" + sel(f[0]) + "</div>"; }).join("") +
    "<div class=\"row\" style=\"margin-top:10px\"><label style=\"min-width:190px\">Dates like 03/04/1980 mean</label><select name=\"order\"><option value=\"mdy\"" + (opts.order === "mdy" ? " selected" : "") + ">March 4 (month first)</option><option value=\"dmy\"" + (opts.order === "dmy" ? " selected" : "") + ">3 April (day first)</option></select></div></div>" +
    "<div class=\"card\"><label style=\"display:flex;gap:8px;align-items:center;color:var(--ink)\"><input type=\"checkbox\" name=\"replace\" value=\"1\"" + (opts.replace ? " checked" : "") + "> Replace dates already on file (otherwise only empty dates are filled)</label>" +
    "<label style=\"display:flex;gap:8px;align-items:center;color:var(--ink);margin-top:8px\"><input type=\"checkbox\" name=\"create\" value=\"1\"" + (opts.create ? " checked" : "") + "> Add rows that match no client as new clients</label>" +
    "<div class=\"row\" style=\"margin-top:6px;padding-left:26px\"><label>as</label><select name=\"kind\">" + AG_OCC_KINDS.map(function(k) { return "<option value=\"" + e(k[0]) + "\"" + (opts.kind === k[0] ? " selected" : "") + ">" + e(k[1]) + "</option>"; }).join("") + "</select></div>" +
    "<div class=\"sub\" style=\"margin-top:6px;padding-left:26px\">New clients get no consent on record, aren't copied to any CRM, and never get an automatic message.</div></div>" +
    "<div class=\"card\"><table><thead><tr><th>Row</th><th>Name</th><th>Birthday</th><th>Home anniversary</th><th>What happens</th></tr></thead><tbody>" + rows + "</tbody></table>" + (plan.length > 25 ? "<div class=\"sub\" style=\"margin-top:6px\">First 25 of " + plan.length + " rows.</div>" : "") + "</div>" +
    "<div class=\"row\"><button class=\"btn\" type=\"submit\" name=\"action\" value=\"preview\">Update the preview</button><button class=\"btn pri\" type=\"submit\" name=\"action\" value=\"import\"" + (willDo ? "" : " disabled") + ">Import " + willDo + " client" + (willDo === 1 ? "" : "s") + "</button></div></form>");
}
async function agOccStats(env, user) {
  const r = await env.DB.prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN birthday IS NOT NULL OR dob IS NOT NULL THEN 1 ELSE 0 END) AS b, SUM(CASE WHEN home_anniversary IS NOT NULL THEN 1 ELSE 0 END) AS a, SUM(CASE WHEN fub_json LIKE '%\"custom\"%' AND (fub_json LIKE '%irth%' OR fub_json LIKE '%nniv%') THEN 1 ELSE 0 END) AS f FROM ag_clients WHERE user_id = ? AND archived_at IS NULL").bind(user.id).first();
  return { total: (r && r.total) || 0, birthdays: (r && r.b) || 0, anniversaries: (r && r.a) || 0, fub: (r && r.f) || 0 };
}
async function agOccImportPage(request, env, url) {
  if (!env.DB) return new Response("Not available right now.", { status: 503 });
  await agEnsureTables(env); await agOccEnsure(env);
  const html = function(s, st) { return new Response(s, { status: st || 200, headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store", "X-Robots-Tag": "noindex", "X-Frame-Options": "DENY", "Referrer-Policy": "same-origin" } }); };
  const user = await agSessionUser(request, env);
  if (!user) return Response.redirect(url.origin + "/", 302);
  const access = await agAccessFor(env, user, false);
  if (!access.allowed) return Response.redirect(url.origin + "/", 302);
  if (request.method !== "POST") return html(agOccUploadHtml(null, await agOccStats(env, user)));
  if (request.headers.get("origin") && request.headers.get("origin") !== url.origin) return html("Forbidden.", 403);
  if (Number(request.headers.get("content-length") || 0) > AG_OCC_MAX_BYTES + 200000) return html(agOccUploadHtml({ ok: false, text: "That file is over 2 MB. Export only the name, email, phone and date columns, or split it." }, await agOccStats(env, user)), 413);
  let form; try { form = await request.formData(); } catch (e) { return html(agOccUploadHtml({ ok: false, text: "The upload didn't come through. Try again." }, await agOccStats(env, user)), 400); }
  let text = String(form.get("csv") || "");
  const file = form.get("file");
  if (file && typeof file === "object" && typeof file.text === "function" && file.size) { if (file.size > AG_OCC_MAX_BYTES) return html(agOccUploadHtml({ ok: false, text: "That file is over 2 MB. Export only the name, email, phone and date columns, or split it." }, await agOccStats(env, user)), 413); text = await file.text(); }
  if (text.length > AG_OCC_MAX_BYTES) return html(agOccUploadHtml({ ok: false, text: "That is over 2 MB. Export only the name, email, phone and date columns, or split it." }, await agOccStats(env, user)), 413);
  if (/^PK\u0003\u0004/.test(text) || /\u0000/.test(text.slice(0, 2000))) return html(agOccUploadHtml({ ok: false, text: "That looks like an Excel file. In Excel or Google Sheets choose File → Save as / Download → CSV, then upload the CSV." }, await agOccStats(env, user)), 400);
  const csv = agOccCsv(text);
  if (!csv.header.length || !csv.rows.length) return html(agOccUploadHtml({ ok: false, text: "No rows found. The first line should hold the column names, then one client per line." }, await agOccStats(env, user)), 400);
  const guess = agOccGuess(csv.header), map = {};
  AG_OCC_FIELDS.forEach(function(f) { const v = form.get("map_" + f[0]); const i = v === null ? guess[f[0]] : parseInt(v, 10); map[f[0]] = i >= 0 && i < csv.header.length ? i : -1; });
  const kind = AG_OCC_KINDS.map(function(k) { return k[0]; }).indexOf(String(form.get("kind") || "")) >= 0 ? String(form.get("kind")) : "past client";
  let order = form.get("order") === "dmy" ? "dmy" : form.get("order") === "mdy" ? "mdy" : null;
  if (!order) { /* first look: a value like 25/03 decides it, else month first */ order = "mdy"; for (let i = 0; i < csv.rows.length && i < 500; i++) { [map.birthday, map.anniversary].forEach(function(ci) { const m = ci >= 0 ? /^(\d{1,2})[-/](\d{1,2})/.exec(String(csv.rows[i][ci] || "").trim()) : null; if (m && +m[1] > 12 && +m[2] <= 12) order = "dmy"; }); } }
  const opts = { map: map, order: order, replace: form.get("replace") === "1", create: form.get("create") === "1", kind: kind };
  if (map.birthday < 0 && map.anniversary < 0) return html(agOccPreviewHtml(text, csv, opts, []).replace("<h1>Check the import</h1>", "<h1>Check the import</h1><div class=\"note err\" role=\"status\">No birthday or anniversary column was recognised. Pick them under Columns, then Update the preview.</div>"));
  const plan = await agOccPlan(env, user, csv, opts);
  if (form.get("action") !== "import") return html(agOccPreviewHtml(text, csv, opts, plan));
  const r = await agOccApply(env, user, plan, opts);
  await agLog(env, user.id, "occasions_import", JSON.stringify({ rows: csv.rows.length, updated: r.updated, created: r.created, skipped: plan.length - r.updated - r.created, order: order, replace: opts.replace, create: opts.create, kind: opts.create ? kind : null }));
  return html(agOccUploadHtml({ ok: true, text: "Imported: " + r.updated + " client" + (r.updated === 1 ? "" : "s") + " got dates" + (r.created ? ", " + r.created + " new client" + (r.created === 1 ? "" : "s") + " added" : "") + ", " + (plan.length - r.updated - r.created) + " row" + (plan.length - r.updated - r.created === 1 ? "" : "s") + " skipped. Upcoming dates appear in your morning brief and on Today." }, await agOccStats(env, user)));
}
/* ONBOARD-B5 END */

/* ONBOARD-B6 START */
/* ---------- B6 Branded checklists and intake forms (ONBOARD-B6, 2026-12-17; Andrade Phase 1 plan; generic) ----------
   Three forms every tenant has: a buyer checklist, a seller checklist and a "dream home" questionnaire. The agent sends one to a client
   (chat: send_form, or More → Checklists and forms at app.nrgtech.ca/forms). That makes a private link app.nrgtech.ca/f/<token> for that
   client and, for email or text, a DRAFT on Today with the link: nothing goes out until the agent approves it. The client opens a page with
   the tenant's logo, colours and the agent's name, ticks items or answers questions, saves as they go and sends it back. Then: the answers
   are on the client's record (dream home: budget and areas when empty, a summary in details), a to-do "Review ...", a push notification,
   and a PDF of the answers in the client's documents. Links expire after 120 days, the agent can withdraw one, and a finished form is
   read-only. A tenant can carry its own wording in settings_json.forms.templates[key] (same shape as AG_FORM_TEMPLATES); English only for now. */
const AG_FORM_DAYS = 120, AG_FORM_MAX_ANSWERS = 20000, AG_FORM_MAX_SAVES = 300;
const AG_FORM_TEMPLATES = {
  buyer_checklist: { title: "Buyer checklist", kind: "checklist", intro: "Your path from first showing to getting the keys. Tick what's done as you go; your progress is saved and {agent_first_name} can see it.", sections: [
    { title: "Getting ready", items: [["pre", "Talk to a mortgage specialist and get pre-approved"], ["budget", "Set your budget, including closing costs (land transfer tax, legal fees, moving)"], ["funds", "Have your down payment and deposit funds ready and documented"], ["lawyer", "Choose a real estate lawyer"], ["bra", "Sign the buyer representation agreement with your agent"]] },
    { title: "Finding the home", items: [["list", "Write down your must-haves and nice-to-haves"], ["areas", "Pick the areas you want to see"], ["showings", "Book showings and keep notes or photos of each home"], ["around", "Check the commute, schools and services near your favourites"]] },
    { title: "Making an offer", items: [["terms", "Decide price, deposit, closing date and conditions with your agent"], ["inspect", "Book a home inspection if your offer depends on one"], ["lender", "Send your lender the signed agreement for final approval"], ["cond", "Meet every condition deadline (or waive with your agent's advice)"]] },
    { title: "Before closing", items: [["ins", "Arrange home insurance from the closing date"], ["sign", "Meet your lawyer and sign the closing documents"], ["util", "Set up hydro, gas, water, internet and mail forwarding"], ["movers", "Book movers"], ["visit", "Visit the home before closing, if your agreement allows it"]] }
  ] },
  seller_checklist: { title: "Seller checklist", kind: "checklist", intro: "Everything to get your home sold and handed over smoothly. Tick what's done as you go; your progress is saved and {agent_first_name} can see it.", sections: [
    { title: "Getting ready", items: [["price", "Agree on the pricing strategy with your agent"], ["listing", "Sign the listing agreement"], ["docs", "Gather documents: property tax bill, utility costs, survey, mortgage statement, warranties and receipts for upgrades (condo: status certificate)"], ["mortgage", "Tell your lender you are selling and ask about any penalty"]] },
    { title: "Preparing the home", items: [["declutter", "Declutter and put away personal photos"], ["repairs", "Fix small things: leaky taps, burned-out bulbs, scuffed walls"], ["clean", "Deep clean, windows included"], ["curb", "Tidy the yard, the entrance and the driveway"], ["photos", "Get the home ready for photo day"]] },
    { title: "Showings and offers", items: [["away", "Plan where you (and any pets) go during showings"], ["valuables", "Keep valuables and medication out of sight"], ["offers", "Review offers with your agent"], ["help", "Help with conditions: inspection access, papers the buyer's lender asks for"]] },
    { title: "Before closing", items: [["lawyer", "Choose a lawyer and send them the agreement"], ["movers", "Book movers"], ["util", "Cancel or transfer utilities, insurance and internet from the closing date"], ["keys", "Leave the keys, manuals, garage remotes and codes"], ["condition", "Leave the home clean and in the condition agreed"]] }
  ] },
  dream_home: { title: "Your dream home", kind: "questions", intro: "A few questions so {agent_first_name} knows exactly what to look for. Answer what you can; you can save and come back.", sections: [
    { title: "About your move", items: [["timeline", "When would you like to move?", "choice", ["As soon as possible", "In 1 to 3 months", "In 3 to 6 months", "In 6 to 12 months", "Just looking for now"]], ["with", "Who is buying with you?", "text"], ["now", "Where do you live now?", "choice", ["Renting", "I own and will sell", "I own and will keep it", "With family", "Other"]], ["preapproved", "Are you pre-approved for a mortgage?", "choice", ["Yes", "In progress", "Not yet", "Paying cash"]]] },
    { title: "The home", items: [["price", "Price range", "text", null, "budget"], ["areas", "Areas or neighbourhoods", "text", null, "areas"], ["type", "Type of home", "choice", ["Detached", "Semi-detached", "Townhouse", "Condo apartment", "Open to any"]], ["beds", "Bedrooms", "choice", ["1", "2", "3", "4", "5 or more"]], ["baths", "Bathrooms", "choice", ["1", "1.5", "2", "2.5", "3 or more"]], ["parking", "Parking", "choice", ["Not needed", "One spot", "A garage", "Two or more"]], ["must", "Must-haves", "long"], ["nice", "Nice-to-haves", "long"], ["never", "Deal-breakers", "long"]] },
    { title: "Your days", items: [["commute", "Where do you commute to, and how?", "text"], ["schools", "Schools or services you want close by", "text"], ["notes", "Anything else {agent_first_name} should know?", "long"]] }
  ] }
};
const AG_FORM_KEYS = ["buyer_checklist", "seller_checklist", "dream_home"];
let agFormReady = false;
async function agFormEnsure(env) {
  if (agFormReady) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS ag_form_links (id INTEGER PRIMARY KEY AUTOINCREMENT, tenant_id INTEGER, user_id INTEGER NOT NULL, client_id INTEGER, template TEXT NOT NULL, token TEXT NOT NULL UNIQUE, status TEXT NOT NULL DEFAULT 'sent', answers_json TEXT, done_count INTEGER DEFAULT 0, total INTEGER DEFAULT 0, saves INTEGER DEFAULT 0, approval_id INTEGER, doc_id INTEGER, created_at TEXT, opened_at TEXT, updated_at TEXT, completed_at TEXT, expires_at TEXT)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS ag_form_links_user ON ag_form_links (user_id, id)").run();
  agFormReady = true;
}
/* The template for a tenant: its own wording when settings_json.forms.templates[key] is well-formed, else ours. Items become {id, text, type, options, maps}. */
function agFormTemplate(tenant, key) {
  if (AG_FORM_KEYS.indexOf(key) < 0) return null;
  let own = null; try { const ts = agTenantSettings(tenant); own = ts.forms && ts.forms.templates && ts.forms.templates[key]; } catch (e) { own = null; }
  const base = AG_FORM_TEMPLATES[key], src = own && Array.isArray(own.sections) && own.sections.length ? own : base;
  const seen = {};
  const sections = (src.sections || []).slice(0, 12).map(function(s) {
    const items = (Array.isArray(s.items) ? s.items : []).slice(0, 30).map(function(it) {
      const a = Array.isArray(it) ? it : [it && it.id, it && it.text, it && it.type, it && it.options, it && it.maps];
      const id = String(a[0] || "").replace(/[^a-z0-9_]/gi, "").slice(0, 24), text = agClip(a[1], 300);
      if (!id || !text || seen[id]) return null; seen[id] = 1;
      const type = base.kind === "checklist" ? "check" : (["text", "long", "choice"].indexOf(a[2]) >= 0 ? a[2] : "text");
      return { id: id, text: text, type: type, options: type === "choice" && Array.isArray(a[3]) ? a[3].map(function(o) { return agClip(o, 80); }).filter(Boolean).slice(0, 12) : null, maps: a[4] === "budget" || a[4] === "areas" ? a[4] : null };
    }).filter(Boolean);
    return items.length ? { title: agClip(s.title, 120), items: items } : null;
  }).filter(Boolean);
  return { key: key, title: agClip(src.title, 120) || base.title, kind: base.kind, intro: agClip(src.intro, 600) || base.intro, sections: sections };
}
function agFormItems(tpl) { const out = []; tpl.sections.forEach(function(s) { s.items.forEach(function(it) { out.push(it); }); }); return out; }
function agFormFill(text, user) { const first = String(user.name || "").trim().split(/\s+/)[0] || "your agent"; return String(text || "").split("{agent_first_name}").join(first).split("{agent_name}").join(user.name || "your agent"); }
function agFormUrl(token) { return "https://" + AG_HOST + "/f/" + token; }
function agFormCount(tpl, ans) {
  const items = agFormItems(tpl); let done = 0;
  items.forEach(function(it) { const v = ans[it.id]; if (it.type === "check" ? v === true : (v != null && String(v).trim() !== "")) done++; });
  return { done: done, total: items.length };
}
function agFormLabel(key) { return (AG_FORM_TEMPLATES[key] || { title: key }).title.toLowerCase().replace(/^your /, ""); }
/* Read the posted answers against the template: checkboxes on/off, text clipped, choices only from the list. */
function agFormReadAnswers(tpl, form) {
  const ans = {};
  agFormItems(tpl).forEach(function(it) {
    const v = form.get("q_" + it.id);
    if (it.type === "check") ans[it.id] = v === "1";
    else if (it.type === "choice") { if (v && it.options.indexOf(String(v)) >= 0) ans[it.id] = String(v); }
    else if (v != null && String(v).trim()) ans[it.id] = agClip(String(v).trim(), it.type === "long" ? 2000 : 300);
  });
  const c = form.get("comment"); if (c && String(c).trim()) ans._comment = agClip(String(c).trim(), 2000);
  return ans;
}
/* Make (or reuse) the client's link for a form. Reuses one that is still open for the same client and form. */
async function agFormLinkFor(env, tenant, user, client, key) {
  await agFormEnsure(env);
  const open = await env.DB.prepare("SELECT * FROM ag_form_links WHERE user_id = ? AND client_id = ? AND template = ? AND status IN ('sent','opened','started') AND expires_at > ? ORDER BY id DESC LIMIT 1").bind(user.id, client.id, key, agNow()).first();
  if (open) return { link: open, reused: true };
  const tpl = agFormTemplate(tenant, key), now = agNow(), token = agRandomHex(12);
  const r = await env.DB.prepare("INSERT INTO ag_form_links (tenant_id, user_id, client_id, template, token, status, answers_json, done_count, total, created_at, updated_at, expires_at) VALUES (?,?,?,?,?, 'sent', '{}', 0, ?, ?, ?, ?)")
    .bind(tenant ? tenant.id : null, user.id, client.id, key, token, agFormItems(tpl).length, now, now, new Date(Date.now() + AG_FORM_DAYS * 86400000).toISOString()).run();
  await agLog(env, user.id, "form_link", key + " client " + client.id);
  return { link: await env.DB.prepare("SELECT * FROM ag_form_links WHERE id = ?").bind(r.meta.last_row_id).first(), reused: false };
}
/* A draft on Today with the link (email or text). Never sends. */
async function agFormDraft(env, tenant, user, client, link, channel) {
  const tpl = agFormTemplate(tenant, link.template), first = String(client.name || "").trim().split(/\s+/)[0] || "there", me = String(user.name || "").trim().split(/\s+/)[0] || "";
  const email = client.email && !agPlaceholderEmail(client.email) && agEmailOk(String(client.email).toLowerCase()) ? client.email : null;
  let kind = channel === "text" ? "text" : "email";
  if (kind === "text" && !(client.phone && await agSmsConn(env, tenant))) kind = email ? "email" : null;
  if (kind === "email" && !email) kind = null;
  if (!kind) return { error: client.phone ? "No email on file for " + client.name + ", and texting isn't connected. Share the link yourself: " + agFormUrl(link.token) : "No email or mobile number on file for " + client.name + ". Share the link yourself: " + agFormUrl(link.token) };
  const what = tpl.kind === "checklist" ? "your " + tpl.title.toLowerCase() : "a few questions about the home you're looking for";
  const body = kind === "text"
    ? "Hi " + first + ", here's " + what + ": " + agFormUrl(link.token) + " You can save as you go. " + (me ? "- " + me : "")
    : "Hi " + first + ",\n\nHere is " + what + ". It takes a few minutes, you can save as you go and come back any time:\n\n" + agFormUrl(link.token) + "\n\nWhen you're done, press \"Send to " + (me || "me") + "\" at the bottom and I'll get your answers right away.\n\n" + (me || "");
  const now = agNow();
  const r = await env.DB.prepare("INSERT INTO ag_approvals (user_id, kind, to_addr, subject, body, context, client_id, lead_source, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
    .bind(user.id, kind, kind === "email" ? email : client.phone, kind === "email" ? tpl.title : null, agClip(body, kind === "text" ? 600 : 4000), agClip(tpl.title + " link for " + client.name + ". Their answers come back to you as a to-do and a PDF on their record.", 600), client.id, "form", "waiting", now, now).run();
  await env.DB.prepare("UPDATE ag_form_links SET approval_id = ?, updated_at = ? WHERE id = ?").bind(r.meta.last_row_id, now, link.id).run();
  return { ok: true, approval_id: r.meta.last_row_id, channel: kind, to: kind === "email" ? email : client.phone };
}
function agFormStatusText(l) {
  if (l.status === "done") return "finished " + String(l.completed_at || "").slice(0, 10);
  if (l.status === "withdrawn") return "withdrawn";
  if (l.expires_at && l.expires_at < agNow()) return "expired";
  if (l.status === "started") return l.done_count + " of " + l.total + " so far";
  if (l.status === "opened") return "opened, nothing filled in yet";
  return "not opened yet";
}
/* Chat tools send_form + form_status; undefined for every other tool. */
async function agFormTool(env, user, name, input, cards) {
  if (name !== "send_form" && name !== "form_status") return undefined;
  await agFormEnsure(env);
  const tenant = await agTenantFor(env, user);
  if (name === "form_status") {
    const c = input.client_name ? await agFindClient(env, user.id, input.client_name) : null;
    if (input.client_name && !c) return { error: "No client called " + agClip(input.client_name, 80) + "." };
    const rows = ((await (c ? env.DB.prepare("SELECT l.*, c.name AS client_name FROM ag_form_links l LEFT JOIN ag_clients c ON c.id = l.client_id WHERE l.user_id = ? AND l.client_id = ? ORDER BY l.id DESC LIMIT 20").bind(user.id, c.id)
      : env.DB.prepare("SELECT l.*, c.name AS client_name FROM ag_form_links l LEFT JOIN ag_clients c ON c.id = l.client_id WHERE l.user_id = ? ORDER BY l.id DESC LIMIT 20").bind(user.id)).all()).results) || [];
    return { count: rows.length, forms: rows.map(function(l) { return { client: l.client_name, form: agFormLabel(l.template), status: agFormStatusText(l), link: agFormUrl(l.token), pdf_document_id: l.doc_id || null }; }), note: rows.length ? "Finished forms are saved as a PDF on the client's record (list_documents)." : "No forms sent yet. send_form sends a buyer checklist, seller checklist or dream home questionnaire." };
  }
  const key = AG_FORM_KEYS.indexOf(input.form) >= 0 ? input.form : /seller/i.test(input.form || "") ? "seller_checklist" : /dream|question|intake|wish/i.test(input.form || "") ? "dream_home" : /buyer/i.test(input.form || "") ? "buyer_checklist" : null;
  if (!key) return { error: "Which form: buyer_checklist, seller_checklist or dream_home?" };
  const client = await agFindClient(env, user.id, input.client_name || "");
  if (!client) return { error: "No client called " + agClip(input.client_name, 80) + ". Save them first (save_client), with their email or mobile." };
  const got = await agFormLinkFor(env, tenant, user, client, key);
  const link = got.link, url = agFormUrl(link.token);
  if (input.channel === "link") return { ok: true, client: client.name, form: agFormLabel(key), link: url, reused: got.reused, note: "Nothing was sent; share the link yourself." };
  const d = await agFormDraft(env, tenant, user, client, link, input.channel === "text" ? "text" : "email");
  if (d.error) return { ok: false, link: url, error: d.error };
  return { ok: true, client: client.name, form: agFormLabel(key), link: url, reused: got.reused, drafted: d.channel, to: d.to, note: "The " + d.channel + " with the link is a draft on Today; nothing goes out until the agent approves it. When the client sends the form back, the agent gets a to-do, a notification and a PDF of the answers on the client's record." };
}
/* ---------- the client's page: app.nrgtech.ca/f/<token> (public, private link) ---------- */
function agFormPageShell(brand, title, inner) {
  const col = brand.colors || {}, pri = col.primary || AG_BRAND_DEFAULT_COLORS.primary, ink = col.ink || AG_BRAND_DEFAULT_COLORS.ink;
  const fontCss = brand.fonts && brand.fonts.google_css ? "<link rel=\"stylesheet\" href=\"" + agEsc(brand.fonts.google_css) + "\">" : "";
  const ff = (brand.fonts && brand.fonts.body ? "'" + brand.fonts.body.replace(/'/g, "") + "'," : "") + "Inter,-apple-system,Segoe UI,Arial,sans-serif", fh = (brand.fonts && brand.fonts.heading ? "'" + brand.fonts.heading.replace(/'/g, "") + "'," : "") + ff;
  return "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>" + agEsc(title) + " · " + agEsc(brand.name || "") + "</title><meta name=\"robots\" content=\"noindex,nofollow\">" + fontCss +
    "<style>:root{--pri:" + pri + ";--ink:" + ink + ";--sub:#5f6470;--line:#e3e5ea;--bg:#f6f7f9}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 " + ff + "}" +
    ".top{background:#fff;border-bottom:3px solid var(--pri)}.top .in{max-width:720px;margin:0 auto;padding:14px 16px;display:flex;align-items:center;gap:12px}.top img{max-height:44px;max-width:180px}.top b{font-family:" + fh + ";font-size:17px}" +
    ".wrap{max-width:720px;margin:0 auto;padding:18px 16px 60px}h1{font-family:" + fh + ";font-size:26px;margin:6px 0 6px}h2{font-family:" + fh + ";font-size:17px;margin:0 0 10px;color:var(--pri)}.sub{color:var(--sub);font-size:14px}" +
    ".card{background:#fff;border:1px solid var(--line);border-radius:14px;padding:16px;margin:12px 0}.ck{display:flex;gap:12px;align-items:flex-start;padding:9px 0;border-top:1px solid var(--line);cursor:pointer}.ck:first-of-type{border-top:0}.ck input{width:22px;height:22px;margin-top:1px;accent-color:var(--pri);flex:none}" +
    ".q{padding:9px 0;border-top:1px solid var(--line)}.q:first-of-type{border-top:0}.q label{display:block;font-weight:600;font-size:15px;margin-bottom:6px}input[type=text],select,textarea{font:inherit;width:100%;border:1px solid var(--line);border-radius:10px;padding:9px 11px;background:#fff;color:var(--ink)}textarea{resize:vertical}" +
    ".bar{height:8px;background:#e9ebef;border-radius:8px;overflow:hidden;margin:8px 0 2px}.bar i{display:block;height:100%;background:var(--pri)}.btns{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px}" +
    ".btn{font:inherit;border:1px solid var(--line);background:#fff;border-radius:980px;padding:11px 20px;cursor:pointer;color:var(--ink)}.btn.pri{background:var(--pri);border-color:var(--pri);color:#fff;font-weight:600}.note{padding:11px 13px;border-radius:10px;margin:12px 0;font-size:15px;background:#e8f5ef}.note.err{background:#fdecea}" +
    ".agent{font-size:14px;color:var(--sub);margin-top:24px;border-top:1px solid var(--line);padding-top:12px}.yes{color:var(--pri);font-weight:700}.foot{font-size:12px;color:var(--sub);margin-top:18px}</style></head><body>" +
    "<div class=\"top\"><div class=\"in\">" + (brand.logo_url ? "<img src=\"" + agEsc(brand.logo_url) + "\" alt=\"" + agEsc(brand.name || "") + "\">" : "<b>" + agEsc(brand.name || "") + "</b>") + "</div></div><div class=\"wrap\">" + inner + "</div></body></html>";
}
function agFormBrand(tenant) {
  const b = agBrand(tenant || { name: "", settings_json: "{}" });
  return { name: b.name, colors: b.colors, fonts: b.fonts, logo_url: b.logo ? b.logo.url : b.mark ? b.mark.url : null };
}
function agFormPageHtml(tpl, user, link, ans, notice, opts) {
  const e = agEsc, done = link.status === "done", ro = done || opts.preview, cnt = agFormCount(tpl, ans);
  const first = String(user.name || "").trim().split(/\s+/)[0] || "your agent", sig = typeof agSigGet === "function" ? agSigGet(user) : { fields: {} };
  const sections = tpl.sections.map(function(s) {
    return "<div class=\"card\"><h2>" + e(agFormFill(s.title, user)) + "</h2>" + s.items.map(function(it) {
      const v = ans[it.id], name = "q_" + it.id, t = e(agFormFill(it.text, user));
      if (it.type === "check") return ro ? "<div class=\"ck\"><span class=\"" + (v === true ? "yes" : "sub") + "\" style=\"width:22px;flex:none\">" + (v === true ? "✓" : "○") + "</span><span>" + t + "</span></div>"
        : "<label class=\"ck\"><input type=\"checkbox\" name=\"" + name + "\" value=\"1\"" + (v === true ? " checked" : "") + "><span>" + t + "</span></label>";
      if (ro) return "<div class=\"q\"><label>" + t + "</label><div class=\"" + (v ? "" : "sub") + "\" style=\"white-space:pre-wrap\">" + e(v || "Not answered") + "</div></div>";
      if (it.type === "choice") return "<div class=\"q\"><label for=\"" + name + "\">" + t + "</label><select id=\"" + name + "\" name=\"" + name + "\"><option value=\"\">Choose</option>" + it.options.map(function(o) { return "<option" + (v === o ? " selected" : "") + ">" + e(o) + "</option>"; }).join("") + "</select></div>";
      if (it.type === "long") return "<div class=\"q\"><label for=\"" + name + "\">" + t + "</label><textarea id=\"" + name + "\" name=\"" + name + "\" rows=\"3\" maxlength=\"2000\">" + e(v || "") + "</textarea></div>";
      return "<div class=\"q\"><label for=\"" + name + "\">" + t + "</label><input type=\"text\" id=\"" + name + "\" name=\"" + name + "\" maxlength=\"300\" value=\"" + e(v || "") + "\"></div>";
    }).join("") + "</div>";
  }).join("");
  const comment = tpl.kind === "checklist" ? (ro ? (ans._comment ? "<div class=\"card\"><h2>Notes for " + e(first) + "</h2><div style=\"white-space:pre-wrap\">" + e(ans._comment) + "</div></div>" : "")
    : "<div class=\"card\"><h2>Questions or notes for " + e(first) + "</h2><textarea name=\"comment\" rows=\"3\" maxlength=\"2000\">" + e(ans._comment || "") + "</textarea></div>") : "";
  const pct = cnt.total ? Math.round(100 * cnt.done / cnt.total) : 0;
  const head = "<h1>" + e(tpl.title) + "</h1>" + (opts.client ? "<div class=\"sub\">For " + e(opts.client) + "</div>" : "") +
    (opts.preview ? "<div class=\"note\" role=\"status\">Preview: this is what your client sees. Nothing here is saved.</div>" : "") +
    (notice ? "<div class=\"note" + (notice.ok ? "" : " err") + "\" role=\"status\">" + e(notice.text) + "</div>" : "") +
    (done ? "" : "<p>" + e(agFormFill(tpl.intro, user)) + "</p>") +
    "<div class=\"sub\">" + (tpl.kind === "checklist" ? cnt.done + " of " + cnt.total + " done" : cnt.done + " of " + cnt.total + " answered") + "</div><div class=\"bar\"><i style=\"width:" + pct + "%\"></i></div>";
  const agent = "<div class=\"agent\">Your agent: <b>" + e(user.name || "") + "</b>" + (user.brokerage ? ", " + e(user.brokerage) : "") + (sig.fields && sig.fields.phone ? " · " + e(sig.fields.phone) : "") + (user.email ? " · " + e(user.email) : "") + "</div>" +
    "<div class=\"foot\">This page is private to you. Your answers go only to " + e(first) + " and stay on your client record with them.</div>";
  if (ro) return head + sections + comment + agent;
  return head + "<form method=\"POST\" action=\"/f/" + e(link.token) + "\">" + sections + comment +
    "<div class=\"btns\"><button class=\"btn\" type=\"submit\" name=\"action\" value=\"save\">Save my progress</button><button class=\"btn pri\" type=\"submit\" name=\"action\" value=\"submit\">Send to " + e(first) + "</button></div></form>" + agent;
}
async function agFormPublic(request, env, url, path) {
  const html = function(s, st) { return new Response(s, { status: st || 200, headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store", "X-Robots-Tag": "noindex, nofollow", "X-Frame-Options": "DENY", "Referrer-Policy": "same-origin" /* not no-referrer: browsers then post Origin: null and the save is refused; same-origin still keeps the link out of other sites' logs */ } }); };
  const gone = function(text, st) { return html(agFormPageShell({ name: "NRG Agent", colors: {}, fonts: {} }, "Form", "<h1>This link isn't active</h1><p class=\"sub\">" + agEsc(text) + "</p>"), st || 404); };
  if (!env.DB) return gone("Please try again in a minute.", 503);
  await agEnsureTables(env); await agFormEnsure(env);
  const pv = /^\/f\/preview\/([a-z_]+)$/.exec(path);
  if (pv) { /* the agent's own preview, signed in */
    const me = await agSessionUser(request, env); if (!me) return Response.redirect(url.origin + "/", 302);
    const tenant = await agTenantFor(env, me), tpl = agFormTemplate(tenant, pv[1]); if (!tpl) return gone("No such form.");
    return html(agFormPageShell(agFormBrand(tenant), tpl.title, agFormPageHtml(tpl, me, { token: "preview", status: "sent" }, {}, null, { preview: true, client: "your client" })));
  }
  const m = /^\/f\/([a-f0-9]{24})$/.exec(path);
  if (!m) return gone("Check the link in your message, or ask your agent for a new one.");
  const link = await env.DB.prepare("SELECT * FROM ag_form_links WHERE token = ?").bind(m[1]).first();
  if (!link || link.status === "withdrawn") return gone("Ask your agent for a new one.");
  if (link.status !== "done" && link.expires_at && link.expires_at < agNow()) return gone("It has expired. Ask your agent for a new one.", 410);
  const user = await env.DB.prepare("SELECT * FROM ag_users WHERE id = ?").bind(link.user_id).first();
  if (!user) return gone("Ask your agent for a new one.");
  const tenant = await agTenantFor(env, user), tpl = agFormTemplate(tenant, link.template), brand = agFormBrand(tenant);
  const client = link.client_id ? await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ? AND user_id = ?").bind(link.client_id, user.id).first() : null;
  let ans = {}; try { ans = JSON.parse(link.answers_json || "{}") || {}; } catch (e) { ans = {}; }
  const page = function(notice, st) { return html(agFormPageShell(brand, tpl.title, agFormPageHtml(tpl, user, link, ans, notice, { client: client ? client.name : null })), st); };
  if (request.method !== "POST") {
    if (link.status === "sent") { await env.DB.prepare("UPDATE ag_form_links SET status = 'opened', opened_at = ?, updated_at = ? WHERE id = ? AND status = 'sent'").bind(agNow(), agNow(), link.id).run(); link.status = "opened"; await agLog(env, user.id, "form_opened", link.template + " link " + link.id); }
    return page(link.status === "done" ? { ok: true, text: "Thank you. " + (String(user.name || "").split(" ")[0] || "Your agent") + " has your answers." } : null);
  }
  if (request.headers.get("origin") && request.headers.get("origin") !== url.origin) return gone("Please use the page from your message.", 403);
  if (link.status === "done") return page({ ok: true, text: "This was already sent. Thank you." });
  if ((link.saves || 0) >= AG_FORM_MAX_SAVES) return page({ ok: false, text: "This form has been saved too many times. Please contact your agent." }, 429);
  if (Number(request.headers.get("content-length") || 0) > AG_FORM_MAX_ANSWERS * 3) return page({ ok: false, text: "That is too long to save. Please shorten your notes." }, 413);
  let form; try { form = await request.formData(); } catch (e) { return page({ ok: false, text: "That didn't come through. Please try again." }, 400); }
  ans = agFormReadAnswers(tpl, form);
  const js = JSON.stringify(ans); if (js.length > AG_FORM_MAX_ANSWERS) return page({ ok: false, text: "That is too long to save. Please shorten your notes." }, 413);
  const cnt = agFormCount(tpl, ans), now = agNow(), submit = form.get("action") === "submit";
  await env.DB.prepare("UPDATE ag_form_links SET answers_json = ?, done_count = ?, total = ?, saves = COALESCE(saves, 0) + 1, status = ?, updated_at = ?, completed_at = ?, opened_at = COALESCE(opened_at, ?) WHERE id = ? AND status <> 'done'")
    .bind(js, cnt.done, cnt.total, submit ? "done" : "started", now, submit ? now : null, now, link.id).run();
  link.status = submit ? "done" : "started"; link.done_count = cnt.done; link.total = cnt.total; link.completed_at = submit ? now : null;
  if (!submit) return page({ ok: true, text: "Saved. You can close this page and come back with the same link." });
  let res = {}; try { res = await agFormFinish(env, tenant, user, link, tpl, ans, client); } catch (e) { await agLog(env, user.id, "form_error", agClip(String(e && e.message || e), 200)); }
  await agLog(env, user.id, "form_done", link.template + " link " + link.id + " " + cnt.done + "/" + cnt.total + (res.doc_id ? " pdf " + res.doc_id : ""));
  return page({ ok: true, text: "Thank you, it's sent. " + (String(user.name || "").split(" ")[0] || "Your agent") + " has your answers." });
}
/* After the client sends it: client details, a PDF on their record, a to-do and a push. Each step is best effort. */
async function agFormFinish(env, tenant, user, link, tpl, ans, client) {
  const out = {}, now = agNow(), day = new Date().toLocaleDateString("en-CA", { timeZone: AG_TZ }), items = agFormItems(tpl), cnt = agFormCount(tpl, ans);
  const open = items.filter(function(it) { return it.type === "check" && ans[it.id] !== true; }).map(function(it) { return agFormFill(it.text, user); });
  const summary = tpl.kind === "checklist" ? tpl.title + " sent back " + day + ": " + cnt.done + " of " + cnt.total + " done" + (open.length ? "; still open: " + open.slice(0, 6).join("; ") + (open.length > 6 ? " and " + (open.length - 6) + " more" : "") : "") + (ans._comment ? ". Their note: " + ans._comment : "") + "."
    : tpl.title + " (" + day + "): " + items.filter(function(it) { return ans[it.id]; }).map(function(it) { return agFormFill(it.text, user).replace(/\?$/, "") + ": " + ans[it.id]; }).join("; ") + ".";
  if (client) {
    try {
      const sets = ["details = ?", "updated_at = ?"], binds = [agClip((client.details ? client.details + "\n" : "") + agClip(summary, 1500), 4000), now];
      items.forEach(function(it) { if (it.maps && ans[it.id] && !client[it.maps]) { sets.push(it.maps + " = ?"); binds.push(agClip(ans[it.id], 200)); } });
      const st = env.DB.prepare("UPDATE ag_clients SET " + sets.join(", ") + " WHERE id = ?");
      await st.bind.apply(st, binds.concat([client.id])).run();
    } catch (e) { /* the rest still happens */ }
  }
  try {
    const spec = { title: tpl.title, subtitle: (client ? client.name + " · " : "") + "sent back " + day, client: client ? client.name : "", date: day, cover: false, sections: [{ heading: client ? client.name : tpl.title, blocks: [{ type: "p", text: (tpl.kind === "checklist" ? tpl.title : "Answers") + " sent back " + day + " · " + cnt.done + " of " + cnt.total + (tpl.kind === "checklist" ? " done" : " answered") }] }].concat(tpl.sections.map(function(s) {
      return { heading: agFormFill(s.title, user), blocks: [tpl.kind === "checklist" ? { type: "table", columns: ["Item", "Done"], align: ["l", "l"], rows: s.items.map(function(it) { return [agFormFill(it.text, user), ans[it.id] === true ? "Yes" : "Not yet"]; }) }
        : { type: "table", columns: ["Question", "Answer"], align: ["l", "l"], rows: s.items.map(function(it) { return [agFormFill(it.text, user), ans[it.id] || "-"]; }) }] };
    })).concat(ans._comment ? [{ heading: "Their notes", blocks: [{ type: "p", text: ans._comment }] }] : []) };
    const bytes = await agDocBytes(env, tenant, user, spec, "pdf");
    const doc = await agDocStore(env, tenant, user, { title: tpl.title + (client ? " - " + client.name : ""), kind: "checklist", format: "pdf", client_id: client ? client.id : null, spec: spec, bytes: bytes });
    out.doc_id = doc && doc.id;
    if (out.doc_id) await env.DB.prepare("UPDATE ag_form_links SET doc_id = ? WHERE id = ?").bind(out.doc_id, link.id).run();
  } catch (e) { await agLog(env, user.id, "form_error", "pdf: " + agClip(String(e && e.message || e), 160)); }
  try {
    await env.DB.prepare("INSERT INTO ag_tasks (user_id, title, notes, due_date, due_time, client_id, status, source, created_at) VALUES (?,?,?,?,?,?,?,?,?)")
      .bind(user.id, agClip("Review " + (client ? client.name + "'s " : "the ") + tpl.title.toLowerCase().replace(/^your /, ""), 200), agClip(summary, 1000), day, null, client ? client.id : null, "open", "form", now).run();
  } catch (e) { /* the form is still saved */ }
  if (typeof agPushUser === "function") { try { await agPushUser(env, user.id, { title: (client ? client.name : "A client") + " sent back the " + agFormLabel(link.template), body: (tpl.kind === "checklist" ? cnt.done + " of " + cnt.total + " done" : cnt.done + " of " + cnt.total + " answered") + ". The PDF is on their record.", url: "/?tab=today", tag: "form-" + link.id, ttl: 24 * 3600 }); } catch (e) { /* push is best effort */ } }
  return out;
}
/* ---------- the agent's page: app.nrgtech.ca/forms (More → Checklists and forms) ---------- */
function agFormsListHtml(tenant, user, rows, clients, notice, made) {
  const e = agEsc;
  const opts = AG_FORM_KEYS.map(function(k) { return "<option value=\"" + k + "\">" + e(agFormTemplate(tenant, k).title) + "</option>"; }).join("");
  const rowHtml = rows.map(function(l) {
    const live = l.status !== "done" && l.status !== "withdrawn" && !(l.expires_at && l.expires_at < agNow());
    return "<tr><td>" + e(l.client_name || "-") + "</td><td>" + e(agFormTemplate(tenant, l.template).title) + "</td><td>" + (l.status === "done" ? "<span class=\"pill on\">finished</span>" : "<span class=\"pill\">" + e(agFormStatusText(l)) + "</span>") + "<div class=\"sub\">sent " + e(String(l.created_at || "").slice(0, 10)) + "</div></td><td>" +
      (live ? "<input readonly value=\"" + e(agFormUrl(l.token)) + "\" style=\"width:100%;font-size:12px\" aria-label=\"Link\"><form method=\"POST\" action=\"/forms\" class=\"row\" style=\"margin-top:6px\"><input type=\"hidden\" name=\"link\" value=\"" + l.id + "\"><button class=\"btn\" name=\"action\" value=\"draft_email\">Draft email</button><button class=\"btn\" name=\"action\" value=\"draft_text\">Draft text</button><button class=\"btn\" name=\"action\" value=\"withdraw\">Withdraw</button></form>"
        : l.doc_id ? "<a href=\"/api/documents/" + l.doc_id + "/file\">Open the PDF</a>" : "") + "</td></tr>";
  }).join("");
  return agCadPageShell("Checklists and forms", "<a class=\"back\" href=\"/\">‹ Back to NRG Agent</a><h1>Checklists and forms</h1>" +
    "<div class=\"sub\">Send a client a branded buyer checklist, seller checklist or dream home questionnaire. They get a private page with your logo, save as they go and send it back; you get a to-do, a notification and a PDF of their answers on their record. Drafts wait on Today for your OK; nothing is sent by itself. You can also ask in chat: \"send the Smiths the buyer checklist\".</div>" +
    (notice ? "<div class=\"note " + (notice.ok ? "ok" : "err") + "\" role=\"status\">" + e(notice.text) + "</div>" : "") +
    (made ? "<div class=\"card\"><b>Link for " + e(made.client) + "</b><input readonly value=\"" + e(made.url) + "\" style=\"width:100%;margin-top:6px\" aria-label=\"New link\"></div>" : "") +
    "<form method=\"POST\" action=\"/forms\" class=\"card\"><b>Send a form</b><div class=\"row\" style=\"margin-top:8px\"><label>Client <select name=\"client\">" + (clients.length ? clients.map(function(c) { return "<option value=\"" + c.id + "\">" + e(c.name) + "</option>"; }).join("") : "<option value=\"\">No clients yet</option>") + "</select></label>" +
    "<label>Form <select name=\"form\">" + opts + "</select></label></div><div class=\"row\" style=\"margin-top:10px\"><button class=\"btn pri\" name=\"action\" value=\"create_email\">Draft an email</button><button class=\"btn\" name=\"action\" value=\"create_text\">Draft a text</button><button class=\"btn\" name=\"action\" value=\"create_link\">Just the link</button></div></form>" +
    "<div class=\"sub\">See what clients see: " + AG_FORM_KEYS.map(function(k) { return "<a style=\"color:var(--teal)\" href=\"/f/preview/" + k + "\">" + e(agFormTemplate(tenant, k).title) + "</a>"; }).join(" · ") + "</div>" +
    "<h2>Sent</h2>" + (rowHtml ? "<div class=\"card\"><table><thead><tr><th>Client</th><th>Form</th><th>Progress</th><th></th></tr></thead><tbody>" + rowHtml + "</tbody></table></div>" : "<div class=\"sub\">None yet.</div>"));
}
async function agFormsPage(request, env, url) {
  if (!env.DB) return new Response("Not available right now.", { status: 503 });
  await agEnsureTables(env); await agFormEnsure(env);
  const html = function(s, st) { return new Response(s, { status: st || 200, headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store", "X-Robots-Tag": "noindex", "X-Frame-Options": "DENY", "Referrer-Policy": "same-origin" } }); };
  const user = await agSessionUser(request, env);
  if (!user) return Response.redirect(url.origin + "/", 302);
  const access = await agAccessFor(env, user, false);
  if (!access.allowed) return Response.redirect(url.origin + "/", 302);
  const tenant = await agTenantFor(env, user);
  const load = async function() {
    const rows = ((await env.DB.prepare("SELECT l.*, c.name AS client_name FROM ag_form_links l LEFT JOIN ag_clients c ON c.id = l.client_id WHERE l.user_id = ? ORDER BY l.id DESC LIMIT 100").bind(user.id).all()).results) || [];
    const clients = ((await env.DB.prepare("SELECT id, name FROM ag_clients WHERE user_id = ? AND archived_at IS NULL ORDER BY name COLLATE NOCASE LIMIT 1000").bind(user.id).all()).results) || [];
    return { rows: rows, clients: clients };
  };
  const show = async function(notice, made, st) { const d = await load(); return html(agFormsListHtml(tenant, user, d.rows, d.clients, notice, made), st); };
  if (request.method !== "POST") return show(null, null);
  if (request.headers.get("origin") && request.headers.get("origin") !== url.origin) return html("Forbidden.", 403);
  let form; try { form = await request.formData(); } catch (e) { return show({ ok: false, text: "That didn't come through. Try again." }, null, 400); }
  const action = String(form.get("action") || "");
  if (/^create_/.test(action)) {
    const key = AG_FORM_KEYS.indexOf(String(form.get("form"))) >= 0 ? String(form.get("form")) : null;
    const client = await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ? AND user_id = ?").bind(parseInt(form.get("client"), 10) || 0, user.id).first();
    if (!key || !client) return show({ ok: false, text: "Pick a client and a form." }, null, 400);
    const got = await agFormLinkFor(env, tenant, user, client, key), made = { client: client.name, url: agFormUrl(got.link.token) };
    if (action === "create_link") return show({ ok: true, text: (got.reused ? "Their open link is below" : "Link made") + ". Nothing was sent; copy it into your own message." }, made);
    const d = await agFormDraft(env, tenant, user, client, got.link, action === "create_text" ? "text" : "email");
    return show(d.error ? { ok: false, text: d.error } : { ok: true, text: "The " + d.channel + " to " + client.name + " is a draft on Today. Nothing is sent until you approve it." }, made);
  }
  const link = await env.DB.prepare("SELECT * FROM ag_form_links WHERE id = ? AND user_id = ?").bind(parseInt(form.get("link"), 10) || 0, user.id).first();
  if (!link) return show({ ok: false, text: "That form isn't on your list." }, null, 404);
  if (action === "withdraw") {
    await env.DB.prepare("UPDATE ag_form_links SET status = 'withdrawn', updated_at = ? WHERE id = ? AND status <> 'done'").bind(agNow(), link.id).run();
    await agLog(env, user.id, "form_withdrawn", "link " + link.id);
    return show({ ok: true, text: "Withdrawn: the link no longer opens." });
  }
  if (action === "draft_email" || action === "draft_text") {
    const client = await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ? AND user_id = ?").bind(link.client_id, user.id).first();
    if (!client) return show({ ok: false, text: "That client isn't on your list any more." }, null, 404);
    const d = await agFormDraft(env, tenant, user, client, link, action === "draft_text" ? "text" : "email");
    return show(d.error ? { ok: false, text: d.error } : { ok: true, text: "The " + d.channel + " to " + client.name + " is a draft on Today. Nothing is sent until you approve it." });
  }
  return show(null, null);
}
/* ONBOARD-B6 END */

/* ONBOARD-B3 START */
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
/* ONBOARD-B3 END */

/* ONBOARD-B8 START */
/* ---------- B8 French opt-out words for texts (ONBOARD-B8, 2026-12-21; Andrade Phase 1 plan; generic, every tenant) ----------
   Twilio's built-in opt-out list is English only: STOP is blocked and confirmed by Twilio itself, ARRÊT is not. So a text that is only one
   of the French words below (any case, with or without accents, trailing . or !) now counts like STOP: CASL opt-out on the tenant's list,
   consent 'none' on every matching client, a to-do and a push for the agent (agCaslRecordOptOut, via 'stop_fr'). Before B8, ARRÊT/ARRET
   only stopped texts (like CANCEL/END); DÉSABONNER was not understood at all.
   Because Twilio sends nothing back for these words, NRG Agent replies once, in French, naming the team (CASL: the sender is identified):
     "<team>: c'est noté, vous ne recevrez plus de textos de notre part. Pour en recevoir de nouveau, répondez START."
   START afterwards works as for STOP: the agent gets a "texted START" to-do; nobody is texted again until the agent records consent.
   The client is marked as French-speaking (ag_clients.language = 'fr') when that column exists and is empty.
   WhatsApp: the same French words stop WhatsApp messages too (AG_WA_STOP_RE). */
const AG_CASL_STOP_FR_RE = /^\s*(arr[eêé]t|arr[eêé]te|arr[eêé]ter|d[eé]sabonner|d[eé]sabonnement|d[eé]sinscrire|d[eé]sinscription)\s*[.!]*\s*$/i;
function agCaslFrStop(body) { return AG_CASL_STOP_FR_RE.test(String(body || "").normalize("NFC")); }
function agCaslFrConfirmText(teamName) { return agClip(String(teamName || "").trim() || "NRG Agent", 60) + " : c'est noté, vous ne recevrez plus de textos de notre part. Pour en recevoir de nouveau, répondez START."; }
/* the TwiML reply for agSmsInbound (escaped for XML) */
async function agCaslFrStopTwiml(env, tenantId, clientId) {
  const t = await env.DB.prepare("SELECT name FROM ag_tenants WHERE id = ?").bind(tenantId).first();
  if (clientId) { try { await env.DB.prepare("UPDATE ag_clients SET language = 'fr' WHERE id = ? AND (language IS NULL OR language = '')").bind(clientId).run(); } catch (e) { /* no language column yet (P3 adds it) */ } }
  const msg = agCaslFrConfirmText(t && t.name).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return new Response("<?xml version=\"1.0\" encoding=\"UTF-8\"?><Response><Message>" + msg + "</Message></Response>", { headers: { "content-type": "text/xml" } });
}
/* ONBOARD-B8 END */
