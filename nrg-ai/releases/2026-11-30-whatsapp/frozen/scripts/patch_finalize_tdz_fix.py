#!/usr/bin/env python3
"""Fix: finalize_start log referenced safeHistory before its declaration (TDZ) -> every submit failed since 2026-09-18.
Also adds a side-effect-free self-test mode so the deploy script can exercise the submit path."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
MARK = "/* NRG_AI_FINALIZE_SELFTEST */"
if MARK in src: print("already applied"); sys.exit(0)
def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count: raise SystemExit("anchor count %d != %d for: %s" % (n, count, old[:100]))
    src = src.replace(old, new)

rep("""  const finalizeStartedAt = Date.now();
  logNrgAiEvent(env, ctx, { sessionId: finalizeSessionId, eventType: "finalize_start", turnIndex: safeHistory.length, meta: { notes: finalizeNotes.length, openQuestions: openQuestions.length } });
  const safeHistory = rawHistory""",
"""  const finalizeStartedAt = Date.now();
  const safeHistory = rawHistory""")
rep("""  }).join("\\n") + (finalizeNotes.length ? "\\n\\n[Findings from NRG AI's tools during the conversation]\\n- " + finalizeNotes.join("\\n- ") : "");

  const preCreatedAt = new Date().toISOString();""",
"""  }).join("\\n") + (finalizeNotes.length ? "\\n\\n[Findings from NRG AI's tools during the conversation]\\n- " + finalizeNotes.join("\\n- ") : "");

  """ + MARK + """
  if (body.selfTest === true) {
    // Exercises request parsing and transcript building with no database write, no AI call and no email.
    return new Response(JSON.stringify({ ok: true, selfTest: true, messages: safeHistory.length, transcriptChars: transcriptText.length, dbBound: !!env.DB }), { headers: { "content-type": "application/json" } });
  }
  if (!safeHistory.length) {
    return new Response(JSON.stringify({ ok: false, error: "Nothing to submit." }), { status: 400, headers: { "content-type": "application/json" } });
  }
  logNrgAiEvent(env, ctx, { sessionId: finalizeSessionId, eventType: "finalize_start", turnIndex: safeHistory.length, meta: { notes: finalizeNotes.length, openQuestions: openQuestions.length } });

  const preCreatedAt = new Date().toISOString();""")
open(W, "w", encoding="utf-8").write(src)
print("finalize fix applied")
