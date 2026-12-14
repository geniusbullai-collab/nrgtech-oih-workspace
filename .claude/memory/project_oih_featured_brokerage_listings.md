---
name: project_oih_featured_brokerage_listings
description: OIH /listings "Featured Ottawa Listings" from Royal LePage Team Realty (office 506800), built 2026-12-14, preview approved? deploy pending
metadata:
  type: project
---

Roozbeh 2026-12-14: Narges has no active listing, so /listings showed only an empty note. Asked for her brokerage's listings (Royal LePage, MLS office id **506800**) as "Featured Ottawa Listings", auto-updating, never replacing her own.

**Built (not live yet):** `_checks/patch_featured_brokerage_listings.py` (marker FEATURED-BROKERAGE, 4 hunks, --check/--remove, remove round-trips to the original bytes). `fetchBrokerageFeatured` asks SimplyRETS `status=Active&counties=Ottawa&brokers=506800&type=RES&type=CND&sort=-listdate&limit=48`, edge-cached 10 min (`__cache/brokerage-featured-v1`, never KV), photo-first, 12 shown, her own listings de-duplicated out. Section sits under her own listings (soft band, id `featured`); her empty note links to `#featured` when the section has rows; Past listings band turns white when Featured shows. Cards open `/search?mlsId=…` (verified: opens the listing modal with photos + Narges's form) and carry "Listed by Royal LePage Team Realty, Brokerage". `FEATURED_BROKER_IDS` is an array: add other Team Realty office ids there.

**Safety guard (why):** the feed has three different Royal LePage brokerages in Ottawa (Team Realty 145, Integrity 45, Performance 29 of 719 newest, 2026-12-14). A row whose `officeName` is present and is not "Royal LePage Team Realty" is dropped, so the section can never show another brokerage even if the feed ignored `brokers=`. Consequence: if 506800 turned out NOT to be Team Realty's office id, the section would simply be empty (nothing wrong shown) — the first live check must confirm cards appear.

**Unverified until live:** that `brokers=506800` matches in the real PropTx feed (the SimplyRETS key exists only as a Worker secret; the demo account confirmed the `brokers` param filters). Sale only (RES + CND); leases not included — Roozbeh can ask to add RNT.

Checks: smoke 435/0 on the patched copy (new guarded check: feed URL has brokers/type/counties, Integrity row dropped, photo-first order, section under hers, no rows = no section), 434/0 on the live file. Preview `_checks/preview/render_featured_listings.cjs` → `listings-featured1214.html` (real Team Realty rows from the live /search API), checked in the browser pane at 1280 and 375 (0 overflow).

Related: [[project_narges_listings]], [[project_mls_number_display]], [[feedback_build_on_copy_not_root]].
