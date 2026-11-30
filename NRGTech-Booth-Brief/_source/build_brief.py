#!/usr/bin/env python3
"""NRGTech booth brief: ONE A5 page (5.83in x 8.27in), internal crib sheet for staff working the
   Ottawa Real Estate Show booth. Summarises nrgtech.ca/pitch. Usage: python3 build_brief.py"""
import os, subprocess
import fitz  # PyMuPDF

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(HERE)
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TEAL, INDIGO, INK = "#2f7f8f", "#5a68bd", "#14141a"
W_IN, H_IN = 5.83, 8.27
PDF = "NRGTech-booth-brief-A5.pdf"


def icon_svg(height):
    return (f'<svg style="height:{height};width:auto" viewBox="11 9 44.5 48" xmlns="http://www.w3.org/2000/svg">'
            f'<line x1="18" y1="16" x2="48" y2="22" stroke="{INDIGO}" stroke-width="2.5"/>'
            f'<line x1="48" y1="22" x2="28" y2="50" stroke="{TEAL}" stroke-width="2.5"/>'
            f'<line x1="28" y1="50" x2="18" y2="16" stroke="{TEAL}" stroke-width="2.5"/>'
            f'<circle cx="18" cy="16" r="6" fill="{TEAL}"/><circle cx="48" cy="22" r="6.5" fill="{INDIGO}"/>'
            f'<circle cx="28" cy="50" r="6" fill="{TEAL}"/></svg>')


OFFER = [
    ("Digital foundation", ["Websites + IDX/landing pages", "CRM build &amp; automation",
                            "MLS / IDX / DDF data (sale + rental)"]),
    ("Growth engine", ["SEO + GEO (AI search)", "Content &amp; marketing", "Google &amp; Meta ads",
                       "Branding &amp; creative", "Analytics &amp; reporting"]),
    ("Intelligence &amp; trust", ["AI tools for real estate", "CASL / PIPEDA compliance",
                                  "Hosting, security &amp; support"]),
]

DIFF = [
    ("Built for real estate, not retrofitted",
     "MLS/DDF and CASL forms start from how Canadian real estate works &mdash; not a generic template."),
    ("One team, not six vendors",
     "Website, CRM, SEO and marketing under one accountable team. Nobody to chase."),
    ("AI-native, not bolted on",
     "Intelligence in the platform from day one, not a chat widget on a legacy system."),
    ("No markup, no surprises",
     "CRM platform fee, MLS board feed and ad spend passed through at cost."),
]

FLOW = [("01", "Lead arrives", "with consent captured"), ("02", "Routed", "to the right agent"),
        ("03", "Followed up", "email + SMS sequences"), ("04", "Marketed to", "content, social, ads"),
        ("05", "Measured", "attribution and ROI")]

PROOF = [("Ottawa Ideal Homes", "ottawaidealhomes.ca",
          "Our founder's own practice. AI home evaluation, custom CRM + admin hub, MLS and commercial data, 60+ article library."),
         ("Pouya Davoudi", "pouyarealtor.ca",
          "Royal LePage agent who only had a page on his brokerage's site. Now his own domain, blog, listings, Google-review testimonials, admin he runs himself."),
         ("Sonya Schirmacher", "sonyaschirmacher.com",
          "REALTOR&reg; with 25 years in high-tech sales. Eight community pages with animated illustrations, client stories, consent-captured lead forms.")]

ASKS = [("&ldquo;What does it cost?&rdquo;",
         "We don't quote on the floor &mdash; scope varies a lot. The 2-minute assessment gets them a tailored plan within 24 hours, and a live demo before they pay anything."),
        ("&ldquo;I already have a website.&rdquo;",
         "Good &mdash; so what happens after a lead comes in? That's usually where the gap is. Most platforms stop at lead capture."),
        ("&ldquo;Is this just a template?&rdquo;",
         "No. Custom build, their brand, their domain, and an admin panel they control."),
        ("&ldquo;Do you do MLS listings?&rdquo;",
         "Yes &mdash; MLS/CREA DDF and IDX search, sale and rental, on their own site."),
        ("&ldquo;Who actually does the work?&rdquo;",
         "One in-house team. Narges (founder, working Ottawa agent), Roozbeh (CTO, engineering + AI), Sara (COO, operations).")]


