#!/usr/bin/env python3
"""OIH homepage: show the three new community tiles (Roozbeh, 2026-12-10).

Stacked on _checks/patch_community_three_pages.py (live 9790a756), which marked the Glebe & Old Ottawa South,
Riverside South & Findlay Creek and Stittsville Community Hub tiles hubOnly and kept the homepage at 8. Roozbeh then
asked for them on the homepage too. This patch:
  1. drops the hubOnly filter in renderHomePage, so the homepage mosaic shows all 11 Community Hub tiles;
  2. copies the three tiles' animation CSS into HOMEPAGE_MOSAIC_CSS (the homepage keeps its own copy of the hub's
     tile styles, see the comment there), word for word from the Community Hub stylesheet.
After this, patch_community_three_pages.py --check reports partial (its home-filter hunk is replaced); remove this
patch first if that one ever has to come out.

Usage:
  python3 _checks/patch_community_home_tiles.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_community_home_tiles.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_community_home_tiles.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
"""
import sys, os

HUNKS = []
HUNKS.append(("home-all-tiles",
    "  const homepageMosaicHtml = COMMUNITY_HUB_CONTENT.mosaic.filter((m) => !m.hubOnly /* COMMUNITY-3PAGES */).map(",
    "  const homepageMosaicHtml = COMMUNITY_HUB_CONTENT.mosaic /* COMMUNITY-HOME-TILES: all 11 tiles, hubOnly ignored */.map("))

