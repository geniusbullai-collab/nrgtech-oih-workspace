#!/usr/bin/env python3
"""Chat-2 (team / hand-over / CRM write-back / archive / refresh) hunks for b0_agent_app.js and a5_admin.js, applied to the LIVE text by
scripts/release_chat2.py so a release never carries another chat's unshipped work.
Usage: release_chat2_hunks.py <dir holding b0_agent_app.js and a5_admin.js>
Every hunk is an exact-text replacement whose anchor must match once; any miss prints NOT WRITTEN and exits 1 (nothing is written).
Re-runnable: a hunk whose result is already present is skipped."""
import sys
ROOT = sys.argv[1].rstrip("/") + "/" if len(sys.argv) > 1 else sys.exit("usage: release_chat2_hunks.py <dir>")
P = ROOT + "b0_agent_app.js"
s = open(P, encoding="utf-8").read()
errors = []
def rep(old, new, label):
    global s
    if new in s: return  # already applied (re-runnable)
    n = s.count(old)
    if n != 1:
        errors.append("%s: anchor found %d times" % (label, n)); return
    s = s.replace(old, new, 1)

rep("  try { await agLibrarySeed(env); } catch (e) { /* same for the OIH library link */ }\n  agTablesReady = true;",
    "  try { await agLibrarySeed(env); } catch (e) { /* same for the OIH library link */ }\n  await agTeamEnsureColumns(env); /* hand-over, CRM write-back and mail archive columns (b0_team.js, 2026-11-24) */\n  agTablesReady = true;", "ensure")

# FUB import: tenant-wide matching
rep("async function agFubUpsert(env, userId, c) {",
    "async function agFubUpsert(env, userId, c, tenantId) { /* matches across the tenant (2026-11-24): a client handed to a teammate is updated in place, never re-created on the owner */", "fub sig")
rep("\"SELECT * FROM ag_clients WHERE user_id = ? AND fub_id = ?\").bind(userId, c.fub_id)",
    "\"SELECT * FROM ag_clients WHERE \" + agTeamScope() + \" AND fub_id = ?\").bind(userId, tenantId || 0, c.fub_id)", "fub id")
rep("\"SELECT * FROM ag_clients WHERE user_id = ? AND lower(email) = ? AND fub_id IS NULL\").bind(userId, c.email)",
    "\"SELECT * FROM ag_clients WHERE \" + agTeamScope() + \" AND lower(email) = ? AND fub_id IS NULL\").bind(userId, tenantId || 0, c.email)", "fub email")
rep("\"SELECT * FROM ag_clients WHERE user_id = ? AND fub_id IS NULL AND phone IS NOT NULL AND substr(",
    "\"SELECT * FROM ag_clients WHERE \" + agTeamScope() + \" AND fub_id IS NULL AND phone IS NOT NULL AND substr(", "fub phone sql")
rep(".bind(userId, agDigits(c.phone)).first();", ".bind(userId, tenantId || 0, agDigits(c.phone)).first();", "fub phone bind")
rep("\"SELECT * FROM ag_clients WHERE user_id = ? AND lower(name) = lower(?) AND fub_id IS NULL\").bind(userId, c.name).first();",
    "\"SELECT * FROM ag_clients WHERE user_id = ? AND lower(name) = lower(?) AND fub_id IS NULL\").bind(userId, c.name).first(); /* a name alone never links a teammate's client */", "fub name owner-only")
rep("agFubUpsert(env, ownerId, agFubShape(p, feedPreset || preset));", "agFubUpsert(env, ownerId, agFubShape(p, feedPreset || preset), tenant.id);", "fub caller")
rep("\"SELECT COUNT(*) AS c FROM ag_clients WHERE user_id = ? AND source = 'fub'\").bind(ownerId).first();",
    "\"SELECT COUNT(*) AS c FROM ag_clients WHERE \" + agTeamScope() + \" AND source = 'fub'\").bind(ownerId, tenant.id).first();", "fub count")

