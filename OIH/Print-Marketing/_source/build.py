#!/usr/bin/env python3
"""Builds the Ottawa Ideal Homes print-marketing kit.

Usage:  python3 build.py [all|card|brochure|postcard|notecard|calendar|magnet|imprints|gifttag|doorhanger]
Needs:  Google Chrome (headless -> exact-size vector PDFs), PyMuPDF (previews, checks),
        fontTools (outlined vector text for promo-product imprints), OpenCV (QR decode check).

Design system = the OIH brand kit (project memory): off-black #1D1D1F, white, slate #6E6E73,
off-white #F5F5F7, hairline #D2D2D7, Inter only. Every contact / licensing string comes from the
constants below so one edit updates every piece. Copy is taken from ottawaidealhomes.ca (services,
neighbourhood write-ups, Narges's bio) — nothing is invented about her credentials or results.
"""
import calendar, datetime, html, os, re, subprocess, sys
import fitz  # PyMuPDF

HERE = os.path.dirname(os.path.abspath(__file__))
KIT = os.path.dirname(HERE)
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

# ---------- one source of truth for every printed fact ----------
NAME = "Narges Shahsavarani"
TITLE = "REALTOR®"
ROLE = "Founder & CEO, Ottawa Ideal Homes"
BRAND = "Ottawa Ideal Homes"
BROKERAGE = "Royal LePage Team Realty, Brokerage"
IOO = "Independently Owned and Operated"
PHONE = "(613) 263-4943"
EMAIL = "narges@ottawaidealhomes.ca"
WEB = "ottawaidealhomes.ca"
OFFICE = "1723 Carling Avenue, Suite 1, Ottawa, ON K2A 1C8"
AREAS = "Ottawa · Kanata · Nepean · Barrhaven · Orléans · Gatineau"
DISCLAIMER = "Not intended to solicit buyers or sellers currently under contract with a brokerage."
YEAR = 2027

INK, GREY, SOFT, LINE, MUTED = "#1d1d1f", "#6e6e73", "#f5f5f7", "#d2d2d7", "#a1a1a6"
H_PATH = "M48,24 L26,38 L26,105 L48,105 L48,76 L79,76 L79,105 L101,105 L101,38 L79,24 L79,58 L48,58 Z"

def esc(t): return html.escape(t, quote=True)

def hmark(h, color=INK, style=""):
    """The H logo as inline vector, h = height (CSS length)."""
    return (f'<svg viewBox="26 24 75 81" style="height:{h};width:auto;display:block;{style}" '
            f'xmlns="http://www.w3.org/2000/svg"><path fill="{color}" d="{H_PATH}"/></svg>')

def hai(size_pt, color=INK):
    """The HAI wordmark: logo-H + a touch of space + "AI" (the only correct way to set it)."""
    return (f'<span style="display:inline-flex;align-items:baseline;gap:{size_pt*0.08:.2f}pt;white-space:nowrap">'
            f'<svg viewBox="26 24 75 81" style="height:{size_pt*0.72:.2f}pt;width:auto;position:relative;top:{size_pt*0.02:.2f}pt" '
            f'xmlns="http://www.w3.org/2000/svg"><path fill="{color}" d="{H_PATH}"/></svg>'
            f'<span>AI</span></span>')

def qr(key, size, light="#ffffff"):
    raw = open(os.path.join(HERE, f"assets/qr-{key}.svg")).read()
    # segno writes width/height in modules but no viewBox, so the code would not scale to the box.
    w = re.search(r'<svg[^>]*\bwidth="([\d.]+)"', raw).group(1)
    h = re.search(r'<svg[^>]*\bheight="([\d.]+)"', raw).group(1)
    raw = re.sub(r'(<svg[^>]*?)\s(width|height)="[\d.]+"', r'\1', raw, count=1)
    raw = re.sub(r'(<svg[^>]*?)\s(width|height)="[\d.]+"', r'\1', raw, count=1)
    raw = raw.replace('<svg ', f'<svg viewBox="0 0 {w} {h}" preserveAspectRatio="xMidYMid meet" shape-rendering="crispEdges" '
                      f'style="width:{size};height:{size};display:block;background:{light}" ', 1)
    return raw

FONT_CSS = "".join(
    f"@font-face{{font-family:'Inter';src:url('fonts/Inter-{w}.ttf') format('truetype');font-weight:{w};font-style:normal}}"
    for w in (400, 500, 600, 700, 800))

def page_css(w, h):
    return f"""{FONT_CSS}
@page{{size:{w}in {h}in;margin:0}}
*{{box-sizing:border-box;margin:0;padding:0}}
html,body{{background:#fff}}
body{{font-family:'Inter',Helvetica,Arial,sans-serif;color:{INK};-webkit-font-smoothing:antialiased;
  -webkit-print-color-adjust:exact;print-color-adjust:exact;font-feature-settings:'kern' 1}}
.page{{width:{w}in;height:{h}in;position:relative;overflow:hidden;page-break-after:always;break-after:page}}
.page:last-child{{page-break-after:auto;break-after:auto}}
.abs{{position:absolute}}
.eyebrow{{font-weight:600;text-transform:uppercase;letter-spacing:.14em;color:{GREY}}}
.grey{{color:{GREY}}}
"""

def doc(w, h, pages, extra_css=""):
    body = "".join(f'<div class="page" style="{st}">{inner}</div>' for st, inner in pages)
    return (f'<!doctype html><html><head><meta charset="utf-8"><style>{page_css(w, h)}{extra_css}</style></head>'
            f'<body>{body}</body></html>')

def brokerage_block(size_pt=6, color=GREY, strong=INK, center=False, disclaimer=False):
    al = "center" if center else "left"
    d = f'<div style="margin-top:{size_pt*0.25:.1f}pt;color:{color};font-size:{size_pt*0.92:.2f}pt">{esc(DISCLAIMER)}</div>' if disclaimer else ""
    return (f'<div style="text-align:{al};line-height:1.3;font-size:{size_pt}pt">'
            f'<div style="font-weight:600;color:{strong}">{esc(BROKERAGE)}</div>'
            f'<div style="color:{color}">{esc(IOO)}</div>{d}</div>')

# ======================================================================================
# 01 Business card — 3.5 x 2 in, 0.125 bleed
# ======================================================================================
def build_card():
    B = 0.125
    W, H = 3.5 + 2 * B, 2 + 2 * B
    panel_x = B + 2.22
    front = f"""
<!-- 2026-10-14: portrait on the LEFT, bleeding off the left edge (user's choice), copy on the right —
     her body is turned toward the viewer's right, so she faces the text. portrait-cutout-card.png =
     the same cut-out with the far (right) sleeve faded out so it never runs under the copy — the
     blazer is cream, so the fade is invisible on white stock. -->
<img src="assets/portrait-cutout-card.png" class="abs" style="height:{H-0.5:.3f}in;bottom:0;left:-0.3in">
<div class="abs" style="left:{B+1.75}in;top:{B+0.18}in">{hmark('0.27in')}</div>
<div class="abs" style="left:{B+1.75}in;top:{B+0.66}in;width:1.65in">
  <div style="font-size:10.2pt;font-weight:600;letter-spacing:-.01em;line-height:1.1">{esc(NAME)}</div>
  <div style="font-size:6.3pt;font-weight:500;margin-top:2.2pt">{esc(TITLE)}</div>
  <div style="font-size:6.3pt;color:{GREY};margin-top:.8pt">{esc(ROLE)}</div>
</div>
<div class="abs" style="left:{B+1.75}in;top:{B+1.13}in;font-size:6.7pt;line-height:1.5">
  <div style="font-weight:600">{esc(PHONE)}</div><div>{esc(EMAIL)}</div><div>{esc(WEB)}</div>
</div>
<div class="abs" style="left:{B+1.75}in;bottom:{B+0.15}in">{brokerage_block(5.4)}</div>"""
    back = f"""
<div class="abs" style="inset:0;background:{INK}"></div>
<div class="abs" style="left:{B+0.24}in;top:{B+0.32}in">{hmark('0.5in', '#ffffff')}</div>
<div class="abs" style="left:{B+0.24}in;top:{B+1.0}in;color:#fff;width:2.1in">
  <div style="font-size:11pt;font-weight:600;letter-spacing:-.01em">{esc(BRAND)}</div>
  <div style="font-size:6.2pt;color:{MUTED};margin-top:2.5pt;letter-spacing:.02em">Buy · Sell · Rent · Commercial</div>
  <div style="font-size:6.8pt;margin-top:6pt;font-weight:500">{esc(WEB)}</div>
</div>
<div class="abs" style="right:{B+0.22}in;top:{B+0.36}in;width:0.9in;text-align:center">
  <div style="background:#fff;border-radius:.06in;padding:.02in">{qr('card', '0.86in')}</div>
  <div style="font-size:4.8pt;font-weight:600;letter-spacing:.16em;color:{MUTED};margin-top:5pt">SCAN TO VISIT</div>
</div>"""
    return W, H, B, [("background:#fff", front), ("", back)]

