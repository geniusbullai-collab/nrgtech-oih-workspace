/* ---------- Team, hand-over, CRM write-back and mail archive (2026-11-24) ----------
   Hand-over (Roozbeh, 2026-11-24): a client has exactly one holder (ag_clients.user_id). The tenant owner hands a client to a teammate (or a
   holder hands it back to the owner); the client's open to-dos, notes, waiting drafts and listing alerts move with it, mail rows stay with the
   mailbox owner, deals/forms stay with their creator. The owner sees everyone's clients under Clients → Team and can read them in chat.
   Every matcher that finds "the same person" (FUB import, Mailchimp sync, web/portal leads, write-back dedupe) looks across the whole tenant,
   so a handed-over client is updated in place and never re-created on the owner.
   CRM write-back: clients the agent creates in NRG Agent (save_client, Clients → New) are queued for Follow Up Boss (POST /v1/people with
   deduplicate=true, source + tag "NRG Agent", "CASL Express Consent" when express) and, with express consent only, Mailchimp (batch subscribe,
   update_existing:false, so nobody who left is ever re-subscribed). Website leads are never pushed: the site already posts them to FUB.
   The 5-minute cron pushes; state lives in D1 columns on ag_clients, never KV; a save never waits for either CRM. */
const AG_PHONE10_SQL = "substr(replace(replace(replace(replace(replace(replace(phone, '-', ''), ' ', ''), '(', ''), ')', ''), '.', ''), '+', ''), -10)";
const AG_TEAM_MOVE_NOTE = "Their notes, open to-dos, waiting drafts and listing alerts move with them. Emails stay in the mailbox they came to; deals stay with whoever started them.";
const AG_FUB_PUSH_MAX_TRIES = 5;
const AG_FUB_KIND_TAGS = { "buyer": ["Buyer"], "seller": ["Seller"], "buyer and seller": ["Buyer", "Seller"], "landlord": ["Landlord"], "tenant": ["Tenant"], "investor": ["Investor"] };

/* "(user_id = ? OR user_id IN (teammates))": bind [userId, tenantId]. The first arm keeps a user whose row has no tenant_id yet. */
function agTeamScope(alias) { const p = alias ? alias + "." : ""; return "(" + p + "user_id = ? OR " + p + "user_id IN (SELECT id FROM ag_users WHERE tenant_id = ?))"; }

async function agTeamEnsureColumns(env) {
  const add = async function(t, c, ty) { try { await env.DB.prepare("ALTER TABLE " + t + " ADD COLUMN " + c + " " + ty).run(); } catch (e) { if (!/duplicate column/i.test(String(e && e.message || e))) throw e; } }; /* idempotent: a concurrent request may have added it first (2026-11-25) */
  const cols = function(t) { return env.DB.prepare("PRAGMA table_info(" + t + ")").all().then(function(r) { return (r.results || []).map(function(c) { return c.name; }); }); };
  const cc = await cols("ag_clients");
  for (const col of [["assigned_by", "INTEGER"], ["assigned_at", "TEXT"], ["assigned_seen_at", "TEXT"], ["fub_push", "TEXT"], ["fub_push_tries", "INTEGER"], ["fub_push_at", "TEXT"], ["fub_push_error", "TEXT"], ["mc_push", "TEXT"], ["mc_push_tries", "INTEGER"], ["mc_push_error", "TEXT"], ["archived_at", "TEXT"], ["archived_by", "INTEGER"]]) /* archived_*: client archive (2026-11-29) */
    if (cc.indexOf(col[0]) < 0) await add("ag_clients", col[0], col[1]);
  const mc = await cols("ag_mail");
  for (const col of [["outlook_id", "TEXT"], ["outlook_folder", "TEXT"], ["archived_from", "TEXT"], ["archived_at", "TEXT"]])
    if (mc.indexOf(col[0]) < 0) await add("ag_mail", col[0], col[1]);
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS ag_clients_push ON ag_clients (fub_push, mc_push)").run();
  /* Part B (2026-11-30): a merged-away client's email / phone / fub_id, so importers find the survivor instead of re-creating the loser */
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS ag_client_aliases (id INTEGER PRIMARY KEY AUTOINCREMENT, client_id INTEGER NOT NULL, kind TEXT NOT NULL, value TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE (client_id, kind, value))").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS ag_client_aliases_value ON ag_client_aliases (kind, value)").run();
}

/* ---------- Clients vs newsletter subscribers (spec 2026-11-29, Parts A + B approved 2026-11-30) ----------
   Subscriber-only = kind 'subscriber' with no FUB link, never contacted, and no deal, party, note, to-do, text or seller listing.
   Everything else is a client. The one predicate every list, count, search, assistant window and Today list uses. */
function agSubOnlySql(alias) {
  const p = (alias || "c") + ".";
  const none = function(t) { return " AND NOT EXISTS (SELECT 1 FROM " + t + " x WHERE x.client_id = " + p + "id)"; };
  return "(" + p + "kind = 'subscriber' AND " + p + "fub_id IS NULL AND " + p + "last_contact_at IS NULL" + none("ag_deals") + none("ag_deal_parties") + none("ag_notes") + none("ag_tasks") + none("ag_sms") + none("ag_seller_listings")
    + none("ag_listing_alerts") + none("ag_documents") + none("ag_cal_events") + " AND NOT EXISTS (SELECT 1 FROM ag_approvals x WHERE x.client_id = " + p + "id AND x.status = 'sent')" + ")"; /* QA part 8 #4: alerts, documents, events and sent messages are activity too */
}
let agSubTablesReady = false;
async function agSubEnsure(env) { /* the predicate reads tables two other modules create; make sure they exist on a fresh database */
  if (agSubTablesReady) return;
  if (typeof agShowEnsureTables === "function") { try { await agShowEnsureTables(env); } catch (e) { /* listings table optional */ } }
  if (typeof agCalEnsure === "function") { try { await agCalEnsure(env); } catch (e) { /* events table optional */ } }
  try { await env.DB.prepare("SELECT 1 FROM ag_seller_listings LIMIT 1").first(); } catch (e) { await env.DB.prepare("CREATE TABLE IF NOT EXISTS ag_seller_listings (id INTEGER PRIMARY KEY AUTOINCREMENT, tenant_id INTEGER NOT NULL, user_id INTEGER NOT NULL, client_id INTEGER, address TEXT NOT NULL DEFAULT '', address_key TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT '')").run(); }
  agSubTablesReady = true;
}
/* A phone number belongs to one person only when it is on one row in the tenant (brokerage switchboards are on dozens). */
async function agPhoneUnique(env, tenantId, userId, digits) {
  const n = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_clients WHERE " + agTeamScope() + " AND phone IS NOT NULL AND " + AG_PHONE10_SQL + " = ?").bind(userId, tenantId, digits).first();
  return !!(n && n.c === 1);
}
/* The client an alias (merged-away email / phone / fub_id) now points at, within the tenant. */
async function agAliasClient(env, tenantId, userId, kind, value) {
  if (!value) return null;
  try { return await env.DB.prepare("SELECT c.* FROM ag_client_aliases a JOIN ag_clients c ON c.id = a.client_id WHERE a.kind = ? AND a.value = ? AND " + agTeamScope("c") + " ORDER BY c.id LIMIT 1").bind(kind, String(value).toLowerCase(), userId, tenantId).first(); } catch (e) { return null; }
}

/* ---------- matching across the tenant ---------- */
async function agTeamMatchClient(env, tenantId, userId, email, phone) {
  let row = email ? await env.DB.prepare("SELECT * FROM ag_clients WHERE " + agTeamScope() + " AND lower(email) = ? ORDER BY id LIMIT 1").bind(userId, tenantId, String(email).toLowerCase()).first() : null;
  if (!row && email) row = await agAliasClient(env, tenantId, userId, "email", email); /* Part B: a merged-away address finds the survivor */
  if (!row && phone && agDigits(phone).length === 10 && await agPhoneUnique(env, tenantId, userId, agDigits(phone))) /* Part A: never attach to a shared office line */
    row = await env.DB.prepare("SELECT * FROM ag_clients WHERE " + agTeamScope() + " AND phone IS NOT NULL AND " + AG_PHONE10_SQL + " = ? ORDER BY id LIMIT 1").bind(userId, tenantId, agDigits(phone)).first();
  return row || null;
}
async function agTeamMembers(env, tenantId) {
  return ((await env.DB.prepare("SELECT id, email, name, role, last_seen_at, created_at FROM ag_users WHERE tenant_id = ? ORDER BY id").bind(tenantId).all()).results) || [];
}
function agTeamFirst(u) { return String((u && (u.name || u.email)) || "").split(/[\s@]+/)[0] || "your teammate"; }