# Mailchimp sync: tenant-wide
rep("const row = await env.DB.prepare(\"SELECT id, consent_type, tags FROM ag_clients WHERE user_id = ? AND lower(email) = ?\").bind(ownerId, email).first();",
    "const row = await env.DB.prepare(\"SELECT id, consent_type, tags FROM ag_clients WHERE \" + agTeamScope() + \" AND lower(email) = ?\").bind(ownerId, tenant.id, email).first(); /* tenant-wide (2026-11-24) */", "mc match")

# Leads: tenant-wide; a lead for a handed-over client goes to its holder
i = s.find("async function agLeadProcess(env, tenant, user, lead, contact) {\n  const ownerId = user.id;\n")
if i < 0 and "agTeamMatchClient(env, tenant.id, ownerId" in s: pass  # already applied
elif i < 0: errors.append("lead head")
else:
    s = s.replace("async function agLeadProcess(env, tenant, user, lead, contact) {\n  const ownerId = user.id;\n", "async function agLeadProcess(env, tenant, user, lead, contact) {\n  let ownerId = user.id;\n", 1)
    a = s.find("  let client = email ? await env.DB.prepare(\"SELECT * FROM ag_clients WHERE user_id = ? AND lower(email) = ?\").bind(ownerId, email).first() : null;\n", i)
    b = s.find(".bind(ownerId, agDigits(phone)).first();\n", a)
    if a < 0 or b < 0 or b - a > 1200: errors.append("lead match block")
    else:
        b += len(".bind(ownerId, agDigits(phone)).first();\n")
        s = s[:a] + ("  /* matched across the tenant (2026-11-24): a lead from a client handed to a teammate lands with that teammate */\n"
                     "  let client = await agTeamMatchClient(env, tenant.id, ownerId, email, phone);\n"
                     "  if (client && client.user_id !== ownerId) { const holder = await env.DB.prepare(\"SELECT * FROM ag_users WHERE id = ?\").bind(client.user_id).first(); if (holder) { user = holder; ownerId = holder.id; } }\n") + s[b:]

# cron: CRM write-back after the imports
rep("    } catch (e) { out.errors.push(\"fub u\" + u.id + \": \" + String(e && e.message || e)); }\n",
    "    } catch (e) { out.errors.push(\"fub u\" + u.id + \": \" + String(e && e.message || e)); }\n"
    "    try { /* CRM write-back (b0_team.js): queued new clients to FUB, express-consent ones to Mailchimp */\n"
    "      const tn = await agTenantFor(env, u);\n"
    "      if (tn.owner_user_id === u.id) { const p = await agFubPushPending(env, tn, {}); if (p.pushed || p.matched) out.fub_pushed = (out.fub_pushed || 0) + p.pushed + p.matched; const m = await agMcPushPending(env, tn); if (m.added || m.existing) out.mc_pushed = (out.mc_pushed || 0) + m.added + m.existing; }\n"
    "    } catch (e) { out.errors.push(\"crm push u\" + u.id + \": \" + String(e && e.message || e)); }\n", "cron")

# save_client: queue new clients; express consent recorded later queues Mailchimp
rep("      id = r.meta.last_row_id;\n    }\n    const c = await env.DB.prepare(\"SELECT * FROM ag_clients WHERE id = ?\").bind(id).first();\n",
    "      id = r.meta.last_row_id;\n    }\n    try { if (!existing) await agCrmQueue(env, id); else if (f.consent_type === \"express\") await agMcQueue(env, id); } catch (e) { /* CRM write-back never blocks a save */ }\n    const c = await env.DB.prepare(\"SELECT * FROM ag_clients WHERE id = ?\").bind(id).first();\n", "save_client")

# find_clients: owner also sees teammates' clients, read-only
rep("{ name: \"find_clients\", description: \"Search the agent's clients by name, area, kind or stage. Empty query lists the most recent.\"",
    "{ name: \"find_clients\", description: \"Search the agent's clients by name, area, kind or stage. Empty query lists the most recent. For the account owner, team_clients lists teammates' matching clients (read-only, with the holder's name).\"", "find desc")
