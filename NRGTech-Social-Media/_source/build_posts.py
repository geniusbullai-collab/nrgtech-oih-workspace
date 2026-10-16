#!/usr/bin/env python3
"""NRGTech introduction posts -> PNG via headless Chrome.
   5 Facebook/Instagram posts (1080x1350, 4:5) + 1 LinkedIn post (1200x1200).
   Usage: python3 build_posts.py [all|fb|li]      (outputs next to this folder)"""
import os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from print_helpers import hub_svg, TEAL, INDIGO   # shared brand graphics (hub diagram)

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.dirname(HERE)
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

CSS = """
@import url('fonts/fonts.css');
:root{--text:#f5f5f7;--text2:#c4c4c8;--muted:#a1a1a6;--teal:#4fa7b8;--teal-hi:#63bccb;--indigo:#7c8ce0;
 --sans:'Inter',-apple-system,'Helvetica Neue',Arial,sans-serif;--mono:'IBM Plex Mono',Menlo,monospace}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#000;color:var(--text);font-family:var(--sans);-webkit-font-smoothing:antialiased;overflow:hidden}
.post{position:relative;overflow:hidden;
 background:radial-gradient(circle at 10% 6%,rgba(79,167,184,.34),rgba(0,0,0,0) 46%),
            radial-gradient(circle at 96% 42%,rgba(124,140,224,.20),rgba(0,0,0,0) 50%),
            radial-gradient(circle at 12% 100%,rgba(79,167,184,.16),rgba(0,0,0,0) 52%),#000}
.dots{position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.075) 1.3px,transparent 1.6px);background-size:30px 30px}
.wm{height:34px;width:auto}
.top{position:absolute;left:88px;top:76px;right:88px;display:flex;align-items:center;justify-content:space-between}
.lock{display:flex;align-items:center;gap:14px;height:34px}
.lock svg{height:34px;width:auto}
.tag{font-family:var(--mono);font-weight:500;font-size:19px;letter-spacing:.18em;text-transform:uppercase;color:var(--muted)}
.bot{position:absolute;left:88px;right:88px;bottom:70px;display:flex;align-items:center;justify-content:space-between}
.url{font-family:var(--mono);font-weight:500;font-size:24px;letter-spacing:.1em;color:var(--text2)}
.prog{display:flex;gap:12px}.prog i{width:12px;height:12px;border-radius:50%;background:rgba(255,255,255,.22)}
.prog i.on{background:var(--teal);box-shadow:0 0 0 5px rgba(79,167,184,.22)}
.eyebrow{font-family:var(--mono);font-weight:600;font-size:23px;letter-spacing:.2em;text-transform:uppercase;color:var(--teal)}
h1{font-weight:800;letter-spacing:-.035em;line-height:1.02;text-wrap:balance}
.grad{background:linear-gradient(100deg,var(--teal-hi),var(--indigo));-webkit-background-clip:text;background-clip:text;color:transparent}
.pill{display:inline-flex;align-items:center;gap:14px;padding:26px 46px;border-radius:980px;background:var(--teal);color:#04141a;font-weight:700;font-size:34px;letter-spacing:-.01em}
"""

def icon(h, extra=""):
    return (f'<svg {extra} style="height:{h}px;width:auto" viewBox="11 9 44.5 48" xmlns="http://www.w3.org/2000/svg">'
            f'<line x1="18" y1="16" x2="48" y2="22" stroke="{INDIGO}" stroke-width="2.5" stroke-linecap="round"/>'
            f'<line x1="48" y1="22" x2="28" y2="50" stroke="{TEAL}" stroke-width="2.5" stroke-linecap="round"/>'
            f'<line x1="28" y1="50" x2="18" y2="16" stroke="{TEAL}" stroke-width="2.5" stroke-linecap="round"/>'
            f'<circle cx="18" cy="16" r="6" fill="{TEAL}"/><circle cx="48" cy="22" r="6.5" fill="{INDIGO}"/>'
            f'<circle cx="28" cy="50" r="6" fill="{TEAL}"/></svg>')

