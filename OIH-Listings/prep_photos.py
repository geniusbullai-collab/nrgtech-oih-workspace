#!/usr/bin/env python3
"""Step 1 of the listing-media pipeline.
HEIC (iPhone) -> oriented JPEG masters (<=2400px long edge) in <work>/masters/, plus numbered
contact sheets in <work>/sheets/ so the photos can be reviewed, curated and ordered by eye.
Usage: python3 prep_photos.py <drive_dir> <work_dir>
Uses macOS `sips` for HEIC decoding (no extra dependencies) and Pillow for orientation/resizing."""
import concurrent.futures as cf, glob, json, os, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont, ImageOps

src, work = sys.argv[1], sys.argv[2]
masters = os.path.join(work, "masters"); sheets = os.path.join(work, "sheets")
os.makedirs(masters, exist_ok=True); os.makedirs(sheets, exist_ok=True)

def convert(path):
    stem = os.path.splitext(os.path.basename(path))[0]
    out = os.path.join(masters, stem + ".jpg")
    if os.path.exists(out): return stem
    with tempfile.TemporaryDirectory() as td:
        tmp = os.path.join(td, "t.jpg")
        subprocess.run(["sips", "-s", "format", "jpeg", "-s", "formatOptions", "92", path, "--out", tmp],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        im = ImageOps.exif_transpose(Image.open(tmp)).convert("RGB")
        im.thumbnail((2400, 2400), Image.LANCZOS)
        im.save(out, "JPEG", quality=92)
    return stem

files = sorted(glob.glob(os.path.join(src, "*.HEIC")) + glob.glob(os.path.join(src, "*.heic")) + glob.glob(os.path.join(src, "*.jpg")))
with cf.ThreadPoolExecutor(6) as ex:
    stems = list(ex.map(convert, files))
print(len(stems), "masters")

meta = {}
for s in stems:
    im = Image.open(os.path.join(masters, s + ".jpg")); meta[s] = list(im.size)
json.dump(meta, open(os.path.join(work, "master_sizes.json"), "w"), indent=0)

try: font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 26)
except Exception: font = ImageFont.load_default()
CELL_W, CELL_H, COLS, ROWS = 520, 390, 4, 3
for si in range(0, len(stems), COLS * ROWS):
    chunk = stems[si:si + COLS * ROWS]
    sheet = Image.new("RGB", (COLS * CELL_W, ROWS * CELL_H), (24, 24, 26))
    for i, s in enumerate(chunk):
        im = Image.open(os.path.join(masters, s + ".jpg")); im.thumbnail((CELL_W - 8, CELL_H - 8))
        x, y = (i % COLS) * CELL_W + 4, (i // COLS) * CELL_H + 4
        sheet.paste(im, (x, y))
        d = ImageDraw.Draw(sheet); d.rectangle([x, y, x + 78, y + 32], fill=(0, 0, 0)); d.text((x + 6, y + 2), s[-4:], fill=(255, 255, 255), font=font)
    sheet.save(os.path.join(sheets, f"sheet_{si // (COLS * ROWS) + 1:02d}.jpg"), quality=80)
print("sheets:", len(range(0, len(stems), COLS * ROWS)))