# ======================================================================================
# 02 Tri-fold brochure — letter 11 x 8.5 in, letter fold, 0.125 bleed
#   outside L->R: flap (3.625) | back (3.6875) | front cover (3.6875)
#   inside  L->R: P1 (3.6875)  | P2 (3.6875)   | flap (3.625, folds in first)
# ======================================================================================
SERVICES = [
    ("Residential Buy & Sell", "Buying or selling in Ottawa, done right.",
     "From first showing to closing day, get a clear, personalized roadmap and expert representation at every step."),
    ("Rental Services", "Find the right place, faster.",
     "We help you navigate Ottawa’s rental market, refine your search, and secure a home that actually fits your life."),
    ("Commercial Services", "Commercial real estate, simplified.",
     "From site selection to lease negotiation, we help you evaluate, plan, and prepare for the right commercial property."),
    ("Property Valuation", "Know what your property is really worth.",
     "Get a clear, data-driven valuation and a strategy to maximize its value and return."),
    ("Mortgage Consultation", "Financing made clear.",
     "We walk you through your mortgage options, eligibility, and the smartest path to approval."),
    ("Renovation", "Renovate with confidence.",
     "We help you evaluate ideas, estimate costs, and plan projects that add real value to your home."),
]

def service_html(eyebrow, title, teaser, first=False):
    return (f'<div style="padding:{0 if first else 21}pt 0 21pt 0;{"" if first else f"border-top:0.6pt solid {LINE};"}">'
            f'<div class="eyebrow" style="font-size:7pt">{esc(eyebrow)}</div>'
            f'<div style="font-size:14pt;font-weight:600;letter-spacing:-.012em;line-height:1.16;margin-top:5pt">{esc(title)}</div>'
            f'<div class="grey" style="font-size:9.4pt;line-height:1.52;margin-top:6pt">{esc(teaser)}</div></div>')

def build_brochure():
    B = 0.125
    W, H = 11 + 2 * B, 8.5 + 2 * B
    FLAP, STD = 3.625, 3.6875
    pad = 0.36  # inside each panel, keeps text 0.36" off folds and trim

    def panel(x0, w, inner, bg="transparent", extra_left=0.0, extra_right=0.0):
        # x0/w in trim coordinates; bleed added on outer edges via extra_* so backgrounds reach the cut
        return (f'<div class="abs" style="left:{B + x0 - extra_left}in;top:0;width:{w + extra_left + extra_right}in;height:{H}in;background:{bg}">'
                f'<div class="abs" style="left:{extra_left + pad}in;top:{B + pad}in;width:{w - 2*pad}in;height:{8.5 - 2*pad}in;display:flex;flex-direction:column">{inner}</div></div>')

    # outside: flap (Meet Narges)
    meet = f"""
<div class="eyebrow" style="font-size:7pt">Meet Narges</div>
<div style="font-size:19pt;font-weight:600;letter-spacing:-.015em;line-height:1.12;margin-top:8pt">Analytical rigour.<br>Genuine warmth.</div>
<div style="font-size:8.7pt;line-height:1.55;margin-top:12pt">{esc(NAME)} is the Founder &amp; CEO of {esc(BRAND)} and a {esc(TITLE)} with {esc(BROKERAGE)}.</div>
<div style="margin-top:12pt;border-top:0.6pt solid {LINE}">
  {''.join(f'<div style="font-size:8.3pt;padding:6.5pt 0;border-bottom:0.6pt solid {LINE}"><span style="font-weight:600">{a}</span><span class="grey"> {b}</span></div>' for a, b in [
      ("P.Eng.", "Professional Engineer"),
      ("MBA,", "Sprott School of Business, Carleton University"),
      ("PhD,", "Information Management, Carleton University"),
      ("20 years", "as a Nepean resident"),
      ("English &amp; Farsi,", "fluent in both")])}
</div>
<div class="eyebrow" style="font-size:6.6pt;margin-top:14pt">Specialties</div>
<div style="font-size:8.3pt;line-height:1.55;margin-top:4pt">Residential &amp; commercial · Luxury properties · New condominiums · First-time buyers · Investment properties · Military &amp; RCMP relocations</div>
<div class="eyebrow" style="font-size:6.6pt;margin-top:14pt">Beyond real estate</div>
<div style="font-size:8.3pt;line-height:1.55;margin-top:4pt">Co-founder of BB Cafe Ottawa, a Persian-inspired café and patisserie in Nepean · Traveller to 40+ countries · Hiker, cyclist, boater and dog lover</div>
<div style="margin-top:auto;font-size:10pt;font-weight:500;line-height:1.4;letter-spacing:-.005em">“For Narges, real estate has always been about relationships first.”</div>"""

    # outside: back panel (contact)
    back = f"""
<div class="eyebrow" style="font-size:7pt">Get in touch</div>
<div style="font-size:22pt;font-weight:600;letter-spacing:-.02em;margin-top:6pt">Let’s talk.</div>
<div class="grey" style="font-size:8.8pt;line-height:1.5;margin-top:6pt">Call, email, or book a free, no-obligation consultation — whatever is easiest for you.</div>
<div style="margin-top:14pt">
  {''.join(f'<div style="padding:6pt 0;border-top:0.6pt solid {LINE}"><div class="eyebrow" style="font-size:6pt">{k}</div><div style="font-size:9pt;font-weight:{fw};margin-top:1.5pt;line-height:1.35">{v}</div></div>' for k, v, fw in [
      ("Phone", esc(PHONE), 600), ("Email", esc(EMAIL), 500), ("Web", esc(WEB), 500), ("Office", esc(OFFICE), 400)])}
</div>
<div style="display:flex;gap:11pt;align-items:center;margin-top:14pt">
  {qr('brochure', '1.1in')}
  <div style="font-size:8.3pt;line-height:1.4"><div style="font-weight:600">Scan to book a free consultation</div><div class="grey" style="margin-top:2pt">{esc(WEB)}/consultation</div></div>
</div>
<div class="grey" style="font-size:7.4pt;line-height:1.45;margin-top:12pt">Serving {esc(AREAS)}</div>
<div style="margin-top:auto">{brokerage_block(6.4, disclaimer=True)}</div>"""

    # outside: front cover
    cover_img = (f'<div class="abs" style="left:{B + FLAP + STD}in;top:{B + 4.55}in;width:{STD + B}in;bottom:0;overflow:hidden">'
                 f'<img src="assets/portrait-cutout.png" class="abs" style="height:3.2in;bottom:0;left:{STD/2 - 0.02:.3f}in;transform:translateX(-50%)"></div>')
    front = f"""
{hmark('0.46in')}
<div class="eyebrow" style="font-size:7.2pt;margin-top:16pt">{esc(BRAND)}</div>
<div style="font-size:23pt;font-weight:600;letter-spacing:-.02em;line-height:1.08;margin-top:7pt">Buying or selling in Ottawa, done right.</div>
<div class="grey" style="font-size:8.6pt;margin-top:9pt;line-height:1.45">Residential · Commercial · Rentals · Valuation · Mortgage · Renovation</div>
<div style="margin-top:14pt;font-size:10pt;font-weight:600">{esc(NAME)}</div>
<div class="grey" style="font-size:7.6pt;margin-top:1.5pt">{esc(TITLE)} · {esc(BROKERAGE)}</div>"""

    outside = (panel(0, FLAP, meet, extra_left=B)
               + panel(FLAP, STD, back)
               + cover_img
               + panel(FLAP + STD, STD, front, extra_right=B))

    # inside: services (P1, P2) + tools (flap, dark)
    p1 = (f'<div class="eyebrow" style="font-size:7pt">How we can help</div>'
          f'<div style="font-size:19pt;font-weight:600;letter-spacing:-.015em;line-height:1.12;margin:8pt 0 18pt">Every kind of move, one trusted advisor.</div>'
          + "".join(service_html(*s, first=(i == 0)) for i, s in enumerate(SERVICES[:3])))
    p2 = "".join(service_html(*s, first=(i == 0)) for i, s in enumerate(SERVICES[3:])) + (
        f'<div style="margin-top:auto;background:{SOFT};border-radius:10pt;padding:12pt 13pt">'
        f'<div style="font-size:9.5pt;font-weight:600">Free, no-obligation consultation</div>'
        f'<div class="grey" style="font-size:8pt;line-height:1.45;margin-top:3pt">Pick a topic and a time that suits you at {esc(WEB)}/consultation</div></div>')
    tools = [
        ("Home Evaluation", "See what your home could sell for, built on recent comparable sales near you.", f"{WEB}/home-evaluation"),
        (None, "Ask our AI assistant anything about buying, selling or renting in Ottawa — any time.", f"{WEB}/hai"),
        ("Listing Search", "Search Ottawa-area homes by price, location, beds and baths.", f"{WEB}/search"),
        ("Money Tools", "Mortgage payments, pre-approval and net-proceeds estimates in a few clicks.", f"{WEB}/mortgage-calculator"),
    ]
    flap_in = (f'<div class="eyebrow" style="font-size:7pt;color:{MUTED}">Free on our website</div>'
               f'<div style="font-size:19pt;font-weight:600;letter-spacing:-.015em;line-height:1.12;margin:8pt 0 16pt;color:#fff">Smart tools for smart moves.</div>'
               + "".join(
                   f'<div style="padding:11pt 0;border-top:0.6pt solid rgba(255,255,255,.18)">'
                   f'<div style="font-size:11pt;font-weight:600;color:#fff">{hai(11, "#ffffff") if t is None else esc(t)}</div>'
                   f'<div style="font-size:8.3pt;line-height:1.5;color:#c7c7cc;margin-top:3pt">{esc(d)}</div>'
                   f'<div style="font-size:7.6pt;font-weight:500;color:#fff;margin-top:4pt">{esc(u)}</div></div>'
                   for t, d, u in tools)
               + f'<div style="margin-top:auto">{hmark("0.34in", "#ffffff")}<div style="font-size:8.4pt;font-weight:600;color:#fff;margin-top:7pt">{esc(BRAND)}</div></div>')
    inside = (panel(0, STD, p1, extra_left=B)
              + panel(STD, STD, p2)
              + panel(2 * STD, FLAP, flap_in, bg=INK, extra_right=B))
    return W, H, B, [("", outside), ("", inside)]

