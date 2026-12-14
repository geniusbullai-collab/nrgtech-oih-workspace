---
name: project_oih_listings_page_nav
description: OIH /listings top: Narges's section hidden when she has no listing, Featured eyebrow removed, jump links (hers only when she has one) — LISTINGS-NAV LIVE ca5a1f9e 2026-12-14, verified
metadata:
  type: project
---

Roozbeh 2026-12-14: (1) hide Narges's Listings when empty, show only with at least one listing; (2) remove "FROM ROYAL LEPAGE TEAM REALTY" above Featured Ottawa Listings; (3) jump links at the top to Featured Listings / New Listings / Price Decrease; then (mid-build) a "Narges's Listings" link only when she has a listing.

**LIVE ca5a1f9ed585c53b (2026-12-14, Roozbeh ran deploy.sh; verified in the browser: one h1, no Narges section or link, 3 pills at 44 px, New Listings pill lands on its section).** `_checks/patch_listings_page_nav.py` (marker LISTINGS-NAV, 3 hunks, stacked on DAILY-MARKET; remove it first). With no active listing of hers the top is an intro (eyebrow "Listings", h1 "Ottawa Homes for Sale", one line) + pills; with one, her original section (now `id="narges-listings"`) + pills incl. "Narges's Listings" first. A pill shows only when its section is on the page. Pills 44 px (inline-flex, min-height), OIH 980px style; smooth scroll (off for reduced motion), `scroll-margin-top:12px` (header is not sticky).

**Gotcha found while building:** a hunk whose NEW text is a substring of its OLD text looks "already applied" to the idempotency check (the first eyebrow hunk was skipped on apply and doubled on --remove). New text must never occur in the original; the round-trip cmp caught it.

Checks: smoke 438/0 on `_checks/build/worker.nav.js` (guarded check: no Narges section/link when empty, one h1, links per section in order, hers first when present, no links with no sections, no Featured eyebrow); 437/0 on the live file. Preview `_checks/preview/render_daily_market.cjs <copy> <out> [withHers]` → `listings-nav1214.html` / `listings-nav-hers1214.html`, checked desktop + 375 (0 overflow; Price Decrease pill lands the heading 12 px from the top).
