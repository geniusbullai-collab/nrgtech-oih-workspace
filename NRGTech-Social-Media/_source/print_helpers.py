#!/usr/bin/env python3
"""Builds the NRGTech trade-show print pieces (roll-up, tri-fold brochure, business card).

Usage:  python3 build.py [rollup|brochure|card|all]
Needs:  Google Chrome (headless, for exact-size vector PDFs) and PyMuPDF (for PNG previews).
Edit the *.tpl.html files; tokens like %%HUB%% are replaced with shared graphics below.
"""
import math, os, re, subprocess, sys
import fitz  # PyMuPDF

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(HERE)
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

TEAL, INDIGO = "#4fa7b8", "#7c8ce0"

# ---------- shared graphics ----------
def icon_svg(height="1em", cls=""):
    return (f'<svg class="{cls}" style="height:{height};width:auto" viewBox="11 9 44.5 48" xmlns="http://www.w3.org/2000/svg">'
            f'<line x1="18" y1="16" x2="48" y2="22" stroke="{INDIGO}" stroke-width="2.5"/>'
            f'<line x1="48" y1="22" x2="28" y2="50" stroke="{TEAL}" stroke-width="2.5"/>'
            f'<line x1="28" y1="50" x2="18" y2="16" stroke="{TEAL}" stroke-width="2.5"/>'
            f'<circle cx="18" cy="16" r="6" fill="{TEAL}"/><circle cx="48" cy="22" r="6.5" fill="{INDIGO}"/>'
            f'<circle cx="28" cy="50" r="6" fill="{TEAL}"/></svg>')

def lockup(h_in, cls=""):
    """Icon + wordmark, proportions copied from the Calendly kit lockup (icon = wordmark height, gap .42h)."""
    icon_h = h_in * 1.0
    return (f'<div class="{cls}" style="display:flex;align-items:center;gap:{h_in*0.42:.3f}in;height:{h_in:.3f}in">'
            f'{icon_svg(f"{icon_h:.3f}in")}'
            f'<img class="wordmark" src="assets/wordmark-teal-hires.png" style="height:{h_in:.3f}in"></div>')

def qr_svg(cls=""):
    raw = open(os.path.join(HERE, "assets/qr-nrg-ai.svg")).read()
    path = re.search(r'<path[^>]*d="([^"]+)"', raw).group(1)
    return (f'<svg class="{cls}" viewBox="0 0 29 29" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">'
            f'<path stroke="#0a0a0c" stroke-width="1" fill="none" d="{path}"/></svg>')

HUB_NODES = [  # angle, label lines
    (-90, ["Website & IDX Search"]),
    (-30, ["CRM &", "Automation"]),
    (30,  ["MLS / DDF", "Data Feeds"]),
    (90,  ["AI Tools & NRG AI"]),
    (150, ["Marketing", "& Ads"]),
    (210, ["SEO & GEO", "(AI search)"]),
]

