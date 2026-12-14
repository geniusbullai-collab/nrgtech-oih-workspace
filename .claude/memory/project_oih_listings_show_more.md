---
name: project_oih_listings_show_more
description: OIH /listings: each section shows 6 cards, the rest under a "Show More (n)" pill; Past listings eyebrow removed — SHOW-MORE LIVE 7a639e34 2026-12-14, verified
metadata:
  type: project
---

Roozbeh 2026-12-14: limit each /listings section to one row (max 6) with the rest under "Show More"; remove "RECENTLY LEASED" above Past listings. He chose "6 cards, 2 rows" (desktop grid is 3 wide, so 6 = two rows; stacked on a phone).

**LIVE 7a639e34d028452f (2026-12-14, Roozbeh ran deploy.sh; verified in the browser: Featured 6/12, New 6/9, Price Decrease 6/8 each with Show More; Past listings 2 cards, no eyebrow).** `_checks/patch_listings_show_more.py` (marker SHOW-MORE, 7 hunks, stacked on LISTINGS-NAV; remove it first). Server helper `listingGridHtml(items, cardFn, style)` (`LISTINGS_FIRST_VIEW = 6`) used by all five grids (hers, Featured, New, Price Decrease, Past). The rest sit in a native `<details class="nl-more">`: pill "Show More (n)" / "Show Less", 44 px, no page script. Six or fewer = no pill. The patch asserts that no hunk's new text is inside its old text (see [[project_oih_listings_page_nav]] gotcha).

Checks: smoke 439/0 on `_checks/build/worker.more.js` (guarded check, cards counted by `class="nl-card"` exactly — `nl-card-body`/`nl-card-img` would triple-count); 438/0 on the live file. Preview `listings-more1214.html` (Featured capped at 12 like live): 6 visible per section (use `checkVisibility()`; `offsetParent` still reports closed-<details> cards as visible), Show More opens all and reads Show Less, 375 px 0 overflow.