# ======================================================================================
# 03 "What's your home worth?" postcard — 9 x 6 in landscape, 0.125 bleed
# ======================================================================================
def check(color=INK, size="0.14in"):
    return (f'<svg viewBox="0 0 16 16" style="width:{size};height:{size};flex-shrink:0;margin-top:1pt" xmlns="http://www.w3.org/2000/svg">'
            f'<circle cx="8" cy="8" r="7.3" fill="none" stroke="{color}" stroke-width="1.2"/>'
            f'<path d="M4.6 8.3l2.2 2.2 4.6-4.9" fill="none" stroke="{color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>')

def build_postcard():
    B = 0.125
    W, H = 9 + 2 * B, 6 + 2 * B
    front = f"""
<div class="abs" style="inset:0;background:{INK}"></div>
<div class="abs" style="right:-0.45in;top:{B+0.35}in;opacity:.07">{hmark('5.7in', '#ffffff')}</div>
<div class="abs" style="left:{B+0.55}in;top:{B+0.55}in">{hmark('0.5in', '#ffffff')}</div>
<div class="abs" style="left:{B+0.55}in;top:{B+1.55}in;width:5.9in;color:#fff">
  <div class="eyebrow" style="font-size:9pt;color:{MUTED}">Free home evaluation</div>
  <div style="font-size:44pt;font-weight:600;letter-spacing:-.025em;line-height:1.02;margin-top:10pt">What’s your home worth today?</div>
  <div style="font-size:13pt;line-height:1.45;color:#c7c7cc;margin-top:14pt;width:5.2in">A clear, data-driven estimate for your Ottawa home, built on recent comparable sales. Scan the code on the back.</div>
</div>
<div class="abs" style="left:{B+0.55}in;bottom:{B+0.5}in;color:#fff;font-size:9pt;font-weight:600">{esc(BRAND)}<span style="font-weight:400;color:{MUTED}"> · {esc(WEB)}</span></div>"""
    back = f"""
<div class="abs" style="left:{B+4.62}in;top:{B+0.45}in;bottom:{B+0.45}in;border-left:0.6pt solid {LINE}"></div>
<div class="abs" style="left:{B+0.45}in;top:{B+0.45}in;width:3.85in;height:{6-0.9}in;display:flex;flex-direction:column">
  <div style="font-size:15pt;font-weight:600;letter-spacing:-.015em;line-height:1.15">Curious what your home would sell for?</div>
  <div style="font-size:8.6pt;line-height:1.5;margin-top:7pt" class="grey">Ottawa’s market moves quickly. Scan the code for a free home evaluation built on recent comparable sales — and if you’d like, I’ll walk you through the numbers in person. No pressure, no obligation.</div>
  <div style="display:flex;align-items:center;gap:11pt;margin-top:12pt">
    {qr('value', '1.18in')}
    <div style="font-size:8.2pt;line-height:1.45"><div style="font-weight:600">Scan for your free evaluation</div><div class="grey" style="margin-top:2pt">{esc(WEB)}/home-evaluation</div></div>
  </div>
  <!-- portrait sits LEFT of the text: she is turned toward the viewer's right, i.e. toward the copy -->
  <div style="display:flex;align-items:center;gap:12pt;margin-top:auto">
    <div style="width:.72in;height:.72in;border-radius:50%;overflow:hidden;flex-shrink:0">
      <img src="assets/portrait-head.png" style="width:100%;height:100%;display:block">
    </div>
    <div style="font-size:8pt;line-height:1.4;flex:1"><div style="font-size:9.5pt;font-weight:600">{esc(NAME)}</div>
      <div class="grey">{esc(TITLE)} · {esc(ROLE)}</div><div style="font-weight:600;margin-top:1.5pt">{esc(PHONE)} · <span style="font-weight:400">{esc(EMAIL)}</span></div></div>
  </div>
  <div style="margin-top:9pt">{brokerage_block(5.9, disclaimer=True)}</div>
</div>
<!-- right half: the top-right corner (about 2" x 1.2") stays clear for Canada Post's postage indicia -->
<div class="abs" style="left:{B+4.95}in;top:{B+1.45}in;width:3.6in;height:{6-1.9}in;display:flex;flex-direction:column">
  <div class="eyebrow" style="font-size:6.8pt">What you’ll get</div>
  {''.join(f'<div style="display:flex;gap:7pt;align-items:flex-start;margin-top:6pt;font-size:8.6pt;line-height:1.35">{check()}<div>{t}</div></div>' for t in [
      "An estimated value range for your home",
      "The recent comparable sales behind it",
      "A downloadable PDF report, emailed to you",
      "An optional walkthrough with Narges — no obligation"])}
  <div class="eyebrow" style="font-size:6.8pt;margin-top:15pt">How it works</div>
  <div style="display:flex;gap:8pt;margin-top:7pt">
    {''.join(f'<div style="flex:1;border-top:1.2pt solid {INK};padding-top:5pt"><div style="font-size:12pt;font-weight:700">{n}</div><div style="font-size:7.8pt;line-height:1.35;margin-top:2pt">{t}</div></div>' for n, t in [
        ("1", "Scan the code with your phone"), ("2", "Tell us a little about your home"), ("3", "Get your estimate and report")])}
  </div>
  <div class="eyebrow" style="font-size:6.8pt;margin-top:15pt">Why Narges</div>
  <div style="font-size:8.4pt;line-height:1.5;margin-top:5pt">15 years of local experience · P.Eng., MBA and PhD — a data-first approach · Fluent in English and Farsi</div>
  <div class="grey" style="font-size:7.4pt;line-height:1.45;margin-top:auto">Serving {esc(AREAS)}</div>
</div>"""
    return W, H, B, [("", front), ("background:#fff", back)]

# ======================================================================================
# 04 Thank-you card — 5 x 7 folded (flat 10 x 7), 0.125 bleed. Outside: black. Inside: white (write-in).
#   Front: the logo in a gold ring above "Thank you." and the homepage's Ottawa skyline at night.
#   Back : the Google-review ask (3 steps + QR), a referral line and contact details.
# ======================================================================================
GOLD, GOLD_HI = "#c9a86a", "#e9c77b"

def skyline_night(view_x=380, view_w=560):
    """The homepage hero skyline (assets/skyline-source.svg, lifted from worker.js) recoloured for a
    night scene: white line work, copper-green roofs, windows lit gold. Moving parts are dropped."""
    svg = open(os.path.join(HERE, "assets/skyline-source.svg"), encoding="utf-8").read()
    svg = svg.replace('preserveAspectRatio="none"', 'preserveAspectRatio="xMidYMax meet"').replace('class="skyline-svg"', 'class="sky-night"')
    svg = re.sub(r'viewBox="[^"]+"', f'viewBox="{view_x} 0 {view_w} 220"', svg, count=1)
    css = f"""<style>
.sky-night *{{animation:none!important}}
.sky-night .sk-line{{fill:none;stroke:#ececf0;stroke-width:1.35;stroke-linecap:round;stroke-linejoin:round;opacity:.92}}
.sky-night .sk-silver{{fill:#3a3a3f}} .sky-night .sk-spider{{fill:#ececf0;opacity:.8}}
.sky-night .sk-roof,.sky-night .sk-tower-roof{{fill:#6F978E;opacity:.92}}
.sky-night .sk-glass{{fill:#26323b;opacity:.95}} .sky-night .sk-glass-light{{fill:{GOLD};opacity:.55}}
.sky-night .sk-win{{fill:{GOLD};opacity:.34}} .sky-night .sk-win-lit{{fill:{GOLD_HI};opacity:.96}}
.sky-night .sk-greenery,.sky-night .sk-tree-canopy,.sky-night .sk-hill{{fill:#3f6b50;opacity:.88}}
.sky-night .sk-tree-trunk{{fill:#5a4632;opacity:.9}} .sky-night .sk-blossom-canopy{{fill:#b8849a;opacity:.62}}
.sky-night .sk-water-wave{{fill:#3d6f96;opacity:.4}}
.sky-night .sk-hwy-l,.sky-night .sk-hwy-r,.sky-night .sk-subway,.sky-night .sk-bridge-car,.sky-night .sk-leaf,.sky-night .sk-petal,.sky-night .sk-hotspots,.sky-night .sk-hotspot{{display:none}}
</style>"""
    return css + svg

