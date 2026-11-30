#!/usr/bin/env python3
"""NRGTech booth slide: ONE full-screen landscape slide (16:9) for the monitor at the booth.
   Writes an animated HTML page (open it fullscreen on the monitor) and a static 1920x1080 PNG.
   Usage: python3 build_slide.py"""
import os, re, shutil, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(HERE)
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TEAL, TEAL_INK, INDIGO, INK = "#4fa7b8", "#1f7d90", "#6b79d6", "#13131a"
W, H = 1920, 1080

SPOKES = [  # label, second line, which accent
    ("Website", "&amp; IDX search", TEAL),
    ("Custom CRM", "lead routing", INDIGO),
    ("MLS / DDF", "live local data", TEAL),
    ("Marketing", "ads &amp; social", INDIGO),
    ("Email &amp; SMS", "follow-up", TEAL),
    ("Analytics", "ROI by channel", INDIGO),
]

PILLARS = [
    ("Canadian by design",
     "Grounded in live local MLS&reg; data, with CASL and PIPEDA built in &mdash; not a generic chatbot."),
    ("It learns every night",
     "Checks its own accuracy against real market outcomes and recalibrates itself while you sleep."),
    ("It works your day with you",
     "Qualifies leads, values homes, drafts replies and reports what's actually working."),
]


def qr_svg(cls=""):
    raw = open(os.path.join(HERE, "assets/qr-site.svg")).read()
    size = int(re.search(r'width="(\d+)"', raw).group(1))
    path = re.search(r'<path[^>]*d="([^"]+)"', raw).group(1)
    return (f'<svg class="{cls}" viewBox="0 0 {size} {size}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">'
            f'<path stroke="#0a0a0c" stroke-width="1" fill="none" d="{path}"/></svg>')


def icon(height):
    return (f'<svg style="height:{height};width:auto" viewBox="11 9 44.5 48" xmlns="http://www.w3.org/2000/svg">'
            f'<line x1="18" y1="16" x2="48" y2="22" stroke="{INDIGO}" stroke-width="2.5"/>'
            f'<line x1="48" y1="22" x2="28" y2="50" stroke="{TEAL}" stroke-width="2.5"/>'
            f'<line x1="28" y1="50" x2="18" y2="16" stroke="{TEAL}" stroke-width="2.5"/>'
            f'<circle cx="18" cy="16" r="6" fill="{TEAL}"/><circle cx="48" cy="22" r="6.5" fill="{INDIGO}"/>'
            f'<circle cx="28" cy="50" r="6" fill="{TEAL}"/></svg>')


def hub_svg():
    import math
    """Six spokes feeding one hub. Pulses travel inward along each spoke, then the hub breathes."""
    cx, cy, r = 430, 300, 196
    pts, lines, dots, labels = [], [], [], []
    import math
    for i, (a, b, col) in enumerate(SPOKES):
        ang = math.radians(-90 + i * 60)
        x, y = cx + r * math.cos(ang) * 1.42, cy + r * math.sin(ang)
        pts.append((x, y, col))
        lines.append(
            f'<line class="spoke" x1="{x:.1f}" y1="{y:.1f}" x2="{cx}" y2="{cy}" stroke="{col}" '
            f'stroke-opacity=".30" stroke-width="2.5" stroke-linecap="round"/>')
        # a pulse that slides from the node into the hub
        lines.append(
            f'<circle class="pulse" r="7" fill="{col}" style="animation-delay:{i * 0.42:.2f}s">'
            f'<animateMotion dur="2.6s" repeatCount="indefinite" begin="{i * 0.42:.2f}s" '
            f'path="M {x:.1f} {y:.1f} L {cx} {cy}"/></circle>')
        dots.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="13" fill="#fff" stroke="{col}" stroke-width="3.5"/>')
        # labels sit radially OUTWARD from the hub, so a spoke line never crosses its own text
        ux, uy = x - cx, y - cy
        mag = math.hypot(ux, uy) or 1
        ux, uy = ux / mag, uy / mag
        if abs(ux) < 0.5:                      # top / bottom node
            tx, anchor = x, "middle"
            ty1 = y - 52 if uy < 0 else y + 54
            ty2 = ty1 + 26
        else:                                  # left / right node
            tx = x + ux * 32
            anchor = "end" if ux < 0 else "start"
            ty1, ty2 = y - 4, y + 22
        labels.append(
            f'<text x="{tx:.1f}" y="{ty1:.1f}" text-anchor="{anchor}" class="sp-h">{a}</text>'
            f'<text x="{tx:.1f}" y="{ty2:.1f}" text-anchor="{anchor}" class="sp-d">{b}</text>')
    return f"""<svg class="hub" viewBox="0 0 860 600" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="hubglow"><stop offset="0" stop-color="{TEAL}" stop-opacity=".22"/>
      <stop offset="1" stop-color="{TEAL}" stop-opacity="0"/></radialGradient>
    <linearGradient id="hubfill" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="{TEAL}"/><stop offset="1" stop-color="{INDIGO}"/></linearGradient>
  </defs>
  <circle cx="{cx}" cy="{cy}" r="250" fill="url(#hubglow)"/>
  {"".join(lines)}
  {"".join(dots)}
  <circle class="halo" cx="{cx}" cy="{cy}" r="104" fill="none" stroke="{TEAL}" stroke-opacity=".35" stroke-width="2"/>
  <circle cx="{cx}" cy="{cy}" r="88" fill="url(#hubfill)"/>
  <text x="{cx}" y="{cy - 12}" text-anchor="middle" class="hub-h">NRG AI</text>
  <text x="{cx}" y="{cy + 20}" text-anchor="middle" class="hub-d">your agent</text>
  {"".join(labels)}
</svg>"""


