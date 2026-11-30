#!/usr/bin/env python3
"""Builds Shamil Jessa's NRGTech proposal: proposal.html -> PDF (headless Chrome) -> page PNGs for review.
Prices come from nrg-ai/src/offer_2027.json (the live catalog) so the PDF can't drift from nrgtech.ca/pricing."""
import base64, json, pathlib, subprocess, sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[2]
CAT = json.loads((ROOT / "nrg-ai/src/offer_2027.json").read_text())
S = {s["id"]: s for s in CAT["services"]}
PK = {p["id"]: p for p in CAT["packages"]["solo"]}
TIERS = {t["id"]: t for t in CAT["agentTiers"]}

def m(x):  # money
    return f"${x:,.2f}"

agent = TIERS["solo-pro"]["monthly"]            # 49.99 (founding price locked)
mls = CAT["mlsData"]["monthly"]["solo"]          # 79.00
idx = S["idx"]["monthly"]                        # 29.99
inc = [S["concierge"], S["homeval"], S["aidraft"]]
inc_value = round(sum(s["monthly"] for s in inc), 2)
phase1 = round(mls + idx, 2)
full = round(agent + mls + idx, 2)
annual = round(TIERS["solo-pro"]["annual"] + S["idx"]["annual"] + mls * CAT["mlsData"]["billedMonthsPerYear"], 2)
save = round(full * 12 - annual, 2)
ess = PK["solo-essentials"]
essm = round(ess["monthly"] + mls, 2)
essa = round(ess["annual"] + mls * 12, 2)
assert (agent, mls, idx, phase1, full, annual) == (49.99, 79.0, 29.99, 108.99, 158.98, 1746.0), (agent, mls, idx, phase1, full, annual)
assert CAT["terms"]["foundingMembers"]["lockedPrice"] == agent and CAT["terms"]["trialDays"] == 14

addons = [("lseo", "Get found on Google Maps: Business Profile posts, review replies drafted, monthly ranking report."),
          ("social12", "Your blog turned into 12 designed Instagram + Facebook posts a month."),
          ("integ", "A direct API connection to your CRM, if it offers one (see Connections)."),
          ("market", "A monthly market report for your neighbourhoods, sent to your clients."),
          ("geo", "Make sure ChatGPT, Gemini and Perplexity name you for Glebe, Westboro and Alta Vista questions.")]

wordmark = base64.b64encode((HERE / "wordmark-teal-480.png").read_bytes()).decode()
MESH = """<svg viewBox="0 0 512 512" aria-hidden="true"><path d="M152 152 L360 193" stroke="#6b79d6" stroke-width="26" stroke-linecap="round"/>
<path d="M152 152 L221 388 L360 193" fill="none" stroke="#1f7d90" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="152" cy="152" r="45" fill="#1f7d90"/><circle cx="360" cy="193" r="48" fill="#6b79d6"/><circle cx="221" cy="388" r="45" fill="#1f7d90"/></svg>"""
LOGO = f'<div class="logo">{MESH}<img src="data:image/png;base64,{wordmark}" alt="NRGTECH"></div>'

def page(n, body, cls=""):
    foot = "" if n == 1 else f'<div class="foot"><span>NRGTech · Proposal for Shamil Jessa · October 28, 2026</span><span>{n}</span></div>'
    return f'<section class="page {cls}">{body}{foot}</section>'

st = lambda s: f'<span class="st st-{s.lower().replace(" ", "")}">{s}</span>'

pages = []
# 1 — cover
pages.append(page(1, f"""
<div class="cover-top">{LOGO}<div class="mono">PROPOSAL · OCTOBER 28, 2026</div></div>
<div class="cover-mid">
  <div class="eyebrow">PREPARED FOR SHAMIL JESSA · ROYAL LEPAGE TEAM REALTY</div>
  <h1>Your real estate PA,<br><span class="accent">connected to everything you already use.</span></h1>
  <p class="lede">NRG Agent working across shamiljessa.com, your Gmail and calendar, your CRM and your social accounts, with live MLS® data on the agent <em>and</em> on your website.</p>
  <div class="cover-cards">
    <div><b>{m(full)}</b><span>per month + HST, all in, once NRG Agent is live</span></div>
    <div><b>$0</b><span>setup fees. Your Squarespace site stays.</span></div>
    <div><b>Founding member</b><span>NRG Agent price locked at {m(agent)}/month</span></div>
  </div>
</div>
<div class="cover-bot"><div><b>Roozbeh</b><br>NRGTech · info@nrgtech.ca · nrgtech.ca</div><div class="mono right">VALID UNTIL NOVEMBER 27, 2026<br>ALL PRICES IN CAD</div></div>
""", "cover"))

