#!/usr/bin/env python3
"""Google Ads image assets for NRGTech, on the light brand theme (nrgtech.ca since 2026-10-27).
Renders HTML through headless Chrome, like NRGTech-Social-Media/_source/build_posts.py.
Inputs: the three real app screenshots in nrg-ai/marketing-assets/raw (chat, today, setup; 375x812),
        the teal wordmark and fonts in NRGTech-Social-Media/_source.
Output: NRGTech-Google-Ads/assets/*.png      Run: python3 build_assets.py
"""
import os, subprocess, base64
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, "NRGTech-Social-Media", "_source")
RAW = os.path.join(ROOT, "nrg-ai", "marketing-assets", "raw")
OUT = os.path.join(HERE, "assets"); os.makedirs(OUT, exist_ok=True)
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TEAL, TEAL_INK, INDIGO, INK = "#4fa7b8", "#1f7d90", "#6b79d6", "#13131a"

def b64(path):
    mime = {"jpg": "image/jpeg", "jpeg": "image/jpeg", "png": "image/png"}[path.rsplit(".", 1)[1].lower()]
    return f"data:{mime};base64," + base64.b64encode(open(path, "rb").read()).decode()
WORDMARK = b64(os.path.join(SRC, "assets", "wordmark-teal-hires.png"))
SHOTS = {n: b64(os.path.join(RAW, n + ".jpg")) for n in ("chat", "today", "setup")}

CSS = f"""
@import url('fonts/fonts.css');
:root{{--text:{INK};--text2:#3b3d48;--muted:#676a76;--teal:{TEAL};--teal-hi:{TEAL_INK};--indigo:{INDIGO};
 --sans:'Inter',-apple-system,'Helvetica Neue',Arial,sans-serif;--mono:'IBM Plex Mono',Menlo,monospace}}
*{{box-sizing:border-box;margin:0;padding:0}}
html,body{{background:#f6f7f9;color:var(--text);font-family:var(--sans);-webkit-font-smoothing:antialiased;overflow:hidden}}
.post{{position:relative;overflow:hidden;background:
  radial-gradient(ellipse 50% 60% at 12% 10%, rgba(79,167,184,.22), rgba(0,0,0,0) 62%),
  radial-gradient(ellipse 45% 55% at 88% 88%, rgba(107,121,214,.18), rgba(0,0,0,0) 62%),
  radial-gradient(ellipse 40% 45% at 72% 16%, rgba(79,167,184,.10), rgba(0,0,0,0) 62%),#f6f7f9}}
.post.white{{background:#fff}}
.dots{{position:absolute;inset:0;background-image:radial-gradient(rgba(19,19,26,.09) 1.3px,transparent 1.6px);background-size:30px 30px}}
.lock{{position:absolute;display:flex;align-items:center;gap:.42em;line-height:1}}
.lock svg{{height:1em;width:auto}} .lock img{{height:.98em;width:auto;display:block}}
.eyebrow{{position:absolute;font-family:var(--mono);font-weight:600;letter-spacing:.2em;text-transform:uppercase;color:var(--teal-hi)}}
h1{{position:absolute;font-weight:800;letter-spacing:-.035em;line-height:1.02}}
.sub{{position:absolute;font-weight:500;color:var(--text2);letter-spacing:-.01em;line-height:1.3}}
.grad{{background-image:linear-gradient(100deg,{TEAL_INK},{INDIGO});-webkit-background-clip:text;background-clip:text;color:transparent}}
.pill{{position:absolute;display:inline-flex;align-items:center;border-radius:980px;background:var(--teal);color:#04141a;font-weight:700;letter-spacing:-.01em}}
.url{{position:absolute;font-family:var(--mono);font-weight:500;letter-spacing:.1em;color:var(--text2)}}
.phone{{position:absolute;background:#0b0b0e;box-shadow:0 60px 120px -40px rgba(31,125,144,.45),0 0 0 1px rgba(19,19,26,.08)}}
.phone .scr{{overflow:hidden;background:#000}} .phone img{{display:block}}
.glow{{position:absolute;border-radius:50%;background:radial-gradient(closest-side,rgba(79,167,184,.30),rgba(107,121,214,.14) 55%,transparent)}}
"""

