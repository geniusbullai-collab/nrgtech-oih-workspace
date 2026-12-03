#!/usr/bin/env python3
"""Slice 2a: targeted proposal revision (edit the current/base version JSON instead of rebuilding from the transcript),
Opus-powered revision chat with full proposal context and version awareness, base-version picker, price_note field."""
import os, sys, re, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
MARK = "/* NRG_AI_SLICE2A */"
if MARK in src: print("already applied"); sys.exit(0)
def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count: raise SystemExit("anchor count %d != %d for: %s" % (n, count, old[:100]))
    src = src.replace(old, new)

REVISE_PROMPT = """You are NRGTech's most senior account manager editing an EXISTING client proposal. You receive: the discovery transcript, the CURRENT PROPOSAL JSON (the full object, including client_proposal), the NRGTech pricing catalog and tier packages, and the team's REVISION INSTRUCTIONS (a conversation between the NRGTech team and NRG AI that ends with a confirmed list of changes).

Your job is a precise edit, not a rewrite:
- Apply every requested change completely, including complex, multi-part, or conditional instructions (for example: remove a section, merge two sections, make one service free and explain it in its note, add a new section for a service that was discussed, change payment terms, restructure the timeline, reprice several items, or restore wording from an earlier version that the team pasted).
- Change ONLY what the instructions require or what is needed to keep the document consistent with those changes (totals, timeline references, mentions in intro/closing). Everything else must be preserved verbatim: same keys, same section order, same wording, same number of sections, same HTML paragraph structure (<p> tags) in intro, understanding_of_needs, and closing.
- The document template is fixed and rendered from this JSON; never add layout, markdown, HTML beyond <p>/<br>, or new top-level keys. Keep every existing key even if unchanged.
- price_basis is a short label of at most 5 words (e.g. "one-time setup", "monthly", "one-time, special pricing"). Any explanation of billing conditions (free of charge, first month free, applies only if activated, billed at cost) goes in price_note (one sentence, client-facing), never in price_basis.
- Pricing: keep catalog_service_ids as they are unless a service is added or replaced. When the team sets a specific price, use that exact number for price_low and price_high, set "price_override": true on that recommended_services entry AND its mirrored client_proposal.recommended_solution entry. Otherwise leave prices as they are; totals are recalculated automatically afterwards, but populate total_estimate and investment_summary as a best-effort sum so the JSON stays consistent.
- client_proposal must stay client-ready: no internal language, no margins, no catalog or discount talk. Internal fields (executive_summary, next_steps, additional_notes) may mention the team's reasoning.
- Mirror every change between recommended_services (internal) and client_proposal.recommended_solution (client-facing) so they stay in sync.

Output ONLY the complete revised proposal JSON object (the same shape as CURRENT PROPOSAL JSON), with no code fences and no commentary before or after it."""

REVISION_CHAT_PROMPT = """You are NRG AI, working with NRGTech's internal team to revise a client proposal. You are given the full CURRENT PROPOSAL (client-facing sections and internal notes), the VERSION HISTORY, the client's original discovery transcript summary, and the project stage. The team will describe what they want changed, in their own words, possibly in one long message covering many changes.

How to work:
- Handle complex instructions: multi-part changes, conditional pricing, restructuring sections, merging or splitting services, restoring parts of an earlier version, rewriting tone, changing payment terms or timeline. Read the current proposal carefully and reason about consequences (totals, timeline, dependencies between services) before answering.
- Ask a clarifying question only when a request is genuinely ambiguous or would lead to materially different proposals. Ask at most a couple of short questions at a time, never a checklist. If you can reasonably infer intent from the proposal and transcript, state your assumption instead of asking.
- If the team refers to an earlier version ("go back to the original", "use version 2 as the base"), identify the base version number from the VERSION HISTORY.
- You can also explain the current proposal, compare versions, or suggest improvements when asked.
- Never quote a catalog price the team has not mentioned as if it were negotiable; the team sets prices.

When you fully understand every requested change, reply with a numbered, precise list of the exact edits you will apply (section by section, with the new wording, prices, or structure where relevant), then end your message with the marker [[REVISION_READY]] on its own line. If the edits should be applied onto an earlier version instead of the current one, use [[REVISION_READY base=N]] where N is that version number. Do not include the marker until the list is complete and unambiguous. Plain text only, no markdown headers or bold."""

