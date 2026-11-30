# Seed the four visibility images (after the vis deploy)

**When:** right after `./_checks/deploy.sh` has published the worker.js that includes `patch_vis_ab.py`. The upload route only accepts these four files once that deploy is live. Until they are seeded, the share images and the logo return 404.

**Who:** Roozbeh or Ops, from the project folder (`~/NRGTech Website-Code-Claude`).

**Command (one line, all four files):**

```bash
python3 _checks/seed_assets.py OIH/Marketing/AI-Visibility/images/narges-square-1200.jpg OIH/Marketing/AI-Visibility/images/narges-share-1200x630.jpg OIH/Marketing/AI-Visibility/images/oih-share-1200x630.jpg OIH/Marketing/AI-Visibility/images/oih-logo-512.png
```

**Expected output** (the `get` lines can take up to a minute while KV catches up):

```
ok   put narges-square-1200.jpg 251189
ok   put narges-share-1200x630.jpg 79810
ok   put oih-share-1200x630.jpg 38760
ok   put oih-logo-512.png 3316
ok   get narges-square-1200.jpg 251189
ok   get narges-share-1200x630.jpg 79810
ok   get oih-share-1200x630.jpg 38760
ok   get oih-logo-512.png 3316
FAILURES: 0
```

**How it works:**
- Each file is accepted only if its SHA-256 matches the value registered in `VIS_FACTS.mediaSeedHashes` (in `_checks/patch_vis_ab.py`).
- After upload, each file is served at `https://ottawaidealhomes.ca/media/<file name>`.
- Seeding costs 4 KV writes.

| File | sha256 | Used as |
|---|---|---|
| narges-square-1200.jpg | 20c2fc2878010b952c7248962f51f762ca3c9a144d846693a54f29deb593a7b3 | Person `image` (square) |
| narges-share-1200x630.jpg | 970c53983d82326447345a420a1ea65c21b1f18a9886004ed232bafbeb052424 | og/twitter image on /narges |
| oih-share-1200x630.jpg | 2400b2da73d2f8dafe8cb757d04bde22601543980dcd646848d1e2a8dc15ac34 | site-wide og/twitter image |
| oih-logo-512.png | 03df001467c4f8de3096544a9f02d3d6514082be740d1e4c47716f49aa0b7fb9 | RealEstateAgent `logo` |

**If something fails:**
- **`hash_mismatch`:** the local file differs from the one registered. Do not edit the hash by hand; tell Tech.
- **`Not found` on put:** the vis deploy is not live yet.

**Check afterwards:** open https://ottawaidealhomes.ca/media/oih-logo-512.png. It should show the logo, not a web page.
