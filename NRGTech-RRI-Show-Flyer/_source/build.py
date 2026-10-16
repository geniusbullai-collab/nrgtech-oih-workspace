#!/usr/bin/env python3
"""NRGTech RRI show flyer: 5.5in x 8.5in (half-letter), double-sided, +0.125in bleed.
   Usage: python3 build.py"""
import math, os, re, subprocess
import fitz  # PyMuPDF

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(HERE)
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TEAL, INDIGO = "#4fa7b8", "#7c8ce0"

def icon_svg(height="1em", cls=""):
    return (f'<svg class="{cls}" style="height:{height};width:auto" viewBox="11 9 44.5 48" xmlns="http://www.w3.org/2000/svg">'
            f'<line x1="18" y1="16" x2="48" y2="22" stroke="{INDIGO}" stroke-width="2.5"/>'
            f'<line x1="48" y1="22" x2="28" y2="50" stroke="{TEAL}" stroke-width="2.5"/>'
            f'<line x1="28" y1="50" x2="18" y2="16" stroke="{TEAL}" stroke-width="2.5"/>'
            f'<circle cx="18" cy="16" r="6" fill="{TEAL}"/><circle cx="48" cy="22" r="6.5" fill="{INDIGO}"/>'
            f'<circle cx="28" cy="50" r="6" fill="{TEAL}"/></svg>')

def lockup(h_in, cls=""):
    return (f'<div class="{cls}" style="display:flex;align-items:center;gap:{h_in*0.42:.3f}in;height:{h_in:.3f}in">'
            f'{icon_svg(f"{h_in:.3f}in")}'
            f'<img class="wordmark" src="assets/wordmark-teal-hires.png" style="height:{h_in:.3f}in"></div>')

def qr_svg(cls=""):
    raw = open(os.path.join(HERE, "assets/qr-rri-flyer.svg")).read()
    size = int(re.search(r'width="(\d+)"', raw).group(1))
    path = re.search(r'<path[^>]*d="([^"]+)"', raw).group(1)
    return (f'<svg class="{cls}" viewBox="0 0 {size} {size}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">'
            f'<path stroke="#0a0a0c" stroke-width="1" fill="none" d="{path}"/></svg>')

def bg_network_fixed(pts, w, h, dot, stroke):
    s = [f'<svg viewBox="0 0 {w} {h}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">']
    for i, (x, y) in enumerate(pts):
        near = sorted(pts, key=lambda p: (p[0]-x)**2 + (p[1]-y)**2)[1:3]
        for (x2, y2) in near:
            s.append(f'<line x1="{x}" y1="{y}" x2="{x2}" y2="{y2}" stroke="{TEAL if i%2==0 else INDIGO}" stroke-opacity=".28" stroke-width="{stroke}"/>')
    for i, (x, y) in enumerate(pts):
        s.append(f'<circle cx="{x}" cy="{y}" r="{dot}" fill="{TEAL if i%2==0 else INDIGO}" fill-opacity=".6"/>')
    s.append('</svg>')
    return "".join(s)

NET_FRONT = [(28,20),(60,55),(100,30),(140,60),(175,25),(35,105),(80,130),(130,100)]
NET_BACK  = [(30,30),(70,15),(120,45),(160,20),(45,110),(90,135),(150,115)]

TOKENS = {
    "LOCKUP:0.34": lambda: lockup(0.34),
    "LOCKUP:0.24": lambda: lockup(0.24),
    "QR": lambda: qr_svg(),
    "NET_FRONT": lambda: bg_network_fixed(NET_FRONT, 187.5, 287.5, 1.6, 0.4),
    "NET_BACK": lambda: bg_network_fixed(NET_BACK, 187.5, 287.5, 1.6, 0.4),
}

def render_template(name):
    src = open(os.path.join(HERE, f"{name}.tpl.html"), encoding="utf-8").read()
    def sub(m):
        tok = m.group(1)
        if tok in TOKENS: return TOKENS[tok]()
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

def trim_pdf(pdf_path, out_path, bleed_in):
    doc = fitz.open(pdf_path); b = bleed_in * 72
    for page in doc:
        r = page.rect
        box = fitz.Rect(r.x0 + b, r.y0 + b, r.x1 - b, r.y1 - b)
        page.set_cropbox(box); page.set_mediabox(box)
    doc.save(out_path, garbage=3, deflate=True); doc.close()

PDF = "NRGTech-rri-show-flyer-5.5x8.5-PRINT.pdf"
NOBLEED = "NRGTech-rri-show-flyer-5.5x8.5-NO-BLEED-trim-size.pdf"
BLEED_IN = 0.125

if __name__ == "__main__":
    h = render_template("flyer")
    pdf = os.path.join(OUT, PDF)
    to_pdf(h, pdf)
    doc = fitz.open(pdf)
    sizes = [f'{p.rect.width/72:.3f}x{p.rect.height/72:.3f}in' for p in doc]
    print("built ->", PDF, "| pages:", len(doc), sizes, "|", round(os.path.getsize(pdf)/1024), "KB")
    nb = os.path.join(OUT, NOBLEED)
    trim_pdf(pdf, nb, BLEED_IN)
    print("trim-size:", NOBLEED, [f"{p.rect.width/72:.3f}x{p.rect.height/72:.3f}in" for p in fitz.open(nb)])
    for p in previews(nb, os.path.join(OUT, "preview-flyer")):
        print("preview (trim size):", os.path.basename(p))
