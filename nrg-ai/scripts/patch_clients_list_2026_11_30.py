#!/usr/bin/env python3
"""Part 8 of the 2026-11-30 bundle: Clients list vs newsletter subscribers + duplicates (spec _team/reports/2026-11-29-nrg-agent-clients-subscribers-spec.md,
Parts A and B approved by Roozbeh 2026-11-30; Agent-tagged subscribers keep importing). The new functions live in src/b0_team.js
(agSubOnlySql, agClientsScoped view/paging/search, agPhoneUnique, agAliasClient, agClientsMoreApi: kind / duplicates / merge).
This script applies the small hooks in src/b0_agent_app.js and src/b0_agent_client.js. Re-runnable: a hook is skipped when its marker
is present; a missing or repeated anchor stops the script before anything is written. Run patch_b0_agent.py afterwards."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP, CLI = os.path.join(ROOT, "src", "b0_agent_app.js"), os.path.join(ROOT, "src", "b0_agent_client.js")
files = {APP: open(APP, encoding="utf-8").read(), CLI: open(CLI, encoding="utf-8").read()}
done = []
def hook(path, label, marker, old, new):
    s = files[path]
    if marker in s: return
    if marker not in new: sys.exit("%s: marker not in its new text" % label)
    n = s.count(old)
    if n != 1: sys.exit("anchor for %s found %d times; nothing written" % (label, n))
    files[path] = s.replace(old, new, 1); done.append(label)

# ---------- b0_agent_app.js ----------
hook(APP, "P1 Mailchimp: alias + no needless updated_at", "agAliasClient(env, tenant.id, ownerId, \"email\", email)",
  '''      const row = await env.DB.prepare("SELECT id, consent_type, tags FROM ag_clients WHERE " + agTeamScope() + " AND lower(email) = ?").bind(ownerId, tenant.id, email).first(); /* tenant-wide (2026-11-24) */''',
  '''      let row = await env.DB.prepare("SELECT id, consent_type, tags FROM ag_clients WHERE " + agTeamScope() + " AND lower(email) = ?").bind(ownerId, tenant.id, email).first(); /* tenant-wide (2026-11-24) */
      if (!row && typeof agAliasClient === "function") row = await agAliasClient(env, tenant.id, ownerId, "email", email); /* part 8 B: a merged-away address belongs to the survivor; never re-created */''')
hook(APP, "P1b Mailchimp: only write when something changed", "else if (mergedTags !== (row.tags || null))",
  '''        else await env.DB.prepare("UPDATE ag_clients SET tags = ?, updated_at = ? WHERE id = ?").bind(mergedTags, now, row.id).run();''',
  '''        else if (mergedTags !== (row.tags || null)) await env.DB.prepare("UPDATE ag_clients SET tags = ?, updated_at = ? WHERE id = ?").bind(mergedTags, now, row.id).run(); /* part 8 A: an unchanged member no longer reshuffles the list */''')
hook(APP, "P2 lead promotes a subscriber", "kind = CASE WHEN kind = 'subscriber' THEN 'lead' ELSE kind END",
  '''    await env.DB.prepare("UPDATE ag_clients SET email = COALESCE(email, ?), phone = COALESCE(phone, ?), details = ?,''',
  '''    await env.DB.prepare("UPDATE ag_clients SET kind = CASE WHEN kind = 'subscriber' THEN 'lead' ELSE kind END, stage = CASE WHEN kind = 'subscriber' THEN 'new' ELSE stage END, email = COALESCE(email, ?), phone = COALESCE(phone, ?), details = ?,''')
hook(APP, "P3 find_clients", "AS subscriber FROM ag_clients c WHERE c.user_id = ?\" + arch",
  '''    const rows = q
      ? ((await env.DB.prepare("SELECT * FROM ag_clients WHERE user_id = ?" + arch + " AND (name LIKE ? OR areas LIKE ? OR kind LIKE ? OR stage LIKE ? OR details LIKE ?) ORDER BY updated_at DESC LIMIT 20").bind(uid, "%" + q + "%", "%" + q + "%", "%" + q + "%", "%" + q + "%", "%" + q + "%").all()).results) || []
      : ((await env.DB.prepare("SELECT * FROM ag_clients WHERE user_id = ?" + arch + " ORDER BY updated_at DESC LIMIT 20").bind(uid).all()).results) || [];''',
  '''    const SUB = typeof agSubOnlySql === "function" ? agSubOnlySql("c") : "0"; if (typeof agSubEnsure === "function") await agSubEnsure(env); /* part 8 A: no query = clients only; a query finds subscribers after clients */
    const rows = q
      ? ((await env.DB.prepare("SELECT c.*, " + SUB + " AS subscriber FROM ag_clients c WHERE c.user_id = ?" + arch + " AND (name LIKE ? OR email LIKE ? OR tags LIKE ? OR areas LIKE ? OR kind LIKE ? OR stage LIKE ? OR details LIKE ?) ORDER BY subscriber ASC, updated_at DESC LIMIT 20").bind(uid, "%" + q + "%", "%" + q + "%", "%" + q + "%", "%" + q + "%", "%" + q + "%", "%" + q + "%", "%" + q + "%").all()).results) || []
      : ((await env.DB.prepare("SELECT c.*, 0 AS subscriber FROM ag_clients c WHERE c.user_id = ?" + arch + " AND NOT " + SUB + " ORDER BY updated_at DESC LIMIT 20").bind(uid).all()).results) || [];''')
hook(APP, "P3b find_clients marks subscribers", "subscriber: c.subscriber ? true : undefined, id: c.id",
  '''return { id: c.id, name: c.name, email: c.email, phone: c.phone, kind: c.kind, stage: c.stage, areas: c.areas, budget: c.budget, details: c.details, consent: c.consent_type, last_contact: c.last_contact_at, source: c.source || "nrg agent",''',
  '''return { subscriber: c.subscriber ? true : undefined, id: c.id, name: c.name, email: c.email, phone: c.phone, kind: c.kind, stage: c.stage, areas: c.areas, budget: c.budget, details: c.details, consent: c.consent_type, last_contact: c.last_contact_at, source: c.source || "nrg agent",''')
hook(APP, "P3c find_clients description", "subscriber: true = newsletter-only",
  '''Search the agent's clients by name, area, kind or stage. Empty query lists the most recent. Archived clients''',
  '''Search the agent's clients by name, email, tag, area, kind or stage. Empty query lists the most recent clients (newsletter subscribers left out). With a query, newsletter subscribers that match come after the clients, marked subscriber: true = newsletter-only, not a client yet; say so if you name them. Archived clients''')
hook(APP, "P4 agFindClient: clients before subscribers", "ORDER BY (archived_at IS NOT NULL), (kind = 'subscriber' AND fub_id IS NULL AND last_contact_at IS NULL), updated_at DESC LIMIT 1\").bind(userId, n, n)",
  '''  return await env.DB.prepare("SELECT * FROM ag_clients WHERE user_id = ? AND (lower(name) = lower(?) OR lower(email) = lower(?)) ORDER BY (archived_at IS NOT NULL), updated_at DESC LIMIT 1").bind(userId, n, n).first()
    || await env.DB.prepare("SELECT * FROM ag_clients WHERE user_id = ? AND lower(name) LIKE lower(?) ORDER BY (archived_at IS NOT NULL), updated_at DESC LIMIT 1").bind(userId, "%" + n + "%").first();''',
  '''  return await env.DB.prepare("SELECT * FROM ag_clients WHERE user_id = ? AND (lower(name) = lower(?) OR lower(email) = lower(?)) ORDER BY (archived_at IS NOT NULL), (kind = 'subscriber' AND fub_id IS NULL AND last_contact_at IS NULL), updated_at DESC LIMIT 1").bind(userId, n, n).first()
    || await env.DB.prepare("SELECT * FROM ag_clients WHERE user_id = ? AND lower(name) LIKE lower(?) ORDER BY (archived_at IS NOT NULL), (kind = 'subscriber' AND fub_id IS NULL AND last_contact_at IS NULL), updated_at DESC LIMIT 1").bind(userId, "%" + n + "%").first(); /* part 8 A: a real client before a subscriber */''')
hook(APP, "P5 mail window: clients only + aliases", "part 8: the triage and mail-link window holds clients",
  '''  const clients = ((await env.DB.prepare("SELECT id, name, email, kind, stage FROM ag_clients WHERE user_id = ? AND archived_at IS NULL ORDER BY updated_at DESC LIMIT 200").bind(user.id).all()).results) || [];''',
  '''  if (typeof agSubEnsure === "function") await agSubEnsure(env);
  const clients = ((await env.DB.prepare("SELECT c.id, c.name, c.email, c.kind, c.stage FROM ag_clients c WHERE c.user_id = ? AND c.archived_at IS NULL" + (typeof agSubOnlySql === "function" ? " AND NOT " + agSubOnlySql("c") : "") + " ORDER BY c.updated_at DESC LIMIT 200").bind(user.id).all()).results) || []; /* part 8: the triage and mail-link window holds clients, not newsletter subscribers */
  try { (((await env.DB.prepare("SELECT a.value AS email, c.id, c.name, c.kind, c.stage FROM ag_client_aliases a JOIN ag_clients c ON c.id = a.client_id WHERE c.user_id = ? AND a.kind = 'email' AND c.archived_at IS NULL LIMIT 200").bind(user.id).all()).results) || []).forEach(function(r) { clients.push({ id: r.id, name: r.name, email: r.email, kind: r.kind, stage: r.stage, alias: true }); }); } catch (e) { /* no aliases yet */ }''')
hook(APP, "P6 Today stale + count: clients only", "FROM ag_clients c WHERE c.user_id = ? AND c.archived_at IS NULL AND NOT \" + SUBT",
  '''  const stale = await q("SELECT id, name, kind, stage, last_contact_at, created_at FROM ag_clients WHERE user_id = ? AND archived_at IS NULL AND (stage IS NULL OR stage NOT IN ('closed')) AND kind != 'past client' AND COALESCE(last_contact_at, created_at) < ? ORDER BY COALESCE(last_contact_at, created_at) LIMIT 8", [user.id, new Date(Date.now() - 10 * 86400 * 1000).toISOString()]);
  const counts = (await q("SELECT COUNT(*) AS c FROM ag_clients WHERE user_id = ? AND archived_at IS NULL", [user.id]))[0] || { c: 0 };''',
  '''  if (typeof agSubEnsure === "function") await agSubEnsure(env);
  const SUBT = typeof agSubOnlySql === "function" ? agSubOnlySql("c") : "0"; /* part 8 A: newsletter subscribers are never "waiting on a follow-up" and aren't counted as clients */
  const stale = await q("SELECT c.id, c.name, c.kind, c.stage, c.last_contact_at, c.created_at FROM ag_clients c WHERE c.user_id = ? AND c.archived_at IS NULL AND NOT " + SUBT + " AND (c.stage IS NULL OR c.stage NOT IN ('closed')) AND c.kind != 'past client' AND COALESCE(c.last_contact_at, c.created_at) < ? ORDER BY COALESCE(c.last_contact_at, c.created_at) LIMIT 8", [user.id, new Date(Date.now() - 10 * 86400 * 1000).toISOString()]);
  const counts = (await q("SELECT COUNT(*) AS c FROM ag_clients c WHERE c.user_id = ? AND c.archived_at IS NULL AND NOT " + SUBT, [user.id]))[0] || { c: 0 };''')
hook(APP, "P7 FUB upsert: aliases + unique phone", "agAliasClient(env, tenantId || 0, userId, \"fub_id\", c.fub_id)",
  '''  if (!row && c.email) row = await env.DB.prepare("SELECT * FROM ag_clients WHERE " + agTeamScope() + " AND lower(email) = ? AND fub_id IS NULL").bind(userId, tenantId || 0, c.email).first();
  if (!row && c.phone && agDigits(c.phone).length === 10) row''',
  '''  if (!row && typeof agAliasClient === "function") row = await agAliasClient(env, tenantId || 0, userId, "fub_id", c.fub_id); /* part 8 B: a merged-away FUB id finds the survivor */
  if (!row && c.email) row = await env.DB.prepare("SELECT * FROM ag_clients WHERE " + agTeamScope() + " AND lower(email) = ? AND fub_id IS NULL").bind(userId, tenantId || 0, c.email).first();
  if (!row && c.email && typeof agAliasClient === "function") { const al = await agAliasClient(env, tenantId || 0, userId, "email", c.email); if (al && (!al.fub_id || String(al.fub_id) === String(c.fub_id))) row = al; }
  if (!row && c.phone && agDigits(c.phone).length === 10 && (typeof agPhoneUnique !== "function" || await agPhoneUnique(env, tenantId || 0, userId, agDigits(c.phone)))) row''')
hook(APP, "P8 client kind / duplicates / merge routes", "agClientsMoreApi(request, env, user, path)",
  '''  const carch = await agClientArchiveApi(request, env, user, path); if (carch) return carch;''',
  '''  if (typeof agClientsMoreApi === "function") { const cmore = await agClientsMoreApi(request, env, user, path); if (cmore) return cmore; } /* part 8: Make a client, duplicates, merge (b0_team.js) */
  const carch = await agClientArchiveApi(request, env, user, path); if (carch) return carch;''')

hook(APP, "P9 account delete removes aliases + merge snapshots", "DELETE FROM ag_client_aliases WHERE client_id IN (SELECT id FROM ag_clients WHERE user_id = ?)",
  '''  if (typeof agShowDeleteUserData === "function") { try { await agShowDeleteUserData(env, userId); } catch (e) { /* tables may not exist */ } }''',
  '''  try { await env.DB.prepare("DELETE FROM ag_client_aliases WHERE client_id IN (SELECT id FROM ag_clients WHERE user_id = ?)").bind(userId).run(); await env.DB.prepare("DELETE FROM ag_events WHERE user_id = ? AND type = 'client_merged'").bind(userId).run(); } catch (e) { /* aliases table may not exist */ } /* QA part 8 #2 */
  if (typeof agShowDeleteUserData === "function") { try { await agShowDeleteUserData(env, userId); } catch (e) { /* tables may not exist */ } }''')
# ---------- b0_agent_client.js ----------
hook(CLI, "K1 view in the cache key", "cached.view || \"clients\") === (state.clientArch ? \"clients\" : state.clientView || \"clients\")",
  """    if (state.seg !== "deals" && cached && cached.scope === clientScope() && !!cached.archived === !!state.clientArch) {""",
  """    if (state.seg !== "deals" && cached && cached.scope === clientScope() && !!cached.archived === !!state.clientArch && (cached.view || "clients") === (state.clientArch ? "clients" : state.clientView || "clients")) {""")
hook(CLI, "K2 view in the URL", "&view=subscribers",
  """  function clientsUrl() { return "/api/clients?scope=" + clientScope() + (state.clientArch ? "&archived=1" : "") + (state.clientQ ? "&q=" + encodeURIComponent(state.clientQ) : ""); }""",
  """  function clientsUrl(offset) { return "/api/clients?scope=" + clientScope() + (state.clientArch ? "&archived=1" : state.clientView === "subscribers" ? "&view=subscribers" : "") + (state.clientQ ? "&q=" + encodeURIComponent(state.clientQ) : "") + (offset ? "&offset=" + offset : ""); } /* part 8: subscribers view + paging */""")
hook(CLI, "K3 search placeholder", "Search clients and subscribers",
  """    var q = h("input", { class: "search", type: "search", placeholder: "Search clients", "aria-label": "Search clients", style: "margin-top:10px", value: state.clientQ || "" });""",
  """    var subView = state.clientView === "subscribers" && !state.clientArch, ph = subView ? "Search subscribers" : state.clientArch ? "Search archived clients" : "Search clients and subscribers";
    var q = h("input", { class: "search", type: "search", placeholder: ph, "aria-label": ph, style: "margin-top:10px", value: state.clientQ || "" });""")
hook(CLI, "K4 folder row, subscribers view, pill, show more", "Newsletter subscribers, ",
  """      if (state.clientArch) list.appendChild(h("div", { class: "hintbox" }, "Archived clients. Open one to restore it."));
      if (!rows.length) { list.appendChild(h("div", { class: "empty" }, state.clientQ ? "No matches." : state.clientArch ? "Nobody is archived." : sc === "team" ? "Nobody on your team has clients yet." : "No clients yet. Tell NRG Agent about someone in Chat and they'll appear here.")); var al0 = archLink(); if (al0) list.appendChild(al0); return; }
      list.appendChild(h("div", { class: "list" }, rows.map(function(c) {
        return h("button", { class: "item", onclick: function() { state.clientId = c.id; render(); } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, c.name), h("div", { class: "sub" }, (state.clientArch && c.archived_at ? ["archived " + String(c.archived_at).slice(0, 10)] : []).concat([c.kind, c.stage, c.areas]).filter(Boolean).join(" · "))]), c.holder ? h("span", { class: "due" }, c.holder.first) : c.source === "fub" ? h("span", { class: "due" }, "FUB") : null]);
      })));
      var al = archLink(); if (al) list.appendChild(al);""",
  """      if (state.clientArch) list.appendChild(h("div", { class: "hintbox" }, "Archived clients. Open one to restore it."));
      /* part 8 (spec 2026-11-29 §3): newsletter subscribers sit in their own folder, reached from one row at the top */
      var reload = function() { api(clientsUrl()).then(function(y) { fresh.clients = { at: Date.now(), json: JSON.stringify(y) }; drawList(y); }); };
      var subs = (x.counts && x.counts.subscribers) || 0, inSubs = state.clientView === "subscribers" && !state.clientArch;
      if (inSubs) {
        var back = h("button", { class: "linkbtn", onclick: function() { state.clientView = "clients"; state.clientQ = ""; q.value = ""; q.placeholder = "Search clients and subscribers"; reload(); } }, "‹ Back to clients");
        list.appendChild(back); setTimeout(function() { try { back.focus(); } catch (e) { /* ignore */ } }, 0);
        list.appendChild(h("div", { class: "hintbox" }, "People on your Mailchimp newsletter. They become clients when they reach out or you make them one."));
      } else if (sc === "mine" && !state.clientQ && !state.clientArch && subs > 0) {
        list.appendChild(h("div", { class: "list", style: "margin-bottom:10px" }, h("button", { class: "item", style: "min-height:56px", "aria-label": "Newsletter subscribers, " + subs.toLocaleString("en-CA"), onclick: function() { state.clientView = "subscribers"; state.clientQ = ""; q.value = ""; q.placeholder = "Search subscribers"; reload(); } },
          [h("div", { class: "grow" }, [h("div", { class: "t" }, "Newsletter subscribers"), h("div", { class: "sub" }, subs.toLocaleString("en-CA") + " from Mailchimp")]), h("span", { class: "due", "aria-hidden": "true" }, "›")])));
      }
      if (!rows.length) { list.appendChild(h("div", { class: "empty" }, state.clientQ ? "No matches." : state.clientArch ? "Nobody is archived." : inSubs ? "No newsletter subscribers." : sc === "team" ? "Nobody on your team has clients yet." : "No clients yet. Tell NRG Agent about someone in Chat and they'll appear here.")); var al0 = archLink(); if (al0) list.appendChild(al0); return; }
      var rowOf = function(c) {
        var tagLine = String(c.tags || "").split(",").map(function(t) { return t.trim(); }).filter(function(t) { return t && t !== "Newsletter" && t !== "New"; }).join(", ");
        var sub = c.subscriber ? [tagLine, c.email].filter(Boolean).join(" · ") : (state.clientArch && c.archived_at ? ["archived " + String(c.archived_at).slice(0, 10)] : []).concat([c.kind, c.stage, c.areas]).filter(Boolean).join(" · ");
        var right = c.subscriber ? h("span", { class: "pill" + (c.consent_type === "none" ? " bad" : ""), style: "align-self:center;flex:none" }, c.consent_type === "none" ? "Unsubscribed" : "Subscriber") : c.holder ? h("span", { class: "due" }, c.holder.first) : c.source === "fub" ? h("span", { class: "due" }, "FUB") : null;
        return h("button", { class: "item", onclick: function() { state.clientId = c.id; state.clientFrom = inSubs ? "subscribers" : "clients"; render(); } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, c.name), h("div", { class: "sub", style: "overflow-wrap:anywhere" }, sub)]), right]);
      };
      var listEl = h("div", { class: "list" }, rows.map(rowOf));
      list.appendChild(listEl);
      if (x.more) { var shown = rows.length, moreBtn = h("button", { class: "btn block", style: "margin-top:10px", onclick: function() { moreBtn.disabled = true; api(clientsUrl(shown)).then(function(y) { if (!y.ok) { moreBtn.disabled = false; return; } (y.clients || []).forEach(function(c) { listEl.appendChild(rowOf(c)); }); shown += (y.clients || []).length; if (y.more) moreBtn.disabled = false; else moreBtn.remove(); }); } }, "Show more"); list.appendChild(moreBtn); }
      var al = archLink(); if (al) list.appendChild(al);""")
hook(CLI, "K5 detail: back to origin", "state.clientFrom === \"subscribers\" ? \"‹ Subscribers\"",
  """    view.appendChild(h("button", { class: "back", onclick: function() { state.clientId = null; render(); } }, "‹ All clients"));""",
  """    view.appendChild(h("button", { class: "back", onclick: function() { state.clientId = null; render(); } }, state.clientFrom === "subscribers" ? "‹ Subscribers" : "‹ All clients")); /* part 8: back to the view the person came from */""")
hook(CLI, "K6 detail: subscriber pill, Make a client, duplicates", "var subCard = clientSubscriberCard(c, d)",
  """      if (d.team && d.team.team_size > 1) box.appendChild(ownerRow(c, d.team, function() { fresh.clients.json = null; render(); })); /* Q2 hand-over */""",
  """      if (d.team && d.team.team_size > 1) box.appendChild(ownerRow(c, d.team, function() { fresh.clients.json = null; render(); })); /* Q2 hand-over */
      var subCard = clientSubscriberCard(c, d); if (subCard) box.appendChild(subCard); /* part 8 A */
      box.appendChild(clientDupCard(c)); /* part 8 B */""")
hook(CLI, "K7 subscriber + duplicate cards", "function clientDupCard(c)",
  """  /* item 10 (2026-11-29): Archive (default, Undo in the toast) / Restore / Delete permanently (archived only, with a confirm) */""",
  """  /* part 8 A: a newsletter-only person: what they are, and Make a client (kind picker -> POST /api/clients/<id>/kind) */
  function clientSubscriberCard(c, d) {
    if (c.kind !== "subscriber") return null;
    var since = String((/on (\\d{4}-\\d{2}-\\d{2})/.exec(c.consent_note || "") || [])[1] || c.created_at || "").slice(0, 10);
    var sel = h("select", { "aria-label": "Kind of client", style: "min-height:44px" }, ["lead", "buyer", "seller", "buyer and seller", "landlord", "tenant", "investor", "past client", "sphere"].map(function(k) { return h("option", { value: k }, k); }));
    var note = h("span", { class: "note", role: "status" });
    return h("div", { class: "card" }, [h("span", { class: "pill" + (c.consent_type === "none" ? " bad" : "") }, (c.consent_type === "none" ? "Unsubscribed newsletter subscriber" : "Newsletter subscriber") + (since ? " · since " + since : "")),
      h("div", { class: "sub" }, "On your Mailchimp newsletter, not a client yet. Make them one to see them in Clients, Today and listing alerts."),
      h("div", { class: "row-btns", style: "align-items:center" }, [sel, h("button", { class: "btn pri", onclick: function(ev) { var b = ev.currentTarget; b.disabled = true; api("/api/clients/" + c.id + "/kind", { kind: sel.value }).then(function(r) { if (!r.ok) { b.disabled = false; note.textContent = r.error || "Couldn't change it."; return; } fresh.clients.json = null; state.clientFrom = "clients"; toast(r.text || "Done."); render(); }); } }, "Make a client"), note])]);
  }
  /* part 8 B: possible duplicates (same full name, different email) and the merge sheet; nothing merges without the Merge tap */
  function clientDupCard(c) {
    var box = h("div", {});
    api("/api/clients/" + c.id + "/duplicates").then(function(r) {
      if (!r.ok) return;
      var list = (r.candidates || []).filter(function(x) { return x.suggest || c.kind === "subscriber"; });
      list.forEach(function(x) {
        var sheet = h("div", {}), note = h("div", { class: "sub", role: "status" });
        var open = function() {
          sheet.innerHTML = "";
          if (x.blocked) { sheet.appendChild(h("div", { class: "msg err" }, x.blocked)); return; }
          var row = function(label, a, b) { return h("tr", {}, [h("td", {}, label), h("td", {}, a || "–"), h("td", {}, b || "–")]); };
          sheet.appendChild(h("table", { style: "width:100%;font-size:13px" }, [h("tr", {}, [h("td", {}, ""), h("td", {}, h("b", {}, "This one")), h("td", {}, h("b", {}, "The other"))]), row("Name", c.name, x.name), row("Email", c.email, x.email), row("Phone", c.phone, x.phone), row("Kind", c.kind, x.kind), row("From", c.source, x.source)]));
          sheet.appendChild(h("div", { class: "sub" }, "A real client is kept over a subscriber, then the one linked to Follow Up Boss, then the older record. To-dos, notes, deals, documents and texts move to it; the other email and phone are kept so imports find it. Consent: if either says none, none wins. Mailchimp and Follow Up Boss are not changed."));
          sheet.appendChild(h("div", { class: "row-btns", style: "align-items:center" }, [h("button", { class: "btn pri", onclick: function(ev) { var b = ev.currentTarget; if (!window.confirm("Merge " + c.name + " and " + x.name + " into one client? This can't be undone in the app.")) return; b.disabled = true;
            api("/api/clients/" + c.id + "/merge", { other_id: x.id, confirm: true }).then(function(m) { if (!m.ok) { b.disabled = false; note.textContent = m.error || "Couldn't merge."; return; } fresh.clients.json = null; state.clientId = m.kept_id; toast(m.text || "Merged."); render(); }); } }, "Merge"), note]));
        };
        box.appendChild(h("div", { class: "card" }, [h("span", { class: "k" }, x.strength === "likely" ? "Likely the same person" : "Possible duplicate"), h("div", { class: "t" }, x.name), h("div", { class: "sub" }, [x.email, x.subscriber ? "Subscriber" : x.kind].filter(Boolean).join(" · ")),
          h("div", { class: "row-btns" }, h("button", { class: "btn", onclick: open }, "Review")), sheet]));
      });
    });
    return box;
  }
  /* item 10 (2026-11-29): Archive (default, Undo in the toast) / Restore / Delete permanently (archived only, with a confirm) */""")

for p, s in files.items(): open(p, "w", encoding="utf-8").write(s)
print("hooks applied: %d%s" % (len(done), (" (" + ", ".join(done) + ")") if done else " (all already present)"))