def lockup():
    return f'<div class="lock">{icon(34)}<img class="wm" src="assets/wordmark-teal-hires.png"></div>'

def chrome_bar(idx, tag):
    dots = "".join(f'<i class="{"on" if i == idx else ""}"></i>' for i in range(5))
    return (f'<div class="top">{lockup()}<div class="tag">{tag}</div></div>'
            f'<div class="bot"><div class="url">nrgtech.ca</div><div class="prog">{dots}</div></div>')

def page(w, h, body, extra_css=""):
    return (f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}'
            f'html,body{{width:{w}px;height:{h}px}}.post{{width:{w}px;height:{h}px}}{extra_css}</style></head>'
            f'<body><div class="post"><div class="dots"></div>{body}</div></body></html>')

# ---------------------------------------------------------------- FB / IG posts (1080 x 1350)
def post1():   # Meet NRGTech
    net = (f'<svg style="position:absolute;left:0;top:0" width="1080" height="1350" viewBox="0 0 1080 1350" xmlns="http://www.w3.org/2000/svg">'
           f'<g stroke-width="1.6" stroke-opacity=".32"><line x1="900" y1="210" x2="1000" y2="330" stroke="{TEAL}"/><line x1="1000" y1="330" x2="950" y2="470" stroke="{INDIGO}"/>'
           f'<line x1="900" y1="210" x2="950" y2="470" stroke="{TEAL}"/><line x1="900" y1="930" x2="1000" y2="1040" stroke="{INDIGO}"/>'
           f'<line x1="1000" y1="1040" x2="960" y2="1150" stroke="{TEAL}"/><line x1="900" y1="930" x2="960" y2="1150" stroke="{TEAL}"/></g>'
           f'<g fill-opacity=".8"><circle cx="900" cy="210" r="6" fill="{TEAL}"/><circle cx="1000" cy="330" r="6" fill="{INDIGO}"/><circle cx="950" cy="470" r="6" fill="{TEAL}"/>'
           f'<circle cx="900" cy="930" r="6" fill="{INDIGO}"/><circle cx="1000" cy="1040" r="6" fill="{TEAL}"/><circle cx="960" cy="1150" r="6" fill="{INDIGO}"/></g></svg>')
    body = net + chrome_bar(0, "Now introducing") + f"""
    <div style="position:absolute;left:0;right:0;top:190px;display:flex;justify-content:center">
      <div style="position:relative;width:400px;height:400px;display:flex;align-items:center;justify-content:center">
        <div style="position:absolute;inset:-90px;background:radial-gradient(circle,rgba(79,167,184,.30),rgba(124,140,224,.10) 45%,rgba(0,0,0,0) 68%)"></div>
        <div style="position:absolute;inset:0;border-radius:50%;border:2px solid rgba(255,255,255,.10)"></div>
        <div style="position:absolute;inset:44px;border-radius:50%;border:2px solid rgba(79,167,184,.28)"></div>
        {icon(232, 'style="position:relative"')}
      </div></div>
    <div style="position:absolute;left:88px;right:88px;top:700px">
      <div class="eyebrow">Meet NRGTech</div>
      <h1 style="font-size:88px;margin-top:26px;white-space:nowrap">Real Estate's<br><span class="grad">Digital Foundation.</span></h1>
      <p style="margin-top:38px;font-size:35px;line-height:1.38;color:var(--text2);max-width:800px">Websites, CRM, marketing and AI &mdash; built exclusively for Canadian real estate.</p>
    </div>"""
    return page(1080, 1350, body)

