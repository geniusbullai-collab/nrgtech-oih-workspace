#!/usr/bin/env python3
"""LinkedIn post 2026-10-07: ROI by channel - which channel brought your last client? (source-to-client path diagram).
   Usage: python3 build.py   (renders NRGTech-LinkedIn-roi-by-channel-1200x1200.png next to this file)"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(os.path.dirname(os.path.dirname(HERE)), "_source")
sys.path.insert(0, SRC)
from build_posts import lockup, page, shot, TEAL, INDIGO   # shared brand helpers

FOLDER = os.path.relpath(HERE, os.path.dirname(SRC))              # png path is relative to NRGTech-Social-Media/
PNG = os.path.join(FOLDER, "NRGTech-LinkedIn-roi-by-channel-1200x1200.png")

CHANNELS = ["Google Ads", "Meta Ads", "SEO", "AI search"]
TRACED = 1                                   # the one path drawn bright: it illustrates a trace, not a ranking
CHIP_X, CHIP_W, CHIP_H, CHIP_Y0, CHIP_GAP = 88, 300, 92, 500, 118
LEAD, CLIENT, R = (690, 723), (960, 723), 72

def build():
    chips, paths = "", ""
    for i, name in enumerate(CHANNELS):
        y = CHIP_Y0 + i * CHIP_GAP; cy = y + CHIP_H // 2; on = i == TRACED
        chips += f'<div class="chip{" on" if on else ""}" style="top:{y}px"><i></i>{name}</div>'
        d = f'M{CHIP_X + CHIP_W} {cy} C {CHIP_X + CHIP_W + 150} {cy}, {LEAD[0] - R - 150} {LEAD[1]}, {LEAD[0] - R} {LEAD[1]}'
        paths += (f'<path d="{d}" fill="none" stroke="url(#tr)" stroke-width="5" stroke-linecap="round"/>' if on else
                  f'<path d="{d}" fill="none" stroke="rgba(255,255,255,.17)" stroke-width="2.5" stroke-dasharray="3 9" stroke-linecap="round"/>')
    svg = f"""<svg style="position:absolute;left:0;top:0" width="1200" height="1200" viewBox="0 0 1200 1200" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="tr" gradientUnits="userSpaceOnUse" x1="388" y1="0" x2="1032" y2="0">
        <stop offset="0" stop-color="{TEAL}"/><stop offset="1" stop-color="{INDIGO}"/></linearGradient>
        <radialGradient id="gl"><stop offset="0" stop-color="{INDIGO}" stop-opacity=".30"/><stop offset="1" stop-color="{INDIGO}" stop-opacity="0"/></radialGradient></defs>
      <circle cx="{CLIENT[0]}" cy="{CLIENT[1]}" r="230" fill="url(#gl)"/>
      {paths}
      <line x1="{LEAD[0] + R}" y1="{LEAD[1]}" x2="{CLIENT[0] - R - 16}" y2="{CLIENT[1]}" stroke="url(#tr)" stroke-width="5" stroke-linecap="round"/>
      <path d="M{CLIENT[0] - R - 30} {CLIENT[1] - 13} L{CLIENT[0] - R - 10} {CLIENT[1]} L{CLIENT[0] - R - 30} {CLIENT[1] + 13}" fill="none" stroke="{INDIGO}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>"""
    node = lambda p, t, c: f'<div class="node" style="left:{p[0] - R}px;top:{p[1] - R}px;--c:{c}">{t}</div>'
    body = svg + chips + node(LEAD, "Lead", TEAL) + node(CLIENT, "Client", INDIGO) + f"""
    <div class="top">{lockup()}<div class="tag">ROI by channel</div></div>
    <div style="position:absolute;left:88px;right:88px;top:196px">
      <h1 style="font-size:92px">Which channel brought<br><span class="grad">your last client?</span></h1>
    </div>
    <div class="src" style="left:{CLIENT[0]}px;top:{CLIENT[1] + R + 34}px">Source &middot; {CHANNELS[TRACED]}</div>
    <p class="cap">The source stays with the lead.</p>
    <div class="bot"><div class="url">nrgtech.ca</div><div class="tag" style="letter-spacing:.14em">Attribution built in</div></div>"""
    css = f"""
    .chip{{position:absolute;left:{CHIP_X}px;width:{CHIP_W}px;height:{CHIP_H}px;padding:0 30px;border-radius:22px;display:flex;align-items:center;gap:18px;
          background:rgba(17,17,19,.88);border:1px solid rgba(255,255,255,.14);font-size:35px;font-weight:600;letter-spacing:-.015em;color:var(--text2)}}
    .chip i{{width:12px;height:12px;border-radius:50%;background:rgba(255,255,255,.30);flex:none}}
    .chip.on{{color:var(--text);border:1.5px solid rgba(79,167,184,.75);box-shadow:0 0 60px -18px rgba(79,167,184,.8)}}
    .chip.on i{{background:{TEAL};box-shadow:0 0 0 6px rgba(79,167,184,.22)}}
    .node{{position:absolute;width:{2 * R}px;height:{2 * R}px;border-radius:50%;background:#0a0a0c;border:2.5px solid var(--c);
          display:flex;align-items:center;justify-content:center;font-size:32px;font-weight:700;letter-spacing:-.02em;
          box-shadow:0 0 0 10px rgba(0,0,0,.9),0 0 46px -6px var(--c)}}
    .src{{position:absolute;transform:translateX(-50%);white-space:nowrap;font-family:var(--mono);font-weight:600;font-size:19px;letter-spacing:.14em;
         text-transform:uppercase;color:{TEAL};padding:11px 20px;border-radius:980px;border:1.5px solid rgba(79,167,184,.55);background:rgba(79,167,184,.10)}}
    .cap{{position:absolute;left:88px;right:88px;top:1000px;font-size:38px;font-weight:600;letter-spacing:-.02em;color:var(--text)}}
    .top,.bot{{left:88px;right:88px}}"""
    return page(1200, 1200, body, css)

if __name__ == "__main__":
    shot(build(), PNG, 1200, 1200)