def page_html():
    offer = "".join(
        f'<div class="ocl"><div class="ocl-h">{label}</div><ul>' +
        "".join(f"<li>{i}</li>" for i in items) + "</ul></div>"
        for label, items in OFFER)
    diff = "".join(f"<li><b>{h}</b> {d}</li>" for h, d in DIFF)
    flow = "".join(f'<div class="fs"><span>{n}</span><b>{h}</b><i>{d}</i></div>' for n, h, d in FLOW)
    proof = "".join(f"<li><b>{n}</b> <u>{u}</u><br>{d}</li>" for n, u, d in PROOF)
    asks = "".join(f"<li><b>{q}</b><br>{a}</li>" for q, a in ASKS)

    return f"""<!doctype html><html><head><meta charset="utf-8">
<style>
@import url('fonts/fonts.css');
@page {{ size: {W_IN}in {H_IN}in; margin: 0; }}
*{{margin:0;padding:0;box-sizing:border-box}}
:root{{--teal:{TEAL};--indigo:{INDIGO};--ink:{INK};--mid:#4a4a55;--soft:#75757f;--line:#dcdce4;
 --sans:'Inter',Arial,sans-serif;--mono:'IBM Plex Mono',monospace}}
html,body{{width:{W_IN}in;height:{H_IN}in}}
body{{font-family:var(--sans);color:var(--ink);background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}}
.pg{{padding:.30in .32in .22in;height:{H_IN}in;display:flex;flex-direction:column}}
.top{{display:flex;align-items:center;justify-content:space-between;border-bottom:1.5px solid var(--ink);padding-bottom:.07in}}
.lock{{display:flex;align-items:center;gap:.055in}}
.lock img{{height:.15in}}
.tagi{{font-family:var(--mono);font-size:5.4pt;font-weight:600;letter-spacing:.11em;text-transform:uppercase;color:var(--soft);text-align:right;line-height:1.5}}
.tagi b{{color:var(--teal)}}
h1{{font-size:12.6pt;font-weight:800;letter-spacing:-.025em;margin:.11in 0 .035in;line-height:1.1}}
.sub{{font-size:7pt;line-height:1.38;color:var(--mid)}}
.sub b{{color:var(--ink)}}
.cols{{display:flex;gap:.21in;margin-top:.12in;flex:1}}
.col{{flex:1;min-width:0;display:flex;flex-direction:column;gap:.115in}}
h2{{font-family:var(--mono);font-size:5.6pt;font-weight:600;letter-spacing:.15em;text-transform:uppercase;
 color:var(--teal);margin-bottom:.045in;padding-bottom:.025in;border-bottom:.6px solid var(--line)}}
ul{{list-style:none}}
li{{font-size:6.5pt;line-height:1.34;color:var(--mid);margin-bottom:.045in}}
li b{{color:var(--ink);font-weight:700}}
li u{{text-decoration:none;font-family:var(--mono);font-size:5.6pt;color:var(--teal)}}
.ocl{{margin-bottom:.055in}}
.ocl-h{{font-size:6.6pt;font-weight:700;color:var(--ink);margin-bottom:.018in}}
.ocl ul{{display:flex;flex-wrap:wrap;gap:0 .05in}}
.ocl li{{font-size:6.1pt;color:var(--mid);margin:0;line-height:1.5}}
.ocl li:after{{content:" \\00b7";color:var(--line)}}
.ocl li:last-child:after{{content:""}}
.say{{background:#f4f8f9;border:.6px solid #cfe1e5;border-left:2.2pt solid var(--teal);border-radius:.05in;padding:.085in .1in}}
.say .lbl{{font-family:var(--mono);font-size:5.2pt;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--teal)}}
.say p{{font-size:7.1pt;line-height:1.4;margin-top:.03in;color:var(--ink);font-weight:600}}
.say i{{display:block;font-style:normal;font-size:6.2pt;line-height:1.38;color:var(--soft);font-weight:400;margin-top:.035in}}
.flow{{display:flex;flex-direction:column;gap:.028in}}
.fs{{display:flex;align-items:baseline;gap:.045in;font-size:6.2pt;line-height:1.3}}
.fs span{{font-family:var(--mono);font-size:5.2pt;font-weight:600;color:var(--teal);flex:none}}
.fs b{{font-weight:700;color:var(--ink)}}
.fs i{{font-style:normal;color:var(--soft)}}
.draw{{border:.8px solid var(--line);border-radius:.05in;padding:.085in .1in;background:#fbfbfd}}
.draw b{{font-size:6.8pt}}
.draw p{{font-size:6.2pt;line-height:1.38;color:var(--mid);margin-top:.025in}}
.foot{{margin-top:.1in;border-top:.6px solid var(--line);padding-top:.05in;display:flex;justify-content:space-between;
 font-family:var(--mono);font-size:5.2pt;letter-spacing:.09em;text-transform:uppercase;color:var(--soft)}}
</style></head><body><div class="pg">

<div class="top">
  <div class="lock">{icon_svg(".17in")}<img src="assets/wordmark-teal-hires.png"></div>
  <div class="tagi">Booth brief &middot; internal<br><b>Booth 26 &middot; Oct 22, 2026</b></div>
</div>

<h1>How to talk about NRGTech.</h1>
<div class="sub"><b>One line:</b> we're the digital foundation for Canadian real estate &mdash; website, CRM, MLS data,
marketing and AI, run by one team. <b>Founded by Narges, a working Ottawa agent</b>, who built it for her own
practice first and then opened it to other agents, teams and brokerages.</div>

<div class="cols">
  <div class="col">
    <div class="say">
      <div class="lbl">Open with this</div>
      <p>&ldquo;Most real estate websites stop when a lead comes in. We build what happens after that &mdash;
      the site, the CRM, the follow-up and the ads, all from one team.&rdquo;</p>
      <i>Then ask: <b>who looks after your website and follow-up today?</b> Their answer tells you whether
      they're a solo agent, a team or a brokerage &mdash; and where their gap is.</i>
    </div>

    <div>
      <h2>After the lead arrives</h2>
      <div class="flow">{flow}</div>
    </div>

    <div>
      <h2>What we offer</h2>
      {offer}
    </div>

    <div class="draw">
      <b>Always close the same way</b>
      <p><b>1.</b> Point at the QR on the flyer &mdash; the draw for a free Agent Essentials website
      (build + first 3 months). Takes 20 seconds, email is all that's required.<br>
      <b>2.</b> Then: &ldquo;Either way, try the free 2-minute assessment at <b>nrgtech.ca/nrg-ai</b> &mdash;
      you'll get a tailored plan within 24 hours and a live demo before you pay anything.&rdquo;</p>
    </div>

    <div>
      <h2>Who it's for</h2>
      <ul>
        <li><b>Solo agents</b> a full digital foundation without hiring a team or juggling six subscriptions.</li>
        <li><b>Growing teams</b> shared infrastructure, consistent branding, lead routing that works.</li>
        <li><b>Brokerages</b> multi-agent architecture, centralized compliance, brand consistency at scale.</li>
      </ul>
    </div>
  </div>

  <div class="col">
    <div>
      <h2>What makes us different</h2>
      <ul>{diff}</ul>
    </div>

    <div>
      <h2>Proof &mdash; this is live today</h2>
      <ul>{proof}</ul>
    </div>

    <div>
      <h2>If they ask&hellip;</h2>
      <ul>{asks}</ul>
    </div>

  </div>
</div>

<div class="foot"><span>Internal &mdash; not for handing out</span><span>nrgtech.ca &middot; info@nrgtech.ca</span></div>
</div></body></html>"""


if __name__ == "__main__":
    html = os.path.join(HERE, "brief.html")
    open(html, "w", encoding="utf-8").write(page_html())
    pdf = os.path.join(OUT, PDF)
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
                    "--allow-file-access-from-files", "--run-all-compositor-stages-before-draw",
                    "--virtual-time-budget=15000", f"--print-to-pdf={pdf}", "file://" + html],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    doc = fitz.open(pdf)
    print("built ->", PDF, "| pages:", len(doc),
          [f"{p.rect.width/72:.2f}x{p.rect.height/72:.2f}in" for p in doc], "|",
          round(os.path.getsize(pdf) / 1024), "KB")
    png = os.path.join(OUT, "preview-booth-brief.png")
    doc[0].get_pixmap(matrix=fitz.Matrix(4, 4), alpha=False).save(png)
    print("preview -> preview-booth-brief.png")
