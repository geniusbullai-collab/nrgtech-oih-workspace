#!/usr/bin/env python3
"""P2 Team Today + Team view (Today + Team program, 2026-12-03): client side in src/b0_agent_client.js.
   Me / Team switch on Today for the owner of a team, period chips, team tiles, "Needs the team lead", agent performance (cards on a
   phone, a table from 1000 px), everyone's schedule, team knowledge; the Team page gets Performance and the shared-facts editor.
   Server side: src/b0_today.js (agTeamToday, agTeamNudge, agTeamFactsApi) + hooks in b0_agent_app.js. Idempotent."""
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
rep("/* P1 Today v2 */\n", """/* P1 Today v2 */
/* P2 Team Today */
.seg { display: inline-flex; background: var(--surface-2); border-radius: 999px; padding: 3px; }
.segb { border: 0; background: none; border-radius: 999px; padding: 6px 13px; font-size: 13.5px; font-weight: 650; color: var(--muted); min-height: 36px; }
.segb.on { background: var(--surface); color: var(--ink); box-shadow: 0 1px 2px rgba(0,0,0,.10); }
.row2 { display: flex; flex-wrap: wrap; gap: 8px 10px; align-items: center; justify-content: space-between; margin: 4px 0 6px; }
.agent { padding: 10px 13px; border-bottom: 1px solid var(--line); }
.agent:last-child { border-bottom: 0; }
.agent .name { display: flex; justify-content: space-between; gap: 8px; font-weight: 600; }
.agent .name span { font-size: 12.5px; color: var(--muted); font-weight: 500; white-space: nowrap; }
.nums { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; margin-top: 6px; }
.nums div { font-size: 10.5px; color: var(--muted); line-height: 1.2; min-width: 0; }
.nums b { display: block; font-size: 14.5px; color: var(--ink); font-variant-numeric: tabular-nums; }
.nums b.bad { color: var(--red); } .nums b.ok { color: var(--teal); }
.perf-table { display: none; overflow-x: auto; }
.tbl { width: 100%; border-collapse: collapse; font-size: 13.5px; font-variant-numeric: tabular-nums; }
.tbl th { text-align: left; font-size: 11px; color: var(--muted); font-weight: 600; letter-spacing: .03em; padding: 8px 10px; border-bottom: 1px solid var(--line); white-space: nowrap; }
.tbl td { padding: 9px 10px; border-top: 1px solid var(--line); white-space: nowrap; }
.tbl td.bad { color: var(--red); font-weight: 600; } .tbl td.ok { color: var(--teal); }
.tbl tr.total td { font-weight: 700; background: var(--surface-2); }
.who { font-size: 12px; color: var(--teal); font-weight: 600; }
textarea#teamFacts { font: inherit; border: 1px solid var(--line); background: var(--surface); border-radius: 12px; padding: 10px 12px; color: inherit; resize: vertical; }
@media (min-width: 1000px) { .perf-cards { display: none; } .perf-table { display: block; } }
""", "/* P2 Team Today */", "css")

# 2. scope + period helpers and the Today url
rep("  /* ---------- today ---------- */\n  function renderToday(view) {\n    var cached = fresh.today.json ? JSON.parse(fresh.today.json) : null;",
    """  /* ---------- today ---------- */
  /* P2: the owner of a team can switch Today to "Team" (remembered on this device) and pick a period for the team numbers. */
  function todayScope() { var sc = "me"; try { sc = window.localStorage.getItem("agTodayScope") || "me"; } catch (e) { sc = "me"; } return sc === "team" ? "team" : "me"; }
  function todayPeriod() { var p = "month"; try { p = window.localStorage.getItem("agTodayPeriod") || "month"; } catch (e) { p = "month"; } return ["week", "month", "quarter"].indexOf(p) >= 0 ? p : "month"; }
  function todayUrl() { return todayScope() === "team" ? "/api/today?scope=team&period=" + todayPeriod() : "/api/today"; }
  function setTodayPref(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* ignore */ } fresh.today = { at: 0, json: null, url: null }; }
  function renderToday(view) {
    var cached = fresh.today.json && fresh.today.url === todayUrl() ? JSON.parse(fresh.today.json) : null;""", "function todayUrl()", "today-url")