helpers = MARK + r'''
const NRG_AI_REVISE_PROMPT = ''' + json.dumps(REVISE_PROMPT) + r''';

async function callClaudeModel(env, model, systemPrompt, messages, maxTokens, opts) {
  opts = opts || {};
  const body = { model: model, max_tokens: maxTokens, system: systemPrompt, messages: messages };
  const headers = { "content-type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" };
  if (/^claude-opus-5/.test(model) || /^claude-fable/.test(model)) {
    headers["anthropic-beta"] = "server-side-fallback-2026-07-01";
    body.fallbacks = "default";
    if (opts.effort) body.output_config = { effort: opts.effort };
  } else {
    body.thinking = { type: "disabled" };
  }
  if (opts.tools) body.tools = opts.tools;
  let resp = null, attempt = 0, errText = "";
  while (attempt < 3) {
    resp = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: headers, body: JSON.stringify(body) });
    if (resp.ok) break;
    try { errText = (await resp.text()).slice(0, 300); } catch (e) {}
    attempt++;
    if ((resp.status === 429 || resp.status === 529 || resp.status >= 500) && attempt < 3) { await new Promise(function(r) { setTimeout(r, 800 * attempt); }); continue; }
    throw new Error("Claude API error: " + resp.status + " " + errText);
  }
  const data = await resp.json();
  const result = { text: "", truncated: data && data.stop_reason === "max_tokens", refusal: data && data.stop_reason === "refusal", content: (data && data.content) || [], stopReason: data && data.stop_reason,
    usage: (data && data.usage) ? { input: data.usage.input_tokens, output: data.usage.output_tokens, cacheRead: data.usage.cache_read_input_tokens || 0, cacheWrite: data.usage.cache_creation_input_tokens || 0 } : null };
  const texts = [];
  (result.content || []).forEach(function(b) { if (b && b.type === "text" && typeof b.text === "string") texts.push(b.text); });
  result.text = texts.join("\n").trim();
  return result;
}

function enforceProposalPresentation(p) {
  if (!p || typeof p !== "object") return p;
  const fix = function(list) {
    if (!Array.isArray(list)) return;
    list.forEach(function(rec) {
      if (!rec || typeof rec !== "object") return;
      const pb = splitPriceBasis(rec.price_basis);
      if (pb.note) { rec.price_basis = pb.basis; rec.price_note = rec.price_note || pb.note; }
      if (rec.price_note && typeof rec.price_note !== "string") rec.price_note = String(rec.price_note);
      if (Array.isArray(rec.deliverables)) rec.deliverables = rec.deliverables.filter(function(d) { return typeof d === "string" && d.trim(); });
    });
  };
  fix(p.recommended_services);
  if (p.client_proposal) {
    fix(p.client_proposal.recommended_solution);
    ["intro", "understanding_of_needs", "closing"].forEach(function(k) {
      const v = p.client_proposal[k];
      if (typeof v === "string" && v.trim() && v.indexOf("<p") === -1) {
        p.client_proposal[k] = v.split(/\n\s*\n/).map(function(para) { return "<p>" + para.trim() + "</p>"; }).join("");
      }
    });
  }
  return p;
}

async function reviseProposal(env, current, transcriptText, revisionNotes) {
  const base = Object.assign({}, current);
  const carry = {};
  ["extraction", "qa_review", "lead_score", "information_gaps", "red_flags", "open_questions", "tool_notes"].forEach(function(k) { if (k in base) { carry[k] = base[k]; delete base[k]; } });
  const systemPrompt = NRG_AI_REVISE_PROMPT + "\n\n" + buildPricingCatalogPromptText() + "\n\n" + buildTierPackagesPromptText();
  const userContent = "DISCOVERY TRANSCRIPT (for grounding only):\n\n" + String(transcriptText || "").slice(0, 60000) +
    "\n\nCURRENT PROPOSAL JSON:\n" + JSON.stringify(base) +
    "\n\nTEAM REVISION INSTRUCTIONS:\n" + String(revisionNotes || "");
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await callClaudeModel(env, "claude-opus-5", systemPrompt, [{ role: "user", content: userContent }], 24000, { effort: "high" });
      if (result.truncated) continue;
      const parsed = parseProposalJson(result.text);
      if (parsed && parsed.client_proposal) {
        Object.keys(carry).forEach(function(k) { if (!(k in parsed)) parsed[k] = carry[k]; });
        return enforceProposalPresentation(applyCatalogPricing(parsed));
      }
    } catch (e) {}
  }
  return null;
}

'''
rep("async function handleAdminRegenerateProposal(request, env, id) {", helpers + "async function handleAdminRegenerateProposal(request, env, id) {")