def hub_svg(labels=True, label_px=29, cls=""):
    W, H, cx, cy, rx, ry = 1000, 600, 500, 300, 352, 205
    pts = []
    for ang, lab in HUB_NODES:
        a = math.radians(ang)
        pts.append((cx + rx * math.cos(a), cy + ry * math.sin(a), ang, lab))
    s = [f'<svg class="{cls}" viewBox="0 0 {W} {H}" xmlns="http://www.w3.org/2000/svg" style="overflow:visible">']
    s.append(f'<defs><linearGradient id="hg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{TEAL}"/>'
             f'<stop offset="1" stop-color="{INDIGO}"/></linearGradient></defs>')
    for r, o in ((190, .10), (150, .18)):
        s.append(f'<ellipse cx="{cx}" cy="{cy}" rx="{r*1.5:.0f}" ry="{r*.95:.0f}" fill="none" stroke="{TEAL}" stroke-opacity="{o}" stroke-width="1.5"/>')
    n = len(pts)
    for i, (x, y, _, _) in enumerate(pts):  # ring between neighbours
        x2, y2 = pts[(i + 1) % n][0], pts[(i + 1) % n][1]
        s.append(f'<line x1="{x:.1f}" y1="{y:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{INDIGO}" stroke-opacity=".28" stroke-width="2"/>')
    for i, (x, y, _, _) in enumerate(pts):  # spokes
        s.append(f'<line x1="{cx}" y1="{cy}" x2="{x:.1f}" y2="{y:.1f}" stroke="url(#hg)" stroke-opacity=".75" stroke-width="3"/>')
    for i, (x, y, ang, lab) in enumerate(pts):
        col = TEAL if i % 2 == 0 else INDIGO
        s.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="36" fill="{col}" fill-opacity=".14"/>')
        s.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="17" fill="{col}" stroke="#000" stroke-width="4"/>')
        if labels:
            lh = label_px * 1.22
            if ang == -90:   tx, ty, anc = x, y - 52 - lh * (len(lab) - 1), "middle"
            elif ang == 90:  tx, ty, anc = x, y + 52 + label_px * .8, "middle"
            elif abs(ang) < 90 or ang < 0 and ang > -90: tx, ty, anc = x + 44, y - (len(lab) - 1) * lh / 2 + label_px * .35, "start"
            else:            tx, ty, anc = x - 44, y - (len(lab) - 1) * lh / 2 + label_px * .35, "end"
            if ang == 210 or ang == 150: anc = "end"
            for j, line in enumerate(lab):
                s.append(f'<text x="{tx:.1f}" y="{ty + j*lh:.1f}" text-anchor="{anc}" fill="#f5f5f7" '
                         f'font-family="Inter,sans-serif" font-weight="700" font-size="{label_px}">{line.replace("&","&amp;")}</text>')
    s.append(f'<circle cx="{cx}" cy="{cy}" r="96" fill="#0a0a0c" stroke="url(#hg)" stroke-width="3.5"/>')
    s.append(f'<g transform="translate({cx} {cy}) scale(3.05) translate(-33.25 -33)">'
             f'<line x1="18" y1="16" x2="48" y2="22" stroke="{INDIGO}" stroke-width="2.5"/>'
             f'<line x1="48" y1="22" x2="28" y2="50" stroke="{TEAL}" stroke-width="2.5"/>'
             f'<line x1="28" y1="50" x2="18" y2="16" stroke="{TEAL}" stroke-width="2.5"/>'
             f'<circle cx="18" cy="16" r="6" fill="{TEAL}"/><circle cx="48" cy="22" r="6.5" fill="{INDIGO}"/>'
             f'<circle cx="28" cy="50" r="6" fill="{TEAL}"/></g>')
    s.append('</svg>')
    return "".join(s)

def bg_network(w, h, seed=7, n=16, dot=0.10, stroke=0.035, cls=""):
    """Faint decorative node/line field for large backgrounds (deterministic)."""
    import random
    r = random.Random(seed)
    pts = [(r.uniform(0, w), r.uniform(0, h)) for _ in range(n)]
    s = [f'<svg class="{cls}" viewBox="0 0 {w} {h}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">']
    for i, (x, y) in enumerate(pts):
        near = sorted(pts, key=lambda p: (p[0]-x)**2 + (p[1]-y)**2)[1:3]
        for (x2, y2) in near:
            s.append(f'<line x1="{x:.1f}" y1="{y:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{TEAL if i%2==0 else INDIGO}" stroke-opacity=".22" stroke-width="{stroke}"/>')
    for i, (x, y) in enumerate(pts):
        s.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{dot}" fill="{TEAL if i%2==0 else INDIGO}" fill-opacity=".55"/>')
    s.append('</svg>')
    return "".join(s)

NET_SETS = {  # hand-placed so the decoration never runs behind text (units = 1/10 in on the banner)
    "rollup": [(300,20),(326,58),(304,104),(324,146),(312,182),(331,220),(318,256),
               (30,705),(92,748),(46,796),(142,781),(216,806),(276,760),(322,802),(306,716),(200,730)],
}
def bg_network_fixed(name, w, h, dot, stroke):
    pts = NET_SETS[name]
    s = [f'<svg viewBox="0 0 {w} {h}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">']
    for i, (x, y) in enumerate(pts):
        near = sorted(pts, key=lambda p: (p[0]-x)**2 + (p[1]-y)**2)[1:3]
        for (x2, y2) in near:
            s.append(f'<line x1="{x}" y1="{y}" x2="{x2}" y2="{y2}" stroke="{TEAL if i%2==0 else INDIGO}" stroke-opacity=".30" stroke-width="{stroke}"/>')
    for i, (x, y) in enumerate(pts):
        s.append(f'<circle cx="{x}" cy="{y}" r="{dot}" fill="{TEAL if i%2==0 else INDIGO}" fill-opacity=".6"/>')
    s.append('</svg>')
    return "".join(s)

