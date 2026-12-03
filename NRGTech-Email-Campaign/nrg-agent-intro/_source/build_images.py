#!/usr/bin/env python3
"""Builds the one new image this email needs:
     ../images/today-phone-400.jpg   the REAL NRG Agent Today screen (nrg-ai/marketing-assets/raw/today.jpg, the same
                                     screenshot the live nrgtech.ca/nrg-agent "See it" section uses), phone-framed, top
                                     70% shown so it rises out of the hero card. 400 px wide = 2x of the 200 px slot.
   Hosting: Tech serves it at https://nrgtech.ca/email/today-phone-400.jpg (same route as narges-240.jpg). Not deployed here.
   Usage: python3 build_images.py"""
import os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(os.path.dirname(HERE), "images"); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
RAW = os.path.join(ROOT, "nrg-ai", "marketing-assets", "raw", "today.jpg")
CARD_BG = (255, 255, 255)  # the hero card is white; JPEG has no alpha, so the frame sits on white

def build():
    shot = Image.open(RAW).convert("RGB")
    if shot.size != (375, 812): shot = shot.resize((375, 812), Image.LANCZOS)
    shot = shot.resize((750, 1624), Image.LANCZOS)                       # 2x, as the site's framing script does
    bezel = 22; W, H = 750 + 2 * bezel, 1624 + 2 * bezel
    im = Image.new("RGB", (W, H), CARD_BG); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, W - 1, H - 1], radius=96, fill=(11, 11, 14))
    mask = Image.new("L", shot.size, 0); ImageDraw.Draw(mask).rounded_rectangle([0, 0, shot.size[0] - 1, shot.size[1] - 1], radius=76, fill=255)
    im.paste(shot, (bezel, bezel), mask)
    im = im.crop((0, 0, W, int(H * 0.70)))                                 # top 70%: the phone rises out of the card
    im = im.resize((400, int(im.height * 400 / W)), Image.LANCZOS)
    p = os.path.join(OUT, "today-phone-400.jpg"); im.save(p, "JPEG", quality=86, optimize=True, progressive=True)
    print("wrote", p, im.size, os.path.getsize(p) // 1024, "KB")

if __name__ == "__main__":
    build()
