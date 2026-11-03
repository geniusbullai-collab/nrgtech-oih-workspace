#!/usr/bin/env python3
"""Slice 2b: two-phase client journey (initial proposal after NRG AI assessment -> demo call -> final proposal),
client section selection in the portal, phase-aware finalize/send/email drafting, admin visibility of selections."""
import os, sys, re, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
MARK = "/* NRG_AI_SLICE2B */"
if MARK in src: print("already applied"); sys.exit(0)
def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count: raise SystemExit("anchor count %d != %d for: %s" % (n, count, old[:100]))
    src = src.replace(old, new)

# ---------------- schema ----------------
rep("""  try { await env.DB.prepare("ALTER TABLE proposals ADD COLUMN project_stage TEXT").run(); } catch (e) {}
}""",
"""  try { await env.DB.prepare("ALTER TABLE proposals ADD COLUMN project_stage TEXT").run(); } catch (e) {}
  try { await env.DB.prepare("ALTER TABLE proposals ADD COLUMN proposal_phase TEXT").run(); } catch (e) {}
  try { await env.DB.prepare("ALTER TABLE proposals ADD COLUMN final_sent_at TEXT").run(); } catch (e) {}
  try { await env.DB.prepare("CREATE TABLE IF NOT EXISTS client_selections (id INTEGER PRIMARY KEY AUTOINCREMENT, proposal_id INTEGER NOT NULL, phase TEXT NOT NULL, version_number INTEGER, selected_json TEXT NOT NULL, note TEXT, created_at TEXT NOT NULL)").run(); } catch (e) {}
}
""" + MARK + """
function proposalPhaseLabel(phase) { return phase === "final" ? "Final proposal" : "Initial proposal"; }
function isMonthlyBasis(basis) { return /month/i.test(String(basis || "")); }
function selectedSectionIndexes(cp, selection) {
  const services = cp && Array.isArray(cp.recommended_solution) ? cp.recommended_solution : [];
  if (!selection || !Array.isArray(selection.selected)) return services.map(function(_, i) { return i; });
  return selection.selected.filter(function(i) { return typeof i === "number" && i >= 0 && i < services.length; });
}
function computeSelectedTotals(cp, selection) {
  const services = cp && Array.isArray(cp.recommended_solution) ? cp.recommended_solution : [];
  const idx = selectedSectionIndexes(cp, selection);
  let setup = 0, monthly = 0;
  idx.forEach(function(i) {
    const s = services[i]; if (!s || typeof s.price_low !== "number") return;
    if (isMonthlyBasis(s.price_basis)) monthly += s.price_low; else setup += s.price_low;
  });
  return { setup: setup, monthly: monthly, count: idx.length, total: services.length };
}
async function latestClientSelection(env, proposalId, phase) {
  try {
    const row = await env.DB.prepare("SELECT selected_json, note, created_at, version_number FROM client_selections WHERE proposal_id = ? AND phase = ? ORDER BY id DESC LIMIT 1").bind(proposalId, phase).first();
    if (!row) return null;
    let selected = [];
    try { selected = JSON.parse(row.selected_json || "[]"); } catch (e) {}
    return { selected: selected, note: row.note || "", created_at: row.created_at, version_number: row.version_number };
  } catch (e) { return null; }
}
async function handlePortalSaveSelections(request, env, session) {
  if (!env.DB) return new Response(JSON.stringify({ ok: false, error: "Not available right now." }), { status: 503, headers: { "content-type": "application/json" } });
  let body; try { body = await request.json(); } catch (e) { body = {}; }
  try {
    await ensureClientPortalTables(env);
    const row = await env.DB.prepare("SELECT proposal_json, proposal_phase FROM proposals WHERE id = ?").bind(session.proposalId).first();
    let proposal = null; try { proposal = row && row.proposal_json ? JSON.parse(row.proposal_json) : null; } catch (e) {}
    const cp = proposal && proposal.client_proposal;
    if (!cp) return new Response(JSON.stringify({ ok: false, error: "No proposal found." }), { status: 400, headers: { "content-type": "application/json" } });
    const services = Array.isArray(cp.recommended_solution) ? cp.recommended_solution : [];
    const selected = (Array.isArray(body.selected) ? body.selected : []).map(function(x) { return parseInt(x, 10); }).filter(function(i) { return !isNaN(i) && i >= 0 && i < services.length; });
    const note = String(body.note || "").trim().slice(0, 2000);
    const phase = row.proposal_phase === "final" ? "final" : "initial";
    let vnum = null;
    try { const v = await env.DB.prepare("SELECT MAX(version_number) AS m FROM proposal_versions WHERE proposal_id = ?").bind(session.proposalId).first(); vnum = v && v.m; } catch (e) {}
    await env.DB.prepare("INSERT INTO client_selections (proposal_id, phase, version_number, selected_json, note, created_at) VALUES (?,?,?,?,?,?)")
      .bind(session.proposalId, phase, vnum, JSON.stringify(selected), note || null, new Date().toISOString()).run();
    const names = selected.map(function(i) { return services[i].headline || services[i].category; });
    const desc = (phase === "final" ? "Client selected sections to proceed with (" : "Client marked focus sections (") + selected.length + "/" + services.length + "): " + (names.join("; ") || "none") + (note ? ". Note: " + note.slice(0, 300) : "");
    await logProjectEvent(env, session.proposalId, "client", "client_selected_sections", desc);
    return new Response(JSON.stringify({ ok: true, selected: selected, totals: computeSelectedTotals(cp, { selected: selected }) }), { headers: { "content-type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: "Could not save your selections. Please try again." }), { status: 500, headers: { "content-type": "application/json" } });
  }
}
""")

