#!/usr/bin/env python3
"""Phase 4: proposal pipeline = save lead first -> extract facts/gaps/lead score -> generate -> critique -> (regenerate once) -> update row.
Admin detail shows gaps, lead score, QA review. Frontend shows an honest progress message during submit."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
MARK = "/* NRG_AI_PHASE4 */"
if MARK in src: print("phase 4 already applied"); sys.exit(0)
def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count: raise SystemExit("anchor count %d != %d for: %s" % (n, count, old[:100]))
    src = src.replace(old, new)

prompts = MARK + r'''
const NRG_AI_EXTRACT_PROMPT = "You are NRGTech's senior account manager reading a discovery-call transcript between NRG AI and a real estate professional. Extract structured facts for the delivery team. Be strictly faithful to the transcript: use null for anything not said, never infer contact details, and quote the visitor's own words for pain points where possible.\n\nOutput ONLY a single valid JSON object (no code fences) with exactly these fields:\n{\n  \"contact\": { \"name\": string|null, \"email\": string|null, \"phone\": string|null, \"business_name\": string|null, \"business_type\": \"solo\"|\"team\"|\"brokerage\"|null, \"team_size\": string|null, \"location\": string|null },\n  \"language\": \"en\"|\"fr\"|\"mixed\",\n  \"current_state\": { \"website_url\": string|null, \"website_platform\": string|null, \"crm\": string|null, \"marketing_channels\": [string], \"pain_points\": [string] },\n  \"goals\": [string],\n  \"needs\": [ { \"area\": string, \"detail\": string, \"priority\": \"high\"|\"medium\"|\"low\" } ],\n  \"integrations_needed\": [string],\n  \"budget\": { \"range\": string|null, \"model\": \"monthly\"|\"one-time\"|\"unsure\"|null },\n  \"timeline\": string|null,\n  \"decision_process\": string|null,\n  \"competitive_context\": string|null,\n  \"tool_findings\": string|null (one-paragraph summary of any website audit or tool findings in the transcript),\n  \"gaps\": [ { \"field\": string, \"why_it_matters\": string, \"suggested_question\": string } ] (specific things the team should still confirm before quoting; 0 to 8 items; do not list things that were actually answered),\n  \"red_flags\": [string] (e.g. looks like a test or spam conversation, inconsistent answers, competitor research, no real contact details),\n  \"lead_score\": { \"fit\": 1-5, \"urgency\": 1-5, \"budget_signal\": 1-5, \"intent\": 1-5, \"total\": 4-20, \"rationale\": string (one or two sentences) }\n}\nOutput nothing but the JSON object.";

const NRG_AI_CRITIQUE_PROMPT = "You are NRGTech's most senior account manager doing a quality review of a draft proposal before it reaches the team. You will receive the discovery transcript, extracted facts, and the draft proposal JSON. Judge whether the draft is grounded and client-ready. Check specifically:\n1. Every recommended service is justified by something the visitor actually said or by a tool finding; flag anything speculative or padded.\n2. Nothing contradicts stated constraints (business segment, budget model, timeline, decision process, language).\n3. Contact fields match the transcript exactly.\n4. client_proposal contains no internal language (no margin, catalog, discount, or market-comparison wording), deliverables are specific to this client, and the tone is professional.\n5. The tier recommendation (if any) is coherent with the itemized services.\nDo not judge dollar amounts; pricing is applied from a fixed catalog automatically.\n\nOutput ONLY a single valid JSON object (no code fences):\n{\n  \"overall\": \"ready\"|\"needs_fixes\",\n  \"quality_score\": 1-10,\n  \"issues\": [ { \"severity\": \"high\"|\"medium\"|\"low\", \"where\": string, \"problem\": string, \"fix\": string } ],\n  \"revision_notes\": string (imperative instructions for regenerating the proposal that fix every high and medium issue; empty string if overall is ready)\n}\nOutput nothing but the JSON object.";

async function nrgAiExtractFacts(env, transcriptText) {
  try {
    const result = await callClaude(env, NRG_AI_EXTRACT_PROMPT, [{ role: "user", content: "Conversation transcript:\n\n" + transcriptText }], 3500);
    const parsed = parseProposalJson(result.text);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch (e) { return null; }
}
async function nrgAiCritiqueProposal(env, transcriptText, extraction, proposal) {
  try {
    const p = Object.assign({}, proposal);
    delete p.extraction; delete p.qa_review;
    const content = "Conversation transcript:\n\n" + transcriptText + "\n\nExtracted facts:\n" + JSON.stringify(extraction || {}).slice(0, 12000) + "\n\nDraft proposal JSON:\n" + JSON.stringify(p).slice(0, 40000);
    const result = await callClaude(env, NRG_AI_CRITIQUE_PROMPT, [{ role: "user", content: content }], 2500);
    const parsed = parseProposalJson(result.text);
    if (!parsed || typeof parsed !== "object") return null;
    parsed.issues = Array.isArray(parsed.issues) ? parsed.issues : [];
    return parsed;
  } catch (e) { return null; }
}
async function nrgAiProposalPipeline(env, transcriptText) {
  const extraction = await nrgAiExtractFacts(env, transcriptText);
  const factsBlock = extraction ? "\n\nSTRUCTURED FACTS extracted from this transcript by a prior step (use them, but the transcript wins on any conflict):\n" + JSON.stringify(extraction).slice(0, 12000) : "";
  let proposal = await generateProposal(env, transcriptText + factsBlock);
  let critique = null, regenerated = false;
  if (proposal && typeof proposal === "object") {
    critique = await nrgAiCritiqueProposal(env, transcriptText, extraction, proposal);
    const needsFix = critique && critique.overall === "needs_fixes" && critique.issues.some(function(i) { return i.severity === "high" || i.severity === "medium"; }) && critique.revision_notes;
    if (needsFix) {
      const second = await generateProposal(env, transcriptText + factsBlock, "QUALITY REVIEW FIXES (apply all): " + critique.revision_notes);
      if (second && typeof second === "object") { proposal = second; regenerated = true; }
    }
  }
  if (!proposal || typeof proposal !== "object") proposal = blankProposal();
  proposal.extraction = extraction;
  proposal.information_gaps = extraction && Array.isArray(extraction.gaps) ? extraction.gaps : [];
  proposal.red_flags = extraction && Array.isArray(extraction.red_flags) ? extraction.red_flags : [];
  proposal.lead_score = extraction && extraction.lead_score ? extraction.lead_score : null;
  proposal.qa_review = critique ? Object.assign({ regenerated: regenerated }, critique) : null;
  if (extraction && extraction.contact) {
    proposal.contact = proposal.contact || {};
    ["name", "email", "phone", "business_name", "business_type", "team_size", "location"].forEach(function(k) {
      if (!proposal.contact[k] && extraction.contact[k]) proposal.contact[k] = extraction.contact[k];
    });
  }
  return proposal;
}

'''
rep("async function handleNrgAiFinalize(request, env, ctx) {", prompts + "async function handleNrgAiFinalize(request, env, ctx) {")

# --- finalize: save first, then pipeline, then update ----------------------------
rep("""  let proposal = await generateProposal(env, transcriptText);

  if (!proposal || typeof proposal !== "object") {
    proposal = blankProposal();
  }""",
"""  const preCreatedAt = new Date().toISOString();
  let preProposalId = null;
  if (env.DB) {
    try {
      await ensureNrgAiTables(env);
      const pre = await env.DB.prepare("INSERT INTO proposals (created_at, transcript, marketing_consent, needs_summary, session_id, open_questions) VALUES (?,?,?,?,?,?)")
        .bind(preCreatedAt, transcriptText, marketingConsent ? 1 : 0, "Processing — NRG AI is preparing the assessment.", finalizeSessionId, openQuestions.length ? JSON.stringify(openQuestions) : null).run();
      preProposalId = pre && pre.meta ? pre.meta.last_row_id : null;
    } catch (e) { preProposalId = null; }
  }

  const pipelineWork = nrgAiProposalPipeline(env, transcriptText);
  if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(pipelineWork.catch(function() {}));
  let proposal = null;
  try { proposal = await pipelineWork; } catch (e) { proposal = null; }

  if (!proposal || typeof proposal !== "object") {
    proposal = blankProposal();
  }""")
# Replace the INSERT with an UPDATE when a pre-row exists
rep("""  if (env.DB) {
    try {
      const insertResult = await env.DB.prepare(
        "INSERT INTO proposals (created_at, contact_name, contact_email, contact_phone, business_name, business_type, current_state, needs_summary, recommended_categories, cost_estimate_low, cost_estimate_high, cost_estimate_basis, timeline_estimate, urgency, notes, transcript, marketing_consent, proposal_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)"
      ).bind(
        createdAt,""",
"""  if (env.DB) {
    try {
      const insertResult = preProposalId ? await env.DB.prepare(
        "UPDATE proposals SET contact_name=?, contact_email=?, contact_phone=?, business_name=?, business_type=?, current_state=?, needs_summary=?, recommended_categories=?, cost_estimate_low=?, cost_estimate_high=?, cost_estimate_basis=?, timeline_estimate=?, urgency=?, notes=?, proposal_json=? WHERE id=?"
      ).bind(
        proposal.contact.name || null,
        proposal.contact.email || null,
        proposal.contact.phone || null,
        proposal.contact.business_name || null,
        proposal.contact.business_type || null,
        proposal.current_state.pain_points || proposal.current_state.website || null,
        proposal.executive_summary || null,
        JSON.stringify(proposal.recommended_services.map(function(s) { return s.category; })),
        (typeof proposal.total_estimate.setup_low === "number") ? proposal.total_estimate.setup_low : ((typeof proposal.total_estimate.monthly_low === "number") ? proposal.total_estimate.monthly_low : null),
        (typeof proposal.total_estimate.setup_high === "number") ? proposal.total_estimate.setup_high : ((typeof proposal.total_estimate.monthly_high === "number") ? proposal.total_estimate.monthly_high : null),
        proposal.total_estimate.basis_notes || null,
        (proposal.timeline_phases[0] && proposal.timeline_phases[0].duration) || null,
        proposal.urgency || null,
        proposal.next_steps || null,
        JSON.stringify(proposal),
        preProposalId
      ).run() : await env.DB.prepare(
        "INSERT INTO proposals (created_at, contact_name, contact_email, contact_phone, business_name, business_type, current_state, needs_summary, recommended_categories, cost_estimate_low, cost_estimate_high, cost_estimate_basis, timeline_estimate, urgency, notes, transcript, marketing_consent, proposal_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)"
      ).bind(
        createdAt,""")
rep("""      proposalId = insertResult && insertResult.meta ? insertResult.meta.last_row_id : null;
""",
"""      proposalId = preProposalId || (insertResult && insertResult.meta ? insertResult.meta.last_row_id : null);
""")

# --- admin detail: gaps, lead score, QA -------------------------------------------
rep("""          ${Array.isArray(proposalJson.open_questions) && proposalJson.open_questions.length ? `<div style="margin-top:14px; padding:12px 14px; border:1px solid rgba(255,184,0,.45); border-radius:10px; background:rgba(255,184,0,.06);">""",
"""          ${proposalJson.lead_score && typeof proposalJson.lead_score.total === "number" ? `<p class="admin-kv" style="margin-top:14px;"><b>Lead Score</b> ${escapeHtml(String(proposalJson.lead_score.total))}/20 &nbsp;<span style="color:#a1a1a6; font-size:12px;">fit ${escapeHtml(String(proposalJson.lead_score.fit))} · urgency ${escapeHtml(String(proposalJson.lead_score.urgency))} · budget ${escapeHtml(String(proposalJson.lead_score.budget_signal))} · intent ${escapeHtml(String(proposalJson.lead_score.intent))}</span><br><span style="font-size:12.5px; color:#a1a1a6;">${escapeHtml(proposalJson.lead_score.rationale || "")}</span></p>` : ""}
          ${Array.isArray(proposalJson.red_flags) && proposalJson.red_flags.length ? `<div style="margin-top:14px; padding:12px 14px; border:1px solid rgba(255,80,80,.45); border-radius:10px; background:rgba(255,80,80,.06);"><b style="font-size:13px;">Red flags</b><ul style="margin:8px 0 0; padding-left:18px; font-size:13px; line-height:1.6;">${proposalJson.red_flags.map(function(q) { return "<li>" + escapeHtml(q) + "</li>"; }).join("")}</ul></div>` : ""}
          ${Array.isArray(proposalJson.information_gaps) && proposalJson.information_gaps.length ? `<div style="margin-top:14px; padding:12px 14px; border:1px solid rgba(79,167,184,.45); border-radius:10px; background:rgba(79,167,184,.06);"><b style="font-size:13px;">Still to confirm before quoting (${proposalJson.information_gaps.length})</b><ul style="margin:8px 0 0; padding-left:18px; font-size:13px; line-height:1.6;">${proposalJson.information_gaps.map(function(g) { return "<li><b>" + escapeHtml(g.field || "") + "</b>: " + escapeHtml(g.why_it_matters || "") + (g.suggested_question ? " <span style=\\"color:#a1a1a6;\\">Ask: " + escapeHtml(g.suggested_question) + "</span>" : "") + "</li>"; }).join("")}</ul></div>` : ""}
          ${proposalJson.qa_review ? `<p class="admin-kv" style="margin-top:14px;"><b>QA Review</b> ${escapeHtml(proposalJson.qa_review.overall || "n/a")}${typeof proposalJson.qa_review.quality_score === "number" ? " · quality " + escapeHtml(String(proposalJson.qa_review.quality_score)) + "/10" : ""}${proposalJson.qa_review.regenerated ? " · regenerated once after review" : ""}${Array.isArray(proposalJson.qa_review.issues) && proposalJson.qa_review.issues.length ? `<ul style="margin:8px 0 0; padding-left:18px; font-size:12.5px; line-height:1.6; color:#a1a1a6;">${proposalJson.qa_review.issues.slice(0, 6).map(function(i) { return "<li>[" + escapeHtml(i.severity || "") + "] " + escapeHtml(i.problem || "") + "</li>"; }).join("")}</ul>` : ""}</p>` : ""}
          ${Array.isArray(proposalJson.open_questions) && proposalJson.open_questions.length ? `<div style="margin-top:14px; padding:12px 14px; border:1px solid rgba(255,184,0,.45); border-radius:10px; background:rgba(255,184,0,.06);">""")

# --- frontend: honest progress while submitting --------------------------------------
rep("""  function submitFinal() {
    summaryConfirmBtn.disabled = true;
    summaryBackBtn.disabled = true;
    fetch('/api/nrg-ai/finalize', {""",
"""  function submitFinal() {
    summaryConfirmBtn.disabled = true;
    summaryBackBtn.disabled = true;
    summaryPanelEl.style.display = 'none';
    summaryLoadingEl.textContent = 'Sending your assessment to the team. NRG AI is preparing the internal write-up, which can take about a minute. Please keep this page open.';
    summaryLoadingEl.style.display = 'block';
    fetch('/api/nrg-ai/finalize', {""")
rep("""    }).then(function() {
      summaryPanelEl.style.display = 'none';
      doneEl.style.display = 'block';
      stage = 'done';
    }).catch(function() {
      summaryPanelEl.style.display = 'none';
      doneEl.style.display = 'block';
      stage = 'done';
    });""",
"""    }).then(function() {
      summaryLoadingEl.style.display = 'none';
      doneEl.style.display = 'block';
      stage = 'done';
      try { localStorage.removeItem('nrgAiSession'); } catch (e) {}
    }).catch(function() {
      summaryLoadingEl.style.display = 'none';
      doneEl.style.display = 'block';
      stage = 'done';
      try { localStorage.removeItem('nrgAiSession'); } catch (e) {}
    });""")

open(W, "w", encoding="utf-8").write(src)
print("phase 4 patch applied")
