---
name: project_near_search_areas
description: "2026-09-18 /search results \"near\" box — neighbourhood/address autocomplete, areas searched by their bounds (+radius from edge), map-bounded listing pool; Google Geocoding API is refused on the key, lookups now go through Places"
metadata: 
  node_type: memory
  type: project
  originSessionId: 5a6789c8-481d-40e7-9820-bec7a6703347
  modified: 2026-09-18T16:59:20.124Z
---

**User report 2026-09-18:** on /search results, "Nepean" within 3 km showed mostly Barrhaven. The user also asked for autocomplete (including neighbourhood level).

**Root causes found (live):**
- **Geocoding refused:** Google Geocoding API returns a failure for this key on every request, so `geocodePoint` always fell back to OpenStreetMap. The label format "…, Eastern Ontario, Ontario, Canada" is the tell.
  - OSM's "Nepean" pin sits in Barrhaven (Barrhaven is officially part of the former City of Nepean; MLS districts 7xxx = Nepean incl. Barrhaven 77xx).
  - OSM puts street addresses at the street's middle. This also affected Home Evaluation subject points.
  - Google Places Autocomplete on the same key works.
- **Pool:** the near filter was applied to ONE page of 100 unsorted citywide listings, so only about 5 results came back.

**Built (patch `patch_near_search.py`, backup `worker.pre-near-search.js`, test `test_near_search.mjs` 15 checks, browser harness verified):**
- **`geocodePlace(query, env, {placeId, sessionToken})`:** order is Places Details → Geocoding → Places Find Place → Nominatim. Returns kind area/address/place, `isArea` and `bounds` (Google bounds/viewport; OSM boundingbox). `geocodePoint` now wraps it, so Home Evaluation also gets Places precision.
- **`fetchSimplyRetsListings` near:**
  - An area is searched across its bounds expanded by `radiusKm` (0 = area only); an address uses a radius (0 becomes 1 km).
  - The pool is fetched inside that map box via SimplyRETS `points`, up to 5 pages of 100.
  - `distanceKm` = distance from the address, or from the area's edge; `inNearArea` flag.
  - `nearInfo {label, name, isArea, radiusKm, source}`.
  - `/search/api/results` keeps radiusKm=0 (it used to become 3) and accepts `nearPlaceId` and `nearSession`.
- **`/api/address-autocomplete?mode=near`:** Places autocomplete with no types filter and strictbounds 60 km around Ottawa, plus session tokens. Returns `{label, main, secondary, placeId, kind}`. Home Evaluation's default address-only mode is unchanged.
- **/search results box:** dropdown with Area/Address/Place tags, arrow keys, Enter and click. Picking an area adds and selects "Only in <area>". Status reads "Showing homes in Nepean (and up to N km around it)".
- **HAI** `search_listings` radiusKm description explains areas (and that Barrhaven is part of Nepean). HAI's own near boxes benefit from the server logic but have no autocomplete yet.

**Caveats:**
- Google area bounds are rectangles, so edges can include a little of neighbouring areas.
- Enabling "Geocoding API" on the Google Cloud key would restore rooftop geocoding as the second step; Places Find Place covers it meanwhile.
- **First deploy (2026-09-18) verified live:**
  - Google Places answers (source `google-findplace` / `google-place`), and suggestions show Nepean as an Area.
  - Problem: Google's "Nepean" viewport spans Stittsville to Riverside South, so "Only in Nepean" returned Kanata and Stittsville homes and hit the 500 cap.
- **Refinement (patch `patch_near_area2.py`, backup `worker.pre-near-area2.js`, test updated and passing):**
  - `OTTAWA_AREA_DEFS`: Nepean = MLS areas 7xxx (incl. Barrhaven 77xx), with a fixed fetch box (45.215–45.405, -75.875 to -75.655).
  - Other area names match MLS area names containing the name (e.g. "Barrhaven - …", "Kanata - …"), then ONS neighbourhood polygons by name, then Google bounds.
  - "Within N km" of an area = within N km of the nearest home inside it.
  - Areas fetch up to 10 pages.
  - Also fixed: the suggestion list was hidden behind the Leaflet map (map z-index 400–1000). Now `.near-search-row` has position:relative + z-index 30 and `#listings-box` has isolation:isolate; checked in the browser harness (the list sits over the map and its zoom buttons).
  - **DEPLOYED 2026-09-18 and verified live:**
    - "Only in Nepean" (single-family, buy) = 278 homes, all MLS 7xxx (169 of them Barrhaven); "+3 km" = 494.
    - "Only in Barrhaven" = 169, all Barrhaven MLS areas.
    - 120 Whitestone Dr 3 km = 144 via Google Places.
    - Suggestions live; the stacking CSS is live and /search scripts parse.