# ---------------- downpayment from selected sections ----------------
rep("""function computeDownpaymentAmount(cp) {
  const inv = cp && cp.investment_summary;
  if (!inv || typeof inv.setup_low !== "number") return null;
  return Math.round(inv.setup_low * DOWNPAYMENT_PERCENTAGE);
}""",
"""function computeDownpaymentAmount(cp, selection) {
  if (selection && Array.isArray(selection.selected)) {
    const t = computeSelectedTotals(cp, selection);
    return t.setup > 0 ? Math.round(t.setup * DOWNPAYMENT_PERCENTAGE) : (t.monthly > 0 ? Math.round(t.monthly * DOWNPAYMENT_PERCENTAGE) : null);
  }
  const inv = cp && cp.investment_summary;
  if (!inv || typeof inv.setup_low !== "number") return null;
  return Math.round(inv.setup_low * DOWNPAYMENT_PERCENTAGE);
}""")

# ---------------- portal: routes ----------------
rep("""      if (path === "/api/portal/confirm" && request.method === "POST") {""",
"""      if (path === "/api/portal/selections" && request.method === "POST") {
        return handlePortalSaveSelections(request, env, clientSession);
      }
      if (path === "/api/portal/confirm" && request.method === "POST") {""")

# ---------------- portal: confirm saves selections; checkout uses them ----------------
rep("""async function handlePortalConfirmProposal(request, env, session) {
  if (!env.DB) {
    return new Response(JSON.stringify({ ok: false, error: "Not available right now." }), { status: 503, headers: { "content-type": "application/json" } });
  }
  try {
    await advanceProjectStage(env, session.proposalId, "client_confirmed");
    await logProjectEvent(env, session.proposalId, "client", "client_confirmed", "Client confirmed the proposal.");""",
"""async function handlePortalConfirmProposal(request, env, session) {
  if (!env.DB) {
    return new Response(JSON.stringify({ ok: false, error: "Not available right now." }), { status: 503, headers: { "content-type": "application/json" } });
  }
  try {
    const phaseRow = await env.DB.prepare("SELECT proposal_phase FROM proposals WHERE id = ?").bind(session.proposalId).first();
    if (!phaseRow || phaseRow.proposal_phase !== "final") {
      return new Response(JSON.stringify({ ok: false, error: "The final proposal isn't ready to confirm yet. Book your demo call first; we'll finalize the proposal right after it." }), { status: 400, headers: { "content-type": "application/json" } });
    }
    let sel = null;
    try {
      const saved = await handlePortalSaveSelections(new Request(request.url, { method: "POST", headers: { "content-type": "application/json" }, body: await request.text() }), env, session);
      sel = await saved.json();
    } catch (e) {}
    const selCount = sel && sel.ok ? sel.selected.length : null;
    await advanceProjectStage(env, session.proposalId, "client_confirmed");
    await logProjectEvent(env, session.proposalId, "client", "client_confirmed", "Client confirmed the final proposal" + (selCount !== null ? " (" + selCount + " section" + (selCount === 1 ? "" : "s") + " selected)" : "") + ".");""")
rep("""    const amount = computeDownpaymentAmount(cp);
    if (!amount || amount <= 0) {""",
"""    const finalSel = await latestClientSelection(env, session.proposalId, "final");
    const amount = computeDownpaymentAmount(cp, finalSel);
    if (!amount || amount <= 0) {""")

# ---------------- portal dashboard: data + render ----------------
rep("""  const row = await env.DB.prepare("SELECT proposal_json, project_stage FROM proposals WHERE id = ?").bind(session.proposalId).first();
  let proposal = null;
  try { proposal = row && row.proposal_json ? JSON.parse(row.proposal_json) : null; } catch (e) {}
  const cp = (proposal && proposal.client_proposal) || null;
""",
"""  await ensureClientPortalTables(env);
  const row = await env.DB.prepare("SELECT proposal_json, project_stage, proposal_phase FROM proposals WHERE id = ?").bind(session.proposalId).first();
  let proposal = null;
  try { proposal = row && row.proposal_json ? JSON.parse(row.proposal_json) : null; } catch (e) {}
  const cp = (proposal && proposal.client_proposal) || null;
  const phase = row && row.proposal_phase === "final" ? "final" : "initial";
  const selection = await latestClientSelection(env, session.proposalId, phase);
""")
rep("""    getClientChrome("Your Proposal — NRGTech", session, renderPortalDashboardBody(cp, events, row && row.project_stage, justPaid, nda, intakeForm)),""",
    """    getClientChrome("Your Proposal — NRGTech", session, renderPortalDashboardBody(cp, events, row && row.project_stage, justPaid, nda, intakeForm, phase, selection)),""")