# 2 — what we heard + who you are
pages.append(page(2, f"""
<div class="eyebrow">01 · WHAT WE HEARD</div>
<h2>Thank you for coming in, Shamil.</h2>
<p>After seeing NRG Agent and the Ottawa Ideal Homes platform, you asked for one assistant that works across your whole business, without rebuilding what already works. Here is what you told us you want:</p>
<div class="grid2">
  <div class="card"><div class="num">1</div><h4>NRG Agent on your phone</h4><p>Replies to new leads, follow-ups, a morning brief, drafting in your voice, and your to-dos in one place.</p></div>
  <div class="card"><div class="num">2</div><h4>Connected to your website</h4><p>shamiljessa.com stays on Squarespace. Every form, chat and home-value request lands in NRG Agent.</p></div>
  <div class="card"><div class="num">3</div><h4>Connected to your tools</h4><p>Your CRM, your email (Gmail on mail@shamiljessa.com), your calendar, and Instagram, Facebook and LinkedIn.</p></div>
  <div class="card"><div class="num">4</div><h4>MLS® in both places</h4><p>Live listings, sold data and CMAs inside NRG Agent, and a listing search on your own website.</p></div>
</div>
<div class="eyebrow" style="margin-top:26px">WHO WE'RE BUILDING FOR</div>
<div class="profile">
  <div><b>20 years</b><span>helping Ottawa families buy and sell</span></div>
  <div><b>Westboro</b><span>Royal LePage Team Realty, Brokerage; Royal LePage awards 2015–2025</span></div>
  <div><b>Move-up families</b><span>Glebe, Westboro, Alta Vista, Old Ottawa South, Barrhaven, Kanata</span></div>
  <div><b>"Calm, not pushy"</b><span>high-touch service: valuations, pre-listing prep, guides, equity mapping</span></div>
</div>
<p class="note">Your brand promise is personal, unhurried attention. NRG Agent is designed to protect that: it does the follow-up work in the background so every client still gets <em>you</em>, never a bot pretending to be you. Anything sent in your name is a draft you approve unless you tell it otherwise.</p>
"""))

# 3 — what we noticed
pages.append(page(3, """
<div class="eyebrow">02 · WHAT WE NOTICED ON SHAMILJESSA.COM</div>
<h2>A strong site, with leads slipping through the gaps.</h2>
<p>We reviewed your website on October 28, 2026. The content is genuinely good: the services are clearly yours, and the blog has been active through 2025–2026 with useful Ottawa pieces. A few technical gaps cost you inquiries today:</p>
<div class="finds">
  <div class="find bad"><h4>Newsletter sign-ups go nowhere</h4><p>The sign-up block on the 20 Pickwick and 200 Rideau pages shows Squarespace's "This newsletter signup form needs a storage option" message. Visitors can't subscribe, and anyone who tries is lost.</p><span>Fixed in onboarding, no charge</span></div>
  <div class="find bad"><h4>"Book a Call" has no booking</h4><p>Both Book a Call buttons lead to the contact page, which only lists your phone and email. There is no way to pick a time.</p><span>NRG Agent books your Discovery Calls into Google Calendar</span></div>
  <div class="find bad"><h4>No home search</h4><p>Buyers who want to browse leave for realtor.ca or another brokerage's site, and you never learn who they were.</p><span>Listing Search on your site, from your own MLS® feed</span></div>
  <div class="find mid"><h4>"What's my home worth?" is a promise, not a tool</h4><p>Sellers have to email you to start. An instant estimate with a follow-up CMA captures them the moment they're curious.</p><span>Instant Home Evaluation, included with NRG Agent</span></div>
  <div class="find mid"><h4>Search engines get no description</h4><p>Your pages have no meta description, and the title is just "SHAMIL JESSA". Google decides what to show under your name.</p><span>Quick fix we'll do for you in onboarding</span></div>
  <div class="find good"><h4>Your blog is an asset</h4><p>Monthly posts on Ottawa homes, rates and local life. NRG Agent can turn each one into social posts, a client email and market talking points.</p><span>Reused automatically, in your voice</span></div>
</div>
"""))

