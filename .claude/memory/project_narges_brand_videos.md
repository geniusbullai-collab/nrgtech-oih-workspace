---
name: project_narges_brand_videos
description: "2026-10-09 four short brand-shoot video clips of Narges (1920x1080 H.264, 4–5 s, 20–30 Mbps) in OIH/Videos/2026-10-brand-shoot; what each shows and the placement recommendations made; frame-review harness; encoding/hosting plan"
metadata:
  node_type: memory
  type: project
  originSessionId: 45a62ecc-48dc-4073-8221-df029af1baaf
  modified: 2026-10-09T15:12:07.478Z
---

**Clips (OIH/Videos/2026-10-brand-shoot/_src, copied from ~/Downloads 2026-10-09):**
- `202609231940.mp4` 4.9 s — Narges standing in the entry hall by an open door, smiling to camera, light gesturing; centred; soft living room left, white door right. The "personal greeting" shot. Visible loop seam (she moves) → play once and hold the last frame, or crossfade loop.
- `202609231953.mp4` 5.3 s — wide kitchen, Narges at left behind the island, slow turn; big clean cabinet/tile wall on the right = natural space for copy. Near-static → loops cleanly.
- `202609231958.mp4` 4.1 s — front door with glass panels, slow push, no person. Pure atmosphere ("the door is open"). Loops cleanly.
- `202609282047.mp4` 4.5 s — Narges on the sofa leafing through a magazine, pillows/flowers; lifestyle. Loops cleanly.
All 1920×1080 H.264 + AAC, 11–21 MB each (20–30 Mbps — far too heavy to serve as-is).

**Recommendations given 2026-10-09 (awaiting the user's pick):** homepage LET'S TALK / Book a Consultation band → door clip as a dim background; homepage founder section → optional swap of the still for the kitchen clip (user had just chosen the dog photo, so offered as an option); /narges hero → entry-hall greeting clip, kitchen photo as poster; /consultation or /contact → door clip; Resource Hub / Blog header → sofa reading clip; /services → kitchen clip. Technical plan: muted autoplay loop playsinline, poster = first frame JPEG, `preload=metadata`, pause offscreen via IntersectionObserver, `prefers-reduced-motion` → poster only, poster-only on phones (or a 720p file), re-encode with avconvert (Preset1920x1080 / Preset1280x720 — sizes measured this session), host in KV via `/media/` (Range-capable; <25 MB so no chunking) through the hash-gated seed route + `_checks/seed_assets.py`.

**LIVE 2026-10-09:** user deployed (hash match), all 8 files seeded + read back identical; the homepage founder-section white gap went live in the same deploy. Playback itself could not be watched from the hidden Browser pane — user asked to confirm on screen. Build details: encoded with `OIH/Videos/encode_web.swift` (AVFoundation AVAssetWriter, H.264 High, AVVideoAverageBitRateKey ≈4.2–4.8 Mbps, no audio, CoreImage scaling, + poster JPEG via AVAssetImageGenerator) → `OIH/Videos/2026-10-brand-shoot/web/v-{door,greeting,reading,kitchen}.mp4` (2.1–3.0 MB each) + `-poster.jpg`. In worker.js: `OIH_BGV_CSS`, `OIH_BGV_JS`, `bgVideoHtml(file, poster, {shade, position, once})` next to the listings block; placements = homepage LET'S TALK band (door clip, centred copy, white button), /narges hero (greeting clip `data-once`, desktop only; phones keep the kitchen photo via `.oih-nh-still`), /services header band (kitchen clip, copy right), /blog header band (reading clip, copy right), Resource Hub hero on all guides (reading clip inside `.rh-hero-bg`, skyline SVG hidden, aurora at 55%). Each band inlines `<style>${OIH_BGV_CSS}</style>` + `<script>${OIH_BGV_JS}</script>` (no page-level style/footer anchors needed). JS: `video[data-src]` lazily gets its src via IntersectionObserver (rootMargin 240px), pauses off-screen, never loads on ≤760px or prefers-reduced-motion (poster only), `data-once` → loop off + hold last frame, and a `visibilitychange` handler restarts on-screen videos — **Chrome refuses play() for video-only media in hidden tabs ("paused to save power")**, which is also why the Browser-pane harness (document.hidden = true when the pane is collapsed) cannot demonstrate playback; layout verified at 1440 and 375, playback must be confirmed in a visible browser. 8 hashes added to `LISTING_MEDIA_SEED_HASHES`; seed with `_checks/seed_assets.py` after deploy. Smoke 39/39. `_checks/preview/render_pages.cjs` now takes blog + hub too.

**Frame-review harness:** `OIH/Videos/2026-10-brand-shoot/frames.html?v=<name>&n=6` served with `python3 -m http.server 8767` from that folder — draws evenly spaced frames to canvases (no ffmpeg on this Mac; Chrome decodes H.264 fine).

Related: [[project_narges_brand_photos]] (same shoot, photo placements), [[project_narges_listings]] (/media/ route + seeding).

**2026-11-10:** the greeting clip (`v-greeting.mp4` + poster) is also the hero of /buyers (Ideal Buyer Program, Welcome Home Gift) — desktop plays once and holds, phones show the poster still above a dark copy panel. See [[project_oih_ideal_buyer_program]].

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