/* Moves a client and what belongs to it from one holder to another. Deals, forms, mail and closed to-dos stay where they are. */
async function agTeamMove(env, clientId, fromId, toId, byId) {
  const now = agNow();
  await env.DB.prepare("UPDATE ag_clients SET user_id = ?, assigned_by = ?, assigned_at = ?, assigned_seen_at = NULL, updated_at = ? WHERE id = ? AND user_id = ?").bind(toId, byId, now, now, clientId, fromId).run();
  await env.DB.prepare("UPDATE ag_tasks SET user_id = ? WHERE client_id = ? AND user_id = ? AND status = 'open'").bind(toId, clientId, fromId).run();
  await env.DB.prepare("UPDATE ag_notes SET user_id = ? WHERE client_id = ? AND user_id = ?").bind(toId, clientId, fromId).run();
  await env.DB.prepare("UPDATE ag_approvals SET user_id = ? WHERE client_id = ? AND user_id = ? AND status = 'waiting'").bind(toId, clientId, fromId).run();
  await env.DB.prepare("UPDATE ag_listing_alerts SET user_id = ? WHERE client_id = ? AND user_id = ?").bind(toId, clientId, fromId).run();
}

/* POST /api/clients/<id>/assign {user_id}: the owner hands any tenant client to anyone on the team; a holder can hand their own client back to the owner. */
async function agClientAssign(env, user, clientId, targetId) {
  const tenant = await agTenantFor(env, user);
  const owner = agIsOwner(tenant, user);
  const sc = typeof agTeamScopeFor === "function" ? await agTeamScopeFor(env, tenant, user) : { kind: owner ? "owner" : "member", ids: [] }, lead = sc.kind === "lead"; /* P5: a lead hands clients around inside their team */
  /* the owner reaches every client on the tenant, a lead their team's; anyone else only their own (others' clients are simply not found) */
  const c = owner ? await env.DB.prepare("SELECT c.* FROM ag_clients c LEFT JOIN ag_users u ON u.id = c.user_id WHERE c.id = ? AND (c.user_id = ? OR u.tenant_id = ?)").bind(clientId, user.id, tenant.id).first()
    : lead ? await (function() { const st = env.DB.prepare("SELECT c.* FROM ag_clients c WHERE c.id = ? AND c.user_id IN (" + sc.ids.map(function() { return "?"; }).join(",") + ")"); return st.bind.apply(st, [clientId].concat(sc.ids)).first(); })()
    : await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ? AND user_id = ?").bind(clientId, user.id).first();
  if (!c) return { status: 404, body: { ok: false, error: "That client isn't on your account." } };
  const target = await env.DB.prepare("SELECT id, email, name, last_seen_at FROM ag_users WHERE id = ? AND tenant_id = ?").bind(Number(targetId) || 0, tenant.id).first();
  if (!target) return { status: 400, body: { ok: false, error: "Pick someone on your team." } };
  const leadOk = lead && sc.ids.indexOf(c.user_id) >= 0 && (sc.ids.indexOf(target.id) >= 0 || target.id === tenant.owner_user_id);
  if (!owner && !leadOk && !(c.user_id === user.id && target.id === tenant.owner_user_id)) return { status: 403, body: { ok: false, error: "Only the account owner or your team lead can hand clients to a teammate." } };
  if (target.id === c.user_id) return { status: 200, body: { ok: true, unchanged: true, client_id: c.id, holder: { id: target.id, name: target.name || target.email } } };
  if (!target.last_seen_at && target.id !== user.id) return { status: 400, body: { ok: false, error: agTeamFirst(target) + " can be given clients after they sign in." } };
  const from = c.user_id;
  await agTeamMove(env, c.id, from, target.id, user.id);
  await agLog(env, user.id, "client_assigned", JSON.stringify({ client_id: c.id, from: from, to: target.id }));
  if (target.id !== user.id) {
    try { await agPushUser(env, target.id, { title: "New client: " + c.name, body: agTeamFirst(user) + " handed " + c.name.split(" ")[0] + " to you. Open to see the history.", url: "/?tab=today", tag: "assign-" + c.id, ttl: 24 * 3600 }); } catch (e) { /* the Today line still shows it */ }
  }
  return { status: 200, body: { ok: true, client_id: c.id, holder: { id: target.id, name: target.name || target.email, me: target.id === user.id }, text: c.name + " is now with " + (target.id === user.id ? "you" : agTeamFirst(target)) + "." } };
}

/* A removed teammate's clients (and what moves with them) go back to the tenant owner. Returns how many. */
async function agTeamReturnClients(env, tenant, memberId, byId) {
  const ownerId = tenant.owner_user_id;
  if (!ownerId || ownerId === memberId) return 0;
  const rows = ((await env.DB.prepare("SELECT id FROM ag_clients WHERE user_id = ?").bind(memberId).all()).results) || [];
  for (let i = 0; i < rows.length; i++) await agTeamMove(env, rows[i].id, memberId, ownerId, byId);
  return rows.length;
}

