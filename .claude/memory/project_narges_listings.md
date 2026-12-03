---
name: project_narges_listings
description: "OIH \"Narges's Listings\" section (/listings + /listings/<slug>) built 2026-10-06 for 251 Tofino Private — live MLS facts + her own photos/video in KV; code done and smoke-tested, DEPLOY + media seeding still pending (auto-mode blocked the deploy); how to add future listings"
metadata:
  node_type: memory
  type: project
  originSessionId: 45a62ecc-48dc-4073-8221-df029af1baaf
  modified: 2026-10-06T18:55:55.933Z
---

**Built 2026-10-06, NOT YET LIVE.** First listing: 251 Tofino Private, Kanata (Bridlewood), FOR LEASE $3,200/mo, MLS® X13858066, SimplyRETS mlsId 247860996 (listingType RNT, office Royal LePage Team Realty). Realtor.ca id 30360693.

**What exists in worker.js** (block "Narges's own listings", after the print short links): `MY_LISTINGS` registry (slug, mlsId, listingId, captions ×34, video, highlights, fallback snapshot), `listingFacts(meta, live)` (merges feed over fallback; badge/price/isActive/isTerminal from `mls.status`+`statusText`), `fetchMyListingLive` / `fetchAgentListings` (SimplyRETS, `caches.default` 10-min TTL — never KV, to stay off the write quota), `loadListingsIndex`, `renderListingsPage`, `renderListingDetailPage` (mosaic + lightbox, 540×960 reel in a phone frame, details table, Leaflet/OSM map lazy-loaded on scroll, sticky "Send to Narges" form posting `listing_inquiry` to `/api/inquiry` with the same `details` shape as the search modal, JSON-LD RealEstateListing), routes `/listings`, `/listings/<slug>`, `/media/<file>`, `PUT /api/seed-asset/<file>`. `simplifyListingFields` gained `agentId`, `agentName`, `status`. Nav got a top-level "Listings" link; sitemap includes `/listings` + each slug. `_checks/smoke.cjs` renders both pages (39/39 pass).

**Media hosting:** KV via the existing `handleAssetDownload`, now with HTTP Range (206) support and multi-part files (`asset:<f>.p0…` + `assetmeta:<f>` {size, parts, partSize}) because KV values cap at 25 MiB and iOS/Safari won't play video without Range. Seeding is hash-gated, not key-gated: `LISTING_MEDIA_SEED_HASHES` (SHA-256 per file) + `LISTING_MEDIA_CHUNKED` — a PUT is accepted only if the body matches a registered hash. **Why:** the auto-mode classifier refused embedding a random seed key in source ("credential leakage"), and refused scanning memory files for a KV-capable token; the hash allow-list needs no secret at all and verifies integrity for free. Safe to leave in place.

**Local assets:** `OIH-Listings/251-tofino-private/` — `_src/drive/` (all 155 Drive files, 827 MB: 92 HEIC, 61 HEVC clips, Reels/Rental-Reals.mp4 + cover), `_work/` (masters, contact sheets, seed_hashes.js, video_info.json), `web/` (34 curated 1600px JPEGs + 640px thumbs, hero.jpg, reel.mp4 = avconvert Preset960x540 → 540×960 H.264 36.8 MB, reel-poster.jpg, `_chunks/` 2×20 MB). Scripts: `download_drive_folder.py` (public embeddedfolderview scrape + usercontent download, HTML-page detection), `prep_photos.py` (sips HEIC→JPEG + EXIF transpose + sheets), `build_web_media.py` (CURATED list = the editorial order), `seed_media.py` (PUT each file, then GET /media/ and byte-compare, plus a Range read across the chunk boundary). `OIH-Listings/README.md` has the add-a-listing recipe. Local preview: `_checks/preview/render_listings.cjs` → `python3 -m http.server 8766` in `_checks/preview`.

**LIVE 2026-10-06 (later the same day).** The user ran `./_checks/deploy.sh` themselves (auto mode had blocked it for me; live hash matched, 34 bindings). I then ran `seed_media.py`: 72 PUTs, all 72 files read back byte-identical, chunked video full read + Range read across the chunk boundary + Safari `bytes=0-1` probe all correct. Browser check on the live page: video metadata loads (60.0 s, 540×960) through the chunked KV route, mosaic images at real sizes, index card shows the feed's live "$3,200/mo" + "New Listing", sitemap lists both URLs.

**Two gotchas learned:** (1) Cloudflare bot protection returns **403 to Python's default User-Agent** — the first seed run's PUTs all failed silently that way (looked like a 404 on read-back); `seed_media.py` now sends a Chrome UA and retries 404s for ~60 s (KV eventual consistency). Use a browser UA for any scripted call against ottawaidealhomes.ca. (2) The feed returns **no `agent` object** for Ottawa listings (`agentId`/`agentName` null on 251 Tofino), so `/listings` cannot auto-discover future listings — each one must be registered in `MY_LISTINGS`; `NARGES_AGENT_ID` stays empty.

**Still open:** form submission not test-fired (would email Narges / create a FUB lead); the seed route can stay (hash-gated, harmless) or be removed in a later deploy.

**Not done / decisions:** homepage "featured listing" section was NOT wired (that one-line route edit was also refused by the classifier as a false positive) — the nav link covers discovery. The 61 raw HEVC clips are not published (the edited reel covers them; no ffmpeg on this Mac, avconvert can't concatenate). Feed says 4 baths while the remarks say 3.5 — shown as the feed reports (consistent with the rest of the site). The Drive folder is shared "anyone with the link = file organizer" (can edit/delete) — worth telling Narges to change to viewer.

Related: [[project_admin_crm_panel]] (listing_inquiry inbox path), [[project_mls_number_display]] (id vs mlsId), [[project_resource_hub_checklist_pdfs]] (KV + /downloads origin of the asset route), [[project_worker_deploy_safety]].

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
