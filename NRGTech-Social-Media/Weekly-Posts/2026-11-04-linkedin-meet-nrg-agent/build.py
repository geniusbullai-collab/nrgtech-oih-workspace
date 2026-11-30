#!/usr/bin/env python3
"""LinkedIn post 2026-11-04: Meet NRG Agent, your real estate PA in your pocket (phone chat-card mockup).
   First post on the LIGHT site theme (nrgtech.ca since 2026-10-27).
   Usage: python3 build.py   (renders NRGTech-LinkedIn-meet-nrg-agent-1200x1200.png next to this file)"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(os.path.dirname(os.path.dirname(HERE)), "_source")
sys.path.insert(0, SRC)
from build_posts import lockup, icon, page, shot, TEAL, INDIGO   # shared brand helpers

FOLDER = os.path.relpath(HERE, os.path.dirname(SRC))              # png path is relative to NRGTech-Social-Media/
PNG = os.path.join(FOLDER, "NRGTech-LinkedIn-meet-nrg-agent-1200x1200.png")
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

# Illustrative conversation only (same scenario as the nrgtech.ca hero): no client names, no results claimed
CHAT = [("a", "Good morning. Three showings today, two new leads overnight. Replies drafted."),
        ("u", "Pull comps for 42 Maple."),
        ("a", "Six nearby sales. Your CMA draft is ready.")]

def build():
    bubbles = "".join(f'<div class="b {k}">{t}</div>' for k, t in CHAT)
    body = f"""
    <div class="top">{lockup()}<div class="tag">New from NRGTech</div></div>
    <div style="position:absolute;left:88px;right:88px;top:186px">
      <div class="eyebrow" style="color:{TEAL_INK}">Meet NRG Agent</div>
      <h1 style="font-size:82px;margin-top:22px">Your real estate PA,<br><span class="grad">in your pocket.</span></h1>
    </div>
    <div class="glow"></div>
    <div class="phone">
      <div class="ph">{icon(26)}<span>NRG Agent</span><em>now</em></div>
      <div class="chat">{bubbles}</div>
      <div class="in">Message NRG Agent</div>
    </div>
    <div class="bot"><div class="url">nrgtech.ca/nrg-agent</div><div class="tag" style="letter-spacing:.14em">In development &middot; Join the waitlist</div></div>"""
    css = LIGHT + f"""
    .glow{{position:absolute;left:220px;top:420px;width:760px;height:660px;border-radius:50%;
          background:radial-gradient(closest-side,rgba(79,167,184,.30),rgba(107,121,214,.14) 55%,transparent)}}
    .phone{{position:absolute;left:300px;width:600px;top:462px;bottom:150px;border-radius:44px;background:#fff;
           border:1px solid rgba(19,19,26,.10);box-shadow:0 40px 90px -30px rgba(31,125,144,.35),0 2px 0 rgba(255,255,255,.8) inset;
           padding:30px 30px 28px;display:flex;flex-direction:column}}
    .ph{{display:flex;align-items:center;gap:14px;padding-bottom:22px;border-bottom:1px solid rgba(19,19,26,.08)}}
    .ph span{{font-weight:700;font-size:26px;letter-spacing:-.01em;flex:1}}
    .ph em{{font-style:normal;font-family:var(--mono);font-weight:500;font-size:17px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}}
    .chat{{flex:1;display:flex;flex-direction:column;gap:18px;padding-top:26px}}
    .b{{max-width:86%;padding:20px 24px;border-radius:26px;font-size:26px;line-height:1.3;font-weight:500;letter-spacing:-.01em}}
    .b.a{{align-self:flex-start;background:#f1f3f6;color:var(--text);border-bottom-left-radius:8px}}
    .b.u{{align-self:flex-end;background:{TEAL};color:#04141a;font-weight:600;border-bottom-right-radius:8px}}
    .in{{margin-top:22px;height:64px;border-radius:980px;background:#f1f3f6;border:1px solid rgba(19,19,26,.08);
         display:flex;align-items:center;padding:0 26px;font-size:22px;color:var(--muted);font-weight:500}}
    .in:after{{content:'';margin-left:auto;width:36px;height:36px;border-radius:50%;background:{TEAL_INK}}}"""
    return page(1200, 1200, body, css)

if __name__ == "__main__":
    shot(build(), PNG, 1200, 1200)