a = s.find("  if (name === \"find_clients\") {")
r0 = "    return { count: rows.length, clients: rows.map(function(c) { let f = null;"
b = s.find(r0, a)
e = s.find("}) };\n", b)
if "return await agTeamFindExtra(env, user, q," in s: pass
elif a < 0 or b < 0 or e < 0 or e - b > 1500: errors.append("find_clients return")
else:
    s = s[:b] + "    return await agTeamFindExtra(env, user, q, { count: rows.length, clients: rows.map(function(c) { let f = null;" + s[b + len(r0):e] + "}) });\n" + s[e + len("}) };\n"):]

# Today: clients handed to this member
rep("  if (approvals.length) parts.push(", "  let assigned = []; try { assigned = await agTodayAssigned(env, user); } catch (e) { assigned = []; } /* hand-over (b0_team.js) */\n  if (assigned.length) parts.unshift(assigned.length + \" client\" + (assigned.length === 1 ? \"\" : \"s\") + \" handed to you\");\n  if (approvals.length) parts.push(", "today parts")
rep("  return { ok: true, date: local.date, weekday: local.weekday, greeting: greet,", "  return { ok: true, assigned: assigned, date: local.date, weekday: local.weekday, greeting: greet,", "today return")

# Clients list + detail
a = s.find("async function agClients(env, user, url) {\n")
b = s.find("async function agClientDetail(env, user, id) {\n", a)
if "return agClientsScoped(env, user, url); }" in s: pass
elif a < 0 or b < 0 or b - a > 900: errors.append("agClients body")
else:
    s = s[:a] + "async function agClients(env, user, url) { return agClientsScoped(env, user, url); } /* ?scope=mine|team (b0_team.js, 2026-11-24) */\n" + s[b:]
rep("async function agClientDetail(env, user, id) {\n  const c = await env.DB.prepare(\"SELECT * FROM ag_clients WHERE id = ? AND user_id = ?\").bind(id, user.id).first();\n  if (!c) return agJson({ ok: false, error: \"Not found.\" }, 404);\n",
    "async function agClientDetail(env, user, id) {\n  let c = await env.DB.prepare(\"SELECT * FROM ag_clients WHERE id = ? AND user_id = ?\").bind(id, user.id).first(), holder = user;\n  if (!c) { const t = await agTeamClientFor(env, user, id); if (t) { c = t.client; holder = t.holder; } } /* the owner reading a teammate's client (2026-11-24) */\n  if (!c) return agJson({ ok: false, error: \"Not found.\" }, 404);\n", "detail head")
rep("\"SELECT text, created_at FROM ag_notes WHERE user_id = ? AND client_id = ? ORDER BY id DESC LIMIT 50\").bind(user.id, id)",
    "\"SELECT text, created_at FROM ag_notes WHERE user_id = ? AND client_id = ? ORDER BY id DESC LIMIT 50\").bind(holder.id, id)", "detail notes")
rep("\"SELECT * FROM ag_tasks WHERE user_id = ? AND client_id = ? ORDER BY status, due_date LIMIT 50\").bind(user.id, id)",
    "\"SELECT * FROM ag_tasks WHERE user_id = ? AND client_id = ? ORDER BY status, due_date LIMIT 50\").bind(holder.id, id)", "detail tasks")
rep("  return agJson({ ok: true, client: c, notes: notes,", "  const team = await agClientTeamInfo(env, user, holder, c);\n  return agJson({ ok: true, team: team, client: c, notes: notes,", "detail return")

# routes
rep("  if (path === \"/api/clients\") return agClients(env, user, url);\n",
    "  if (path === \"/api/clients\") return agClients(env, user, url);\n"
    "  if (path === \"/api/clients/new\" && request.method === \"POST\") return agClientCreate(request, env, user); /* Clients → New (b0_team.js) */\n"
    "  const asg = path.match(/^\\/api\\/clients\\/(\\d+)\\/assign$/);\n"
    "  if (asg && request.method === \"POST\") { let ab = {}; try { ab = await request.json(); } catch (e) { ab = {}; } const ar = await agClientAssign(env, user, parseInt(asg[1], 10), ab.user_id); return agJson(ar.body, ar.status); }\n", "routes")