TOKENS = {
    "HUB": lambda: hub_svg(True),
    "HUB_PLAIN": lambda: hub_svg(False),
    "QR": lambda: qr_svg(),
}

def render_template(name):
    src = open(os.path.join(HERE, f"{name}.tpl.html"), encoding="utf-8").read()
    def sub(m):
        tok = m.group(1)
        if tok in TOKENS: return TOKENS[tok]()
        if tok.startswith("LOCKUP:"): return lockup(float(tok.split(":")[1]))
        if tok.startswith("ICON:"): return icon_svg(tok.split(":")[1])
        if tok.startswith("NETFIX:"):
            _, nm, w, h, dot, sw = tok.split(":")
            return bg_network_fixed(nm, float(w), float(h), float(dot), float(sw))
        if tok.startswith("NET:"):
            _, w, h, seed, n, dot, sw = tok.split(":")
            return bg_network(float(w), float(h), int(seed), int(n), float(dot), float(sw))
        raise SystemExit(f"unknown token {tok}")
    html = re.sub(r"%%([^%]+)%%", sub, src)
    path = os.path.join(HERE, f"{name}.html")
    open(path, "w", encoding="utf-8").write(html)
    return path

def to_pdf(html_path, pdf_path):
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
                    "--allow-file-access-from-files", "--run-all-compositor-stages-before-draw",
                    "--virtual-time-budget=15000", f"--print-to-pdf={pdf_path}", "file://" + html_path],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

def previews(pdf_path, png_prefix, max_px=2400):
    doc = fitz.open(pdf_path)
    outs = []
    for i, page in enumerate(doc):
        z = min(4.0, max_px / max(page.rect.width, page.rect.height))
        pix = page.get_pixmap(matrix=fitz.Matrix(z, z), alpha=False)
        p = f"{png_prefix}{'' if len(doc)==1 else '-p'+str(i+1)}.png"
        pix.save(p); outs.append(p)
    return outs

PIECES = {  # key: (template, bleed PDF, preview prefix, bleed in inches)
    "rollup":   ("rollup",   "1-Roll-Up-Banner/NRGTech-rollup-banner-33x81-v2-PRINT.pdf",       "1-Roll-Up-Banner/preview-rollup",       0.25),
    "brochure": ("brochure", "2-Tri-Fold-Brochure/NRGTech-trifold-brochure-8.5x14-v2-PRINT.pdf", "2-Tri-Fold-Brochure/preview-brochure", 0.125),
    "card":     ("card",     "3-Business-Card/NRGTech-business-card-3.5x2-v2-PRINT.pdf",         "3-Business-Card/preview-card",         0.125),
}

def trim_pdf(pdf_path, out_path, bleed_in):
    """Same artwork, page box cut to the finished trim size (for printers that don't want bleed)."""
    doc = fitz.open(pdf_path); b = bleed_in * 72
    for page in doc:
        r = page.rect
        box = fitz.Rect(r.x0 + b, r.y0 + b, r.x1 - b, r.y1 - b)
        page.set_cropbox(box); page.set_mediabox(box)
    doc.save(out_path, garbage=3, deflate=True); doc.close()

if __name__ == "__main__":
    which = sys.argv[1] if len(sys.argv) > 1 else "all"
    for key, (tpl, pdf, png, bleed) in PIECES.items():
        if which not in ("all", key): continue
        if not os.path.exists(os.path.join(HERE, f"{tpl}.tpl.html")):
            print("skip (no template yet):", key); continue
        h = render_template(tpl)
        to_pdf(h, os.path.join(OUT, pdf))
        doc = fitz.open(os.path.join(OUT, pdf))
        sizes = [f'{p.rect.width/72:.3f}x{p.rect.height/72:.3f}in' for p in doc]
        print(key, "->", pdf, "| pages:", len(doc), sizes, "|", round(os.path.getsize(os.path.join(OUT, pdf))/1024), "KB")
        nb = os.path.join(OUT, pdf.replace("-v2-PRINT.pdf", "-v2-NO-BLEED-trim-size.pdf"))
        trim_pdf(os.path.join(OUT, pdf), nb, bleed)
        print("   trim-size:", os.path.basename(nb), [f"{p.rect.width/72:.3f}x{p.rect.height/72:.3f}in" for p in fitz.open(nb)])
        for p in previews(nb, os.path.join(OUT, png)): print("   preview (trim size):", os.path.basename(p))