# 4 — how it works
pages.append(page(4, f"""
<div class="eyebrow">03 · HOW IT FITS TOGETHER</div>
<h2>One assistant in the middle of your business.</h2>
<div class="hub">
  <div class="spoke s1"><b>shamiljessa.com</b><span>Squarespace: forms, chat, home value, listing search</span></div>
  <div class="spoke s2"><b>Gmail + Google Calendar</b><span>mail@shamiljessa.com, Discovery Call bookings</span></div>
  <div class="spoke s3"><b>Your CRM</b><span>contacts, notes and stages kept in step</span></div>
  <div class="spoke s4"><b>MLS® data</b><span>your own feed: listings, sold data, alerts, CMAs</span></div>
  <div class="spoke s5"><b>Instagram · Facebook · LinkedIn</b><span>posts and replies drafted from your blog and listings</span></div>
  <div class="spoke s6"><b>Text + WhatsApp Business</b><span>a business number for client messages</span></div>
  <div class="core">{MESH}<b>NRG Agent</b><span>on your phone and desktop</span></div>
</div>
<div class="eyebrow" style="margin-top:22px">A DAY WITH NRG AGENT</div>
<div class="day">
  <div><span class="t">7:30</span><p><b>Morning brief.</b> Two new leads overnight, a showing at 11, one offer deadline today, and three past clients due a check-in.</p></div>
  <div><span class="t">9:42 pm</span><p><b>A Glebe family asks about moving up.</b> They get a warm reply within a minute, with a link to book a Discovery Call. They're added to your CRM and you get a notification.</p></div>
  <div><span class="t">Anytime</span><p><b>"What would my client's Glebe semi sell for?"</b> Comparable sales from your MLS® feed and a draft CMA, ready to send under your name.</p></div>
  <div><span class="t">New listing</span><p><b>Instant matches.</b> Buyers whose criteria fit get a heads-up draft. You approve with one tap.</p></div>
  <div><span class="t">Blog day</span><p><b>Your new post becomes</b> two Instagram posts, a Facebook post and a short client email, all in your voice.</p></div>
</div>
"""))

# 5 — connections, honest status
rows = [
  ("shamiljessa.com (Squarespace)", "Forms, newsletter and Book a Call routed into NRG Agent; chat, Instant Home Evaluation and Listing Search embedded", "Weeks 1–3", "Embeds need a Squarespace plan that allows code (Core or higher); we confirm your plan at kickoff."),
  ("MLS® data feed", "Your own feed, shared by NRG Agent and your website", "Weeks 1–3", "Your board approves the IDX/VOW feed, usually in 1–3 weeks. We prepare the paperwork."),
  ("Google Calendar", "Discovery Call booking, showings, deadlines", "Founding beta", "Available from day one of your access."),
  ("Gmail (mail@shamiljessa.com)", "Read, draft and send email", "Public launch", "Google requires a security review before any app can read Gmail. Until then, lead emails are forwarded to NRG Agent and replies are drafted for you to send."),
  ("Your CRM", "Two-way sync of contacts, notes, tasks and stages", "Confirm at kickoff", "You mentioned SimpleConnect; we confirm it at kickoff. CRMs with an open API sync directly. Royal LePage's rlpSPHERE runs on BoldTrail, which grants access through its partner program. Until then, new leads reach your CRM by email and contacts import by spreadsheet."),
  ("Text + WhatsApp Business", "Two-way client messages from a business number", "Founding beta", "Message fees at cost. Personal WhatsApp and iMessage can't be connected by any app."),
  ("Instagram + Facebook", "Schedule posts and Reels, read and reply to comments", "Public launch", "Business or creator accounts."),
  ("LinkedIn", "Post drafts", "Later", "LinkedIn restricts posting to personal profiles; drafts are ready to paste."),
]
pages.append(page(5, f"""
<div class="eyebrow">04 · CONNECTIONS, WITH HONEST TIMING</div>
<h2>What connects, and when.</h2>
<p>NRG Agent is in its founding-member beta now: the app, chat and core tools are live at app.nrgtech.ca and being used daily on Ottawa Ideal Homes. Each connection below shows when it is available for you. We would rather tell you now than surprise you later.</p>
<table class="conn"><thead><tr><th>Connection</th><th>What it does</th><th>Available</th><th>Notes</th></tr></thead><tbody>
{''.join(f'<tr><td><b>{a}</b></td><td>{b}</td><td>{st(c)}</td><td>{d}</td></tr>' for a, b, c, d in rows)}
</tbody></table>
<p class="small">Target dates: founding beta access from December 2026, public launch February 2027. These are targets, not promises. <b>You pay nothing for NRG Agent until you have access to it.</b></p>
"""))

