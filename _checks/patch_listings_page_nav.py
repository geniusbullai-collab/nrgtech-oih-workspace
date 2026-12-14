#!/usr/bin/env python3
"""OIH /listings: hide Narges's empty section, drop the Featured eyebrow, add jump links (Roozbeh, 2026-12-14).

Stacked on DAILY-MARKET (and FEATURED-BROKERAGE, CARD-NO-ROOMS); remove this one first.
  1. Narges's listings section shows only when she has at least one active listing. With none, the top of the page is
     a short intro ("Ottawa Homes for Sale") so the page still has its one h1, and her section is not rendered at all.
  2. Featured Ottawa Listings loses its "From Royal LePage Team Realty" eyebrow (the sub line still names the brokerage).
  3. Under the intro: pill links "Narges's Listings" (only when she has one), "Featured Listings", "New Listings", "Price Decrease" to #featured, #new-today,
     #price-decrease (hers: #narges-listings); a link shows only when its section is on the page (empty feed = no link). Smooth scroll, off for
     reduced-motion users.

Usage:
  python3 _checks/patch_listings_page_nav.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_listings_page_nav.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_listings_page_nav.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
"""
import sys

M = "LISTINGS-NAV"
HUNKS = []

HUNKS.append(("css",
"""  .nl-section { padding:clamp(40px,6vw,72px) 0; }
""",
"""  .nl-section { padding:clamp(40px,6vw,72px) 0; }
  /* LISTINGS-NAV: jump links under the intro */
  html { scroll-behavior:smooth; }
  @media (prefers-reduced-motion: reduce) { html { scroll-behavior:auto; } }
  section[id] { scroll-margin-top:12px; }
  .nl-jump { display:flex; flex-wrap:wrap; gap:10px; margin-top:24px; }
  .nl-jump a { display:inline-flex; align-items:center; min-height:44px; border:1px solid #d2d2d7; border-radius:980px; padding:0 18px; font-size:14px; font-weight:500; line-height:1.2; text-decoration:none; color:#1d1d1f; background:#ffffff; }
  .nl-jump a:hover, .nl-jump a:focus-visible { border-color:#1d1d1f; }
"""))

HUNKS.append(("featured-eyebrow",
"""<div class="nl-wrap"><p class="nl-eyebrow">From ${escapeHtml(FEATURED_BROKER_NAME)}</p><h2 class="nl-h2">Featured Ottawa Listings</h2>""",
"""<div class="nl-wrap"><h2 class="nl-h2">Featured Ottawa Listings</h2>"""))

HUNKS.append(("top",
"""<section class="nl-section">
  <div class="nl-wrap">
    <p class="nl-eyebrow">Narges's listings</p>
    <h1 class="nl-h1">Homes listed by Narges</h1>
    <p class="nl-sub">Every home Narges is representing right now, with her own photos and video walkthroughs &mdash; and a direct line to her for a showing.</p>
    <div style="margin-top:36px">${activeHtml}</div>
  </div>
</section>
""",
"""${(() => { /* LISTINGS-NAV top */
  const jumps = [[active.length ? "mine" : "", "narges-listings", "Narges's Listings"], [featuredHtml, "featured", "Featured Listings"], [newHtml, "new-today", "New Listings"], [dropHtml, "price-decrease", "Price Decrease"]].filter(([html]) => html);
  const jumpHtml = jumps.length ? `<nav class="nl-jump" aria-label="Jump to a section">${jumps.map(([, id, label]) => `<a href="#${id}">${label}</a>`).join("")}</nav>` : "";
  if (active.length) return `<section class="nl-section" id="narges-listings">
  <div class="nl-wrap">
    <p class="nl-eyebrow">Narges's listings</p>
    <h1 class="nl-h1">Homes listed by Narges</h1>
    <p class="nl-sub">Every home Narges is representing right now, with her own photos and video walkthroughs &mdash; and a direct line to her for a showing.</p>
    ${jumpHtml}
    <div style="margin-top:36px">${activeHtml}</div>
  </div>
</section>`;
  return `<section class="nl-section" style="padding-bottom:clamp(28px,4vw,44px)">
  <div class="nl-wrap">
    <p class="nl-eyebrow">Listings</p>
    <h1 class="nl-h1">Ottawa Homes for Sale</h1>
    <p class="nl-sub">Featured listings from Royal LePage Team Realty, plus every new listing and price decrease in Ottawa today &mdash; updated automatically from the MLS&reg;.</p>
    ${jumpHtml}
  </div>
</section>`;
})()}
"""))


def main():
    if len(sys.argv) < 2:
        print(__doc__); sys.exit(64)
    path, mode = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "--apply")
    src = open(path, encoding="utf-8").read()
    state = [(name, src.count(new) == 1, src.count(old)) for name, old, new in HUNKS]
    applied = sum(1 for _, a, _ in state if a)
    if mode == "--check":
        print(f"{M}: {applied}/{len(HUNKS)} hunks applied")
        sys.exit(0 if applied == len(HUNKS) else (1 if applied == 0 else 2))
    if mode == "--remove":
        for name, old, new in reversed(HUNKS):
            if src.count(new) == 1: src = src.replace(new, old)
        assert M not in src, "marker left after remove"
    else:
        if "DAILY-MARKET" not in src: sys.exit(f"{M}: needs DAILY-MARKET applied first; nothing written")
        for (name, old, new), (_, done, n_old) in zip(HUNKS, state):
            if done: continue
            if n_old != 1: sys.exit(f"{M}: anchor for hunk '{name}' found {n_old} times (need 1); nothing written")
            src = src.replace(old, new)
    open(path, "w", encoding="utf-8").write(src)
    print(f"{M}: {'removed' if mode == '--remove' else 'applied'} ({len(HUNKS)} hunks)")


if __name__ == "__main__":
    main()