def build_notecard():
    B = 0.125
    PW, PH = 5.0, 7.0                     # one folded panel
    W, H = 2 * PW + 2 * B, PH + 2 * B
    front_x = B + PW                      # right half of the outside sheet = the front
    seal = (f'<div style="width:1.08in;height:1.08in;border-radius:50%;border:1.1pt solid {GOLD};display:flex;align-items:center;justify-content:center">'
            f'<div style="width:.9in;height:.9in;border-radius:50%;border:.5pt solid rgba(201,168,106,.45);display:flex;align-items:center;justify-content:center">{hmark("0.44in", "#ffffff")}</div></div>')
    front = f"""
<div class="abs" style="left:{front_x}in;top:0;width:{PW + B}in;height:{H}in;overflow:hidden">
  <div class="abs" style="left:0;right:{B}in;top:{B + 0.95}in;display:flex;flex-direction:column;align-items:center;text-align:center;color:#fff">
    {seal}
    <div style="font-size:40pt;font-weight:600;letter-spacing:-.03em;line-height:1;margin-top:26pt">Thank you.</div>
    <div style="font-size:11pt;line-height:1.45;color:#c7c7cc;margin-top:11pt">for trusting me with your home.</div>
    <div style="width:.5in;height:1pt;background:{GOLD};margin-top:15pt"></div>
    <div class="eyebrow" style="font-size:6.8pt;color:{MUTED};margin-top:11pt">{esc(BRAND)}</div>
  </div>
  <div class="abs" style="left:-0.02in;width:{PW + B + 0.04}in;bottom:{B + 0.28}in;height:2.05in">{skyline_night()}</div>
</div>"""
    steps = [("1", "Scan the code with your phone camera."), ("2", "Tap the stars."), ("3", "Share a line or two about working together.")]
    back = f"""
<div class="abs" style="left:{B + 0.5}in;top:{B + 0.55}in;width:{PW - 1.0}in;height:{PH - 1.1}in;display:flex;flex-direction:column;color:#fff">
  <div class="eyebrow" style="font-size:7pt;color:{GOLD}">One small favour</div>
  <div style="font-size:21pt;font-weight:600;letter-spacing:-.02em;line-height:1.1;margin-top:8pt">Loved working together?</div>
  <div style="font-size:9.2pt;line-height:1.5;color:#c7c7cc;margin-top:8pt">A quick Google review helps other Ottawa families find the right help — and it means the world to me.</div>
  <div style="display:flex;gap:16pt;align-items:center;margin-top:16pt">
    <div style="flex-shrink:0;text-align:center">
      <div style="background:#fff;border-radius:.07in;padding:.035in">{qr('review', '1.3in')}</div>
      <div style="font-size:6.4pt;letter-spacing:.14em;font-weight:600;color:{MUTED};margin-top:6pt">TAKES ABOUT A MINUTE</div>
    </div>
    <div>
      {''.join(f'<div style="display:flex;gap:8pt;align-items:flex-start;margin-bottom:9pt"><div style="flex-shrink:0;width:.21in;height:.21in;border-radius:50%;border:.9pt solid {GOLD};color:{GOLD};font-size:7.5pt;font-weight:700;display:flex;align-items:center;justify-content:center">{n}</div><div style="font-size:8.8pt;line-height:1.35;padding-top:1pt">{esc(t)}</div></div>' for n, t in steps)}
    </div>
  </div>
  <div style="border-top:.6pt solid rgba(255,255,255,.18);margin-top:16pt;padding-top:13pt;font-size:9pt;line-height:1.5">
    <span style="font-weight:600">Know someone thinking of buying, selling or renting?</span>
    <span style="color:#c7c7cc"> A referral is the greatest compliment I can receive.</span>
  </div>
  <div style="margin-top:14pt">
    <div class="eyebrow" style="font-size:6.6pt;color:{GOLD}">Stay in touch</div>
    <div style="display:grid;grid-template-columns:auto 1fr;column-gap:10pt;row-gap:3pt;margin-top:6pt;font-size:8.4pt;line-height:1.35">
      <span style="color:{MUTED}">Instagram</span><span>@ottawaidealhomes</span>
      <span style="color:{MUTED}">Facebook</span><span>/Ottawaidealhomes</span>
      <span style="color:{MUTED}">YouTube</span><span>@NRGdiaries</span>
      <span style="color:{MUTED}">LinkedIn</span><span>/in/nshahsavarani</span>
    </div>
  </div>
  <div style="margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end">
    <div style="font-size:8.2pt;line-height:1.5">
      <div style="font-size:10pt;font-weight:600">{esc(NAME)}, {esc(TITLE)}</div>
      <div style="color:#c7c7cc">{esc(PHONE)} · {esc(EMAIL)}</div>
      <div style="color:#c7c7cc">{esc(WEB)}</div>
      <div style="margin-top:7pt">{brokerage_block(5.8, color=MUTED, strong='#ffffff')}</div>
    </div>
    {hmark('0.34in', '#ffffff')}
  </div>
</div>"""
    outside = f'<div class="abs" style="inset:0;background:{INK}"></div>' + back + front
    inside = (f'<div class="abs" style="left:{B + PW}in;top:{B}in;width:{PW}in;height:{PH}in;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding-bottom:.45in">'
              f'{hmark("0.22in")}<div class="eyebrow" style="font-size:5.6pt;margin-top:6pt">{esc(BRAND)}</div></div>')
    return W, H, B, [("", outside), ("background:#fff", inside)]

# ======================================================================================
# 05 2027 wall calendar — 8.5 x 11 portrait pages (wire-o at top), 0.125 bleed, 14 pages
# ======================================================================================
def easter(y):  # Anonymous Gregorian algorithm
    a, b, c = y % 19, y // 100, y % 100
    d, e = b // 4, b % 4
    f = (b + 8) // 25; g = (b - f + 1) // 3
    h = (19 * a + b - d - g + 15) % 30
    i, k = c // 4, c % 4
    l = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 22 * l) // 451
    month = (h + l - 7 * m + 114) // 31; day = ((h + l - 7 * m + 114) % 31) + 1
    return datetime.date(y, month, day)

def nth_weekday(y, m, weekday, n):  # weekday 0=Mon; n>=1
    d = datetime.date(y, m, 1)
    d += datetime.timedelta(days=(weekday - d.weekday()) % 7)
    return d + datetime.timedelta(weeks=n - 1)

def holidays(y):
    """Returns {date: (label, statutory_in_Ontario)} — every date computed by its rule, none typed in."""
    e = easter(y)
    victoria = datetime.date(y, 5, 24)
    while victoria.weekday() != 0: victoria -= datetime.timedelta(days=1)   # Monday on or before May 24
    H = {
        datetime.date(y, 1, 1): ("New Year’s Day", True),
        nth_weekday(y, 2, 0, 3): ("Family Day", True),
        datetime.date(y, 2, 14): ("Valentine’s Day", False),
        nth_weekday(y, 3, 6, 2): ("Daylight saving begins", False),
        e - datetime.timedelta(days=2): ("Good Friday", True),
        e: ("Easter Sunday", False),
        nth_weekday(y, 5, 6, 2): ("Mother’s Day", False),
        victoria: ("Victoria Day", True),
        nth_weekday(y, 6, 6, 3): ("Father’s Day", False),
        datetime.date(y, 7, 1): ("Canada Day", True),
        nth_weekday(y, 8, 0, 1): ("Civic Holiday", False),
        nth_weekday(y, 9, 0, 1): ("Labour Day", True),
        nth_weekday(y, 10, 0, 2): ("Thanksgiving", True),
        datetime.date(y, 10, 31): ("Halloween", False),
        nth_weekday(y, 11, 6, 1): ("Daylight saving ends", False),
        datetime.date(y, 11, 11): ("Remembrance Day", False),
        datetime.date(y, 12, 25): ("Christmas Day", True),
        datetime.date(y, 12, 26): ("Boxing Day", True),
    }
    return H

# Neighbourhood write-ups are the site's own (COMMUNITY_DETAIL_PAGES heroTitle / heroSub).
FEATURES = {
    1: ("tool", "Start the year with a number", "What is your home worth in 2027?",
        "Get a free, data-driven home evaluation built on recent comparable sales near you.", f"{WEB}/home-evaluation"),
    2: ("area", "kanata"), 3: ("area", "barrhaven"),
    4: ("tool", "Spring market", "Every Ottawa listing, in one search.",
        "Search Ottawa-area homes by price, location, beds and baths — and save the ones you love.", f"{WEB}/search"),
    5: ("area", "westboro"), 6: ("area", "orleans"),
    7: ("tool", "Questions at 11 pm?", "HAI_TITLE",
        "Our AI assistant answers questions about buying, selling or renting in Ottawa, any time of day.", f"{WEB}/hai"),
    8: ("area", "manotick"), 9: ("area", "nepean"),
    10: ("tool", "Know your budget", "Pre-approval, made clear.",
         "Estimate how much you could be approved for, your payments, and what a sale would net you.", f"{WEB}/pre-approval-estimator"),
    11: ("area", "centretown"), 12: ("area", "gatineau"),
}
TIPS = {
    1: "In deep cold, keep indoor humidity around 30–40% to limit condensation on windows.",
    2: "Test your smoke and carbon-monoxide alarms, and replace the batteries.",
    3: "Check your furnace filter — most need changing every one to three months.",
    4: "Clear the eavestroughs and make sure downspouts drain away from your foundation.",
    5: "Have your air conditioner serviced before the first heat wave.",
    6: "Walk the deck and fence: fix loose boards and reseal wood where it’s worn.",
    7: "Clean the dryer vent and lint trap — lint build-up is a common fire risk.",
    8: "Moving this year? Book movers early; late summer is the busiest season.",
    9: "Book your furnace inspection before the heating season starts.",
    10: "Disconnect garden hoses and shut off outside taps before the first freeze.",
    11: "Seal drafts around windows and doors with weatherstripping and caulk.",
    12: "Keep walkways clear and salted, and use only outdoor-rated holiday lights.",
}