rep("""    view.appendChild(h("div", { class: "empty" }, "Loading…"));
    api("/api/today").then(function(d) {
      if (state.tab !== "today") return;
      view.innerHTML = "";
      if (d.ok) fresh.today = { at: Date.now(), json: JSON.stringify(d) };""",
    """    view.appendChild(h("div", { class: "empty" }, "Loading…"));
    var tu = todayUrl();
    api(tu).then(function(d) {
      if (state.tab !== "today") return;
      if (!d.ok && tu !== "/api/today") { setTodayPref("agTodayScope", "me"); view.innerHTML = ""; renderToday(view); return; } /* not an owner any more, or the team shrank */
      view.innerHTML = "";
      if (d.ok) fresh.today = { at: Date.now(), json: JSON.stringify(d), url: tu };""", "var tu = todayUrl();", "today-fetch")
rep('    var url = key === "today" ? "/api/today" : clientsUrl();', '    var url = key === "today" ? todayUrl() : clientsUrl();', 'key === "today" ? todayUrl()', "refresh-url")
rep("      fresh[key].json = j;\n", "      fresh[key].json = j; fresh[key].url = url;\n", "fresh[key].url = url;", "refresh-cache-url")

# 3. drawToday: team branch + the switch row; the grid helper shared with the team layout
rep("""    if (d.needs_count != null) { state.todayCount = d.needs_count; syncBadge(); }
    view.appendChild(installBanner());
    view.appendChild(setupBanner());
    view.appendChild(h("div", { class: "hello" }, d.greeting));""",
    """    if (d.needs_count != null) { state.todayCount = d.needs_count; syncBadge(); }
    if (d.team) { drawTeamToday(view, d); return; } /* P2 */
    view.appendChild(installBanner());
    view.appendChild(setupBanner());
    if (d.team_size > 1 && d.owner) view.appendChild(scopeRow(d)); /* P2 */
    view.appendChild(h("div", { class: "hello" }, d.greeting));""", "if (d.team) { drawTeamToday(view, d); return; }", "drawToday-team")
old_grid = """    var grid = h("div", { class: "today" }), secs = [];
    view.appendChild(grid);
    var part = function(side, id) { var el = h("section", { class: "tsec", id: id || null }); secs.push({ side: side, el: el }); return el; };
    grid._place = function() {
      var wide = v2 && window.innerWidth >= 1000;
      grid.innerHTML = ""; grid.className = "today" + (wide ? " wide" : "");
      if (!wide) { secs.forEach(function(x) { grid.appendChild(x.el); }); return; }
      var a = h("div", { class: "tcol" }), b = h("div", { class: "tcol" });
      secs.forEach(function(x) { (x.side === "b" ? b : a).appendChild(x.el); });
      grid.appendChild(a); grid.appendChild(b);
    };
"""
rep(old_grid, """    var tg = todayGrid(view, v2), grid = tg.grid, part = tg.part;
""", "var tg = todayGrid(view, v2)", "drawToday-grid")

