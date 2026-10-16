#!/usr/bin/env python3
"""LinkedIn post 2026-09-23: GEO - search results vs AI answers (stat-free comparison table).
   Usage: python3 build.py   (renders NRGTech-LinkedIn-geo-ai-answers-1200x1200.png next to this file)"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(os.path.dirname(os.path.dirname(HERE)), "_source")
sys.path.insert(0, SRC)
from build_posts import icon, lockup, page, shot, TEAL, INDIGO   # shared brand helpers

FOLDER = os.path.relpath(HERE, os.path.dirname(SRC))              # png path is relative to NRGTech-Social-Media/
PNG = os.path.join(FOLDER, "NRGTech-LinkedIn-geo-ai-answers-1200x1200.png")

ROWS = [("They type", "Keywords", "A full question"),
        ("They get", "A list of links", "One answer"),
        ("You need", "To rank", "To be cited")]

def build():
    rows = "".join(f'<div class="r"><div class="k">{k}</div><div class="c">{a}</div><div class="c ai">{b}</div></div>'
                   for k, a, b in ROWS)
    body = f"""
    <div class="top">{lockup()}<div class="tag">AI search &middot; GEO</div></div>
    <div style="position:absolute;left:88px;right:88px;top:210px">
      <h1 style="font-size:92px">Buyers now ask AI.<br><span class="grad">Are you in the answer?</span></h1>
    </div>
    <div class="tbl">
      <div class="r hd"><div class="k"></div><div class="c">Search results</div><div class="c ai">AI answers</div></div>
      {rows}
    </div>
    <div class="bot"><div class="url">nrgtech.ca</div><div class="tag" style="letter-spacing:.14em">SEO + GEO</div></div>"""
    css = f"""
    .tbl{{position:absolute;left:88px;right:88px;top:540px;border-radius:26px;overflow:hidden;
         background:rgba(17,17,19,.86);border:1px solid rgba(255,255,255,.14)}}
    .tbl:after{{content:'';position:absolute;top:0;bottom:0;right:0;width:37%;pointer-events:none;
         background:linear-gradient(180deg,rgba(79,167,184,.14),rgba(124,140,224,.10));border-left:1px solid rgba(79,167,184,.45)}}
    .r{{display:grid;grid-template-columns:26% 37% 37%;align-items:center;height:108px;border-top:1px solid rgba(255,255,255,.08)}}
    .r.hd{{height:92px;border-top:0}}
    .k{{padding-left:40px;font-family:var(--mono);font-weight:600;font-size:21px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}}
    .c{{padding-left:36px;font-size:36px;font-weight:600;letter-spacing:-.015em;color:var(--text2);position:relative;z-index:1}}
    .c.ai{{color:var(--text);font-weight:700}}
    .hd .c{{font-family:var(--mono);font-weight:600;font-size:22px;letter-spacing:.16em;text-transform:uppercase;color:var(--muted)}}
    .hd .c.ai{{color:{TEAL}}}
    .top,.bot{{left:88px;right:88px}}"""
    return page(1200, 1200, body, css)

if __name__ == "__main__":
    shot(build(), PNG, 1200, 1200)
