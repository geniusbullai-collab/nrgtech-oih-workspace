#!/usr/bin/env python3
"""LinkedIn post 2026-12-07: NRG Agent Team + Brokerage are live; lead routing with the 15-minute no-reply hand-off
   (routing diagram: new lead -> your rules -> agent A -> 15 min, no reply -> agent B).
   Usage: python3 build.py   (renders NRGTech-LinkedIn-team-lead-routing-1200x1200.png next to this file)"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(os.path.dirname(os.path.dirname(HERE)), "_source")
sys.path.insert(0, SRC)
from build_posts import lockup, icon, page, shot, TEAL, INDIGO   # shared brand helpers

FOLDER = os.path.relpath(HERE, os.path.dirname(SRC))              # png path is relative to NRGTech-Social-Media/
PNG = os.path.join(FOLDER, "NRGTech-LinkedIn-team-lead-routing-1200x1200.png")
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

# Line icons (24-unit viewBox), stroke = currentColor
SVG = {"mail": '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 7l9 7 9-7"/>',
       "bolt": '<path d="M13 2L5 13h6l-1 9 9-12h-6z"/>',
       "person": '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'}
def ico(k): return f'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{SVG[k]}</svg>'

def node(cls, k, title, sub, style):
    return f'<div class="n {cls} {style}"><i>{ico(k)}</i><div><b>{title}</b><span>{sub}</span></div></div>'

def build():
    body = f"""
    <div class="top">{lockup()}<div class="tag">NRG Agent Team</div></div>
    <div style="position:absolute;left:88px;right:88px;top:178px">
      <div class="eyebrow" style="color:{TEAL_INK}">Now for teams and brokerages</div>
      <h1 style="font-size:84px;margin-top:22px">No reply in 15 minutes?<br><span class="grad">It moves.</span></h1>
    </div>
    <svg class="wires" viewBox="0 0 1200 1200">
      <defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="24" markerHeight="24" orient="auto"><path d="M0 0L10 5L0 10z" fill="#9aa0ad"/></marker>
            <marker id="at" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="30" markerHeight="30" orient="auto"><path d="M0 0L10 5L0 10z" fill="{TEAL_INK}"/></marker></defs>
      <line x1="600" y1="600" x2="600" y2="634" stroke="#9aa0ad" stroke-width="5" marker-end="url(#ah)"/>
      <line x1="470" y1="784" x2="290" y2="858" stroke="#9aa0ad" stroke-width="5" marker-end="url(#ah)"/>
      <line x1="420" y1="932" x2="672" y2="932" stroke="{TEAL_INK}" stroke-width="6" marker-end="url(#at)"/>
    </svg>
    {node("lead", "mail", "New lead", "From your website", "white")}
    {node("rules", "bolt", "Your routing rules", "Source · language · round robin", "teal")}
    {node("aa", "person", "Agent A", "In a showing", "muted")}
    {node("bb", "person", "Agent B", "Notified on their phone", "white")}
    <div class="chip">15 min · no reply</div>
    <div class="bot"><div class="url">nrgtech.ca/teams-and-brokerages</div><div class="tag" style="letter-spacing:.14em">14-day free trial</div></div>"""
    css = LIGHT + f"""
    .wires{{position:absolute;inset:0;width:1200px;height:1200px}}
    .n{{position:absolute;display:flex;align-items:center;gap:22px;padding:24px 34px;border-radius:30px;background:#fff;
        border:2px solid rgba(19,19,26,.08);box-shadow:0 26px 60px -28px rgba(31,125,144,.40)}}
    .n i{{width:46px;height:46px;color:{TEAL_INK};flex:none}} .n i svg{{width:46px;height:46px}}
    .n b{{display:block;font-size:38px;font-weight:700;letter-spacing:-.015em;line-height:1.1}}
    .n span{{display:block;font-size:24px;font-weight:500;color:var(--text2);margin-top:6px}}
    .n.teal{{background:#e8f4f6;border-color:rgba(31,125,144,.45)}}
    .n.muted{{background:#eef0f3;box-shadow:none}} .n.muted b,.n.muted span,.n.muted i{{color:#8a8d98}}
    .lead{{left:50%;transform:translateX(-50%);top:478px}}
    .rules{{left:50%;transform:translateX(-50%);top:648px}}
    .aa{{left:88px;top:872px}}
    .bb{{right:88px;top:872px}}
    .chip{{position:absolute;left:415px;top:862px;width:254px;text-align:center;padding:10px 0;border-radius:980px;background:{TEAL_INK};color:#fff;
          font-family:var(--mono);font-weight:600;font-size:19px;letter-spacing:.08em;text-transform:uppercase}}"""
    return page(1200, 1200, body, css)

if __name__ == "__main__":
    shot(build(), PNG, 1200, 1200)