# 6 — investment
pages.append(page(6, f"""
<div class="eyebrow">05 · YOUR INVESTMENT</div>
<h2>Recommended: keep Squarespace, add NRG Agent Pro + MLS®.</h2>
<table class="price">
<thead><tr><th>Item</th><th>When it starts</th><th class="r">Monthly</th></tr></thead>
<tbody>
<tr><td><b>MLS® data connection</b><br><span>Your own feed (SimplyRETS), shared by NRG Agent and your website</span></td><td>When your board approves the feed</td><td class="r">{m(mls)}</td></tr>
<tr><td><b>Listing Search on shamiljessa.com</b><br><span>MLS® search with sold data, embedded in your Squarespace pages</span></td><td>When the feed is connected</td><td class="r">{m(idx)}</td></tr>
<tr class="sub"><td colspan="2">Phase 1: live within weeks</td><td class="r">{m(phase1)}</td></tr>
<tr><td><b>NRG Agent Pro, founding member</b><br><span>Your PA with live MLS® search, sold data, CMAs and listing alerts. Price locked for as long as you stay subscribed.</span></td><td>When you get beta access (target Dec 2026); first 14 days free</td><td class="r">{m(agent)}</td></tr>
<tr class="inc"><td colspan="2">Included with NRG Agent at no charge: {', '.join(s['name'] for s in inc)} on your site (worth {m(inc_value)}/month)</td><td class="r">$0.00</td></tr>
<tr class="tot"><td colspan="2">Total once NRG Agent is live <span>(that's NRG Agent Pro {m(agent + mls)} + Listing Search {m(idx)})</span></td><td class="r">{m(full)}<small>/month + HST</small></td></tr>
</tbody></table>
<div class="grid2 tight">
  <div class="card soft"><h4>Prefer to pay yearly?</h4><p><b>{m(annual)}/year + HST</b>, saving {m(save)} compared with monthly. The NRG Agent and Listing Search parts are billed at 10 months for 12. The MLS® feed is always billed monthly at cost.</p></div>
  <div class="card soft"><h4>No setup fees, no lock-in on the agent</h4><p>NRG Agent and Listing Search are month to month. Your data, contacts and content always belong to you. HST (13%) applies; SMS/WhatsApp fees are passed through at cost.</p></div>
</div>
<div class="alt"><div><div class="eyebrow" style="margin:0 0 4px">ALTERNATIVE · ALL-IN-ONE</div><h4>Essentials package: {m(essm)}/month + HST</h4>
<p>NRG Agent Pro, plus we rebuild shamiljessa.com on the NRGTech platform (Website Pro: your brand, your blog and content moved over), with Listing Search, NRGTech CRM, Compliance Pack and Care Plan. This replaces your Squarespace subscription and a separate CRM. Yearly: {m(essa)}. Starts with NRG Agent's launch; website and CRM have a 12-month minimum on monthly billing.</p></div></div>
"""))