**2026-10-16 — Stittsville added as a search area (user asked; built, tested, awaiting deploy):**
- Added as its OWN area, not merged with Kanata: MLS keeps Stittsville at 82xx and Kanata at 90xx, and clients treat them as different places.
- `SEARCH_AREAS` gains `{ label: "Stittsville", value: "Stittsville" }` right after Kanata; that list also feeds the Resource Hub MLS preview selects.
- No filter change needed: the feed's `address.city` for those homes is "Stittsville - Munster - Richmond", so the existing city-keyword match works (19 of 200 saved active listings; Kanata stays separate at 23).
- HAI: the service-area line in SYSTEM_PROMPT now includes Stittsville, and the commercial search tool lists it among example areas (the residential tool already did).
- The near box already handled it via MLS-area name matching.
- **Not done (offer stands):** no Community Hub guide for Stittsville (the hub has 8: Kanata, Barrhaven, Westboro, Orleans, Nepean, Centretown, Manotick, Gatineau), and the public "serving Ottawa, Kanata, Nepean, Barrhaven, Orleans and Gatineau" marketing line (footer, contact, /narges, privacy, FAQ, buyers guide) still omits Stittsville.
- Backup `worker.pre-stittsville.js`, test `test_stittsville.mjs`.
- **DEPLOYED 2026-10-16 and verified live:** /search area choices are Ottawa, Kanata, Stittsville, Barrhaven, Westboro, Orleans, Nepean, Ottawa Centre, Manotick, Gatineau; area=Stittsville → 8 listings all "Stittsville - Munster - Richmond", Kanata → 10, both together → 18; near=Stittsville "area only" → 134 listings, all Stittsville MLS areas.
- **Gap worth fixing next (not asked yet):** the wizard's Area step still filters ONE unsorted 100-listing citywide pool by city keyword, so its counts are far lower than reality (Stittsville 8 vs 134 via the near box, which fetches map-bounded and paged). Applying the near box's map-bounded paged fetch to the Area step would fix every area at once.

