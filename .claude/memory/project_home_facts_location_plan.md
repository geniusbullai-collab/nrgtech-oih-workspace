---
name: project_home_facts_location_plan
description: "2026-09-15 audit of 17 home facts + 10 location signals (barriers, condo ladder) vs SimplyRETS feed; plan artifact with phases A–E, awaiting user go-ahead"
metadata: 
  node_type: memory
  type: project
  originSessionId: 5a6789c8-481d-40e7-9820-bec7a6703347
  modified: 2026-09-15T15:40:17.885Z
---

Plan artifact "Home Facts and Location Plan": https://claude.ai/artifact/QmVUuEJETNLXis2BRoXuJQ (published 2026-09-15). User approved A+B, C and E (2026-09-15).

**Status (2026-09-15):**
- **A+B built:** engine 2026-09-15.3. Patch `patch_phaseAB.py`, backup `worker.pre-phaseAB.js`, test `test_phaseAB.mjs`; all suites pass. Handed to the user for deploy.
- **New code:**
  - listing fields `condoFee`, `condoCorpType`, `condoAmenities`, `taxId`, `unit`, `neighbourhood`, `lotFrontageFt`/`lotDepthFt`, `settingTags` (green/water/culDeSac) with `settingLabels`;
  - filters `basement=walkout`, `maxCondoFee`, `greenSpace`, `waterfront`;
  - HAI tool `get_home_history`: feed-only episodes; non-VOW visitors see active listings only;
  - flags `condoLadder` and `settingMatch`, both default OFF: same-building sales 1/2/3 years by tier, floor from unit, fee ±20% development tier, stacked kept apart;
  - `fetchBuildingSales` (12 query sites now).
- **Condo ladder backtest:** needs a sold-condo download (`chk_condo_closed_p*.json`) the user runs.
- **Phase C research:**
  - City OGL / OGL-Ontario / OGL-Canada allow commercial use with attribution.
  - Files: Road Centrelines (SUBTYPE_TEXT City Freeway / Provincial Highway / Arterial), Railway Lines, O-Train track, OHN Waterbody, Parks and Greenspace, NCC Greenbelt 2013, ONS Gen 3 neighbourhoods (116 polygons), Zoning 2026-50 (licence unconfirmed).
  - OSM BBBike extract is optional (ODbL share-alike concern).
  - School catchments: none of OCDSB/OCSB/CEPEO/CECCE publish open boundary data; only a licence request to the boards would work.
  - File list sent to the user for per-file approval.
- **Phase E email:** draft given to the user.

Measured on the saved `chk_*` downloads (1,418 records):
- **Condo fees:** `association.fee` is on 48 of 52 active condos, but `simplifyListing` did not read it (as of engine 2026-09-15.2). `association.frequency` is blank; `association.name` is only the corporation TYPE (OCSCC/CCC/CCP), never the number. `areaSource` on condos sometimes holds a raw sqft number.
- **In use:** subTypeText 100%, style 97–100% (includes "Stacked Townhouse"), beds/baths totals 100%, parking.spaces 97–100%, MLS sub-area 100%.
- **Tax:** taxAnnualAmount + year 100%, tax.id (PIN) 96%, assessed value 0%.
- **Location cues in the feed:** exteriorFeatures "Backs On Green Belt" / "Waterfront" / "Cul de Sac", view Park/Greenbelt; "backs onto park/ravine" in 9% of active remarks.
- **School:** fields 0%.
- **Sold history:** in downloads it goes back to Dec 2024.

Engine facts:
- Location = distance band × `engineLocationFactor` (same 4-digit sub-area 1.00 / same district 0.95 / else 0.90).
- Condo scoring: sameBuilding 1.00 / sameStreet 0.92 / same sub-area 0.85 / else 0.72.
- The condo pool is a 3 km box, newest-modified first, maxPages 8, 400-day stop, so downtown same-building sales can be crowded out.
- `ENGINE_FULL_FIELDS` weights (gla 15, age 8, basement 4) are ready for when SimplyRETS adds the fields.

Phases:
- **A:** feed-only: condo fee, tax, lot W×D, walkout, stacked, setting tags, HAI home-history tool.
- **B:** condo ladder: same-building 36-month pull, floor from unit, fee-aware matching; setting match flag; condo backtest download.
- **C:** barrier factor + land-use tags from City of Ottawa open data / OSM, all behind flags and backtested; school boundary licence check.
- **D:** turn on what SimplyRETS delivers.
- **E:** new ask: condo corporation number + building name, fee frequency.

**Why:** the user wants location smarter than km (barriers, backing onto, subdivisions) and a strict condo ladder. Starting barrier values (highway 0.80, river 0.75, rail 0.85, arterial 0.92) are untested hypotheses.
**How to apply:** follow the flag + backtest policy of [[project_nrg_ai_cma_spec]]. Related: [[project_simplyrets_compliance_upgrade]], [[project_mls_field_coverage]].

