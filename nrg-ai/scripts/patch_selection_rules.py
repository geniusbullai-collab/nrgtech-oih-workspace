#!/usr/bin/env python3
"""Client-portal selection rules (2026-10-02, first used for Mike Assad #15).

Optional fields on client_proposal.recommended_solution[i] (0-based indexes into that array):
  requires: [j, ...]          selecting i auto-includes j; j can't be unticked while i is selected
  locked_when_only: [j, ...]  i is forced on whenever everything else selected is within that list
  lock_note: "..."            client-facing reason shown when i is forced on
  selectable: false           info-only row: no checkbox, never selected or priced
One implementation (normalizePortalSelection / portalForcedReasons) runs on the server (save,
confirm, totals, downpayment) and is injected verbatim into the portal page for the live UI.
Also: deposit on monthly fees only for purely-monthly proposals (a free-only pick from a proposal
with one-time items owes no deposit); revision prompt learns the fields instead of inventing a
pseudo line item; finalize QA carries the fields across its rewrite."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
MARK = "/* NRG_AI_SELECTION_RULES */"
if MARK in src: print("already applied"); sys.exit(0)
def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count: raise SystemExit("anchor count %d != %d for: %s" % (n, count, old[:100]))
    src = src.replace(old, new)

# 1. shared rule engine + rule-aware selection helpers
rep("""function selectedSectionIndexes(cp, selection) {
  const services = cp && Array.isArray(cp.recommended_solution) ? cp.recommended_solution : [];
  if (!selection || !Array.isArray(selection.selected)) return services.map(function(_, i) { return i; });
  return selection.selected.filter(function(i) { return typeof i === "number" && i >= 0 && i < services.length; });
}""", MARK + """
function selRuleList(v, n, self) {
  return Array.isArray(v) ? v.map(function(x) { return parseInt(x, 10); }).filter(function(x) { return !isNaN(x) && x >= 0 && x < n && x !== self; }) : [];
}
function portalSelectionRules(services) {
  const n = services.length;
  return services.map(function(s, i) {
    s = s || {};
    return { selectable: s.selectable !== false, requires: selRuleList(s.requires, n, i), lockedWhenOnly: selRuleList(s.locked_when_only, n, i),
      lockNote: typeof s.lock_note === "string" ? s.lock_note : "", name: String(s.headline || s.category || "") };
  });
}
// NOTE: these two are also injected into the portal page via .toString(); keep them plain ES5, no regex.
function normalizePortalSelection(rules, selected) {
  var set = {}, i, j, changed = true, guard = 0;
  for (i = 0; i < selected.length; i++) { var k = selected[i]; if (rules[k] && rules[k].selectable) set[k] = true; }
  while (changed && guard++ < 50) {
    changed = false;
    for (i = 0; i < rules.length; i++) {
      if (!rules[i].selectable) continue;
      if (set[i]) {
        for (j = 0; j < rules[i].requires.length; j++) { var r = rules[i].requires[j]; if (rules[r] && rules[r].selectable && !set[r]) { set[r] = true; changed = true; } }
      } else if (rules[i].lockedWhenOnly.length) {
        var others = Object.keys(set), only = rules[i].lockedWhenOnly;
        if (others.length && others.every(function(o) { return only.indexOf(parseInt(o, 10)) !== -1; })) { set[i] = true; changed = true; }
      }
    }
  }
  return Object.keys(set).map(function(x) { return parseInt(x, 10); }).sort(function(a, b) { return a - b; });
}
function portalForcedReasons(rules, selected) {
  var out = {};
  selected.forEach(function(i) {
    var without = selected.filter(function(x) { return x !== i; });
    if (normalizePortalSelection(rules, without).indexOf(i) === -1) return;
    var by = selected.filter(function(j) { return j !== i && rules[j] && rules[j].requires.indexOf(i) !== -1; }).map(function(j) { return rules[j].name; });
    out[i] = by.length ? "Included because you selected: " + by.join(", ") : (rules[i].lockNote || "Required with the options you selected");
  });
  return out;
}
function selectedSectionIndexes(cp, selection) {
  const services = cp && Array.isArray(cp.recommended_solution) ? cp.recommended_solution : [];
  const rules = portalSelectionRules(services);
  const raw = (!selection || !Array.isArray(selection.selected)) ? services.map(function(_, i) { return i; })
    : selection.selected.filter(function(i) { return typeof i === "number" && i >= 0 && i < services.length; });
  return normalizePortalSelection(rules, raw);
}
function proposalHasSetupItems(cp) {
  const services = cp && Array.isArray(cp.recommended_solution) ? cp.recommended_solution : [];
  return services.some(function(s) { return s && s.selectable !== false && !isMonthlyBasis(s.price_basis) && typeof s.price_low === "number" && s.price_low > 0; });
}
function carrySelectionRules(fromCp, toCp) {
  const a = fromCp && fromCp.recommended_solution, b = toCp && toCp.recommended_solution;
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return toCp;
  a.forEach(function(s, i) { ["requires", "locked_when_only", "lock_note", "selectable"].forEach(function(k) { if (s && s[k] !== undefined && b[i]) b[i][k] = s[k]; }); });
  return toCp;
}""")

# 2. totals count only selectable rows
rep("""  return { setup: setup, monthly: monthly, count: idx.length, total: services.length };""",
"""  return { setup: setup, monthly: monthly, count: idx.length, total: services.filter(function(s) { return !s || s.selectable !== false; }).length };""")

# 3. save handler: server normalizes whatever the browser sent
rep("""    const selected = (Array.isArray(body.selected) ? body.selected : []).map(function(x) { return parseInt(x, 10); }).filter(function(i) { return !isNaN(i) && i >= 0 && i < services.length; });
    const note = String(body.note || "").trim().slice(0, 2000);""",
"""    const selected = normalizePortalSelection(portalSelectionRules(services), (Array.isArray(body.selected) ? body.selected : []).map(function(x) { return parseInt(x, 10); }).filter(function(i) { return !isNaN(i) && i >= 0 && i < services.length; }));
    const note = String(body.note || "").trim().slice(0, 2000);""")

# 4. deposit: monthly-based only for purely-monthly proposals
rep("""    return t.setup > 0 ? Math.round(t.setup * DOWNPAYMENT_PERCENTAGE) : (t.monthly > 0 ? Math.round(t.monthly * DOWNPAYMENT_PERCENTAGE) : null);""",
"""    if (t.setup > 0) return Math.round(t.setup * DOWNPAYMENT_PERCENTAGE);
    return (t.monthly > 0 && !proposalHasSetupItems(cp)) ? Math.round(t.monthly * DOWNPAYMENT_PERCENTAGE) : null;""")

# 5. portal rows: info-only rows have no checkbox; every row gets a slot for the lock reason
rep("""    const checked = selIdx.indexOf(i) !== -1;
    return `<div class="portal-service-row${checked ? "" : " unselected"}">
      <label class="portal-pick"><input type="checkbox" class="portal-sel" data-idx="${i}" ${checked ? "checked" : ""} ${locked ? "disabled" : ""}></label>
      <div style="flex:1; min-width:0;"><div class="name">${escapeHtml(s.headline || s.category || "")}</div><div class="desc">${escapeHtml(s.description || "")}</div>${pnote ? `<div class="pnote">${escapeHtml(pnote)}</div>` : ""}</div>""",
"""    const checked = selIdx.indexOf(i) !== -1;
    const infoOnly = s && s.selectable === false;
    return `<div class="portal-service-row${checked || infoOnly ? "" : " unselected"}">
      <label class="portal-pick">${infoOnly ? "" : `<input type="checkbox" class="portal-sel${locked ? " stage-locked" : ""}" data-idx="${i}" ${checked ? "checked" : ""} ${locked ? "disabled" : ""}>`}</label>
      <div style="flex:1; min-width:0;"><div class="name">${escapeHtml(s.headline || s.category || "")}</div><div class="desc">${escapeHtml(s.description || "")}</div>${pnote ? `<div class="pnote">${escapeHtml(pnote)}</div>` : ""}<div class="pforced" data-forced-for="${i}" style="display:none; margin-top:6px; font-size:12px; color:#4FA7B8;"></div></div>""")

# 6. portal script: same engine in the browser
rep("""  const portalScript = `
    <script>
    (function(){
      function portalSelected() {""",
"""  const portalRules = portalSelectionRules(services);
  const portalScript = `
    <script>
    (function(){
      var PORTAL_RULES = ${JSON.stringify(portalRules).replace(/</g, "\\\\u003c")};
      ${normalizePortalSelection.toString()}
      ${portalForcedReasons.toString()}
      function portalSelected() {""")
rep("""      var selBoxes = document.querySelectorAll('.portal-sel');
      for (var b = 0; b < selBoxes.length; b++) {
        selBoxes[b].addEventListener('change', function(e) {
          var row = e.target.closest('.portal-service-row');
          if (row) { if (e.target.checked) row.classList.remove('unselected'); else row.classList.add('unselected'); }
          var sum = document.getElementById('portalSelSummary');
          if (sum) sum.textContent = portalSelected().length + ' of ' + selBoxes.length + ' selected';
          var saved = document.getElementById('portalSelSaved'); if (saved) saved.style.display = 'none';
        });
      }""",
"""      var selBoxes = document.querySelectorAll('.portal-sel');
      function portalApplyRules() {
        var norm = normalizePortalSelection(PORTAL_RULES, portalSelected());
        var forced = portalForcedReasons(PORTAL_RULES, norm);
        for (var x = 0; x < selBoxes.length; x++) {
          var bx = selBoxes[x], idx = parseInt(bx.getAttribute('data-idx'), 10);
          bx.checked = norm.indexOf(idx) !== -1;
          if (!bx.classList.contains('stage-locked')) bx.disabled = !!forced[idx];
          var row = bx.closest('.portal-service-row');
          if (row) { if (bx.checked) row.classList.remove('unselected'); else row.classList.add('unselected'); }
          var why = document.querySelector('.pforced[data-forced-for="' + idx + '"]');
          if (why) { why.textContent = forced[idx] ? '🔒 ' + forced[idx] : ''; why.style.display = forced[idx] ? 'block' : 'none'; }
        }
        var sum = document.getElementById('portalSelSummary');
        if (sum) sum.textContent = norm.length + ' of ' + selBoxes.length + ' selected';
      }
      for (var b = 0; b < selBoxes.length; b++) {
        selBoxes[b].addEventListener('change', function() {
          portalApplyRules();
          var saved = document.getElementById('portalSelSaved'); if (saved) saved.style.display = 'none';
        });
      }
      portalApplyRules();""")

# 7. finalize QA must not drop rule fields
rep("""    proposal.client_proposal = parsed.client_proposal;
    const changesSummary""",
"""    proposal.client_proposal = carrySelectionRules(proposal.client_proposal, parsed.client_proposal);
    const changesSummary""")

# 8. revision engine learns the fields
rep(r"""- Mirror every change between recommended_services (internal) and client_proposal.recommended_solution (client-facing) so they stay in sync.\n\nOutput ONLY the complete revised proposal JSON""",
r"""- Mirror every change between recommended_services (internal) and client_proposal.recommended_solution (client-facing) so they stay in sync.\n- SELECTION RULES: in the client portal the client ticks which sections to buy. When the team asks for selection behaviour, express it ONLY with these optional fields on client_proposal.recommended_solution entries, using 0-based indexes into that same array (update them if you add, remove or reorder sections): \"requires\": [indexes] (selecting this section automatically includes those sections, which can't be unticked while it is selected), \"locked_when_only\": [indexes] (this section is forced on whenever everything else the client selected is within that list, e.g. hosting locked on when only the free build items are picked), \"lock_note\": one short client-facing sentence shown while it is locked, \"selectable\": false (an information-only row with no checkbox that is never priced). NEVER create a pseudo line item to explain how selecting works; at most add one sentence to investment_summary.payment_terms. Keep existing rule fields unless the instructions change them.\n\nOutput ONLY the complete revised proposal JSON""")

open(W, "w", encoding="utf-8").write(src)
print("patched", W)
