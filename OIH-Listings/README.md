# OIH — Narges's own listings (`/listings`)

Public pages on ottawaidealhomes.ca:

- `/listings` — every active listing where Narges is the listing agent (curated ones with her
  media first, then anything else the MLS feed attributes to her), plus recently leased/sold.
- `/listings/<slug>` — a full page per curated listing: her photos (lightbox), her video reel,
  live MLS facts, highlights, map, and a "Send to Narges" form that lands in the admin Inbox as a
  `listing_inquiry` (same path as the search page's listing modal, so FUB/email work unchanged).

Price, status, beds/baths and the description come **live** from the MLS feed (SimplyRETS,
cached 10 minutes at the edge). When a home is leased/sold the badge flips and it moves to
"Past listings" automatically; if it expires or is withdrawn it disappears. No deploy needed.

## Where things live

| What | Where |
|---|---|
| Listing registry (`MY_LISTINGS`), page renderers, media route | `worker.js`, block "Narges's own listings" |
| Media in production | Cloudflare KV `asset:l-<slug>-NN.jpg` etc., served at `/media/<file>` (Range-capable; files > 25 MB are stored in parts + `assetmeta:<file>`) |
| Source media | `OIH-Listings/<listing>/_src/drive/` (verbatim download of Narges's Drive folder) |
| Web-ready media | `OIH-Listings/<listing>/web/` — `NN.jpg` (1600 px), `NN-t.jpg` (640 px), `hero.jpg`, `reel.mp4` (H.264 540×960), `reel-poster.jpg`, `manifest.json` |
| Local preview | `node _checks/preview/render_listings.cjs && (cd _checks/preview && python3 -m http.server 8766)` → http://localhost:8766/listing-detail.html |

## Adding a future listing (≈15 minutes)

1. `python3 OIH-Listings/download_drive_folder.py <driveFolderId> OIH-Listings/<slug>/_src/drive`
2. `python3 OIH-Listings/prep_photos.py OIH-Listings/<slug>/_src/drive OIH-Listings/<slug>/_work`
   → look at `_work/sheets/*.jpg`, pick + order the photos, write them into `CURATED` in
   `build_web_media.py` (copy the script per listing or parameterise it), then run it.
3. Video: `avconvert --preset Preset960x540 --source <reel> --output web/reel.mp4` (H.264 plays
   everywhere; the HEVC originals don't in Chrome/Firefox). Split at 20 MB into `web/_chunks/`
   if it is over 25 MB (see the python in this session's build), make `web/reel-poster.jpg`.
4. Append an entry to `MY_LISTINGS` in `worker.js` (copy the Tofino one) and add every file's
   SHA-256 to `LISTING_MEDIA_SEED_HASHES` (the seed route only accepts registered bytes).
5. `./_checks/deploy.sh`, then `python3 OIH-Listings/seed_media.py OIH-Listings/<slug> l-<slug>-`
   (uploads through `/api/seed-asset/<file>` and reads every file back to verify).

Note: the feed returns **no agent object** for Ottawa listings (`agentId`/`agentName` come back
null — checked live on 251 Tofino, 2026-10-06), so `/listings` cannot auto-discover her future
listings from the MLS; every listing has to be registered in `MY_LISTINGS`. `NARGES_AGENT_ID`
stays empty unless the feed ever starts carrying agent data.
