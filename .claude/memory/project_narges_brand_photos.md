---
name: project_narges_brand_photos
description: "2026-10-08 Narges brand-shoot photos wired into OIH — homepage founder section (full-bleed, frosted card), /narges hero (kitchen photo + gradient), live-chat avatar face crop; files in OIH/Photos/2026-10-brand-shoot, served from KV /media/; deploy + seeding status"
metadata:
  node_type: memory
  type: project
  originSessionId: 45a62ecc-48dc-4073-8221-df029af1baaf
  modified: 2026-10-08T13:27:29.186Z
---

**2026-10-08.** The user supplied four new professional photos of Narges (kitchen standing, kitchen close-up leaning on counter, holding her white dog by shelves, seated on sofa with dog). Originals saved as `OIH/Photos/2026-10-brand-shoot/narges-{kitchen-standing,kitchen-closeup,with-dog-shelves,sofa-with-dog}.jpg` (2000 px wide). Used as follows (user asked for three different images):

- **Homepage "MEET THE FOUNDER"** → `narges-with-dog-shelves.jpg` as a full-bleed background (`.oih-founder`, 2000 px + 1000 px mobile file). Chosen because she stands in the left third with a blank wall on the right, so the copy sits on a frosted translucent card over that wall (desktop ≥760 px); on phones the photo becomes a static block (82vw tall, position 38% 22%) above the copy on #f5f5f7. Replaces the old cut-out portrait beside the text.
- **/narges hero** → `narges-kitchen-standing.jpg` full-width (`<picture>` 2000/1000 px, `.oih-nh-img` object-fit cover, 54vw tall desktop, 112vw mobile, position center 38%) with a bottom black gradient so the white name/title read over the white island. The old black band + transparent cut-out (and its 64 px top padding) is gone; the header is static, not fixed, so the photo sits flush under it.
- **Live-chat avatar** (`NARGES_CHAT_AVATAR_URL`, used by the floating "Talk to Narges" button, the chat panel header, and the listing-page agent card) → `narges-avatar-2026.jpg`, a 512×512 crop of the close-up (centre 720,420 side 520 in the 2000 px image), now a site-relative `/media/` URL instead of the old WordPress-hosted jpg.

**Hosting:** all five web files are served from KV via `/media/` and registered in `LISTING_MEDIA_SEED_HASHES` (that allow-list is now general site media, not just listings). Upload with `python3 _checks/seed_assets.py <files…>` (generic, browser UA, read-back verify) — written this session. Local preview: `node _checks/preview/render_pages.cjs home narges` (+ copy files into `_checks/preview/media/`), then `python3 -m http.server 8766` in `_checks/preview`. Verified locally at 1440×900 and 375×812: founder card over the wall, hero gradient legible, mobile stacking correct. Smoke 39/39.

**v2 same day — "blurry and faded" feedback:** root cause is physics, not CSS (no opacity/filter anywhere): the supplied photos are only 2000 px wide and a full-bleed background at 1440 CSS px on a 2× display is drawn at 2880 device px (1.44× upscale; ~2.5× on a 27" retina), and the photo's grade is airy/low-contrast. Mitigation shipped: `narges-home-founder-v2.jpg` / `narges-hero-kitchen-v2.jpg` = contrast ×1.10, colour ×1.06, UnsharpMask(1.6, 85%, 2), JPEG q92 4:4:4 (346/417 KB), used at every width (the 1000 px `-m` variants were dropped — they were upscaled on 3× phones). Mobile layout also changed on the user's instruction (same day): the photo must stay BEHIND the copy on phones too, not stack above it — now `.oih-founder-inner` is 170vw tall (560–800 px), the bg is positioned `42% top` (centres Narges + dog), and the frosted card is pinned to the bottom with `align-items:flex-end` so her face stays clear. **Real fix for sharpness = ask for the photographer's full-resolution originals** (4000 px+) and re-run the same `enhance()` from this session. Hash-gated seed route → new filenames need new hash entries + deploy before seeding. **v2 + mobile overlay LIVE 2026-10-08** (user deployed, both files seeded and read back identical; verified live: founder bg = narges-home-founder-v2.jpg at 375 px, section 637 px tall with the card at the bottom; /narges hero = narges-hero-kitchen-v2.jpg loaded at 2000 px). Still awaiting full-res originals.

**LIVE 2026-10-08:** user ran `./_checks/deploy.sh` (hash match, 34 bindings); I seeded the 5 files (all read back byte-identical) and verified live at 1440×900: founder background resolves to /media/narges-home-founder.jpg, /narges hero img loaded at 2000 px, the floating "Talk to Narges" button's img is /media/narges-avatar-2026.jpg (512 px loaded). Old WordPress-hosted portraits are no longer referenced by these three places (still used elsewhere, e.g. email headers/print kit).

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
