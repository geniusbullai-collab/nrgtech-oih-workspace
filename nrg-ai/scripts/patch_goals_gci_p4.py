#!/usr/bin/env python3
"""P4 goals, GCI, leaderboard, weekly team brief, export (Today + Team program, 2026-12-03): client side in src/b0_agent_client.js.
   Amounts are hidden until the agent taps "Show amounts" (remembered on the device). Commission card on the deal page; yearly goal under
   More; GCI tiles on Today (solo + team); GCI column on the performance table and cards; Goals + Monday brief + CSV export on the Team page.
   Server side: src/b0_today.js (agGci*, agDealCommissionApi, agTeamGoalsApi, agJobTeamBrief, agTeamExportCsv). Idempotent."""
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
rep("/* P2 Team Today */\n", """/* P2 Team Today */
/* P4 goals + GCI */
.tiles .tile.wide { grid-column: 1 / -1; }
.amt-toggle { font-size: 12.5px; color: var(--teal); font-weight: 600; background: none; border: 0; padding: 0; min-height: 0; font-family: var(--font); }
.nums.six { grid-template-columns: repeat(6, 1fr); }
input.money { font: inherit; border: 1px solid var(--line); background: var(--surface); border-radius: 10px; padding: 8px 10px; color: inherit; width: 140px; max-width: 100%; }
""", "/* P4 goals + GCI */", "css")

# 2. amount helpers (before the Today helpers)
rep("  function todayScope() {", """  /* P4: dollar amounts stay hidden until the agent taps Show amounts (per device) */
  function showAmounts() { try { return window.localStorage.getItem("agShowAmounts") === "1"; } catch (e) { return false; } }
  function amt(n) { return showAmounts() ? money(n) : "••••"; }
  function amtToggle() { return h("button", { class: "amt-toggle", onclick: function() { try { window.localStorage.setItem("agShowAmounts", showAmounts() ? "0" : "1"); } catch (e) { /* ignore */ } render(); } }, showAmounts() ? "Hide amounts" : "Show amounts"); }
  function gciTile(g, label) {
    if (!g) return null;
    var pct = g.goal ? Math.round(100 * g.gci / g.goal) : null;
    return h("div", { class: "tile wide" }, [h("span", { class: "k" }, [label, " ", amtToggle()]), h("span", { class: "v" }, pct != null ? pct + "%" + (g.pace && g.pace.label ? " · " + g.pace.label : "") : (showAmounts() ? money(g.gci) : "••••")),
      h("span", { class: "s" }, (g.goal ? amt(g.gci) + " of " + amt(g.goal) + " goal" : amt(g.gci) + " this year, no goal set") + (g.pending ? " · " + amt(g.pending) + " pending" : "")), g.goal ? h("span", { class: "prog", style: "margin:6px 0 0;width:100%" }, h("i", { style: "width:" + Math.min(100, pct) + "%" })) : null]);
  }
  function todayScope() {""", "function gciTile(g, label)", "amount-helpers")

# 3. solo tiles: GCI tile
rep("""      tile("leads", "New leads · 7 days", function() { state.seg = "clients"; go("clients"); }), tile("closings", "Closing · 30 days", function() { state.tab = "clients"; state.seg = "deals"; state.clientId = null; state.dealId = null; render(); })]);
  }""", """      tile("leads", "New leads · 7 days", function() { state.seg = "clients"; go("clients"); }), tile("closings", "Closing · 30 days", function() { state.tab = "clients"; state.seg = "deals"; state.clientId = null; state.dealId = null; render(); }), gciTile(d.gci, "GCI this year")]);
  }""", 'gciTile(d.gci, "GCI this year")', "solo-gci-tile")

# 4. team tiles: GCI tile
rep("""      tile("leads", "New leads · " + (d.period_label || "this month").toLowerCase(), function() { jumpTo("ag-perf"); }), tile("closings", "Closing · 30 days", function() { state.tab = "clients"; state.seg = "deals"; state.clientId = null; state.dealId = null; render(); })]);
  }""", """      tile("leads", "New leads · " + (d.period_label || "this month").toLowerCase(), function() { jumpTo("ag-perf"); }), tile("closings", "Closing · 30 days", function() { state.tab = "clients"; state.seg = "deals"; state.clientId = null; state.dealId = null; render(); }), d.gci && (d.gci.goal || d.gci.gci || d.gci.pending) ? gciTile(d.gci, "Team GCI vs goal") : null]);
  }""", 'gciTile(d.gci, "Team GCI vs goal")', "team-gci-tile")