rep("function renderPortalDashboardBody(cp, events, projectStage, justPaid, nda, intakeForm) {",
    "function renderPortalDashboardBody(cp, events, projectStage, justPaid, nda, intakeForm, phase, selection) {\n  phase = phase === \"final\" ? \"final\" : \"initial\";\n  const locked = projectStage === \"client_confirmed\" || stageAtLeast(projectStage, \"paid\");\n  const selIdx = selectedSectionIndexes(cp, selection);")
rep("""  const servicesHtml = services.map(function(s) {
    const pb = splitPriceBasis(s.price_basis);
    const pnote = s.price_note || pb.note;
    const priceStr = fmtRange(s.price_low, s.price_high, "");
    return `<div class="portal-service-row">
      <div><div class="name">${escapeHtml(s.headline || s.category || "")}</div><div class="desc">${escapeHtml(s.description || "")}</div>${pnote ? `<div class="pnote">${escapeHtml(pnote)}</div>` : ""}</div>""",
"""  const servicesHtml = services.map(function(s, i) {
    const pb = splitPriceBasis(s.price_basis);
    const pnote = s.price_note || pb.note;
    const priceStr = fmtRange(s.price_low, s.price_high, "");
    const checked = selIdx.indexOf(i) !== -1;
    return `<div class="portal-service-row${checked ? "" : " unselected"}">
      <label class="portal-pick"><input type="checkbox" class="portal-sel" data-idx="${i}" ${checked ? "checked" : ""} ${locked ? "disabled" : ""}></label>
      <div style="flex:1; min-width:0;"><div class="name">${escapeHtml(s.headline || s.category || "")}</div><div class="desc">${escapeHtml(s.description || "")}</div>${pnote ? `<div class="pnote">${escapeHtml(pnote)}</div>` : ""}</div>""")
rep("""  .portal-service-row .pnote { font-size: 12px; color: var(--text-secondary); margin-top: 6px; font-style: italic; }""",
"""  .portal-service-row .pnote { font-size: 12px; color: var(--text-secondary); margin-top: 6px; font-style: italic; }
  .portal-pick { flex: none; padding-top: 2px; }
  .portal-pick input { width: 18px; height: 18px; accent-color: var(--accent); cursor: pointer; }
  .portal-service-row.unselected .name, .portal-service-row.unselected .desc, .portal-service-row.unselected .price { opacity: .45; }
  .portal-phase { display: inline-block; padding: 5px 12px; border-radius: 980px; font-size: 11.5px; font-weight: 700; letter-spacing: .3px; text-transform: uppercase; background: rgba(79,167,184,.15); color: var(--accent); margin-bottom: 12px; }
  .portal-phase-note { font-size: 13px; color: var(--text-secondary); line-height: 1.6; margin: 0 0 18px; padding: 12px 14px; border: 1px solid var(--border); border-radius: 10px; }
  .portal-selection-box { margin-top: 18px; padding: 16px; border: 1px solid var(--border); border-radius: 12px; }
  .portal-selection-box textarea { width: 100%; min-height: 70px; background: var(--bg-raised); border: 1px solid var(--border-strong); border-radius: 10px; padding: 10px 12px; color: var(--text); font-family: inherit; font-size: 13.5px; margin: 10px 0; resize: vertical; }""")
# confirm card condition + selections UI
rep("""    : (meetingDone || meetingBooked)
    ? `<div class="portal-card">
        <h2>Confirm Your Proposal</h2>
        <p class="sub">Ready to move forward? Confirm the proposal above and we'll get you set up with the downpayment.</p>""",
"""    : (phase === "final")
    ? `<div class="portal-card">
        <h2>Confirm Your Proposal</h2>
        <p class="sub">Ready to move forward? Make sure only the sections you want are ticked above, then confirm. Your downpayment is calculated from the selected sections.</p>""")