def icon(h):
    return (f'<svg style="height:{h}px;width:auto" viewBox="11 9 44.5 48" xmlns="http://www.w3.org/2000/svg">'
            f'<line x1="18" y1="16" x2="48" y2="22" stroke="{INDIGO}" stroke-width="2.5" stroke-linecap="round"/>'
            f'<line x1="48" y1="22" x2="28" y2="50" stroke="{TEAL}" stroke-width="2.5" stroke-linecap="round"/>'
            f'<line x1="28" y1="50" x2="18" y2="16" stroke="{TEAL}" stroke-width="2.5" stroke-linecap="round"/>'
            f'<circle cx="18" cy="16" r="6" fill="{TEAL}"/><circle cx="48" cy="22" r="6.5" fill="{INDIGO}"/>'
            f'<circle cx="28" cy="50" r="6" fill="{TEAL}"/></svg>')

def lockup(x, y, h):
    return f'<div class="lock" style="left:{x}px;top:{y}px;font-size:{h}px">{icon(h)}<img src="{WORDMARK}"></div>'

def phone(name, left, top, w, rot=0):
    h = round(w * 812 / 375); bz = round(w * 0.055)
    return (f'<div class="phone" style="left:{left}px;top:{top}px;width:{w + 2 * bz}px;height:{h + 2 * bz}px;padding:{bz}px;'
            f'border-radius:{round(w * 0.17)}px;transform:rotate({rot}deg)">'
            f'<div class="scr" style="width:{w}px;height:{h}px;border-radius:{round(w * 0.125)}px">'
            f'<img src="{SHOTS[name]}" style="width:{w}px;height:{h}px"></div></div>')

def page(w, h, body, cls="", extra=""):
    return (f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}html,body{{width:{w}px;height:{h}px}}'
            f'.post{{width:{w}px;height:{h}px}}{extra}</style></head><body><div class="post {cls}">'
            f'{"" if cls == "white" else "<div class=dots></div>"}{body}</div></body></html>')

