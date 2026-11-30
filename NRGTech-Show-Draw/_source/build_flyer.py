#!/usr/bin/env python3
"""NRGTech prize-draw flyer: A4 LANDSCAPE (11.693in x 8.268in), single sided, +0.125in bleed.
   Ottawa Real Estate Show, October 22 2026, NRGTech booth 26.  Usage: python3 build_flyer.py"""
import os, re, subprocess
import fitz  # PyMuPDF

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(HERE)
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TEAL, INDIGO = "#4fa7b8", "#7c8ce0"

EVENT = "Ottawa Real Estate Show"
DATE = "October 22, 2026"
BOOTH = "26"
ENTRY_URL = "nrgtech.ca/draw"
BLEED_IN = 0.125
W_IN, H_IN = 11.693, 8.268          # A4 landscape trim
PDF = "NRGTech-draw-flyer-A4-landscape-PRINT.pdf"
NOBLEED = "NRGTech-draw-flyer-A4-landscape-NO-BLEED-trim-size.pdf"


def icon_svg(height):
    return (f'<svg style="height:{height};width:auto" viewBox="11 9 44.5 48" xmlns="http://www.w3.org/2000/svg">'
            f'<line x1="18" y1="16" x2="48" y2="22" stroke="{INDIGO}" stroke-width="2.5"/>'
            f'<line x1="48" y1="22" x2="28" y2="50" stroke="{TEAL}" stroke-width="2.5"/>'
            f'<line x1="28" y1="50" x2="18" y2="16" stroke="{TEAL}" stroke-width="2.5"/>'
            f'<circle cx="18" cy="16" r="6" fill="{TEAL}"/><circle cx="48" cy="22" r="6.5" fill="{INDIGO}"/>'
            f'<circle cx="28" cy="50" r="6" fill="{TEAL}"/></svg>')


def lockup(h_in):
    return (f'<div style="display:flex;align-items:center;gap:{h_in*0.42:.3f}in;height:{h_in:.3f}in">'
            f'{icon_svg(f"{h_in:.3f}in")}'
            f'<img src="assets/wordmark-teal-hires.png" style="height:{h_in:.3f}in"></div>')


def qr_svg():
    raw = open(os.path.join(HERE, "assets/qr-draw.svg")).read()
    size = int(re.search(r'width="(\d+)"', raw).group(1))
    path = re.search(r'<path[^>]*d="([^"]+)"', raw).group(1)
    return (f'<svg viewBox="0 0 {size} {size}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">'
            f'<path stroke="#0a0a0c" stroke-width="1" fill="none" d="{path}"/></svg>')


# fixed node field, drawn in page coordinates (percent of the bleed page)
NET = [(4, 12), (16, 4), (13, 30), (27, 18), (3, 46), (18, 55), (31, 44), (9, 72), (24, 83),
       (36, 68), (47, 88), (58, 72), (71, 90), (84, 80), (95, 92), (90, 58), (97, 30), (86, 16), (72, 6)]


def network():
    s = ['<svg class="net" viewBox="0 0 100 100" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">']
    for i, (x, y) in enumerate(NET):
        for (x2, y2) in sorted(NET, key=lambda p: (p[0] - x) ** 2 + ((p[1] - y) * .7) ** 2)[1:3]:
            s.append(f'<line x1="{x}" y1="{y}" x2="{x2}" y2="{y2}" stroke="{TEAL if i % 2 == 0 else INDIGO}"'
                     f' stroke-opacity=".30" stroke-width="0.09" vector-effect="non-scaling-stroke"/>')
    for i, (x, y) in enumerate(NET):
        s.append(f'<circle cx="{x}" cy="{y}" r="0.45" fill="{TEAL if i % 2 == 0 else INDIGO}" fill-opacity=".65"/>')
    return "".join(s) + "</svg>"


PACKAGE = "Agent Essentials"
INCLUDES = [("Custom website, designed and built", "Your brand, your pages, fast on every phone."),
            ("IDX / MLS&reg; listing search", "Live listings running on your own site."),
            ("CASL-compliant lead forms", "Consent captured properly, right at the source."),
            ("CRM set up and configured", "Built around how you actually work."),
            ("Automated email + SMS follow-up", "Nurture sequences, so no lead goes cold."),
            ("Managed hosting &amp; monitoring", "Security patching and health checks included."),
            ("Content &amp; data updates", "Two hours of changes every month."),
            ("Technical support", "A real team to email when something matters.")]


