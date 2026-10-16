#!/usr/bin/env python3
"""Record NRG AI's initial proposal as Version 1 (so it can be finalized without a regenerate),
and backfill Version 1 for existing inquiries when the admin detail page is opened."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
MARK = "/* NRG_AI_INITIAL_VERSION */"
if MARK in src: print("already applied"); sys.exit(0)
def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count: raise SystemExit("anchor count %d != %d for: %s" % (n, count, old[:100]))
    src = src.replace(old, new)

# 1. visitor finalize: after the row is updated with the generated proposal, store it as Version 1
rep("""      proposalId = preProposalId || (insertResult && insertResult.meta ? insertResult.meta.last_row_id : null);
""",
"""      proposalId = preProposalId || (insertResult && insertResult.meta ? insertResult.meta.last_row_id : null);
      """ + MARK + """
      if (proposalId && proposal.client_proposal) {
        try {
          await ensureProposalVersionsTable(env);
          const existing = await env.DB.prepare("SELECT COUNT(*) as cnt FROM proposal_versions WHERE proposal_id = ?").bind(proposalId).first();
          if (!existing || !existing.cnt) {
            await env.DB.prepare("INSERT INTO proposal_versions (proposal_id, version_number, proposal_json, revision_notes, created_at) VALUES (?,?,?,?,?)")
              .bind(proposalId, 1, JSON.stringify(proposal), "Initial generation by NRG AI" + (proposal.qa_review && proposal.qa_review.regenerated ? " (auto-revised once after QA review)" : ""), createdAt).run();
          }
        } catch (e) {}
      }
""")

# 2. admin detail: backfill Version 1 for older inquiries that have a proposal but no versions yet
rep("""  try {
    const vr = await env.DB.prepare("SELECT id, version_number, revision_notes, created_at FROM proposal_versions WHERE proposal_id = ? ORDER BY version_number DESC").bind(id).all();
    versions = (vr && vr.results) || [];
  } catch (e) {}
  let lastRating = null;""",
"""  try {
    const vr = await env.DB.prepare("SELECT id, version_number, revision_notes, created_at FROM proposal_versions WHERE proposal_id = ? ORDER BY version_number DESC").bind(id).all();
    versions = (vr && vr.results) || [];
  } catch (e) {}
  if (!versions.length && proposal.proposal_json) {
    try {
      const pj = JSON.parse(proposal.proposal_json);
      if (pj && pj.client_proposal) {
        await ensureProposalVersionsTable(env);
        await env.DB.prepare("INSERT INTO proposal_versions (proposal_id, version_number, proposal_json, revision_notes, created_at) VALUES (?,?,?,?,?)")
          .bind(id, 1, proposal.proposal_json, "Initial generation by NRG AI", proposal.created_at || new Date().toISOString()).run();
        const vr2 = await env.DB.prepare("SELECT id, version_number, revision_notes, created_at FROM proposal_versions WHERE proposal_id = ? ORDER BY version_number DESC").bind(id).all();
        versions = (vr2 && vr2.results) || [];
      }
    } catch (e) {}
  }
  let lastRating = null;""")

# 3. copy text
rep("""Every Generate or Regenerate creates a new version. Only the current version can be finalized.""",
    """NRG AI's initial proposal is Version 1. Every Regenerate adds a version. Finalize the current version when you are happy with it, with or without regenerating.""")
rep("""No version history yet — starts tracking from your next Generate/Regenerate.""",
    """No proposal generated yet — use Generate Full Proposal above.""")

open(W, "w", encoding="utf-8").write(src)
print("initial-version patch applied")
