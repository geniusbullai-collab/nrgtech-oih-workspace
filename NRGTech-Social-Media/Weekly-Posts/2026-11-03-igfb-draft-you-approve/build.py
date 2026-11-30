#!/usr/bin/env python3
"""IG/FB post 2026-11-03: NRG Agent spotlight (in development). "Every message is a draft. You approve it with one tap."
   Big-type statement + a draft-approval card (Approve / Edit) with a touch ripple; a second card peeks out behind it.
   First IG/FB post on the LIGHT site theme (nrgtech.ca since 2026-10-27).
   Usage: python3 build.py   (renders NRGTech-draft-you-approve-1080x1350.png next to this file)"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(os.path.dirname(os.path.dirname(HERE)), "_source")
sys.path.insert(0, SRC)
from build_posts import lockup, icon, page, shot, TEAL, INDIGO   # shared brand helpers

FOLDER = os.path.relpath(HERE, os.path.dirname(SRC))              # png path is relative to NRGTech-Social-Media/
PNG = os.path.join(FOLDER, "NRGTech-draft-you-approve-1080x1350.png")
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

CHECK = ('<svg viewBox="0 0 24 24" fill="none" stroke="#04141a" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">'
         '<path d="M4 12.5l5.2 5L20 7"/></svg>')

def build():
    # the drafted text is shown as neutral placeholder bars: no invented client words, no claims
    bars = "".join(f'<i style="width:{w}%"></i>' for w in (94, 82, 88, 46))
    body = f"""
    <div class="top">{lockup()}<div class="tag">In development</div></div>
    <div style="position:absolute;left:88px;right:88px;top:186px">
      <div class="eyebrow" style="color:{TEAL_INK}">NRG Agent</div>
      <h1 style="font-size:78px;margin-top:22px">Every message<br>is a draft.<br><span class="grad">You approve it<br>with one tap.</span></h1>
    </div>
    <div class="glow"></div>
    <div class="card back"></div>
    <div class="card">
      <div class="ch"><div class="av">{icon(26)}</div><div><div class="ct">Draft reply</div><div class="cs">New lead &middot; website</div></div><em>Ready</em></div>
      <div class="bars">{bars}</div>
      <div class="acts">
        <div class="btn ok">{CHECK}Approve<span class="rip"></span></div>
        <div class="btn ed">Edit</div>
      </div>
    </div>
    <p class="note">It sends on its own only when you say so.</p>
    <div class="bot"><div class="url">nrgtech.ca/nrg-agent</div><div class="tag" style="letter-spacing:.14em">Join the waitlist</div></div>"""
    css = LIGHT + f"""
    .glow{{position:absolute;left:140px;top:560px;width:800px;height:640px;border-radius:50%;
          background:radial-gradient(closest-side,rgba(79,167,184,.30),rgba(107,121,214,.14) 55%,transparent)}}
    .card{{position:absolute;left:88px;right:88px;top:660px;height:440px;border-radius:36px;background:#fff;
           border:1px solid rgba(19,19,26,.10);box-shadow:0 40px 90px -30px rgba(31,125,144,.35),0 2px 0 rgba(255,255,255,.8) inset;
           padding:36px 40px 40px;display:flex;flex-direction:column}}
    .card.back{{left:124px;right:124px;top:634px;height:160px;background:#fbfbfc;opacity:.9;box-shadow:0 20px 50px -30px rgba(31,125,144,.3)}}
    .note{{position:absolute;left:88px;right:88px;top:1146px;font-size:30px;font-weight:500;letter-spacing:-.01em;color:var(--text2)}}
    .ch{{display:flex;align-items:center;gap:20px}}
    .av{{width:70px;height:70px;border-radius:50%;background:#eef5f7;border:1px solid rgba(79,167,184,.35);display:flex;align-items:center;justify-content:center;flex:none}}
    .ct{{font-weight:700;font-size:32px;letter-spacing:-.015em}}
    .cs{{font-family:var(--mono);font-weight:500;font-size:19px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);margin-top:6px}}
    .ch em{{margin-left:auto;font-style:normal;font-family:var(--mono);font-weight:600;font-size:17px;letter-spacing:.14em;text-transform:uppercase;
            color:{TEAL_INK};background:rgba(79,167,184,.14);padding:10px 18px;border-radius:980px}}
    .bars{{margin-top:34px;display:flex;flex-direction:column;gap:18px;flex:1}}
    .bars i{{display:block;height:22px;border-radius:11px;background:#e9ecf1}}
    .acts{{display:flex;align-items:center;gap:22px;margin-top:30px}}
    .btn{{position:relative;display:inline-flex;align-items:center;gap:14px;height:88px;padding:0 44px;border-radius:980px;font-weight:700;font-size:32px;letter-spacing:-.01em}}
    .btn svg{{width:32px;height:32px}}
    .btn.ok{{background:{TEAL};color:#04141a;box-shadow:0 16px 36px -14px rgba(31,125,144,.6)}}
    .btn.ed{{border:2px solid rgba(19,19,26,.16);color:var(--text2)}}
    .rip{{position:absolute;right:-26px;bottom:-26px;width:72px;height:72px;border-radius:50%;border:4px solid {INDIGO_LT};
          background:rgba(107,121,214,.18);box-shadow:0 0 0 14px rgba(107,121,214,.14)}}
    .rip:after{{content:'';position:absolute;left:50%;top:50%;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:{INDIGO_LT}}}"""
    return page(1080, 1350, body, css)

if __name__ == "__main__":
    shot(build(), PNG, 1080, 1350)