rep("""  return `
    <div class="portal-card">
      <h2>${escapeHtml(cp.title || "Your NRGTech Proposal")}</h2>
      <p class="sub">${escapeHtml(cp.prepared_for || "")}</p>
      <div>${servicesHtml}</div>
      <div style="margin-top:20px; padding-top:20px; border-top:1px solid var(--border);">${investHtml}</div>
    </div>""",
"""  const phaseNote = phase === "final"
    ? "This is your final proposal, prepared after our demo call. Tick the sections you'd like to proceed with, confirm, and we'll take it from there."
    : "This is an initial proposal based on your NRG AI assessment. Scope and pricing may change after our demo call. Untick anything you're not interested in so we can focus the call on what matters to you.";
  const selTotals = computeSelectedTotals(cp, { selected: selIdx });
  const selectionBox = locked
    ? `<div class="portal-selection-box"><b style="font-size:13.5px;">Selected sections: ${selTotals.count} of ${selTotals.total}</b>${selection && selection.note ? `<div style="font-size:13px; color:var(--text-secondary); margin-top:6px;">Your note: ${escapeHtml(selection.note)}</div>` : ""}</div>`
    : `<div class="portal-selection-box">
        <b style="font-size:13.5px;">${phase === "final" ? "Sections you want to proceed with" : "Which sections matter most to you?"}</b>
        <div style="font-size:12.5px; color:var(--text-secondary); margin-top:4px;" id="portalSelSummary">${selTotals.count} of ${selTotals.total} selected${selTotals.setup ? " · one-time $" + selTotals.setup.toLocaleString("en-CA") : ""}${selTotals.monthly ? " · monthly $" + selTotals.monthly.toLocaleString("en-CA") : ""}</div>
        <textarea id="portalSelNote" placeholder="Anything you'd like us to know? (optional)">${escapeHtml(selection && selection.note ? selection.note : "")}</textarea>
        <div id="portalSelError" style="display:none; color:#e08a7d; font-size:13px; margin-bottom:8px;"></div>
        <div id="portalSelSaved" style="display:none; color:var(--accent); font-size:13px; margin-bottom:8px;">Saved. Thank you!</div>
        <button type="button" class="btn btn-ghost" id="portalSelSave" onclick="portalSaveSelections()">Save my selections</button>
        ${selection ? `<span style="font-size:12px; color:var(--text-muted); margin-left:10px;">Last saved ${escapeHtml(String(selection.created_at || "").replace("T", " ").slice(0, 16))}</span>` : ""}
      </div>`;
  return `
    <div class="portal-card">
      <span class="portal-phase">${escapeHtml(proposalPhaseLabel(phase))}</span>
      <h2>${escapeHtml(cp.title || "Your NRGTech Proposal")}</h2>
      <p class="sub">${escapeHtml(cp.prepared_for || "")}</p>
      <p class="portal-phase-note">${escapeHtml(phaseNote)}</p>
      <div>${servicesHtml}</div>
      <div style="margin-top:20px; padding-top:20px; border-top:1px solid var(--border);">${investHtml}</div>
      ${selectionBox}
    </div>""")
# portal script: selections + confirm with selections
rep("""      window.portalConfirmProposal = function() {
        if (!confirm('Confirm that you want to move forward with this proposal?')) return;
        var btn = document.getElementById('portalConfirmBtn');
        var errEl = document.getElementById('portalConfirmError');
        btn.disabled = true; btn.textContent = 'Confirming…'; errEl.style.display = 'none';
        fetch('/api/portal/confirm', { method: 'POST' })""",
"""      function portalSelected() {
        var out = [];
        var boxes = document.querySelectorAll('.portal-sel');
        for (var i = 0; i < boxes.length; i++) { if (boxes[i].checked) out.push(parseInt(boxes[i].getAttribute('data-idx'), 10)); }
        return out;
      }
      function portalSelBody() {
        var noteEl = document.getElementById('portalSelNote');
        return JSON.stringify({ selected: portalSelected(), note: noteEl ? noteEl.value : '' });
      }
      var selBoxes = document.querySelectorAll('.portal-sel');
      for (var b = 0; b < selBoxes.length; b++) {
        selBoxes[b].addEventListener('change', function(e) {
          var row = e.target.closest('.portal-service-row');
          if (row) { if (e.target.checked) row.classList.remove('unselected'); else row.classList.add('unselected'); }
          var sum = document.getElementById('portalSelSummary');
          if (sum) sum.textContent = portalSelected().length + ' of ' + selBoxes.length + ' selected';
          var saved = document.getElementById('portalSelSaved'); if (saved) saved.style.display = 'none';
        });
      }
      window.portalSaveSelections = function() {
        var btn = document.getElementById('portalSelSave');
        var errEl = document.getElementById('portalSelError');
        var okEl = document.getElementById('portalSelSaved');
        if (!btn) return;
        btn.disabled = true; errEl.style.display = 'none'; okEl.style.display = 'none';
        fetch('/api/portal/selections', { method: 'POST', headers: { 'content-type': 'application/json' }, body: portalSelBody() })
          .then(function(res){ return res.json(); })
          .then(function(data){
            btn.disabled = false;
            if (data && data.ok) {
              okEl.style.display = 'block';
              var sum = document.getElementById('portalSelSummary');
              if (sum && data.totals) sum.textContent = data.totals.count + ' of ' + data.totals.total + ' selected' + (data.totals.setup ? ' · one-time $' + data.totals.setup.toLocaleString('en-CA') : '') + (data.totals.monthly ? ' · monthly $' + data.totals.monthly.toLocaleString('en-CA') : '');
            } else { errEl.textContent = (data && data.error) || 'Something went wrong. Please try again.'; errEl.style.display = 'block'; }
          })
          .catch(function(){ btn.disabled = false; errEl.textContent = 'Something went wrong. Please try again.'; errEl.style.display = 'block'; });
      };
      window.portalConfirmProposal = function() {
        var count = portalSelected().length;
        if (!count) { alert('Please tick at least one section to proceed with.'); return; }
        if (!confirm('Confirm that you want to move forward with the ' + count + ' selected section' + (count === 1 ? '' : 's') + '?')) return;
        var btn = document.getElementById('portalConfirmBtn');
        var errEl = document.getElementById('portalConfirmError');
        btn.disabled = true; btn.textContent = 'Confirming…'; errEl.style.display = 'none';
        fetch('/api/portal/confirm', { method: 'POST', headers: { 'content-type': 'application/json' }, body: portalSelBody() })""")