# 7 — add-ons + timeline + next steps
pages.append(page(7, f"""
<div class="eyebrow">06 · OPTIONAL ADD-ONS</div>
<table class="price addons"><tbody>
{''.join(f'<tr><td><b>{S[i]["name"]}</b><br><span>{why}</span></td><td class="r">{m(S[i]["monthly"])}</td></tr>' for i, why in addons)}
</tbody></table>
<div class="eyebrow" style="margin-top:22px">07 · TIMELINE</div>
<div class="steps">
  <div><span>Week 0</span><p><b>You say yes.</b> We send the MLS® feed application for your board, and you give us contributor access to Squarespace.</p></div>
  <div><span>Weeks 1–3</span><p><b>Your site starts working harder.</b> Forms, newsletter and Book a Call routed to you, meta descriptions fixed, chat and home evaluation embedded, Listing Search live once the feed is approved.</p></div>
  <div><span>Founding beta</span><p><b>NRG Agent on your phone.</b> Target December 2026: MLS® search and CMAs, Google Calendar, text and WhatsApp, morning brief, lead replies. Your 14 free days start here.</p></div>
  <div><span>Public launch</span><p><b>Target February 2027:</b> Gmail, Instagram and Facebook connect directly. CRM sync follows your CRM's API or partner approval.</p></div>
</div>
<div class="eyebrow" style="margin-top:22px">08 · NEXT STEPS</div>
<div class="next">
  <div><b>1</b><p>Reply to say yes, or book a 20-minute call to go through any of it.</p></div>
  <div><b>2</b><p>Confirm two things for us: your CRM's exact name, and your Squarespace plan.</p></div>
  <div><b>3</b><p>We reserve one of the 20 founding-member places for you and start Phase 1 the same week.</p></div>
</div>
<p class="small" style="margin-top:18px">Prices from NRGTech's 2027 price list (nrgtech.ca/pricing), in Canadian dollars, plus HST. NRG Agent is in active development: features and connection dates in this proposal are our current plan and may change; you're never charged for a part you can't use yet. This proposal is valid until November 27, 2026.</p>
"""))

