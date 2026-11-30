#!/usr/bin/env python3
"""Claims follow-up 2026-11-25 (b), Rome's calls, for core worker.js pages that no module regenerates:
  C  /pitch (renderPitchDeckPage) "Growing Teams" card: "lead routing that actually works" -> lead routing marked planned (as R5).
  A  NRG AI visitor summary (NRG_AI_SUMMARY_PROMPT only): its category tag list drops DDF ("MLS/IDX & Data Integrations", the
     OFFER_2027 label). The summary's categories are only shown to the visitor; NRG_AI_FINALIZE_PROMPT and the legacy PRICING_CATALOG keep
     the old name (stored in proposals, deferred).
  E  /about (renderAboutPage): Narges's experience is "more than 17 years of investment experience" (her confirmed wording,
     OIH/Marketing/AI-Visibility/narges-answers.md, 2026-11-24), not "more than 20 years". Roozbeh's own "20 years" line is about him
     and is left alone.
Independent of patch_claims_2026_11_25.py (no shared anchors); the deploy recipe runs it right after that script.
Re-runnable: each edit is applied when the old text is present, skipped when the new text is already there, and the script fails
loudly (writes nothing) if neither is found exactly once: the anchor moved; fix the anchor, do not improvise copy.
Usage: python3 scripts/patch_claims_2026_11_25b.py [path/to/worker.js]   (default: src/worker.js)"""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
EDITS = [
    ("C pitch growing teams",
     '{ h: "Growing Teams", d: "Shared infrastructure and consistent branding across every agent, with lead routing that actually works." }',
     '{ h: "Growing Teams", d: "Shared infrastructure and consistent branding across every agent. Lead routing is planned." }'),
    ("E about: company story",
     "Narges Shahsavarani had already spent more than 20 years investing in the Ottawa real estate market before she became a licensed Realtor herself.",
     "Narges Shahsavarani was already a long-time investor in the Ottawa real estate market when she became a licensed Realtor herself; today she has more than 17 years of investment experience."),
    ("E about: founder card",
     "<p>A licensed Realtor with more than 20 years of experience investing in the Ottawa market herself, Narges built NRGTech's platform first",
     "<p>A licensed Realtor with more than 17 years of investment experience in the Ottawa market, Narges built NRGTech's platform first"),
]
bad = False
# A: line-scoped, because the same category string also sits in NRG_AI_FINALIZE_PROMPT, which must keep it.
SUM = "const NRG_AI_SUMMARY_PROMPT = "
OLD_CAT, NEW_CAT = "MLS/IDX/DDF & Data Integrations", "MLS/IDX & Data Integrations"
if src.count(SUM) != 1:
    print("A summary prompt: ANCHOR PROBLEM (x%d)" % src.count(SUM)); bad = True
else:
    a = src.index(SUM); b = src.index("\n", a); line = src[a:b]
    if line.count(OLD_CAT) == 1 and line.count(NEW_CAT) == 0:
        src = src[:a] + line.replace(OLD_CAT, NEW_CAT, 1) + src[b:]; print("A summary categories: applied")
    elif line.count(OLD_CAT) == 0 and line.count(NEW_CAT) == 1:
        print("A summary categories: already applied")
    else:
        print("A summary categories: ANCHOR PROBLEM (old x%d, new x%d)" % (line.count(OLD_CAT), line.count(NEW_CAT))); bad = True
# patch_claims_2026_11_25c.py later turns "licensed Realtor" into "licensed REALTOR®" in both E lines; that form counts as applied
# here, so this script stays re-runnable on a build (or live) that already has 25c.
def later(s): return s.replace("licensed Realtor", "licensed REALTOR®")
for label, old, new in EDITS:
    n_old, n_new = src.count(old), src.count(new) + (src.count(later(new)) if later(new) != new else 0)
    if n_old == 1 and n_new == 0:
        src = src.replace(old, new, 1); print(label + ": applied")
    elif n_old == 0 and n_new == 1:
        print(label + ": already applied")
    else:
        print(label + ": ANCHOR PROBLEM (old x%d, new x%d)" % (n_old, n_new)); bad = True
if bad: sys.exit(1)
for fn, words in (("renderPitchDeckPage", ("routing that actually works",)), ("renderAboutPage", ("more than 20 years", "20+ years"))):
    a = src.find("function " + fn + "() {")
    b = src.find("\nfunction ", a + 10)
    page = src[a:b if b > a else len(src)]
    left = [w for w in words if w in page]
    if a < 0 or left:
        print("CHECK FAILED: " + fn + (" still has " + ", ".join(left) if left else " not found")); sys.exit(1)
open(W, "w", encoding="utf-8").write(src)
print("wrote " + W)
