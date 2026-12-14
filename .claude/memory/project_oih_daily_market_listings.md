---
name: project_oih_daily_market_listings
description: OIH /listings "New Listings" + "Price Decrease" (today, all Ottawa MLS homes for sale) — DAILY-MARKET LIVE 13bdedfc 2026-12-14, verified
metadata:
  type: project
---

Roozbeh 2026-12-14: /listings gets four sections — 1 Narges's Listings, 2 Featured Ottawa Listings (Team Realty, [[project_oih_featured_brokerage_listings]]), 3 New Listings (today), 4 Price Decrease (today) — 3 and 4 across ALL Ottawa MLS listings, any brokerage.

**LIVE 13bdedfc8a6dfd7f (2026-12-14, Roozbeh ran deploy.sh; verified live in the browser: 9 new, 8 drops, same counts as the preview from the /search API, so the Worker's own feed read agrees).** `_checks/patch_daily_market_listings.py` (marker DAILY-MARKET, 4 hunks, stacked on FEATURED-BROKERAGE; remove DAILY-MARKET first). `fetchDailyMarket`: one SimplyRETS read status=Active, counties=Ottawa, type RES+CND, sort=-modified, 500/page, paged (max 3) until rows were last changed before today; edge cache `daily-market-v1-<Ottawa day>` 10 min, never KV.
- New = `enteredAt` (mls.originalEntryTimestamp) on today's Ottawa date.
- Price Decrease = statusText "Price Change" + `modified` today + price < originalListPrice. **Limit:** the feed has no price-change date (listDate is always null on actives), so this is "latest event is a price change and updated today"; "Was $X" is the ORIGINAL list price, not yesterday's. A true day-over-day drop would need a daily price snapshot in D1 (not built).
- For sale only (listingType RNT dropped), her own listings not repeated, photo-first, 12 cards, heading gives today's count ("Showing 12 of N today"), "Listed by <brokerage>" via `tidyOfficeName` (ROYAL LEPAGE → Royal LePage, keeps RE/MAX, EXP), empty-day note, feed failure hides both; `dailyBands` alternates soft/white (featured soft, new white, drop soft, past white).

Data seen 2026-12-14 ~12:00 Ottawa (Monday): 9 new today, 8 price decreases today; of 155 "Price Change" rows, 146 below original, 2 above.

Checks: smoke 437/0 on `_checks/build/worker.daily.js` (guarded check: Ottawa-date boundary, rentals out, increase/yesterday out, URL, order, bands, Was/less/%, brokerage line, empty notes, feed failure), 436/0 on the live file. Preview `_checks/preview/render_daily_market.cjs` → `listings-daily1214.html` (real rows from the live /search API), checked in the browser at desktop + 375 (0 overflow).
