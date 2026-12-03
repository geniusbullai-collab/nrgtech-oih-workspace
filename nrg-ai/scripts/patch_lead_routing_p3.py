#!/usr/bin/env python3
"""P3 lead routing (Today + Team program, 2026-12-03): client side in src/b0_agent_client.js.
   Team page: the routing editor (mode, rules top to bottom, no-reply reassign, alert) + routing log. Team Today: a "Lead routing" summary
   and a Reassign tap on waiting leads. Server side: src/b0_today.js (agRoutePick/agRouteSweep/agRoutingApi/agRouteReassignApi). Idempotent."""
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

# 1. needAct: reassign
rep('''    else if (a.kind === "nudge") {''', '''    else if (a.kind === "reassign") { if (!window.confirm("Move " + (a.name || "this lead") + " to the next agent? The drafted reply moves with them.")) return; btn.disabled = true; show("Moving…"); api("/api/team/reassign", { client_id: a.id }).then(function(res) { if (res.ok) { toast(res.text || "Moved."); render(); } else { btn.disabled = false; show(res.error || "Couldn't move it."); } }); } /* P3 */
    else if (a.kind === "nudge") {''', 'a.kind === "reassign"', "needAct-reassign")

# 2. Team Today: routing summary section
rep('''  function drawTeamToday(view, d) {
    view.appendChild(scopeRow(d));''', '''  function routingSection(box, r) {
    if (!r) return;
    secHead(box, "Lead routing", "Edit rules", function() { go("team"); });
    box.appendChild(h("div", { class: "list" }, (r.lines || []).map(function(l) { return h("div", { class: "item" }, [h("div", { class: "grow" }, [h("div", { class: "t" }, l.when), h("div", { class: "sub" }, l.to)])]); })));
  }
  function drawTeamToday(view, d) {
    view.appendChild(scopeRow(d));''', "function routingSection(box, r)", "routing-section")
rep('''    teamNeedsSection(tg.part("b", "ag-needs"), d);
    perfSection(tg.part("a", "ag-perf"), d);''', '''    teamNeedsSection(tg.part("b", "ag-needs"), d);
    routingSection(tg.part("b", "ag-routing"), d.routing); /* P3 */
    perfSection(tg.part("a", "ag-perf"), d);''', 'routingSection(tg.part("b", "ag-routing")', "routing-on-today")

# 3. Team page: the editor + log
rep('''      box.appendChild(h("h2", { class: "sec" }, "Team knowledge"));
      var ta = h("textarea", { id: "teamFacts"''', '''      if (isOwner && members.length > 1) routingEditor(box); /* P3 */
      box.appendChild(h("h2", { class: "sec" }, "Team knowledge"));
      var ta = h("textarea", { id: "teamFacts"''', "routingEditor(box); /* P3 */", "team-page-editor")
