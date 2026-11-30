#!/usr/bin/env python3
"""Track A4b: client proposals on the 2027 price list (src/a4b_proposals.js) + hooks into generation, revision, portal and checkout.
Re-runnable: the A4b block is replaced on every run; each hook is applied once."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
code = open(os.path.join(ROOT, "src", "a4b_proposals.js"), encoding="utf-8").read().rstrip()
START, END = "/* A4B_PROPOSALS_START */", "/* A4B_PROPOSALS_END */"
block = START + "\n" + code + "\n" + END + "\n"
if START in src:
    src = src[:src.index(START)] + block + src[src.index(END) + len(END) + 1:]
    print("A4b block refreshed")
else:
    anchor = "/* A4_CHECKOUT_END */\n"
    assert src.count(anchor) == 1
    src = src.replace(anchor, anchor + block, 1)
    print("A4b block inserted")

def once(marker, old, new, label):
    global src
    if marker in src:
        return
    assert src.count(old) == 1, "anchor: " + label
    src = src.replace(old, new, 1)
    print(label)

once("return applyOfferPricing2027(parsed); /* A4b */",
     'function applyCatalogPricing(parsed) {\n  if (!parsed || typeof parsed !== "object") return parsed;\n',
     'function applyCatalogPricing(parsed) {\n  if (!parsed || typeof parsed !== "object") return parsed;\n  if (parsed.pricing_model === "2027") return applyOfferPricing2027(parsed); /* A4b */\n',
     "2027 pricing routed in applyCatalogPricing")
once("const use2027 = pricingModel !== \"legacy\";",
     "async function generateProposal(env, transcriptText, revisionNotes) {\n",
     "async function generateProposal(env, transcriptText, revisionNotes, pricingModel) {\n  const use2027 = pricingModel !== \"legacy\"; /* A4b: new proposals use the 2027 price list; pass \"legacy\" to keep an old proposal's model */\n",
     "generateProposal takes a pricing model")
once("use2027 ? NRG_AI_FINALIZE_PROMPT",
     'const systemPrompt = NRG_AI_FINALIZE_PROMPT + "\\n\\n" + buildPricingCatalogPromptText() + "\\n\\n" + buildTierPackagesPromptText();',
     'const systemPrompt = use2027 ? NRG_AI_FINALIZE_PROMPT + "\\n\\n" + A4B_PROMPT + offerPromptText() : NRG_AI_FINALIZE_PROMPT + "\\n\\n" + buildPricingCatalogPromptText() + "\\n\\n" + buildTierPackagesPromptText();',
     "finalize prompt switches on the model")
once("if (use2027) parsed.pricing_model = \"2027\";",
     "if (parsed) return applyCatalogPricing(parsed);",
     "if (parsed) { if (use2027) parsed.pricing_model = \"2027\"; return applyCatalogPricing(parsed); }",
     "new proposals tagged 2027")
once("a4bIs2027(current) ? NRG_AI_REVISE_PROMPT",
     'const systemPrompt = NRG_AI_REVISE_PROMPT + "\\n\\n" + buildPricingCatalogPromptText() + "\\n\\n" + buildTierPackagesPromptText();',
     'const systemPrompt = a4bIs2027(current) ? NRG_AI_REVISE_PROMPT + "\\n\\n" + A4B_PROMPT + offerPromptText() : NRG_AI_REVISE_PROMPT + "\\n\\n" + buildPricingCatalogPromptText() + "\\n\\n" + buildTierPackagesPromptText();',
     "revise prompt follows the proposal's model")
once("if (a4bIs2027(current)) parsed.pricing_model = \"2027\";",
     "        Object.keys(carry).forEach(function(k) { if (!(k in parsed)) parsed[k] = carry[k]; });\n",
     "        Object.keys(carry).forEach(function(k) { if (!(k in parsed)) parsed[k] = carry[k]; });\n        if (a4bIs2027(current)) parsed.pricing_model = \"2027\";\n",
     "revised proposals keep the 2027 tag")
once("generateProposal(env, row.transcript, revisionNotes, a4bModelOfJson(row.proposal_json))",
     "if (!fresh) fresh = await generateProposal(env, row.transcript, revisionNotes);",
     "if (!fresh) fresh = await generateProposal(env, row.transcript, revisionNotes, a4bModelOfJson(row.proposal_json));",
     "admin regenerate keeps the existing model")
once("return a4bSelectedTotals(cp, selection); /* A4b */",
     "function computeSelectedTotals(cp, selection) {\n",
     "function computeSelectedTotals(cp, selection) {\n  if (cp && cp.pricing_model === \"2027\") return a4bSelectedTotals(cp, selection); /* A4b */\n",
     "selection totals for 2027")
once("return a4bFirstCharge(cp, selection); /* A4b: first subscription charge",
     "function computeDownpaymentAmount(cp, selection) {\n",
     "function computeDownpaymentAmount(cp, selection) {\n  if (cp && cp.pricing_model === \"2027\") return a4bFirstCharge(cp, selection); /* A4b: first subscription charge, no deposit */\n",
     "first charge replaces the deposit for 2027")
once("? a4bPortalPayCard(cp, selection, projectStage, justPaid)",
     '  const confirmPayCardHtml = projectStage === "paid"',
     '  const confirmPayCardHtml = (cp && cp.pricing_model === "2027" && (projectStage === "paid" || projectStage === "client_confirmed")) ? a4bPortalPayCard(cp, selection, projectStage, justPaid)\n    : projectStage === "paid"',
     "portal pay card for 2027")
once("Your monthly subscription is calculated from the selected sections.",
     "then confirm. Your downpayment is calculated from the selected sections.</p>",
     "then confirm. ${cp && cp.pricing_model === \"2027\" ? \"Your monthly subscription is calculated from the selected sections. No setup fees.\" : \"Your downpayment is calculated from the selected sections.\"}</p>",
     "pre-confirm wording for 2027")
once("return a4bPortalCheckout(env, session, cp, row);",
     "/* NRG_AI_ZERO_DOWNPAYMENT */\n",
     "    if (cp.pricing_model === \"2027\") return a4bPortalCheckout(env, session, cp, row); /* A4b */\n/* NRG_AI_ZERO_DOWNPAYMENT */\n",
     "portal checkout opens a subscription for 2027")
once("await a4bApplyMlsCover(env, session, cp); /* A4b MLS cover: portal page */",
     "  const selection = await latestClientSelection(env, session.proposalId, phase);\n\n  try {\n    const seen = ",
     "  const selection = await latestClientSelection(env, session.proposalId, phase);\n  await a4bApplyMlsCover(env, session, cp); /* A4b MLS cover: portal page */\n\n  try {\n    const seen = ",
     "portal page looks up the MLS cover (2026-11-25)")
once("await a4bApplyMlsCover(env, session, cp); /* A4b MLS cover: selection totals */",
     "    return new Response(JSON.stringify({ ok: true, selected: selected, totals: computeSelectedTotals(cp, { selected: selected }) }),",
     "    await a4bApplyMlsCover(env, session, cp); /* A4b MLS cover: selection totals */\n    return new Response(JSON.stringify({ ok: true, selected: selected, totals: computeSelectedTotals(cp, { selected: selected }) }),",
     "selection totals use the MLS cover (2026-11-25)")
open(W, "w", encoding="utf-8").write(src)
