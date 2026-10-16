#!/usr/bin/env python3
"""IG/FB post 2026-09-24: Myth vs. fact, "a website is enough".
   1080x1350 PNG, rendered with the shared helpers in _source/build_posts.py.
   Usage: python3 build.py"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "..", "_source")
sys.path.insert(0, os.path.abspath(SRC))
from build_posts import lockup, page, shot, TEAL, INDIGO

FOLDER = "Weekly-Posts/" + os.path.basename(HERE)
PNG = FOLDER + "/NRGTech-myth-website-enough-1080x1350.png"

def post():
    chain = [("Routed", TEAL), ("Followed up", INDIGO), ("Measured", TEAL)]
    chips = '<span class="arr">&rarr;</span>'.join(
        f'<span class="chip" style="--c:{c}">{t}</span>' for t, c in chain)
    body = f"""
    <div class="top">{lockup()}<div class="tag">Myth vs. fact</div></div>

    <div class="card myth">
      <div class="lbl"><span class="badge x">&times;</span>Myth</div>
      <div class="mt"><s>&ldquo;A good website is enough.&rdquo;</s></div>
    </div>

    <div class="vs">vs.</div>

    <div class="card fact">
      <div class="lbl"><span class="badge ok">&check;</span>Fact</div>
      <h1 class="ft">A website catches the lead. <span class="grad">A system turns it into a client.</span></h1>
      <div class="chain">{chips}</div>
    </div>

    <div class="bot"><div class="url">nrgtech.ca</div><div class="tag">Real estate, after the lead</div></div>"""
    css = f"""
    .card{{position:absolute;left:88px;right:88px;border-radius:26px}}
    .myth{{top:190px;height:300px;padding:44px 52px;background:rgba(17,17,19,.72);border:1px solid rgba(255,255,255,.10)}}
    .fact{{top:590px;height:620px;padding:48px 52px;background:linear-gradient(160deg,rgba(79,167,184,.16),rgba(124,140,224,.08) 60%,rgba(17,17,19,.9));
          border:1.5px solid rgba(79,167,184,.55);box-shadow:0 0 90px -20px rgba(79,167,184,.55)}}
    .lbl{{display:flex;align-items:center;gap:18px;font-family:var(--mono);font-weight:600;font-size:24px;letter-spacing:.22em;text-transform:uppercase}}
    .myth .lbl{{color:var(--muted)}} .fact .lbl{{color:var(--teal)}}
    .badge{{width:46px;height:46px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-family:var(--sans);font-weight:700;font-size:28px;letter-spacing:0}}
    .badge.x{{border:2px solid rgba(255,255,255,.28);color:var(--muted)}}
    .badge.ok{{background:var(--teal);color:#04141a;box-shadow:0 0 0 7px rgba(79,167,184,.2)}}
    .mt{{margin-top:40px;font-weight:700;font-size:64px;letter-spacing:-.03em;line-height:1.08;color:#8a8a90}}
    .mt s{{text-decoration-color:rgba(255,120,120,.75);text-decoration-thickness:5px}}
    .vs{{position:absolute;left:0;right:0;top:512px;text-align:center;font-family:var(--mono);font-weight:500;font-size:26px;letter-spacing:.2em;color:var(--muted)}}
    .ft{{margin-top:44px;font-size:84px;line-height:1.03}}
    .chain{{position:absolute;left:52px;right:52px;bottom:48px;display:flex;align-items:center;justify-content:space-between}}
    .chip{{padding:16px 24px;border-radius:980px;border:2px solid var(--c);color:var(--text);font-weight:600;font-size:28px;letter-spacing:-.01em;background:rgba(0,0,0,.55);white-space:nowrap}}
    .arr{{color:var(--muted);font-size:30px}}"""
    return page(1080, 1350, body, css)

if __name__ == "__main__":
    shot(post(), PNG, 1080, 1350)