# mail: archive routes, status whitelist, reply + sync with the moved id
rep("  if (request.method !== \"POST\") return agJson({ ok: false, error: \"Not found.\" }, 404);\n  if (path === \"/api/mail/sync\") {",
    "  if (request.method !== \"POST\") return agJson({ ok: false, error: \"Not found.\" }, 404);\n  const arch = await agMailArchiveApi(request, env, user, path); if (arch) return arch; /* B10 archive (b0_team.js) */\n  if (path === \"/api/mail/sync\") {", "mail hook")
rep("const status = [\"new\", \"done\", \"ignored\"].indexOf(b.status) >= 0 ? b.status : \"done\";", "const status = [\"new\", \"done\", \"ignored\", \"archived\"].indexOf(b.status) >= 0 ? b.status : \"done\";", "mail status")
rep("\"/me/messages/\" + encodeURIComponent(replyTo) + \"/reply\"", "\"/me/messages/\" + encodeURIComponent(m.outlook_id || replyTo) + \"/reply\"", "mail reply id")
rep("    const st = env.DB.prepare(\"SELECT id FROM ag_mail WHERE user_id = ? AND id IN (\" + msgs.map(function() { return \"?\"; }).join(\",\") + \")\");\n    (((await st.bind.apply(st, [user.id].concat(msgs.map(function(m) { return m.id; }))).all()).results) || []).forEach(function(r) { known[r.id] = true; });\n",
    "    const ph = msgs.map(function() { return \"?\"; }).join(\",\"), mids = msgs.map(function(m) { return m.id; }); /* outlook_id: the id after an archive + undo moved it (2026-11-24) */\n    const st = env.DB.prepare(\"SELECT id, outlook_id FROM ag_mail WHERE user_id = ? AND (id IN (\" + ph + \") OR outlook_id IN (\" + ph + \"))\");\n    (((await st.bind.apply(st, [user.id].concat(mids, mids)).all()).results) || []).forEach(function(r) { known[r.id] = true; if (r.outlook_id) known[r.outlook_id] = true; });\n", "mail sync known")

# team setup: rename, remove hands clients back, re-invite of a member never counts a seat, journey invitees get no email
rep("  if (path === \"/api/setup/team/remove\") {",
    "  if (path === \"/api/setup/team/rename\") { const rn = await agTeamRename(env, tenant, user, b); return agJson(rn.body, rn.status); }\n  if (path === \"/api/setup/team/remove\") {", "rename route")
rep("    await env.DB.prepare(\"UPDATE ag_users SET tenant_id = NULL, role = NULL, access_json = NULL WHERE id = ?\").bind(id).run();\n    await agLog(env, user.id, \"team_removed\", row.email);\n    return agJson({ ok: true, text: row.email + \" removed. Their records stay with your account.\" });",
    "    const back = await agTeamReturnClients(env, tenant, id, user.id); /* their clients come back to the owner (2026-11-24) */\n    await env.DB.prepare(\"UPDATE ag_users SET tenant_id = NULL, role = NULL, access_json = NULL WHERE id = ?\").bind(id).run();\n    await agLog(env, user.id, \"team_removed\", row.email + \" · \" + back + \" clients returned\");\n    return agJson({ ok: true, returned: back, text: row.email + \" removed. \" + (back ? back + \" client\" + (back === 1 ? \"\" : \"s\") + \" came back to you.\" : \"They had no clients.\") });", "remove")
rep("    if (count.c >= seg.maxAgents) return agJson(",
    "    const again = await env.DB.prepare(\"SELECT id FROM ag_users WHERE email = ? AND tenant_id = ?\").bind(email, tenant.id).first(); /* re-sending an invite never needs a free seat */\n    if (again && again.id === tenant.owner_user_id) return agJson({ ok: false, text: \"That's the account owner's address.\" }, 400);\n    if (count.c >= seg.maxAgents && !again) return agJson(", "reinvite")