def page_html(animated=True):
    pillars = "".join(
        f'<div class="pil"><div class="pil-n">{i + 1}</div><div><b>{h}</b><p>{d}</p></div></div>'
        for i, (h, d) in enumerate(PILLARS))
    anim_css = """
.pulse{opacity:.95}
.halo{animation:breathe 2.6s ease-in-out infinite}
@keyframes breathe{0%,100%{r:104;stroke-opacity:.35}50%{r:118;stroke-opacity:.08}}
.spoke{animation:flicker 2.6s ease-in-out infinite}
@keyframes flicker{0%,100%{stroke-opacity:.22}50%{stroke-opacity:.46}}
.bg-glow{animation:drift 18s ease-in-out infinite alternate}
@keyframes drift{0%{transform:translate(0,0) scale(1)}100%{transform:translate(-2.5%,2%) scale(1.07)}}
""" if animated else """
.pulse{display:none}
"""
    return f"""<!doctype html><html><head><meta charset="utf-8"><title>NRGTech — booth slide</title>
<style>
@import url('fonts/fonts.css');
*{{margin:0;padding:0;box-sizing:border-box}}
:root{{--teal:{TEAL};--teal-ink:{TEAL_INK};--indigo:{INDIGO};--ink:{INK};--mid:#4c4c58;--soft:#7c7c88;
 --sans:'Inter',-apple-system,Arial,sans-serif;--mono:'IBM Plex Mono',monospace}}
html,body{{width:100%;height:100%;overflow:hidden;background:#f6f7f9}}
body{{font-family:var(--sans);color:var(--ink);-webkit-font-smoothing:antialiased}}
.slide{{position:relative;width:100vw;height:100vh;
 /* keeps the 16:9 composition intact on any monitor */
 container-type:size}}
.bg-glow{{position:absolute;inset:-10%;background:
 radial-gradient(ellipse 50% 60% at 12% 10%, rgba(79,167,184,.20), rgba(0,0,0,0) 62%),
 radial-gradient(ellipse 45% 55% at 88% 88%, rgba(107,121,214,.17), rgba(0,0,0,0) 62%),
 radial-gradient(ellipse 40% 45% at 72% 16%, rgba(79,167,184,.10), rgba(0,0,0,0) 62%)}}
.inner{{position:absolute;inset:0;padding:3.0vh 3.1vw 2.6vh;display:flex;flex-direction:column}}
.top{{display:flex;align-items:center;justify-content:space-between}}
.lock{{display:flex;align-items:center;gap:.75vw}}
.lock img{{height:3.0vh}}
.kicker{{font-family:var(--mono);font-weight:600;font-size:1.45vh;letter-spacing:.22em;text-transform:uppercase;
 color:var(--teal-ink)}}
.mid{{flex:1;display:flex;align-items:center;gap:2.4vw;padding-top:1.0vh}}
.left{{flex:1.02;min-width:0}}
h1{{font-size:6.2vh;font-weight:800;letter-spacing:-.035em;line-height:1.02}}
h1 em{{font-style:normal;color:var(--teal-ink)}}
h1 .strike{{color:var(--soft);font-weight:700}}
.lede{{margin-top:2.0vh;font-size:2.45vh;line-height:1.42;color:var(--mid);font-weight:500;max-width:30ch}}
.lede b{{color:var(--ink);font-weight:700}}
.pils{{margin-top:2.6vh;display:flex;flex-direction:column;gap:1.5vh}}
.pil{{display:flex;gap:1.0vw;align-items:flex-start}}
.pil-n{{flex:none;width:3.3vh;height:3.3vh;border-radius:50%;background:rgba(79,167,184,.14);
 border:1px solid rgba(79,167,184,.45);color:var(--teal-ink);font-family:var(--mono);font-weight:600;
 font-size:1.5vh;display:flex;align-items:center;justify-content:center;margin-top:.25vh}}
.pil b{{display:block;font-size:2.15vh;font-weight:700;letter-spacing:-.015em}}
.pil p{{font-size:1.85vh;line-height:1.38;color:var(--soft);margin-top:.35vh;max-width:46ch}}
.right{{flex:1.28;display:flex;align-items:center;justify-content:center;min-width:0}}
.hub{{width:100%;height:auto;max-height:70vh;overflow:visible}}
.hub-h{{font-family:var(--sans);font-size:30px;font-weight:800;fill:#fff;letter-spacing:-.02em}}
.hub-d{{font-family:var(--mono);font-size:16px;font-weight:500;fill:rgba(255,255,255,.85);letter-spacing:.1em}}
.sp-h{{font-family:var(--sans);font-size:23px;font-weight:700;fill:{INK};letter-spacing:-.01em}}
.sp-d{{font-family:var(--sans);font-size:18px;font-weight:500;fill:{'#7c7c88'}}}
.bot{{display:flex;align-items:flex-end;justify-content:space-between;gap:2vw;
 border-top:1px solid rgba(0,0,0,.09);padding-top:1.8vh}}
.claim{{font-size:2.5vh;font-weight:700;letter-spacing:-.02em;line-height:1.3;max-width:62ch}}
.claim span{{color:var(--teal-ink)}}
.qr{{display:flex;align-items:center;gap:1.1vw;flex:none}}
.qr-cap{{text-align:right}}
.qr-cap b{{display:block;font-size:2.0vh;font-weight:700;letter-spacing:-.01em}}
.qr-cap span{{display:block;font-family:var(--mono);font-size:1.6vh;font-weight:500;color:var(--teal-ink);
 letter-spacing:.08em;margin-top:.3vh}}
.qr svg{{width:12.4vh;height:12.4vh;background:#fff;padding:.9vh;border-radius:1.1vh;
 box-shadow:0 2px 14px rgba(0,0,0,.10)}}
{anim_css}
</style></head><body>
<div class="slide">
  <div class="bg-glow"></div>
  <div class="inner">
    <div class="top">
      <div class="lock">{icon("3.0vh")}<img src="assets/wordmark-teal-hires.png"></div>
      <div class="kicker">Real Estate's Digital Foundation</div>
    </div>

    <div class="mid">
      <div class="left">
        <h1><span class="strike">Not just a website.</span><br>Your own <em>AI agent</em><br>for Canadian<br>real estate.</h1>
        <div class="lede">One agent that <b>connects everything you run</b> &mdash; and keeps getting better at it.</div>
        <div class="pils">{pillars}</div>
      </div>
      <div class="right">{hub_svg()}</div>
    </div>

    <div class="bot">
      <div class="claim">Anyone can build you a website.<br><span>We build the agent that runs everything behind it.</span></div>
      <div class="qr">
        <div class="qr-cap"><b>See it for yourself</b><span>nrgtech.ca</span></div>
        {qr_svg()}
      </div>
    </div>
  </div>
</div>
</body></html>"""


if __name__ == "__main__":
    live = os.path.join(OUT, "NRGTech-booth-slide.html")
    open(os.path.join(HERE, "slide.html"), "w", encoding="utf-8").write(page_html(True))
    open(live, "w", encoding="utf-8").write(page_html(True))
    # the live copy needs its assets beside it
    for sub in ("assets", "fonts"):
        dst = os.path.join(OUT, sub)
        if os.path.isdir(dst):
            shutil.rmtree(dst)
        shutil.copytree(os.path.join(HERE, sub), dst)

    still = os.path.join(HERE, "slide-still.html")
    open(still, "w", encoding="utf-8").write(page_html(False))
    png = os.path.join(OUT, "NRGTech-booth-slide-1920x1080.png")
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars",
                    "--allow-file-access-from-files", "--force-device-scale-factor=1",
                    f"--window-size={W},{H}", "--virtual-time-budget=6000",
                    f"--screenshot={png}", "file://" + still],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print("built -> NRGTech-booth-slide.html (animated, open fullscreen)")
    print("built -> NRGTech-booth-slide-1920x1080.png", round(os.path.getsize(png) / 1024), "KB")