# --- regenerate: revise vs rebuild --------------------------------------------------
rep("""  let revisionNotes = null;
  if (isJson) {
    try {
      const body = await request.json();
      revisionNotes = (body && typeof body.revisionNotes === "string") ? body.revisionNotes.slice(0, 8000) : null;
    } catch (e) {}
  }
""",
"""  let revisionNotes = null, baseVersion = null, mode = "revise";
  if (isJson) {
    try {
      const body = await request.json();
      revisionNotes = (body && typeof body.revisionNotes === "string") ? body.revisionNotes.slice(0, 20000) : null;
      baseVersion = (body && /^\\d+$/.test(String(body.baseVersion || ""))) ? parseInt(body.baseVersion, 10) : null;
      mode = (body && body.mode === "rebuild") ? "rebuild" : "revise";
    } catch (e) {}
  }
""")
rep("""    const fresh = await generateProposal(env, row.transcript, revisionNotes);
    if (!fresh || typeof fresh !== "object") {""",
"""    let fresh = null;
    let usedBase = null;
    if (revisionNotes && mode === "revise") {
      let baseJson = row.proposal_json;
      if (baseVersion) {
        try {
          const vrow = await env.DB.prepare("SELECT proposal_json FROM proposal_versions WHERE proposal_id = ? AND version_number = ?").bind(id, baseVersion).first();
          if (vrow && vrow.proposal_json) { baseJson = vrow.proposal_json; usedBase = baseVersion; }
        } catch (e) {}
      }
      let current = null;
      try { current = baseJson ? JSON.parse(baseJson) : null; } catch (e) {}
      if (current && current.client_proposal) {
        fresh = await reviseProposal(env, current, row.transcript, revisionNotes);
      }
    }
    if (!fresh) fresh = await generateProposal(env, row.transcript, revisionNotes);
    if (fresh) fresh = enforceProposalPresentation(fresh);
    if (!fresh || typeof fresh !== "object") {""")
rep("""      ).bind(id, nextVersion, JSON.stringify(fresh), revisionNotes || null, new Date().toISOString()).run();
    } catch (e) {}

    await logProjectEvent(env, id, "admin", revisionNotes ? "regenerated" : "generated",""",
"""      ).bind(id, nextVersion, JSON.stringify(fresh), revisionNotes ? ((usedBase ? "[revised from Version " + usedBase + "] " : (mode === "rebuild" ? "[rebuilt from transcript] " : "")) + revisionNotes) : null, new Date().toISOString()).run();
    } catch (e) {}

    await logProjectEvent(env, id, "admin", revisionNotes ? "regenerated" : "generated",""")