# 5. performance: GCI column + rank
rep("""    var cards = h("div", { class: "list perf-cards" }, rows.map(function(p, i) {
      return h("div", { class: "agent" }, [h("div", { class: "name" }, [h("span", { style: "color:var(--ink);font-size:inherit;font-weight:600" }, (i + 1) + ". " + (p.me ? "You" : p.name)), h("span", {}, seen(p) + " · " + live(p))]),
        h("div", { class: "nums" }, [h("div", {}, [h("b", {}, String(p.new_leads)), "New leads"]), h("div", {}, [h("b", { class: p.not_contacted ? " bad" : " ok" }, String(p.not_contacted)), "Not contacted"]), h("div", {}, [h("b", { class: p.speed_min != null && p.speed_min > 60 ? " bad" : "" }, speedText(p.speed_min)), "Speed"]), h("div", {}, [h("b", {}, String(p.showings)), "Showings"]), h("div", {}, [h("b", {}, String(p.under_contract)), "Under contract"])])]);
    }));""", """    var gciOn = !!d.has_gci, gciCell = function(p) { return p.gci_pct != null ? p.gci_pct + "%" : (p.gci ? amt(p.gci) : "—"); };
    var cards = h("div", { class: "list perf-cards" }, rows.map(function(p, i) {
      return h("div", { class: "agent" }, [h("div", { class: "name" }, [h("span", { style: "color:var(--ink);font-size:inherit;font-weight:600" }, (p.rank || (i + 1)) + ". " + (p.me ? "You" : p.name)), h("span", {}, seen(p) + " · " + live(p))]),
        h("div", { class: "nums" + (gciOn ? " six" : "") }, [h("div", {}, [h("b", {}, String(p.new_leads)), "New leads"]), h("div", {}, [h("b", { class: p.not_contacted ? " bad" : " ok" }, String(p.not_contacted)), "Not contacted"]), h("div", {}, [h("b", { class: p.speed_min != null && p.speed_min > 60 ? " bad" : "" }, speedText(p.speed_min)), "Speed"]), h("div", {}, [h("b", {}, String(p.showings)), "Showings"]), h("div", {}, [h("b", {}, String(p.under_contract)), "Under contract"]), gciOn ? h("div", {}, [h("b", {}, gciCell(p)), "GCI vs goal"]) : null])]);
    }));""", "var gciOn = !!d.has_gci", "perf-cards-gci")
rep("""    var table = h("div", { class: "list perf-table" }, h("table", { class: "tbl" }, [h("thead", {}, h("tr", {}, ["Agent", "New leads", "Not contacted", "Speed to lead", "Showings", "Under contract"].map(function(x) { return h("th", {}, x); }))),
      h("tbody", {}, rows.map(function(p) { return tr([{ t: p.me ? p.name + " (you)" : p.name }, { t: String(p.new_leads) }, { t: String(p.not_contacted), cls: p.not_contacted ? "bad" : "ok" }, { t: speedText(p.speed_min), cls: p.speed_min != null && p.speed_min > 60 ? "bad" : null }, { t: String(p.showings) }, { t: String(p.under_contract) }]); })
        .concat([tr([{ t: "Team" }, { t: String(tot.new_leads || 0) }, { t: String(tot.not_contacted || 0) }, { t: speedText(tot.speed_min) }, { t: String(tot.showings || 0) }, { t: String(tot.under_contract || 0) }], "total")]))]));""",
    """    var table = h("div", { class: "list perf-table" }, h("table", { class: "tbl" }, [h("thead", {}, h("tr", {}, ["Agent", "New leads", "Not contacted", "Speed to lead", "Showings", "Under contract"].concat(gciOn ? ["GCI vs goal"] : []).map(function(x) { return h("th", {}, x); }))),
      h("tbody", {}, rows.map(function(p) { return tr([{ t: (p.rank ? p.rank + ". " : "") + (p.me ? p.name + " (you)" : p.name) }, { t: String(p.new_leads) }, { t: String(p.not_contacted), cls: p.not_contacted ? "bad" : "ok" }, { t: speedText(p.speed_min), cls: p.speed_min != null && p.speed_min > 60 ? "bad" : null }, { t: String(p.showings) }, { t: String(p.under_contract) }].concat(gciOn ? [{ t: gciCell(p) + (showAmounts() && p.goal ? " · " + money(p.gci) + " of " + money(p.goal) : "") }] : [])); })
        .concat([tr([{ t: "Team" }, { t: String(tot.new_leads || 0) }, { t: String(tot.not_contacted || 0) }, { t: speedText(tot.speed_min) }, { t: String(tot.showings || 0) }, { t: String(tot.under_contract || 0) }].concat(gciOn ? [{ t: tot.goal ? Math.round(100 * (tot.gci || 0) / tot.goal) + "%" + (showAmounts() ? " · " + money(tot.gci || 0) + " of " + money(tot.goal) : "") : amt(tot.gci || 0) }] : []), "total")]))]));
    if (gciOn) box.appendChild(h("div", { class: "row2", style: "margin:4px 0 2px" }, [h("span", { class: "note" }, "Ranked by GCI this year, then new leads."), amtToggle()]));""", "Ranked by GCI this year", "perf-table-gci")