**2026-10-19 — MLS vs HAI/search count discrepancy FIXED (built, tested, awaiting deploy):**
- **User report:** Matrix showed 18 detached 3-bed homes under $900K in Kanata; HAI showed 8. Measured live: area=Kanata single-family ≤$900K returned **8**, while the map-bounded near path returned **64** (51 detached + 13 semi). The citywide sample it filtered held exactly those 8 Kanata homes.
- **Root cause:** the Area step and HAI's `area` filtered ONE unsorted 100-listing citywide page by city name. (Matrix's 18 was 3-bedroom only; ours counts all bedroom counts, so the true comparable is larger.)
- **Fix (patch `patch_area_pool.py`, backup `worker.pre-areapool.js`, test `test_area_pool.mjs`):**
  - `searchAreaBounds(keywords, env)`: the area's map box from OTTAWA_AREA_DEFS, else Google Places area bounds; union for multi-select; null if any pick is unresolved.
  - One `fetchListingPages(maxPages)` for every path: area 10 pages inside its box (12 pages unbounded if the box can't be resolved), near as before, plain citywide 5 pages. Dedupe by mlsId; stop on a short page.
  - Area match now accepts the city field OR the MLS area name.
- **Detached vs semi:** the feed files both under subtype SingleFamilyResidence, so subTypeText is the only split. The wizard's Property Type step now offers **Detached** and **Semi-Detached** (replacing the single "Single Family" card; the `single-family` value still works and means either), and both HAI tools (live + sold) accept `detached` / `semi`.
- Tests cover: area returns all 150 of the mock area's homes (not 100), pages, uses points, detached 120 / semi 30, two areas 270, citywide pages to 420, and the near path unchanged.
- **DEPLOYED 2026-10-19 (first two rounds) and verified live:** Kanata single-family ≤$900K went 8 → **64** (51 detached + 13 semi); detached-only = 51, matching the map-bounded cross-check exactly; 3+ beds = 50. Stittsville detached ≤$900K = 42. Citywide answers in ~2 s (500 cap). A one-off ECONNRESET on one probe did not repeat.
- **Live area audit (propertyType=any):** Ottawa 500 (cap), Kanata 261, Stittsville 139, Barrhaven 293, Orleans 291, Nepean 439 (incl. Barrhaven, correct), Manotick 88, Westboro 44, Ottawa Centre 10, Gatineau 0 (Quebec board, expected).
- **Nepean was returning 0** through the Area step (no listing's city or MLS area name contains "Nepean"); `areaMatchers` now use `ottawaAreaDef`'s test first, then city/MLS-name matching. Backup `worker.pre-areamatch.js`.
- **Two labels were far too narrow** (patch in `worker.pre-areadefs.js` backup):
  - "Centretown & Downtown" (`Ottawa Centre`) = MLS **4xxx** (Ottawa Centre, Golden Triangle, Glebe, Sandy Hill, Lower Town/Byward, Hintonburg, Ottawa West/East), box 45.375–45.45 / -75.765 to -75.635 — was 10 listings because only areas literally named "Ottawa Centre" matched.
  - "Westboro & Hintonburg" (`Westboro`) matches westboro|hintonburg|hampton park|mechanicsville|wellington village|tunney, box 45.36–45.425 / -75.79 to -75.68 — was 44.
  - MLS area names around downtown/Westboro were read off the live feed (4103 Ottawa Centre, 4205 West Centre Town, 4004 Sandy Hill, 4401 Glebe, 4001 Lower Town/Byward, 5003 Westboro/Hampton Park, 4203 Hintonburg, 4201 Mechanicsville, 4301 Ottawa West/Tunneys Pasture …).
- **DEPLOYED 2026-10-19 (third round) and verified live — every area now matches the feed:** Ottawa 500 (cap), Kanata 261, Stittsville 139, Barrhaven 293, Orleans 292, Nepean 439, **Ottawa Centre 10 → 229** (29 MLS areas, all 4xxx, zero off-target), **Westboro 44 → 55** (8 MLS areas, all Westboro/Hintonburg/Hampton Park/Mechanicsville/Tunney's), Manotick 88, Gatineau 0. Kanata detached ≤$900K still 51. All under 3.5 s.
- **Multi-area selects use a COMMA-JOINED `area` value** (`?area=Kanata,Stittsville`), not a repeated param — a repeated `area=` silently keeps only the first. Kanata,Stittsville = 406; Ottawa Centre,Westboro = 293.
- **Leak found + FIXED in the comma-join case (4th patch, backup `worker.pre-downtown-tighten.js`):** the downtown test was `/^4\d{3}/`, so it was only the fetch box keeping south-end 46xx/47xx areas (Mooney's Bay, Riverside Park, Carleton Heights/Square, Hogs Back, Billings Bridge) out of "Centretown & Downtown"; a union with another area widened the box and leaked 36 of them in. Test is now `/^4[0-5]\d{2}\b/` (4000–4599 = Lower Town/Byward, Sandy Hill, Ottawa Centre/Golden Triangle, West Centre Town, Hintonburg, Mechanicsville, Ottawa West/Tunney's, Glebe, Ottawa East, Old Ottawa South, Civic Hospital, Dow's Lake, Experimental Farm), so the label no longer depends on the box edge. `test_area_pool.mjs` gained a 46xx/47xx exclusion check; all 16 checks pass.
- Westboro's box was verified to fully cover its areas (the wider union added no extra 5xxx).
- **DEPLOYED 2026-10-19 (4th round) and verified live:** downtown is 4000–4599 only; Ottawa Centre 225, and 0 south-end homes in Ottawa Centre alone or combined with Westboro / Kanata / Barrhaven. Other areas unchanged; Kanata detached ≤$900K still 51.
- **Truncation on multi-area picks FOUND + FIXED (5th patch, backup `worker.pre-perbox.js`):** `searchAreaBounds` merged all picks into ONE bounding box, so two distant picks produced a box covering half the city and the 10-page fetch filled up on homes matching neither — "Ottawa Centre,Kanata" returned 350 of 486, "Ottawa Centre,Barrhaven" 432 of 518. Replaced with `searchAreaBoxes` (one box per pick) + `boxCorners` + `fetchAreaBoxPages(boxes, 10, 24)`: each pick is paged inside its own box, **round-robin by page** so every pick gets page 0 before any gets page 1, dedupe by mlsId, global budget 24 feed calls (8 areas at once measured at 21 calls) to stay inside the Workers subrequest limit. The near path still uses the single `nearRegion` box.
- `test_area_pool.mjs` is now 18 checks (added: distinct per-pick boxes, two-area totals, all-areas budget). Note for future tests: Kanata and Stittsville both resolve through the same mocked Google candidate, so per-box assertions must use two areas with real MLS defs (e.g. Ottawa Centre + Nepean).
- **DEPLOYED 2026-10-19 (5th round, per-box) and verified live — combinations now add up exactly:** singles Ottawa 500 / Kanata 261 / Stittsville 139 / Barrhaven 293 / Westboro 55 / Orleans 292 / Nepean 439 / Ottawa Centre 225 / Manotick 88 / Gatineau 0; Ottawa Centre+Kanata 486 (= 225+261), +Barrhaven 518, Kanata+Orleans 553, Kanata+Stittsville+Barrhaven 698, all 8 areas 1,293 in 5.8 s. Ottawa Centre+Westboro is 253 not 280 **by design** — 27 Hintonburg/Mechanicsville/Tunney's homes are in both labels and are de-duplicated.
- **Google rectangles were costing homes (6th patch, backup `worker.pre-areadefs2.js`):** Kanata alone returned 261 but 266 when Stittsville's box was also searched — 5 Kanata homes sat outside Google's "Kanata" rectangle. So Kanata, Stittsville, Barrhaven, Manotick and Orleans each got an MLS definition with a box measured from where their listings actually are (padded ~2 km); no label depends on a Google outline any more.
- **District numbers are NOT tidy — verified against the live feed, do not simplify these regexes:**
  - Kanata = `/^90\d{2}/` (9001–9010, all Kanata).
  - Barrhaven = `/^77\d{2}/` (7701–7711, all Barrhaven).
  - Stittsville = `/^82(01|02|03|07|11)/` only. 82xx ALSO holds 8204 Richmond, 8205 Munster, 8208/8209/8210 rural Goulbourn/Rideau. Worse, the feed's `address.city` for all of them is the same string "Stittsville - Munster - Richmond", so district matching is the ONLY way to keep Richmond and Munster out of a Stittsville search.
  - Manotick = `/^800[1-5]/` only. 80xx also holds 8008 rural Rideau Twp and 8009 North Gower.
  - Orleans = `/^(11\d{2}|20\d{2})/` or city/area containing "orleans" (the board groups Navan, Vars and the Cumberland villages into the east end the same way its own "Orleans - Cumberland and Area" city value does; the city fallback keeps the old behaviour's coverage).
- `test_area_pool.mjs` is now 19 checks, including a Richmond/Munster exclusion case.
- **DEPLOYED 2026-10-19 (6th round, MLS defs for the suburbs) and verified live — nothing lost, three labels gained:** Kanata 261 → **267**, Stittsville 139 → **144**, Orleans 292 → **338**; Barrhaven 293, Nepean 439, Ottawa Centre 225, Westboro 55, Manotick 88, Ottawa 500 all unchanged. Zero Richmond/Munster/rural-Goulbourn listings under Stittsville; zero North Gower/rural-Rideau under Manotick. Combinations exact: Ottawa Centre+Kanata 492, Kanata+Stittsville 411, +Barrhaven 704, five areas **1,267** in 5.4 s. Kanata detached ≤$900K = 52.
- **Transient feed failures were silently shrinking results (7th patch, backup `worker.pre-feedretry.js`):** a non-ok page just ended that box's paging, so under rapid repeated searches counts came back a couple of homes short at random (seen as Kanata 265 vs 267). New `fetchFeedPage` retries up to 3 attempts with 250/500 ms backoff on 429 and 5xx and on network throws, never retries other 4xx (a bad query), still throws on the very first page, and counts every attempt against a shared `budget.spent` so retries can't push a request past the Workers subrequest limit. Budget raised 24 → 30 attempts (8 areas at once measures 16). `fetchListingPages` uses it too and no longer mutates the shared `qs`.
- Box edges that sat exactly on real listings widened: Stittsville south 45.20 → 45.18, Orleans south 45.33 → 45.31 / east -75.30 → -75.26 / north 45.55 → 45.56 (Orleans' extent grew once Navan/Vars/Cumberland came in).
- Measured extents to check future box edges against: Kanata n45.4405 s45.2667 w-76.0144 e-75.8370 · Stittsville n45.2930 s45.2002 w-75.9812 e-75.8874 · Barrhaven n45.2961 s45.2342 w-75.7839 e-75.6995 · Orleans n45.5216 s45.3352 w-75.5593 e-75.3107 · Manotick n45.2467 s45.1634 w-75.7193 e-75.6228 · Nepean n45.3694 s45.2342 w-75.8613 e-75.6995 · Ottawa Centre n45.4363 s45.3777 w-75.7529 e-75.6676 · Westboro n45.4088 s45.3839 w-75.7591 e-75.7159.
- **Probe gotcha:** live probes need a browser `user-agent` header and ~400 ms between calls, or Cloudflare returns an HTML challenge page and rapid-fire requests make the feed flaky (that flakiness is what produced the phantom ±2 counts).
- `test_area_pool.mjs` is now 20 checks, including a forced 429 that must still return the full area.
- **DEPLOYED 2026-10-19 (7th round, retries + widened edges) and verified live:** every area identical across 3 paced runs — Kanata 267, Stittsville 146, Barrhaven 293, Westboro 56, Orleans 341, Nepean 439, Ottawa Centre 225, Manotick 88, Ottawa 500, Gatineau 0. Combinations exact (Ottawa Centre+Kanata 492, Kanata+Stittsville 413, +Barrhaven 706, five areas 1,272); Ottawa Centre+Westboro 254 vs 281 is the intended 27-home overlap. Stittsville/Manotick district lists clean, 0 south-end under Ottawa Centre. /search, /hai, /home-evaluation, /listings all 200.
- **"ANY TYPE" WAS HIDING EVERY CONDO — found 2026-10-19 during that audit, long-standing, now fixed (8th patch, backup `worker.pre-anytype.js`):** `type=RES,CND` is NOT a union to SimplyRETS — it returns RES and only RES. Measured live: downtown Any Type 225 (all RES, zero CND) while downtown Condo alone is 377; Kanata Any Type 267 vs 80 condos. So an Any Type search showed 225 of 602 downtown homes.
  - Fix: `typePasses` — Any Type/unset buy fetches **RES and CND as separate passes** and merges; condo stays `["CND"]`, rent stays `["RNT"]`, and a specific freehold pick (detached/semi/townhouse/multi-family) keeps its single `RES,CND` pass since Condo is its own wizard choice.
  - `fetchAreaBoxPages`/`fetchListingPages` collapsed into one `fetchFeedSources(sources, maxPagesEach, maxTotal)` where a source is {box|null, type}; area = boxes × types, near = nearRegion × types, citywide = types. Budget raised to 36 feed calls (8 areas × 2 classes measures 32) — chosen to stay inside the Workers subrequest limit with geocoding/KV/D1 on top.
  - **Open question for the user:** "Townhouse" still returns freehold only (27 downtown); condo townhouses (17 downtown) are reachable only under Condo. Worth deciding whether Townhouse should include them.
  - Note: `fetchListingsInBox` (Home Evaluation comps) also uses `type=RES,CND`, which means RES-only — correct for a freehold subject, and condo subjects already pass `CND`, so it was left alone.
- `test_area_pool.mjs` is now 23 checks (added: Any Type asks RES+CND separately, condo asks CND only, rent asks RNT only).
- **DEPLOYED 2026-10-19 (8th round, Any Type) and verified live — Any Type now equals freehold + condos in every area:** Ottawa Centre 225 → **602** (225 RES + 377 CND), Nepean 439 → **584**, Orleans 341 → **434**, Barrhaven 293 → **368**, Kanata 267 → **347**, Westboro 56 → **97**. In each one the CND count inside Any Type matches the condo-only search exactly.
- **Townhouse now spans both ownership classes (user said yes, 2026-10-19; 9th patch, backup `worker.pre-condotwn.js`):** `bothClasses` covers any/unset AND townhouse. Safe because the feed files both under RESO `subType=Townhouse` — RES gives subTypeText "Att/Row/Townhouse", CND gives "Condo Townhouse" (verified in the saved chk_* downloads: 390 RES/143 CND/90 RNT). Detached, semi and multi-family stay freehold-only.
- Also aligned HAIPA's admin `search_mls_listings` tool enum, which still lacked detached/semi (the two public HAI tools already had them).
- `test_area_pool.mjs` is now 25 checks.
- **DEPLOYED 2026-10-19 (9th round, condo townhouses) and verified live — the whole discrepancy chain is closed:** Townhouse Ottawa Centre 27 → **44** (27 Att/Row + 17 Condo Townhouse), Kanata **173** (120+53), Barrhaven **181** (133+48), Orleans **171** (111+60). Detached 65, semi 32, multi-family 59 (31 Duplex + 28 Triplex) all unchanged and freehold-only; condo 377 still includes its 17 condo townhouses; Any Type downtown 602 = 225 RES + 377 CND. Area totals (Any Type): Kanata 347, Stittsville 160, Barrhaven 368, Nepean 584, Ottawa Centre 602, Westboro 97, Orleans 434, Manotick 88. Kanata detached ≤$900K = 52. /search, /hai, /home-evaluation all 200.
- **Nine deploys on 2026-10-19 in total.** Net effect for the user's original report: a Kanata search went from 8 homes to 64 (detached ≤$900K from 8 to 52), and an Any Type downtown search from 225 to 602.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
