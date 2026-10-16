#!/usr/bin/env python3
"""LinkedIn post 2026-09-30: CASL - consent is a record, not a checkbox (consent-record card diagram).
   Usage: python3 build.py   (renders NRGTech-LinkedIn-casl-consent-record-1200x1200.png next to this file)"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(os.path.dirname(os.path.dirname(HERE)), "_source")
sys.path.insert(0, SRC)
from build_posts import lockup, page, shot, TEAL, INDIGO   # shared brand helpers

FOLDER = os.path.relpath(HERE, os.path.dirname(SRC))              # png path is relative to NRGTech-Social-Media/
PNG = os.path.join(FOLDER, "NRGTech-LinkedIn-casl-consent-record-1200x1200.png")

FIELDS = [("Who", "The contact", TEAL),
          ("What", "Which messages", INDIGO),
          ("When", "Date and time", TEAL),
          ("Where", "The form they used", INDIGO)]

def build():
    rows = "".join(f'<div class="r"><div class="k" style="--c:{c}"><i></i>{k}</div><div class="v">{v}</div>'
                   f'<div class="ok" style="--c:{c}">&#10003;</div></div>' for k, v, c in FIELDS)
    body = f"""
    <div class="top">{lockup()}<div class="tag">CASL &middot; Consent</div></div>
    <div style="position:absolute;left:88px;right:88px;top:200px">
      <h1 style="font-size:96px">Consent is a record,<br><span class="grad">not a checkbox.</span></h1>
    </div>
    <div class="card">
      <div class="hd"><span>consent_record</span><span class="st">Captured at the source</span></div>
      {rows}
    </div>
    <div class="bot"><div class="url">nrgtech.ca</div><div class="tag" style="letter-spacing:.14em">CASL + PIPEDA by design</div></div>"""
    css = f"""
    .card{{position:absolute;left:88px;right:88px;top:490px;border-radius:26px;overflow:hidden;
          background:rgba(17,17,19,.88);border:1px solid rgba(255,255,255,.14);
          box-shadow:0 0 90px -30px rgba(79,167,184,.55)}}
    .hd{{display:flex;justify-content:space-between;align-items:center;height:92px;padding:0 40px;
        border-bottom:1px solid rgba(255,255,255,.10);font-family:var(--mono);font-weight:600;font-size:22px;
        letter-spacing:.12em;color:var(--muted)}}
    .st{{color:{TEAL};text-transform:uppercase;letter-spacing:.16em;padding:10px 20px;border-radius:980px;
        border:1.5px solid rgba(79,167,184,.55);background:rgba(79,167,184,.10);font-size:19px}}
    .r{{display:grid;grid-template-columns:230px 1fr 80px;align-items:center;height:118px;padding:0 40px;
       border-top:1px solid rgba(255,255,255,.07)}}
    .r:nth-of-type(2){{border-top:0}}
    .k{{display:flex;align-items:center;gap:18px;font-family:var(--mono);font-weight:600;font-size:23px;
       letter-spacing:.16em;text-transform:uppercase;color:var(--c)}}
    .k i{{width:12px;height:12px;border-radius:50%;background:var(--c);box-shadow:0 0 0 6px rgba(255,255,255,.06)}}
    .v{{font-size:40px;font-weight:600;letter-spacing:-.015em;color:var(--text)}}
    .ok{{justify-self:end;width:48px;height:48px;border-radius:50%;border:2px solid var(--c);color:var(--c);
        display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:700}}
    .top,.bot{{left:88px;right:88px}}"""
    return page(1200, 1200, body, css)

if __name__ == "__main__":
    shot(build(), PNG, 1200, 1200)