# 6. deal page: Commission card after Facts
rep("""      box.appendChild(h("h2", { class: "sec" }, "Documents"));
      box.appendChild(r.documents && r.documents.length ? h("div", { class: "list" }, r.documents.map(function(doc) { return docRow(doc); }))""",
    """      commissionCard(box, d); /* P4 */
      box.appendChild(h("h2", { class: "sec" }, "Documents"));
      box.appendChild(r.documents && r.documents.length ? h("div", { class: "list" }, r.documents.map(function(doc) { return docRow(doc); }))""", "commissionCard(box, d); /* P4 */", "deal-commission-hook")
rep("""  function renderDealDetail(view, id) {""", """  /* P4: the gross-side commission and its split; counts in GCI when the deal is Closed, pending while Conditional or Firm */
  function commissionCard(box, d) {
    box.appendChild(h("h2", { class: "sec" }, "Commission"));
    var card = h("div", { class: "card" }, h("div", { class: "empty" }, "Loading…")); box.appendChild(card);
    api("/api/deals/" + d.id + "/commission").then(function(c) {
      card.innerHTML = "";
      if (!c.ok) { card.appendChild(h("div", { class: "sub" }, c.error || "")); return; }
      var amount = h("input", { class: "money", type: "number", inputmode: "numeric", min: "0", step: "1", id: "dealCommission", placeholder: "0", "aria-label": "Commission, your gross side in dollars" }); if (c.amount != null) amount.value = String(c.amount);
      var split = c.split.map(function(x) { return { user_id: x.user_id, pct: x.pct }; }), members = c.members || [], note = h("div", { class: "note", role: "status" });
      var splitBox = h("div", { style: "display:flex;flex-direction:column;gap:6px" });
      var drawSplit = function() {
        splitBox.innerHTML = "";
        if (members.length < 2) return;
        split.forEach(function(sh, i) {
          var who = h("select", { "aria-label": "Teammate", style: "font:inherit;padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:inherit" }, members.map(function(m) { var o = h("option", { value: String(m.id) }, m.me ? "Me" : m.name); if (m.id === sh.user_id) o.selected = true; return o; }));
          who.onchange = function() { sh.user_id = Number(who.value); };
          var pct = h("input", { class: "money", type: "number", min: "0", max: "100", step: "0.5", value: String(sh.pct), "aria-label": "Share in percent", style: "width:90px" }); pct.oninput = function() { sh.pct = Number(pct.value); };
          splitBox.appendChild(h("div", { class: "row-btns", style: "align-items:center" }, [who, pct, h("span", { class: "sub" }, "%"), split.length > 1 ? h("button", { class: "linkbtn", onclick: function() { split.splice(i, 1); drawSplit(); } }, "Remove") : null]));
        });
        splitBox.appendChild(h("div", {}, h("button", { class: "linkbtn", onclick: function() { split.push({ user_id: members.filter(function(m) { return !split.some(function(x) { return x.user_id === m.id; }); })[0] ? members.filter(function(m) { return !split.some(function(x) { return x.user_id === m.id; }); })[0].id : members[0].id, pct: 0 }); drawSplit(); } }, "Add a teammate's share")));
      };
      drawSplit();
      var save = h("button", { class: "btn pri", onclick: function() { save.disabled = true; note.textContent = "Saving…"; api("/api/deals/" + d.id + "/commission", { amount: amount.value === "" ? null : Number(amount.value), split: members.length > 1 ? split : null }).then(function(x) { save.disabled = false; note.textContent = x.text || x.error || ""; }); } }, "Save");
      card.appendChild(h("div", { class: "sub" }, "Your gross side, before the brokerage split, in dollars. " + (c.counts === "closed" ? "This deal is Closed, so it counts in this year's GCI." : c.counts === "pending" ? "It shows as pending GCI until the deal closes." : "It counts once the deal is Conditional, Firm or Closed.")));
      card.appendChild(h("div", { class: "row-btns", style: "align-items:center" }, [h("span", { class: "sub" }, "$"), amount]));
      if (members.length > 1) card.appendChild(h("div", { class: "sub", style: "margin-top:4px" }, "Split between teammates (shares add up to 100%):"));
      card.appendChild(splitBox);
      card.appendChild(h("div", { class: "row-btns", style: "align-items:center" }, [save])); card.appendChild(note);
    });
  }
  function renderDealDetail(view, id) {""", "function commissionCard(box, d)", "deal-commission-card")

