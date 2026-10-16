#!/usr/bin/env python3
"""IG/FB post 2026-10-06: Audience-specific (solo agents), a system that works while you're showing homes.
   Single 1080x1350 PNG: big-type statement + a two-lane "You / Your system" split diagram.
   Usage: python3 build.py"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "..", "_source")
sys.path.insert(0, os.path.abspath(SRC))
from build_posts import lockup, page, shot, TEAL, INDIGO

FOLDER = "Weekly-Posts/" + os.path.basename(HERE)

CSS = """
.ping{position:absolute;left:88px;right:88px;top:650px;height:92px;display:flex;align-items:center;gap:22px;padding:0 32px;border-radius:980px;
      background:rgba(124,140,224,.10);border:2px solid rgba(124,140,224,.6);box-shadow:0 0 40px -12px var(--indigo)}
.ping i{flex:none;width:18px;height:18px;border-radius:50%;background:var(--indigo);box-shadow:0 0 0 8px rgba(124,140,224,.22)}
.ping b{font-weight:700;font-size:36px;letter-spacing:-.02em}
.ping span{margin-left:auto;font-family:var(--mono);font-weight:600;font-size:24px;letter-spacing:.12em;color:var(--indigo)}
.drop{position:absolute;top:742px;height:40px;width:2px;opacity:.7}
.lane{position:absolute;top:782px;height:400px;border-radius:26px;padding:38px 38px 0}
.you{left:88px;width:336px;background:rgba(17,17,19,.6);border:1px dashed rgba(255,255,255,.22)}
.sys{left:448px;width:544px;background:rgba(17,17,19,.9);border:1px solid rgba(79,167,184,.5);box-shadow:0 0 60px -22px var(--teal)}
.lbl{font-family:var(--mono);font-weight:600;font-size:21px;letter-spacing:.18em;text-transform:uppercase;color:var(--muted)}
.sys .lbl{color:var(--teal)}
.you svg{display:block;width:120px;height:120px;margin-top:40px;opacity:.75}
.you p{margin-top:36px;font-weight:700;font-size:40px;line-height:1.12;letter-spacing:-.02em;color:var(--text2)}
.row{display:flex;align-items:center;gap:22px;height:96px;border-top:1px solid rgba(255,255,255,.09);font-weight:600;font-size:36px;letter-spacing:-.02em}
.lbl + .row{border-top:0;margin-top:18px}
.row svg{flex:none;width:46px;height:46px}
"""

KEY = ('<svg viewBox="0 0 48 48" fill="none" stroke="#a1a1a6" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">'
       '<path d="M7 23 24 8l17 15"/><path d="M12 20v20h24V20"/><path d="M20 40V28h8v12"/></svg>')

def tick(c):
    return (f'<svg viewBox="0 0 46 46"><circle cx="23" cy="23" r="21" fill="{c}" fill-opacity=".14" stroke="{c}" stroke-width="2"/>'
            f'<path d="M14 23.5l6.2 6.2L32.5 17" fill="none" stroke="{c}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>')

def post():
    rows = "".join(f'<div class="row">{tick(c)}{t}</div>' for t, c in
                   [("Consent captured", TEAL), ("Follow-up sent", INDIGO), ("Saved in your CRM", TEAL)])
    body = f"""
    <div class="top">{lockup()}<div class="tag">For solo agents</div></div>
    <div style="position:absolute;left:88px;right:88px;top:196px">
      <div class="eyebrow">Working solo</div>
      <h1 style="font-size:86px;margin-top:24px">You can&rsquo;t answer every lead mid-showing.<br><span class="grad">Your system can.</span></h1>
    </div>
    <div class="ping"><i></i><b>New lead arrives</b><span>2:14 PM</span></div>
    <div class="drop" style="left:719px;background:linear-gradient(180deg,var(--indigo),var(--teal))"></div>
    <div class="lane you"><div class="lbl">You</div>{KEY}<p>At a<br>showing</p></div>
    <div class="lane sys"><div class="lbl">Your system</div>{rows}</div>
    <div class="bot"><div class="url">nrgtech.ca</div></div>"""
    return page(1080, 1350, body, CSS)

if __name__ == "__main__":
    shot(post(), f"{FOLDER}/NRGTech-solo-agent-mid-showing-1080x1350.png", 1080, 1350)