def shot(html, png, w, h):
    tmp = os.path.join(SRC, "_tmp_gads_" + png.replace(".png", ".html")); open(tmp, "w").write(html)
    out = os.path.join(OUT, png)
    subprocess.run([CHROME, "--headless", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
                    f"--window-size={w},{h + 200}", f"--screenshot={out}", "--virtual-time-budget=4000", "file://" + tmp],
                   check=True, capture_output=True)
    os.remove(tmp)
    im = Image.open(out).convert("RGB"); im.crop((0, 0, w, h)).save(out, optimize=True)
    print("built", png, Image.open(out).size, os.path.getsize(out) // 1024, "KB")

# ---------- Search image assets: product only, no overlaid text or logo (Google's image-asset policy) ----------
def clean_landscape():   # 1200x628, 1.91:1
    return page(1200, 628, '<div class="glow" style="left:380px;top:40px;width:720px;height:720px"></div>'
                + phone("today", 420, 110, 250, -7) + phone("chat", 700, 50, 290, 0))

def clean_square():      # 1200x1200, 1:1
    return page(1200, 1200, '<div class="glow" style="left:150px;top:150px;width:900px;height:900px"></div>'
                + phone("today", 190, 300, 380, -7) + phone("chat", 640, 150, 420, 0))

def clean_portrait():    # 960x1200, 4:5
    return page(960, 1200, '<div class="glow" style="left:80px;top:140px;width:800px;height:900px"></div>'
                + phone("chat", 255, 120, 450, 0))

# ---------- Promo images with text: Demand Gen later, YouTube thumbnail, companion, Shorts still ----------
HEAD = 'Your real estate PA,<br><span class="grad">in your pocket.</span>'

def promo_landscape():   # 1200x628
    return page(1200, 628, lockup(72, 56, 34) + f'<div class="eyebrow" style="left:72px;top:150px;font-size:20px">NRG Agent · Free 14-day trial</div>'
                + f'<h1 style="left:72px;top:190px;font-size:66px;width:620px">{HEAD}</h1>'
                + '<div class="sub" style="left:72px;top:356px;font-size:24px;width:600px">Lead replies, morning briefs, follow-ups and live MLS® data. From $49.99/mo.</div>'
                + '<div class="pill" style="left:72px;top:470px;padding:18px 34px;font-size:24px">Start your free trial</div>'
                + '<div class="url" style="left:72px;top:560px;font-size:18px">nrgtech.ca/nrg-agent</div>'
                + '<div class="glow" style="left:620px;top:0px;width:620px;height:640px"></div>' + phone("chat", 790, 60, 290, 0))

def promo_square():      # 1200x1200
    return page(1200, 1200, lockup(88, 80, 38) + '<div class="eyebrow" style="left:88px;top:200px;font-size:23px">NRG Agent · Free 14-day trial</div>'
                + f'<h1 style="left:88px;top:246px;font-size:84px;width:1000px">{HEAD}</h1>'
                + '<div class="glow" style="left:230px;top:430px;width:740px;height:740px"></div>'
                + phone("chat", 410, 520, 380, 0)
                + '<div class="pill" style="left:88px;top:1070px;padding:18px 34px;font-size:26px">Start your free trial</div>'
                + '<div class="url" style="right:88px;top:1088px;font-size:22px">nrgtech.ca/nrg-agent</div>')

def yt_thumb():          # 1280x720 video thumbnail / in-feed
    return page(1280, 720, lockup(80, 64, 36) + '<div class="eyebrow" style="left:80px;top:168px;font-size:21px">Meet NRG Agent</div>'
                + f'<h1 style="left:80px;top:212px;font-size:74px;width:680px">{HEAD}</h1>'
                + '<div class="sub" style="left:80px;top:400px;font-size:26px;width:620px">The AI assistant for Canadian realtors on the move.</div>'
                + '<div class="pill" style="left:80px;top:520px;padding:20px 38px;font-size:27px">Free 14-day trial · no card</div>'
                + '<div class="glow" style="left:700px;top:-40px;width:640px;height:760px"></div' + '>' + phone("today", 830, 70, 320, 0))

def companion():         # 300x60 companion banner
    return page(300, 60, lockup(12, 17, 24) + '<div class="pill" style="right:10px;top:15px;padding:0 14px;height:30px;font-size:13px">Start free</div>', cls="white")

def vertical():          # 1080x1920 Shorts still / generator reference
    return page(1080, 1920, lockup(80, 110, 40) + '<div class="eyebrow" style="left:80px;top:270px;font-size:24px">NRG Agent · Free 14-day trial</div>'
                + f'<h1 style="left:80px;top:320px;font-size:96px;width:920px">{HEAD}</h1>'
                + '<div class="glow" style="left:140px;top:620px;width:800px;height:1000px"></div>'
                + phone("chat", 325, 660, 430, 0)
                + '<div class="pill" style="left:80px;top:1720px;padding:22px 40px;font-size:32px">Start your free trial</div>'
                + '<div class="url" style="right:80px;top:1744px;font-size:26px">nrgtech.ca/nrg-agent</div>')

# ---------- Business logo assets ----------
def logo_square():       # 1200x1200 square logo on white
    return page(1200, 1200, f'<div style="position:absolute;left:0;top:0;width:1200px;height:1200px;display:flex;align-items:center;justify-content:center">{icon(760)}</div>', cls="white")

def logo_landscape():    # 1200x300 landscape (4:1) lockup on white
    return page(1200, 300, f'<div class="lock" style="left:0;top:0;width:1200px;height:300px;justify-content:center;font-size:150px">{icon(150)}<img src="{WORDMARK}"></div>', cls="white")

JOBS = [("search-1200x628-clean.png", clean_landscape, 1200, 628), ("search-1200x1200-clean.png", clean_square, 1200, 1200),
        ("search-960x1200-clean.png", clean_portrait, 960, 1200), ("promo-1200x628.png", promo_landscape, 1200, 628),
        ("promo-1200x1200.png", promo_square, 1200, 1200), ("yt-thumbnail-1280x720.png", yt_thumb, 1280, 720),
        ("yt-companion-300x60.png", companion, 300, 60), ("shorts-still-1080x1920.png", vertical, 1080, 1920),
        ("logo-1200x1200.png", logo_square, 1200, 1200), ("logo-1200x300.png", logo_landscape, 1200, 300)]

if __name__ == "__main__":
    for png, fn, w, h in JOBS: shot(fn(), png, w, h)
