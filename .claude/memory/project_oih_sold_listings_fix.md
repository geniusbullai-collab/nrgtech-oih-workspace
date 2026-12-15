---
name: project_oih_sold_listings_fix
description: 2026-11-02 OIH sold-listings fixes — MLS lookup rebuilt on SimplyRETS q= (every status + type, repeated), hand-added listings get a link + imported Royal LePage photos + public /listings/sold/<id> page + Edit; built + mock-verified, AWAITING the user's deploy.sh
metadata:
  type: project
---

**The ask (2026-11-02, Roozbeh, from the Crema House chat):** three defects in the 2026-10-29 Sold Listings feature
(see [[project_oih_crm_features_2026_10]]): (1) "Add by MLS® number" always said "No closed listing with that MLS
number in the feed" (screenshots: X13858066 = 251 Tofino Private, leased; 1283776); (2) a listing added by hand
"with a link to the listing for images" rendered a broken image on /listings and its card was not clickable;
(3) hand-added listings need an Edit button.

**Root causes found by reading the code (no live DB read: the auto-mode classifier blocked the D1 query):**
- Lookup went through `fetchSimplyRetsListings` with `transactionType:"buy"` → `type=RES,CND` (which returns RES
  ONLY) + citywide area box + `status=Closed`. A LEASED home is type RNT, a sold condo CND: neither could ever match.
  SimplyRETS' own spec (docs.simplyrets.com/api/simplyrets-openapi.yaml, read 2026-11-02) says `q` searches
  "listingId (MLS #)", `status` and `type` take multiple values (explode: repeat the param).
- 7-digit numbers like 1283776 are OLD OREB MLS numbers (pre-2025, before the X-number switch): not in the feed at all.
- The admin form's only picture field was "Photo URL"; the owner pasted the listing PAGE there, so `<img src>` was an
  HTML page. The card href for a row without mlsId was `/listings#past` (a self-link = "not clickable").

**What was built (worker.js, backup `worker.pre-soldfix.js`; smoke 60/60; scratch suite `test_sold_fix.cjs` 11/11):**
- `normaliseMlsNumber`, `listingMatchesMls` (also matches a number typed without the board letter),
  `simplyRetsRaw`, new `lookupClosedListingByMls` → `{found|null, reason}`: agent feed → direct
  `GET /properties?q=<id>&status=Active&status=ActiveUnderContract&status=Pending&status=Closed&type=RES&type=CND&type=RNT`
  (retried without `type` on a non-200) → `/properties/<n>` for 8+-digit numbers. `MLS_LOOKUP_MESSAGES` explains
  empty / oreb_old / no_feed / not_in_feed. Response carries `active` (still on market) + `photos` (all feed photos).
- Table gains `link TEXT`, `photos_json TEXT` (ALTER once per isolate). `looksLikeImageUrl`, `agentSoldRowPhotos`,
  `extractListingPagePhotos(html, url)` (og/twitter image + the whole Royal LePage gallery
  `//rlp.jumplisting.com/photos/.../<id>_<n>_lg.jpg`, protocol-relative, sorted; gallery beats the small card thumb),
  `importListingPagePhotos(url)` (browser UA, 10 s AbortSignal), `listingPhotoImportNote` (realtor.ca → 403: tell her to
  right-click → Copy Image Address). **royallepage.ca pages fetch fine even with no UA; realtor.ca is 403.**
- POST: a page URL in `photo` becomes `link`; with a link and no photos the page is read; `id` in the body = UPDATE
  (edit). Response `{photoCount, warning, url, updated}`. `healAgentSoldRow` fixes pre-fix rows on the next read
  (page URL → link + photos; a page that yields nothing keeps its old value).
- Public: `listingCardHtml` href → `/listings/sold/<id>` for hand-added rows, and never renders a non-image URL as `<img>`;
  new `renderSoldListingPage` (hero + thumbnail strip with a tiny swap script, facts rows incl. "Listed at", her note,
  "View the original listing", book-a-call) on route `/listings/sold/<id>` (unknown id → 302 /listings).
- Admin: table rows get View / Edit / Remove + "N photos" or "No photo yet"; Edit fills the form (`soldStartEdit`,
  hidden `id`/`mlsId`, title "Edit this listing", "Save changes", Cancel); new fields Listing page link + note; editing
  with the same link resends the stored `photos` so the page is not re-read.
- Smoke suite: three stale checks fixed (cron list now ends in `runSavedSearchTick`; `\uXXXX` escapes allowed in the
  dashboard template literal) — they had been failing on the deployed file since 2026-10-29, so `deploy.sh` could not
  have passed its own gate. Five sold-listing checks added.

**Status: DEPLOYED 2026-11-02 (first deploy, user ran deploy.sh, live hash matched) and verified live:** /listings past
card for the hand-added row (id 3, 42 Cote Des Neiges) now links to `/listings/sold/3` with a real photo; the sold page
renders (title, $940,000, Sold April 2025, facts, "View the original listing"); unknown id 302s; admin routes 401.
The owner's pasted link was a **nextdoorphotos.com tour page** (not Royal LePage); the heal moved it to `link` and took
its og:image (media.relahq.com). Second pass added a generic same-folder gallery reader (31 photos from that tour
page) and "re-read the page on save when fewer than 2 photos are on file" — needs a SECOND deploy, then Edit → Save
on that entry in the admin to pick up the gallery. 251 Tofino Private shows as Leased in Past listings on its own
(curated listing, live status Closed).
**2026-11-02 later: second deploy live; the owner did Edit → Save and /listings/sold/3 now has the 32-photo gallery
from the tour page, thumbnails swap the hero, no broken images (seen in the browser).** One cosmetic duplicate (cover
photo with and without `?v=`) fixed by `dedupePhotoUrls` at render + save time, smoke 60/60, scratch 11/11 — DEPLOYED as the
third deploy 2026-11-02 and verified live (31 unique thumbnails, no duplicate). Admin lookup click-through still the owner's.

**Why:** the feature shipped with the lookup never able to match the only closed listing she has, and the form
invited a page link it could not render.
**How to apply:** any future feed lookup goes to SimplyRETS directly with repeated `status` params and NO type filter (2026-12-15: the RES/CND/RNT list hid sold multi-units and land, see [[project_oih_blog_moderation]]), never
through the search helper's Buy/RES defaults. Related: [[project_narges_listings]], [[project_mls_number_display]].

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