def load_neighbourhoods():
    """Pulls heroTitle/heroSub for each neighbourhood straight from worker.js, so print matches the site."""
    src = open(os.path.join(KIT, "..", "..", "worker.js"), encoding="utf-8").read()
    i = src.index("const COMMUNITY_DETAIL_PAGES = {")
    out = {}
    for slug in ("kanata", "barrhaven", "westboro", "orleans", "manotick", "nepean", "centretown", "gatineau"):
        j = src.index(f"\n  {slug}: {{", i)
        chunk = src[j:j + 6000]
        label = re.search(r'label: "([^"]+)"', chunk).group(1)
        title = re.search(r'heroTitle: "([^"]+)"', chunk).group(1)
        sub = re.search(r'heroSub: "([^"]+)"', chunk).group(1)
        fix = lambda t: html.unescape(t).replace("&mdash;", "—").replace("'", "’")
        out[slug] = (fix(label), fix(title), fix(sub))
    return out

def month_grid(y, m, hol, top, left, width, rows_h):
    cal = calendar.Calendar(firstweekday=6)  # Sunday first
    weeks = cal.monthdatescalendar(y, m)
    col = width / 7
    row_h = rows_h / len(weeks)
    heads = "".join(f'<div class="abs eyebrow" style="left:{left + i*col + 0.06:.3f}in;top:{top:.3f}in;font-size:6.6pt">{d}</div>'
                    for i, d in enumerate(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]))
    cells = []
    gtop = top + 0.24
    for r, wk in enumerate(weeks):
        for c, d in enumerate(wk):
            x, yy = left + c * col, gtop + r * row_h
            inm = d.month == m
            label, stat = hol.get(d, (None, False)) if inm else (None, False)
            num_style = f"font-size:10pt;font-weight:{700 if stat else 500};color:{INK if inm else '#c7c7cc'}"
            badge = ""
            if stat:
                num_style += ";background:" + INK + ";color:#fff;border-radius:50%;width:.26in;height:.26in;display:flex;align-items:center;justify-content:center;font-size:9pt"
            lab = f'<div style="font-size:5.9pt;line-height:1.25;color:{GREY};margin-top:3pt">{esc(label)}</div>' if label else ""
            cells.append(f'<div class="abs" style="left:{x:.3f}in;top:{yy:.3f}in;width:{col:.3f}in;height:{row_h:.3f}in;border-top:0.6pt solid {LINE};padding:.05in .06in">'
                         f'<div style="{num_style}">{d.day}</div>{lab}</div>')
    return heads + "".join(cells)

def mini_month(y, m, hol, width_in):
    cal = calendar.Calendar(firstweekday=6)
    cw = width_in / 7
    heads = "".join(f'<div class="abs" style="left:{c*cw:.3f}in;top:0;width:{cw:.3f}in;text-align:center;font-size:6.2pt;font-weight:600;color:{GREY}">{d}</div>'
                    for c, d in enumerate("SMTWTFS"))
    cells = []
    for r, wk in enumerate(cal.monthdatescalendar(y, m)):
        for c, d in enumerate(wk):
            if d.month != m: continue
            stat = hol.get(d, (None, False))[1]
            dot = (f'<span style="display:inline-flex;align-items:center;justify-content:center;width:.2in;height:.2in;border-radius:50%;background:{INK};color:#fff;font-weight:700">{d.day}</span>'
                   if stat else str(d.day))
            cells.append(f'<div class="abs" style="left:{c*cw:.3f}in;top:{0.2 + r*0.24:.3f}in;width:{cw:.3f}in;height:.22in;display:flex;align-items:center;justify-content:center;font-size:7.6pt">{dot}</div>')
    return f'<div style="position:relative;height:1.7in;margin-top:6pt">{heads}{"".join(cells)}</div>'

def build_calendar():
    B = 0.125
    W, H = 8.5 + 2 * B, 11 + 2 * B
    hood = load_neighbourhoods()
    hol = holidays(YEAR)
    L, R = B + 0.5, B + 0.5  # page side margins
    inner_w = 8.5 - 1.0
    footer = (f'<div class="abs" style="left:{L}in;right:{R}in;bottom:{B+0.38}in;display:flex;justify-content:space-between;align-items:flex-end;border-top:0.6pt solid {LINE};padding-top:7pt">'
              f'<div style="display:flex;align-items:center;gap:7pt">{hmark("0.2in")}'
              f'<div style="font-size:7pt;line-height:1.35"><span style="font-weight:600">{esc(NAME)}, {esc(TITLE)}</span> · {esc(PHONE)} · {esc(WEB)}</div></div>'
              f'<div style="font-size:5.9pt;line-height:1.3;text-align:right;color:{GREY}"><div style="font-weight:600;color:{INK}">{esc(BROKERAGE)}</div>{esc(IOO)}</div></div>')
    pages = []
    # cover
    cover = f"""
<div class="abs" style="left:{L}in;top:{B+2.1}in">{hmark('0.55in')}</div>
<div class="abs eyebrow" style="left:{L}in;top:{B+2.95}in;font-size:9pt">{esc(BRAND)}</div>
<div class="abs" style="left:{L-0.06}in;top:{B+3.2}in;font-size:130pt;font-weight:600;letter-spacing:-.045em;line-height:1">{YEAR}</div>
<div class="abs" style="left:{L}in;top:{B+5.15}in;font-size:21pt;font-weight:500;letter-spacing:-.015em">A year at home in Ottawa.</div>
<!-- portrait bottom-LEFT, contact block bottom-right: she is turned toward the viewer's right, so she faces the copy -->
<div class="abs" style="left:0;right:0;top:{B+5.2}in;bottom:0;overflow:hidden">
  <img src="assets/portrait-cutout.png" class="abs" style="height:3.5in;bottom:0;left:{L}in">
</div>
<div class="abs" style="left:{L+4.9}in;bottom:{B+0.8}in;width:2.6in">
  <div style="font-size:14pt;font-weight:600">{esc(NAME)}</div>
  <div class="grey" style="font-size:9pt;margin-top:2pt">{esc(TITLE)}<br>{esc(ROLE)}</div>
  <div style="font-size:9.5pt;font-weight:600;margin-top:10pt">{esc(PHONE)}</div>
  <div style="font-size:9pt;margin-top:1.5pt">{esc(EMAIL)}</div>
  <div style="font-size:9pt;margin-top:1.5pt">{esc(WEB)}</div>
  <div style="margin-top:12pt">{brokerage_block(6.8)}</div>
</div>"""
    pages.append(("background:#fff", cover))
    for m in range(1, 13):
        f = FEATURES[m]
        if f[0] == "area":
            label, title, sub = hood[f[1]]
            dark = False
            eyebrow = "Neighbourhood spotlight"
            title_html = esc(title); body = esc(sub); link = f"{WEB}/resources/community-hub/{f[1]}"
        else:
            _, eyebrow, title, body, link = f
            dark = True
            title_html = (f'Ask {hai(27, "#ffffff")}.' if title == "HAI_TITLE" else esc(title)); body = esc(body)
        bg, fg, sub_c, eb_c = (INK, "#fff", "#c7c7cc", MUTED) if dark else (SOFT, INK, GREY, GREY)
        mname = calendar.month_name[m]
        feat = f"""
<div class="abs" style="left:0;right:0;top:{B+0.62}in;height:3.72in;background:{bg}"></div>
<div class="abs" style="right:{R}in;top:{B+0.72}in;font-size:150pt;font-weight:700;letter-spacing:-.06em;line-height:1;color:{fg};opacity:{.07 if not dark else .1}">{m:02d}</div>
<div class="abs" style="left:{L}in;top:{B+1.05}in;width:{inner_w-0.4}in;color:{fg}">
  <div class="eyebrow" style="font-size:8pt;color:{eb_c}">{esc(eyebrow)}</div>
  <div style="font-size:27pt;font-weight:600;letter-spacing:-.02em;line-height:1.08;margin-top:10pt;width:5.6in">{title_html}</div>
  <div style="font-size:11pt;line-height:1.5;margin-top:11pt;color:{sub_c};width:5.3in">{body}</div>
  <div style="font-size:9pt;font-weight:600;margin-top:12pt">{esc(link)}</div>
</div>
<div class="abs" style="left:{L}in;top:{B+3.78}in;width:{inner_w}in;display:flex;gap:10pt;align-items:baseline;color:{fg}">
  <div class="eyebrow" style="font-size:7pt;color:{eb_c};flex-shrink:0">Home tip</div>
  <div style="font-size:9.3pt;line-height:1.45;color:{sub_c}">{esc(TIPS[m])}</div>
</div>
<div class="abs" style="left:{L}in;top:{B+4.62}in;display:flex;align-items:baseline;gap:10pt">
  <div style="font-size:24pt;font-weight:600;letter-spacing:-.02em">{mname}</div>
  <div class="grey" style="font-size:14pt;font-weight:500">{YEAR}</div>
</div>
{month_grid(YEAR, m, hol, B + 5.22, L, inner_w, 4.6)}
{footer}"""
        pages.append(("background:#fff", feat))
    # back cover
    backc = f"""
<div class="abs" style="left:{L}in;top:{B+1.1}in">{hmark('0.5in')}</div>
<div class="abs" style="left:{L}in;top:{B+2.0}in;width:6.8in">
  <div style="font-size:36pt;font-weight:600;letter-spacing:-.025em;line-height:1.06">Thinking about a move in {YEAR}?<br>Let’s talk.</div>
  <div class="grey" style="font-size:12pt;line-height:1.5;margin-top:14pt;width:5.6in">Buying, selling, renting, commercial space or just a question about your home’s value — a free, no-obligation consultation is one call away.</div>
</div>
<div class="abs" style="left:{L}in;top:{B+5.3}in;display:flex;gap:26pt;align-items:center">
  {qr('calendar', '1.5in')}
  <div style="font-size:10pt;line-height:1.55">
    <div style="font-size:14pt;font-weight:600">{esc(NAME)}</div>
    <div class="grey">{esc(TITLE)} · {esc(ROLE)}</div>
    <div style="font-weight:600;margin-top:8pt">{esc(PHONE)}</div>
    <div>{esc(EMAIL)}</div><div>{esc(WEB)}</div>
    <div class="grey" style="margin-top:6pt;font-size:8.8pt">{esc(OFFICE)}</div>
  </div>
</div>
<div class="abs" style="left:{L}in;top:{B+7.35}in;width:3.3in">
  <div style="display:flex;align-items:baseline;gap:6pt"><div style="font-size:12pt;font-weight:600">January</div><div class="grey" style="font-size:10pt">{YEAR+1}</div></div>
  {mini_month(YEAR + 1, 1, holidays(YEAR + 1), 3.3)}
</div>
<div class="abs" style="left:{L}in;bottom:{B+0.8}in;width:{inner_w}in">
  <div class="grey" style="font-size:8pt;margin-bottom:10pt">Serving {esc(AREAS)}</div>
  {brokerage_block(7, disclaimer=True)}
</div>"""
    pages.append(("background:#fff", backc))
    return W, H, B, pages