# 4. the shared helpers + the team layout, placed before drawToday's helper block
rep("  function syncBadge() {", r'''  /* P2 helpers: the two-column grid (sections move, never re-made), the Me / Team switch, the period chips, the team layout. */
  function todayGrid(view, wide2) {
    var grid = h("div", { class: "today" }), secs = [];
    view.appendChild(grid);
    var part = function(side, id) { var el = h("section", { class: "tsec", id: id || null }); secs.push({ side: side, el: el }); return el; };
    grid._place = function() {
      var wide = wide2 && window.innerWidth >= 1000;
      grid.innerHTML = ""; grid.className = "today" + (wide ? " wide" : "");
      if (!wide) { secs.forEach(function(x) { grid.appendChild(x.el); }); return; }
      var a = h("div", { class: "tcol" }), b = h("div", { class: "tcol" });
      secs.forEach(function(x) { (x.side === "b" ? b : a).appendChild(x.el); });
      grid.appendChild(a); grid.appendChild(b);
    };
    return { grid: grid, part: part };
  }
  function scopeRow(d) {
    var sc = d.team ? "team" : "me";
    var seg = h("div", { class: "seg", role: "group", "aria-label": "Me or team" }, [["me", "Me"], ["team", "Team · " + (d.team_size || 0)]].map(function(o) {
      return h("button", { class: "segb" + (sc === o[0] ? " on" : ""), "aria-pressed": sc === o[0] ? "true" : "false", onclick: function() { if (sc === o[0]) return; setTodayPref("agTodayScope", o[0]); render(); } }, o[1]);
    }));
    var row = h("div", { class: "row2" }, [seg]);
    if (d.team) row.appendChild(periodChips(d));
    return row;
  }
  function periodChips(d) {
    return h("div", { class: "chips", role: "group", "aria-label": "Period", style: "padding:0" }, [["week", "This week"], ["month", "This month"], ["quarter", "This quarter"]].map(function(o) {
      return h("button", { class: "chip" + (d.period === o[0] ? " on" : ""), "aria-pressed": d.period === o[0] ? "true" : "false", onclick: function() { setTodayPref("agTodayPeriod", o[0]); render(); } }, o[1]);
    }));
  }
  function teamTiles(d) {
    var t = d.tiles || {}, tile = function(k, label, on) { var x = t[k] || { n: 0, sub: "" }; return h("button", { class: "tile", onclick: on }, [h("span", { class: "k" }, label), h("span", { class: "v" }, String(x.n)), h("span", { class: "s" }, x.sub || "")]); };
    return h("div", { class: "tiles" }, [tile("unassigned", "Unassigned leads", function() { try { window.localStorage.setItem("agClientScope", "team"); } catch (e) { /* ignore */ } state.seg = "clients"; go("clients"); }), tile("speed", "Speed to lead", function() { jumpTo("ag-perf"); }),
      tile("leads", "New leads · " + (d.period_label || "this month").toLowerCase(), function() { jumpTo("ag-perf"); }), tile("closings", "Closing · 30 days", function() { state.tab = "clients"; state.seg = "deals"; state.clientId = null; state.dealId = null; render(); })]);
  }
  function perfSection(box, d, opts) {
    opts = opts || {};
    var rows = d.performance || [], tot = d.totals || {};
    if (!opts.noHead) secHead(box, "Agent performance", "Team page", function() { go("team"); });
    var seen = function(p) { return p.role === "owner" ? "Owner" : "Member"; };
    var live = function(p) { return p.me ? "active now" : lastSeenText(p.last_seen_at); };
    var cards = h("div", { class: "list perf-cards" }, rows.map(function(p, i) {
      return h("div", { class: "agent" }, [h("div", { class: "name" }, [h("span", { style: "color:var(--ink);font-size:inherit;font-weight:600" }, (i + 1) + ". " + (p.me ? "You" : p.name)), h("span", {}, seen(p) + " · " + live(p))]),
        h("div", { class: "nums" }, [h("div", {}, [h("b", {}, String(p.new_leads)), "New leads"]), h("div", {}, [h("b", { class: p.not_contacted ? " bad" : " ok" }, String(p.not_contacted)), "Not contacted"]), h("div", {}, [h("b", { class: p.speed_min != null && p.speed_min > 60 ? " bad" : "" }, speedText(p.speed_min)), "Speed"]), h("div", {}, [h("b", {}, String(p.showings)), "Showings"]), h("div", {}, [h("b", {}, String(p.under_contract)), "Under contract"])])]);
    }));
    var tr = function(cells, cls) { return h("tr", { class: cls || null }, cells.map(function(c) { return h("td", { class: c.cls || null }, c.t); })); };
    var table = h("div", { class: "list perf-table" }, h("table", { class: "tbl" }, [h("thead", {}, h("tr", {}, ["Agent", "New leads", "Not contacted", "Speed to lead", "Showings", "Under contract"].map(function(x) { return h("th", {}, x); }))),
      h("tbody", {}, rows.map(function(p) { return tr([{ t: p.me ? p.name + " (you)" : p.name }, { t: String(p.new_leads) }, { t: String(p.not_contacted), cls: p.not_contacted ? "bad" : "ok" }, { t: speedText(p.speed_min), cls: p.speed_min != null && p.speed_min > 60 ? "bad" : null }, { t: String(p.showings) }, { t: String(p.under_contract) }]); })
        .concat([tr([{ t: "Team" }, { t: String(tot.new_leads || 0) }, { t: String(tot.not_contacted || 0) }, { t: speedText(tot.speed_min) }, { t: String(tot.showings || 0) }, { t: String(tot.under_contract || 0) }], "total")]))]));
    box.appendChild(cards); box.appendChild(table);
    box.appendChild(h("div", { class: "note", style: "margin-top:6px" }, "New leads = clients created or handed over in the period, newsletter and Follow Up Boss imports excluded. Not contacted = no reply sent yet. Speed to lead = median time from a drafted first reply to its send from NRG Agent; calls and texts from a personal phone are not counted. Showings from ShowingTime. Under contract = deals Conditional or Firm."));
  }
  function speedText(m) { return m == null ? "—" : m < 60 ? m + " min" : m < 1440 ? Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0") : Math.round(m / 1440) + " d"; }
  function teamNeedsSection(box, d) {
    var rows = d.needs || [];
    secHead(box, "Needs the team lead", null);
    if (!rows.length) { box.appendChild(h("div", { class: "empty" }, "Nothing is waiting on you as the lead. Leads without a reply, deal deadlines, stale listings and unopened hand-overs show up here.")); return; }
    var list = h("div", { class: "list" }), more = rows.slice(6);
    rows.slice(0, 6).forEach(function(r) { list.appendChild(needRow(r)); });
    box.appendChild(list);
    if (more.length) { var mb = h("button", { class: "linkbtn", onclick: function() { more.forEach(function(r) { list.appendChild(needRow(r)); }); mb.remove(); } }, "Show " + more.length + " more"); box.appendChild(mb); }
  }
  function teamScheduleSection(box, d) {
    secHead(box, "Team schedule today", null);
    var items = d.schedule || [];
    if (!items.length) { box.appendChild(h("div", { class: "empty" }, "Nothing booked today across the team. Calendars show here once each teammate connects Outlook or Google under More.")); return; }
    box.appendChild(h("div", { class: "list" }, items.map(function(e) { return h("div", { class: "item" }, [h("span", { class: "due" + (e.all_day ? "" : " hot") }, e.all_day ? "all day" : e.start), h("div", { class: "grow" }, [h("div", { class: "t" }, e.title), h("div", { class: "sub" }, [h("span", { class: "who" }, e.who === "you" ? "You" : e.who), e.sub ? " · " + e.sub : null])])]); })));
  }
  function knowledgeSection(box, k) {
    k = k || {};
    secHead(box, "Team knowledge", "Edit", function() { go("team"); });
    box.appendChild(h("div", { class: "list" }, [
      h("button", { class: "item", onclick: function() { go("library"); } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, "Team library · " + (k.library_count || 0) + (k.library_count === 1 ? " file" : " files")), h("div", { class: "sub" }, "Shared with every teammate already")])]),
      h("button", { class: "item", onclick: function() { go("team"); } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, "Team facts and clauses"), h("div", { class: "sub" }, k.facts ? k.facts.slice(0, 90).replace(/\s+/g, " ") + (k.facts.length > 90 ? "…" : "") : "Not set yet. Office address, lawyer and lender contacts, standard clauses: every teammate's assistant uses them.")])])]));
  }
  function drawTeamToday(view, d) {
    view.appendChild(scopeRow(d));
    view.appendChild(h("div", { class: "hello" }, d.greeting));
    view.appendChild(h("p", { class: "summary" }, d.summary));
    view.appendChild(updatedLine("today"));
    view.appendChild(teamTiles(d));
    var tg = todayGrid(view, true);
    teamNeedsSection(tg.part("b", "ag-needs"), d);
    perfSection(tg.part("a", "ag-perf"), d);
    teamScheduleSection(tg.part("a", "ag-schedule"), d);
    knowledgeSection(tg.part("b", "ag-knowledge"), d.knowledge);
    tg.grid._place();
  }
  function syncBadge() {''', "function drawTeamToday(view, d)", "team-layout")