**Update (later 2026-09-15):**
- **Deploy:** the user's first A+B deploy did NOT run; `deploy_result.json` was unchanged and the live site lacked the new UI. A combined deploy was handed over.
- **Condo backtest** (`backtest_condo.mjs`, `chk_condo_closed_p0-4.json` = 2,432 CND sales, Sep 2025 – Sep 2026, 992 condo subjects):
  - condoLadder: median error 17.5% → 16.0%; same-building subjects 14.6% → 12.3%. Default ON.
  - settingMatch (description tags): no gain, stays OFF.
- **Map data** (user said deploy only licence-clear layers; zoning and OSM excluded; the O-Train is already in the City rail layer):
  - Downloaded to scratchpad `maps/`: roads, rail, OHN water, parks, NCC greenbelt, ONS neighbourhoods.
  - `build_geo.mjs` → `geo_index.json`; `build_geo_worker.mjs` → `geo_worker.txt`, embedded as `GEO_INDEX_TEXT` at the END of worker.js (1.87 MB text; worker 5.81 MB raw / 1.97 MB gzip).
  - Ottawa River is NOT in the OHN waterbody layer, so riverfront along it is missed.
- **Worker additions:** `geoIndex`, `geoBarrier`, `geoTags`, `geoNeighbourhood` (patch `patch_geo.py`, backup `worker.pre-geo.js`).
- **Map flags:**
  - barrierFactor ON, houses only: central houses 14.5% → 13.4% with mapSetting; condos got worse with barriers, so they are excluded.
  - mapSetting ON: condos 16.0% → 15.8%.
  - Weights: highway 0.80, river 0.75, rail 0.85, arterial 0.92.
- **Output changes:** GEO_ATTRIBUTION is appended to engine.disclosure when map data is used. The CMA subject shows the ONS neighbourhood and what the home is next to; comparable reasons say "across a highway".
- **Tests:** `test_geo.mjs` passes, along with all other suites.
- **DEPLOYED 2026-09-15 (~16:10 UTC) as engine 2026-09-15.3 and verified live:**
  - pages /search, /hai, /resources/buyers-guide, /home-valuation and / load with scripts parsing and the new UI present;
  - condo fee, green space and walk-out filters return results; neighbourhood and setting fields are on listings;
  - the compare lookup returns condo fees (1440 Heron Road #1102 → $754);
  - admin endpoints return 401 and no private remarks leak.
  - Not verified live: HAI get_home_history (would cost a chat call) and a real valuation (needs a signed-in account).

**ON HOLD (user decision 2026-09-15; come back later only when the user asks):**
- **Zoning / "backs onto commercial":** the City of Ottawa Zoning By-law 2026-50 map layer (maps.ottawa.ca Zoning_Bylaw_2026_50/MapServer/5) is not a catalogued Open Ottawa dataset, so its licence needs the City's confirmation first. Nothing in the tools depends on it.
- **School catchments:** no board (OCDSB, OCSB, CEPEO, CECCE) publishes open boundary data. It would need data-licence requests to each board's planning department. Nothing in the tools depends on it.
- **Phase E email to SimplyRETS** (condo corporation number, building name, fee frequency): NOT sent. The user is waiting for SimplyRETS's reply to the earlier email and will then ask for a new, combined draft.
- **2026-09-15 guardrail:** HAI SYSTEM_PROMPT gains a "School catchments and zoning" rule: never state or guess an address's catchment or zone; point visitors to the board school locators and the geoOttawa zoning map, and offer Narges's help. Backup `worker.pre-holdrule.js`; tests pass. Handed to the user for deploy.
- **2026-09-15 user review of /search Home Features** (patch `patch_searchform.py`, backup `worker.pre-searchform.js`, test `test_searchform.mjs`; all suites pass; handed to the user for deploy):
  - **Condo:** Parking (Any / Parking Included / No Parking), Condo Fee and Setting. No basement, garage or lot.
  - **Houses, townhouses, multi-family and Any:** Basement, Garage (renamed "Garage: Any"), Lot and Setting.
  - **Condo fee:** condo only, and never for rent (user asked for it to be removed for every other type).
  - **Fireplace:** removed from the wizard for ALL types (HAI still accepts it).
  - **How the form adapts:** `updateFeatureFields()` runs when step 5 opens; hidden fields are cleared.
  - **Parking data:** the feed has no parking-cost field (parking.leased is always empty; about 1% of descriptions mention a $ amount). `parking.spaces` is on 100% of condos (1: 77%, 2: 17%, 0: 5%).
  - **Parking filter:** server `parking=yes|no`; zero stated spaces with no garage counts as "no". HAI search_listings also accepts `parking`.
  - **DEPLOYED 2026-09-15 and verified live:**
    - in the browser: Buy → Condo shows Parking / Condo Fee / Setting only; Buy → Single Family shows Basement / Garage: Any / Lot / Setting; no fireplace;
    - API: parking=yes gave 47 condos, parking=no gave 2. A unit with 0 spaces but an underground/attached garage type counts as having parking, by design.
    - The HAI catchment/zoning prompt rule went live with the same deploy.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
