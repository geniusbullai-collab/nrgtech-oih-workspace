---
name: project_mls_number_display
description: Two different MLS identifiers exist in the SimplyRETS feed (listingId = real MLS® number, mlsId = internal numeric); which one to show vs. link with
metadata:
  type: project
---

SimplyRETS gives every listing TWO identifiers, and `simplifyListingFields` (worker.js ~8536) maps them as:
- `id: p.listingId` — the REAL MLS® number people see on realtor.ca / Matrix, e.g. `X13818696`. **This is the only one to ever display.**
- `mlsId: p.mlsId` — SimplyRETS' internal numeric key, e.g. `247371550`. **Only for API calls / deep links.**

Why both matter: `GET /properties/{mlsId}` works, `/properties/{listingId}` 400s — so `handleGetListing` (worker.js ~15479) requires `/^\d+$/` and the `/search?mlsId=` deep link must carry the numeric one. `q=` is an ADDRESS free-text search, not a listing-id search, so there is no reliable lookup by MLS® number.

2026-09-30 bug (reported by the user, 16-164 BARROW Crescent: our site said "MLS# 247371550", realtor.ca said "X13818696"): the public listing modal was always correct (`current.id`), but the ADMIN inbox card and inquiry detail printed `details.mlsId`. Fixed to `details.listingId || details.mlsId` while the View Listing button keeps the numeric `details.mlsId`. The listing-modal inquiry payload already stored both, and all 5 existing property inquiries in D1 had `listingId`, so no backfill was needed. Same fix in HAIPA's `search_mls_listings` output: it returned `mlsId: l.id` and built `listingUrl` from that string, so every deep link it produced 400'd — now `mlsNumber: l.id`, `mlsId: l.mlsId`, URL from `l.mlsId`.

**Why:** the two IDs look interchangeable and the wrong one silently produces a number no client or agent can look up anywhere.
2026-10-01 follow-up: the MLS number was MISSING from every listing card (9 renderers: /search, HAI chat, Home Evaluation comps, community/city widgets, resource hub) and from the map pin popup, and in the listing modal it was buried in the facts grid. Now `<p class="lc-meta lc-mls">MLS&reg; ' + esc(l.id)` sits directly under `.lc-addr` in all 9, the map popup has it under the address, and the modal shows it under the city as `#lm-mls` (removed from the facts grid so it is not duplicated). Smoke check #35 "MLS number: shown from listingId, never the internal mlsId" pins all of this: it fails if any `lc-addr` line is not immediately followed by an `lc-mls` line built from `l.id`. MAP_VIEW_JS is shared across 5 pages that do not all define `escapeHtmlClient`, so its popup snippet sanitises inline.

**How to apply:** any new UI, email or report shows `listing.id`; any URL or SimplyRETS call uses `listing.mlsId`. See [[project_mls_field_coverage]], [[project_admin_crm_panel]].

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
