---
name: project_nrg_agent_cma_quality
description: 2026-12-14 diagnosis of NRG Agent CMA doc 102 (16 Brookbend Cres, $390k–$705k): Google Geocoding API not enabled (map fallback never worked), unlocated + unknown-type subject falls back to the 10 newest sales across all of Nepean; plan A–E awaiting Roozbeh's approval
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
