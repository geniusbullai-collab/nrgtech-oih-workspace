---
name: project_oih_featured_brokerage_listings
description: OIH /listings "Featured Ottawa Listings" = Royal LePage Team Realty for-sale homes, LIVE 2026-12-14 (359a0831); matched by office name because the feed has no numeric office id
metadata:
  type: project
---

Roozbeh 2026-12-14: Narges has no active listing, so /listings showed only an empty note. He asked for her brokerage's listings (gave Royal LePage MLS office id 506800) as "Featured Ottawa Listings", auto-updating, never replacing her own.

**LIVE 359a08316e196fb8 (2026-12-14, third deploy that day; Roozbeh ran deploy.sh).** `_checks/patch_featured_brokerage_listings.py` (marker FEATURED-BROKERAGE, 4 hunks, --check/--remove round-trips to the original bytes). Section under her own listings (soft band, `id="featured"`), 12 cards, photo-first, newest first; her empty note links to `#featured`; Past listings band turns white when it shows. Cards open `/search?mlsId=…` (listing modal + Narges's form) and say "Listed by Royal LePage Team Realty, Brokerage". Edge cache `__cache/brokerage-featured-v2`, 10 min, never KV.

**Why the office id is not used:** `brokers=506800` returned no Team Realty rows live, and the feed's `office.brokerid` for Team Realty is the NAME string ("ROYAL LEPAGE TEAM REALTY"), not a number. So `fetchBrokerageFeatured` tries the ids in `FEATURED_BROKER_IDS` first, then reads the 500 newest active Ottawa RES+CND listings and keeps those whose office name matches /royal le page team realty/. The section carries `data-source` (live: office-name) and `data-office-ids` for diagnosis. Ottawa has three separate Royal LePage brokerages (Team Realty, Integrity, Performance); only Team Realty is ever kept.

**Rentals:** the feed files rentals under RES/CND (`listingType` RNT); the first live version showed 4 of them, so `isLease` rows are dropped (page copy says "homes for sale").

Checks: smoke 435/0 (guarded check: id path one call, name fallback two calls with limit=500, Integrity dropped, office ids reported, lease filter present, section under hers, no rows = no section). Live: 12 for-sale cards, 0 rentals, 12 photos, 0 overflow in the browser; other pages 200, admin API 401.

Open nit: a vacant-land card shows "0 bed 0 bath" (the shared card prints zeros); not changed.

Related: [[project_narges_listings]], [[project_mls_number_display]], [[feedback_build_on_copy_not_root]].