# ======================================================================================
# 06 2027 fridge magnet — 4 x 6 portrait, 0.125 bleed, year at a glance
# ======================================================================================
def build_magnet():
    # 4.25 x 7.25in trim, matching the Vistaprint magnet die/size guide exactly (screenshot,
    # 2026-09-22): 0.125" bleed (unchanged kit convention) + a measured ~0.375" safety margin
    # from trim on every side, inside which ALL text/logo content must stay (the background
    # fill is still allowed to bleed to the trim edge as usual — only content respects safety).
    B = 0.125
    TRIM_W, TRIM_H = 4.25, 7.25
    SAFE = 0.375
    W, H = TRIM_W + 2 * B, TRIM_H + 2 * B
    hol = holidays(YEAR)
    cal = calendar.Calendar(firstweekday=6)
    L = B + SAFE
    content_w = TRIM_W - 2 * SAFE
    header_h, footer_h, legend_h = 0.78, 1.3, 0.22
    grid_top = B + SAFE + header_h
    grid_h = TRIM_H - 2 * SAFE - header_h - footer_h - legend_h
    col_w, row_h = content_w / 3, grid_h / 4
    blocks = []
    for idx in range(12):
        m = idx + 1
        cx, cy = L + (idx % 3) * col_w, grid_top + (idx // 3) * row_h
        cw = (col_w - 0.1) / 7
        cells = []
        for r, wk in enumerate(cal.monthdatescalendar(YEAR, m)):
            for c, d in enumerate(wk):
                if d.month != m: continue
                stat = hol.get(d, (None, False))[1]
                num = (f'<span style="display:inline-flex;align-items:center;justify-content:center;width:.13in;height:.13in;border-radius:50%;background:{INK};color:#fff;font-weight:700">{d.day}</span>'
                       if stat else str(d.day))
                cells.append(f'<div class="abs" style="left:{c*cw:.3f}in;top:{0.22 + r*0.135:.3f}in;width:{cw:.3f}in;height:.13in;font-size:5.4pt;display:flex;align-items:center;justify-content:center">{num}</div>')
        heads = "".join(f'<div class="abs" style="left:{c*cw:.3f}in;top:.12in;width:{cw:.3f}in;font-size:5pt;text-align:center;color:{GREY};font-weight:600">{s}</div>'
                        for c, s in enumerate("SMTWTFS"))
        blocks.append(f'<div class="abs" style="left:{cx:.3f}in;top:{cy:.3f}in;width:{col_w-0.1:.3f}in;height:{row_h}in">'
                      f'<div style="font-size:6.4pt;font-weight:700;letter-spacing:.12em;text-transform:uppercase">{calendar.month_name[m]}</div>'
                      f'{heads}{"".join(cells)}</div>')
    legend_top = grid_top + grid_h + 0.06
    inner = f"""
<div class="abs" style="left:{L}in;top:{B+SAFE}in;display:flex;align-items:center;gap:7pt">{hmark('0.36in')}
  <div><div style="font-size:10pt;font-weight:600;letter-spacing:-.01em">{esc(BRAND)}</div><div class="grey" style="font-size:6.6pt">{esc(WEB)}</div></div></div>
<div class="abs" style="right:{B+SAFE}in;top:{B+SAFE-0.06}in;font-size:24pt;font-weight:600;letter-spacing:-.03em">{YEAR}</div>
{''.join(blocks)}
<div class="abs" style="left:{L}in;top:{legend_top}in;font-size:5.2pt;color:{GREY};display:flex;align-items:center;gap:3pt">
  <span style="display:inline-block;width:.1in;height:.1in;border-radius:50%;background:{INK}"></span>Ontario statutory holiday</div>
<div class="abs" style="left:0;right:0;bottom:0;height:{B+footer_h}in;background:{INK}"></div>
<!-- footer text is flex-centered in the bar's own (above-trim) height, not just anchored to its
     bottom safety line — that anchoring is what previously let the text overflow the bar's top edge -->
<div class="abs" style="left:{L}in;bottom:{B}in;height:{footer_h}in;width:{content_w}in;display:flex;flex-direction:column;justify-content:center;color:#fff">
  <div style="font-size:9.2pt;font-weight:600">{esc(NAME)}, {esc(TITLE)}</div>
  <div style="font-size:8pt;margin-top:1.5pt">{esc(PHONE)} · {esc(WEB)}</div>
  <div style="margin-top:5pt">{brokerage_block(5.6, color=MUTED, strong='#ffffff')}</div>
</div>"""
    return W, H, B, [("background:#fff", inner)]

# ======================================================================================
# 09a Gift tag — 2 x 3.5 portrait, 0.125 bleed (front + back), keep the top 0.45" clear for the hole
# ======================================================================================
def build_gifttag():
    B = 0.125
    W, H = 2 + 2 * B, 3.5 + 2 * B
    front = f"""
<div class="abs" style="inset:0;background:{INK}"></div>
<div class="abs" style="left:0;right:0;top:{B+1.05}in;display:flex;flex-direction:column;align-items:center;color:#fff">
  {hmark('0.56in', '#ffffff')}
  <div style="font-size:15pt;font-weight:600;letter-spacing:-.02em;margin-top:14pt">Welcome home.</div>
</div>"""
    back = f"""
<div class="abs" style="left:{B+0.2}in;right:{B+0.2}in;top:{B+0.62}in;bottom:{B+0.22}in;display:flex;flex-direction:column">
  <div style="font-size:7.2pt;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:{GREY}">For</div>
  <div style="border-bottom:0.6pt solid {INK};height:.26in"></div>
  <div style="font-size:9pt;font-weight:600;line-height:1.3;margin-top:14pt">Congratulations on your new home.</div>
  <div class="grey" style="font-size:7.4pt;line-height:1.45;margin-top:5pt">Wishing you many happy years here.</div>
  <div style="font-size:8.4pt;font-weight:600;margin-top:8pt">— Narges</div>
  <div style="margin-top:auto;display:flex;align-items:flex-end;gap:5pt">{hmark('0.18in')}{brokerage_block(4.6)}</div>
</div>"""
    return W, H, B, [("", front), ("background:#fff", back)]

# ======================================================================================
# 10 Door hanger — 4.25 x 11 portrait, 0.125 bleed, standard die-cut hang-slot stock.
#   The top 2.0" of BOTH sides is kept fully clear: that's where the vendor's die-cut
#   keyhole slot falls on every standard 4.25x11 door-hanger die we've seen, but the exact
#   slot position/size is vendor-specific — confirm against the chosen printer's template
#   before ordering (see README). A dashed perforation near the bottom turns the lower
#   2.3" into a keep-able mini contact card once the hanger itself is taken off the door.
# ======================================================================================
def build_doorhanger():
    B = 0.125
    W, H = 4.25 + 2 * B, 11 + 2 * B
    SLOT_CLEAR = 2.0     # top clearance for the die-cut hang-slot, both sides
    STRIP_H = 2.3        # kept mini-card below the perforation
    perf_y = B + (11 - STRIP_H)
    L = B + 0.35
    inner_w = 4.25 - 0.7

    gap_top = B + 6.55
    front = f"""
<div class="abs" style="inset:0;background:{INK}"></div>
<!-- top {SLOT_CLEAR}in kept clear on BOTH sides for the die-cut hang-slot -->
<div class="abs" style="left:{L}in;top:{B+SLOT_CLEAR+0.18}in;width:{inner_w}in;color:#fff">
  <div class="eyebrow" style="font-size:7.4pt;color:{MUTED}">A note from Narges</div>
  <div style="font-size:33pt;font-weight:600;letter-spacing:-.02em;line-height:1.05;margin-top:9pt">Sorry I missed you!</div>
  <div style="font-size:9pt;line-height:1.5;color:#c7c7cc;margin-top:10pt">I was in the neighbourhood and wanted to say hello. If you're ever curious what your home is worth in today's market, I'd love to help — free, no obligation.</div>
  <div style="display:flex;align-items:center;gap:10pt;margin-top:16pt">
    {qr('doorhanger', '1.05in')}
    <div style="font-size:8pt;line-height:1.4"><div style="font-weight:600">Scan for your free home evaluation</div><div style="color:{MUTED};margin-top:2pt">{esc(WEB)}/home-evaluation</div></div>
  </div>
  <div style="margin-top:16pt;display:flex;flex-direction:column;gap:6pt">
    {''.join(f'<div style="display:flex;gap:6pt;align-items:flex-start;font-size:8.2pt;line-height:1.35">{check(color="#ffffff", size="0.13in")}<div>{t}</div></div>' for t in [
        "A data-driven estimate, not a guess",
        "Built on recent comparable sales nearby",
        "A free PDF report — no obligation"])}
  </div>
</div>
<div class="abs" style="left:{L}in;right:{B+0.35}in;top:{gap_top}in;height:1.75in;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;border-top:0.6pt solid rgba(255,255,255,.16)">
  {hmark('0.3in', '#ffffff')}
  <div style="font-size:12pt;font-weight:600;letter-spacing:-.01em;margin-top:9pt;color:#fff">{esc(BRAND)}</div>
  <div style="font-size:7.8pt;line-height:1.4;color:{MUTED};margin-top:5pt;max-width:2.9in">A smarter way to buy and sell in Ottawa.</div>
  <div style="font-size:7pt;color:{MUTED};margin-top:10pt">Serving {esc(AREAS)}</div>
</div>
<div class="abs" style="left:0;right:0;top:{perf_y-0.22}in;text-align:center;font-size:6.4pt;letter-spacing:.12em;font-weight:600;color:{MUTED};text-transform:uppercase">- - - Keep this card - - -</div>
<div class="abs" style="left:0;right:0;top:{perf_y}in;bottom:0;background:#fff"></div>
<div class="abs" style="left:{B+0.22}in;right:{B+0.22}in;top:{perf_y}in;border-top:1pt dashed {LINE}"></div>
<div class="abs" style="left:{L}in;right:{B+0.35}in;top:{perf_y+0.24}in;bottom:{B+0.2}in;display:flex;flex-direction:column;justify-content:space-between">
  <!-- portrait | text | QR — she is turned toward the viewer's RIGHT, so the portrait sits LEFT of the copy and faces it -->
  <div style="display:flex;align-items:center;gap:10pt">
    <div style="width:.78in;height:.78in;border-radius:50%;overflow:hidden;flex-shrink:0">
      <img src="assets/portrait-head.png" style="width:100%;height:100%;display:block">
    </div>
    <div style="font-size:7.6pt;line-height:1.4;flex:1">
      <div style="font-size:10pt;font-weight:600">{esc(NAME)}</div>
      <div class="grey">{esc(TITLE)} · {esc(ROLE)}</div>
      <div style="font-weight:600;margin-top:2pt">{esc(PHONE)}</div>
      <div class="grey">{esc(EMAIL)}</div>
    </div>
    {qr('doorhanger', '0.68in')}
  </div>
  {brokerage_block(5.2)}
</div>"""

    back = f"""
<!-- top {SLOT_CLEAR}in kept clear on BOTH sides — same physical die-cut -->
<div class="abs" style="left:{L}in;top:{B+SLOT_CLEAR+0.18}in;width:{inner_w}in">
  <div class="eyebrow" style="font-size:7pt">What you'll get</div>
  {''.join(f'<div style="display:flex;gap:6pt;align-items:flex-start;margin-top:7pt;font-size:8.4pt;line-height:1.35">{check()}<div>{t}</div></div>' for t in [
      "An estimated value range for your home",
      "The recent comparable sales behind it",
      "A downloadable PDF report, emailed to you",
      "An optional walkthrough with Narges — no obligation"])}
  <div class="eyebrow" style="font-size:7pt;margin-top:16pt">How it works</div>
  <div style="display:flex;gap:8pt;margin-top:8pt">
    {''.join(f'<div style="flex:1;border-top:1.2pt solid {INK};padding-top:5pt"><div style="font-size:12pt;font-weight:700">{n}</div><div style="font-size:7.4pt;line-height:1.35;margin-top:2pt">{t}</div></div>' for n, t in [
        ("1", "Scan the code"), ("2", "Tell us about your home"), ("3", "Get your estimate")])}
  </div>
  <div class="eyebrow" style="font-size:7pt;margin-top:16pt">Why Narges</div>
  <div style="font-size:8.2pt;line-height:1.5;margin-top:6pt">15 years of local experience · P.Eng., MBA and PhD — a data-first approach · Fluent in English and Farsi</div>
  <div class="grey" style="font-size:7pt;line-height:1.4;margin-top:10pt">Serving {esc(AREAS)}</div>
</div>
<div class="abs" style="left:{L}in;right:{B+0.35}in;top:{gap_top}in;height:1.9in;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;border-top:0.6pt solid {LINE}">
  {hmark('0.3in')}
  <div style="font-size:12pt;font-weight:600;letter-spacing:-.01em;margin-top:9pt">{esc(BRAND)}</div>
  <div class="grey" style="font-size:7.8pt;line-height:1.4;margin-top:5pt;max-width:2.9in">A smarter way to buy and sell in Ottawa.</div>
</div>
<div class="abs" style="left:{L}in;right:{B+0.35}in;top:{perf_y+0.24}in;bottom:{B+0.2}in;display:flex;flex-direction:column;justify-content:flex-end;gap:8pt">
  <div style="display:flex;align-items:center;gap:7pt">{hmark('0.2in')}<div style="font-size:8.4pt;font-weight:600">{esc(BRAND)}<span style="font-weight:400" class="grey"> · {esc(WEB)}</span></div></div>
  {brokerage_block(5.4, disclaimer=True)}
</div>"""
    return W, H, B, [("", front), ("background:#fff", back)]

# ======================================================================================
# 07/08/09b Promo imprints — outlined vector (text converted to shapes), one colour
# ======================================================================================
_FONTS = {}
def font(weight):
    from fontTools.ttLib import TTFont
    if weight not in _FONTS:
        _FONTS[weight] = TTFont(os.path.join(HERE, f"fonts/Inter-{weight}.ttf"))
    return _FONTS[weight]

def text_path(text, weight, size_in, x_in, baseline_in, tracking_em=0.0, anchor="start"):
    """Returns (svg path d, width_in) for text drawn as outlines. Units: inches."""
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.transformPen import TransformPen
    f = font(weight); gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f["head"].unitsPerEm
    hmtx = f["hmtx"]; s = size_in / upm
    names = [cmap.get(ord(ch), ".notdef") for ch in text]
    total = sum(hmtx[n][0] for n in names) * s + tracking_em * size_in * max(len(names) - 1, 0)
    x = x_in - (total if anchor == "end" else total / 2 if anchor == "middle" else 0)
    ds = []
    for n in names:
        pen = SVGPathPen(gs)
        gs[n].draw(TransformPen(pen, (s, 0, 0, -s, x, baseline_in)))
        d = pen.getCommands()
        if d: ds.append(d)
        x += hmtx[n][0] * s + tracking_em * size_in
    return " ".join(ds), total

def fit_size(text, weight, max_w_in, start_in, tracking_em=0.0):
    size = start_in
    while text_path(text, weight, size, 0, 0, tracking_em)[1] > max_w_in and size > 0.02: size *= 0.98
    return size

def hmark_path(x_in, y_in, h_in):
    s = h_in / 81.0
    return f'<path transform="translate({x_in:.4f} {y_in:.4f}) scale({s:.5f}) translate(-26 -24)" d="{H_PATH}"/>'

def svg_doc(w_in, h_in, parts, color):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w_in}in" height="{h_in}in" viewBox="0 0 {w_in} {h_in}">'
            f'<g fill="{color}">{"".join(parts)}</g></svg>')