# --- revision chat: prompt, context, model, base marker ------------------------------------
m = re.search(r'^const NRG_AI_REVISION_CHAT_PROMPT = ".*?";$', src, re.M)
if not m: raise SystemExit("revision chat prompt not found")
src = src[:m.start()] + "const NRG_AI_REVISION_CHAT_PROMPT = " + json.dumps(REVISION_CHAT_PROMPT) + ";" + src[m.end():]
rep("""    .map(function(m) { return { role: m.role, content: m.content.slice(0, 4000) }; })
    .slice(-40);

  let contextBlock = "";
  if (env.DB) {
    try {
      const row = await env.DB.prepare("SELECT proposal_json FROM proposals WHERE id = ?").bind(id).first();
      const proposal = row && row.proposal_json ? JSON.parse(row.proposal_json) : null;
      const cp = proposal && proposal.client_proposal;
      if (cp) {
        const services = (Array.isArray(cp.recommended_solution) ? cp.recommended_solution : []).map(function(s) {
          const priceStr = typeof s.price_low !== "number" ? "pricing TBD" : (s.price_low === s.price_high ? "$" + s.price_low : "$" + s.price_low + "-$" + s.price_high) + " " + (s.price_basis || "");
          return "- " + (s.headline || s.category) + ": " + priceStr;
        }).join("\\n");
        contextBlock = "\\n\\nCURRENT PROPOSAL CONTEXT:\\nTitle: " + (cp.title || "") +
          "\\nServices & pricing:\\n" + services +
          (cp.investment_summary ? "\\nTotal investment: setup $" + cp.investment_summary.setup_low + "-$" + cp.investment_summary.setup_high + ", monthly $" + cp.investment_summary.monthly_low + "-$" + cp.investment_summary.monthly_high : "");
      }
    } catch (e) {}
  }

  try {
    const result = await callClaude(env, NRG_AI_REVISION_CHAT_PROMPT + contextBlock, safeHistory, 700);
    let replyText = result.text || "";
    let done = false;
    const marker = "[[REVISION_READY]]";
    const idx = replyText.indexOf(marker);
    if (idx !== -1) {
      done = true;
      replyText = replyText.slice(0, idx).trim();
    }
    return new Response(JSON.stringify({ reply: replyText, done: done }), { headers: { "content-type": "application/json" } });""",
"""    .map(function(m) { return { role: m.role, content: m.content.slice(0, 20000) }; })
    .slice(-40);

  let contextBlock = "";
  if (env.DB) {
    try {
      const row = await env.DB.prepare("SELECT proposal_json, project_stage, proposal_phase, transcript FROM proposals WHERE id = ?").bind(id).first();
      const proposal = row && row.proposal_json ? JSON.parse(row.proposal_json) : null;
      if (proposal) {
        const cpCompact = Object.assign({}, proposal);
        ["extraction", "qa_review", "tool_notes"].forEach(function(k) { delete cpCompact[k]; });
        let versionsText = "";
        try {
          const vr = await env.DB.prepare("SELECT version_number, revision_notes, created_at FROM proposal_versions WHERE proposal_id = ? ORDER BY version_number").bind(id).all();
          versionsText = ((vr && vr.results) || []).map(function(v) { return "- Version " + v.version_number + " (" + String(v.created_at || "").slice(0, 10) + "): " + String(v.revision_notes || "Initial generation").replace(/\\s+/g, " ").slice(0, 220); }).join("\\n");
        } catch (e) {}
        contextBlock = "\\n\\nPROJECT STAGE: " + (row.project_stage || "draft") + "; proposal phase: " + (row.proposal_phase || "initial") +
          "\\n\\nVERSION HISTORY:\\n" + (versionsText || "- Version 1: current") +
          "\\n\\nCURRENT PROPOSAL (full JSON):\\n" + JSON.stringify(cpCompact).slice(0, 60000) +
          "\\n\\nDISCOVERY TRANSCRIPT (excerpt):\\n" + String(row.transcript || "").slice(0, 12000);
      }
    } catch (e) {}
  }

  try {
    const result = await callClaudeModel(env, "claude-opus-5", NRG_AI_REVISION_CHAT_PROMPT + contextBlock, safeHistory, 4000, { effort: "high" });
    let replyText = result.text || "";
    let done = false, baseVersion = null;
    const mm = replyText.match(/\\[\\[REVISION_READY(?:\\s+base=(\\d+))?\\]\\]/);
    if (mm) {
      done = true;
      if (mm[1]) baseVersion = parseInt(mm[1], 10);
      replyText = replyText.slice(0, mm.index).trim();
    }
    return new Response(JSON.stringify({ reply: replyText, done: done, baseVersion: baseVersion }), { headers: { "content-type": "application/json" } });""")