# meeting card copy for initial phase
rep("""        <h2>Book Your Demo Meeting</h2>
        <p class="sub">Once you've reviewed the proposal above, the next step is a short call with our team to walk through it together.</p>""",
"""        <h2>Book Your Demo Meeting</h2>
        <p class="sub">Once you've reviewed the initial proposal above and saved your selections, the next step is a short demo call with our team. We'll finalize the proposal right after it, based on what we discuss.</p>""")
# downpayment shown in portal cards uses selection
rep("""  const downpayment = computeDownpaymentAmount(cp);
  const confirmPayCardHtml = projectStage === "paid\"""",
"""  const downpayment = computeDownpaymentAmount(cp, selection && phase === "final" ? selection : null);
  const confirmPayCardHtml = projectStage === "paid\"""")

# ---------------- event labels ----------------
rep("""  sent_to_client: "Proposal sent to you",""",
"""  sent_to_client: "Proposal sent to you",
  final_proposal_sent: "Final proposal sent to you",
  client_selected_sections: "You saved your section selections",""")

# ---------------- finalize: phase-aware ----------------
rep("""async function handleAdminFinalizeProposal(request, env, id) {
  if (!env.DB || !env.ANTHROPIC_API_KEY) {
    return new Response(JSON.stringify({ ok: false, error: "Finalize is not available right now." }), { status: 503, headers: { "content-type": "application/json" } });
  }
  try {
    const row = await env.DB.prepare("SELECT proposal_json, client_access_token, project_stage FROM proposals WHERE id = ?").bind(id).first();""",
"""async function handleAdminFinalizeProposal(request, env, id) {
  if (!env.DB || !env.ANTHROPIC_API_KEY) {
    return new Response(JSON.stringify({ ok: false, error: "Finalize is not available right now." }), { status: 503, headers: { "content-type": "application/json" } });
  }
  let requestedPhase = null;
  try { const b = await request.json(); requestedPhase = b && (b.phase === "final" || b.phase === "initial") ? b.phase : null; } catch (e) {}
  try {
    await ensureClientPortalTables(env);
    const row = await env.DB.prepare("SELECT proposal_json, client_access_token, project_stage, proposal_phase FROM proposals WHERE id = ?").bind(id).first();
    const phase = requestedPhase || (stageAtLeast(row && row.project_stage, "meeting_done") ? "final" : "initial");""")
rep("""      "UPDATE proposals SET proposal_json = ?, client_access_token = ?, project_stage = ? WHERE id = ?"
    ).bind(JSON.stringify(proposal), accessToken, stageToSet, id).run();""",
"""      "UPDATE proposals SET proposal_json = ?, client_access_token = ?, project_stage = ?, proposal_phase = ? WHERE id = ?"
    ).bind(JSON.stringify(proposal), accessToken, stageToSet, phase, id).run();""")
rep("""      ).bind(id, nextVersion, JSON.stringify(proposal), "Finalize QA pass: " + changesSummary, new Date().toISOString()).run();""",
    """      ).bind(id, nextVersion, JSON.stringify(proposal), "Finalize QA pass (" + phase + " proposal): " + changesSummary, new Date().toISOString()).run();""")
rep("""    await logProjectEvent(env, id, "admin", "finalized", changesSummary);
    await advanceProposalStatus(env, id, "proposal_final");

    return new Response(JSON.stringify({ ok: true, changesSummary: changesSummary, versionNumber: nextVersion }), { headers: { "content-type": "application/json" } });""",
"""    await logProjectEvent(env, id, "admin", "finalized", proposalPhaseLabel(phase) + " finalized. " + changesSummary);
    await advanceProposalStatus(env, id, "proposal_final");

    return new Response(JSON.stringify({ ok: true, changesSummary: changesSummary, versionNumber: nextVersion, phase: phase }), { headers: { "content-type": "application/json" } });""")