rep('''    if (count.c >= seg.maxAgents && !again) return agJson({ ok: false, text: "This plan holds up to " + seg.maxAgents + " agents. Email info@nrgtech.ca for more." }, 400);''',
    '''    if (count.c >= seg.seatsIncluded && !again) return agJson({ ok: false, text: "All " + seg.seatsIncluded + " seats are in use." }, 400); /* Rome 2026-11-24: extra seats are not billed yet, so invites stop at the included seats */''', "seat cap")
rep("const sent = email === \"journey-test@nrgtech.ca\" ? true :", "const sent = /^journey-[a-z0-9-]+@nrgtech\\.ca$/.test(email) ? true :", "invite email skip")

# Set up: FUB write state
rep("\" (first import running)\" : \"\") : null;", "\" (first import running)\" : \"\") + (meta.fub_write === \"forbidden\" ? \" · import only: this key can't add contacts\" : meta.fub_write === \"ok\" ? \" · new contacts sync back\" : \"\") : null;", "fub text")

# service worker + build stamp on /app.js
rep("var SHELL = \"nrg-agent-shell-v2\";", "var SHELL = \"nrg-agent-shell-v3\";", "sw shell")
rep("    e.waitUntil(self.registration.showNotification(d.title || \"NRG Agent\", { body: d.body || \"\", icon: d.icon || \"/icon-192.png\", badge: \"/icon-192.png\", data: { url: d.url || \"/\" } }));",
    "    /* B9: show the notification (iOS requires it), then tell any open app window to refresh quietly */\n    e.waitUntil(self.registration.showNotification(d.title || \"NRG Agent\", { body: d.body || \"\", icon: d.icon || \"/icon-192.png\", badge: \"/icon-192.png\", data: { url: d.url || \"/\" } })\n      .then(function() { return self.clients.matchAll({ type: \"window\", includeUncontrolled: true }); })\n      .then(function(list) { list.forEach(function(c) { c.postMessage({ type: \"nrg:push\", url: d.url || \"/\", tag: d.tag || null }); }); }));", "sw push")
rep("  self.addEventListener(\"notificationclick\", function(e) { e.notification.close(); e.waitUntil(self.clients.openWindow((e.notification.data && e.notification.data.url) || \"/\")); });",
    "  self.addEventListener(\"notificationclick\", function(e) {\n    e.notification.close();\n    var url = (e.notification.data && e.notification.data.url) || \"/\";\n    /* B9: an open app window is focused and told where to go; a second window opens only when none exists */\n    e.waitUntil(self.clients.matchAll({ type: \"window\", includeUncontrolled: true }).then(function(list) {\n      var w = list.filter(function(c) { return new URL(c.url).origin === self.location.origin; })[0];\n      if (w) return w.focus().then(function(f) { (f || w).postMessage({ type: \"nrg:open\", url: url }); });\n      return self.clients.openWindow(url);\n    }));\n  });", "sw click")
rep("if (path === \"/app.js\") return new Response(\"(\" + agentAppClient.toString() + \")();\",",
    "if (path === \"/app.js\") return new Response(\"var AG_APP_BUILD = \" + JSON.stringify(AG_BUILD) + \";\\n(\" + agentAppClient.toString() + \")();\",", "app.js build")