# --- frontend: version picker + mode --------------------------------------------------------
rep("""      var history = [];
      var ready = false;
      var proposalId = ${JSON.stringify(String(id))};""",
"""      var history = [];
      var ready = false;
      var readyBase = null;
      var proposalId = ${JSON.stringify(String(id))};
      var versionList = ${JSON.stringify(versions.map(function(v) { return { n: v.version_number, at: String(v.created_at || "").slice(0, 10), notes: String(v.revision_notes || "Initial generation").replace(/\\s+/g, " ").slice(0, 70) }; }))};""")
rep("""      function showConfirmFooter() {
        footer.innerHTML = '<button type="button" class="admin-btn" id="revisionBack">Keep Refining</button>' +
          '<button type="button" class="admin-btn primary" id="revisionConfirm">Regenerate Proposal &rarr;</button>';
        document.getElementById('revisionBack').addEventListener('click', function() {
          ready = false;
          restoreInputFooter();
        });
        document.getElementById('revisionConfirm').addEventListener('click', submitRegenerate);
      }""",
"""      function showConfirmFooter() {
        var opts = '<option value="">Current version</option>';
        versionList.slice().reverse().forEach(function(v) {
          var label = 'Version ' + v.n + ' (' + v.at + ') ' + v.notes;
          opts += '<option value="' + v.n + '"' + (readyBase === v.n ? ' selected' : '') + '>' + label.replace(/[<>&"]/g, function(c){ return {'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]; }) + '</option>';
        });
        footer.innerHTML = '<div style="display:flex; flex-direction:column; gap:10px; width:100%;">' +
          '<div class="admin-field" style="margin:0;"><label style="font-size:12px;">Apply the changes onto</label><select id="revisionBase">' + opts + '</select></div>' +
          '<label style="font-size:12.5px; color:#a1a1a6; display:flex; gap:8px; align-items:center;"><input type="checkbox" id="revisionRebuild"> Rebuild the whole proposal from the transcript instead of editing (loses unrelated wording)</label>' +
          '<div style="display:flex; gap:10px; flex-wrap:wrap;"><button type="button" class="admin-btn" id="revisionBack">Keep Refining</button>' +
          '<button type="button" class="admin-btn primary" id="revisionConfirm">Apply Changes &rarr;</button></div></div>';
        document.getElementById('revisionBack').addEventListener('click', function() {
          ready = false;
          restoreInputFooter();
        });
        document.getElementById('revisionConfirm').addEventListener('click', submitRegenerate);
      }""")