# ---------------- send email: phase-aware event ----------------
rep("""      const stageRow = await env.DB.prepare("SELECT project_stage, client_access_token FROM proposals WHERE id = ?").bind(id).first();
      if (stageRow && stageRow.client_access_token && stageRow.project_stage === "finalized") {
        await env.DB.prepare("UPDATE proposals SET project_stage = 'sent' WHERE id = ?").bind(id).run();
        await logProjectEvent(env, id, "admin", "sent_to_client", "Emailed proposal to client: \\"" + subject + "\\"");
        await advanceProposalStatus(env, id, "proposal_sent");
      }""",
"""      const stageRow = await env.DB.prepare("SELECT project_stage, client_access_token, proposal_phase, final_sent_at FROM proposals WHERE id = ?").bind(id).first();
      if (stageRow && stageRow.client_access_token && stageRow.project_stage === "finalized") {
        await env.DB.prepare("UPDATE proposals SET project_stage = 'sent' WHERE id = ?").bind(id).run();
        await logProjectEvent(env, id, "admin", "sent_to_client", proposalPhaseLabel(stageRow.proposal_phase) + " emailed to client: \\"" + subject + "\\"");
        await advanceProposalStatus(env, id, "proposal_sent");
      } else if (stageRow && stageRow.client_access_token && stageRow.proposal_phase === "final" && !stageRow.final_sent_at) {
        await env.DB.prepare("UPDATE proposals SET final_sent_at = ? WHERE id = ?").bind(new Date().toISOString(), id).run();
        await logProjectEvent(env, id, "admin", "final_proposal_sent", "Final proposal emailed to client: \\"" + subject + "\\"");
      }""")

# ---------------- draft email prompt + context ----------------
DRAFT_PROMPT = """You are NRG AI, drafting the email NRGTech's team sends to a client whose proposal is ready in their secure client portal. You receive a JSON object with: clientName, proposalTitle, portalUrl, phase ("initial" or "final"), hasAccount (true if the client already created their portal account), demoDone (true if the demo call already happened), focusSections (section names the client marked earlier, may be empty).

Facts you must get right:
- If phase is "initial": the client completed an online assessment conversation with NRG AI on nrgtech.ca. They have NOT had a call, meeting, or demo with the team yet; never imply one happened. Say the team reviewed that assessment and prepared an initial proposal. State clearly that it is a starting point and that scope and pricing may change after the demo call. Explain that in the portal they can review it, tick the sections they want to focus on, and book a short demo call; after the call NRGTech finalizes the proposal.
- If phase is "final": if demoDone, thank them for the demo call and say the final proposal reflects what was discussed; if focusSections is non-empty, mention that the sections they marked earlier were taken into account. Explain that in the portal they can select the sections they want to proceed with, confirm, and pay the deposit to get the project scheduled.
- Account: if hasAccount is true, tell them to log in at the portal link; otherwise explain they need to create an account using this exact email address at the link.
- Do not mention pricing figures, do not use markdown, no bullet lists. 3 to 5 short paragraphs, warm and plain-spoken, signed off as the NRGTech team.

Output ONLY a single valid JSON object with exactly these fields:
{ "subject": "specific, warm subject line", "body": "the full email body as plain text with blank lines between paragraphs" }
Output nothing but the JSON object."""
m = re.search(r'^const NRG_AI_DRAFT_SEND_EMAIL_PROMPT = ".*?";$', src, re.M)
if not m: raise SystemExit("draft email prompt not found")
src = src[:m.start()] + "const NRG_AI_DRAFT_SEND_EMAIL_PROMPT = " + json.dumps(DRAFT_PROMPT) + ";" + src[m.end():]
rep("""    const row = await env.DB.prepare("SELECT proposal_json, contact_name, contact_email, client_access_token FROM proposals WHERE id = ?").bind(id).first();
    if (!row || !row.proposal_json) {
      return new Response(JSON.stringify({ ok: false, error: "No proposal found." }), { status: 404, headers: { "content-type": "application/json" } });
    }""",
"""    await ensureClientPortalTables(env);
    const row = await env.DB.prepare("SELECT proposal_json, contact_name, contact_email, client_access_token, proposal_phase, project_stage FROM proposals WHERE id = ?").bind(id).first();
    if (!row || !row.proposal_json) {
      return new Response(JSON.stringify({ ok: false, error: "No proposal found." }), { status: 404, headers: { "content-type": "application/json" } });
    }
    let hasAccount = false;
    try { hasAccount = !!(await env.DB.prepare("SELECT id FROM client_users WHERE proposal_id = ? LIMIT 1").bind(id).first()); } catch (e) {}
    const initialSel = await latestClientSelection(env, id, "initial");
    let focusSections = [];
    try {
      const cpx = JSON.parse(row.proposal_json).client_proposal;
      focusSections = selectedSectionIndexes(cpx, initialSel).map(function(i) { return cpx.recommended_solution[i].headline || cpx.recommended_solution[i].category; });
      if (!initialSel) focusSections = [];
    } catch (e) {}""")