# Admin → Customers: segment select on each tenant row
if r'"/segment\"' not in s:
    rep("\" · \" + t.users + \" user\" + (t.users === 1 ? \"\" : \"s\") + \"</div></td><td>\" + esc(t.owner_email || \"—\") + \"</td>\"",
    "\" · \" + t.users + \" user\" + (t.users === 1 ? \"\" : \"s\") + \"</div>\" +\n      \"<form method=\\\"POST\\\" action=\\\"/api/admin/agent/tenants/\" + t.id + \"/segment\\\" style=\\\"display:flex;gap:6px;margin-top:6px;\\\"><select name=\\\"segment\\\" class=\\\"admin-input\\\" aria-label=\\\"Plan size\\\">\" + [\"solo\", \"team\", \"brokerage\"].map(function(k) { return \"<option value=\\\"\" + k + \"\\\"\" + (t.segment === k ? \" selected\" : \"\") + \">\" + k + \"</option>\"; }).join(\"\") + \"</select><button class=\\\"admin-btn\\\" type=\\\"submit\\\">Set</button></form>\" +\n      \"</td><td>\" + esc(t.owner_email || \"—\") + \"</td>\"", "admin segment form")

rep('    e.respondWith(fetch(e.request).then(', '    /* B9: /app.js is fetched past the HTTP cache so an open window never keeps an old build; the cached copy is the offline fallback only */\n    e.respondWith((url.pathname === "/app.js" ? fetch(url.href, { cache: "no-store", credentials: "same-origin" }) : fetch(e.request)).then(', "sw app.js no-store")

# CRM write-back switch on the tenant row (tenant_writeback_row)
rep("    return { id: t.id, name: t.name, segment: t.segment, owner_email: t.owner_email, users: t.users, feed_request:", "    return { id: t.id, name: t.name, segment: t.segment, owner_email: t.owner_email, users: t.users, crm_writeback: tset.crm_writeback === true, feed_request:", "tenant row writeback flag")
WB_OLD = r'''<button class=\"admin-btn\" type=\"submit\">Set</button></form>" +''' + "\n"
WB_NEW = WB_OLD + r'''      "<form method=\"POST\" action=\"/api/admin/agent/tenants/" + t.id + "/writeback\" style=\"display:flex;gap:6px;align-items:center;margin-top:6px;font-size:12px;color:#a1a1a6;\"><input type=\"hidden\" name=\"on\" value=\"" + (t.crm_writeback ? "0" : "1") + "\">CRM write-back " + (t.crm_writeback ? "ON" : "off") + " <button class=\"admin-btn\" type=\"submit\">" + (t.crm_writeback ? "Turn off" : "Turn on") + "</button></form>" +''' + "\n"
rep(WB_OLD, WB_NEW, "tenant row writeback form")

if errors:
    print("NOT WRITTEN:\n  " + "\n  ".join(errors)); sys.exit(1)
open(P, "w", encoding="utf-8").write(s)
print("b0_agent_app.js hooks applied")

A = ROOT + "a5_admin.js"
t = open(A, encoding="utf-8").read()
SEG = "  const sg = path.match(/^\\/api\\/admin\\/agent\\/tenants\\/(\\d+)\\/segment$/); /* plan size, staff only (2026-11-24) */\n  if (sg && request.method === \"POST\") return agAdminSetSegment(request, env, parseInt(sg[1], 10), session);\n"
WBK = "  const wbk = path.match(/^\\/api\\/admin\\/agent\\/tenants\\/(\\d+)\\/writeback$/); /* CRM write-back switch, staff only (2026-11-24) */\n  if (wbk && request.method === \"POST\") return agAdminSetWriteback(request, env, parseInt(wbk[1], 10), session);\n"
FUB = "  const fb = path.match(/^\\/api\\/admin\\/agent\\/tenants\\/(\\d+)\\/fub$/);\n"
added = []
if SEG not in t:
    if t.count(FUB) != 1: print("NOT WRITTEN:\n  a5 anchor (fub route) found %d times" % t.count(FUB)); sys.exit(1)
    t = t.replace(FUB, SEG + FUB, 1); added.append("segment")
if WBK not in t:
    if t.count(SEG) != 1: print("NOT WRITTEN:\n  a5 anchor (segment route) found %d times" % t.count(SEG)); sys.exit(1)
    t = t.replace(SEG, SEG + WBK, 1); added.append("writeback")
open(A, "w", encoding="utf-8").write(t)
print("a5_admin.js routes: " + (", ".join(added) + " added" if added else "already there"))