def imprint_pen(color):
    W, H = 2.0, 0.3
    parts = [hmark_path(0, 0.02, 0.26)]
    tx, maxw = 0.33, W - 0.33
    s1 = fit_size(f"{BRAND} · {PHONE}", 600, maxw, 0.085)
    d1, _ = text_path(f"{BRAND} · {PHONE}", 600, s1, tx, 0.12)
    s2 = fit_size(BROKERAGE, 400, maxw, 0.066)
    d2, _ = text_path(BROKERAGE, 400, s2, tx, 0.255)
    parts += [f'<path d="{d1}"/>', f'<path d="{d2}"/>']
    return W, H, svg_doc(W, H, parts, color)

def imprint_tote(color):
    W, H = 10.0, 10.0
    dy = 0.47  # artwork spans 1.1"-7.95"; shift so top and bottom margins match
    parts = [hmark_path((W - 3.6 * 75 / 81) / 2, 1.1 + dy, 3.6)]
    d, _ = text_path("Welcome home.", 600, 0.95, W / 2, 6.15 + dy, -0.02, "middle"); parts.append(f'<path d="{d}"/>')
    d, _ = text_path(BRAND.upper(), 600, 0.24, W / 2, 7.05 + dy, 0.16, "middle"); parts.append(f'<path d="{d}"/>')
    d, _ = text_path(f"{WEB}  ·  {PHONE}", 400, 0.2, W / 2, 7.55 + dy, 0.0, "middle"); parts.append(f'<path d="{d}"/>')
    d, _ = text_path(BROKERAGE, 400, 0.16, W / 2, 7.95 + dy, 0.0, "middle"); parts.append(f'<path d="{d}"/>')
    return W, H, svg_doc(W, H, parts, color)