def page_html():
    pw, ph = W_IN + 2 * BLEED_IN, H_IN + 2 * BLEED_IN
    items = "".join(
        f'<li><span class="n">{i+1}</span><div><b>{t}</b><i>{d}</i></div></li>'
        for i, (t, d) in enumerate(INCLUDES))
    return f"""<!doctype html><html><head><meta charset="utf-8">
<style>
@import url('fonts/fonts.css');
@page {{ size: {pw:.3f}in {ph:.3f}in; margin: 0; }}
*{{margin:0;padding:0;box-sizing:border-box}}
:root{{--teal:{TEAL};--indigo:{INDIGO};--text:#f5f5f7;--text2:#c4c4c8;--muted:#9a9aa0;
 --sans:'Inter',Arial,sans-serif;--mono:'IBM Plex Mono',monospace}}
html,body{{width:{pw:.3f}in;height:{ph:.3f}in}}
body{{font-family:var(--sans);color:var(--text);background:#000;
 -webkit-print-color-adjust:exact;print-color-adjust:exact;position:relative;overflow:hidden}}
.bg{{position:absolute;inset:0;background:
 radial-gradient(ellipse 6.5in 5in at 14% 8%, rgba(79,167,184,.30), rgba(0,0,0,0) 70%),
 radial-gradient(ellipse 6in 5in at 92% 92%, rgba(124,140,224,.26), rgba(0,0,0,0) 70%),
 radial-gradient(ellipse 5in 4in at 72% 18%, rgba(79,167,184,.10), rgba(0,0,0,0) 70%), #000}}
.net{{position:absolute;inset:0;width:100%;height:100%;opacity:.5}}
.safe{{position:absolute;left:{BLEED_IN+0.42:.3f}in;top:{BLEED_IN+0.40:.3f}in;
 width:{W_IN-0.84:.3f}in;height:{H_IN-0.80:.3f}in;display:flex;flex-direction:column}}
.top{{display:flex;align-items:center;justify-content:space-between}}
.ev{{font-family:var(--mono);font-weight:600;font-size:11.5pt;letter-spacing:.14em;text-transform:uppercase;
 color:var(--text2);text-align:right;line-height:1.5}}
.ev b{{color:var(--teal);font-weight:600}}
.main{{flex:1;display:flex;gap:.58in;align-items:flex-start;padding-top:.06in}}
.l{{flex:1;min-width:0}}
.kicker{{display:inline-block;font-family:var(--mono);font-weight:600;font-size:12pt;letter-spacing:.2em;
 text-transform:uppercase;color:var(--teal);border:1.5px solid rgba(79,167,184,.55);
 border-radius:999px;padding:.09in .26in;background:rgba(79,167,184,.10)}}
h1{{margin-top:.13in;font-size:40pt;font-weight:800;letter-spacing:-.035em;line-height:1.0}}
h1 em{{font-style:normal;color:var(--teal)}}
.sub{{margin-top:.12in;font-size:12.5pt;line-height:1.34;color:var(--text2);max-width:5.9in;font-weight:500}}
.sub b{{color:var(--text);font-weight:700}}
.pkg{{margin-top:.17in;display:flex;align-items:baseline;gap:.14in}}
.pkg .nm{{font-size:15pt;font-weight:800;letter-spacing:-.01em;color:var(--text)}}
.pkg .ln{{flex:1;height:1px;background:rgba(255,255,255,.16)}}
.pkg .cnt{{font-family:var(--mono);font-weight:600;font-size:9.5pt;letter-spacing:.14em;
 text-transform:uppercase;color:var(--teal)}}
ul{{list-style:none;margin-top:.12in;display:grid;grid-template-columns:1fr 1fr;gap:.105in .28in;max-width:6.5in}}
li{{display:flex;gap:.12in;align-items:flex-start}}
.n{{flex:none;width:.235in;height:.235in;border-radius:50%;background:rgba(79,167,184,.16);
 border:1px solid rgba(79,167,184,.5);color:var(--teal);font-family:var(--mono);font-weight:600;
 font-size:7.5pt;display:flex;align-items:center;justify-content:center;margin-top:.025in}}
li b{{display:block;font-size:10.5pt;font-weight:700;letter-spacing:-.01em;line-height:1.2}}
li i{{display:block;font-style:normal;font-size:8.4pt;color:var(--muted);line-height:1.28;margin-top:.015in}}
.r{{flex:none;width:3.55in;display:flex;flex-direction:column;align-items:center;padding-top:.30in}}
.card{{width:100%;background:#fff;border-radius:.26in;padding:.30in .30in .22in;
 display:flex;flex-direction:column;align-items:center}}
.card svg{{width:2.55in;height:2.55in;display:block}}
.card .cap{{margin-top:.17in;font-family:var(--mono);font-weight:600;font-size:13pt;letter-spacing:.16em;
 color:#0a0a0c;text-transform:uppercase}}
.card .url{{margin-top:.07in;font-size:11.5pt;font-weight:600;color:#44444a}}
.rnote{{margin-top:.17in;font-size:11pt;line-height:1.35;color:var(--text2);text-align:center;font-weight:500}}
.rnote b{{color:var(--text);font-weight:700}}
.bot{{border-top:1px solid rgba(255,255,255,.14);padding-top:.13in;display:flex;
 align-items:flex-end;justify-content:space-between;gap:.5in}}
.fine{{font-size:7.3pt;line-height:1.40;color:#86868b;max-width:8.45in}}
.pitch{{font-family:var(--mono);font-weight:500;font-size:10pt;letter-spacing:.13em;text-transform:uppercase;
 color:var(--text2);white-space:nowrap;text-align:right}}
.pitch b{{display:block;font-family:var(--sans);font-weight:700;font-size:12.5pt;letter-spacing:-.01em;
 text-transform:none;color:var(--text);margin-bottom:.04in}}
</style></head><body>
<div class="bg"></div>{network()}
<div class="safe">
  <div class="top">{lockup(0.40)}
    <div class="ev">{EVENT} &middot; {DATE}<br><b>NRGTech &middot; Booth {BOOTH}</b></div>
  </div>
  <div class="main">
    <div class="l">
      <div class="kicker">Show draw &middot; free to enter</div>
      <h1>Win your whole<br>online <em>presence</em>.</h1>
      <div class="sub">Scan, enter your email, and you're in. One winner takes the complete
        <b>{PACKAGE}</b> package &mdash; built, launched and looked after, free.</div>
      <div class="pkg"><span class="nm">{PACKAGE}</span><span class="ln"></span>
        <span class="cnt">What the winner gets</span></div>
      <ul>{items}</ul>
    </div>
    <div class="r">
      <div class="card">{qr_svg()}<div class="cap">Scan to enter</div><div class="url">{ENTRY_URL}</div></div>
      <div class="rnote">Takes 20 seconds.<br><b>Email required &mdash; everything else is optional.</b></div>
    </div>
  </div>
  <div class="bot">
    <div class="fine">Open to all {EVENT} attendees, 19+. One entry per person; a valid email address is
      required to enter and to be contacted if you win. Entries close when the show closes on {DATE}. One
      winner is drawn at random on October 23, 2026 and notified by email within two business days; if we
      don't hear back within 7 days, we draw again. The prize is NRGTech's {PACKAGE} package: the full build
      and setup of everything listed above, plus the first three months of managed hosting, monitoring,
      content and data updates and support &mdash; after which those continue at NRGTech's standard monthly
      rate and can be cancelled at any time. Third-party costs are not included and are billed at cost with
      no markup: MLS&reg; board feed fees, domain registration, and CRM platform fees. Anything outside the
      package is quoted separately. No cash value and no substitutions. The winner starts with a free NRG AI
      assessment so we can scope the build. No purchase necessary. We use your details only to run this draw
      and to contact you about NRGTech, and you can unsubscribe at any time &mdash; see nrgtech.ca/privacy.</div>
    <div class="pitch"><b>Real Estate's Digital Foundation</b>
      Website &middot; CRM &middot; MLS/DDF &middot; Marketing &middot; AI &middot; nrgtech.ca</div>
  </div>
</div></body></html>"""


