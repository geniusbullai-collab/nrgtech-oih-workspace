#!/usr/bin/env python3
"""Builds NRGTech social images (profile icon + LinkedIn covers) with headless Chrome.
Usage: python3 build.py   -> writes PNGs into ../"""
import math, os, random, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.dirname(HERE)
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TEAL, INDIGO = "#4fa7b8", "#7c8ce0"
FONTS = "".join(f"@font-face{{font-family:Inter;font-weight:{w};src:url('Inter-{w}.ttf')}}" for w in (400,500,600,700,800))

def icon(extra=""):
    return (f'<svg {extra} viewBox="11 9 44.5 48" xmlns="http://www.w3.org/2000/svg">'
        f'<line x1="18" y1="16" x2="48" y2="22" stroke="{INDIGO}" stroke-width="2.5" stroke-linecap="round"/>'
        f'<line x1="48" y1="22" x2="28" y2="50" stroke="{TEAL}" stroke-width="2.5" stroke-linecap="round"/>'
        f'<line x1="28" y1="50" x2="18" y2="16" stroke="{TEAL}" stroke-width="2.5" stroke-linecap="round"/>'
        f'<circle cx="18" cy="16" r="6" fill="{TEAL}"/><circle cx="48" cy="22" r="6.5" fill="{INDIGO}"/>'
        f'<circle cx="28" cy="50" r="6" fill="{TEAL}"/></svg>')

def profile(bg, glow):
    # icon's visual centre (node centroid ~31.3,29.3) sits on the canvas centre
    return f"""<!doctype html><html><head><style>*{{margin:0}}html,body{{width:1080px;height:1080px;overflow:hidden;background:{bg}}}
.g{{position:absolute;left:0;top:0;width:1080px;height:1080px;background:{glow}}}
svg{{position:absolute;height:560px;left:calc(540px - (31.3 - 11) / 44.5 * 519px);top:calc(540px - (29.3 - 9) / 48 * 560px)}}
</style></head><body><div class="g"></div>{icon()}</body></html>"""

def mesh(w, h, x0, seed=7):
    rnd = random.Random(seed); pts = []
    cols, rows = 5, 4
    for i in range(cols):
        for j in range(rows):
            x = x0 + (w - x0) * (i + .5 + rnd.uniform(-.35, .35)) / cols
            y = h * (j + .5 + rnd.uniform(-.35, .35)) / rows
            pts.append((x, y))
    s = []
    for a in range(len(pts)):
        d = sorted(range(len(pts)), key=lambda b: math.dist(pts[a], pts[b]))[1:4]
        for b in d:
            if a < b or a not in sorted(range(len(pts)), key=lambda c: math.dist(pts[b], pts[c]))[1:3]:
                t = ((pts[a][0] + pts[b][0]) / 2 - x0) / (w - x0)
                s.append(f'<line x1="{pts[a][0]:.1f}" y1="{pts[a][1]:.1f}" x2="{pts[b][0]:.1f}" y2="{pts[b][1]:.1f}" stroke="{TEAL}" stroke-opacity="{.10+.28*t:.2f}" stroke-width="1.2"/>')
    for k, (x, y) in enumerate(pts):
        t = (x - x0) / (w - x0); c = INDIGO if k % 3 == 1 else TEAL
        r = 2.6 + 2.2 * rnd.random()
        s.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" fill="{c}" fill-opacity="{.25+.65*t:.2f}"/>')
    return f'<svg class="mesh" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{"".join(s)}</svg>'

def cover(w, h, left, head_px, mx):
    """left = empty zone (LinkedIn logo overlap / mobile crop)."""
    return f"""<!doctype html><html><head><style>{FONTS}*{{margin:0;box-sizing:border-box}}
html,body{{width:{w}px;height:{h}px;overflow:hidden;background:#000;font-family:Inter,sans-serif;color:#f5f5f7}}
.g{{position:absolute;left:0;top:0;width:{w}px;height:{h}px;background:radial-gradient(ellipse {w*.45:.0f}px {h*1.3:.0f}px at 18% 0%,rgba(79,167,184,.30),transparent 70%),
radial-gradient(ellipse {w*.4:.0f}px {h*1.4:.0f}px at 88% 100%,rgba(124,140,224,.26),transparent 70%)}}
.mesh{{position:absolute;left:0;top:0;-webkit-mask-image:linear-gradient(90deg,transparent {mx*100-4:.0f}%,#000 {mx*100+8:.0f}%)}}
.t{{position:absolute;left:{left}px;top:0;height:100%;display:flex;flex-direction:column;justify-content:center}}
.wm{{height:{head_px*.42:.0f}px;width:auto;align-self:flex-start;margin-bottom:{head_px*.42:.0f}px}}
h1{{font-weight:800;font-size:{head_px}px;letter-spacing:-.03em;line-height:1.02}}
h1 span{{background:linear-gradient(90deg,{TEAL},{INDIGO});-webkit-background-clip:text;color:transparent}}
p{{margin-top:{head_px*.34:.0f}px;font-family:'IBM Plex Mono',Menlo,monospace;font-weight:500;font-size:{head_px*.3:.0f}px;letter-spacing:.14em;color:#a1a1a6;text-transform:uppercase}}
p b{{color:{TEAL};font-weight:600}}
</style><link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500;600&display=swap" rel="stylesheet"></head>
<body><div class="g"></div>{mesh(w, h, w*mx)}<div class="t"><img class="wm" src="wordmark-teal-hires.png">
<h1>Real Estate's <span>Digital Foundation</span></h1>
<p>Website · CRM · MLS/DDF · Marketing · AI &nbsp;<b>nrgtech.ca</b></p></div></body></html>"""

def shoot(html, name, w, h, scale):
    src = os.path.join(HERE, name + ".html"); open(src, "w").write(html)
    out = os.path.join(OUT, name + ".png")
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", f"--force-device-scale-factor={scale}",
        f"--window-size={w},{h}", "--virtual-time-budget=4000", f"--screenshot={out}", "file://" + src], check=True, capture_output=True)
    print(out)

if __name__ == "__main__":
    shoot(profile("#000", "radial-gradient(circle at 28% 22%,rgba(79,167,184,.28),transparent 55%),radial-gradient(circle at 78% 82%,rgba(124,140,224,.24),transparent 55%)"),
          "NRGTech-profile-dark-1080", 1080, 1080, 1)
    shoot(profile("#fff", "radial-gradient(circle at 28% 22%,rgba(79,167,184,.10),transparent 55%),radial-gradient(circle at 78% 82%,rgba(124,140,224,.10),transparent 55%)"),
          "NRGTech-profile-light-1080", 1080, 1080, 1)
    shoot(cover(1128, 191, 290, 36, .77), "NRGTech-LinkedIn-company-cover-1128x191@2x", 1128, 191, 2)
    shoot(cover(1584, 396, 440, 52, .79), "NRGTech-LinkedIn-personal-banner-1584x396@2x", 1584, 396, 2)
