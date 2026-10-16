#!/usr/bin/env python3
"""IG/FB post 2026-10-13: Founder / proof. Ottawa Ideal Homes' 60+ article resource library as long-term SEO.
   Single 1080x1350 PNG: giant mono "60+" number + a scattered "library" of real article-title chips.
   Usage: python3 build.py"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "..", "_source")
sys.path.insert(0, os.path.abspath(SRC))
from build_posts import lockup, page, shot, TEAL, INDIGO

FOLDER = "Weekly-Posts/" + os.path.basename(HERE)

# real guide pages on ottawaidealhomes.ca/resources/...
CHIPS = [("Closing costs", -3, TEAL), ("Mortgage pre-approval", 2, INDIGO), ("Home staging tips", -2, TEAL),
         ("Land transfer tax refund", 3, INDIGO), ("Permits &amp; inspections", -2, TEAL), ("Selling costs", 2, INDIGO)]

CSS = """
.big{position:absolute;left:84px;top:275px;font-family:var(--mono);font-weight:600;font-size:320px;line-height:.9;letter-spacing:-.06em;
     background:linear-gradient(100deg,var(--teal-hi),var(--indigo));-webkit-background-clip:text;background-clip:text;color:transparent}
.big-glow{position:absolute;left:0;top:185px;width:680px;height:420px;background:radial-gradient(ellipse at 40% 50%,rgba(79,167,184,.28),rgba(124,140,224,.10) 45%,rgba(0,0,0,0) 70%)}
.lib{position:absolute;left:88px;right:88px;top:805px;display:flex;flex-wrap:wrap;gap:26px 20px;align-content:flex-start}
.chip{display:inline-flex;align-items:center;gap:14px;padding:0 28px;height:78px;border-radius:20px;white-space:nowrap;
      background:rgba(17,17,19,.90);border:1px solid rgba(255,255,255,.13);font-weight:600;font-size:29px;letter-spacing:-.015em;color:var(--text);
      box-shadow:0 14px 30px -14px rgba(0,0,0,.9)}
.chip svg{flex:none;width:28px;height:28px}
.chip.t{border-color:rgba(79,167,184,.50)}.chip.i{border-color:rgba(124,140,224,.50)}
.more{background:transparent;border-style:dashed;color:var(--muted);font-family:var(--mono);font-weight:500;font-size:24px;letter-spacing:.08em}
"""

def doc_ico(c):
    s = f'fill="none" stroke="{c}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"'
    return (f'<svg viewBox="0 0 36 36" {s}><path d="M9 4h12l8 8v18a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/>'
            f'<path d="M21 4v8h8"/><path d="M12 20h12M12 26h8"/></svg>')

def post():
    chips = "".join(f'<div class="chip {"t" if c == TEAL else "i"}" style="transform:rotate({r}deg)">{doc_ico(c)}<span>{t}</span></div>'
                    for t, r, c in CHIPS)
    body = f"""
    <div class="top">{lockup()}<div class="tag">In production</div></div>
    <div style="position:absolute;left:88px;right:88px;top:196px">
      <div class="eyebrow">Ottawa Ideal Homes</div>
    </div>
    <div class="big-glow"></div>
    <div class="big">60+</div>
    <div style="position:absolute;left:88px;right:88px;top:590px">
      <h1 style="font-size:66px">articles on one brokerage's site. <span class="grad">Built as long-term SEO.</span></h1>
    </div>
    <div class="lib">{chips}</div>
    <div class="bot"><div class="url">nrgtech.ca</div></div>"""
    return page(1080, 1350, body, CSS)

if __name__ == "__main__":
    shot(post(), f"{FOLDER}/NRGTech-resource-library-seo-1080x1350.png", 1080, 1350)
