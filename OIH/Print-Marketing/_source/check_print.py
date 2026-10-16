#!/usr/bin/env python3
"""Pre-flight for the OIH print kit: sizes, fonts, compliance wording, outlines, image resolution."""
import glob, os, re, sys
import fitz
KIT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXPECT = {  # folder: (trim w, h in inches, needs brokerage wording)
    "01-Business-Card": (3.5, 2.0, True), "02-Tri-Fold-Brochure": (11.0, 8.5, True),
    "03-Home-Value-Postcard": (9.0, 6.0, True), "04-Thank-You-Card": (10.0, 7.0, True),
    "05-2027-Wall-Calendar": (8.5, 11.0, True), "06-2027-Fridge-Magnet": (4.25, 7.25, True),
    "10-Door-Hanger": (4.25, 11.0, True),
}
fails = 0
def bad(msg):
    global fails; fails += 1; print("  FAIL", msg)
for folder, (tw, th, need_brk) in EXPECT.items():
    for pdf in sorted(glob.glob(f"{KIT}/{folder}/*.pdf")):
        d = fitz.open(pdf); name = os.path.relpath(pdf, KIT)
        bleed = 0.125 if "PRINT-with-bleed" in pdf else 0.0
        for i, p in enumerate(d):
            w, h = p.rect.width / 72, p.rect.height / 72
            if abs(w - (tw + 2*bleed)) > 0.002 or abs(h - (th + 2*bleed)) > 0.002: bad(f"{name} p{i+1} size {w:.3f}x{h:.3f}")
        fonts = {f[3] for p in d for f in p.get_fonts(full=True)}
        types = {f[1] for p in d for f in p.get_fonts(full=True)}
        if any(not re.search(r"Inter", f) for f in fonts): bad(f"{name} non-Inter font(s): {sorted(fonts)}")
        if "Type3" in types: bad(f"{name} has Type 3 fonts")
        txt = " ".join(p.get_text() for p in d)
        if need_brk and "Royal LePage Team Realty, Brokerage" not in txt: bad(f"{name} missing brokerage name")
        if re.search(r"lorem|TODO|XXX|\{|\}", txt, re.I): bad(f"{name} placeholder text")
        # effective resolution of every placed image
        for pno, p in enumerate(d):
            for img in p.get_images(full=True):
                xref = img[0]; px_w, px_h = img[2], img[3]
                for r in p.get_image_rects(xref):
                    dpi = min(px_w / (r.width / 72), px_h / (r.height / 72))
                    if dpi < 300: bad(f"{name} p{pno+1} image at {dpi:.0f} dpi (<300)")
        print(f"  ok   {name:78s} {len(d):2d}p  fonts={','.join(sorted(t for t in types))}")
# gift tag (2 x 3.5) + imprints
for pdf in sorted(glob.glob(f"{KIT}/09-Welcome-Home-Gift/*gift-tag*.pdf")):
    d = fitz.open(pdf); txt = " ".join(p.get_text() for p in d)
    if "Royal LePage Team Realty, Brokerage" not in txt: bad(f"{pdf} missing brokerage")
    print(f"  ok   {os.path.relpath(pdf, KIT):78s} {len(d):2d}p")
for svg in sorted(glob.glob(f"{KIT}/0[789]-*/*.svg")):
    s = open(svg).read()
    if "<text" in s or "font-family" in s: bad(f"{svg} still contains live text (must be outlined)")
    print(f"  ok   {os.path.relpath(svg, KIT):78s} outlined vector, {s.count('<path')} paths")
print("\nPRE-FLIGHT:", "PASSED" if not fails else f"{fails} problem(s)")
sys.exit(1 if fails else 0)