def post2():   # after the lead
    steps = [("Lead arrives", "From your website, ads and AI search"),
             ("Routed", "To the right agent, instantly"),
             ("Followed up", "Automatically, so none go cold"),
             ("Marketed to", "Nurtured until they're ready"),
             ("Measured", "So you know what's working")]
    rows = ""
    for i, (t, d) in enumerate(steps):
        col = TEAL if i % 2 == 0 else INDIGO
        rows += (f'<div class="st"><div class="nd" style="--c:{col}"><b>{i+1}</b></div>'
                 f'<div><div class="stt">{t}</div><div class="std">{d}</div></div></div>')
    body = chrome_bar(1, "After the lead") + f"""
    <div style="position:absolute;left:88px;right:88px;top:200px">
      <div class="eyebrow">Where we're different</div>
      <h1 style="font-size:82px;margin-top:24px">Most platforms stop at lead capture. <span class="grad">We start there.</span></h1>
    </div>
    <div class="flow">{rows}</div>"""
    css = """
    .flow{position:absolute;left:88px;right:88px;top:640px;display:flex;flex-direction:column;gap:0}
    .flow:before{content:'';position:absolute;left:33px;top:36px;bottom:70px;width:2px;background:linear-gradient(180deg,var(--teal),var(--indigo));opacity:.55}
    .st{display:flex;align-items:center;gap:36px;height:118px;position:relative}
    .nd{width:68px;height:68px;border-radius:50%;background:#0a0a0c;border:2px solid var(--c);display:flex;align-items:center;justify-content:center;flex:none;box-shadow:0 0 0 8px rgba(0,0,0,1),0 0 30px -4px var(--c)}
    .nd b{font-family:var(--mono);font-weight:600;font-size:26px;color:var(--c)}
    .stt{font-weight:700;font-size:42px;letter-spacing:-.02em}
    .std{font-size:27px;color:var(--muted);margin-top:4px}"""
    return page(1080, 1350, body, css)

def post3():   # one team / hub
    body = chrome_bar(2, "One team") + f"""
    <div style="position:absolute;left:88px;right:88px;top:200px">
      <div class="eyebrow">Everything, connected</div>
      <h1 style="font-size:72px;margin-top:22px;white-space:nowrap">Your Website.<br>Your CRM.<br>Your Marketing.<br><span class="grad">One Team.</span></h1>
    </div>
    <div style="position:absolute;left:100px;right:100px;top:640px">{hub_svg(True, 30)}</div>"""
    return page(1080, 1350, body)

def post4():   # proof
    items = ["AI valuation assistant", "Custom CRM &amp; admin hub", "MLS and commercial data feeds", "60+ article resource library"]
    lis = "".join(f'<div class="li"><i></i>{t}</div>' for t in items)
    body = chrome_bar(3, "Built in production") + f"""
    <div style="position:absolute;left:88px;right:88px;top:200px">
      <div class="eyebrow">Ottawa Ideal Homes</div>
      <h1 style="font-size:88px;margin-top:24px">Built for a real practice <span class="grad">first.</span></h1>
      <p style="margin-top:34px;font-size:35px;line-height:1.4;color:var(--text2)">Our founder, Narges Shahsavarani, built this platform for her own real estate practice &mdash; then opened it to Canadian agents, teams and brokerages.</p>
    </div>
    <div class="card"><div class="ct">Running live today</div>{lis}</div>"""
    css = """
    .card{position:absolute;left:88px;right:88px;top:700px;padding:44px 48px 40px;border-radius:26px;background:rgba(17,17,19,.86);border:1px solid rgba(255,255,255,.14)}
    .ct{font-family:var(--mono);font-weight:600;font-size:21px;letter-spacing:.18em;text-transform:uppercase;color:var(--muted);margin-bottom:22px}
    .li{display:flex;align-items:center;gap:22px;font-size:37px;font-weight:600;letter-spacing:-.015em;padding:15px 0;border-top:1px solid rgba(255,255,255,.08)}
    .li:first-of-type{border-top:0}
    .li i{width:14px;height:14px;border-radius:50%;background:var(--teal);box-shadow:0 0 0 6px rgba(79,167,184,.2);flex:none}
    .li:nth-of-type(even) i{background:var(--indigo);box-shadow:0 0 0 6px rgba(124,140,224,.2)}"""
    return page(1080, 1350, body, css)

