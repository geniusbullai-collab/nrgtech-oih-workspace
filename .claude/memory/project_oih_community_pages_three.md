---
name: project_oih_community_pages_three
description: OIH 2026-12-10: Glebe & Old Ottawa South, Riverside South & Findlay Creek, Stittsville community pages + Ottawa Guide Learn More links + 3 Community Hub tiles + 2 MLS-district search areas; LIVE 9790a756 2026-12-10
metadata:
  type: project
---

**Asked (Roozbeh, 2026-12-10):** three Ottawa Guide neighbourhood tiles (/resources/ottawa-guide) had no Learn More link and no page; make the pages like the other community pages and add them to the Community Hub tab.

**Built:** `_checks/patch_community_three_pages.py` (marker COMMUNITY-3PAGES, --check/--remove, remove restores original bytes), smoke `_checks/smoke_community_three_pages.cjs` (3 checks, SKIP when not applied). Previews are rendered locally, not committed (they embed the live WordPress chrome): `OIH_WORKER=<patched copy> OIH_PREVIEW_SUFFIX=-c1210 node _checks/preview/render_pages.cjs community-glebe community-riverside-south community-stittsville hub-community hub-ottawa home`.
- Pages: `/resources/community-hub/glebe`, `/riverside-south`, `/stittsville` (COMMUNITY_DETAIL_PAGES; hero scenes reuse each tile's mosaic art; sitemap, routing and Video Studio pick them up automatically).
- Every map pin was looked up on OpenStreetMap Nominatim 2026-12-10. The local GOOGLE_MAPS_API_KEY has no Places access (legacy or new), and the Overpass servers were overloaded. OSM business data can go stale: recheck a place if someone reports a closure.
- Community Hub tiles carry `hubOnly: true` (the homepage filter for it was later removed by the homepage patch below, so the homepage shows all 11).
- Search areas (new values only, old keywords unchanged): "Glebe & Old Ottawa South" = MLS 4401-4404; "Riverside South & Findlay Creek" = 2602, 2603, 2605 (2605 also holds Blossom Park / Kemp Park, said on the page). Districts measured from live /search/api/results. Both also appear in the /search wizard's area list and the Resource Hub listing selects (SEARCH_AREAS feeds both).
- Riverside South Secondary School (OCDSB, Earl Armstrong Rd) is listed from OSM; Maplewood Secondary (Stittsville) was left out as unconfirmed.

**Verified:** smoke 434/434 on the patched copy (431/431 + SKIP on root); in the browser pane: the three pages render, hero animations, maps with category chips and pins in place, listings select preset to the area, no page-script errors; hub shows 11 tiles each with Learn More; all 8 Ottawa Guide tiles link; homepage still 8.

**State:** LIVE 9790a7566e1e7e49 (2026-12-10, Roozbeh ran deploy.sh, MATCH True). Verified live: 3 pages + hub + Ottawa Guide + / + /search 200 with 0 broken inline scripts; sitemap lists the pages; admin API 401 signed out; "Glebe & Old Ottawa South" returns 36 listings (4401-4404 only), "Riverside South & Findlay Creek" 115 (2602/2603/2605 only); live listings load on the Riverside South page in the browser. 

**Homepage (2026-12-10, Roozbeh said yes):** `_checks/patch_community_home_tiles.py` (marker COMMUNITY-HOME-TILES, stacked: remove it before COMMUNITY-3PAGES) drops the hubOnly filter and copies the three tiles' CSS into HOMEPAGE_MOSAIC_CSS (the homepage keeps its own copy of the hub tile styles). Smoke case switches to 11 tiles when the marker is present. LIVE ceace1425696a053, verified live (homepage links the 3 pages + has their CSS). Preview checked at 1280 and 375 px.

Related: [[project_oih_ottawa_guide]], [[project_resource_hub_detail_pages]], [[project_near_search_areas]], [[feedback_build_on_copy_not_root]].
