#!/usr/bin/env python3
"""Step 2: curated photo list -> web assets + manifest.
Usage: python3 build_web_media.py <listing_dir> (expects <listing_dir>/_work/masters, writes <listing_dir>/web/)
Outputs per photo: <nn>.jpg (1600px long edge, q82) and <nn>-t.jpg (640px, q78); hero.jpg (2000px) from photo 1;
plus manifest.json with order, captions, sizes."""
import json, os, sys
from PIL import Image

L = sys.argv[1]
masters, web = os.path.join(L, "_work", "masters"), os.path.join(L, "web")
os.makedirs(web, exist_ok=True)

# (IMG number, caption) — order = walkthrough order shown on the site
CURATED = [
    (3238, "Front exterior — brick two-storey on a quiet cul-de-sac"),
    (3241, "Front exterior with double garage and covered porch"),
    (3239, "Mature trees frame the front yard"),
    (3096, "Foyer with ceramic tile and curved oak staircase"),
    (3094, "Curved staircase with wrought-iron spindles"),
    (3119, "Great room with gas fireplace and wall of windows"),
    (3106, "Great room, hardwood floors and large windows"),
    (3118, "Open-concept main floor flows from great room to kitchen"),
    (3121, "Kitchen with granite counters and stainless appliances"),
    (3124, "Kitchen island with breakfast bar and window over the sink"),
    (3127, "Full-height cabinetry and walk-in pantry door"),
    (3129, "Range with custom hood and tile backsplash"),
    (3113, "Dining area with patio doors to the deck"),
    (3116, "Dining area, bright and open"),
    (3180, "Primary bedroom with tray ceiling and chandelier"),
    (3188, "Primary bedroom"),
    (3194, "Ensuite with double vanity and corner soaker tub"),
    (3197, "Ensuite glass shower and soaker tub"),
    (3196, "Ensuite soaker tub under the window"),
    (3204, "Walk-in closet (one of two in the primary)"),
    (3163, "Second bedroom"),
    (3165, "Third bedroom"),
    (3170, "Third bedroom with double closet"),
    (3209, "Fourth bedroom, currently a home office"),
    (3206, "Main bathroom with double vanity"),
    (3236, "Main-floor powder room"),
    (3208, "Laundry room with upper cabinets"),
    (3154, "Finished basement recreation room with second gas fireplace"),
    (3157, "Basement recreation room — space for a gym and games"),
    (3229, "Fully fenced backyard with deck and interlock patio"),
    (3223, "Private backyard with mature trees"),
    (3214, "Greenery from the back deck"),
    (3240, "Driveway and garage"),
    (3251, "Narges Shahsavarani at 251 Tofino Private"),
]

def save(im, path, long_edge, q):
    im = im.copy(); im.thumbnail((long_edge, long_edge), Image.LANCZOS)
    im.save(path, "JPEG", quality=q, optimize=True, progressive=True)
    return im.size, os.path.getsize(path)

manifest = []
for n, (num, cap) in enumerate(CURATED, 1):
    src = os.path.join(masters, f"IMG_{num}.jpg")
    im = Image.open(src).convert("RGB")
    (w, h), b = save(im, os.path.join(web, f"{n:02d}.jpg"), 1600, 82)
    (tw, th), tb = save(im, os.path.join(web, f"{n:02d}-t.jpg"), 640, 78)
    manifest.append({"n": n, "src": f"IMG_{num}", "caption": cap, "w": w, "h": h, "bytes": b, "tw": tw, "th": th, "tbytes": tb})
    if n == 1:
        (hw, hh), hb = save(im, os.path.join(web, "hero.jpg"), 2000, 84)
        print("hero", hw, hh, hb)

json.dump(manifest, open(os.path.join(web, "manifest.json"), "w"), indent=1)
tot = sum(m["bytes"] for m in manifest); tt = sum(m["tbytes"] for m in manifest)
print(f"{len(manifest)} photos: gallery {tot/1e6:.1f} MB, thumbs {tt/1e6:.2f} MB; max single {max(m['bytes'] for m in manifest)/1e3:.0f} KB")