/* GET /api/clients?scope=mine|team[&q=]: mine = the caller's clients (default, unchanged shape); team = everyone else's on the tenant (owner only). */
async function agClientsScoped(env, user, url) {
  const q = agClip(url.searchParams.get("q"), 80), scope = url.searchParams.get("scope") === "team" ? "team" : "mine";
  const tenant = await agTenantFor(env, user);
  const owner = agIsOwner(tenant, user);
  await agSubEnsure(env);
  const sc = typeof agTeamScopeFor === "function" ? await agTeamScopeFor(env, tenant, user) : { kind: owner ? "owner" : "member", ids: [] }; /* P5: a team lead sees their team */
  const lead = sc.kind === "lead", scopeIds = sc.ids.length ? sc.ids : [user.id], scopePh = scopeIds.map(function() { return "?"; }).join(",");
  const size = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_users WHERE tenant_id = ?").bind(tenant.id).first();
  const teamSize = lead ? scopeIds.length : ((size && size.c) || 1);
  if (scope === "team" && !owner && !lead) return agJson({ ok: false, error: "Only the account owner or a team lead sees the team's clients." }, 403);
  const arch = url.searchParams.get("archived") === "1"; /* archived clients are listed only on request (2026-11-29) */
  const view = !arch && url.searchParams.get("view") === "subscribers" ? "subscribers" : "clients"; /* spec 2026-11-29 §3: subscribers have their own view */
  const offset = Math.max(0, Math.min(100000, parseInt(url.searchParams.get("offset") || "0", 10) || 0)), PAGE = 200;
  const SUB = agSubOnlySql("c"), digits = q.replace(/\D/g, "");
  const qSql = q ? " AND (c.name LIKE ? OR c.email LIKE ? OR c.tags LIKE ? OR c.areas LIKE ? OR c.kind LIKE ?" + (digits.length >= 4 ? " OR replace(replace(replace(replace(replace(c.phone, '-', ''), ' ', ''), '(', ''), ')', ''), '.', '') LIKE ?" : "") + ")" : "";
  const qArgs = q ? ["%" + q + "%", "%" + q + "%", "%" + q + "%", "%" + q + "%", "%" + q + "%"].concat(digits.length >= 4 ? ["%" + digits + "%"] : []) : [];
  const viewSql = arch ? "" : view === "subscribers" ? " AND " + SUB : (q ? "" : " AND NOT " + SUB); /* default view: clients only; a search finds both, clients first */
  const where = (arch ? " AND c.archived_at IS NOT NULL" : " AND c.archived_at IS NULL") + viewSql + qSql;
  const order = " ORDER BY " + (arch ? "c.archived_at DESC" : (q && view === "clients" ? "subscriber ASC, " : "") + "c.updated_at DESC") + ", c.id DESC LIMIT " + (PAGE + 1) + " OFFSET " + offset;
  let st;
  if (scope === "team") { st = env.DB.prepare("SELECT c.*, " + SUB + " AS subscriber, u.name AS holder_name, u.email AS holder_email FROM ag_clients c JOIN ag_users u ON u.id = c.user_id WHERE u.tenant_id = ? AND u.id IN (" + scopePh + ") AND c.user_id <> ?" + where + order); st = st.bind.apply(st, [tenant.id].concat(scopeIds, [user.id], qArgs)); }
  else { st = env.DB.prepare("SELECT c.*, " + SUB + " AS subscriber FROM ag_clients c WHERE c.user_id = ?" + where + order); st = st.bind.apply(st, [user.id].concat(qArgs)); }
  let rows = ((await st.all()).results) || [];
  const more = rows.length > PAGE; if (more) rows = rows.slice(0, PAGE);
  rows = rows.map(function(r) { r.subscriber = !!r.subscriber; if (scope === "team") { r.holder = { id: r.user_id, name: r.holder_name || r.holder_email, first: agTeamFirst({ name: r.holder_name, email: r.holder_email }) }; delete r.holder_name; delete r.holder_email; } return r; });
  const counts = { mine: ((await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_clients c WHERE c.user_id = ? AND c.archived_at IS NULL AND NOT " + SUB).bind(user.id).first()) || {}).c || 0 };
  counts.subscribers = ((await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_clients c WHERE c.user_id = ? AND c.archived_at IS NULL AND " + SUB).bind(user.id).first()) || {}).c || 0;
  if ((owner || lead) && teamSize > 1) { const cst = env.DB.prepare("SELECT COUNT(*) AS c FROM ag_clients c JOIN ag_users u ON u.id = c.user_id WHERE u.tenant_id = ? AND u.id IN (" + scopePh + ") AND c.user_id <> ? AND c.archived_at IS NULL AND NOT " + SUB); counts.team = ((await cst.bind.apply(cst, [tenant.id].concat(scopeIds, [user.id])).first()) || {}).c || 0; }
  counts.archived = scope === "team" ? ((await (function() { const ast2 = env.DB.prepare("SELECT COUNT(*) AS c FROM ag_clients c JOIN ag_users u ON u.id = c.user_id WHERE u.tenant_id = ? AND u.id IN (" + scopePh + ") AND c.user_id <> ? AND c.archived_at IS NOT NULL"); return ast2.bind.apply(ast2, [tenant.id].concat(scopeIds, [user.id])).first(); })()) || {}).c || 0
    : ((await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_clients WHERE user_id = ? AND archived_at IS NOT NULL").bind(user.id).first()) || {}).c || 0;
  return agJson({ ok: true, scope: scope, archived: arch, view: view, offset: offset, more: more, clients: rows, counts: counts, team_size: teamSize, owner: owner, lead: lead, team_name: lead && sc.group ? sc.group.name : null });
}

/* The owner opening a teammate's client: the client row and its holder, or null. */
async function agTeamClientFor(env, user, id) {
  const tenant = await agTenantFor(env, user);
  const sc = typeof agTeamScopeFor === "function" ? await agTeamScopeFor(env, tenant, user) : { kind: agIsOwner(tenant, user) ? "owner" : "member", ids: [] }; /* P5: a lead reads their team's clients */
  if (sc.kind === "member") return null;
  const c = await env.DB.prepare("SELECT c.* FROM ag_clients c JOIN ag_users u ON u.id = c.user_id WHERE c.id = ? AND u.tenant_id = ?").bind(id, tenant.id).first();
  if (!c || (sc.kind === "lead" && sc.ids.indexOf(c.user_id) < 0)) return null;
  const holder = await env.DB.prepare("SELECT * FROM ag_users WHERE id = ?").bind(c.user_id).first();
  return holder ? { client: c, holder: holder } : null;
}
/* The "Owner" row on client detail, and the member's first open of a handed-over client. */
async function agClientTeamInfo(env, user, holder, c) {
  const tenant = await agTenantFor(env, user);
  const size = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_users WHERE tenant_id = ?").bind(tenant.id).first();
  const teamSize = (size && size.c) || 1;
  const by = c.assigned_by ? await env.DB.prepare("SELECT id, name, email FROM ag_users WHERE id = ?").bind(c.assigned_by).first() : null;
  if (holder.id === user.id && c.assigned_at && !c.assigned_seen_at && c.assigned_by && c.assigned_by !== user.id) await env.DB.prepare("UPDATE ag_clients SET assigned_seen_at = ? WHERE id = ?").bind(agNow(), c.id).run();
  return { team_size: teamSize, holder: { id: holder.id, name: holder.name || holder.email, me: holder.id === user.id }, assigned_by: by && by.id !== holder.id ? { id: by.id, name: by.name || by.email, first: agTeamFirst(by) } : null, assigned_at: c.assigned_at || null,
    can_change: teamSize > 1 && (agIsOwner(tenant, user) || (typeof agTeamScopeFor === "function" && (await agTeamScopeFor(env, tenant, user)).kind === "lead")), can_return: teamSize > 1 && !agIsOwner(tenant, user) && holder.id === user.id, owner_id: tenant.owner_user_id, move_note: AG_TEAM_MOVE_NOTE };
}
/* Today, for a member: clients handed to them in the last 7 days that they haven't opened yet. */
async function agTodayAssigned(env, user) {
  const rows = ((await env.DB.prepare("SELECT c.id, c.name, c.kind, c.areas, c.assigned_at, u.name AS by_name, u.email AS by_email FROM ag_clients c LEFT JOIN ag_users u ON u.id = c.assigned_by WHERE c.user_id = ? AND c.assigned_by IS NOT NULL AND c.assigned_by <> ? AND c.assigned_seen_at IS NULL AND c.assigned_at > ? ORDER BY c.assigned_at DESC LIMIT 10")
    .bind(user.id, user.id, new Date(Date.now() - 7 * 86400000).toISOString()).all()).results) || [];
  return rows.map(function(r) { return { id: r.id, name: r.name, kind: r.kind, areas: r.areas, assigned_at: r.assigned_at, from: agTeamFirst({ name: r.by_name, email: r.by_email }) }; });
}
/* find_clients for the owner: teammates' matching clients, read-only, with the holder's name. */
async function agTeamFindExtra(env, user, q, out) {
  try {
    const tenant = await agTenantFor(env, user);
    if (!agIsOwner(tenant, user)) return out;
    await agSubEnsure(env);
    const st = q ? env.DB.prepare("SELECT c.*, " + agSubOnlySql("c") + " AS subscriber, u.name AS holder_name, u.email AS holder_email FROM ag_clients c JOIN ag_users u ON u.id = c.user_id WHERE u.tenant_id = ? AND c.user_id <> ? AND c.archived_at IS NULL AND (c.name LIKE ? OR c.areas LIKE ? OR c.kind LIKE ? OR c.stage LIKE ? OR c.details LIKE ?) ORDER BY subscriber ASC, c.updated_at DESC LIMIT 10").bind(tenant.id, user.id, "%" + q + "%", "%" + q + "%", "%" + q + "%", "%" + q + "%", "%" + q + "%") : null;
    const rows = st ? (((await st.all()).results) || []) : [];
    if (!rows.length) return out;
    out.team_clients = rows.map(function(c) { return { id: c.id, name: c.name, email: c.email, phone: c.phone, kind: c.kind, stage: c.stage, areas: c.areas, budget: c.budget, details: c.details, consent: c.consent_type, last_contact: c.last_contact_at, holder: c.holder_name || c.holder_email, read_only: true, subscriber: !!c.subscriber || undefined }; });
    out.team_note = "team_clients belong to teammates (holder). You can read them and answer questions about them; you cannot change them, add notes or draft to them. To act on one, the owner hands it back under Clients → Team → Change.";
  } catch (e) { /* the agent's own results stand */ }
  return out;
}

/* POST /api/clients/new {name, email?, phone?, kind?, consent_type?, consent_note?, details?}: the Clients screen's own "New client". */
async function agClientCreate(request, env, user) {
  let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
  const name = agClip(String(b.name || "").trim(), 120);
  const email = agClip(String(b.email || "").trim(), 160).toLowerCase() || null;
  const phone = b.phone ? (agE164(b.phone) || agClip(b.phone, 40)) : null;
  if (!name) return agJson({ ok: false, error: "Enter the client's name." }, 400);
  if (email && (!agEmailOk(email) || agPlaceholderEmail(email))) return agJson({ ok: false, error: "That email address doesn't look right." }, 400);
  const tenant = await agTenantFor(env, user);
  const same = await agTeamMatchClient(env, tenant.id, user.id, email, phone);
  if (same && same.archived_at && same.user_id === user.id) { /* adding someone who was archived brings them back (2026-11-29) */
    await env.DB.prepare("UPDATE ag_clients SET archived_at = NULL, archived_by = NULL, updated_at = ? WHERE id = ?").bind(agNow(), same.id).run();
    await agLog(env, user.id, "client_restored", JSON.stringify({ client_id: same.id, via: "new" }));
    return agJson({ ok: true, restored: true, client: await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ?").bind(same.id).first() });
  }
  if (same) return agJson({ ok: false, exists: true, client_id: same.user_id === user.id ? same.id : null, error: same.user_id === user.id ? same.name + " is already in your clients." : same.name + " is already with a teammate." }, 409);
  const consent = ["express", "implied", "none"].indexOf(b.consent_type) >= 0 ? b.consent_type : null, now = agNow();
  const kinds = ["lead", "buyer", "seller", "buyer and seller", "landlord", "tenant", "investor", "sphere", "past client"];
  const r = await env.DB.prepare("INSERT INTO ag_clients (user_id, name, email, phone, kind, stage, details, consent_type, consent_note, consent_at, created_at, updated_at, source) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
    .bind(user.id, name, email, phone, kinds.indexOf(b.kind) >= 0 ? b.kind : "lead", "new", agClip(b.details, 3000) || null, consent, consent ? (agClip(b.consent_note, 300) || "Recorded in NRG Agent") : null, consent ? now : null, now, now, "app").run();
  const id = r.meta.last_row_id;
  try { await agCrmQueue(env, id); } catch (e) { /* write-back never blocks a save */ }
  await agLog(env, user.id, "client_created", "app · " + name);
  return agJson({ ok: true, client: await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ?").bind(id).first() });
}

/* ---------- CRM write-back queue ---------- */
/* Write-back is OFF until staff switch it on for the tenant (Admin → Customers, ag_tenants.settings_json.crm_writeback = true):
   a deploy alone never starts writing to someone's CRM. New clients are still queued while it is off, so switching it on catches up. */
function agCrmWritebackOn(tenant) { try { return agTenantSettings(tenant).crm_writeback === true; } catch (e) { return false; } }
async function agAdminSetWriteback(request, env, tenantId, session) {
  await agEnsureTables(env);
  const back = function(ok, text) { return new Response(null, { status: 303, headers: { "Location": "/admin/customers?feed=" + (ok ? "ok" : "error") + "&msg=" + encodeURIComponent(text) } }); };
  const tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(tenantId).first();
  if (!tenant) return back(false, "No such tenant.");
  let form; try { form = await request.formData(); } catch (e) { return back(false, "Bad form."); }
  const on = form.get("on") === "1", ts = agTenantSettings(tenant);
  ts.crm_writeback = on;
  await agTenantSettingsSave(env, tenant, ts);
  const by = session && (session.email || session.user || session.username) ? String(session.email || session.user || session.username) : "staff";
  await agLog(env, tenant.owner_user_id || null, "tenant_writeback", JSON.stringify({ tenant_id: tenant.id, on: on, by: by }));
  return back(true, tenant.name + ": CRM write-back " + (on ? "ON. New clients go to Follow Up Boss (and Mailchimp with express consent) on the next 5-minute run." : "OFF. Nothing is written to Follow Up Boss or Mailchimp."));
}
async function agCrmQueue(env, clientId) {
  await env.DB.prepare("UPDATE ag_clients SET fub_push = 'queued', fub_push_tries = 0, fub_push_error = NULL WHERE id = ? AND fub_id IS NULL AND fub_push IS NULL AND (email IS NOT NULL OR phone IS NOT NULL) AND COALESCE(source, '') NOT IN ('fub', 'mailchimp')").bind(clientId).run();
  await agMcQueue(env, clientId);
}
async function agMcQueue(env, clientId) {
  await env.DB.prepare("UPDATE ag_clients SET mc_push = 'queued', mc_push_tries = 0, mc_push_error = NULL WHERE id = ? AND mc_push IS NULL AND consent_type = 'express' AND email IS NOT NULL AND COALESCE(source, '') <> 'mailchimp'").bind(clientId).run();
}
function agFubPushBody(c) {
  const email = c.email && !agPlaceholderEmail(c.email) && agEmailOk(c.email) ? String(c.email).toLowerCase() : null;
  const parts = String(c.name || "").trim().split(/\s+/).filter(Boolean);
  const tags = ["NRG Agent"].concat(AG_FUB_KIND_TAGS[String(c.kind || "").toLowerCase()] || []);
  if (c.consent_type === "express") tags.push("CASL Express Consent");
  const body = { source: "NRG Agent", firstName: parts[0] || undefined, lastName: parts.slice(1).join(" ") || undefined, stage: "Lead", tags: tags };
  if (email) body.emails = [{ value: email, isPrimary: true }];
  if (c.phone) body.phones = [{ value: String(c.phone), isPrimary: true }];
  return body;
}
async function agFubSaveMeta(env, tenant, conn, meta) { await agConnectionSave(env, tenant, { id: null }, "fub", { credentials: conn.credentials, account: conn.account, scopes: conn.scopes, meta: meta }); }
/* One pass: up to 10 queued clients, backoff 10/20/40/80 min between tries, 401/403 → the connection becomes "import only". */
async function agFubPushPending(env, tenant, opts) {
  opts = opts || {};
  const conn = await agFubConn(env, tenant);
  if (!conn) return { connected: false };
  if (!agCrmWritebackOn(tenant)) return { connected: true, skipped: "write-back off" };
  const meta = conn.meta || {};
  if (meta.fub_write === "forbidden" && !opts.force) return { connected: true, skipped: "import only" };
  const ownerId = tenant.owner_user_id;
  const rows = ((await env.DB.prepare("SELECT * FROM ag_clients WHERE " + agTeamScope() + " AND fub_push = 'queued' AND fub_id IS NULL AND archived_at IS NULL ORDER BY id LIMIT 10").bind(ownerId || 0, tenant.id).all()).results) || [];
  const out = { connected: true, pushed: 0, matched: 0, failed: 0, skipped: 0, waiting: 0 };
  for (let i = 0; i < rows.length; i++) {
    const c = rows[i], tries = Number(c.fub_push_tries) || 0, now = agNow();
    if (!opts.force && tries > 0 && c.fub_push_at && new Date(c.fub_push_at).getTime() > Date.now() - Math.pow(2, tries) * 5 * 60000) { out.waiting++; continue; }
    const body = agFubPushBody(c);
    if (!body.emails && !body.phones) { await env.DB.prepare("UPDATE ag_clients SET fub_push = 'skipped', fub_push_at = ? WHERE id = ?").bind(now, c.id).run(); out.skipped++; continue; }
    /* someone on the team already has this person linked to FUB: reuse that id instead of asking FUB */
    const email = body.emails ? body.emails[0].value : null;
    let dup = email ? await env.DB.prepare("SELECT fub_id FROM ag_clients WHERE " + agTeamScope() + " AND fub_id IS NOT NULL AND lower(email) = ? LIMIT 1").bind(ownerId || 0, tenant.id, email).first() : null;
    if (!dup && c.phone && agDigits(c.phone).length === 10) dup = await env.DB.prepare("SELECT fub_id FROM ag_clients WHERE " + agTeamScope() + " AND fub_id IS NOT NULL AND phone IS NOT NULL AND " + AG_PHONE10_SQL + " = ? LIMIT 1").bind(ownerId || 0, tenant.id, agDigits(c.phone)).first();
    /* never link two rows to one FUB person (the import would update whichever it met first): flag this one as a duplicate instead */
    if (dup) { await env.DB.prepare("UPDATE ag_clients SET fub_push = 'duplicate', fub_push_at = ?, fub_push_error = ? WHERE id = ?").bind(now, "Same person as FUB #" + dup.fub_id + ", already linked to another client on the team", c.id).run(); out.matched++; continue; }
    let r = null, d = {};
    try {
      r = await fetch(AG_FUB_API + "/people?deduplicate=true", { method: "POST", headers: Object.assign(agFubHeaders(conn.credentials), { "content-type": "application/json" }), body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
      try { d = await r.json(); } catch (e) { d = {}; }
    } catch (e) { d = { errorMessage: String(e && e.message || e) }; }
    if (r && (r.status === 401 || r.status === 403)) {
      meta.fub_write = "forbidden"; meta.fub_write_at = now; meta.fub_write_error = agClip(d.errorMessage || d.message || ("HTTP " + r.status), 160);
      await agFubSaveMeta(env, tenant, conn, meta);
      await agLog(env, ownerId, "fub_write_forbidden", meta.fub_write_error);
      out.forbidden = true; break;
    }
    if (!r || !r.ok || !d.id) {
      const n = tries + 1, err = agClip(d.errorMessage || d.message || (r ? "HTTP " + r.status : "no response"), 200);
      await env.DB.prepare("UPDATE ag_clients SET fub_push = ?, fub_push_tries = ?, fub_push_at = ?, fub_push_error = ? WHERE id = ?").bind(n >= AG_FUB_PUSH_MAX_TRIES ? "failed" : "queued", n, now, err, c.id).run();
      out.failed++;
      if (n >= AG_FUB_PUSH_MAX_TRIES) { try { await agAlert(env, "fub_push_" + tenant.id, "Follow Up Boss refused a new contact for " + tenant.name, "<p>Client #" + c.id + " (" + agEsc(c.name) + ") could not be added to Follow Up Boss after " + n + " tries: " + agEsc(err) + "</p>", 24 * 60); } catch (e) { /* alert is best-effort */ } }
      continue;
    }
    const taken = await env.DB.prepare("SELECT id FROM ag_clients WHERE " + agTeamScope() + " AND fub_id = ? AND id <> ? LIMIT 1").bind(ownerId || 0, tenant.id, Number(d.id), c.id).first(); /* FUB matched someone already linked here */
    if (taken) await env.DB.prepare("UPDATE ag_clients SET fub_push = 'duplicate', fub_push_at = ?, fub_push_tries = ?, fub_push_error = ? WHERE id = ?").bind(now, tries + 1, "Same person as FUB #" + d.id + " (client #" + taken.id + ")", c.id).run();
    else await env.DB.prepare("UPDATE ag_clients SET fub_id = ?, fub_push = 'done', fub_push_at = ?, fub_push_tries = ?, fub_push_error = NULL WHERE id = ?").bind(Number(d.id), now, tries + 1, c.id).run();
    out.pushed++;
    if (meta.fub_write !== "ok") { meta.fub_write = "ok"; meta.fub_write_at = now; delete meta.fub_write_error; await agFubSaveMeta(env, tenant, conn, meta); }
  }
  return out;
}
async function agMcPost(creds, path, body) {
  const base = agMcBase(creds.api_key);
  if (!base) throw new Error("That doesn't look like a Mailchimp API key.");
  const r = await fetch(base + path, { method: "POST", headers: { "Authorization": "Basic " + btoa("nrg:" + creds.api_key), "Accept": "application/json", "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
  let d = {}; try { d = await r.json(); } catch (e) { d = {}; }
  if (!r.ok) { const err = new Error(agClip(d.detail || d.title || ("Mailchimp HTTP " + r.status), 160)); err.status = r.status; throw err; }
  return d;
}
/* Express-consent clients only, batch subscribe with update_existing:false: an existing member (subscribed, unsubscribed, cleaned) is never changed. */
async function agMcPushPending(env, tenant) {
  const conn = await agMcConn(env, tenant);
  if (!conn || !conn.meta || !conn.meta.list_id) return { connected: !!conn };
  if (!agCrmWritebackOn(tenant)) return { connected: true, skipped: "write-back off" };
  const rows = ((await env.DB.prepare("SELECT id, name, email, consent_type, mc_push_tries FROM ag_clients WHERE " + agTeamScope() + " AND mc_push = 'queued' AND archived_at IS NULL ORDER BY id LIMIT 50").bind(tenant.owner_user_id || 0, tenant.id).all()).results) || [];
  const out = { connected: true, added: 0, existing: 0, skipped: 0, failed: 0 }, now = agNow();
  const ok = [];
  for (let i = 0; i < rows.length; i++) {
    const c = rows[i], email = String(c.email || "").trim().toLowerCase();
    if (c.consent_type !== "express" || !email || agPlaceholderEmail(email) || !agEmailOk(email)) { await env.DB.prepare("UPDATE ag_clients SET mc_push = 'skipped' WHERE id = ?").bind(c.id).run(); out.skipped++; continue; }
    ok.push({ c: c, email: email });
  }
  if (!ok.length) return out;
  let d;
  try {
    d = await agMcPost(conn.credentials, "/lists/" + conn.meta.list_id, { update_existing: false, members: ok.map(function(x) { const p = String(x.c.name || "").trim().split(/\s+/); return { email_address: x.email, status: "subscribed", merge_fields: { FNAME: p[0] || "", LNAME: p.slice(1).join(" ") } }; }) });
  } catch (e) {
    for (let i = 0; i < ok.length; i++) { const n = (Number(ok[i].c.mc_push_tries) || 0) + 1; await env.DB.prepare("UPDATE ag_clients SET mc_push = ?, mc_push_tries = ?, mc_push_error = ? WHERE id = ?").bind(n >= AG_FUB_PUSH_MAX_TRIES ? "failed" : "queued", n, agClip(String(e && e.message || e), 200), ok[i].c.id).run(); }
    out.failed = ok.length; return out;
  }
  const added = {}; (d.new_members || []).forEach(function(m) { added[String(m.email_address || "").toLowerCase()] = true; });
  const errs = {}; (d.errors || []).forEach(function(e) { errs[String(e.email_address || "").toLowerCase()] = e; });
  for (let i = 0; i < ok.length; i++) {
    const x = ok[i], e = errs[x.email];
    if (added[x.email]) { await env.DB.prepare("UPDATE ag_clients SET mc_push = 'done', mc_push_error = NULL WHERE id = ?").bind(x.c.id).run(); out.added++; }
    else if (e && /exist/i.test(String(e.error_code || e.error || ""))) { await env.DB.prepare("UPDATE ag_clients SET mc_push = 'exists', mc_push_error = NULL WHERE id = ?").bind(x.c.id).run(); out.existing++; }
    else { await env.DB.prepare("UPDATE ag_clients SET mc_push = 'failed', mc_push_error = ? WHERE id = ?").bind(agClip(e ? (e.error || e.error_code) : "not added", 200), x.c.id).run(); out.failed++; }
  }
  await agLog(env, tenant.owner_user_id, "mailchimp_push", JSON.stringify(out) + " " + now);
  return out;
}

/* ---------- Client archive, restore and delete (Narges 2026-11-29, item 10) ----------
   Archive is what "remove", "close" and "archive" mean: the client leaves Clients, find_clients, Today's follow-ups, listing alerts,
   occasions and the CRM write-back queue; notes, to-dos, documents, deals and mail stay, and Undo / Restore brings everything back.
   A new web lead, save_client or Clients → New for the same person restores them. Delete is permanent and needs an explicit confirmation
   (confirm: true from the app's dialog or the chat card's button, never from the model alone); it is refused for clients that came from
   Follow Up Boss or Mailchimp (their next sync would bring them back) and for clients with deals or seller listings (legal records).
   Follow Up Boss and Mailchimp are never changed by either action. */
async function agClientReach(env, user, id) { /* the holder, or the tenant owner for a teammate's client (as agClientAssign) */
  const tenant = await agTenantFor(env, user);
  if (agIsOwner(tenant, user)) return await env.DB.prepare("SELECT c.* FROM ag_clients c LEFT JOIN ag_users u ON u.id = c.user_id WHERE c.id = ? AND (c.user_id = ? OR u.tenant_id = ?)").bind(id, user.id, tenant.id).first();
  return await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ? AND user_id = ?").bind(id, user.id).first();
}
async function agClientArchive(env, user, id, on) {
  const c = await agClientReach(env, user, id);
  if (!c) return { status: 404, body: { ok: false, error: "That client isn't on your account." } };
  if (on && c.archived_at) return { status: 200, body: { ok: true, unchanged: true, client_id: c.id, name: c.name, archived_at: c.archived_at } };
  if (!on && !c.archived_at) return { status: 200, body: { ok: true, unchanged: true, client_id: c.id, name: c.name, archived_at: null } };
  const now = agNow();
  if (on) await env.DB.prepare("UPDATE ag_clients SET archived_at = ?, archived_by = ? WHERE id = ?").bind(now, user.id, c.id).run();
  else await env.DB.prepare("UPDATE ag_clients SET archived_at = NULL, archived_by = NULL WHERE id = ?").bind(c.id).run();
  await agLog(env, user.id, on ? "client_archived" : "client_restored", JSON.stringify({ client_id: c.id }));
  return { status: 200, body: { ok: true, client_id: c.id, name: c.name, archived_at: on ? now : null, text: on ? c.name + " archived." : c.name + " is back in your clients." } };
}
/* Why a client can't be deleted, or null. */
async function agClientDeleteBlock(env, c) {
  if (c.source === "fub" || c.fub_id) return c.name + " is linked to Follow Up Boss, so the next sync would bring them back. Archive them instead; Follow Up Boss stays as it is.";
  if (c.source === "mailchimp") return c.name + " comes from Mailchimp, so the next sync would bring them back. Archive them instead.";
  const deals = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_deals WHERE client_id = ?").bind(c.id).first().catch(function() { return null; });
  const parties = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_deal_parties WHERE client_id = ?").bind(c.id).first().catch(function() { return null; });
  if ((deals && deals.c) || (parties && parties.c)) return c.name + " is on a deal, and deal records are kept. Archive them instead.";
  let listings = null; try { listings = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_seller_listings WHERE client_id = ?").bind(c.id).first(); } catch (e) { listings = null; } /* table from b0_showings.js, may not exist yet */
  if (listings && listings.c) return c.name + " has a listing with seller updates, which is kept. Archive them instead.";
  return null;
}
async function agClientDelete(env, user, id, confirm) {
  if (confirm !== true) return { status: 400, body: { ok: false, error: "Deleting a client needs a confirmation." } };
  const c = await agClientReach(env, user, id);
  if (!c) return { status: 404, body: { ok: false, error: "That client isn't on your account." } };
  const block = await agClientDeleteBlock(env, c);
  if (block) return { status: 409, body: { ok: false, error: block, can_archive: !c.archived_at } };
  const run = function(sql) { return env.DB.prepare(sql).bind(c.id).run().catch(function() { return null; }); };
  await run("DELETE FROM ag_notes WHERE client_id = ?");
  await run("DELETE FROM ag_listing_alerts WHERE client_id = ?");
  await run("UPDATE ag_tasks SET client_id = NULL WHERE client_id = ?");
  await run("UPDATE ag_documents SET client_id = NULL WHERE client_id = ?");
  await run("UPDATE ag_sms SET client_id = NULL WHERE client_id = ?");
  await run("UPDATE ag_approvals SET client_id = NULL WHERE client_id = ?");
  await run("UPDATE ag_clients SET co_client_id = NULL WHERE co_client_id = ?");
  await run("DELETE FROM ag_client_aliases WHERE client_id = ?"); /* QA part 8 #2: aliases and the merge snapshot go with the client */
  await env.DB.prepare("DELETE FROM ag_events WHERE type = 'client_merged' AND (json_extract(detail, '$.kept') = ? OR json_extract(detail, '$.merged') = ?)").bind(c.id, c.id).run().catch(function() { return null; });
  await env.DB.prepare("DELETE FROM ag_clients WHERE id = ?").bind(c.id).run();
  await agLog(env, user.id, "client_deleted", JSON.stringify({ client_id: c.id, source: c.source || "app" })); /* no name: the person asked to be forgotten */
  return { status: 200, body: { ok: true, deleted: true, client_id: c.id, text: c.name + " was deleted. Their to-dos and documents stay, without the link to them." } };
}
/* POST /api/clients/<id>/archive | /unarchive | /delete {confirm: true} */
async function agClientArchiveApi(request, env, user, path) {
  const m = path.match(/^\/api\/clients\/(\d+)\/(archive|unarchive|delete)$/);
  if (!m || request.method !== "POST") return null;
  let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
  const id = parseInt(m[1], 10);
  const r = m[2] === "delete" ? await agClientDelete(env, user, id, b.confirm === true) : await agClientArchive(env, user, id, m[2] === "archive");
  return agJson(r.body, r.status);
}
/* Chat requests to delete / remove / archive a client get an app note on that turn only (not stored), so the model calls archive_client
   instead of copying an old "I can't delete" reply from the history (Narges 2026-12-01, "Delete G smith in my contact"). Returns "" when the
   message is about something else (a to-do, note, document, email, event, alert, deal or a field of the client). */
function agClientDeleteNote(message) {
  const t = String(message || "").toLowerCase().replace(/\u2019/g, "'");
  if (!/\b(delete|deleting|erase|wipe|remove|removing|get rid of|archive|unarchive|restore)\b/.test(t)) return "";
  if (/\b(to-?dos?|tasks?|reminders?|notes?|documents?|docs?|files?|pdfs?|cmas?|e-?mails?|mails?|drafts?|messages?|texts?|sms|whatsapp|events?|appointments?|meetings?|showings?|alerts?|memory|signature|logo|deals?|listings?|photos?|attachments?|inbox|calendar|phone|numbers?|address|areas?|budget|tags?|stage|details|birthday|occasions?|subscribers?|newsletter|mailchimp|account)\b/.test(t)) return "";
  const action = /\b(unarchive|restore|bring back)\b/.test(t) ? "restore" : /\b(delete|deleting|erase|wipe|get rid of)\b|permanent/.test(t) ? "delete" : "archive";
  return "(App note: if this asks to " + (action === "restore" ? "restore" : action === "delete" ? "delete" : "remove or archive") + " a client or contact (their NRG Agent clients, not the phone's contacts), call archive_client now with action " + action + " and the name as written; never reply that you can't delete or remove clients, whatever an earlier reply said.)";
}
/* The chat tool archive_client {name, action}. Matches one client (exact name or email first, then part of the name, then every word of it); several matches = ask which. */
async function agClientArchiveTool(env, user, input, cards) {
  const n = agClip(String(input.name || "").trim().replace(/^(my |the )?(client|contact|lead)s? /i, "").replace(/\s+(from|in|on|off)\s+(my |the )?(client|contact|lead)s?(\s+list)?$/i, "").replace(/'s$/i, "").trim(), 120), action = ["restore", "delete"].indexOf(input.action) >= 0 ? input.action : "archive";
  if (!n) return { error: "Say which client." };
  const tenant = await agTenantFor(env, user), scope = agIsOwner(tenant, user) ? agTeamScope() : "(user_id = ? AND ? > 0)";
  let rows = ((await env.DB.prepare("SELECT * FROM ag_clients WHERE " + scope + " AND (lower(name) = lower(?) OR lower(email) = lower(?)) ORDER BY (archived_at IS NOT NULL), updated_at DESC LIMIT 5").bind(user.id, tenant.id || 1, n, n).all()).results) || [];
  if (!rows.length) rows = ((await env.DB.prepare("SELECT * FROM ag_clients WHERE " + scope + " AND lower(name) LIKE lower(?) ORDER BY (archived_at IS NOT NULL), updated_at DESC LIMIT 5").bind(user.id, tenant.id || 1, "%" + n + "%").all()).results) || [];
  const words = n.toLowerCase().split(/[\s.,]+/).filter(Boolean).slice(0, 4);
  if (!rows.length && words.length > 1) { /* "G. Smith", "smith g": every word starts a word of the name */
    const ws = env.DB.prepare("SELECT * FROM ag_clients WHERE " + scope + words.map(function() { return " AND (' ' || lower(name)) LIKE ?"; }).join("") + " ORDER BY (archived_at IS NOT NULL), updated_at DESC LIMIT 5");
    rows = ((await ws.bind.apply(ws, [user.id, tenant.id || 1].concat(words.map(function(w) { return "% " + w + "%"; }))).all()).results) || [];
  }
  if (action === "restore") rows = rows.filter(function(c) { return c.archived_at; }).concat(rows.filter(function(c) { return !c.archived_at; }));
  if (!rows.length) return { error: "No client called " + n + ".", reply_rule: "Say in one sentence that no client called " + n + " is on their list, and offer to look the name up (find_clients). Never say you can't delete clients." };
  if (rows.length > 1 && String(rows[0].name).toLowerCase() !== n.toLowerCase()) return { error: "More than one client matches. Ask which one, naming them.", matches: rows.map(function(c) { return { name: c.name, email: c.email, kind: c.kind, archived: !!c.archived_at }; }) };
  const c = rows[0];
  if (action === "delete") {
    const block = await agClientDeleteBlock(env, c);
    if (block) return { error: block, can_archive: !c.archived_at, reply_rule: "In one or two short sentences give this reason as a fact about the record (e.g. 'G Smith is linked to Follow Up Boss, so deleting here wouldn't stick: the next sync brings them back'), then ask whether to archive instead (keeps everything, can be undone). Never word it as 'I can't delete'. Do not archive unless the agent says yes." };
    cards.push({ type: "client_delete", title: "Delete " + c.name + "?", client: { id: c.id, name: c.name } });
    return { ok: true, waiting_for_tap: true, reply_rule: "Nothing is deleted yet: the card asks the agent to confirm with a tap. Say that in one short sentence, and that archiving instead would keep their history." };
  }
  const r = await agClientArchive(env, user, c.id, action === "archive");
  if (!r.body.ok) return { error: r.body.error };
  if (action === "archive") cards.push({ type: "client_archived", title: c.name + " archived", client: { id: c.id, name: c.name }, archived: true });
  else cards.push({ type: "client", client: { id: c.id, name: c.name, kind: c.kind, stage: c.stage, areas: c.areas, budget: c.budget, consent: c.consent_type || "unknown" } });
  return { ok: true, client: c.name, archived: action === "archive", already: !!r.body.unchanged, reply_rule: action === "archive" ? "Say in one short sentence that " + c.name + " is archived (off the Clients list, Today and listing alerts; history kept) and can be undone from the card or restored later." : "Say in one short sentence that " + c.name + " is back in the clients list." };
}

/* ---------- Mail archive (B10) ---------- */
function agMailWriteReady(conn) { return !!(conn && /Mail\.ReadWrite/i.test(String(conn.scopes || ""))); }
/* Archive in NRG Agent at once; also move the message to Outlook's Archive folder when the connection may write mail. */
async function agMailArchive(env, user, ids) {
  const tenant = await agTenantFor(env, user);
  let conn = null; try { conn = await agConnectionGet(env, tenant, user, "microsoft"); } catch (e) { conn = null; }
  const canMove = agMailWriteReady(conn);
  const out = { archived: 0, outlook: 0, in_inbox: 0, ids: [], errors: [] };
  for (let i = 0; i < Math.min(ids.length, 50); i++) {
    const row = await env.DB.prepare("SELECT * FROM ag_mail WHERE id = ? AND user_id = ?").bind(agClip(ids[i], 300), user.id).first();
    if (!row || row.status === "archived") continue;
    const now = agNow();
    await env.DB.prepare("UPDATE ag_mail SET status = 'archived', archived_from = ?, archived_at = ?, updated_at = ? WHERE id = ?").bind(row.status, now, now, row.id).run();
    out.archived++; out.ids.push(row.id);
    if (!canMove) { out.in_inbox++; continue; }
    try {
      const moved = await agGraph(env, tenant, user, "/me/messages/" + encodeURIComponent(row.outlook_id || row.id) + "/move", "POST", { destinationId: "archive" });
      await env.DB.prepare("UPDATE ag_mail SET outlook_id = ?, outlook_folder = 'archive', web_link = COALESCE(?, web_link) WHERE id = ?").bind(agClip(moved && moved.id, 300) || row.outlook_id || row.id, agClip(moved && moved.webLink, 1000) || null, row.id).run(); /* Open in Outlook follows the moved message */
      out.outlook++;
    } catch (e) { out.in_inbox++; out.errors.push(agClip(String(e && e.message || e), 160)); }
  }
  if (out.archived) await agLog(env, user.id, "mail_archived", out.archived + " (" + out.outlook + " in Outlook)");
  out.reconnect = !!conn && !canMove;
  return out;
}
/* Undo: back to the list it came from; moved messages go back to the Outlook inbox. */
async function agMailUnarchive(env, user, ids) {
  const tenant = await agTenantFor(env, user);
  const out = { restored: 0, outlook: 0, errors: [] };
  for (let i = 0; i < Math.min(ids.length, 50); i++) {
    const row = await env.DB.prepare("SELECT * FROM ag_mail WHERE id = ? AND user_id = ?").bind(agClip(ids[i], 300), user.id).first();
    if (!row || row.status !== "archived") continue;
    await env.DB.prepare("UPDATE ag_mail SET status = ?, archived_from = NULL, archived_at = NULL, updated_at = ? WHERE id = ?").bind(row.archived_from && row.archived_from !== "archived" ? row.archived_from : "new", agNow(), row.id).run();
    out.restored++;
    if (row.outlook_folder === "archive") {
      try {
        const moved = await agGraph(env, tenant, user, "/me/messages/" + encodeURIComponent(row.outlook_id || row.id) + "/move", "POST", { destinationId: "inbox" });
        await env.DB.prepare("UPDATE ag_mail SET outlook_id = ?, outlook_folder = NULL, web_link = COALESCE(?, web_link) WHERE id = ?").bind(agClip(moved && moved.id, 300) || row.outlook_id, agClip(moved && moved.webLink, 1000) || null, row.id).run();
        out.outlook++;
      } catch (e) { out.errors.push(agClip(String(e && e.message || e), 160)); }
    }
  }
  return out;
}
/* Routes: POST /api/mail/<id>/archive, POST /api/mail/<id>/unarchive, POST /api/mail/archive {ids}, POST /api/mail/unarchive {ids}. Null when not ours. */
async function agMailArchiveApi(request, env, user, path) {
  const one = path.match(/^\/api\/mail\/(.+)\/(archive|unarchive)$/), many = path === "/api/mail/archive" || path === "/api/mail/unarchive";
  if (!one && !many) return null;
  let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
  const undo = one ? one[2] === "unarchive" : path === "/api/mail/unarchive";
  const ids = one ? [decodeURIComponent(one[1])] : (Array.isArray(b.ids) ? b.ids.map(String).filter(Boolean) : []);
  if (!ids.length) return agJson({ ok: false, error: "Pick at least one email." }, 400);
  if (undo) { const r = await agMailUnarchive(env, user, ids); return agJson(Object.assign({ ok: true }, r)); }
  const r = await agMailArchive(env, user, ids);
  if (one) return agJson({ ok: true, archived: r.archived, outlook: r.outlook > 0, reconnect: r.reconnect, error: r.errors[0] || null });
  return agJson(Object.assign({ ok: true }, r));
}

/* ---------- Team admin (owner) and staff tenant segment ---------- */
/* POST /api/setup/team/rename {user_id, name}: the owner renames anyone on the team, themselves included. */
async function agTeamRename(env, tenant, user, b) {
  const id = Number(b.user_id) || 0, name = agClip(String(b.name || "").trim(), 120);
  if (!name) return { status: 400, body: { ok: false, text: "Enter a name." } };
  const row = await env.DB.prepare("SELECT id, email FROM ag_users WHERE id = ? AND tenant_id = ?").bind(id, tenant.id).first();
  if (!row) return { status: 404, body: { ok: false, text: "Not on your team." } };
  await env.DB.prepare("UPDATE ag_users SET name = ? WHERE id = ?").bind(name, id).run();
  await agLog(env, user.id, "team_renamed", row.email + " → " + name);
  return { status: 200, body: { ok: true, text: "Saved. " + row.email + " is now " + name + ".", member: { id: id, name: name } } };
}
/* Admin → Customers: set a tenant's segment (solo | team | brokerage). Tenant 1 keeps its exception in agTenantSegmentSync, so billing never changes it back. */
async function agAdminSetSegment(request, env, tenantId, session) {
  await agEnsureTables(env);
  const back = function(ok, text) { return new Response(null, { status: 303, headers: { "Location": "/admin/customers?feed=" + (ok ? "ok" : "error") + "&msg=" + encodeURIComponent(text) } }); };
  const tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(tenantId).first();
  if (!tenant) return back(false, "No such tenant.");
  let form; try { form = await request.formData(); } catch (e) { return back(false, "Bad form."); }
  const seg = String(form.get("segment") || "");
  if (["solo", "team", "brokerage"].indexOf(seg) < 0) return back(false, "Pick solo, team or brokerage.");
  if (seg === tenant.segment) return back(true, tenant.name + " is already " + seg + ".");
  await env.DB.prepare("UPDATE ag_tenants SET segment = ?, updated_at = ? WHERE id = ?").bind(seg, agNow(), tenant.id).run();
  const by = session && (session.email || session.user || session.username) ? String(session.email || session.user || session.username) : "staff";
  await agLog(env, tenant.owner_user_id || null, "tenant_segment", JSON.stringify({ tenant_id: tenant.id, from: tenant.segment, to: seg, by: by }));
  const s = OFFER_2027.segments[seg];
  return back(true, tenant.name + " is now " + seg + (s ? " (" + s.seatsIncluded + " seats included, up to " + s.maxAgents + ")" : "") + ".");
}

/* ---------- Part A: Make a client · Part B: duplicates and merge (spec 2026-11-29 §4; approved 2026-11-30) ----------
   POST /api/clients/<id>/kind {kind}            a subscriber (or anyone) becomes a client of that kind, stage new
   GET  /api/clients/<id>/duplicates             same full name (2+ words), different email; same phone too = "likely"; phone alone never
   POST /api/clients/<id>/merge {other_id, confirm: true}   explicit tap only; one D1 batch; Mailchimp and FUB are never changed */
const AG_CLIENT_KINDS = ["lead", "buyer", "seller", "buyer and seller", "landlord", "tenant", "investor", "past client", "sphere"];
function agNameKey(n) { const k = String(n || "").toLowerCase().replace(/[^a-zÀ-ɏ' -]/g, " ").replace(/\s+/g, " ").trim(); return k.split(" ").length >= 2 ? k : ""; }
async function agDupCandidates(env, user, c) {
  const tenant = await agTenantFor(env, user), owner = agIsOwner(tenant, user), key = agNameKey(c.name);
  if (!key) return [];
  await agSubEnsure(env);
  const scope = owner ? agTeamScope("c") : "(c.user_id = ? AND ? > 0)";
  const rows = ((await env.DB.prepare("SELECT c.*, " + agSubOnlySql("c") + " AS subscriber FROM ag_clients c WHERE " + scope + " AND c.id <> ? AND c.archived_at IS NULL AND lower(trim(c.name)) = ? LIMIT 10").bind(user.id, tenant.id || 1, c.id, key).all()).results) || [];
  const self = await env.DB.prepare("SELECT " + agSubOnlySql("c") + " AS subscriber FROM ag_clients c WHERE c.id = ?").bind(c.id).first();
  const myDigits = agDigits(c.phone || "").slice(-10);
  return rows.filter(function(r) { return !(c.email && r.email && String(c.email).toLowerCase() === String(r.email).toLowerCase()); }).map(function(r) {
    const samePhone = myDigits.length === 10 && agDigits(r.phone || "").slice(-10) === myDigits;
    const bothFub = c.fub_id && r.fub_id && String(c.fub_id) !== String(r.fub_id);
    return { id: r.id, name: r.name, email: r.email, phone: r.phone, kind: r.kind, source: r.source, subscriber: !!r.subscriber, strength: samePhone ? "likely" : "possible",
      suggest: !(self && self.subscriber && r.subscriber), blocked: bothFub ? "These are two contacts in Follow Up Boss. Merge them there; the next sync follows." : null };
  });
}
function agConsentRank(t) { return t === "express" ? 3 : t === "implied" ? 2 : t ? 1 : 0; }
async function agClientMerge(env, user, idA, idB, confirm) {
  if (confirm !== true) return { status: 400, body: { ok: false, error: "Merging needs a confirmation tap." } };
  if (!idB || idA === idB) return { status: 400, body: { ok: false, error: "Pick the other client to merge with." } };
  const a = await agClientReach(env, user, idA), b = await agClientReach(env, user, idB);
  if (!a || !b) return { status: 404, body: { ok: false, error: "That client isn't on your account." } };
  if (a.fub_id && b.fub_id && String(a.fub_id) !== String(b.fub_id)) return { status: 409, body: { ok: false, error: "These are two contacts in Follow Up Boss. Merge them there; the next sync follows." } };
  await agSubEnsure(env);
  const sub = async function(id) { const r = await env.DB.prepare("SELECT " + agSubOnlySql("c") + " AS s FROM ag_clients c WHERE c.id = ?").bind(id).first(); return !!(r && r.s); };
  const aSub = await sub(a.id), bSub = await sub(b.id);
  /* survivor: a real client over a subscriber, then FUB-linked, then the older id */
  const rank = function(c, s) { return (s ? 0 : 4) + (c.fub_id ? 2 : 0); };
  let keep = a, lose = b;
  if (rank(b, bSub) > rank(a, aSub) || (rank(b, bSub) === rank(a, aSub) && b.id < a.id)) { keep = b; lose = a; }
  const now = agNow(), today = now.slice(0, 10);
  const words = function(n) { return String(n || "").trim().split(/\s+/).filter(Boolean).length; };
  const name = words(keep.name) < 2 && words(lose.name) >= 2 ? lose.name : keep.name;
  let consent = keep.consent_type, cNote = keep.consent_note, cAt = keep.consent_at;
  if (lose.consent_type === "none" && keep.consent_type !== "none") { consent = "none"; cNote = lose.consent_note; cAt = lose.consent_at; } /* none wins from either side */
  else if (keep.consent_type !== "none" && agConsentRank(lose.consent_type) > agConsentRank(keep.consent_type)) { consent = lose.consent_type; cNote = lose.consent_note; cAt = lose.consent_at; }
  const tags = Array.from(new Set(String(keep.tags || "").split(",").concat(String(lose.tags || "").split(",")).map(function(t) { return t.trim(); }).filter(Boolean))).join(", ") || null;
  const details = agClip([keep.details, lose.details, "Merged from " + lose.name + " on " + today].filter(Boolean).join("\n"), 4000);
  const last = [keep.last_contact_at, lose.last_contact_at].filter(Boolean).sort().pop() || null;
  const created = [keep.created_at, lose.created_at].filter(Boolean).sort()[0] || keep.created_at;
  const stmts = [];
  for (const t of ["ag_deals", "ag_deal_parties", "ag_notes", "ag_tasks", "ag_documents", "ag_sms", "ag_approvals", "ag_listing_alerts", "ag_seller_listings", "ag_showings", "ag_cal_events"]) { /* only tables that exist and carry client_id, so the batch can't fail on a missing one */
    let cols = []; try { cols = (((await env.DB.prepare("PRAGMA table_info(" + t + ")").all()).results) || []).map(function(c) { return c.name; }); } catch (e) { cols = []; }
    if (cols.indexOf("client_id") >= 0) stmts.push(env.DB.prepare("UPDATE " + t + " SET client_id = ? WHERE client_id = ?").bind(keep.id, lose.id));
  }
  stmts.push(env.DB.prepare("UPDATE ag_clients SET co_client_id = ? WHERE co_client_id = ?").bind(keep.id, lose.id));
  stmts.push(env.DB.prepare("UPDATE ag_client_aliases SET client_id = ? WHERE client_id = ?").bind(keep.id, lose.id));
  const alias = function(kind, v) { if (v) stmts.push(env.DB.prepare("INSERT OR IGNORE INTO ag_client_aliases (client_id, kind, value, created_at) VALUES (?,?,?,?)").bind(keep.id, kind, String(v).toLowerCase(), now)); };
  if (lose.email && (!keep.email || String(keep.email).toLowerCase() !== String(lose.email).toLowerCase())) alias("email", lose.email);
  if (lose.phone && keep.phone && agDigits(lose.phone).slice(-10) !== agDigits(keep.phone).slice(-10)) alias("phone", agDigits(lose.phone).slice(-10));
  if (lose.fub_id && keep.fub_id && String(lose.fub_id) !== String(keep.fub_id)) alias("fub_id", lose.fub_id);
  stmts.push(env.DB.prepare("DELETE FROM ag_clients WHERE id = ?").bind(lose.id));
  let ccols = []; try { ccols = (((await env.DB.prepare("PRAGMA table_info(ag_clients)").all()).results) || []).map(function(x) { return x.name; }); } catch (e) { ccols = []; }
  const fill = ["areas", "budget", "legal_name", "address", "dob", "lawyer_name", "lawyer_firm", "lawyer_email"].filter(function(k) { return ccols.indexOf(k) >= 0 && lose[k] != null && lose[k] !== ""; }); /* QA part 8 #3: blanks filled from the loser */
  if (fill.length) { const fst = env.DB.prepare("UPDATE ag_clients SET " + fill.map(function(k) { return k + " = COALESCE(NULLIF(" + k + ", ''), ?)"; }).join(", ") + " WHERE id = ?"); stmts.push(fst.bind.apply(fst, fill.map(function(k) { return lose[k]; }).concat([keep.id]))); }
  stmts.push(env.DB.prepare("UPDATE ag_clients SET name = ?, email = COALESCE(email, ?), phone = COALESCE(phone, ?), fub_id = COALESCE(fub_id, ?), consent_type = ?, consent_note = ?, consent_at = ?, tags = ?, details = ?, last_contact_at = ?, created_at = ?, updated_at = ? WHERE id = ?")
    .bind(name, lose.email || null, lose.phone || null, lose.fub_id || null, consent || null, cNote || null, cAt || null, tags, details || null, last, created, now, keep.id));
  await env.DB.batch(stmts);
  const snap = {}; Object.keys(lose).forEach(function(k) { if (k === "fub_json") return; const v = lose[k]; snap[k] = typeof v === "string" ? v.slice(0, k === "details" ? 1500 : 300) : v; }); /* QA part 8 #2: fields capped, the JSON is never cut */
  try { await env.DB.prepare("INSERT INTO ag_events (user_id, type, detail, created_at) VALUES (?,?,?,?)").bind(user.id, "client_merged", JSON.stringify({ kept: keep.id, merged: lose.id, loser: snap }), now).run(); } catch (e) { /* the merge stands */ }
  return { status: 200, body: { ok: true, kept_id: keep.id, merged_id: lose.id, name: name, consent: consent || null, text: lose.name + " was merged into " + name + "." } };
}
async function agClientsMoreApi(request, env, user, path) {
  const m = path.match(/^\/api\/clients\/(\d+)\/(kind|duplicates|merge)$/);
  if (!m) return null;
  await agTeamEnsureColumns(env);
  const id = parseInt(m[1], 10);
  if (m[2] === "duplicates") {
    if (request.method !== "GET") return null;
    const c = await agClientReach(env, user, id);
    if (!c) return agJson({ ok: false, error: "That client isn't on your account." }, 404);
    return agJson({ ok: true, client_id: c.id, candidates: await agDupCandidates(env, user, c) });
  }
  if (request.method !== "POST") return null;
  let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
  if (m[2] === "kind") {
    const kind = String(b.kind || "").toLowerCase();
    if (AG_CLIENT_KINDS.indexOf(kind) < 0) return agJson({ ok: false, error: "Pick a kind: " + AG_CLIENT_KINDS.join(", ") + "." }, 400);
    const c = await agClientReach(env, user, id);
    if (!c) return agJson({ ok: false, error: "That client isn't on your account." }, 404);
    await env.DB.prepare("UPDATE ag_clients SET kind = ?, stage = 'new', updated_at = ? WHERE id = ?").bind(kind, agNow(), c.id).run();
    await agLog(env, user.id, "client_kind", JSON.stringify({ client_id: c.id, from: c.kind, to: kind }));
    return agJson({ ok: true, client_id: c.id, kind: kind, text: c.name + " is now in your clients as a " + kind + "." });
  }
  const r = await agClientMerge(env, user, id, parseInt(b.other_id, 10) || 0, b.confirm === true);
  return agJson(r.body, r.status);
}
