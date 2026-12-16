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