rep('''  function manageSheet(m, after) {''', '''  /* P3: where new website and portal leads land. Rules run top to bottom; the first match wins. */
  function routingEditor(box) {
    var wrap = h("div", { id: "ag-routing-editor" }); box.appendChild(wrap);
    api("/api/setup/team/routing").then(function(r) {
      if (!r.ok) { wrap.appendChild(h("div", { class: "note" }, r.error || "")); return; }
      wrap.appendChild(h("h2", { class: "sec" }, "Lead routing"));
      var cfg = r.config || {}, rules = (r.rules || []).map(function(x) { return { source: x.source, language: x.language || "any", to: x.to, pool: x.pool || null }; }), members = r.members || [];
      var sel = function(opts, val, onch, label) { var e = h("select", { "aria-label": label, style: "font:inherit;padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:inherit;max-width:100%" }, opts.map(function(o) { var op = h("option", { value: String(o[0]) }, o[1]); if (String(o[0]) === String(val)) op.selected = true; return op; })); e.onchange = function() { onch(e.value); }; return e; };
      var toOpts = [["round_robin", "Round robin (teammates who signed in)"]].concat(members.map(function(m) { return ["user:" + m.id, (m.me ? "Me" : m.name) + (m.owner ? " (owner)" : "") + (m.signed_in ? "" : " · not signed in yet")]; }));
      var list = h("div", { class: "list" });
      var drawRules = function() {
        list.innerHTML = "";
        if (!rules.length) { list.appendChild(h("div", { class: "empty" }, "No rules: every lead lands with you.")); return; }
        rules.forEach(function(rule, i) {
          list.appendChild(h("div", { class: "item", style: "flex-wrap:wrap;gap:6px 8px;align-items:center" }, [h("div", { class: "sub", style: "width:100%" }, "Rule " + (i + 1) + (i === 0 ? " · checked first" : "")),
            sel(r.sources, rule.source, function(v) { rule.source = v; }, "Which leads"), sel(r.languages, rule.language, function(v) { rule.language = v; }, "Language"), h("span", { class: "sub" }, "go to"), sel(toOpts, rule.to, function(v) { rule.to = v; }, "Send to"),
            h("button", { class: "linkbtn", onclick: function() { rules.splice(i, 1); drawRules(); } }, "Remove")]));
        });
      };
      drawRules();
      var mode = sel([["auto", "Automatic: on once 2 teammates have signed in"], ["on", "On"], ["off", "Off: every lead lands with me"]], cfg.on === true ? "on" : cfg.on === false ? "off" : "auto", function(v) { cfg.on = v === "on" ? true : v === "off" ? false : null; }, "Routing");
      var wait = sel([[0, "Never move it"], [10, "After 10 min, move it to the next agent"], [15, "After 15 min, move it to the next agent"], [30, "After 30 min, move it to the next agent"], [60, "After 60 min, move it to the next agent"]], cfg.no_reply_min, function(v) { cfg.no_reply_min = Number(v); }, "No reply");
      var alertCb = h("input", { type: "checkbox", id: "rtAlert" }); alertCb.checked = cfg.alert_owner !== false;
      var note = h("div", { class: "note", role: "status" }, r.effective ? "Routing is on." : (cfg.on === false ? "Routing is off: every lead lands with you." : "Routing starts once two teammates have signed in."));
      var save = h("button", { class: "btn pri", onclick: function() { save.disabled = true; note.textContent = "Saving…"; api("/api/setup/team/routing", { on: cfg.on, no_reply_min: cfg.no_reply_min, alert_owner: alertCb.checked, rules: rules }).then(function(x) { save.disabled = false; note.textContent = x.text || x.error || ""; if (x.ok) toast(x.text || "Saved."); }); } }, "Save routing");
      wrap.appendChild(h("div", { class: "card" }, [h("div", { class: "sub" }, "Where a new website or portal lead lands. Rules run top to bottom, the first match wins; a lead from someone already on the team's list stays with whoever holds them. Round robin skips teammates who have never signed in."),
        h("div", { class: "field" }, [h("label", {}, "Routing"), mode]), list, h("div", { class: "row-btns" }, [h("button", { class: "btn", onclick: function() { rules.push({ source: "any", language: "any", to: "round_robin", pool: null }); drawRules(); } }, "Add rule")]),
        h("div", { class: "field" }, [h("label", {}, "When the agent hasn't replied"), wait]), h("label", { style: "display:flex;gap:8px;align-items:center;font-size:14px" }, [alertCb, "Alert me when a lead is moved"]), h("div", { class: "row-btns", style: "align-items:center" }, [save]), note]));
      if (r.log && r.log.length) { wrap.appendChild(h("h2", { class: "sec" }, "Routing log")); wrap.appendChild(h("div", { class: "list" }, r.log.map(function(l) { return h("div", { class: "item" }, [h("div", { class: "grow" }, [h("div", { class: "t" }, l.line), h("div", { class: "sub" }, sinceText(l.at))])]); }))); }
    });
  }
  function manageSheet(m, after) {''', "function routingEditor(box)", "routing-editor")

open(C, "w", encoding="utf-8").write(s)
print("patched:", ", ".join(changed) if changed else "nothing (already applied)")
