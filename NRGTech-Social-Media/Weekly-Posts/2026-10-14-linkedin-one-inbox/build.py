#!/usr/bin/env python3
"""LinkedIn post 2026-10-14: an inquiry you can't find is one you can't answer (one-inbox UI mockup, lesson from OIH).
   Usage: python3 build.py   (renders NRGTech-LinkedIn-one-inbox-1200x1200.png next to this file)"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(os.path.dirname(os.path.dirname(HERE)), "_source")
sys.path.insert(0, SRC)
from build_posts import lockup, page, shot, TEAL, INDIGO   # shared brand helpers

FOLDER = os.path.relpath(HERE, os.path.dirname(SRC))              # png path is relative to NRGTech-Social-Media/
PNG = os.path.join(FOLDER, "NRGTech-LinkedIn-one-inbox-1200x1200.png")

# inquiry types only: no names, counts or fake data
ROWS = [("Contact form", TEAL, True), ("Home Evaluation", INDIGO, False),
        ("Property search", TEAL, False), ("Client reply", INDIGO, False)]

def build():
    rows = "".join(f'<div class="row{" on" if on else ""}"><i style="--c:{c}"></i><span>{t}</span>'
                   f'{"<b>New</b>" if on else "<em></em>"}</div>' for t, c, on in ROWS)
    body = f"""
    <div class="glow"></div>
    <div class="top">{lockup()}<div class="tag">Operations</div></div>
    <div style="position:absolute;left:88px;right:88px;top:192px">
      <h1 style="font-size:84px">An inquiry you can't find <span class="grad">is one you can't answer.</span></h1>
    </div>
    <div class="card">
      <div class="hd"><span>One inbox</span><div class="dotz"><i></i><i></i><i></i></div></div>
      {rows}
    </div>
    <div class="bot"><div class="url">nrgtech.ca</div><div class="tag" style="letter-spacing:.14em">Reply from your own mailbox</div></div>"""
    css = f"""
    .glow{{position:absolute;left:300px;top:460px;width:800px;height:620px;border-radius:50%;
          background:radial-gradient(closest-side,rgba(124,140,224,.26),rgba(79,167,184,.10) 55%,transparent)}}
    .card{{position:absolute;left:150px;right:150px;top:470px;border-radius:22px;background:rgba(14,14,16,.92);
          border:1px solid rgba(255,255,255,.14);box-shadow:0 30px 90px -30px rgba(79,167,184,.45);overflow:hidden}}
    .hd{{display:flex;align-items:center;justify-content:space-between;padding:26px 36px;border-bottom:1px solid rgba(255,255,255,.10);
        font-family:var(--mono);font-weight:600;font-size:20px;letter-spacing:.18em;text-transform:uppercase;color:{TEAL}}}
    .dotz{{display:flex;gap:9px}} .dotz i{{width:11px;height:11px;border-radius:50%;background:rgba(255,255,255,.18)}}
    .row{{display:flex;align-items:center;gap:22px;padding:0 36px;height:92px;border-bottom:1px solid rgba(255,255,255,.07);
         font-size:34px;font-weight:600;letter-spacing:-.015em;color:var(--text2)}}
    .row:last-child{{border-bottom:0}}
    .row i{{width:14px;height:14px;border-radius:50%;background:var(--c);flex:none;box-shadow:0 0 0 6px rgba(255,255,255,.05)}}
    .row span{{flex:1}}
    .row em{{width:150px;height:12px;border-radius:6px;background:rgba(255,255,255,.08)}}
    .row.on{{color:var(--text);background:rgba(79,167,184,.08)}}
    .row b{{font-family:var(--mono);font-weight:600;font-size:18px;letter-spacing:.14em;text-transform:uppercase;color:{TEAL};
          padding:9px 18px;border-radius:980px;border:1.5px solid rgba(79,167,184,.6);background:rgba(79,167,184,.12)}}
    .top,.bot{{left:88px;right:88px}}"""
    return page(1200, 1200, body, css)

if __name__ == "__main__":
    shot(build(), PNG, 1200, 1200)
