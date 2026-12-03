#!/usr/bin/env python3
"""Claims follow-up, 2026-11-25 (Roozbeh's /pitch decision), for the /pitch deck (renderPitchDeckPage, core worker.js, no module):
  P1  "MLS/IDX/DDF" -> "MLS/IDX" (and the deck's other "MLS/DDF" / "MLS or DDF" wording): NRGTech does not offer a DDF feed.
      Same for /about (renderAboutPage, served live): its two "MLS/DDF" lines. Older core pages that also say DDF or call
      tracking (renderHomePage, renderPlatformPage, renderSolutionsPage, SOLUTION_DETAIL_PAGES, PRICING_TIER_COPY) are not
      reachable: A2 serves / and 301s /platform, /solutions, /solutions/*, /packages (checked live 2026-11-25).
  P2  drop "call tracking" from the "Routed" step of the after-the-lead flow.
  P3  "Self-Learning Valuation Engine ... recalibrates itself" -> a nightly self-checked valuation engine (the engine re-tests its
      estimates against recent real sales every night; see memory project_nrg_ai_cma_spec).
The R3/R4/R5 copy of the same day lives in the module files (a2_site.js, kb/03_packages.md) and in the offer sources
(scripts/gen_offer_catalog.py, NRGTech-Offer-Proposal/_source/build.py -> src/offer_2027.json); this script only covers /pitch.
Re-runnable: each edit is applied when the old text is present, skipped when the new text is already there, and the script
fails loudly if neither is found exactly once (the anchor moved; fix the anchor, do not improvise copy). Nothing is written on failure.
Usage: python3 scripts/patch_claims_2026_11_25.py [path/to/worker.js]   (default: src/worker.js)"""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
EDITS = [
    ("P1 services card",
     '{ n: "03", h: "MLS/IDX/DDF & Data Integrations", d: "Live sale and rental listings, and data, synced from day one." }',
     '{ n: "03", h: "MLS/IDX & Data Integrations", d: "Live sale and rental listings, and data, synced from day one." }'),
    ("P1 problem slide",
     "<li>A web agency that doesn't understand MLS or DDF data.</li>",
     "<li>A web agency that doesn't understand MLS or IDX data.</li>"),
    ("P1 solution slide",
     "<li>MLS/DDF integration and CASL-compliant lead capture from day one — sale and rental listings.</li>",
     "<li>MLS/IDX integration and CASL-compliant lead capture from day one — sale and rental listings.</li>"),
    ("P1 difference card",
     'd: "Every decision — from MLS/DDF integration to CASL-compliant forms — starts from',
     'd: "Every decision — from MLS/IDX integration to CASL-compliant forms — starts from'),
    ("P1 about: story",
     "the website, the CRM, the MLS/DDF integrations, the marketing automation",
     "the website, the CRM, the MLS/IDX integrations, the marketing automation"),
    ("P1 about: approach",
     "<p>Every decision — from MLS/DDF integration to CASL-compliant forms — starts from",
     "<p>Every decision — from MLS/IDX integration to CASL-compliant forms — starts from"),
    ("P2 routed step",
     '{ n: "02", h: "Routed", d: "The CRM assigns it to the right agent; team inbox and call tracking log every touch." }',
     '{ n: "02", h: "Routed", d: "The CRM assigns it to the right agent, and the team inbox logs every touch." }'),
    ("P3 valuation card",
     'h: "Self-Learning Valuation Engine",\n      d: "Reviews its own accuracy every night against real outcomes and recalibrates itself — the kind of continuous improvement most real estate tech never gets."',
     'h: "Nightly Self-Checked Valuation Engine",\n      d: "Every night it re-tests its own estimates against recent real sales, so its accuracy is measured, not assumed — the kind of ongoing check most real estate tech never gets."'),
]
bad = False
for label, old, new in EDITS:
    n_old, n_new = src.count(old), src.count(new)
    if n_old == 1 and n_new == 0:
        src = src.replace(old, new, 1); print(label + ": applied")
    elif n_old == 0 and n_new == 1:
        print(label + ": already applied")
    else:
        print(label + ": ANCHOR PROBLEM (old x%d, new x%d)" % (n_old, n_new)); bad = True
if bad: sys.exit(1)
# the two public pages this script covers must carry none of the retired claims afterwards
for fn, words in (("renderPitchDeckPage", ("DDF", "call tracking", "Self-Learning", "recalibrates")), ("renderAboutPage", ("DDF", "call tracking"))):
    a = src.find("function " + fn + "() {")
    b = src.find("\nfunction ", a + 10)
    page = src[a:b if b > a else len(src)]
    left = [w for w in words if w in page]
    if a < 0 or left:
        print("CHECK FAILED: " + fn + (" still has " + ", ".join(left) if left else " not found")); sys.exit(1)
open(W, "w", encoding="utf-8").write(src)
print("wrote " + W)
