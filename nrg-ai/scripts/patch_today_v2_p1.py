#!/usr/bin/env python3
"""P1 Today v2 (Today + Team program, plan 2026-12-03): client side of the new Today tab in src/b0_agent_client.js.
   Tiles, one ranked "Needs you today" list, schedule, pipeline strip, Active buyers, Closing soon, Stay in touch, a tab badge,
   two columns from 1000 px. The server side is src/b0_today.js (agTodayV2, called from agToday). Idempotent: every edit is
   guarded by a marker; run it again and nothing changes."""
import os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = os.path.join(ROOT, "src", "b0_agent_client.js")
s = open(C, encoding="utf-8").read()
changed = []

# 1. CSS -------------------------------------------------------------------------------------------------------
CSS_MARK = "/* P1 Today v2 */"
CSS = CSS_MARK + """
.tab { position: relative; }
.tiles { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 6px 0 2px; }
.tile { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 10px 12px; text-align: left; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; font-family: var(--font); color: var(--ink); }
.tile > * { min-width: 0; max-width: 100%; text-align: left; }
.tile .k { font-size: 12px; color: var(--muted); font-weight: 600; }
.tile .v { font-size: 24px; font-weight: 700; letter-spacing: -.3px; font-variant-numeric: tabular-nums; line-height: 1.1; }
.tile .s { font-size: 12.5px; color: var(--ink-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ndot { width: 9px; height: 9px; border-radius: 50%; flex: none; background: var(--muted); opacity: .55; }
.ndot.red { background: var(--red); opacity: 1; } .ndot.amber { background: var(--amber); opacity: 1; } .ndot.green { background: var(--teal); opacity: 1; }
.word { font-size: 11.5px; font-weight: 700; letter-spacing: .3px; text-transform: uppercase; color: var(--muted); white-space: nowrap; }
.word.red { color: var(--red); } .word.amber { color: var(--amber); } .word.green { color: var(--teal); }
.item .btn.sm { padding: 6px 11px; font-size: 13px; min-height: 36px; }
.strip { display: flex; gap: 6px; overflow-x: auto; padding: 2px 0 4px; scrollbar-width: none; }
.strip::-webkit-scrollbar { display: none; }
.stage { flex: none; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 7px 11px; font-size: 12.5px; color: var(--muted); text-align: left; font-family: var(--font); }
.stage b { display: block; font-size: 17px; color: var(--ink); font-variant-numeric: tabular-nums; }
.tsec { min-width: 0; }
.sechead { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
.sechead .linkbtn { min-height: 0; padding: 0; }
@media (min-width: 1000px) {
  #app[data-tab="today"] { max-width: 1120px; }
  .today.wide { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr); column-gap: 22px; align-items: start; }
  #app[data-tab="today"] .tiles { grid-template-columns: repeat(4, 1fr); }
}
"""
if CSS_MARK not in s:
    anchor = ".hintbox { background: var(--indigo-soft);"
    assert s.count(anchor) == 1, "hintbox css anchor"
    s = s.replace(anchor, CSS + anchor, 1); changed.append("css")

# 2. render(): data-tab on #app + a badge on the Today tab ---------------------------------------------------------
if 'app.setAttribute("data-tab", state.tab);' not in s:
    a = '    app.innerHTML = "";\n    var initials ='
    assert s.count(a) == 1, "render anchor"
    s = s.replace(a, '    app.innerHTML = "";\n    app.setAttribute("data-tab", state.tab); /* P1: the Today tab widens on a desktop */\n    var initials =', 1); changed.append("data-tab")
old_tab = '''      return h("button", { class: "tab" + (state.tab === t ? " on" : ""), "aria-current": state.tab === t ? "page" : null, onclick: function() { go(t); } },
        [h("span", { html: ICONS[t] }), { chat: "Chat", today: "Today", clients: "Clients", more: "More" }[t]]);'''
new_tab = '''      return h("button", { class: "tab" + (state.tab === t ? " on" : ""), "data-tab": t, "aria-current": state.tab === t ? "page" : null, onclick: function() { go(t); } },
        [h("span", { html: ICONS[t] }), { chat: "Chat", today: "Today", clients: "Clients", more: "More" }[t], t === "today" && state.todayCount > 0 ? h("span", { class: "badge", "aria-label": state.todayCount + " things need you" }, String(state.todayCount)) : null]); /* P1 badge */'''
