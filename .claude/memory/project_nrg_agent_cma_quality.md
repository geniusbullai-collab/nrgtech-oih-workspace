---
name: project_nrg_agent_cma_quality
description: 2026-12-14 diagnosis of NRG Agent CMA doc 102 (16 Brookbend Cres, $390k–$705k): Google Geocoding API not enabled (map fallback never worked), unlocated + unknown-type subject falls back to the 10 newest sales across all of Nepean; plan A–E LIVE 2026-12-14
metadata:
  type: project
---

# NRG Agent CMA quality (Roozbeh 2026-12-14, 16 Brookbend Crescent)

Doc 102 (tenant 1, 2026-12-12): range $390k–$705k; Roozbeh expects $1m–$1.15m.

**Diagnosis (verified live, read-only):**
1. Home not in the feed: no Brookbend Crescent rows at all (lookup works: Parmalea returns 2). So the map fallback is the only way to place it.
2. `agGeocode` gets `REQUEST_DENIED` "This API is not activated" from Google with the `GOOGLE_MAPS_API_KEY` in credentials.env (same name as the Worker secret); the error is swallowed. No production CMA has ever been "located on the map" (only feed records: Ranita X14145506).
3. Unlocated → no point, type null (agent gave none) → passes RES+CND, every row ring 4 in the whole "nepean" preset (all 7xxx districts, Barrhaven to Bayshore), order collapses to newest sale: 10 newest Nepean sales of every type (condo apt $348k … detached $990k), km blank.
4. District label "Barrhaven - Half Moon Bay" came from the majority of those comps, not from the home.
5. No spread guard: P25–P75 of mixed types became the "suggested range".

**Ground truth:** OSM puts it at 45.3440, -75.8294 (Lakeview, Bay ward; districts 7002 Crystal Beach / 7003 Lakeview Park). Detached sales within ~1 km in 2026: $592k–$970k (probe on 20 Whitburn Cres → 8 comps, P25–P75 ≈ $700k–$840k). The engine works when located; reaching $1m+ needs subject facts (size/condition/lot) that the feed lacks (sqft/yearBuilt 0%).

**Plan proposed (needs approval before build):** A locate reliably (Roozbeh enables Geocoding API; log + alert on geocode errors; fallback geocoder; same-street feed coordinates); B no range when unlocated or type unknown, ask the agent instead; C spread guard on the range; D district from the location only; E ask beds/baths/size when the subject isn't in the feed. Probe script: scratchpad `probe.py` pattern = `scripts/feed_probe.py` admin route `?cma=` / `?lookup=`.

Related: [[project_nrg_agent_accuracy_fixes]], [[project_cma_comp_links]], [[project_nrg_agent_documents]].

**LIVE 2026-12-14** (Roozbeh's go): `nrg-ai/scripts/patch_cma_quality.py` (CMA-QUALITY, 11 hunks, --check/--remove), harness `scripts/test_cma_revise_local.mjs` 131/131 (new mocks: Google geocode REQUEST_DENIED/ok, Nominatim), mutants 36/36, deploy_worker.sh 51/51. Live probe: no type → asks; type=detached → OSM places it in 7003 Lakeview Park, 6 detached comps ≤0.6 km, $592k–$849k.

**Google key, 2026-12-14:** after Roozbeh enabled the Geocoding API the local key answered "This API key is not authorized to use this service" = the key's API-restrictions list lacks Geocoding. OIH's /api/address-autocomplete answers from Nominatim live (Places refused on OIH's key too; Oct evaluations still had Google-format addresses).

**OIH Brookbend 2026-12-14 (inquiry 187, valuation 89):** not an engine failure: withheld because the signed-in account needed the VOW 90-day password refresh (rationale stored); engine never ran. Earlier OIH runs (inquiries 116/117/148/149): $810k–$850k. Owner says bought ~$1.1–1.15m about 3 years ago + major renos; neither engine sees size/lot/condition from the feed (NRG Agent has no adjustments; OIH has an adjustment grid).

**Google keys re-checked 2026-12-14 (after Roozbeh changed restrictions):** NRGTech key now answers REQUEST_DENIED "You must enable Billing on the Google Cloud Project" (restriction fixed, billing not linked). OIH /api/address-autocomplete still falls back to OpenStreetMap (exact Google error not visible from here: OIH's key isn't in credentials.env); OIH /testimonials Google reviews (Places API New) do load. NRG Agent CMAs keep working via OpenStreetMap meanwhile.

**Adjustments plan 2026-12-14:** `_team/reports/2026-12-14-nrg-agent-cma-adjustments-plan.md` (keep style/lot/basement/garage/condition, match on style+condition, 12-month widen, capped paired-sales grid, agent facts in cma_report, 300-sale backtest gate). Awaiting approval. Local data: OIH learning_sales 7002–7004 detached since 2025 = 44 sales, lot on 22 (noisy: 800 and 39,996 sq ft), top sales $870k–$985k 2-storey, $1.12m, $1.48m. NB learning_sales `area_code` holds the district text and `district` a number (columns swapped).

**CMA-ADJUST LIVE 2026-12-14** (journey 51/51): `patch_cma_adjust.py`; harness 143/143, mutants 43/43. Backtest `scripts/backtest_cma_adjust.mjs <pool.json> <old build.mjs> <new build.mjs> [--calibrate]` (pool = learning_sales export via the D1 API, scratch only). Held-out result: median error 10.1%→9.1%, inside range 39.4%→44.1%, width 14.1%→14.9%. Condition from remarks barely helps in the data (calibration picked 0; kept 5% for agent-stated condition). Lot text before 2026-09-14 = unknown.  Brookbend preview ≈ $695k–$825k.

**CMA-PROBE LIVE 2026-12-14:** staff probe `GET /api/admin/agent/tenants/<id>/feed/test?cma=<addr>&type=&beds=&baths=&storeys=&lot=&condition=` passes the facts and returns `figures` (range, adj_median) + each comp's `adj` lines. Live Brookbend (detached, 3 bed, 2.5 bath, 2-storey, renovated, 60 x 130 ft): 12 months, 10 sales within 1 km, range $710k–$840k, adjusted median $792k. **OSM fallback is rate-limited**: a third probe within seconds got "couldn't place" (Nominatim ~1 request/s); fine after 20 s. Real fix = NRGTech Google project billing.
