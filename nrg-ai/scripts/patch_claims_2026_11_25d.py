#!/usr/bin/env python3
"""Claims follow-up 2026-11-25 (d): NRGTech CRM is built in-house by NRGTech; it is NOT GoHighLevel (Roozbeh, 2026-11-25).
Core worker.js only (no module regenerates these); the KB side of the same fix is in kb/*.md (build_kb.py).
  1  Legacy PRICING_CATALOG (internal staff assistant lookup_catalog + legacy-model proposal prompts):
     "CRM Setup & Configuration (GoHighLevel)" -> "CRM Setup & Configuration (NRGTech CRM)" (the KB's name for it).
  2  "CRM Platform Fee (GoHighLevel)", a third-party SaaS pass-through that does not exist for an in-house CRM: renamed
     "CRM Platform Fee", note emptied, FLAGGED retired: true (same treatment as patch_claims_2026_11_25c.py), so it drops
     out of nrgAiLookupCatalogInternal and buildPricingCatalogPromptText while pricingCatalogServiceById still resolves it.
  The ids (crm-setup-configuration-gohighlevel, crm-platform-fee-gohighlevel) are NOT renamed: saved proposals, intake
  (INTAKE_SERVICE_GROUPS) and tier service lists key on them, and ids are never shown to a visitor.
  Not touched, unreachable (A2 serves / and 301s /platform, /packages, /solutions/*): renderHomePage, renderPlatformPage,
  SOLUTION_DETAIL_PAGES, PRICING_TIER_COPY. Not a claim about us: NRG_AI_PLATFORM_SIGS "GoHighLevel funnel" (detects the
  platform a prospect's own site runs on).
Runs after patch_claims_2026_11_25c.py (independent anchors).
Re-runnable: each edit is applied when the old text is present, skipped when the new text is already there, and the script
fails loudly (writes nothing) if neither is found exactly once: the anchor moved; fix the anchor, do not improvise copy.
Usage: python3 scripts/patch_claims_2026_11_25d.py [path/to/worker.js]   (default: src/worker.js)"""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
EDITS = [
    ("1 catalog: CRM setup name",
     '{ id: "crm-setup-configuration-gohighlevel", category: "CRM Build & Automation", name: "CRM Setup & Configuration (GoHighLevel)",',
     '{ id: "crm-setup-configuration-gohighlevel", category: "CRM Build & Automation", name: "CRM Setup & Configuration (NRGTech CRM)",'),
]
bad = False
# 2: line-scoped, so this file carries no copy of the live note's unicode escape (the em dash inside the old note).
FEE_ID = '{ id: "crm-platform-fee-gohighlevel", '
FEE_NEW = FEE_ID + 'category: "CRM Build & Automation", name: "CRM Platform Fee", type: "monthly", solo: 97, team: 297, brokerage: 497, note: "", passthrough: true, retired: true },'
FEE_OLD_START = FEE_ID + 'category: "CRM Build & Automation", name: "CRM Platform Fee (GoHighLevel)", type: "monthly", solo: 97, team: 297, brokerage: 497, note: "Third-party SaaS fee, passed through at cost '
FEE_OLD_END = ' NOT discounted or marked up", passthrough: true },'
if src.count(FEE_ID) != 1:
    print("2 catalog fee: ANCHOR PROBLEM (id x%d)" % src.count(FEE_ID)); bad = True
else:
    a = src.index(FEE_ID); b = src.index("\n", a); line = src[a:b]
    if line == FEE_NEW:
        print("2 catalog: retire third-party CRM platform fee: already applied")
    elif line.startswith(FEE_OLD_START) and line.endswith(FEE_OLD_END) and len(line) - len(FEE_OLD_START) - len(FEE_OLD_END) <= 8:
        src = src[:a] + FEE_NEW + src[b:]; print("2 catalog: retire third-party CRM platform fee: applied")
    else:
        print("2 catalog fee: ANCHOR PROBLEM (line text changed)"); bad = True
for label, old, new in EDITS:
    n_old, n_new = src.count(old), src.count(new)
    if n_old == 1 and n_new == 0:
        src = src.replace(old, new, 1); print(label + ": applied")
    elif n_old == 0 and n_new == 1:
        print(label + ": already applied")
    else:
        print(label + ": ANCHOR PROBLEM (old x%d, new x%d)" % (n_old, n_new)); bad = True
if bad: sys.exit(1)
open(W, "w", encoding="utf-8").write(src)
print("wrote " + W)
