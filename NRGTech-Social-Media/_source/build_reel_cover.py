#!/usr/bin/env python3
"""NRGTech Instagram Reel cover, 1080x1920 (9:16), light theme matching the booth monitor slide.
   Also writes the 1080x1080 centre crop, which is what the profile grid shows.
   Usage: python3 build_reel_cover.py        (outputs to ../Reel-Covers/)"""
import math, os, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "Reel-Covers")
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TEAL, TEAL_INK, INDIGO, INK = "#4fa7b8", "#1f7d90", "#6b79d6", "#13131a"
W, H = 1080, 1920

EVENT = "Ottawa Real Estate Show 2026"
BOOTH = "Booth 26"
SPOKES = ["Website", "CRM", "MLS / DDF", "Marketing", "Email", "Analytics"]


def icon(height):
    return (f'<svg style="height:{height};width:auto" viewBox="11 9 44.5 48" xmlns="http://www.w3.org/2000/svg">'
            f'<line x1="18" y1="16" x2="48" y2="22" stroke="{INDIGO}" stroke-width="2.5"/>'
            f'<line x1="48" y1="22" x2="28" y2="50" stroke="{TEAL}" stroke-width="2.5"/>'
            f'<line x1="28" y1="50" x2="18" y2="16" stroke="{TEAL}" stroke-width="2.5"/>'
            f'<circle cx="18" cy="16" r="6" fill="{TEAL}"/><circle cx="48" cy="22" r="6.5" fill="{INDIGO}"/>'
            f'<circle cx="28" cy="50" r="6" fill="{TEAL}"/></svg>')


def hub(size=560):
    """Same hub-and-spokes motif as the booth slide, label-free so it reads at thumbnail size."""
    c, r = size / 2, size * 0.345
    parts = [f'<svg class="hub" viewBox="0 0 {size} {size}" xmlns="http://www.w3.org/2000/svg">',
             f'<defs><radialGradient id="g"><stop offset="0" stop-color="{TEAL}" stop-opacity=".20"/>'
             f'<stop offset="1" stop-color="{TEAL}" stop-opacity="0"/></radialGradient>'
             f'<linearGradient id="f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{TEAL}"/>'
             f'<stop offset="1" stop-color="{INDIGO}"/></linearGradient></defs>',
             f'<circle cx="{c}" cy="{c}" r="{size*0.46:.0f}" fill="url(#g)"/>']
    nodes = []
    for i in range(6):
        a = math.radians(-90 + i * 60)
        x, y = c + r * math.cos(a), c + r * math.sin(a)
        nodes.append((x, y, TEAL if i % 2 == 0 else INDIGO))
        parts.append(f'<line x1="{x:.1f}" y1="{y:.1f}" x2="{c}" y2="{c}" stroke="{nodes[-1][2]}" '
                     f'stroke-opacity=".34" stroke-width="3" stroke-linecap="round"/>')
    for x, y, col in nodes:
        parts.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="15" fill="#fff" stroke="{col}" stroke-width="4"/>')
    parts.append(f'<circle cx="{c}" cy="{c}" r="{size*0.175:.0f}" fill="none" stroke="{TEAL}" '
                 f'stroke-opacity=".35" stroke-width="2.5"/>')
    parts.append(f'<circle cx="{c}" cy="{c}" r="{size*0.148:.0f}" fill="url(#f)"/>')
    parts.append(f'<text x="{c}" y="{c + 11:.0f}" text-anchor="middle" class="hub-t">NRG AI</text>')
    return "".join(parts) + "</svg>"


