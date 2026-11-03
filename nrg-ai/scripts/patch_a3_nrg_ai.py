#!/usr/bin/env python3
"""Track A3: NRG AI quotes the public 2027 prices, recommends a plan, joins visitors to the NRG Agent waitlist.
Re-runnable: the A3 block (src/a3_nrg_ai.js) is replaced on every run; each worker edit is applied once."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
code = open(os.path.join(ROOT, "src", "a3_nrg_ai.js"), encoding="utf-8").read().rstrip()
START, END = "/* A3_NRG_AI_START */", "/* A3_NRG_AI_END */"
block = START + "\n" + code + "\n" + END + "\n"
if START in src:
    src = src[:src.index(START)] + block + src[src.index(END) + len(END) + 1:]
    print("A3 block refreshed")
else:
    anchor = "/* A2_SITE_END */\n"
    assert src.count(anchor) == 1
    src = src.replace(anchor, anchor + block, 1)
    print("A3 block inserted")

def once(marker, old, new, label):
    global src
    if marker in src:
        return
    assert src.count(old) == 1, "anchor not unique/found: " + label
    src = src.replace(old, new, 1)
    print(label)

once("NRG_AI_TOOLS = NRG_AI_TOOLS.concat(A3_TOOLS)",
     "var NRG_AI_TOOLS = [",
     "/* A3: price_quote + join_waitlist are appended right after this list */\nvar NRG_AI_TOOLS = [",
     "tool list marked")
once("NRG_AI_TOOLS = NRG_AI_TOOLS.concat(A3_TOOLS)",
     "\nfunction nrgAiStripMoney(s) {",
     "\nNRG_AI_TOOLS = NRG_AI_TOOLS.concat(A3_TOOLS);\n\nfunction nrgAiStripMoney(s) {",
     "A3 tools appended")
once("It returns inclusions with the public price, from the 2027 price list",
     'description: "Look up NRGTech\'s service catalog and package tiers: what a package includes and what a service covers. Returns inclusions and scope only, never prices.",',
     'description: "Look up what an NRG Agent plan, package or Digital Foundation service includes. It returns inclusions with the public price, from the 2027 price list.",',
     "lookup_catalog description updated")
once("solo-launch, solo-essentials",
     'description: "A tier id such as solo-starter, solo-growth, solo-pro, team-starter, team-growth, team-pro, brokerage-essentials, brokerage-growth, brokerage-enterprise"',
     'description: "A package or plan id such as solo-launch, solo-essentials, solo-growth, team-growth, brokerage-complete, solo-assist, solo-pro, team, brokerage"',
     "lookup_catalog ids updated")
once('if (name === "lookup_catalog") { var c = a3LookupOffer(input);',
     'if (name === "lookup_catalog") { var c = nrgAiLookupCatalog(input); return { result: c, note: null, booking: null }; }',
     'if (name === "lookup_catalog") { var c = a3LookupOffer(input); return { result: c, note: null, booking: null }; }\n'
     '  if (name === "price_quote") { var pq = a3PriceQuote(input); return { result: pq, note: pq && pq.total_per_month ? "Quoted " + pq.total_per_month + "/mo (" + (input.package_id || (input.nrg_agent === false ? "services" : "NRG Agent " + (input.agent_tier || ""))) + ", " + (input.segment || "solo") + ")." : null, booking: null }; }\n'
     '  if (name === "join_waitlist") { var jw = await a3JoinWaitlist(env, input); return { result: jw, note: jw.ok ? "Joined the NRG Agent waitlist from the chat (" + (input.segment || "solo") + ")." : null, booking: null }; }',
     "tool runner wired")
once("NRGTECH PRICE LIST (public",
     'var blocks = [{ type: "text", text: NRG_AI_SYSTEM_PROMPT + buildKbPromptText(stable), cache_control: { type: "ephemeral" } }];',
     'var blocks = [{ type: "text", text: NRG_AI_SYSTEM_PROMPT + "\\n\\nNRGTECH PRICE LIST (public, the only source of prices):\\n" + offerPromptText() + buildKbPromptText(stable), cache_control: { type: "ephemeral" } }];',
     "price list added to the chat system prompt")
for a, b in [("(included with the AI Agent)", "(included with NRG Agent)"),
             ("AI Agent and marketing month to month; 14-day free trial of the AI Agent, no card", "NRG Agent and marketing month to month; 14-day free trial of NRG Agent, no card")]:
    if a in src:
        src = src.replace(a, b); print("price-list wording: " + b[:40])
once("const a3Seed = a3PackageSeed(body.tierId);",
     "  let seedMessage;\n  if (selectedTier) {",
     "  const a3Seed = a3PackageSeed(body.tierId);\n  let seedMessage;\n  if (a3Seed) {\n    seedMessage = a3Seed;\n  } else if (selectedTier) {",
     "package seed added")
once("&& !a3Seed && !selectedTier",
     "if (!safeHistory.length && fromPageLabel && !selectedTier",
     "if (!safeHistory.length && fromPageLabel && !a3Seed && !selectedTier",
     "from-page seed skips package arrivals")
once('url.searchParams.get("package")',
     'const tierParam = (url.searchParams.get("tier") || "").trim().toLowerCase();\n  const tierValid = PRICING_CATALOG.tiers.some(function(t) { return t.id === tierParam; });',
     'const tierParam = (url.searchParams.get("package") || url.searchParams.get("tier") || "").trim().toLowerCase();\n  const tierValid = !!offerPackage(tierParam) || PRICING_CATALOG.tiers.some(function(t) { return t.id === tierParam; });',
     "/nrg-ai accepts ?package=")
once("${a3NrgAiPackagesSection()}",
     """<section class="tight">
  <div class="wrap">
    <div class="section-head">
      <div class="eyebrow">Or Start From A Package</div>
      <h2>Prefer to pick a starting point first?</h2>
      <p>Choose the package built for your business, or build your own — either way, clicking through brings NRG AI up to speed on what you've already picked.</p>
    </div>
  </div>
</section>
${renderPackagesGridSectionHtml()}
${renderBuildYourOwnSectionHtml()}
${renderPackagesBuilderScript()}""",
     "${a3NrgAiPackagesSection()}",
     "old package picker replaced on /nrg-ai")
once("out.offer_2027 = a3LookupOffer(input);",
     '  if (!out.services && !out.packages) out.message = "No match.";\n  out.note = "Internal prices.',
     '  out.offer_2027 = a3LookupOffer(input);\n  if (!out.services && !out.packages) out.message = "No match in the legacy catalog; see offer_2027.";\n  out.note = "offer_2027 = the current public 2027 prices (quote these to new prospects). services/packages = LEGACY catalog still used by existing proposals. Internal prices.',
     "workspace lookup returns the 2027 offer too")
open(W, "w", encoding="utf-8").write(src)