def imprint_keychain(color):
    """Side A (1.5" round): the logo + HOME."""
    W, H = 1.5, 1.5
    parts = [hmark_path((W - 0.62 * 75 / 81) / 2, 0.3, 0.62)]
    d, _ = text_path("HOME", 700, 0.15, W / 2, 1.2, 0.28, "middle"); parts.append(f'<path d="{d}"/>')
    return W, H, svg_doc(W, H, parts, color)

def imprint_keychain_qr(color):
    """Side B (1.5" round): QR to /go/keychain + the web address. The QR is drawn as filled squares
    (outlined vector). It must be DARK on a LIGHT tag: not every phone reads a light-on-dark code."""
    import json
    W, H = 1.5, 1.5
    q = json.load(open(os.path.join(HERE, "assets/qr-keychain.json")))
    mods = q["modules"]; n = len(mods); size = 0.9; m = size / n
    x0, y0 = (W - size) / 2, 0.2
    rects = []
    for r, row in enumerate(mods):
        c = 0
        while c < n:   # merge runs of dark modules into one rectangle per row
            if row[c]:
                c2 = c
                while c2 + 1 < n and row[c2 + 1]: c2 += 1
                rects.append(f"M{x0 + c*m:.4f} {y0 + r*m:.4f}h{(c2 - c + 1)*m:.4f}v{m:.4f}h{-(c2 - c + 1)*m:.4f}z")
                c = c2 + 1
            else: c += 1
    parts = [f'<path d="{"".join(rects)}"/>']
    sz = fit_size(WEB, 600, 0.95, 0.075)
    d, _ = text_path(WEB, 600, sz, W / 2, 1.25, 0.0, "middle"); parts.append(f'<path d="{d}"/>')
    return W, H, svg_doc(W, H, parts, color)

# ======================================================================================
# pipeline
# ======================================================================================
def to_pdf(html_path, pdf_path):
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
                    "--allow-file-access-from-files", "--run-all-compositor-stages-before-draw",
                    "--virtual-time-budget=15000", f"--print-to-pdf={pdf_path}", "file://" + html_path],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

def trim_pdf(pdf_path, out_path, bleed_in):
    d = fitz.open(pdf_path); b = bleed_in * 72
    for p in d:
        r = p.rect; box = fitz.Rect(r.x0 + b, r.y0 + b, r.x1 - b, r.y1 - b)
        p.set_cropbox(box); p.set_mediabox(box)
    d.save(out_path, garbage=3, deflate=True); d.close()

def previews(pdf_path, prefix, names=None, max_px=2000):
    d = fitz.open(pdf_path); outs = []
    for i, p in enumerate(d):
        z = min(4.0, max_px / max(p.rect.width, p.rect.height))
        pix = p.get_pixmap(matrix=fitz.Matrix(z, z), alpha=False)
        suffix = names[i] if names and i < len(names) else (f"p{i+1:02d}" if len(d) > 1 else "")
        out = f"{prefix}{'-' + suffix if suffix else ''}.png"; pix.save(out); outs.append(out)
    return outs

PIECES = {  # key: (builder, folder, file stem, preview page names)
    "card":     (build_card,     "01-Business-Card",        "OIH-business-card-3.5x2",            ["front", "back"]),
    "brochure": (build_brochure, "02-Tri-Fold-Brochure",    "OIH-trifold-brochure-letter-11x8.5",  ["outside", "inside"]),
    "postcard": (build_postcard, "03-Home-Value-Postcard",  "OIH-home-value-postcard-9x6",         ["front", "back"]),
    "notecard": (build_notecard, "04-Thank-You-Card",       "OIH-thank-you-card-5x7-folded-flat-10x7", ["outside", "inside"]),
    "calendar": (build_calendar, "05-2027-Wall-Calendar",   "OIH-2027-wall-calendar-8.5x11",       ["cover"] + [calendar.month_abbr[m].lower() for m in range(1, 13)] + ["back-cover"]),
    "magnet":   (build_magnet,   "06-2027-Fridge-Magnet",   "OIH-2027-magnet-4.25x7.25",           None),
    "gifttag":  (build_gifttag,  "09-Welcome-Home-Gift",    "OIH-welcome-home-gift-tag-2x3.5",     ["front", "back"]),
    "doorhanger": (build_doorhanger, "10-Door-Hanger",      "OIH-door-hanger-4.25x11",             ["front", "back"]),
}
IMPRINTS = {  # key: (builder, folder, stem)
    "pen":      (imprint_pen,      "07-Pen-Imprint",       "OIH-pen-imprint-2x0.3in"),
    "tote":     (imprint_tote,     "08-Tote-Bag-Imprint",  "OIH-tote-imprint-10x10in"),
    "keychain": (imprint_keychain,    "09-Welcome-Home-Gift", "OIH-keychain-1.5in-side-A-logo"),
    "keychainqr": (imprint_keychain_qr, "09-Welcome-Home-Gift", "OIH-keychain-1.5in-side-B-QR"),
}
DARK_ONLY = {"keychainqr"}  # QR artwork: dark-on-light only

def build_piece(key):
    builder, folder, stem, names = PIECES[key]
    W, H, B, pages = builder()
    outdir = os.path.join(KIT, folder); os.makedirs(outdir, exist_ok=True)
    hp = os.path.join(HERE, f"_{key}.html")
    open(hp, "w", encoding="utf-8").write(doc(W, H, pages))
    pdf = os.path.join(outdir, f"{stem}-PRINT-with-bleed.pdf")
    to_pdf(hp, pdf)
    trim = os.path.join(outdir, f"{stem}-trim-size.pdf")
    trim_pdf(pdf, trim, B)
    pv = previews(trim, os.path.join(outdir, "preview"), names)
    d = fitz.open(pdf)
    print(f"{key:9s} {len(d)} page(s) {d[0].rect.width/72:.3f}x{d[0].rect.height/72:.3f}in (bleed {B}) -> {folder}/  [{len(pv)} previews]")
    return pdf, trim

def build_imprint(key):
    builder, folder, stem = IMPRINTS[key]
    outdir = os.path.join(KIT, folder); os.makedirs(outdir, exist_ok=True)
    for cname, color in (("black", INK), ("white", "#ffffff")):
        if key in DARK_ONLY and cname == "white": continue
        W, H, svg = builder(color)
        sp = os.path.join(outdir, f"{stem}-{cname}.svg"); open(sp, "w").write(svg)
        bg = "#fff" if cname == "black" else INK
        hp = os.path.join(HERE, f"_{key}-{cname}.html")
        open(hp, "w").write(f'<!doctype html><html><head><style>@page{{size:{W}in {H}in;margin:0}}html,body{{margin:0;background:transparent}}</style></head><body>{svg}</body></html>')
        pdf = os.path.join(outdir, f"{stem}-{cname}.pdf"); to_pdf(hp, pdf)
        # preview on a contrasting ground so white artwork is visible
        prev = os.path.join(HERE, f"_{key}-{cname}-prev.html")
        pad = max(W, H) * 0.08
        open(prev, "w").write(f'<!doctype html><html><head><style>@page{{size:{W+2*pad:.3f}in {H+2*pad:.3f}in;margin:0}}html,body{{margin:0;background:{bg};-webkit-print-color-adjust:exact;print-color-adjust:exact}}div{{padding:{pad:.3f}in}}</style></head><body><div>{svg}</div></body></html>')
        tmp = os.path.join(HERE, f"_{key}-{cname}-prev.pdf"); to_pdf(prev, tmp)
        previews(tmp, os.path.join(outdir, f"preview-{key}-{cname}"), [""], max_px=1400)
        os.remove(tmp)
    print(f"{key:9s} outlined vector {W}x{H}in, black + white -> {folder}/")

if __name__ == "__main__":
    which = sys.argv[1] if len(sys.argv) > 1 else "all"
    for k in PIECES:
        if which in ("all", k): build_piece(k)
    for k in IMPRINTS:
        if which in ("all", "imprints", k) or (which == "keychain" and k.startswith("keychain")): build_imprint(k)