def page_html(crop=False):
    """crop=True renders only the centre 1080x1080 square, i.e. what the grid thumbnail shows."""
    chips = "".join(f"<span>{s}</span>" for s in SPOKES)
    return f"""<!doctype html><html><head><meta charset="utf-8">
<style>
@import url('fonts/fonts.css');
*{{margin:0;padding:0;box-sizing:border-box}}
:root{{--teal:{TEAL};--teal-ink:{TEAL_INK};--indigo:{INDIGO};--ink:{INK};--mid:#4c4c58;--soft:#7c7c88;
 --sans:'Inter',Arial,sans-serif;--mono:'IBM Plex Mono',monospace}}
html,body{{width:{W}px;height:{1080 if crop else H}px;overflow:hidden;background:#f6f7f9}}
body{{font-family:var(--sans);color:var(--ink);-webkit-font-smoothing:antialiased}}
.frame{{position:relative;width:{W}px;height:{H}px;{'margin-top:-420px;' if crop else ''}}}
.glow{{position:absolute;inset:0;background:
 radial-gradient(ellipse 70% 32% at 16% 12%, rgba(79,167,184,.26), rgba(0,0,0,0) 62%),
 radial-gradient(ellipse 65% 30% at 88% 86%, rgba(107,121,214,.22), rgba(0,0,0,0) 62%),
 radial-gradient(ellipse 60% 26% at 76% 34%, rgba(79,167,184,.12), rgba(0,0,0,0) 62%)}}
.inner{{position:absolute;inset:0;padding:96px 84px 150px;display:flex;flex-direction:column;align-items:center}}
.lock{{display:flex;align-items:center;gap:18px;height:60px}}
.lock img{{height:52px}}
/* everything below sits inside the centre square the grid crops to (y 420-1500) */
.core{{position:absolute;left:0;right:0;top:420px;height:1080px;padding:0 84px;
 display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}}
.eyebrow{{display:inline-flex;align-items:center;gap:14px;font-family:var(--mono);font-weight:600;font-size:23px;
 letter-spacing:.2em;text-transform:uppercase;color:var(--teal-ink);
 border:2px solid rgba(79,167,184,.45);background:rgba(79,167,184,.10);border-radius:999px;padding:14px 30px}}
h1{{margin-top:36px;font-size:132px;font-weight:800;letter-spacing:-.04em;line-height:.98}}
h1 em{{font-style:normal;color:var(--teal-ink)}}
.sub{{margin-top:28px;font-size:36px;line-height:1.33;color:var(--mid);font-weight:500;max-width:17ch}}
.hub{{flex:none;width:460px;height:460px;margin-top:30px}}
.hub-t{{font-family:var(--sans);font-size:44px;font-weight:800;fill:#fff;letter-spacing:-.02em}}
.chips{{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin-top:30px;max-width:780px}}
.chips span{{font-family:var(--mono);font-size:21px;font-weight:500;letter-spacing:.09em;text-transform:uppercase;
 color:var(--soft);border:1.5px solid rgba(0,0,0,.10);border-radius:999px;padding:9px 20px;background:rgba(255,255,255,.6)}}
.foot{{position:absolute;left:0;right:0;bottom:250px;text-align:center}}
.foot b{{display:block;font-size:34px;font-weight:700;letter-spacing:-.015em}}
.foot span{{display:block;font-family:var(--mono);font-size:26px;font-weight:500;letter-spacing:.1em;
 color:var(--teal-ink);margin-top:10px}}
</style></head><body>
<div class="frame">
  <div class="glow"></div>
  <div class="inner"><div class="lock">{icon("52px")}<img src="assets/wordmark-teal-hires.png"></div></div>
  <div class="core">
    <div class="eyebrow">{EVENT} &middot; {BOOTH}</div>
    <h1>Inside<br>our <em>booth</em>.</h1>
    <div class="sub">Come and see the AI agent built for Canadian real estate.</div>
    {hub(560)}
  </div>
  <div class="foot"><b>Real Estate's Digital Foundation</b><span>nrgtech.ca</span></div>
</div>
</body></html>"""


def shoot(html_name, png_name, w, h):
    src = os.path.join(HERE, html_name)
    out = os.path.join(OUT, png_name)
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars",
                    "--allow-file-access-from-files", "--force-device-scale-factor=1",
                    f"--window-size={w},{h}", "--virtual-time-budget=5000",
                    f"--screenshot={out}", "file://" + src],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print("built ->", png_name, round(os.path.getsize(out) / 1024), "KB")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    open(os.path.join(HERE, "reel-cover.html"), "w", encoding="utf-8").write(page_html(False))
    open(os.path.join(HERE, "reel-cover-crop.html"), "w", encoding="utf-8").write(page_html(True))
    shoot("reel-cover.html", "NRGTech-reel-cover-1080x1920.png", W, H)
    shoot("reel-cover-crop.html", "NRGTech-reel-cover-grid-crop-1080x1080.png", W, 1080)
