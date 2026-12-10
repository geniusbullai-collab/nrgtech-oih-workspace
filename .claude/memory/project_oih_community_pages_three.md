---
name: project_oih_community_pages_three
description: OIH 2026-12-10: Glebe & Old Ottawa South, Riverside South & Findlay Creek, Stittsville community pages + Ottawa Guide Learn More links + 3 Community Hub tiles + 2 MLS-district search areas; built on a copy, awaiting Roozbeh's go and deploy
metadata:
  type: project
---

**Asked (Roozbeh, 2026-12-10):** three Ottawa Guide neighbourhood tiles (/resources/ottawa-guide) had no Learn More link and no page; make the pages like the other community pages and add them to the Community Hub tab.

**Built:** `_checks/patch_community_three_pages.py` (marker COMMUNITY-3PAGES, --check/--remove, remove restores original bytes), smoke `_checks/smoke_community_three_pages.cjs` (3 checks, SKIP when not applied). Previews are rendered locally, not committed (they embed the live WordPress chrome): `OIH_WORKER=<patched copy> OIH_PREVIEW_SUFFIX=-c1210 node _checks/preview/render_pages.cjs community-glebe community-riverside-south community-stittsville hub-community hub-ottawa home`.
- Pages: `/resources/community-hub/glebe`, `/riverside-south`, `/stittsville` (COMMUNITY_DETAIL_PAGES; hero scenes reuse each tile's mosaic art; sitemap, routing and Video Studio pick them up automatically).
- Every map pin was looked up on OpenStreetMap Nominatim 2026-12-10. The local GOOGLE_MAPS_API_KEY has no Places access (legacy or new), and the Overpass servers were overloaded. OSM business data can go stale: recheck a place if someone reports a closure.
- Community Hub tiles carry `hubOnly: true`; renderHomePage filters them out so the homepage mosaic stays at 8 (Roozbeh asked only for the hub). Open question for him: show them on the homepage too?
- Search areas (new values only, old keywords unchanged): "Glebe & Old Ottawa South" = MLS 4401-4404; "Riverside South & Findlay Creek" = 2602, 2603, 2605 (2605 also holds Blossom Park / Kemp Park, said on the page). Districts measured from live /search/api/results. Both also appear in the /search wizard's area list and the Resource Hub listing selects (SEARCH_AREAS feeds both).
- Riverside South Secondary School (OCDSB, Earl Armstrong Rd) is listed from OSM; Maplewood Secondary (Stittsville) was left out as unconfirmed.

**Verified:** smoke 434/434 on the patched copy (431/431 + SKIP on root); in the browser pane: the three pages render, hero animations, maps with category chips and pins in place, listings select preset to the area, no page-script errors; hub shows 11 tiles each with Learn More; all 8 Ottawa Guide tiles link; homepage still 8.

**State:** NOT live. Root worker.js untouched. To ship: apply the patch to root (lock per status_cross_project), smoke, Roozbeh runs `_checks/deploy.sh`, then verify the 3 URLs return 200, inline scripts parse, the sitemap lists them, and live listings come back for the two new areas.

Related: [[project_oih_ottawa_guide]], [[project_resource_hub_detail_pages]], [[project_near_search_areas]], [[feedback_build_on_copy_not_root]].