CSS = """  /* COMMUNITY-HOME-TILES:BEGIN css (copied from the Community Hub stylesheet, 2026-12-10) */
  /* "The Glebe & Old Ottawa South" — canal under the Bank Street bridge, skaters gliding across. */
  .rh-anim-glebe-wrap { width:140px; height:92px; }
  .rh-anim-glebe-svg { width:100%; height:100%; overflow:visible; }
  .rh-anim-glebe-line { fill:none; stroke:#f5f5f7; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; opacity:0.85; }
  .rh-anim-glebe-arch { fill:none; stroke:#f5f5f7; stroke-width:1.4; stroke-linecap:round; opacity:0.5; }
  .rh-anim-glebe-house { fill:none; stroke:#f5f5f7; stroke-width:1.6; stroke-linejoin:round; opacity:0.7; }
  .rh-anim-glebe-window { fill:#f5f5f7; opacity:0.3; }
  .rh-anim-glebe-ice { fill:#4a90c4; opacity:0.18; }
  .rh-anim-glebe-ice-line { fill:none; stroke:#f5f5f7; stroke-width:1; stroke-linecap:round; opacity:0.25; }
  .rh-anim-glebe-skater path { fill:none; stroke-width:1.6; stroke-linecap:round; stroke-linejoin:round; }
  .rh-anim-glebe-skater-a { animation:rhAnimGlebeGlide 7s ease-in-out infinite; }
  .rh-anim-glebe-skater-b { animation:rhAnimGlebeGlide 7s ease-in-out infinite reverse; animation-delay:-3.5s; }
  @keyframes rhAnimGlebeGlide {
    0%   { transform:translate(18px, 74px); }
    50%  { transform:translate(122px, 72px); }
    100% { transform:translate(18px, 74px); }
  }
  @media (prefers-reduced-motion: reduce) {
    .rh-anim-glebe-skater-a, .rh-anim-glebe-skater-b { animation:none !important; transform:translate(40px, 74px); }
    .rh-anim-glebe-skater-b { transform:translate(100px, 72px); }
  }

  /* "Riverside South & Findlay Creek" — new homes going up, a plane climbing out of the airport. */
  .rh-anim-rsouth-wrap { width:140px; height:92px; }
  .rh-anim-rsouth-svg { width:100%; height:100%; overflow:visible; }
  .rh-anim-rsouth-ground { stroke:#f5f5f7; stroke-width:2; stroke-linecap:round; opacity:0.7; }
  .rh-anim-rsouth-house { fill:none; stroke:#f5f5f7; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; opacity:0.85; }
  .rh-anim-rsouth-house-new { stroke-dasharray:4 3; opacity:0.6; }
  .rh-anim-rsouth-door { fill:#f5f5f7; opacity:0.3; }
  .rh-anim-rsouth-frame { fill:none; stroke:#f5f5f7; stroke-width:1.4; stroke-linecap:round; opacity:0.45; }
  .rh-anim-rsouth-trail { fill:none; stroke-width:1.2; stroke-dasharray:3 4; opacity:0.45; }
  .rh-anim-rsouth-plane { animation:rhAnimRsouthClimb 8s linear infinite; }
  @keyframes rhAnimRsouthClimb {
    0%   { transform:translate(-20px, 30px) rotate(-8deg); opacity:0; }
    10%  { opacity:1; }
    90%  { opacity:1; }
    100% { transform:translate(140px, 6px) rotate(-8deg); opacity:0; }
  }
  @media (prefers-reduced-motion: reduce) {
    .rh-anim-rsouth-plane { animation:none !important; transform:translate(60px, 16px) rotate(-8deg); }
  }

  /* "Stittsville" — Main Street storefronts beside the Trans Canada Trail, a cyclist rolling through. */
  .rh-anim-stitts-wrap { width:140px; height:92px; }
  .rh-anim-stitts-svg { width:100%; height:100%; overflow:visible; }
  .rh-anim-stitts-shop { fill:none; stroke:#f5f5f7; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; opacity:0.85; }
  .rh-anim-stitts-awning { opacity:0.8; }
  .rh-anim-stitts-window { fill:#f5f5f7; opacity:0.3; }
  .rh-anim-stitts-tree { fill:none; stroke:#4a9b7a; stroke-width:1.6; stroke-linecap:round; stroke-linejoin:round; opacity:0.8; }
  .rh-anim-stitts-road { stroke:#f5f5f7; stroke-width:2; stroke-linecap:round; opacity:0.7; }
  .rh-anim-stitts-trail { fill:none; stroke:#f5f5f7; stroke-width:1.2; stroke-dasharray:2 4; stroke-linecap:round; opacity:0.4; }
  .rh-anim-stitts-bike circle { fill:none; stroke-width:1.6; }
  .rh-anim-stitts-bike path { fill:none; stroke-width:1.6; stroke-linecap:round; stroke-linejoin:round; }
  .rh-anim-stitts-bike { animation:rhAnimStittsRide 7s linear infinite; }
  @keyframes rhAnimStittsRide {
    0%   { transform:translate(-24px, 77px); }
    100% { transform:translate(150px, 77px); }
  }
  @media (prefers-reduced-motion: reduce) {
    .rh-anim-stitts-bike { animation:none !important; transform:translate(56px, 77px); }
  }
  /* COMMUNITY-HOME-TILES:END css */
"""
ANCHOR = "const HOMEPAGE_MOSAIC_CSS = `\n"
HUNKS.append(("home-css", ANCHOR, ANCHOR + CSS))


def state(src):
    present = [n for n, _o, new in HUNKS if new in src]
    if len(present) == len(HUNKS): return "applied"
    if not present: return "absent"
    return "partial:" + ",".join(present)


def main():
    if len(sys.argv) < 2 or sys.argv[1].startswith("--"):
        print(__doc__); sys.exit(2)
    path = sys.argv[1]; mode = sys.argv[2] if len(sys.argv) > 2 else "--apply"
    src = open(path, encoding="utf-8").read()
    st = state(src)
    if mode == "--check":
        print(st); sys.exit(0 if st == "applied" else 2 if st.startswith("partial") else 1)
    if mode == "--remove":
        if st == "absent": print("nothing to remove"); return
        for name, old, new in reversed(HUNKS):
            if new in src: src = src.replace(new, old, 1); print("removed", name)
        open(path, "w", encoding="utf-8").write(src); print("state:", state(src)); return
    if st == "applied": print("already applied"); return
    for name, old, new in HUNKS:
        if new in src: print("kept", name); continue
        if src.count(old) != 1: print("ANCHOR for %s found %d times — not patching" % (name, src.count(old))); sys.exit(1)
        src = src.replace(old, new, 1); print("applied", name)
    open(path, "w", encoding="utf-8").write(src)
    print("state:", state(src), "->", os.path.relpath(path))


if __name__ == "__main__":
    main()