def post5():   # CTA
    steps = [("Take the free 2-minute AI assessment", TEAL), ("Get a tailored plan within 24 hours", INDIGO), ("See it live in a demo", TEAL)]
    rows = "".join(f'<div class="s"><span style="color:{c}">{i+1}</span>{t}</div>' for i, (t, c) in enumerate(steps))
    body = chrome_bar(4, "Get started") + f"""
    <div style="position:absolute;left:88px;right:88px;top:200px">
      <div class="eyebrow">Start here</div>
      <h1 style="font-size:96px;margin-top:24px">See your plan before you <span class="grad">pay anything.</span></h1>
    </div>
    <div class="steps">{rows}</div>
    <div style="position:absolute;left:88px;right:88px;top:1060px">
      <div class="pill">Start your free assessment <span style="font-size:38px">&rarr;</span></div>
      <div style="margin-top:26px;font-family:var(--mono);font-weight:500;font-size:24px;letter-spacing:.06em;color:var(--text2)">nrgtech.ca/nrg-ai &middot; link in bio</div>
    </div>"""
    css = """
    .steps{position:absolute;left:88px;right:88px;top:600px;display:flex;flex-direction:column;gap:22px}
    .s{display:flex;align-items:center;gap:30px;padding:30px 36px;border-radius:22px;background:rgba(17,17,19,.86);border:1px solid rgba(255,255,255,.12);font-size:37px;font-weight:600;letter-spacing:-.015em}
    .s span{font-family:var(--mono);font-weight:600;font-size:34px;width:60px;height:60px;border-radius:50%;border:2px solid currentColor;display:flex;align-items:center;justify-content:center;flex:none}
    """
    return page(1080, 1350, body, css)