def to_pdf(html_path, pdf_path):
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
                    "--allow-file-access-from-files", "--run-all-compositor-stages-before-draw",
                    "--virtual-time-budget=15000", f"--print-to-pdf={pdf_path}", "file://" + html_path],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def trim_pdf(src, dst, bleed_in):
    doc = fitz.open(src); b = bleed_in * 72
    for page in doc:
        r = page.rect
        box = fitz.Rect(r.x0 + b, r.y0 + b, r.x1 - b, r.y1 - b)
        page.set_cropbox(box); page.set_mediabox(box)
    doc.save(dst, garbage=3, deflate=True); doc.close()


def preview(pdf, png, max_px=2400):
    doc = fitz.open(pdf); page = doc[0]
    z = min(4.0, max_px / max(page.rect.width, page.rect.height))
    page.get_pixmap(matrix=fitz.Matrix(z, z), alpha=False).save(png)


if __name__ == "__main__":
    html = os.path.join(HERE, "flyer.html")
    open(html, "w", encoding="utf-8").write(page_html())
    pdf = os.path.join(OUT, PDF)
    to_pdf(html, pdf)
    doc = fitz.open(pdf)
    print("built ->", PDF, "| pages:", len(doc),
          [f"{p.rect.width/72:.3f}x{p.rect.height/72:.3f}in" for p in doc], "|",
          round(os.path.getsize(pdf) / 1024), "KB")
    nb = os.path.join(OUT, NOBLEED)
    trim_pdf(pdf, nb, BLEED_IN)
    print("trim-size ->", NOBLEED, [f"{p.rect.width/72:.3f}x{p.rect.height/72:.3f}in" for p in fitz.open(nb)])
    preview(nb, os.path.join(OUT, "preview-draw-flyer.png"))
    print("preview -> preview-draw-flyer.png")