CSS = "".join(f'@font-face{{font-family:Inter;font-weight:{w};src:url("fonts/Inter-{w}.ttf") format("truetype")}}' for w in (400, 500, 600, 700)) + """
@page{size:Letter;margin:0}
*{box-sizing:border-box}html,body{margin:0;background:#f6f7f9;color:#13131a;font:10.5pt/1.5 Inter,system-ui,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{width:8.5in;height:11in;padding:.62in .7in .8in;position:relative;overflow:hidden;page-break-after:always;background:#f6f7f9}
.page::before{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;
 background:radial-gradient(circle at 8% 4%,rgba(79,167,184,.16),transparent 38%),radial-gradient(circle at 96% 96%,rgba(107,121,214,.14),transparent 40%)}
.page>*{position:relative;z-index:1}
.logo{display:flex;align-items:center;gap:10px}.logo svg{width:34px;height:34px}.logo img{height:20px}
.mono,.eyebrow{font-family:"IBM Plex Mono",ui-monospace,monospace;letter-spacing:.14em;font-size:8pt;font-weight:500;color:#1f7d90;text-transform:uppercase}
.eyebrow{margin-bottom:8px}
h1{font-size:34pt;line-height:1.08;letter-spacing:-.02em;margin:10px 0 18px;font-weight:700}
h2{font-size:20pt;line-height:1.15;letter-spacing:-.015em;margin:0 0 12px;font-weight:700}
h4{margin:0 0 4px;font-size:11pt}
p{margin:0 0 10px}.accent{color:#1f7d90}
.lede{font-size:13pt;color:#3b3f4c;max-width:6in}
.cover{display:flex;flex-direction:column;justify-content:space-between}
.cover-top{display:flex;justify-content:space-between;align-items:center}
.cover-mid{margin-top:-.3in}
.cover-cards{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:28px}
.cover-cards div{background:#fff;border:1px solid #e3e6ec;border-radius:14px;padding:14px 16px}
.cover-cards b{display:block;font-size:17pt;color:#1f7d90;letter-spacing:-.01em}.cover-cards span{font-size:9pt;color:#555b6b}
.cover-bot{display:flex;justify-content:space-between;align-items:flex-end;border-top:1px solid #dfe3ea;padding-top:16px;font-size:9.5pt;color:#3b3f4c}
.right{text-align:right}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:14px 0}.grid2.tight{margin:12px 0}
.card{background:#fff;border:1px solid #e3e6ec;border-radius:14px;padding:14px 16px}.card p{margin:0;color:#3b3f4c;font-size:9.8pt}
.card.soft{background:#eef6f8;border-color:#d4e9ee}
.num{width:24px;height:24px;border-radius:50%;background:linear-gradient(135deg,#4fa7b8,#6b79d6);color:#fff;font-weight:700;font-size:9pt;display:grid;place-items:center;margin-bottom:8px}
.profile{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.profile div{background:#fff;border:1px solid #e3e6ec;border-radius:12px;padding:11px 12px}.profile b{display:block;color:#1f7d90;font-size:11pt}.profile span{font-size:8.6pt;color:#555b6b;line-height:1.35;display:block}
.note{margin-top:18px;background:#fff;border-left:3px solid #4fa7b8;border-radius:0 10px 10px 0;padding:12px 16px;color:#3b3f4c}
.finds{display:grid;grid-template-columns:1fr 1fr;gap:11px;margin-top:12px}
.find{background:#fff;border:1px solid #e3e6ec;border-radius:12px;padding:12px 14px 10px;display:flex;flex-direction:column}
.find p{font-size:9.3pt;color:#3b3f4c;margin:0 0 8px;flex:1}.find span{font-family:"IBM Plex Mono",monospace;font-size:7.6pt;letter-spacing:.04em;color:#1f7d90;font-weight:600}
.find.bad{border-top:3px solid #d9534f}.find.mid{border-top:3px solid #e0a43a}.find.good{border-top:3px solid #3aa676}
.hub{position:relative;height:4.1in;margin-top:10px}
.hub::before{content:"";position:absolute;left:50%;top:50%;width:4.4in;height:2.9in;transform:translate(-50%,-50%);border:1.5px dashed #b9d9e0;border-radius:50%}
.spoke{position:absolute;width:2.15in;background:#fff;border:1px solid #e3e6ec;border-radius:12px;padding:9px 12px}
.spoke b{display:block;font-size:9.6pt}.spoke span{display:block;font-size:8.2pt;color:#555b6b;line-height:1.3}
.s1{left:0;top:0}.s2{right:0;top:0}.s3{left:0;top:1.55in}.s4{right:0;top:1.55in}.s5{left:0;bottom:0}.s6{right:0;bottom:0}
.core{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:1.75in;text-align:center;background:#fff;border:2px solid #4fa7b8;border-radius:18px;padding:12px;box-shadow:0 10px 30px rgba(31,125,144,.18)}
.core svg{width:40px;height:40px}.core b{display:block;font-size:13pt;color:#1f7d90}.core span{font-size:8.4pt;color:#555b6b}
.day{display:grid;gap:7px}.day div{display:grid;grid-template-columns:.85in 1fr;gap:10px;align-items:start;background:#fff;border:1px solid #e3e6ec;border-radius:10px;padding:8px 12px}
.day .t{font-family:"IBM Plex Mono",monospace;font-size:8.6pt;color:#6b79d6;font-weight:600;padding-top:1px}.day p{margin:0;font-size:9.4pt;color:#3b3f4c}
table{width:100%;border-collapse:separate;border-spacing:0;background:#fff;border:1px solid #e3e6ec;border-radius:12px;overflow:hidden}
th{font-family:"IBM Plex Mono",monospace;font-size:7.4pt;letter-spacing:.1em;text-transform:uppercase;color:#555b6b;text-align:left;padding:9px 11px;background:#eef1f5;font-weight:500}
td{padding:8px 11px;border-top:1px solid #edf0f4;vertical-align:top;font-size:8.8pt;color:#3b3f4c}
.conn td{font-size:8.3pt;padding:7px 10px;line-height:1.4}.conn td:first-child{width:1.45in;color:#13131a}.conn td:nth-child(3){width:1.0in}.conn td:nth-child(2){width:1.6in}
.st{display:inline-block;font-size:7.6pt;font-weight:700;padding:2px 8px;border-radius:999px;white-space:nowrap}
.st-weeks1–3{background:#dff1f4;color:#15606f}.st-foundingbeta{background:#e7e9fa;color:#3d4aa8}.st-publiclaunch{background:#fff0d6;color:#7a4a00}
.st-confirmatkickoff{background:#f2f2f4;color:#555}.st-later{background:#f2f2f4;color:#777}
.small{font-size:8.3pt;color:#555b6b;margin-top:10px}
.price td{font-size:9.4pt}.price td span{font-size:8.4pt;color:#666c7b}.price .r{text-align:right;white-space:nowrap;width:1in}
.price td:nth-child(2){width:1.9in;font-size:8.6pt}
.price tr.sub td{background:#f6f8fa;font-weight:600;color:#13131a}.price tr.inc td{background:#eef6f8;font-size:8.6pt;color:#15606f}
.price tr.tot td{background:linear-gradient(90deg,#1f7d90,#4a5bc0);color:#fff;font-weight:700;font-size:11pt}.price tr.tot td span{color:#dfe9f5;font-weight:400;font-size:8.4pt}.price tr.tot small{font-size:8pt;font-weight:400;margin-left:2px}
.addons td:first-child{width:auto}
.alt{background:#fff;border:1px dashed #9fb3c8;border-radius:12px;padding:12px 16px}.alt p{margin:0;font-size:9.2pt;color:#3b3f4c}
.steps{display:grid;grid-template-columns:repeat(4,1fr);gap:9px}.steps div{background:#fff;border:1px solid #e3e6ec;border-radius:12px;padding:10px 12px}
.steps span{font-family:"IBM Plex Mono",monospace;font-size:7.8pt;color:#6b79d6;font-weight:600;letter-spacing:.06em;text-transform:uppercase}.steps p{margin:4px 0 0;font-size:8.7pt;color:#3b3f4c;line-height:1.4}
.next{display:grid;gap:8px}.next div{display:grid;grid-template-columns:28px 1fr;gap:10px;align-items:center;background:#fff;border:1px solid #e3e6ec;border-radius:10px;padding:9px 12px}
.next b{width:26px;height:26px;border-radius:50%;background:linear-gradient(135deg,#4fa7b8,#6b79d6);color:#fff;display:grid;place-items:center;font-size:9.5pt}.next p{margin:0;font-size:9.5pt}
.foot{position:absolute;left:.7in;right:.7in;bottom:.4in;display:flex;justify-content:space-between;font-family:"IBM Plex Mono",monospace;font-size:7.2pt;letter-spacing:.06em;color:#8a90a0;z-index:1}
"""

