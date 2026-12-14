#!/usr/bin/env python3
"""OIH /listings: 6 cards per section, the rest under "Show More"; no eyebrow on Past listings (Roozbeh, 2026-12-14).

Stacked on LISTINGS-NAV (and DAILY-MARKET, CARD-NO-ROOMS, FEATURED-BROKERAGE); remove this one first.
  1. Every card grid on /listings (Narges's listings, Featured, New Listings, Price Decrease, Past listings) shows its
     first 6 cards (two rows of 3 on desktop, stacked on a phone). The rest sit in a native <details> under a
     "Show More (n)" pill that reads "Show Less" when open. No script: <details> works without JavaScript.
  2. Past listings loses its "Recently leased" / "Recently sold" eyebrow.

Usage:
  python3 _checks/patch_listings_show_more.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_listings_show_more.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_listings_show_more.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
"""
import sys

M = "SHOW-MORE"
HUNKS = []

HUNKS.append(("helper",
"""// DAILY-MARKET:END fetch
""",
"""// DAILY-MARKET:END fetch
// SHOW-MORE:BEGIN helper (2026-12-14): first 6 cards, the rest under a native <details> "Show More".
const LISTINGS_FIRST_VIEW = 6;
function listingGridHtml(items, cardFn, style) {
  const attr = style ? ` style="${style}"` : "";
  const first = items.slice(0, LISTINGS_FIRST_VIEW), rest = items.slice(LISTINGS_FIRST_VIEW);
  const grid = `<div class="nl-grid"${attr}>${first.map((it) => cardFn(it)).join("\\n")}</div>`;
  if (!rest.length) return grid;
  return `${grid}<details class="nl-more"><summary><span class="nl-more-open">Show More (${rest.length})</span><span class="nl-more-close">Show Less</span></summary><div class="nl-grid" style="margin-top:24px">${rest.map((it) => cardFn(it)).join("\\n")}</div></details>`;
}
// SHOW-MORE:END helper
"""))

HUNKS.append(("css",
"""  /* LISTINGS-NAV: jump links under the intro */
""",
"""  /* SHOW-MORE: the pill under each section's first 6 cards */
  .nl-more { margin-top:24px; }
  .nl-more > summary { list-style:none; display:inline-flex; align-items:center; min-height:44px; padding:0 22px; border:1px solid #1d1d1f; border-radius:980px; font-size:15px; font-weight:500; color:#1d1d1f; background:#ffffff; cursor:pointer; user-select:none; }
  .nl-more > summary::-webkit-details-marker { display:none; }
  .nl-more > summary:hover, .nl-more > summary:focus-visible { background:#1d1d1f; color:#ffffff; }
  .nl-more .nl-more-close, .nl-more[open] .nl-more-open { display:none; }
  .nl-more[open] .nl-more-close { display:inline; }
  /* LISTINGS-NAV: jump links under the intro */
"""))

HUNKS.append(("grid-mine",
"""<div class="nl-grid">${active.map(listingCardHtml).join("\\n")}</div>""",
"""${listingGridHtml(active, listingCardHtml) /* SHOW-MORE */}"""))

HUNKS.append(("grid-past",
"""<div class="nl-grid" style="margin-top:28px">${past.map(listingCardHtml).join("\\n")}</div>""",
"""${listingGridHtml(past, listingCardHtml, "margin-top:28px") /* SHOW-MORE */}"""))

HUNKS.append(("grid-featured",
"""<div class="nl-grid" style="margin-top:28px">${featured.map(featuredCardHtml).join("\\n")}</div>""",
"""${listingGridHtml(featured, featuredCardHtml, "margin-top:28px") /* SHOW-MORE */}"""))

HUNKS.append(("grid-daily",
"""<div class="nl-grid" style="margin-top:28px">${items.map((it) => dailyCardHtml(it, withDrop)).join("\\n")}</div>""",
"""${listingGridHtml(items, (it) => dailyCardHtml(it, withDrop), "margin-top:28px") /* SHOW-MORE */}"""))

HUNKS.append(("past-eyebrow",
"""<div class="nl-wrap"><p class="nl-eyebrow">Recently ${past.some((p) => p.facts.isLease) ? "leased" : "sold"}</p><h2 class="nl-h2">Past listings</h2>""",
"""<div class="nl-wrap"><h2 class="nl-h2">Past listings</h2>"""))


def main():
    if len(sys.argv) < 2:
        print(__doc__); sys.exit(64)
    path, mode = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "--apply")
    src = open(path, encoding="utf-8").read()
    for name, old, new in HUNKS:
        assert new not in old, f"hunk {name}: new text inside old text breaks the applied check"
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
        if "LISTINGS-NAV" not in src: sys.exit(f"{M}: needs LISTINGS-NAV applied first; nothing written")
        for (name, old, new), (_, done, n_old) in zip(HUNKS, state):
            if done: continue
            if n_old != 1: sys.exit(f"{M}: anchor for hunk '{name}' found {n_old} times (need 1); nothing written")
            src = src.replace(old, new)
    open(path, "w", encoding="utf-8").write(src)
    print(f"{M}: {'removed' if mode == '--remove' else 'applied'} ({len(HUNKS)} hunks)")


if __name__ == "__main__":
    main()
