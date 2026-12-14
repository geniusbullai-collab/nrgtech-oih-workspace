#!/usr/bin/env python3
"""Staff CMA probe takes the CMA-ADJUST facts (2026-12-14, Roozbeh "Yes, add them").

GET /api/admin/agent/tenants/<id>/feed/test?cma=<address>&type=&beds=&baths=&sqft=&months=&storeys=&lot=&condition=
now passes storeys, lot and condition to agCmaSelect exactly as cma_report does, and returns the computed figures (suggested range,
adjusted median, each comparable's adjustment lines). Read-only as before: no narrative, no document, nothing stored. Marker CMA-PROBE.

Usage: python3 scripts/patch_cma_probe.py [--check | --remove]
"""
import sys, os

MARK = "CMA-PROBE"
APP = os.path.join(os.environ.get("CMA_PATCH_SRC") or os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "src"), "b0_agent_app.js")
PAIRS = [
    ('''sqft: Number(url.searchParams.get("sqft")) || null, months: Number(url.searchParams.get("months")) || null });
      return agJson(Object.assign({ ok: !sel.error, ms: Date.now() - started }, sel));''',
     '''sqft: Number(url.searchParams.get("sqft")) || null, months: Number(url.searchParams.get("months")) || null, storeys: agClip(url.searchParams.get("storeys"), 20) || null, lot: agClip(url.searchParams.get("lot"), 40) || null, condition: agClip(url.searchParams.get("condition"), 30) || null /* CMA-PROBE */ });
      if (!sel.error) { const fig = agCmaFigures(sel.comps, sel.actives, sel.enough_for_range, sel.subject); sel.figures = { ranged: fig.ranged, range_low: fig.lo, range_high: fig.hi, no_range: fig.no_range, adjusted: fig.adjusted, median: fig.stats.median, adj_median: fig.stats.adj_median, n: fig.stats.n }; } /* CMA-PROBE */
      return agJson(Object.assign({ ok: !sel.error, ms: Date.now() - started }, sel));'''),
]

mode = "--check" if "--check" in sys.argv else "--remove" if "--remove" in sys.argv else "apply"
text = open(APP, encoding="utf-8").read()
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
open(APP, "w", encoding="utf-8").write(text)
print("%s %s" % (MARK, "removed" if mode == "--remove" else "applied"))