# 7. More page: yearly goal card after the Morning brief
rep("""    view.appendChild(h("h2", { class: "sec" }, "Morning brief"));
    view.appendChild(briefCard());""", """    view.appendChild(h("h2", { class: "sec" }, "Morning brief"));
    view.appendChild(briefCard());
    view.appendChild(h("h2", { class: "sec" }, "Yearly goal"));
    view.appendChild(goalCard()); /* P4 */""", "view.appendChild(goalCard()); /* P4 */", "more-goal-hook")
rep("""  function briefCard() {""", """  /* P4: the agent's own GCI goal for the year, and where they stand */
  function goalCard() {
    var card = h("div", { class: "card" }, h("div", { class: "empty" }, "Loading…"));
    api("/api/goals").then(function(g) {
      card.innerHTML = "";
      if (!g.ok) { card.appendChild(h("div", { class: "sub" }, g.error || "")); return; }
      var inp = h("input", { class: "money", type: "number", inputmode: "numeric", min: "0", step: "1000", id: "gciGoal", placeholder: "0", "aria-label": "GCI goal for " + g.year }); if (g.goal) inp.value = String(g.goal);
      var note = h("div", { class: "note", role: "status" });
      var save = h("button", { class: "btn pri", onclick: function() { save.disabled = true; note.textContent = "Saving…"; api("/api/settings", { gci_goal: { year: g.year, amount: Number(inp.value) || 0 } }).then(function(x) { save.disabled = false; note.textContent = x.ok ? "Saved. Today shows your pace against it." : (x.error || "Couldn't save."); if (x.ok) state.user.settings = x.settings; }); } }, "Save goal");
      card.appendChild(h("div", { class: "body" }, ["GCI so far in " + g.year + ": ", h("b", {}, amt(g.gci)), g.closed_deals ? " from " + g.closed_deals + " closed deal" + (g.closed_deals === 1 ? "" : "s") : "", g.pending ? ", " + amt(g.pending) + " pending" : "", g.goal && g.pace && g.pace.label ? " · " + g.pace.label : "", " ", amtToggle()]));
      card.appendChild(h("div", { class: "sub" }, "Your gross commission goal for " + g.year + ", before the brokerage split. Set the commission on each deal's page; closed deals count."));
      card.appendChild(h("div", { class: "row-btns", style: "align-items:center" }, [h("span", { class: "sub" }, "$"), inp, save])); card.appendChild(note);
    });
    return card;
  }
  function briefCard() {""", "function goalCard()", "more-goal-card")