# ---------------------------------------------------------------- LinkedIn (1200 x 1200)
def li_post():
    # the three-node mesh logo, enlarged, each node = one pillar of the platform
    S = 11.5                          # scale of the logo's own coordinates; a = (640, 170)
    def P(x, y): return ((x - 18) * S + 640, (y - 16) * S + 170)
    a, b, c = P(18, 16), P(48, 22), P(28, 50)
    svg = f"""<svg style="position:absolute;left:0;top:0" width="1200" height="1200" viewBox="0 0 1200 1200" xmlns="http://www.w3.org/2000/svg">
      <defs><radialGradient id="g"><stop offset="0" stop-color="{TEAL}" stop-opacity=".30"/><stop offset="1" stop-color="{TEAL}" stop-opacity="0"/></radialGradient></defs>
      <circle cx="{(a[0]+b[0]+c[0])/3:.0f}" cy="{(a[1]+b[1]+c[1])/3:.0f}" r="380" fill="url(#g)"/>
      <line x1="{a[0]:.0f}" y1="{a[1]:.0f}" x2="{b[0]:.0f}" y2="{b[1]:.0f}" stroke="{INDIGO}" stroke-width="5" stroke-linecap="round"/>
      <line x1="{b[0]:.0f}" y1="{b[1]:.0f}" x2="{c[0]:.0f}" y2="{c[1]:.0f}" stroke="{TEAL}" stroke-width="5" stroke-linecap="round"/>
      <line x1="{c[0]:.0f}" y1="{c[1]:.0f}" x2="{a[0]:.0f}" y2="{a[1]:.0f}" stroke="{TEAL}" stroke-width="5" stroke-linecap="round"/>
      <circle cx="{a[0]:.0f}" cy="{a[1]:.0f}" r="44" fill="{TEAL}" fill-opacity=".16"/><circle cx="{a[0]:.0f}" cy="{a[1]:.0f}" r="21" fill="{TEAL}" stroke="#000" stroke-width="5"/>
      <circle cx="{b[0]:.0f}" cy="{b[1]:.0f}" r="44" fill="{INDIGO}" fill-opacity=".16"/><circle cx="{b[0]:.0f}" cy="{b[1]:.0f}" r="22" fill="{INDIGO}" stroke="#000" stroke-width="5"/>
      <circle cx="{c[0]:.0f}" cy="{c[1]:.0f}" r="44" fill="{TEAL}" fill-opacity=".16"/><circle cx="{c[0]:.0f}" cy="{c[1]:.0f}" r="21" fill="{TEAL}" stroke="#000" stroke-width="5"/>
    </svg>"""
    lab = lambda x, y, t, anc: (f'<div class="nl" style="left:{x:.0f}px;top:{y:.0f}px;transform:translate({"-100%" if anc=="e" else "0"},-50%);text-align:{"right" if anc=="e" else "left"}">{t}</div>')
    labels = (lab(a[0] - 46, a[1], "Your<br>Website", "e") + lab(b[0] - 70, b[1] - 78, "Your CRM", "s") + lab(c[0] + 46, c[1], "Your<br>Marketing", "s"))
    body = svg + labels + f"""
    <div class="top">{lockup()}<div class="tag">Introducing</div></div>
    <div style="position:absolute;left:88px;right:88px;top:640px">
      <h1 style="font-size:96px;line-height:1.02">We build what happens <span class="grad">after the lead arrives.</span></h1>
      <p style="margin-top:34px;font-size:34px;line-height:1.4;color:var(--text2);max-width:900px">NRGTech is the digital foundation for Canadian real estate: website, CRM, marketing and AI &mdash; one team.</p>
    </div>
    <div class="bot"><div class="url">nrgtech.ca</div><div class="tag" style="letter-spacing:.14em">Real Estate's Digital Foundation</div></div>"""
    css = """.nl{position:absolute;font-weight:700;font-size:34px;line-height:1.15;letter-spacing:-.02em;color:var(--text)}
    .top,.bot{left:88px;right:88px}"""
    return page(1200, 1200, body, css)

JOBS = {
    "fb": [("Facebook-Instagram-Posts/NRGTech-post-1-meet-NRGTech-1080x1350.png", post1, 1080, 1350),
           ("Facebook-Instagram-Posts/NRGTech-post-2-after-the-lead-1080x1350.png", post2, 1080, 1350),
           ("Facebook-Instagram-Posts/NRGTech-post-3-one-team-1080x1350.png", post3, 1080, 1350),
           ("Facebook-Instagram-Posts/NRGTech-post-4-built-for-a-real-practice-1080x1350.png", post4, 1080, 1350),
           ("Facebook-Instagram-Posts/NRGTech-post-5-start-here-1080x1350.png", post5, 1080, 1350)],
    "li": [("LinkedIn-Post/NRGTech-LinkedIn-intro-post-1200x1200.png", li_post, 1200, 1200)],
}

def shot(html, png, w, h):
    tmp = os.path.join(HERE, "_tmp_" + os.path.basename(png).replace(".png", ".html"))
    open(tmp, "w").write(html)
    subprocess.run([CHROME, "--headless", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
                    f"--window-size={w},{h + 200}", f"--screenshot={os.path.join(OUT, png)}",
                    "--virtual-time-budget=4000", "file://" + tmp], check=True, capture_output=True)
    os.remove(tmp)
    # window includes extra height; crop to exact canvas
    from PIL import Image
    p = os.path.join(OUT, png); im = Image.open(p).convert("RGB")
    im.crop((0, 0, w, h)).save(p, optimize=True)
    print("built", png, Image.open(p).size)

if __name__ == "__main__":
    which = sys.argv[1] if len(sys.argv) > 1 else "all"
    for k, jobs in JOBS.items():
        if which in ("all", k):
            for png, fn, w, h in jobs: shot(fn(), png, w, h)
