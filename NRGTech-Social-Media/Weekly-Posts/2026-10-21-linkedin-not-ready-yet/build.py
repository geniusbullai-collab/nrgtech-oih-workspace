#!/usr/bin/env python3
"""LinkedIn post 2026-10-21: "not ready yet" isn't a no (follow-up timeline for long-horizon buyers).
   Usage: python3 build.py   (renders NRGTech-LinkedIn-not-ready-yet-1200x1200.png next to this file)"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(os.path.dirname(os.path.dirname(HERE)), "_source")
sys.path.insert(0, SRC)
from build_posts import lockup, page, shot, TEAL, INDIGO   # shared brand helpers

FOLDER = os.path.relpath(HERE, os.path.dirname(SRC))              # png path is relative to NRGTech-Social-Media/
PNG = os.path.join(FOLDER, "NRGTech-LinkedIn-not-ready-yet-1200x1200.png")

# illustrative cadence only: no counts, rates or results
STEPS = [("Today", "Consent saved", TEAL), ("Week 1", "Check-in", TEAL), ("Month 1", "New listings", INDIGO),
         ("Month 3", "Market update", INDIGO), ("Month 6", "Ready to talk", TEAL)]

def build():
    cols = "".join(f'<div class="st{" last" if i == len(STEPS) - 1 else ""}"><div class="when">{w}</div>'
                   f'<i style="--c:{c}"></i><div class="what">{t}</div></div>'
                   for i, (w, t, c) in enumerate(STEPS))
    body = f"""
    <div class="glow"></div>
    <div class="top">{lockup()}<div class="tag">Follow-up</div></div>
    <div style="position:absolute;left:88px;right:88px;top:200px">
      <div class="eyebrow" style="margin-bottom:30px">The buyer who isn't ready</div>
      <h1 style="font-size:104px">"Not ready yet" <span class="grad">isn't a no.</span></h1>
    </div>
    <div class="tl"><div class="line"></div>{cols}</div>
    <div class="bot"><div class="url">nrgtech.ca</div><div class="tag" style="letter-spacing:.14em">Follow-up that keeps going</div></div>"""
    css = f"""
    .glow{{position:absolute;left:150px;top:560px;width:900px;height:520px;border-radius:50%;
          background:radial-gradient(closest-side,rgba(124,140,224,.22),rgba(79,167,184,.10) 55%,transparent)}}
    .tl{{position:absolute;left:70px;right:70px;top:690px;display:flex;justify-content:space-between}}
    .line{{position:absolute;left:106px;right:106px;top:79px;height:4px;border-radius:2px;
          background:linear-gradient(90deg,{TEAL},{INDIGO} 60%,{TEAL})}}
    .st{{position:relative;width:212px;display:flex;flex-direction:column;align-items:center;text-align:center}}
    .when{{font-family:var(--mono);font-weight:600;font-size:22px;letter-spacing:.14em;text-transform:uppercase;
          color:var(--muted);height:46px}}
    .st i{{display:block;width:30px;height:30px;margin:8px 0;border-radius:50%;background:#000;border:4px solid var(--c);
          box-shadow:0 0 0 8px rgba(255,255,255,.04)}}
    .what{{margin-top:30px;font-size:31px;font-weight:600;letter-spacing:-.015em;line-height:1.18;color:var(--text2)}}
    .st.last .when{{color:{TEAL}}}
    .st.last i{{width:46px;height:46px;margin:0;background:{TEAL};border:0;box-shadow:0 0 0 12px rgba(79,167,184,.18),0 0 40px rgba(79,167,184,.7)}}
    .st.last .what{{margin-top:22px;color:var(--text);font-weight:700}}"""
    return page(1200, 1200, body, css)

if __name__ == "__main__":
    shot(build(), PNG, 1200, 1200)