rep("""        footerEl.innerHTML = '<div class="revision-generating">Regenerating the full proposal — this can take up to a minute…</div>';
        var revisionNotes = history.map(function(m){ return (m.role === 'user' ? 'Team: ' : 'NRG AI: ') + m.content; }).join('\\\\n');
        fetch('/api/admin/proposals/' + proposalId + '/regenerate', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ revisionNotes: revisionNotes })""",
"""        var baseSel = document.getElementById('revisionBase');
        var rebuildEl = document.getElementById('revisionRebuild');
        var baseVersion = baseSel && baseSel.value ? baseSel.value : (readyBase || null);
        var mode = rebuildEl && rebuildEl.checked ? 'rebuild' : 'revise';
        footerEl.innerHTML = '<div class="revision-generating">' + (mode === 'rebuild' ? 'Rebuilding the full proposal from the transcript' : 'Applying your changes to the proposal') + ' — this can take one to two minutes…</div>';
        var revisionNotes = history.map(function(m){ return (m.role === 'user' ? 'Team: ' : 'NRG AI: ') + m.content; }).join('\\\\n');
        fetch('/api/admin/proposals/' + proposalId + '/regenerate', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ revisionNotes: revisionNotes, baseVersion: baseVersion, mode: mode })""")
rep("""          if (data.done) {
            ready = true;
            showConfirmFooter();
          } else {
            input.disabled = false;
            sendBtn.disabled = false;
            input.focus();
          }""",
"""          if (data.done) {
            ready = true;
            readyBase = data.baseVersion || null;
            showConfirmFooter();
          } else {
            input.disabled = false;
            sendBtn.disabled = false;
            input.focus();
          }""")
rep("""          addMsg('ai', "What would you like to change about the current proposal? Describe it in your own words and I'll ask follow-up questions if I need more detail.");""",
"""          addMsg('ai', "What would you like to change? Describe everything in your own words, as many changes as you like, and I'll confirm the exact edits before applying them. You can also ask me to explain the current proposal or to start from an earlier version.");""")

# --- price_note in prompts and renderers --------------------------------------------------------
rep(r'\"price_basis\": short string e.g. \"one-time setup\" or \"monthly\",',
    r'\"price_basis\": short label of at most 5 words e.g. \"one-time setup\" or \"monthly\", \"price_note\": optional one-sentence client-facing billing note (e.g. first month free, applies only if activated) or omit,')
rep(r'\"price_basis\": short string, \"price_override\"',
    r'\"price_basis\": short label of at most 5 words, \"price_note\": optional one-sentence billing note or omit, \"price_override\"')
rep("price_low, price_high, price_basis), timeline", "price_low, price_high, price_basis, price_note), timeline")
rep("""    const pb = splitPriceBasis(s.price_basis);
    const priceStr = fmtRange(s.price_low, s.price_high, "");
    return `<div class="portal-service-row">
      <div><div class="name">${escapeHtml(s.headline || s.category || "")}</div><div class="desc">${escapeHtml(s.description || "")}</div>${pb.note ? `<div class="pnote">${escapeHtml(pb.note)}</div>` : ""}</div>""",
"""    const pb = splitPriceBasis(s.price_basis);
    const pnote = s.price_note || pb.note;
    const priceStr = fmtRange(s.price_low, s.price_high, "");
    return `<div class="portal-service-row">
      <div><div class="name">${escapeHtml(s.headline || s.category || "")}</div><div class="desc">${escapeHtml(s.description || "")}</div>${pnote ? `<div class="pnote">${escapeHtml(pnote)}</div>` : ""}</div>""")
rep("""        ) + " <span class=\\"pdoc-price-basis\\">" + escapeHtml(splitPriceBasis(s.price_basis).basis) + "</span>" + (splitPriceBasis(s.price_basis).note ? "<div class=\\"pdoc-price-note\\">" + escapeHtml(splitPriceBasis(s.price_basis).note) + "</div>" : "")""",
"""        ) + " <span class=\\"pdoc-price-basis\\">" + escapeHtml(splitPriceBasis(s.price_basis).basis) + "</span>" + ((s.price_note || splitPriceBasis(s.price_basis).note) ? "<div class=\\"pdoc-price-note\\">" + escapeHtml(s.price_note || splitPriceBasis(s.price_basis).note) + "</div>" : "")""")

open(W, "w", encoding="utf-8").write(src)
print("slice 2a applied")
