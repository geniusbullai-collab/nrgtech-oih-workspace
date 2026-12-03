---
name: project-testimonials-google-reviews
description: 2026-09-15 — /testimonials is now a real page showing live Google Business Profile reviews via the Places API (no storage, 1 h edge cache, max 5 reviews per Google); replaced the Coming Soon placeholder.
metadata:
  type: project
---

**User request 2026-09-15:** push OIH's Google Business Profile reviews to the Testimonials page and keep future reviews flowing. DEPLOYED + verified live the same day.

**Listing:** share link https://share.google/27qrE27EywMrdpT7F → "Ottawa Ideal Homes by Narges Shahsavarani", same Place ID already used for the footer's Rate Us button: `ChIJP1cozQV0m40RRVm7n1LB0V4` (maps cid 6832454670309087557). On 2026-09-15: rating 5.0, 5 reviews (zoe aghdaei, R SD, José M — Jul/Jun 2026; Sina, Amirkhashayar Ahadpour — 2022/2023).

**How it works (worker.js, block just above COMING_SOON_PAGES):**
- `GOOGLE_PLACE_ID`, `fetchGoogleReviews(env)`: classic Places Details (`fields=name,rating,user_ratings_total,reviews,url&reviews_sort=newest&reviews_no_translations=true`, existing `GOOGLE_MAPS_API_KEY`) with `cf: {cacheTtl: 3600, cacheEverything: true}`; falls back to Places API (New) `places/{id}` with FieldMask rating,userRatingCount,googleMapsUri,reviews. Returns {ok, rating, total, mapsUrl, reviews[] newest first}.
- `renderTestimonialsPage(chrome, data)`: server-rendered, OIH Apple-style (Inter, #1d1d1f, #f5f5f7 cards, 3-column masonry → 1 column on phones). Summary (Google G, score, stars, "N Google reviews"), buttons Write a Review (GOOGLE_REVIEW_URL) + See All on Google (maps url), cards with reviewer photo (`referrerpolicy=no-referrer`), name linked to Google contributor profile, stars, relative time, full text, and "Reviews from Google" credit. Escapes all text; only https profile/photo links. If Google has more reviews than returned: "Showing the N most recent of M reviews." If Google is unreachable/no key: friendly message + link, page still renders.
- Route `/testimonials` added before the COMING_SOON_PAGES check; `COMING_SOON_PAGES` is now empty.

**Why no database / constraints (tell the user if asked):** Google Maps Platform terms don't allow storing Places review content, so nothing is saved — every render reads Google through the 1-hour edge cache, so new reviews appear within about an hour automatically. Places returns at most 5 reviews; once the profile has more than 5, the page shows the 5 newest plus the true total and a link to all. Showing every review (and storing them) needs the Business Profile API, still pending Google approval — see [[project_google_integrations]]; switch `fetchGoogleReviews` to it once approved. No Review schema markup added (Google treats reviews about your own business from Google as ineligible self-serving markup).

**Checks:** 21-case harness (5 reviews, newest first, cache + newest sort, names/text/summary/attribution/buttons, escaping + unsafe links dropped, "N of M" note, New-API fallback, Google down, no key, route output with chat widget + RLP logo, scripts parse). Live: /testimonials 200, 5 cards, 5/5 names, score 5.0, script hash = local (9e7d0864…).

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
