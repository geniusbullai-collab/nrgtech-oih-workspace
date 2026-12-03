#!/usr/bin/env python3
"""2026-10-06 (Mike Assad #15 confirmed with free items only, no demo):
- A confirmed selection that owes no deposit moves straight to the NDA/intake stage ("paid" with a
  no_downpayment event) at confirm time, and also when the admin opens an inquiry stuck at
  client_confirmed, instead of waiting for the client to click Continue in the portal.
- Portal stops inviting a confirmed client to book a demo (demo bypass).
- NDA for a solo agent names the agent personally, not the brokerage in business_name.
- Selection event counts selectable rows only (was N/8 with an info-only row)."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
MARK = "/* NRG_AI_ZERO_DEPOSIT_AUTOADVANCE */"
if MARK in src: print("already applied"); sys.exit(0)
def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count: raise SystemExit("anchor count %d != %d for: %s" % (n, count, old[:100]))
    src = src.replace(old, new)

rep("""async function handlePortalConfirmProposal(request, env, session) {""",
MARK + """
async function settleZeroDownpayment(env, proposalId) {
  try {
    const row = await env.DB.prepare("SELECT proposal_json, project_stage FROM proposals WHERE id = ?").bind(proposalId).first();
    if (!row || row.project_stage !== "client_confirmed") return false;
    let proposal = null; try { proposal = row.proposal_json ? JSON.parse(row.proposal_json) : null; } catch (e) {}
    const cp = proposal && proposal.client_proposal;
    if (!cp) return false;
    const finalSel = await latestClientSelection(env, proposalId, "final");
    if (!finalSel) return false;
    const amount = computeDownpaymentAmount(cp, finalSel);
    if (amount && amount > 0) return false;
    if (!(await advanceProjectStage(env, proposalId, "paid"))) return false;
    await logProjectEvent(env, proposalId, "system", "no_downpayment", "No downpayment required: the selected sections carry no deposit. Project moved to NDA and intake.");
    await advanceProposalStatus(env, proposalId, "payment_done");
    return true;
  } catch (e) { return false; }
}
async function handlePortalConfirmProposal(request, env, session) {""")
rep("""    await logProjectEvent(env, session.proposalId, "client", "client_confirmed", "Client confirmed the final proposal" + (selCount !== null ? " (" + selCount + " section" + (selCount === 1 ? "" : "s") + " selected)" : "") + ".");""",
"""    await logProjectEvent(env, session.proposalId, "client", "client_confirmed", "Client confirmed the final proposal" + (selCount !== null ? " (" + selCount + " section" + (selCount === 1 ? "" : "s") + " selected)" : "") + ".");
    await settleZeroDownpayment(env, session.proposalId);""")
# admin detail: unstick an inquiry that confirmed before this change
rep("""  const demoDone = stageAtLeast(proposal.project_stage, "meeting_done");
  const currentPhase = proposal.proposal_phase === "final" ? "final" : "initial";""",
"""  if (proposal.project_stage === "client_confirmed" && await settleZeroDownpayment(env, id)) proposal.project_stage = "paid";
  const demoDone = stageAtLeast(proposal.project_stage, "meeting_done");
  const currentPhase = proposal.proposal_phase === "final" ? "final" : "initial";""")
# portal: no demo invitation after confirmation
rep("""    : `<div class="portal-card">
        <h2>Book Your Demo Meeting</h2>""",
"""    : locked ? "" : `<div class="portal-card">
        <h2>Book Your Demo Meeting</h2>""")
# NDA party for solo agents
rep("""    const row = await env.DB.prepare("SELECT business_name, contact_name, proposal_json FROM proposals WHERE id = ?").bind(id).first();
    if (!row) {
      return new Response(JSON.stringify({ ok: false, error: "No proposal found." }), { status: 404, headers: { "content-type": "application/json" } });
    }""",
"""    const row = await env.DB.prepare("SELECT business_name, business_type, contact_name, proposal_json FROM proposals WHERE id = ?").bind(id).first();
    if (!row) {
      return new Response(JSON.stringify({ ok: false, error: "No proposal found." }), { status: 404, headers: { "content-type": "application/json" } });
    }
    // A solo agent signs for themselves; business_name usually holds their brokerage, which they can't bind.
    const ndaSolo = row.business_type === "solo" && !!row.contact_name;""")
rep("""      client_company_name: row.business_name || row.contact_name || "Client",""",
"""      client_company_name: ndaSolo ? row.contact_name : (row.business_name || row.contact_name || "Client"),""")
rep("""      project_description: projectDescription
    });""",
"""      project_description: projectDescription
    }).replace(row.contact_name + ", represented by " + row.contact_name + " (\\"Client\\")", row.contact_name + " (\\"Client\\")");""")
rep("""selected.length + "/" + services.length + "): " + (names.join("; ") || "none")""",
"""selected.length + "/" + services.filter(function(s) { return !s || s.selectable !== false; }).length + "): " + (names.join("; ") || "none")""")
open(W, "w", encoding="utf-8").write(src)
print("patched", W)