# 5. needAct: nudge + chat actions
rep("""    else jumpTo({ texts: "ag-texts", whatsapp: "ag-whatsapp", mail: "ag-inbox" }[a.kind] || "ag-needs");""",
    """    else if (a.kind === "nudge") { btn.disabled = true; show("Sending…"); api("/api/team/nudge", { user_id: a.user_id, text: a.text }).then(function(res) { if (res.ok) { show(res.text || "Sent."); toast(res.text || "Sent."); } else { btn.disabled = false; show(res.error || "Couldn't send."); } }); }
    else if (a.kind === "chat") { state.tab = "chat"; render(); send(a.text, null, null, null); }
    else jumpTo({ texts: "ag-texts", whatsapp: "ag-whatsapp", mail: "ag-inbox" }[a.kind] || "ag-needs");""", 'a.kind === "nudge"', "needAct-team")

# 6. Team page: Performance + Team knowledge editor
rep("""      box.appendChild(h("button", { class: "btn block pri", style: "margin-top:12px", disabled: full, onclick: function() { form.style.display = ""; tn.focus(); } }, "Invite a teammate"));
      box.appendChild(form);
    };""",
    """      box.appendChild(h("button", { class: "btn block pri", style: "margin-top:12px", disabled: full, onclick: function() { form.style.display = ""; tn.focus(); } }, "Invite a teammate"));
      box.appendChild(form);
      /* P2: performance for a period (owner of a team) + the shared facts every teammate's assistant uses */
      var isOwner = members.some(function(m) { return m.me && m.role === "owner"; });
      if (isOwner && members.length > 1) {
        var pbox = h("div", { id: "ag-perf" }); box.appendChild(pbox);
        api("/api/today?scope=team&period=" + todayPeriod()).then(function(t) { if (!t.ok) return; pbox.appendChild(h("div", { class: "row2", style: "margin-top:18px" }, [h("h2", { class: "sec", style: "margin:0" }, "Performance"), periodChips(t)])); perfSection(pbox, t, { noHead: true }); });
      }
      box.appendChild(h("h2", { class: "sec" }, "Team knowledge"));
      var ta = h("textarea", { id: "teamFacts", rows: "6", style: "width:100%", placeholder: "Office address, lawyer and lender contacts, standard clauses, how the team signs off…", "aria-label": "Team facts" }), fnote = h("div", { class: "note", role: "status" });
      var fsave = h("button", { class: "btn pri", onclick: function() { fsave.disabled = true; fnote.textContent = "Saving…"; api("/api/setup/team/facts", { text: ta.value }).then(function(r) { fsave.disabled = false; fnote.textContent = r.text || r.error || ""; }); } }, "Save facts");
      var fcard = h("div", { class: "card" }, [h("div", { class: "sub" }, "Facts and clauses the assistant uses in every teammate's drafts and answers."), ta, h("div", { class: "row-btns", style: "align-items:center" }, [fsave]), fnote]);
      box.appendChild(fcard);
      api("/api/setup/team/facts").then(function(f) { if (!f.ok) { fnote.textContent = f.error || ""; return; } ta.value = f.facts || ""; if (!f.can_edit) { ta.disabled = true; fsave.style.display = "none"; } fnote.textContent = (f.library_count ? f.library_count + " shared file" + (f.library_count === 1 ? "" : "s") + " in the library. " : "") + (f.can_edit ? (f.updated_at ? "Last saved " + String(f.updated_at).slice(0, 10) + "." : "Nothing saved yet.") : "Set by the account owner."); });
    };""", "/* P2: performance for a period", "team-page")

open(C, "w", encoding="utf-8").write(s)
print("patched:", ", ".join(changed) if changed else "nothing (already applied)")
