#!/usr/bin/env python3
"""Roll-up banner at Vistaprint's upload size: 23.7in x 81.34in (bleed included). Outputs PDF + PNG into ../1-Roll-Up-Banner/"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build, fitz
build.NET_SETS["rollup23"] = [(x * 237 / 335, y * 813.4 / 815) for x, y in build.NET_SETS["rollup"]]
H = build.HERE; OUT = build.OUT
html = build.render_template("rollup-vp")
pdf = os.path.join(OUT, "1-Roll-Up-Banner", "NRGTech-rollup-banner-VISTAPRINT-23.7x81.34in.pdf")
raw = pdf + ".raw"
build.to_pdf(html, raw)
# Chrome rounds the page to whole CSS pixels (23.693 x 81.333in); rescale by <0.04% to the exact size Vistaprint expects
src = fitz.open(raw); out = fitz.open()
pg = out.new_page(width=23.7 * 72, height=81.34 * 72)
pg.show_pdf_page(pg.rect, src, 0)
out.save(pdf, garbage=3, deflate=True); src.close(); os.remove(raw)
d = fitz.open(pdf); print("pages", len(d), [f"{p.rect.width/72:.3f}x{p.rect.height/72:.3f}in" for p in d])
for p in build.previews(pdf, os.path.join(OUT, "1-Roll-Up-Banner", "preview-rollup-vistaprint"), 2400): print(p)