if '"data-tab": t,' not in s:
    assert s.count(old_tab) == 1, "tab anchor"
    s = s.replace(old_tab, new_tab, 1); changed.append("badge")

# 3. drawToday v2 --------------------------------------------------------------------------------------------------
START = "  function drawToday(view, d) {\n"
END = "\n  /* ---------- clients ---------- */\n"
assert s.count(START) == 1 and s.count(END) == 1, "drawToday bounds"
i, j = s.index(START), s.index(END)
old_fn = s[i:j]
NEW = r'''  /* P1 Today v2 (2026-12-03): tiles, one ranked "Needs you today" list, today's schedule, pipeline, Active buyers, Closing soon,
     Stay in touch, then every live section as before. Two columns from 1000 px (sections are moved, not re-made, on resize).
     Older payloads (no d.v2) draw the v1 layout untouched. */
  function syncBadge() { var b = document.querySelector('.tab[data-tab="today"]'); if (!b) return; var old = b.querySelector(".badge"); if (old) old.remove(); if (state.todayCount > 0) b.appendChild(h("span", { class: "badge", "aria-label": state.todayCount + " things need you" }, String(state.todayCount))); }
  window.addEventListener("resize", function() { if (state.tab !== "today") return; var g = document.querySelector(".today"); if (g && g._place) g._place(); });
  function jumpTo(id) { var el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }
  function secHead(box, title, linkText, onLink) { box.appendChild(h("h2", { class: "sec sechead" }, [h("span", {}, title), linkText ? h("button", { class: "linkbtn", onclick: onLink }, linkText) : null])); }
  function tilesRow(d) {
    var t = d.tiles, tile = function(k, label, on) { var x = t[k] || { n: 0, sub: "" }; return h("button", { class: "tile", onclick: on }, [h("span", { class: "k" }, label), h("span", { class: "v" }, String(x.n)), h("span", { class: "s" }, x.sub || "")]); };
    return h("div", { class: "tiles" }, [tile("needs", "Needs you", function() { jumpTo("ag-needs"); }), tile("schedule", "Schedule", function() { jumpTo("ag-schedule"); }),
      tile("leads", "New leads · 7 days", function() { state.seg = "clients"; go("clients"); }), tile("closings", "Closing · 30 days", function() { state.tab = "clients"; state.seg = "deals"; state.clientId = null; state.dealId = null; render(); })]);
  }
  function needAct(r, btn, note) {
    var a = r.action || {}, show = function(t) { note.style.display = ""; note.textContent = t; };
    if (a.kind === "approval") {
      if (!window.confirm("Send this " + (a.mkind === "email" ? "email" : "text") + " to " + (a.to || "the client") + "?")) return;
      btn.disabled = true; show("Sending…");
      api("/api/approvals/" + a.id + "/send", {}).then(function(res) { if (res.ok) { toast("Sent."); render(); } else { btn.disabled = false; show(res.error || "Couldn't send."); } });
    } else if (a.kind === "task") {
      btn.disabled = true; api("/api/tasks/" + a.id, { status: "done" }).then(function(res) { if (res.ok) { toast("Done."); render(); } else { btn.disabled = false; show(res.error || "Couldn't update."); } });
    } else if (a.kind === "client") { state.tab = "clients"; state.seg = "clients"; state.clientId = a.id; render(); }
    else if (a.kind === "deal") { state.tab = "clients"; state.seg = "deals"; state.clientId = null; state.dealId = a.id; render(); }
    else jumpTo({ texts: "ag-texts", whatsapp: "ag-whatsapp", mail: "ag-inbox" }[a.kind] || "ag-needs");
  }
  function needRow(r) {
    var note = h("div", { class: "note", role: "status", style: "width:100%;display:none" }), btn = null;
    if (r.action && r.action.kind !== "showings") btn = h("button", { class: "btn sm" + (r.tone === "red" ? " pri" : ""), onclick: function() { needAct(r, btn, note); } }, r.btn);
    return h("div", { class: "item", style: "flex-wrap:wrap" }, [h("span", { class: "ndot " + r.tone }), h("div", { class: "grow" }, [h("div", { class: "t" }, r.title), h("div", { class: "sub" }, [h("span", { class: "word " + r.tone }, r.word), r.sub ? " · " + r.sub : null])]), btn, note]);
  }
  function needsSection(box, d) {
    var rows = d.needs || [];
    secHead(box, "Needs you today", null);
    if (!rows.length) { box.appendChild(h("div", { class: "empty" }, "You're all caught up. New texts, replies, deadlines and overdue to-dos show up here.")); return; }
    var list = h("div", { class: "list" }), more = rows.slice(6);
    rows.slice(0, 6).forEach(function(r) { list.appendChild(needRow(r)); });
    box.appendChild(list);
    if (more.length) { var mb = h("button", { class: "linkbtn", onclick: function() { more.forEach(function(r) { list.appendChild(needRow(r)); }); mb.remove(); } }, "Show " + more.length + " more"); box.appendChild(mb); }
  }
  function scheduleSection(box, d) {
    secHead(box, "Today's schedule", null);
    var items = d.schedule || [];
    if (!items.length) { box.appendChild(h("div", { class: "empty" }, d.calendar_error ? "Couldn't read your calendar: " + d.calendar_error : d.calendar ? "Nothing booked today." : "Connect Outlook or Google under More to see your day here.")); return; }
    box.appendChild(h("div", { class: "list" }, items.map(function(e) { return h("div", { class: "item" }, [h("span", { class: "due" + (e.all_day ? "" : " hot") }, e.all_day ? "all day" : e.start), h("div", { class: "grow" }, [h("div", { class: "t" }, e.title), e.sub ? h("div", { class: "sub" }, e.sub) : null])]); })));
    if (d.calendar_error) box.appendChild(h("div", { class: "note" }, "Couldn't read your calendar: " + d.calendar_error));
  }
  function pipelineSection(box, d) {
    if (!d.pipeline || !d.pipeline.length) return;
    secHead(box, "Pipeline", "Clients", function() { state.seg = "clients"; go("clients"); });
    box.appendChild(h("div", { class: "strip" }, d.pipeline.map(function(p) {
      return h("button", { class: "stage", onclick: function() { state.tab = "clients"; state.seg = p.go === "deals" ? "deals" : "clients"; state.clientId = null; state.dealId = null; if (p.go === "deals") state.dealFilter = p.key === "closed" ? "closed" : "active"; render(); } }, [h("b", {}, String(p.n)), p.label]);
    })));
  }
  function buyersSection(box, d) {
    if (!d.buyers || !d.buyers.length) return;
    secHead(box, "Active buyers", "All", function() { state.seg = "clients"; go("clients"); });
    box.appendChild(h("div", { class: "list" }, d.buyers.map(function(b) { return h("button", { class: "item", onclick: function() { state.tab = "clients"; state.seg = "clients"; state.clientId = b.id; render(); } }, [h("div", { class: "grow" }, h("div", { class: "t" }, b.name)), h("span", { class: "word " + (b.tone || "grey") }, b.word)]); })));
  }
  function closingsSection(box, d) {
    if (!d.closings || !d.closings.length) return;
    secHead(box, "Closing soon", "Deals", function() { state.tab = "clients"; state.seg = "deals"; state.clientId = null; state.dealId = null; render(); });
    box.appendChild(h("div", { class: "list" }, d.closings.map(function(c) {
      var tone = c.status === "firm" ? "green" : c.status === "conditional" ? "amber" : "grey", when = c.when ? c.when.charAt(0).toUpperCase() + c.when.slice(1) : c.date;
      return h("button", { class: "item", onclick: function() { state.tab = "clients"; state.seg = "deals"; state.clientId = null; state.dealId = c.id; render(); } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, when + " · " + (c.client || c.address || "deal")), h("div", { class: "sub" }, [c.client && c.address ? c.address : null, c.next_line].filter(Boolean).join(" · "))]), h("span", { class: "word " + tone }, c.status_label)]);
    })));
  }
  function touchSection(box, d) {
    var t = d.touch; if (!t || (!t.birthdays && !t.anniversaries && !t.past_quiet)) return;
    secHead(box, "Stay in touch", null);
    var parts = [];
    if (t.birthdays) parts.push(t.birthdays + (t.birthdays === 1 ? " birthday" : " birthdays") + " this week");
    if (t.anniversaries) parts.push(t.anniversaries + " home " + (t.anniversaries === 1 ? "anniversary" : "anniversaries"));
    if (t.past_quiet) parts.push(t.past_quiet + " past client" + (t.past_quiet === 1 ? "" : "s") + " quiet 90+ days");
    var kids = [h("div", { class: "body" }, parts.join(" · "))];
    (t.items || []).slice(0, 4).forEach(function(o) { kids.push(h("div", { class: "sub" }, o.name + " · " + (o.kind === "birthday" ? "birthday" : o.kind) + " " + o.when + (o.kind !== "birthday" && o.years ? " (" + o.years + " yr" + (o.years === 1 ? "" : "s") + ")" : ""))); });
    if ((t.items || []).length) kids.push(h("div", { class: "row-btns", style: "margin-top:4px" }, h("button", { class: "btn", onclick: function() { var names = t.items.slice(0, 3).map(function(o) { return o.name; }); state.tab = "chat"; render(); send("Draft a short check-in message for " + names.join(" and ") + " for their " + (t.items[0].kind === "birthday" ? "birthday" : "home anniversary") + ".", null, null, null); } }, "Draft a check-in")));
    box.appendChild(h("div", { class: "card" }, kids));
  }
  function drawToday(view, d) {
    if (!d.ok) { view.appendChild(h("div", { class: "msg err" }, d.error || "Couldn't load today.")); return; }
    if (d.needs_count != null) { state.todayCount = d.needs_count; syncBadge(); }
    view.appendChild(installBanner());
    view.appendChild(setupBanner());
    view.appendChild(h("div", { class: "hello" }, d.greeting));
    view.appendChild(h("p", { class: "summary" }, d.summary));
    view.appendChild(updatedLine("today"));
    var v2 = !!d.v2;
    if (v2 && d.tiles) view.appendChild(tilesRow(d));
    var grid = h("div", { class: "today" }), secs = [];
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
    var sec = function(box, title, items) {
      if (!items.length) return;
      box.appendChild(h("h2", { class: "sec" }, title));
      box.appendChild(h("div", { class: "list" }, items.map(function(t) { return taskRow(t); })));
    };
    if (v2) { needsSection(part("a", "ag-needs"), d); scheduleSection(part("a", "ag-schedule"), d); pipelineSection(part("b"), d); buyersSection(part("b"), d); closingsSection(part("b"), d); touchSection(part("b"), d); }
    if (d.assigned && d.assigned.length) {
      var asb = part("b");
      asb.appendChild(h("h2", { class: "sec" }, "Assigned to you"));
      asb.appendChild(h("div", { class: "list" }, d.assigned.map(function(a) { return h("button", { class: "item", onclick: function() { state.tab = "clients"; state.seg = "clients"; state.clientId = a.id; render(); } }, h("div", { class: "grow" }, [h("div", { class: "t" }, "Assigned to you: " + a.name + ", from " + a.from), h("div", { class: "sub" }, [a.kind ? a.kind.charAt(0).toUpperCase() + a.kind.slice(1) : null, a.areas, sinceText(a.assigned_at)].filter(Boolean).join(" · "))])); })));
    }
    if (!v2 && d.calendar) {
      var cb = part("a", "ag-schedule");
      cb.appendChild(h("h2", { class: "sec" }, "Calendar"));
      cb.appendChild(d.events.length ? h("div", { class: "list" }, d.events.map(eventRow)) : h("div", { class: "empty" }, d.calendar_error ? "Couldn't read your calendar: " + d.calendar_error : "Nothing booked today."));
    }
    var tdb = part("a", "ag-todos");
    sec(tdb, "Overdue", d.overdue); sec(tdb, "Today", d.today); sec(tdb, "Next 7 days", d.upcoming); sec(tdb, "No date", d.undated);
    if (d.approvals && d.approvals.length) {
      var apb = part("a", "ag-approvals");
      apb.appendChild(h("h2", { class: "sec" }, "Waiting for you"));
      apb.appendChild(h("div", { class: "list" }, d.approvals.map(function(a) {
        var note = h("span", { class: "note", role: "status" });
        var sendBtn = h("button", { class: "btn pri", onclick: function() {
          if (!window.confirm("Send this " + (a.kind === "email" ? "email" : "text") + " to " + (a.client || a.to) + "?")) return;
          sendBtn.disabled = true; note.textContent = "Sending…";
          api("/api/approvals/" + a.id + "/send", {}).then(function(r) { if (r.ok) render(); else { sendBtn.disabled = false; note.textContent = r.error || "Couldn't send."; } });
        } }, "Send");
        return h("div", { class: "item", style: "flex-wrap:wrap" }, [h("div", { class: "grow", style: "min-width:60%" }, [h("div", { class: "t" }, (a.kind === "email" ? "Email to " : "Text to ") + (a.client || a.to)), h("div", { class: "sub" }, a.context || ""), a.subject ? h("div", { class: "sub", style: "font-weight:600;margin-top:4px" }, a.subject) : null, h("div", { class: "sub", style: "white-space:pre-wrap;color:var(--ink-2);margin-top:4px" }, a.body)]),
          h("div", { class: "row-btns", style: "width:100%;margin-top:6px;align-items:center" }, [sendBtn,
            h("button", { class: "btn", onclick: function() { api("/api/approvals/" + a.id + "/dismiss", {}).then(function() { state.tab = "chat"; render(); send("Rework the reply to " + (a.client || a.to), null, null, a.id); }); } }, "Edit in chat"),
            h("button", { class: "btn", onclick: function() { if (!window.confirm("Dismiss this draft? The to-do stays.")) return; api("/api/approvals/" + a.id + "/dismiss", {}).then(function() { render(); }); } }, "Dismiss"), note])]);
      })));
    }
    if (d.whatsapp && d.whatsapp.length) { var wab = part("a", "ag-whatsapp"); wab.appendChild(h("h2", { class: "sec" }, "WhatsApp")); wab.appendChild(h("div", { class: "list" }, d.whatsapp.map(function(w) { return waRow(w, function() { render(); }); }))); } /* part 7 */
    if (d.sms) {
      var smb = part("a", "ag-texts");
      smb.appendChild(h("h2", { class: "sec" }, "Texts"));
      smb.appendChild(d.texts.length ? h("div", { class: "list" }, d.texts.map(function(t) { return textRow(t, function() { render(); }); })) : h("div", { class: "empty" }, "No new texts."));
    }
    if (d.outlook) inboxSection(part("a", "ag-inbox"), d.inbox.slice()); /* B10: Done / Archive / swipe / select, redrawn in place */
    if (d.followups.length) {
      var fub = part("b", "ag-followup");
      fub.appendChild(h("h2", { class: "sec" }, "Follow up"));
      fub.appendChild(h("div", { class: "list" }, d.followups.map(function(c) {
        return h("button", { class: "item", onclick: function() { state.tab = "clients"; state.clientId = c.id; render(); } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, c.name), h("div", { class: "sub" }, (c.kind || "") + " · no contact since " + String(c.last_contact_at || c.created_at).slice(0, 10))])]);
      })));
    }
    if (!d.overdue.length && !d.today.length && !d.upcoming.length && !d.undated.length) {
      part("b").appendChild(h("div", { class: "card", style: "margin-top:16px" }, [h("span", { class: "k" }, "Try saying"), h("div", { class: "body" }, "Remind me to call the Hendersons Friday at 10.\nMet Priya Shah at the open house, buyer in Orleans, 600–700K, pre-approved.\nFinancing condition on 18 Elm is due Thursday 5 pm.")]));
    }
    grid._place();
  }
'''
if "function syncBadge()" not in s:  # the marker sits above drawToday, so guard on a helper the block defines
    s = s[:i] + NEW + s[j:]; changed.append("drawToday")

open(C, "w", encoding="utf-8").write(s)
print("patched:", ", ".join(changed) if changed else "nothing (already applied)")