html = f"""<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><title>NRGTech Proposal for Shamil Jessa</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500;600&display=swap" rel="stylesheet">
<style>{CSS}</style></head><body>{''.join(pages)}</body></html>"""
out_html = HERE / "proposal.html"
out_html.write_text(html)

pdf = HERE.parent / "NRGTech-Proposal-Shamil-Jessa.pdf"
chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
subprocess.run([chrome, "--headless=new", "--no-pdf-header-footer", "--virtual-time-budget=8000", "--run-all-compositor-stages-before-draw",
                f"--print-to-pdf={pdf}", out_html.as_uri()], check=True, capture_output=True)
import fitz
doc = fitz.open(pdf)
doc.set_metadata({"title": "NRGTech Proposal for Shamil Jessa", "author": "NRGTech", "subject": "NRG Agent + MLS for shamiljessa.com"}); doc.saveIncr()
print("pages:", doc.page_count, "size(in):", round(doc[0].rect.width / 72, 2), "x", round(doc[0].rect.height / 72, 2))
fonts = sorted({f[3] for p in doc for f in p.get_fonts()})
print("fonts:", fonts)
prev = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / "_preview"
prev.mkdir(exist_ok=True)
for i, p in enumerate(doc):
    p.get_pixmap(dpi=80).save(prev / f"p{i+1}.png")
print("totals:", m(phase1), m(full), m(annual), "save", m(save), "| Essentials", m(essm), m(essa), "| included value", m(inc_value))