# 8. Team page: Goals card + Monday brief + export
rep("""      if (isOwner && members.length > 1) routingEditor(box); /* P3 */""", """      if (isOwner && members.length > 1) { routingEditor(box); goalsEditor(box, members); } /* P3, P4 */""", "goalsEditor(box, members)", "team-page-goals-hook")
rep("""  function routingEditor(box) {""", """  /* P4: team goal, each teammate's goal, the Monday team brief, the CSV export */
  function goalsEditor(box, members) {
    var wrap = h("div", { id: "ag-goals" }); box.appendChild(wrap);
    api("/api/setup/team/goals").then(function(g) {
      if (!g.ok) { wrap.appendChild(h("div", { class: "note" }, g.error || "")); return; }
      wrap.appendChild(h("h2", { class: "sec" }, "Goals and GCI · " + g.year));
      var teamInp = h("input", { class: "money", type: "number", inputmode: "numeric", min: "0", step: "1000", id: "teamGoal", placeholder: "0", "aria-label": "Team GCI goal" }); if (g.team_goal) teamInp.value = String(g.team_goal);
      var agentInps = {}, rows = h("div", { class: "list" }, (g.agents || []).map(function(a) { var inp = h("input", { class: "money", type: "number", inputmode: "numeric", min: "0", step: "1000", placeholder: "0", "aria-label": "Goal for " + a.name, style: "width:120px" }); if (a.goal) inp.value = String(a.goal); agentInps[a.id] = inp;
        return h("div", { class: "item", style: "flex-wrap:wrap" }, [h("div", { class: "grow" }, [h("div", { class: "t" }, a.me ? "You" : a.name), h("div", { class: "sub" }, "GCI " + amt(a.gci) + (a.pct != null ? " · " + a.pct + "% of goal" : "") + (a.pending ? " · " + amt(a.pending) + " pending" : ""))]), h("span", { class: "sub" }, "$"), inp]); }));
      var briefCb = h("input", { type: "checkbox", id: "teamBrief" }); briefCb.checked = g.team_brief !== false;
      var note = h("div", { class: "note", role: "status" });
      var save = h("button", { class: "btn pri", onclick: function() { var agents = {}; Object.keys(agentInps).forEach(function(id) { agents[id] = Number(agentInps[id].value) || 0; }); save.disabled = true; note.textContent = "Saving…"; api("/api/setup/team/goals", { year: g.year, team_goal: Number(teamInp.value) || 0, agents: agents, team_brief: briefCb.checked }).then(function(x) { save.disabled = false; note.textContent = x.text || x.error || ""; if (x.ok) toast("Goals saved."); }); } }, "Save goals");
      var period = todayPeriod();
      wrap.appendChild(h("div", { class: "card" }, [h("div", { class: "body" }, ["Team GCI so far: ", h("b", {}, amt(g.team_gci)), g.team_goal ? " of " + amt(g.team_goal) + " · " + (g.pace && g.pace.label || "") : "", g.team_pending ? " · " + amt(g.team_pending) + " pending" : "", " ", amtToggle()]),
        h("div", { class: "sub" }, "Gross commission before the brokerage split; a deal counts when it is Closed with a completion date this year. Set each deal's commission on its page."),
        h("div", { class: "row-btns", style: "align-items:center" }, [h("label", { for: "teamGoal", class: "sub" }, "Team goal $"), teamInp]), h("div", { class: "sub", style: "margin-top:4px" }, "Each teammate's goal:"), rows,
        h("label", { style: "display:flex;gap:8px;align-items:center;font-size:14px" }, [briefCb, "Send me a team brief every Monday at my brief time"]),
        h("div", { class: "row-btns", style: "align-items:center" }, [save, h("a", { class: "btn", href: "/api/team/export.csv?period=" + period, download: "nrg-agent-team-" + period + ".csv" }, "Export CSV · " + { week: "this week", month: "this month", quarter: "this quarter" }[period])]), note]));
    });
  }
  function routingEditor(box) {""", "function goalsEditor(box, members)", "team-goals-editor")

open(C, "w", encoding="utf-8").write(s)
print("patched:", ", ".join(changed) if changed else "nothing (already applied)")
