#!/usr/bin/env python3
"""IG/FB post 2026-10-01: Feature spotlight, Home Evaluation + automatic CMA report as a seller lead magnet
   (in production at Ottawa Ideal Homes). Single 1080x1350 PNG: a UI-style mockup (address form -> inbox card).
   Usage: python3 build.py"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "..", "_source")
sys.path.insert(0, os.path.abspath(SRC))
from build_posts import lockup, page, shot, TEAL, INDIGO

FOLDER = "Weekly-Posts/" + os.path.basename(HERE)

CSS = """
.win{position:absolute;left:88px;right:88px;border-radius:26px;background:rgba(17,17,19,.9);border:1px solid rgba(255,255,255,.14);overflow:hidden}
.bar{display:flex;align-items:center;gap:10px;padding:20px 28px;border-bottom:1px solid rgba(255,255,255,.08)}
.bar i{width:13px;height:13px;border-radius:50%;background:rgba(255,255,255,.18)}
.bar span{margin-left:16px;font-family:var(--mono);font-weight:500;font-size:19px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
.lbl{font-family:var(--mono);font-weight:600;font-size:20px;letter-spacing:.16em;text-transform:uppercase;color:var(--muted)}
.field{display:flex;align-items:center;gap:18px;height:92px;padding:0 30px;border-radius:18px;background:#0b0b0d;border:2px solid rgba(79,167,184,.55);
       box-shadow:0 0 34px -10px var(--teal);font-size:34px;color:var(--muted)}
.field svg{width:34px;height:34px;flex:none}
.btn{display:inline-flex;align-items:center;gap:12px;padding:22px 40px;border-radius:980px;background:var(--teal);color:#04141a;font-weight:700;font-size:31px}
.link{position:absolute;left:50%;width:2px;background:linear-gradient(180deg,var(--teal),var(--indigo));opacity:.7}
.ldot{position:absolute;left:50%;width:18px;height:18px;margin-left:-8px;border-radius:50%;background:var(--indigo);box-shadow:0 0 0 7px rgba(124,140,224,.22)}
.lead{display:flex;align-items:center;gap:28px;padding:34px 36px}
.av{flex:none;width:84px;height:84px;border-radius:22px;background:rgba(124,140,224,.14);border:2px solid var(--indigo);display:flex;align-items:center;justify-content:center}
.av svg{width:44px;height:44px}
.lt{font-weight:700;font-size:40px;letter-spacing:-.02em}
.ld{font-size:28px;color:var(--text2);margin-top:6px}
.chip{margin-left:auto;flex:none;font-family:var(--mono);font-weight:600;font-size:21px;letter-spacing:.1em;color:var(--teal);padding:12px 18px;border-radius:12px;border:1.5px solid rgba(79,167,184,.5);background:rgba(79,167,184,.08)}
.foot{font-family:var(--mono);font-weight:500;font-size:23px;letter-spacing:.08em;color:var(--text2)}
.foot b{color:var(--teal);font-weight:600}
"""

PIN = (f'<svg viewBox="0 0 24 24"><path d="M12 21s-6.5-6.1-6.5-11.2A6.5 6.5 0 0 1 18.5 9.8C18.5 14.9 12 21 12 21z" fill="none" '
       f'stroke="{TEAL}" stroke-width="2"/><circle cx="12" cy="9.8" r="2.4" fill="{TEAL}"/></svg>')
DOC = (f'<svg viewBox="0 0 24 24" fill="none" stroke="{INDIGO}" stroke-width="2" stroke-linejoin="round">'
       f'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 13h6M9 17h4" stroke-linecap="round"/></svg>')

def post():
    body = f"""
    <div class="top">{lockup()}<div class="tag">Feature spotlight</div></div>
    <div style="position:absolute;left:88px;right:88px;top:196px">
      <div class="eyebrow">Home Evaluation</div>
      <h1 style="font-size:84px;margin-top:24px">&ldquo;What&rsquo;s my home worth?&rdquo;<br><span class="grad" style="white-space:nowrap">Now it&rsquo;s a seller lead.</span></h1>
    </div>
    <div class="win" style="top:610px">
      <div class="bar"><i></i><i></i><i></i><span>Your website</span></div>
      <div style="padding:34px 36px 38px">
        <div class="field">{PIN}Enter your address</div>
        <div style="margin-top:26px"><div class="btn">Get my evaluation <span>&rarr;</span></div></div>
      </div>
    </div>
    <div class="link" style="top:949px;height:33px"></div>
    <div class="ldot" style="top:957px"></div>
    <div class="win" style="top:982px">
      <div class="lead">
        <div class="av">{DOC}</div>
        <div><div class="lt">New seller lead</div><div class="ld">CMA report, built automatically</div></div>
        <div class="chip">PDF</div>
      </div>
    </div>
    <div style="position:absolute;left:88px;right:88px;top:1176px" class="foot">Live today at <b>Ottawa Ideal Homes</b></div>
    <div class="bot" style="bottom:56px"><div class="url">nrgtech.ca</div></div>"""
    return page(1080, 1350, body, CSS)

if __name__ == "__main__":
    shot(post(), f"{FOLDER}/NRGTech-home-evaluation-cma-1080x1350.png", 1080, 1350)
