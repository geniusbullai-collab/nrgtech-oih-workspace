#!/usr/bin/env python3
"""IG/FB post 2026-09-28: Checklist carousel, "5 questions to ask your website provider".
   3 slides, 1080x1350 PNG each, rendered with the shared helpers in _source/build_posts.py.
   Usage: python3 build.py"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "..", "_source")
sys.path.insert(0, os.path.abspath(SRC))
from build_posts import lockup, page, shot, TEAL, INDIGO

FOLDER = "Weekly-Posts/" + os.path.basename(HERE)
N = 3
QS = [("Are my listings on my own site?", "MLS&reg; / CREA DDF&reg; search, not a portal link"),
      ("Is consent captured at sign-up?", "CASL built in from the first form"),
      ("Who follows up on every lead?", "Email and SMS sequences, automatically"),
      ("Can I see ROI by channel?", "Reporting on what's actually working"),
      ("Can I see it before I pay?", "A live demo of your plan first")]

def frame(idx, tag, inner):
    dots = "".join(f'<i class="{"on" if i == idx else ""}"></i>' for i in range(N))
    return (f'<div class="top">{lockup()}<div class="tag">{tag}</div></div>{inner}'
            f'<div class="bot"><div class="url">nrgtech.ca</div><div class="prog">{dots}</div></div>')

CSS = f"""
.qcard{{position:absolute;left:88px;right:88px;border-radius:26px;background:rgba(17,17,19,.86);border:1px solid rgba(255,255,255,.13);padding:10px 48px}}
.q{{display:flex;align-items:flex-start;gap:34px;padding:54px 0;border-top:1px solid rgba(255,255,255,.09)}}
.q:first-child{{border-top:0}}
.box{{flex:none;width:64px;height:64px;border-radius:16px;border:2.5px solid var(--c);display:flex;align-items:center;justify-content:center;
     background:rgba(0,0,0,.5);box-shadow:0 0 28px -6px var(--c);margin-top:4px}}
.box svg{{width:36px;height:36px}}
.num{{font-family:var(--mono);font-weight:600;font-size:22px;letter-spacing:.18em;color:var(--c)}}
.qt{{font-weight:700;font-size:46px;letter-spacing:-.025em;line-height:1.1;margin-top:8px}}
.qd{{font-size:29px;color:var(--muted);margin-top:12px;line-height:1.3}}
.big{{font-size:118px;line-height:.98}}
.bignum{{font-family:var(--mono);font-weight:600;font-size:300px;line-height:1;letter-spacing:-.04em}}
"""

def check(c):
    return (f'<svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="{c}" '
            f'stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>')

def qrows(items, start):
    out = ""
    for i, (t, d) in enumerate(items):
        n = start + i; c = TEAL if n % 2 else INDIGO
        out += (f'<div class="q" style="--c:{c}"><div class="box">{check(c)}</div><div>'
                f'<div class="num">Q{n:02d}</div><div class="qt">{t}</div><div class="qd">{d}</div></div></div>')
    return out

def slide1():
    inner = f"""
    <div style="position:absolute;left:88px;right:88px;top:210px">
      <div class="bignum grad">5</div>
      <h1 class="big" style="margin-top:10px">questions to ask your <span class="grad">website provider.</span></h1>
      <p style="margin-top:44px;font-size:36px;line-height:1.38;color:var(--text2);max-width:820px">Before you sign anything. Save this for later.</p>
      <div style="margin-top:56px;font-family:var(--mono);font-weight:500;font-size:24px;letter-spacing:.14em;color:var(--teal)">SWIPE &rarr;</div>
    </div>"""
    return page(1080, 1350, frame(0, "Checklist", inner), CSS)

def slide2():
    inner = f'<div class="qcard" style="top:260px">{qrows(QS[:3], 1)}</div>'
    return page(1080, 1350, frame(1, "Checklist &middot; 1&ndash;3", inner), CSS)

def slide3():
    inner = f"""<div class="qcard" style="top:220px">{qrows(QS[3:], 4)}</div>
    <div style="position:absolute;left:88px;right:88px;top:840px">
      <h1 style="font-size:80px">Five yeses? <span class="grad">That's the bar we build to.</span></h1>
      <div style="margin-top:34px;font-family:var(--mono);font-weight:500;font-size:24px;letter-spacing:.06em;color:var(--text2)">Free 2-minute assessment &middot; link in bio</div>
    </div>"""
    return page(1080, 1350, frame(2, "Checklist &middot; 4&ndash;5", inner), CSS)

if __name__ == "__main__":
    for i, fn in enumerate([slide1, slide2, slide3], 1):
        shot(fn(), f"{FOLDER}/NRGTech-5-questions-slide-{i}-1080x1350.png", 1080, 1350)
