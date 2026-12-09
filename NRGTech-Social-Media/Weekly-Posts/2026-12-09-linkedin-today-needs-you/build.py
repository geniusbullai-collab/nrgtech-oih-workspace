#!/usr/bin/env python3
"""LinkedIn post 2026-12-09: NRG Agent Today, the ranked "Needs you" list (all plans), and the tap-a-row sheet
   (numbered framework: 01 drafted replies and texts, 02 deadlines and overdue to-dos, then "tap a row").
   Illustrative only: no names, no numbers. Usage: python3 build.py"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(os.path.dirname(os.path.dirname(HERE)), "_source")
sys.path.insert(0, SRC)
from build_posts import lockup, icon, page, shot, TEAL, INDIGO   # shared brand helpers

FOLDER = os.path.relpath(HERE, os.path.dirname(SRC))              # png path is relative to NRGTech-Social-Media/
PNG = os.path.join(FOLDER, "NRGTech-LinkedIn-today-needs-you-1200x1200.png")
TEAL_INK, INDIGO_LT, INK = "#1f7d90", "#6b79d6", "#13131a"       # light-theme tokens from nrgtech.ca

# Light theme (site-wide since 2026-10-27): overrides the dark defaults in build_posts.CSS
LIGHT = f"""
:root{{--text:{INK};--text2:#3b3d48;--muted:#676a76;--teal:{TEAL};--teal-hi:{TEAL_INK};--indigo:{INDIGO_LT}}}
html,body{{background:#f6f7f9;color:var(--text)}}
.post{{background:
  radial-gradient(ellipse 50% 60% at 12% 10%, rgba(79,167,184,.22), rgba(0,0,0,0) 62%),
  radial-gradient(ellipse 45% 55% at 88% 88%, rgba(107,121,214,.18), rgba(0,0,0,0) 62%),
  radial-gradient(ellipse 40% 45% at 72% 16%, rgba(79,167,184,.10), rgba(0,0,0,0) 62%),#f6f7f9}}
.dots{{background-image:radial-gradient(rgba(19,19,26,.09) 1.3px,transparent 1.6px)}}
.grad{{background-image:linear-gradient(100deg,{TEAL_INK},{INDIGO_LT})}}
.tag{{color:var(--muted)}} .url{{color:var(--text2)}}
.top,.bot{{left:88px;right:88px}}
"""


def row(num, word, title, sub, cls=""):
    return f"""<div class="row {cls}"><div class="num">{num}</div>
      <div class="txt"><b>{title}</b><span>{sub}</span></div><div class="word">{word}</div></div>"""

def build():
    body = f"""
    <div class="top">{lockup()}<div class="tag">NRG Agent · Today</div></div>
    <div style="position:absolute;left:88px;right:88px;top:178px">
      <div class="eyebrow" style="color:{TEAL_INK}">Needs you, ranked</div>
      <h1 style="font-size:86px;margin-top:22px">Your day,<br><span class="grad">in order.</span></h1>
    </div>
    <div class="list">
      {row("01", "Now", "Drafted replies and texts", "Waiting for your tap", "hot")}
      {row("02", "Today", "Deadlines and overdue to-dos", "Before they slip")}
      {row("03", "Tap", "Any row opens it", "Send · edit · snooze · done", "tap")}
    </div>
    <div class="bot"><div class="url">nrgtech.ca/nrg-agent</div><div class="tag" style="letter-spacing:.14em">14-day free trial</div></div>"""
    css = LIGHT + f"""
    .list{{position:absolute;left:88px;right:88px;top:500px;display:flex;flex-direction:column;gap:26px}}
    .row{{display:flex;align-items:center;gap:30px;padding:30px 36px;border-radius:32px;background:#fff;
         border:2px solid rgba(19,19,26,.08);box-shadow:0 26px 60px -30px rgba(31,125,144,.40)}}
    .num{{font-family:var(--mono);font-weight:600;font-size:44px;color:{TEAL_INK};width:72px;flex:none}}
    .txt{{flex:1}} .txt b{{display:block;font-size:40px;font-weight:700;letter-spacing:-.015em;line-height:1.1}}
    .txt span{{display:block;font-size:25px;font-weight:500;color:var(--text2);margin-top:8px}}
    .word{{font-family:var(--mono);font-weight:600;font-size:19px;letter-spacing:.12em;text-transform:uppercase;padding:10px 20px;border-radius:980px;
          background:#eef0f3;color:#3b3d48;flex:none}}
    .hot .word{{background:{TEAL_INK};color:#fff}}
    .tap{{background:#e8f4f6;border-color:rgba(31,125,144,.45)}} .tap .word{{background:#fff;color:{TEAL_INK}}}"""
    return page(1200, 1200, body, css)

if __name__ == "__main__":
    shot(build(), PNG, 1200, 1200)
