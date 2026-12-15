---
name: project_oih_blog_moderation
description: 2026-12-15 OIH blog comments now wait for approval in Admin > Blog; site like count adds WordPress.com likes; sold-listing MLS lookup searches every type/status (live a3de2a1d)
metadata:
  type: project
---

**Ask (Roozbeh 2026-12-15):** clients' blog likes and comments never showed on the site or in the admin; likes should show automatically, comments go to the admin for approval first. Separately, Sold Listings "Add by MLS" said "No listing with that MLS® number" for X12318059 and X12395983 (recent sales).

**Findings:** the site's like/comment code worked (browser test). Likes clients made on WordPress.com (Reader, newsletter emails; WP site 256551540 is where posts are written) were never added: post 228 had 5. WordPress had zero comments in any status; every site post showed 0 comments. The OIH Cloudflare token cannot read KV (Authentication error), so whether earlier site comments were ever saved is unproven. Comments were unmoderated (published instantly). MLS lookup: keyword search sent type=RES,CND,RNT and stopped on an empty answer, so any other class (multi-unit, land, farm...) could never be found.

**Built:** `_checks/patch_blog_moderation_mls_lookup.py` (markers BLOG-MODERATION, MLS-LOOKUP-ALL; --check/--remove exact bytes). Comments stored `status:"pending"`, public pages filter them (`blogPublicComments`), approve route POST `/api/admin/blog-comments/approve`, admin badge on every `[data-panel="blog"]`, waiting posts sorted first. `fetchWpLikeCounts()` adds WP likes on pages and in the like answer. Lookup: 10 statuses, no type, as-typed then digits, retry without include=compliance, `feed_error` reason. Tests `_checks/smoke_blog_moderation_mls.cjs` (fake feed with MLF/LND rows; 12 of 15 fail on the old code).

**Status:** LIVE a3de2a1dbf1d49fe 2026-12-15, verified signed out (see status_oih). Signed-in checks pending: the two MLS numbers in the admin, and the test comment "NRGTech test (please delete)" on post 224 to delete.

**Follow-up 2026-12-15 (LIVE c58befe4, `_checks/patch_mls_lookup_address.py`, MLS-LOOKUP-ADDR):** X12395983 (248 Bank St Unit 1, commercial lease) and X12318059 (388 Clearpath Private, residential lease) still missed. SimplyRETS returns only residential classes when no type is given (demo account: CRE/LND/MLF/FRM records invisible without type), and this feed names commercial `Commercial`/`CommercialLease`; so the lookup names every class. Whether the real feed's `q` matches listingId was never proven, so an optional address box searches the street (HAI's `haiSoldParseStreet`) and a `probe` list shows what each feed call returned. No old blog comments exist anywhere; no other missing likes.

**How to apply:** a new feed lookup NAMES every property class (a no-type search is residential only), and records what the feed returned so a miss can be explained; keep the smoke file when touching blog comments.

Related: [[project_oih_sold_listings_fix]], [[project_oih_blog_pages]].

**Probe result 2026-12-15 (Roozbeh's signed-in try on c58befe4):** feed answered 200 to every call; 0 records for X12395983 / 12395983 in every type set; "Clearpath Private" returned 5 records (X13737046, X13445322, X12568720, X12578852, X12585670), none at 388 and none X12318059. Conclusion: both leases are NOT in our SimplyRETS feed (likely internet-display opt-out, common for leases; unproven). Remedy = add by hand. Confirm number search works by looking up X13737046.
