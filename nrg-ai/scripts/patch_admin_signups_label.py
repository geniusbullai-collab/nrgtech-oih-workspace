#!/usr/bin/env python3
"""NRGTech admin sidebar: the "Waitlist" tab is renamed "NRG Agent sign-ups" (2026-12-15, Roozbeh "Yes, rename it").

The page behind /admin/waitlist has listed free trials, subscribers and old waitlist rows under the heading
"NRG Agent sign-ups" since the 2026-11-05 go-live; only the sidebar label still said "Waitlist", so a new trial
looked like a waitlist entry. Label only: the URL, the table (nrg_agent_waitlist) and the page are unchanged.
Marker SIGNUPS-LABEL.

Usage: python3 scripts/patch_admin_signups_label.py [--check | --remove]   (SIGNUPS_PATCH_SRC = folder holding worker.js)
"""
import sys, os

MARK = "SIGNUPS-LABEL"
SRC = os.path.join(os.environ.get("SIGNUPS_PATCH_SRC") or os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "src"), "worker.js")
PAIRS = [
    ('{ key: "waitlist", href: "/admin/waitlist", label: "Waitlist" }',
     '{ key: "waitlist", href: "/admin/waitlist", label: "NRG Agent sign-ups" /* SIGNUPS-LABEL */ }'),
]

mode = "--check" if "--check" in sys.argv else "--remove" if "--remove" in sys.argv else "apply"
text = open(SRC, encoding="utf-8").read()
applied = sum(1 for _, new in PAIRS if text.count(new) == 1)
if mode == "--check":
    print("%s: %d/%d hunks applied" % (MARK, applied, len(PAIRS))); sys.exit(0 if applied in (0, len(PAIRS)) else 1)
if mode == "--remove":
    for old, new in reversed(PAIRS):
        if text.count(new) != 1: sys.exit("not applied")
        text = text.replace(new, old)
else:
    if applied == len(PAIRS): print("already applied"); sys.exit(0)
    for old, new in PAIRS:
        if text.count(old) != 1: sys.exit("find text occurs %d times: %r" % (text.count(old), old[:90]))
        text = text.replace(old, new)
open(SRC, "w", encoding="utf-8").write(text)
print("%s %s" % (MARK, "removed" if mode == "--remove" else "applied"))