rep("""    const portalUrl = "https://nrgtech.ca/portal/signup?token=" + row.client_access_token;
    const promptContext = JSON.stringify({
      clientName: row.contact_name || "there",
      clientEmail: row.contact_email || "",
      proposalTitle: cp.title || "Your NRGTech Proposal",
      portalUrl: portalUrl
    });""",
"""    const portalUrl = hasAccount ? "https://nrgtech.ca/portal/login" : "https://nrgtech.ca/portal/signup?token=" + row.client_access_token;
    const promptContext = JSON.stringify({
      clientName: row.contact_name || "there",
      clientEmail: row.contact_email || "",
      proposalTitle: cp.title || "Your NRGTech Proposal",
      portalUrl: portalUrl,
      phase: row.proposal_phase === "final" ? "final" : "initial",
      hasAccount: hasAccount,
      demoDone: stageAtLeast(row.project_stage, "meeting_done"),
      focusSections: focusSections
    });""")

# ---------------- document: phase banner ----------------
rep("""  const row = await env.DB.prepare("SELECT proposal_json, created_at FROM proposals WHERE id = ?").bind(id).first();
  if (!row) {
    return new Response(getAdminChrome("Not Found — NRGTech Admin", "proposals", session, `<div class="admin-card"><div class="admin-empty">Inquiry not found.</div></div>`), {""",
"""  await ensureClientPortalTables(env);
  const row = await env.DB.prepare("SELECT proposal_json, created_at, proposal_phase FROM proposals WHERE id = ?").bind(id).first();
  if (!row) {
    return new Response(getAdminChrome("Not Found — NRGTech Admin", "proposals", session, `<div class="admin-card"><div class="admin-empty">Inquiry not found.</div></div>`), {""")
rep("""  if (!proposal) proposal = blankProposal();
  return new Response(renderProposalDocumentPage(proposal, id, createdAt, versionLabel), {""",
"""  if (!proposal) proposal = blankProposal();
  proposal.proposal_phase = row.proposal_phase === "final" ? "final" : "initial";
  return new Response(renderProposalDocumentPage(proposal, id, createdAt, versionLabel), {""")
rep("""        <div class="pdoc-prepared-for">Prepared for ${escapeHtml(cp.prepared_for || c.name || "")}</div>
      </div>""",
"""        <div class="pdoc-prepared-for">Prepared for ${escapeHtml(cp.prepared_for || c.name || "")}</div>
        <div class="pdoc-phase">${proposal.proposal_phase === "final" ? "Final proposal, prepared after our demo call." : "Initial proposal based on your NRG AI assessment. Scope and pricing are subject to change after our demo call."}</div>
      </div>""")
rep("""        <div>This proposal is valid for 30 days from the date above. Questions? info@nrgtech.ca</div>""",
"""        <div>${proposal.proposal_phase === "final" ? "This proposal is valid for 30 days from the date above." : "Initial proposal: scope and pricing will be confirmed after our demo call."} Questions? info@nrgtech.ca</div>""")
rep("""  .pdoc-price-note { font-size: 12.5px; font-weight: 400; color: var(--text-secondary); margin-top: 4px; font-style: italic; }""",
"""  .pdoc-price-note { font-size: 12.5px; font-weight: 400; color: var(--text-secondary); margin-top: 4px; font-style: italic; }
  .pdoc-phase { display: inline-block; margin-top: 16px; padding: 8px 14px; border: 1px solid var(--border); border-radius: 10px; font-size: 12.5px; color: var(--text-secondary); }""")

# ---------------- admin detail: phase-aware finalize, selections card ----------------
rep("""  const isFinalized = proposal.project_stage === "finalized" || proposal.project_stage === "sent";""",
"""  const currentIsQaPass = !!(versions[0] && /^Finalize QA pass/.test(String(versions[0].revision_notes || "")));
  const isFinalized = currentIsQaPass || ((proposal.project_stage === "finalized" || proposal.project_stage === "sent") && versions.length === 0);
  const demoDone = stageAtLeast(proposal.project_stage, "meeting_done");
  const currentPhase = proposal.proposal_phase === "final" ? "final" : "initial";
  let selInitial = null, selFinal = null;
  try { selInitial = await latestClientSelection(env, id, "initial"); selFinal = await latestClientSelection(env, id, "final"); } catch (e) {}""")
rep("""        const finalizeControl = isCurrent && canFinalize
          ? (isFinalized
              ? `<span style="color:#4fa7b8; font-weight:600;">✓ Finalized</span>`
              : `<button type="button" class="admin-btn" id="finalizeBtn" onclick="runFinalize()">Finalize →</button>`)
          : "";""",
"""        const finalizeControl = isCurrent && canFinalize
          ? (isFinalized
              ? `<span style="color:#4fa7b8; font-weight:600;">✓ Finalized as ${escapeHtml(proposalPhaseLabel(currentPhase).toLowerCase())}</span>`
              : (demoDone
                  ? `<span style="display:flex; gap:8px; flex-wrap:wrap;"><button type="button" class="admin-btn primary" onclick="runFinalize('final', this)">Finalize Final Proposal →</button><button type="button" class="admin-btn" onclick="runFinalize('initial', this)">Finalize as Initial</button></span>`
                  : `<span style="display:flex; gap:8px; flex-wrap:wrap;"><button type="button" class="admin-btn primary" onclick="runFinalize('initial', this)">Finalize Initial Proposal →</button><button type="button" class="admin-btn" onclick="runFinalize('final', this)">Finalize as Final</button></span>`))
          : "";""")
