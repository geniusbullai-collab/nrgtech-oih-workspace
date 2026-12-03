#!/usr/bin/env python3
"""Builds the marketing images served from nrgtech.ca/assets/ (go-live step 5):
  og-nrgtech.png, og-nrg-agent.png  (1200x630 Open Graph cards, light brand look)
  shot-chat.webp, shot-today.webp, shot-setup.webp  (phone screenshots framed; inputs: marketing-assets/raw/<name>.jpg|png at 375x812)
Run: python3 scripts/build_marketing_assets.py   then   python3 scripts/upload_assets.py
"""
import os, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "marketing-assets"); RAW = os.path.join(OUT, "raw"); os.makedirs(OUT, exist_ok=True)
FONTS = os.path.join(os.path.dirname(ROOT), "NRGTech-Social-Media", "_source")
def font(w, size): return ImageFont.truetype(os.path.join(FONTS, "Inter-%d.ttf" % w), size)
BG, INK, INK2, TEAL, TEAL2, INDIGO, LINE = (246, 247, 249), (19, 19, 26), (59, 61, 72), (31, 125, 144), (79, 167, 184), (124, 140, 224), (227, 229, 234)

def mesh(d, x, y, s):
    """The NRGTech mesh mark: three nodes and three edges, scaled from the 64-unit SVG."""
    pts = [(18, 16), (48, 22), (28, 50)]; cols = [TEAL2, INDIGO, TEAL]
    P = [(x + px * s, y + py * s) for px, py in pts]
    d.line([P[0], P[1]], fill=INDIGO, width=max(2, int(2.5 * s))); d.line([P[1], P[2]], fill=TEAL2, width=max(2, int(2.5 * s))); d.line([P[2], P[0]], fill=TEAL2, width=max(2, int(2.5 * s)))
    for (cx, cy), c, r in zip(P, cols, (6, 6.5, 5.5)):
        d.ellipse([cx - r * s, cy - r * s, cx + r * s, cy + r * s], fill=c)

def og(name, eyebrow, title, sub, pills):
    W, H = 1200, 630
    im = Image.new("RGB", (W, H), BG)
    # soft aurora blobs like the site hero
    glow = Image.new("RGB", (W, H), BG); g = ImageDraw.Draw(glow)
    g.ellipse([700, -200, 1350, 350], fill=(214, 236, 240)); g.ellipse([-200, 350, 450, 800], fill=(228, 231, 250))
    glow = glow.filter(ImageFilter.GaussianBlur(90)); im = Image.blend(im, glow, 0.9)
    d = ImageDraw.Draw(im)
    mesh(d, 72, 56, 1.1); d.text((160, 70), "NRGTECH", font=font(700, 30), fill=TEAL)
    d.text((72, 150), eyebrow.upper(), font=font(600, 22), fill=TEAL)
    y = 190
    for i, line in enumerate(title):
        d.text((72, y), line, font=font(800, 74), fill=INK if i < len(title) - 1 else TEAL); y += 86
    d.text((72, y + 12), sub, font=font(500, 30), fill=INK2)
    px = 72; py = 540
    for p in pills:
        f = font(600, 22); w = d.textlength(p, font=f) + 36
        d.rounded_rectangle([px, py, px + w, py + 44], radius=22, fill=(255, 255, 255), outline=LINE, width=2)
        d.text((px + 18, py + 10), p, font=f, fill=INK2); px += w + 12
    d.text((W - 72 - d.textlength("nrgtech.ca", font=font(600, 26)), 552), "nrgtech.ca", font=font(600, 26), fill=INK2)
    im.save(os.path.join(OUT, name), optimize=True); print("wrote", name, os.path.getsize(os.path.join(OUT, name)) // 1024, "KB")

og("og-nrgtech.png", "Real Estate's Digital Foundation", ["Makers of", "NRG Agent."], "AI assistant, websites, MLS® data, CRM and marketing for Canadian realtors.", ["Ottawa, Canada", "Made for realtors", "Month to month"])
og("og-nrg-agent.png", "NRG Agent · Free 14-day trial", ["Your real estate PA,", "in your pocket."], "Lead replies, morning briefs, follow-ups and live MLS® data. From $49.99/mo.", ["No card needed", "Drafts you approve", "Canadian by design"])

def frame(name):
    src = None
    for ext in ("png", "jpg", "jpeg"):
        p = os.path.join(RAW, name + "." + ext)
        if os.path.exists(p): src = p; break
    if not src: print("skip", name, "(no raw screenshot in marketing-assets/raw)"); return
    shot = Image.open(src).convert("RGB")
    if shot.size != (375, 812): shot = shot.resize((375, 812), Image.LANCZOS)
    shot = shot.resize((750, 1624), Image.LANCZOS)  # 2x for retina
    W, H = 750 + 2 * 22, 1624 + 2 * 22
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, W - 1, H - 1], radius=96, fill=(11, 11, 14, 255))
    mask = Image.new("L", shot.size, 0); ImageDraw.Draw(mask).rounded_rectangle([0, 0, shot.size[0] - 1, shot.size[1] - 1], radius=76, fill=255)
    im.paste(shot, (22, 22), mask)
    out = os.path.join(OUT, "shot-" + name + ".webp"); im.save(out, "WEBP", quality=82, method=6); print("wrote shot-%s.webp" % name, os.path.getsize(out) // 1024, "KB")
    old = os.path.join(OUT, "shot-" + name + ".png")
    if os.path.exists(old): os.remove(old)
for n in ("chat", "today", "setup"): frame(n)
