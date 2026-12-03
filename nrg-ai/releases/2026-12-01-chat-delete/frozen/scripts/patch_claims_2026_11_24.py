#!/usr/bin/env python3
"""False-claims copy fixes, 2026-11-24 (approved edit list sections D and E), for the parts of worker.js that no
module file regenerates:
  E  /pitch slide (core worker.js, no module): "tailored proposal" -> "priced recommendation".
  D  offerPromptText() founding-member wording. The source of truth is scripts/patch_offer_a1.py, but that script
     only inserts its helpers once, so re-running it does not refresh this line in an existing worker.js.
Re-runnable: each edit is applied when the old text is present, skipped when the new text is already there, and the
script fails loudly if neither is found (the anchor moved; fix the anchor, do not improvise copy).
Usage: python3 scripts/patch_claims_2026_11_24.py [path/to/worker.js]   (default: src/worker.js)"""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
EDITS = [
    ("E pitch", "turns a website visitor into a qualified, tailored proposal in minutes",
                "turns a website visitor into a qualified, priced recommendation in minutes"),
    ("D founding", "founding-member offer: first 20 solo agents keep $49.99 for life.",
                   "founding-member offer: the first 20 solo agents lock $49.99/mo for as long as they stay subscribed."),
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
open(W, "w", encoding="utf-8").write(src)
print("wrote " + W)