rep("""      window.runFinalize = function() {
        var btn = document.getElementById('finalizeBtn');
        if (!btn) return;
        btn.disabled = true;
        btn.textContent = 'Checking with NRG AI…';
        fetch('/api/admin/proposals/' + proposalId + '/finalize', { method: 'POST' })""",
"""      window.runFinalize = function(phase, btn) {
        if (!btn) return;
        var label = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Checking with NRG AI…';
        fetch('/api/admin/proposals/' + proposalId + '/finalize', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ phase: phase }) })""")
rep("""            } else {
              btn.disabled = false;
              btn.textContent = 'Finalize →';
              alert((data && data.error) || 'Something went wrong. Please try again.');
            }
          })
          .catch(function(){
            btn.disabled = false;
            btn.textContent = 'Finalize →';
            alert('Something went wrong. Please try again.');
          });
      };""",
"""            } else {
              btn.disabled = false;
              btn.textContent = label;
              alert((data && data.error) || 'Something went wrong. Please try again.');
            }
          })
          .catch(function(){
            btn.disabled = false;
            btn.textContent = label;
            alert('Something went wrong. Please try again.');
          });
      };""")
rep("""          <p style="font-size:13px; color:#a1a1a6; line-height:1.6; margin-bottom:16px;">NRG AI's initial proposal is Version 1. Every Regenerate adds a version. Finalize the current version when you are happy with it, with or without regenerating.</p>""",
"""          <p style="font-size:13px; color:#a1a1a6; line-height:1.6; margin-bottom:16px;">NRG AI's first proposal is Version 1; every revision adds a version. Finalize the current version as the <b>initial proposal</b> (sent after the NRG AI assessment, before the demo call) or as the <b>final proposal</b> (after the demo call). Current phase: <b style="color:#4fa7b8;">${escapeHtml(proposalPhaseLabel(currentPhase))}</b>${proposal.final_sent_at ? " · final sent " + escapeHtml(String(proposal.final_sent_at).slice(0, 10)) : ""}</p>
          ${(selInitial || selFinal) ? `<div style="margin-bottom:16px; padding:12px 14px; border:1px solid rgba(79,167,184,.45); border-radius:10px; background:rgba(79,167,184,.06);"><b style="font-size:13px;">Client's section selections</b>${[["initial", selInitial], ["final", selFinal]].map(function(pair) { const sel = pair[1]; if (!sel) return ""; const names = (function() { try { const cpx = proposalJson && proposalJson.client_proposal; return selectedSectionIndexes(cpx, sel).map(function(i) { return cpx.recommended_solution[i].headline || cpx.recommended_solution[i].category; }); } catch (e) { return []; } })(); return `<div style="margin-top:8px; font-size:13px; line-height:1.6;"><b>${escapeHtml(proposalPhaseLabel(pair[0]))}</b> (${escapeHtml(String(sel.created_at || "").replace("T", " ").slice(0, 16))}${sel.version_number ? ", on Version " + escapeHtml(String(sel.version_number)) : ""}): ${names.length ? names.map(function(n) { return "<span style=\\"display:inline-block; margin:2px 4px 2px 0; padding:2px 8px; border-radius:980px; background:rgba(79,167,184,.15);\\">" + escapeHtml(n) + "</span>"; }).join("") : "<i>no sections selected</i>"}${sel.note ? "<div style=\\"color:#a1a1a6; margin-top:4px;\\">Note: " + escapeHtml(sel.note) + "</div>" : ""}</div>`; }).join("")}</div>` : ""}""")
rep("""        <p style="font-size:13px; color:#a1a1a6; line-height:1.6; margin-bottom:12px;">Status: <b style="color:#4fa7b8;">${escapeHtml(proposal.project_stage || "finalized")}</b></p>""",
"""        <p style="font-size:13px; color:#a1a1a6; line-height:1.6; margin-bottom:12px;">Status: <b style="color:#4fa7b8;">${escapeHtml(proposal.project_stage || "finalized")}</b> · Proposal phase: <b style="color:#4fa7b8;">${escapeHtml(proposalPhaseLabel(currentPhase))}</b></p>""")
# revision chat handler: make sure columns exist
rep("""      const row = await env.DB.prepare("SELECT proposal_json, project_stage, proposal_phase, transcript FROM proposals WHERE id = ?").bind(id).first();
      const proposal = row && row.proposal_json ? JSON.parse(row.proposal_json) : null;
      if (proposal) {
        const cpCompact""",
"""      await ensureClientPortalTables(env);
      const row = await env.DB.prepare("SELECT proposal_json, project_stage, proposal_phase, transcript FROM proposals WHERE id = ?").bind(id).first();
      const proposal = row && row.proposal_json ? JSON.parse(row.proposal_json) : null;
      if (proposal) {
        const cpCompact""")

open(W, "w", encoding="utf-8").write(src)
print("slice 2b applied")
