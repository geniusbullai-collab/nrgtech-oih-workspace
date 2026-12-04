#!/usr/bin/env python3
"""P5 brokerage console (Today + Team program, 2026-12-03): client side in src/b0_agent_client.js.
   Today: Me / Team / Office switch (owner with teams), a team picker, a lead's own Team; the office layout (review queue, teams at a glance,
   agents active, audit tail). Team page: Teams (create, move, lead role via Manage), Audit log with filters + CSV; routing editor sends to a
   team. Server side: src/b0_today.js P5 section + hooks in b0_agent_app.js / b0_team.js. Idempotent."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = os.path.join(ROOT, "src", "b0_agent_client.js")
s = open(C, encoding="utf-8").read()
changed = []
def rep(old, new, guard, label):
    global s
    if guard in s: return
    assert s.count(old) == 1, label + ": anchor count " + str(s.count(old))
    s = s.replace(old, new, 1); changed.append(label)

# 1. CSS
rep("/* P4 goals + GCI */\n", """/* P4 goals + GCI */
/* P5 office */
.teamcard { display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; padding: 10px 13px; border-bottom: 1px solid var(--line); width: 100%; background: none; border-left: 0; border-right: 0; border-top: 0; text-align: left; }
.teamcard:last-child { border-bottom: 0; }
.teamcard .t { font-weight: 600; }
.teamcard .n { font-size: 12.5px; color: var(--muted); grid-column: 1 / -1; }
.audit .item .t { font-weight: 500; font-size: 13.5px; }
.ndot.green { background: var(--teal); opacity: 1; }
""", "/* P5 office */", "css")

# 2. scope helpers: office + group
rep('''  function todayScope() { var sc = "me"; try { sc = window.localStorage.getItem("agTodayScope") || "me"; } catch (e) { sc = "me"; } return sc === "team" ? "team" : "me"; }''',
    '''  function todayScope() { var sc = "me"; try { sc = window.localStorage.getItem("agTodayScope") || "me"; } catch (e) { sc = "me"; } return sc === "team" || sc === "office" ? sc : "me"; }
  function todayGroup() { var g = ""; try { g = window.localStorage.getItem("agTodayGroup") || ""; } catch (e) { g = ""; } return /^\\d+$/.test(g) ? g : ""; }''', "function todayGroup()", "scope-helpers")
rep('''  function todayUrl() { return todayScope() === "team" ? "/api/today?scope=team&period=" + todayPeriod() : "/api/today"; }''',
    '''  function todayUrl() { var sc = todayScope(); return sc === "office" ? "/api/today?scope=office&period=" + todayPeriod() : sc === "team" ? "/api/today?scope=team&period=" + todayPeriod() + (todayGroup() ? "&group=" + todayGroup() : "") : "/api/today"; }''', 'sc === "office" ? "/api/today?scope=office', "today-url-office")

# 3. the switch row: Me / Team / Office + team picker; also shown for a lead
rep('''    if (d.team_size > 1 && d.owner) view.appendChild(scopeRow(d)); /* P2 */''', '''    if ((d.team_size > 1 && d.owner) || d.lead_group) view.appendChild(scopeRow(d)); /* P2 + P5 */''', "/* P2 + P5 */", "switch-for-leads")
rep('''  function scopeRow(d) {
    var sc = d.team ? "team" : "me";
    var seg = h("div", { class: "seg", role: "group", "aria-label": "Me or team" }, [["me", "Me"], ["team", "Team · " + (d.team_size || 0)]].map(function(o) {
      return h("button", { class: "segb" + (sc === o[0] ? " on" : ""), "aria-pressed": sc === o[0] ? "true" : "false", onclick: function() { if (sc === o[0]) return; setTodayPref("agTodayScope", o[0]); render(); } }, o[1]);
    }));
    var row = h("div", { class: "row2" }, [seg]);
    if (d.team) row.appendChild(periodChips(d));
    return row;
  }''', '''  function scopeRow(d) {
    var sc = d.scope === "office" ? "office" : d.team ? "team" : "me", office = !!(d.office || (d.scope === "office")), groups = d.groups || d.office_groups || [];
    if (d.lead_group && !d.office) { /* a team lead: Me / Team */
      var opts = [["me", "Me"], ["team", "Team · " + (d.team_name || d.lead_group.name)]];
    } else if (office) { opts = [["me", "Me"], ["office", "Office"], ["team", d.team_name ? "Team · " + d.team_name : "Team"]]; }
    else opts = [["me", "Me"], ["team", "Team · " + (d.team_size || 0)]];
    var seg = h("div", { class: "seg", role: "group", "aria-label": "Me, team or office" }, opts.map(function(o) {
      return h("button", { class: "segb" + (sc === o[0] ? " on" : ""), "aria-pressed": sc === o[0] ? "true" : "false", onclick: function() { if (sc === o[0] && o[0] !== "team") return; if (o[0] === "team" && office && !todayGroup() && groups.length) setTodayPref("agTodayGroup", String(groups[0].id)); setTodayPref("agTodayScope", o[0]); render(); } }, o[1]);
    }));
    var row = h("div", { class: "row2" }, [seg]);
    if (d.team || d.scope === "office") row.appendChild(periodChips(d));
    if (sc === "team" && office && groups.length > 1) row.appendChild(h("div", { class: "chips", role: "group", "aria-label": "Which team", style: "padding:0;width:100%" }, groups.map(function(g) {
      return h("button", { class: "chip" + (String(g.id) === todayGroup() ? " on" : ""), onclick: function() { setTodayPref("agTodayGroup", String(g.id)); render(); } }, g.name + (g.agents != null ? " · " + g.agents : ""));
    })));
    return row;
  }''', "Me, team or office", "scope-row-office")

# 4. team tiles: office tiles when present
rep('''    return h("div", { class: "tiles" }, [tile("unassigned", "Unassigned leads", function() { try { window.localStorage.setItem("agClientScope", "team"); } catch (e) { /* ignore */ } state.seg = "clients"; go("clients"); }), tile("speed", "Speed to lead", function() { jumpTo("ag-perf"); }),''',
    '''    if (d.scope === "office") return h("div", { class: "tiles" }, [tile("review", "Review queue", function() { jumpTo("ag-needs"); }), tile("active", "Agents active today", function() { go("team"); }), tile("speed", "Office speed to lead", function() { jumpTo("ag-perf"); }), tile("unassigned", "Unassigned leads", function() { try { window.localStorage.setItem("agClientScope", "team"); } catch (e) { /* ignore */ } state.seg = "clients"; go("clients"); }), d.gci && (d.gci.goal || d.gci.gci || d.gci.pending) ? gciTile(d.gci, "Office GCI vs goal") : null]); /* P5 */
    return h("div", { class: "tiles" }, [tile("unassigned", "Unassigned leads", function() { try { window.localStorage.setItem("agClientScope", "team"); } catch (e) { /* ignore */ } state.seg = "clients"; go("clients"); }), tile("speed", "Speed to lead", function() { jumpTo("ag-perf"); }),''', 'tile("review", "Review queue"', "office-tiles")

# 5. office sections + layout
rep('''  function drawTeamToday(view, d) {
    view.appendChild(scopeRow(d));''', '''  function teamsSection(box, d) {
    if (!d.teams || !d.teams.length) return;
    secHead(box, "Teams at a glance", "Office report", function() { go("team"); });
    box.appendChild(h("div", { class: "list" }, d.teams.map(function(t) {
      return h("button", { class: "teamcard", onclick: function() { if (t.id) { setTodayPref("agTodayGroup", String(t.id)); setTodayPref("agTodayScope", "team"); render(); } } }, [h("span", { class: "t" }, t.name), h("span", { class: "sub" }, t.agents + (t.agents === 1 ? " agent" : " agents") + (t.lead ? " · lead " + t.lead.split(" ")[0] : "")),
        h("span", { class: "n" }, t.new_leads + " new leads · " + t.not_contacted + " not contacted · speed " + speedText(t.speed_min) + " · " + t.showings + " showings · " + t.under_contract + " under contract" + (t.goal || t.gci ? " · GCI " + (t.goal ? Math.round(100 * t.gci / t.goal) + "% of goal" : amt(t.gci)) : ""))]);
    })));
  }
  function auditSection(box, d) {
    if (!d.audit) return;
    secHead(box, "Audit log", "Full log", function() { go("team"); });
    if (!d.audit.length) { box.appendChild(h("div", { class: "empty" }, "No events yet.")); return; }
    box.appendChild(h("div", { class: "list audit" }, d.audit.map(function(e) { return h("div", { class: "item" }, [h("div", { class: "grow" }, [h("div", { class: "t" }, e.who + " · " + e.type.replace(/_/g, " ")), h("div", { class: "sub" }, (e.detail ? e.detail.slice(0, 80) + (e.detail.length > 80 ? "…" : "") + " · " : "") + sinceText(e.at))])]); })));
  }
  function drawTeamToday(view, d) {
    if (d.scope === "office") { drawOfficeToday(view, d); return; } /* P5 */
    view.appendChild(scopeRow(d));''', "function drawOfficeToday", "office-sections-hook")
rep('''  function syncBadge() {''', '''  function drawOfficeToday(view, d) {
    view.appendChild(scopeRow(d));
    view.appendChild(h("div", { class: "hello" }, d.greeting));
    view.appendChild(h("p", { class: "summary" }, d.summary));
    view.appendChild(updatedLine("today"));
    view.appendChild(teamTiles(d));
    var tg = todayGrid(view, true);
    var nb = tg.part("b", "ag-needs"); secHead(nb, "Needs the broker", null);
    if (!(d.needs || []).length) nb.appendChild(h("div", { class: "empty" }, "Nothing is waiting on you: the review queue is empty and every lead has a reply."));
    else { var list = h("div", { class: "list" }), more = d.needs.slice(8); d.needs.slice(0, 8).forEach(function(r) { list.appendChild(needRow(r)); }); nb.appendChild(list); if (more.length) { var mb = h("button", { class: "linkbtn", onclick: function() { more.forEach(function(r) { list.appendChild(needRow(r)); }); mb.remove(); } }, "Show " + more.length + " more"); nb.appendChild(mb); } }
    teamsSection(tg.part("a", "ag-teams"), d);
    perfSection(tg.part("a", "ag-perf"), d, { office: true });
    teamScheduleSection(tg.part("a", "ag-schedule"), d);
    routingSection(tg.part("b", "ag-routing"), d.routing);
    auditSection(tg.part("b", "ag-audit"), d);
    knowledgeSection(tg.part("b", "ag-knowledge"), d.knowledge);
    tg.grid._place();
  }
  function syncBadge() {''', "function drawOfficeToday(view, d)", "office-layout")

# 6. performance: a Team column in the office table
rep('''    var table = h("div", { class: "list perf-table" }, h("table", { class: "tbl" }, [h("thead", {}, h("tr", {}, ["Agent", "New leads", "Not contacted", "Speed to lead", "Showings", "Under contract"].concat(gciOn ? ["GCI vs goal"] : []).map(function(x) { return h("th", {}, x); }))),
      h("tbody", {}, rows.map(function(p) { return tr([{ t: (p.rank ? p.rank + ". " : "") + (p.me ? p.name + " (you)" : p.name) }, { t: String(p.new_leads) },''',
    '''    var teamCol = !!(opts.office && rows.some(function(p) { return p.team; }));
    var table = h("div", { class: "list perf-table" }, h("table", { class: "tbl" }, [h("thead", {}, h("tr", {}, ["Agent"].concat(teamCol ? ["Team"] : []).concat(["New leads", "Not contacted", "Speed to lead", "Showings", "Under contract"]).concat(gciOn ? ["GCI vs goal"] : []).map(function(x) { return h("th", {}, x); }))),
      h("tbody", {}, rows.map(function(p) { return tr([{ t: (p.rank ? p.rank + ". " : "") + (p.me ? p.name + " (you)" : p.name) }].concat(teamCol ? [{ t: p.team || "" }] : []).concat([{ t: String(p.new_leads) },''', "var teamCol = !!(opts.office", "perf-team-col")
rep('''        .concat([tr([{ t: "Team" }, { t: String(tot.new_leads || 0) },''', '''        .concat([tr([{ t: opts.office ? "Office" : "Team" }].concat(teamCol ? [{ t: "" }] : []).concat([{ t: String(tot.new_leads || 0) },''', 'opts.office ? "Office" : "Team"', "perf-total-office")
rep('''{ t: String(p.showings) }, { t: String(p.under_contract) }].concat(gciOn ? [{ t: gciCell(p) + (showAmounts() && p.goal ? " · " + money(p.gci) + " of " + money(p.goal) : "") }] : [])); })''',
    '''{ t: String(p.showings) }, { t: String(p.under_contract) }]).concat(gciOn ? [{ t: gciCell(p) + (showAmounts() && p.goal ? " · " + money(p.gci) + " of " + money(p.goal) : "") }] : [])); })''', "{ t: String(p.under_contract) }]).concat(gciOn", "perf-row-close")
rep('''{ t: String(tot.showings || 0) }, { t: String(tot.under_contract || 0) }].concat(gciOn ? [{ t: tot.goal''', '''{ t: String(tot.showings || 0) }, { t: String(tot.under_contract || 0) }]).concat(gciOn ? [{ t: tot.goal''', "{ t: String(tot.under_contract || 0) }]).concat(gciOn", "perf-total-close")
rep('''    var cards = h("div", { class: "list perf-cards" }, rows.map(function(p, i) {
      return h("div", { class: "agent" }, [h("div", { class: "name" }, [h("span", { style: "color:var(--ink);font-size:inherit;font-weight:600" }, (p.rank || (i + 1)) + ". " + (p.me ? "You" : p.name)), h("span", {}, seen(p) + " · " + live(p))]),''',
    '''    var cards = h("div", { class: "list perf-cards" }, rows.map(function(p, i) {
      return h("div", { class: "agent" }, [h("div", { class: "name" }, [h("span", { style: "color:var(--ink);font-size:inherit;font-weight:600" }, (p.rank || (i + 1)) + ". " + (p.me ? "You" : p.name) + (opts.office && p.team ? " · " + p.team : "")), h("span", {}, seen(p) + " · " + live(p))]),''', '(opts.office && p.team ? " · " + p.team : "")', "perf-card-team")
rep('''    var seen = function(p) { return p.role === "owner" ? "Owner" : "Member"; };''', '''    var seen = function(p) { return p.role === "owner" ? "Owner" : p.role === "lead" ? "Team lead" : "Member"; };''', '"Team lead" : "Member"; };', "perf-role-lead")

# 7. needAct: review + team
rep('''    else if (a.kind === "reassign") {''', '''    else if (a.kind === "review") { btn.disabled = true; show("Approving…"); api("/api/deals/" + a.id + "/review", { approved: true }).then(function(res) { if (res.ok) { toast(res.text || "Reviewed."); render(); } else { btn.disabled = false; show(res.error || "Couldn't approve."); } }); } /* P5 */
    else if (a.kind === "team") { go("team"); }
    else if (a.kind === "reassign") {''', 'a.kind === "review"', "needAct-review")

# 8. Team page: Teams + Audit log; member rows show group + role; Manage sheet gets Team + Role
rep('''        return h("div", { class: "item" }, [h("span", { class: "status-dot" + (m.me || live ? " on" : m.last_seen_at ? "" : " pending") }), h("div", { class: "grow" }, [h("div", { class: "t" }, (m.name || m.email) + (m.me ? " (you)" : "")), h("div", { class: "sub" }, m.email + " · " + (m.role === "owner" ? "Owner" : "Member") + " · " + (m.me ? "active now" : lastSeenText(m.last_seen_at)))]),''',
    '''        return h("div", { class: "item" }, [h("span", { class: "status-dot" + (m.me || live ? " on" : m.last_seen_at ? "" : " pending") }), h("div", { class: "grow" }, [h("div", { class: "t" }, (m.name || m.email) + (m.me ? " (you)" : "")), h("div", { class: "sub" }, m.email + " · " + (m.role === "owner" ? "Owner" : m.role === "lead" ? "Team lead" : "Member") + (m.group ? " · " + m.group : "") + " · " + (m.me ? "active now" : lastSeenText(m.last_seen_at)))]),''', 'm.role === "lead" ? "Team lead" : "Member") + (m.group', "member-row-group")
rep('''    var load = function() { loadSetup(function(s) { api("/api/setup/team").then(function(d) { draw(s, d.members || []); }); }); };''', '''    var load = function() { loadSetup(function(s) { api("/api/setup/team").then(function(d) { state.teamGroups = d.groups || []; state.teamCanEdit = !!d.can_edit; draw(s, d.members || []); }); }); };''', "state.teamGroups = d.groups", "team-load-groups")
rep('''      if (isOwner && members.length > 1) { routingEditor(box); goalsEditor(box, members); } /* P3, P4 */''', '''      if (isOwner && members.length > 1) { teamsEditor(box, members); routingEditor(box); goalsEditor(box, members); auditLog(box); } /* P3, P4, P5 */''', "teamsEditor(box, members)", "team-page-p5")
rep('''  function manageSheet(m, after) {
    var nm = h("input", { id: "mName", value: m.name || "", autocomplete: "off" }), note = h("div", { class: "note", role: "status" });''', '''  /* P5: teams inside the account (owner) */
  function teamsEditor(box, members) {
    var wrap = h("div", { id: "ag-teams" }); box.appendChild(wrap);
    api("/api/setup/team/groups").then(function(g) {
      if (!g.ok) return;
      wrap.appendChild(h("h2", { class: "sec" }, "Teams"));
      var note = h("div", { class: "note", role: "status" });
      var list = h("div", { class: "list" }, (g.groups || []).map(function(t) {
        return h("div", { class: "item", style: "flex-wrap:wrap" }, [h("div", { class: "grow" }, [h("div", { class: "t" }, t.name), h("div", { class: "sub" }, (t.members.length ? t.members.map(function(m) { return (m.role === "lead" ? "★ " : "") + m.name.split(" ")[0]; }).join(", ") : "No agents yet") + (t.lead ? "" : " · no lead yet"))]),
          h("button", { class: "btn sm", onclick: function() { var nn = window.prompt("Team name", t.name); if (nn == null || !nn.trim()) return; api("/api/setup/team/groups", { action: "rename", id: t.id, name: nn.trim() }).then(function(r) { note.textContent = r.text || r.error || ""; if (r.ok) render(); }); } }, "Rename"),
          h("button", { class: "btn sm danger", onclick: function() { if (!window.confirm("Remove the team " + t.name + "? Its agents stay on the account, on no team.")) return; api("/api/setup/team/groups", { action: "delete", id: t.id }).then(function(r) { note.textContent = r.text || r.error || ""; if (r.ok) render(); }); } }, "Remove")]);
      }));
      if (!(g.groups || []).length) list.appendChild(h("div", { class: "empty" }, "No teams yet. Add one, then move agents into it from Manage and pick a team lead."));
      var nameIn = h("input", { id: "newTeam", placeholder: "Team name, e.g. Kanata", autocomplete: "off", style: "flex:1;min-width:160px" });
      var add = h("button", { class: "btn pri", onclick: function() { if (!nameIn.value.trim()) { nameIn.focus(); return; } add.disabled = true; api("/api/setup/team/groups", { action: "create", name: nameIn.value.trim() }).then(function(r) { add.disabled = false; note.textContent = r.text || r.error || ""; if (r.ok) { toast(r.text); render(); } }); } }, "Add team");
      wrap.appendChild(h("div", { class: "card" }, [h("div", { class: "sub" }, "Teams inside your account. A team lead sees their team's Today and clients and can hand clients around inside the team; routing rules can send leads to a team. ★ marks the lead."), list, h("div", { class: "row-btns", style: "align-items:center;margin-top:6px" }, [nameIn, add]), note]));
    });
  }
  /* P5: the audit log (owner) */
  function auditLog(box) {
    var wrap = h("div", { id: "ag-audit-log" }); box.appendChild(wrap);
    var type = state.auditType || "all";
    api("/api/team/audit?type=" + type + "&limit=30").then(function(a) {
      if (!a.ok) return;
      wrap.appendChild(h("h2", { class: "sec" }, "Audit log"));
      wrap.appendChild(h("div", { class: "chips", role: "group", "aria-label": "Event type" }, ["all"].concat(a.groups || []).map(function(t) { return h("button", { class: "chip" + (t === type ? " on" : ""), onclick: function() { state.auditType = t; render(); } }, t === "all" ? "All" : t.charAt(0).toUpperCase() + t.slice(1)); })));
      wrap.appendChild(a.events.length ? h("div", { class: "list audit" }, a.events.map(function(e) { return h("div", { class: "item" }, [h("div", { class: "grow" }, [h("div", { class: "t" }, e.who + " · " + e.type.replace(/_/g, " ")), h("div", { class: "sub" }, (e.detail ? e.detail + " · " : "") + new Date(e.at).toLocaleString("en-CA", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }))])]); })) : h("div", { class: "empty" }, "No events of this kind yet."));
      wrap.appendChild(h("div", { class: "row-btns", style: "margin-top:8px" }, h("a", { class: "btn", href: "/api/team/audit.csv?type=" + type, download: "nrg-agent-audit-" + type + ".csv" }, "Export audit CSV")));
    });
  }
  function manageSheet(m, after) {
    var nm = h("input", { id: "mName", value: m.name || "", autocomplete: "off" }), note = h("div", { class: "note", role: "status" });''', "function teamsEditor(box, members)", "teams-editor")
rep('''    var kids = [h("h3", {}, m.name || m.email), h("div", { class: "sub", style: "margin-bottom:10px" }, m.email), h("div", { class: "field" }, [h("label", { for: "mName" }, "Name"), nm]), h("div", { class: "row-btns", style: "align-items:center" }, [save]), note];
    if (!m.me && m.role !== "owner") {''', '''    var kids = [h("h3", {}, m.name || m.email), h("div", { class: "sub", style: "margin-bottom:10px" }, m.email), h("div", { class: "field" }, [h("label", { for: "mName" }, "Name"), nm]), h("div", { class: "row-btns", style: "align-items:center" }, [save]), note];
    if (state.teamCanEdit && (state.teamGroups || []).length) { /* P5: team + role */
      var gsel = h("select", { "aria-label": "Team", style: "font:inherit;padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:inherit" }, [["", "No team"]].concat(state.teamGroups.map(function(g) { return [String(g.id), g.name]; })).map(function(o) { var e = h("option", { value: o[0] }, o[1]); if (String(m.group_id || "") === o[0]) e.selected = true; return e; }));
      gsel.onchange = function() { api("/api/setup/team/groups", { action: "move", user_id: m.id, group_id: gsel.value ? Number(gsel.value) : null }).then(function(r) { note.textContent = r.text || r.error || ""; if (r.ok) after(); }); };
      kids.push(h("div", { class: "field", style: "margin-top:10px" }, [h("label", {}, "Team"), gsel]));
      if (m.role !== "owner" && !m.me) kids.push(h("button", { class: "btn block", style: "margin-top:8px", onclick: function() { api("/api/setup/team/groups", { action: "role", user_id: m.id, role: m.role === "lead" ? "member" : "lead" }).then(function(r) { note.textContent = r.text || r.error || ""; if (r.ok) { toast(r.text); dismissSheet(); after(); } }); } }, m.role === "lead" ? "Make a member again" : "Make team lead"));
    }
    if (!m.me && m.role !== "owner") {''', "P5: team + role", "manage-sheet-team")

# 9. routing editor: team targets; clients chips for leads
rep('''      var toOpts = [["round_robin", "Round robin (teammates who signed in)"]].concat(members.map(function(m) { return ["user:" + m.id, (m.me ? "Me" : m.name) + (m.owner ? " (owner)" : "") + (m.signed_in ? "" : " · not signed in yet")]; }));''',
    '''      var toOpts = [["round_robin", "Round robin (teammates who signed in)"]].concat((r.groups || []).map(function(g) { return ["group:" + g.id, g.name + " · round robin"]; })).concat(members.map(function(m) { return ["user:" + m.id, (m.me ? "Me" : m.name) + (m.owner ? " (owner)" : "") + (m.signed_in ? "" : " · not signed in yet")]; }));''', '"group:" + g.id, "Team " + g.name', "routing-team-targets")
rep('''      state.clientsOwner = !!(x.owner && x.team_size > 1);''', '''      state.clientsOwner = !!((x.owner || x.lead) && x.team_size > 1); /* P5: a team lead sees their team's clients */''', "P5: a team lead sees their team's clients", "clients-lead-chips")

open(C, "w", encoding="utf-8").write(s)
print("patched:", ", ".join(changed) if changed else "nothing (already applied)")
