---
name: project-address-geocoding-provider
description: OIH's address autocomplete/geocoding provider is switched from OpenStreetMap Nominatim to Google Places + Geocoding APIs — DONE, live, and verified (2026-08-19); Nominatim kept as automatic fallback only
metadata:
  type: project
  originSessionId: 45a62ecc-48dc-4073-8221-df029af1baaf
  modified: 2026-08-18T23:31:18.431Z
---

**STATUS: DONE (2026-08-19).** User supplied a Google Maps API key (`<redacted>`), added as a new `secret_text` binding named `GOOGLE_MAPS_API_KEY` in `metadata.json` (14 bindings total now, all resent per the standard redeploy method), deployed, and verified live: `curl /api/address-autocomplete?q=123+Bank+Street+Ottawa` now returns Google's clean format (`"123 Bank Street, Ottawa, ON, Canada"`) instead of Nominatim's old comma-heavy `display_name`; a fuzzy query (`45 Rideau`) correctly returned 5 distinct ranked real Ottawa-area streets; a near-address radius search (`/search/api/results?near=Westboro`) correctly geocoded and returned genuinely Westboro-area listings with `distanceKm` populated on each. No further action needed on this — don't re-raise it or re-ask for the key again.

**Background — why this changed:** reverses an earlier explicit decision (documented in [[project_ai_search_setup]]) to use Nominatim specifically because it needed no API key/billing. User found Nominatim's Canadian address accuracy insufficient and asked to switch to Google after I recommended it (Google Places = most accurate for this use case; Mapbox was offered as a free-tier middle ground but user chose Google).

**Two call sites cover every address-input field on the site:**
- `handleAddressAutocomplete(request, env)` in `worker.js` — the live-typing autocomplete dropdown. Powers the Home Evaluation address field on both its standalone page (`/home-evaluation`) and the version embedded inside HAI chat (`open_home_evaluation_widget` tool). Uses Google's legacy Places Autocomplete API (`maps.googleapis.com/maps/api/place/autocomplete/json`, `types=address`, `components=country:ca`, biased near Ottawa via `location`/`radius`). Response shape (`{suggestions:[{label,city,suburb}]}`) unchanged, so no client-side JS needed touching.
- `geocodePoint(query, env)` in `worker.js` — single best-match geocode for free-text "near address" queries. Powers the near-address radius search box on both `/search` and HAI chat's inline map card. Takes `env` as a second parameter (the one call site, inside `fetchSimplyRetsListings()`, is `geocodePoint(criteria.near, env)`). Uses Google's Geocoding API (`maps.googleapis.com/maps/api/geocode/json`, deliberately NOT Places Autocomplete here since this needs to resolve bare neighbourhood names too, not just street addresses).
- **Both automatically fall back to the original Nominatim call** if `env.GOOGLE_MAPS_API_KEY` is ever absent or a Google request fails for any reason — this isn't just a migration-period safety net, it's meant to stay permanently as a resilience fallback. Don't remove it when touching this code later.

**Privacy Policy content was updated to match** (`PRIVACY_SECTIONS` in `worker.js`, the "AI-Powered Features" and "How We Share Your Information" sections) — names Google as a sub-processor for address autocomplete/geocoding, with Nominatim described as the fallback. If the provider changes again, update it there too.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
