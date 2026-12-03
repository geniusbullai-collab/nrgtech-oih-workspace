#!/usr/bin/env python3
"""Finalize/summary hardening: log finalize_start/finalize_error/summary events, 500 on unexpected errors,
frontend shows a real error with retry instead of a fake thank-you when submit fails; summary failure lets the visitor retry."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
MARK = "/* NRG_AI_FINALIZE_HARDENING */"
if MARK in src: print("already applied"); sys.exit(0)
def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count: raise SystemExit("anchor count %d != %d for: %s" % (n, count, old[:100]))
    src = src.replace(old, new)

# --- finalize: wrapper with error logging ---------------------------------------------
rep("async function handleNrgAiFinalize(request, env, ctx) {",
MARK + """
async function handleNrgAiFinalize(request, env, ctx) {
  try {
    return await handleNrgAiFinalizeInner(request, env, ctx);
  } catch (e) {
    logNrgAiEvent(env, ctx, { eventType: "finalize_error", meta: { error: String(e && e.message || e).slice(0, 500) } });
    return new Response(JSON.stringify({ ok: false, error: "Submission failed. Please try again or email info@nrgtech.ca." }), { status: 500, headers: { "content-type": "application/json" } });
  }
}
async function handleNrgAiFinalizeInner(request, env, ctx) {""")
rep("""  const finalizeNotes = nrgAiSanitizeNotes(body);
  const finalizeStartedAt = Date.now();""",
"""  const finalizeNotes = nrgAiSanitizeNotes(body);
  const finalizeStartedAt = Date.now();
  logNrgAiEvent(env, ctx, { sessionId: finalizeSessionId, eventType: "finalize_start", turnIndex: safeHistory.length, meta: { notes: finalizeNotes.length, openQuestions: openQuestions.length } });""")
rep("""      preProposalId = pre && pre.meta ? pre.meta.last_row_id : null;
    } catch (e) { preProposalId = null; }""",
"""      preProposalId = pre && pre.meta ? pre.meta.last_row_id : null;
    } catch (e) { preProposalId = null; logNrgAiEvent(env, ctx, { sessionId: finalizeSessionId, eventType: "finalize_preinsert_error", meta: { error: String(e && e.message || e).slice(0, 500) } }); }""")

# --- summary: logging + retry-once on API failure -------------------------------------------
rep("async function handleNrgAiSummary(request, env) {", "async function handleNrgAiSummary(request, env, ctx) {")
rep("      return handleNrgAiSummary(request, env);", "      return handleNrgAiSummary(request, env, ctx);")
rep("""  let summary = null;
  try {
    const summaryLang = nrgAiDetectLanguage(safeHistory).lang;""",
"""  let summary = null;
  const summaryStartedAt = Date.now();
  const summarySessionId = nrgAiSessionId(body);
  try {
    const summaryLang = nrgAiDetectLanguage(safeHistory).lang;""")
rep("""  if (!Array.isArray(summary.recommended_categories)) summary.recommended_categories = [];

  return new Response(JSON.stringify({ summary: summary }), {""",
"""  if (!Array.isArray(summary.recommended_categories)) summary.recommended_categories = [];
  logNrgAiEvent(env, ctx, { sessionId: summarySessionId, eventType: "summary", turnIndex: safeHistory.length, latencyMs: Date.now() - summaryStartedAt, meta: { fallback: !summary.contact_name && !summary.recommended_categories.length } });

  return new Response(JSON.stringify({ summary: summary }), {""")

# --- frontend: honest failure handling -------------------------------------------------------
rep("""    }).then(function() {
      summaryLoadingEl.style.display = 'none';
      doneEl.style.display = 'block';
      stage = 'done';
      try { localStorage.removeItem('nrgAiSession'); } catch (e) {}
    }).catch(function() {
      summaryLoadingEl.style.display = 'none';
      doneEl.style.display = 'block';
      stage = 'done';
      try { localStorage.removeItem('nrgAiSession'); } catch (e) {}
    });""",
"""    }).then(function(res) {
      if (!res.ok) { throw new Error('finalize failed ' + res.status); }
      summaryLoadingEl.style.display = 'none';
      doneEl.style.display = 'block';
      stage = 'done';
      try { localStorage.removeItem('nrgAiSession'); } catch (e) {}
    }).catch(function() {
      summaryLoadingEl.style.display = 'none';
      summaryPanelEl.style.display = 'block';
      summaryConfirmBtn.disabled = false;
      summaryBackBtn.disabled = false;
      summaryConfirmBtn.textContent = 'Try Submitting Again \\u2192';
      errorEl.style.display = 'block';
      stage = 'summary';
    });""")
rep("""    }).catch(function() {
      summaryLoadingEl.style.display = 'none';
      errorEl.style.display = 'block';
    });
  }

  function submitFinal() {""",
"""    }).catch(function() {
      summaryLoadingEl.style.display = 'none';
      chatWindow.style.display = 'block';
      addMessage('ai', "Sorry, something hiccuped while I was preparing your summary. Type 'ready' and I'll try again.");
      stage = 'chat';
      setInputEnabled(true);
      inputEl.focus();
    });
  }

  function submitFinal() {""")
# session id + notes were already sent on summary? make sure sessionId is included
rep("""    fetch('/api/nrg-ai/summary', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ history: history })
    })""",
"""    fetch('/api/nrg-ai/summary', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ history: history, sessionId: sessionId })
    })""")

open(W, "w", encoding="utf-8").write(src)
print("finalize hardening applied")
