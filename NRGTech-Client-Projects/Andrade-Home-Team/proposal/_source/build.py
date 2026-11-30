#!/usr/bin/env python3
"""Builds the Andrade Home Team proposal: proposal.html -> PDF (headless Chrome) -> page PNGs for review.

Price decided by Roozbeh 2026-11-25: CA$250/month + HST, custom team package, 2 agents.
Savings figures come from 02-cost-analysis.md (addendum 2026-11-25). Feature status (live vs planned)
follows _team/reports/2026-11-24-nrg-agent-feature-facts.md and 01-gap-and-build-analysis.md.

Run:  python3 NRGTech-Client-Projects/Andrade-Home-Team/proposal/_source/build.py
Set SHOW_CONFIRM_BOX = False once Roozbeh has confirmed every item in CONFIRM.
"""
import base64, pathlib, re, subprocess, sys

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent
DATE = "November 25, 2026"
VALID = "December 24, 2026"
SHOW_CONFIRM_BOX = True

# ---------- numbers (all CAD) ----------
HST = 0.13
FX = 1.37                       # working rate used in 02-cost-analysis.md
PRICE = 250.00
PRICE_HST = round(PRICE * (1 + HST), 2)                 # 282.50
RN_M, RN_Y = 59.00, 628.00                              # RealtyNinja MLS®/IDX widget, monthly or yearly plan (plan inferred)
SB_USD_INC, SB_USD_PRE = 28.25, 25.00                   # Supabase Pro incl. / excl. HST (from Eduardo)
rn_m_inc = round(RN_M * (1 + HST), 2)                   # 66.67
rn_y_inc_m = round(RN_Y * (1 + HST) / 12, 2)            # 59.14
sb_inc = round(SB_USD_INC * FX, 2)                      # 38.70
sb_pre = round(SB_USD_PRE * FX, 2)                      # 34.25
save_lo, save_hi = round(rn_y_inc_m + sb_inc, 2), round(rn_m_inc + sb_inc, 2)          # 97.84 / 105.37
save_lo_pre, save_hi_pre = round(RN_Y / 12 + sb_pre, 2), round(RN_M + sb_pre, 2)       # 86.58 / 93.25
net_lo, net_hi = round(PRICE_HST - save_hi, 2), round(PRICE_HST - save_lo, 2)          # 177.13 / 184.66
net_lo_pre, net_hi_pre = round(PRICE - save_hi_pre, 2), round(PRICE - save_lo_pre, 2)  # 156.75 / 163.42
assert (PRICE_HST, rn_m_inc, rn_y_inc_m, sb_inc) == (282.5, 66.67, 59.14, 38.7), (PRICE_HST, rn_m_inc, rn_y_inc_m, sb_inc)
assert (save_lo, save_hi, net_lo, net_hi) == (97.84, 105.37, 177.13, 184.66), (save_lo, save_hi, net_lo, net_hi)

def m(x, dec=2):
    return f"${x:,.{dec}f}"

# time saved, once all four phases are live: (task, assumption, minutes saved per MONTH low, high).
# Converted to hours a week with one figure, WPM weeks per month. An estimate, not a measurement.
WPM = 4.33
TIME = [
    ("First replies and follow-ups to online leads", "About 30 online leads a month for the team, 4 messages each (120 a month), 5 to 8 minutes to write by hand against about 1 minute to review a draft", 120 * 4, 120 * 7),
    ("Monthly market newsletter", "One issue a month: 3 to 5 hours to write and design today against about 1 hour to review a drafted one", 2 * 60, 4 * 60),
    ("Home evaluations and CMAs", "About 4 requests a month: 60 to 90 minutes to prepare by hand against 15 to 20 minutes to review a draft", 4 * 40, 4 * 75),
    ("Listing pages and the sold-prices page", "7 hand-made listing pages at 15 to 30 minutes each a month, plus about 30 minutes a month on the listings section", 7 * 15 + 30, 7 * 30 + 30),
    ("Birthdays and home anniversaries", "About 40 occasions a month: 5 to 6 minutes each by hand against about 1 minute to approve", 40 * 4, 40 * 5),
    ("Checklists, intake re-typing, Canva fills, lead logging", "About 10 such tasks a month: 15 to 25 minutes each by hand against about 5 minutes with NRG Agent", 10 * 10, 10 * 20),
]
TIME = [(a, b, lo / 60 / WPM, hi / 60 / WPM) for a, b, lo, hi in TIME]
t_lo, t_hi = round(sum(t[2] for t in TIME) * 2) / 2, round(sum(t[3] for t in TIME) * 2) / 2
assert (t_lo, t_hi) == (4.5, 8.0), (t_lo, t_hi)

CONFIRM = [
    "<b>Billing start.</b> The 14-day free trial starts at kickoff; the $250 subscription starts on day 15. Alternative: start billing when Phase 1 is live.",
    "<b>Term.</b> 12-month minimum on monthly billing for the whole package (it includes website and CRM-type services), then month to month.",
    "<b>Fair use.</b> Included: up to 1,000 text-message segments a month for the team, and a newsletter list of up to 5,000 contacts. Above that, at cost.",
    "<b>Team size.</b> Price covers 2 agents. A third agent is quoted when you add one.",
    "<b>Phone-call voice</b> (calling the NRG Agent number): planned, priced when it ships; not part of the $250.",
    "<b>Branded address.</b> Hosted pages run on an NRGTech address; a sub-domain such as homes.andradehometeam.ca is planned and confirmed at kickoff.",
    "<b>Dates.</b> Phase timings are targets from kickoff, not promises. Proposal valid until " + VALID + ".",
]

wordmark = base64.b64encode((HERE / "wordmark-teal-480.png").read_bytes()).decode()
MESH = """<svg viewBox="0 0 512 512" aria-hidden="true"><path d="M152 152 L360 193" stroke="#6b79d6" stroke-width="26" stroke-linecap="round"/>
<path d="M152 152 L221 388 L360 193" fill="none" stroke="#1f7d90" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="152" cy="152" r="45" fill="#1f7d90"/><circle cx="360" cy="193" r="48" fill="#6b79d6"/><circle cx="221" cy="388" r="45" fill="#1f7d90"/></svg>"""
LOGO = f'<div class="logo">{MESH}<img src="data:image/png;base64,{wordmark}" alt="NRGTECH"></div>'

PAGES = []
def page(body, cls=""):
    n = len(PAGES) + 1
    foot = "" if n == 1 else f'<div class="foot"><span>NRGTech · Proposal for Andrade Home Team · {DATE}</span><span>{n:02d}</span></div>'
    PAGES.append(f'<section class="page {cls}" data-n="{n}">{body}{foot}</section>')

def eyebrow(num, text):
    return f'<div class="eyebrow"><span class="badge">{num}</span>{text}</div>'

PHASE = {"live": ("Live today", "pl-live"), "p1": ("Phase 1 · weeks 1–3", "pl-p1"), "p2": ("Phase 2 · weeks 3–8", "pl-p2"),
         "p3": ("Phase 3 · weeks 7–12", "pl-p3"), "p4": ("Phase 4 · weeks 10–16", "pl-p4")}
def pill(k, extra=""):
    t, c = PHASE[k]
    return f'<span class="pill {c}">{t}{extra}</span>'

# ---------- 01 cover ----------
page(f"""
<div class="cover-top">{LOGO}<div class="mono">PROPOSAL · {DATE.upper()}</div></div>
<div class="cover-mid">
  <div class="eyebrow plain">PREPARED FOR EDUARDO AND ELISABETH ANDRADE · ANDRADE HOME TEAM · ROYAL LEPAGE TEAM REALTY</div>
  <h1>Your team's real estate PA,<br><span class="accent">built around the tools you already use.</span></h1>
  <p class="lede">One custom package for both of you: NRG Agent, your own MLS® feed on andradehometeam.ca, automatic lead follow-up, home evaluations, newsletters and client touchpoints, in English, French, German and Spanish.</p>
  <div class="cover-cards">
    <div><b>{m(PRICE, 0)}</b><span>per month + HST, for both agents and everything in this proposal</span></div>
    <div><b>$0 setup</b><span>Your website, BoldTrail, Calendly, Canva and NexOne all stay</span></div>
    <div><b>≈ $98–105</b><span>a month you stop paying: RealtyNinja and Supabase are no longer needed</span></div>
  </div>
</div>
<div class="cover-bot"><div><b>Narges Shahsavarani</b>, Founder · <b>Roozbeh Abbasi</b>, CTO<br>NRGTech · info@nrgtech.ca · nrgtech.ca</div><div class="mono right">VALID UNTIL {VALID.upper()}<br>ALL PRICES IN CAD</div></div>
""", "cover")

# ---------- 02 what we heard ----------
GOALS = [
    ("Newsletter and client communications", "A recurring newsletter with images and video, designed and written by NRG Agent from your input and brand kit. You review, edit by hand or by chat, approve; it sends one-to-one or in bulk, on a schedule."),
    ("Automatic lead follow-up", "Online leads captured and followed up automatically, by email and by text."),
    ("AI home evaluations", "Evaluations for sellers, with your own edit in the back end before anything goes out."),
    ("Listings without the manual work", "Listings added to your website without doing it by hand."),
    ("Webforms and e-signature", "Online forms connected to NexOne, including e-signatures."),
    ("Canva, in your brand", "Listing presentations and marketing made in Canva with your brand."),
    ("Branded checklists", "Buyer and seller checklists, plus a follow-up checklist as a branded form."),
    ("NRG Agent by text", "You, your team and your clients can text NRG Agent."),
    ("NRG Agent by voice", "Hands-free: “Hey NRG Agent”."),
    ("Birthdays and anniversaries", "Automatic touchpoints on the dates that matter to your clients."),
    ("Four languages", "English, German and Spanish, and French, as you asked in your latest email."),
]
page(f"""
{eyebrow("01", "YOUR SITUATION AND GOALS")}
<h2>Thank you, Eduardo and Elisabeth.</h2>
<p>You are a growing two-agent team serving Ottawa buyers and sellers in four languages. You want the routine work to run in the background without losing the personal touch your clients know you for, and without rebuilding what already works. Here is what you asked for, in short:</p>
<div class="goals">
{''.join(f'<div class="goal"><span class="gn">{i+1:02d}</span><div><h4>{t}</h4><p>{d}</p></div></div>' for i, (t, d) in enumerate(GOALS))}
  <div class="goal keep"><span class="gn">+</span><div><h4>And what stays</h4><p>andradehometeam.ca on Vercel, BoldTrail (rlpSPHERE), Calendly, Canva and NexOne. We fit around them.</p></div></div>
</div>
<div class="profile">
  <div><b>2 REALTORS®</b><span>Eduardo (English, French, Spanish) and Elisabeth (English, German, Spanish)</span></div>
  <div><b>Monthly habit</b><span>Your blog already carries a monthly Ottawa market update and a report sign-up</span></div>
  <div><b>6 website forms</b><span>Home evaluation, sold data, referral, contact, market report, trade recommendation</span></div>
  <div><b>2 tools to retire</b><span>RealtyNinja (listings and sold prices) and Supabase (lead logging into BoldTrail)</span></div>
</div>
""")

# ---------- 03 how it fits ----------
page(f"""
{eyebrow("02", "HOW IT FITS TOGETHER")}
<h2>One assistant in the middle of your business.</h2>
<p>NRG Agent sits between the tools you keep and the people you serve. Two tools are replaced; everything else stays where it is.</p>
<div class="hub">
  <div class="col">
    <div class="spoke"><b>andradehometeam.ca</b><span>Stays on Vercel. Forms, listings, sold prices and evaluations run through NRG Agent.</span><i class="k keep">KEEP</i></div>
    <div class="spoke"><b>BoldTrail (rlpSPHERE)</b><span>Stays your CRM. Every new lead is copied in; contacts and dates come out by export.</span><i class="k keep">KEEP</i></div>
    <div class="spoke"><b>Calendly</b><span>Stays. Bookings become leads in NRG Agent.</span><i class="k keep">KEEP</i></div>
    <div class="spoke"><b>Your mailbox and calendar</b><span>Inbox triage, drafts and sends with your signature.</span><i class="k keep">KEEP</i></div>
  </div>
  <div class="core">{MESH}<b>NRG Agent</b><span>on your phones and desktops, for both of you</span></div>
  <div class="col">
    <div class="spoke new"><b>Your own MLS® data feed</b><span>Listings, sold data and CMAs, shared by NRG Agent and your website.</span><i class="k swap">REPLACES REALTYNINJA</i></div>
    <div class="spoke new"><b>NRG Agent lead capture</b><span>Logs website, Calendly and listing-page leads and routes them to BoldTrail.</span><i class="k swap">REPLACES SUPABASE</i></div>
    <div class="spoke"><b>Canva</b><span>Your brand templates filled with listing and client details.</span><i class="k keep">KEEP</i></div>
    <div class="spoke"><b>NexOne + SkySlope</b><span>Forms signed electronically; signed packages filed to NexOne.</span><i class="k keep">KEEP</i></div>
  </div>
</div>
<div class="eyebrow plain" style="margin-top:18px">WHAT CHANGES FOR YOU</div>
<table class="ba"><thead><tr><th>Today, as we understand it</th><th>With NRG Agent</th></tr></thead><tbody>
<tr><td>Listing pages written and updated by hand</td><td>Listings appear, update and close by themselves from your MLS® feed</td></tr>
<tr><td>Leads logged into BoldTrail through Supabase</td><td>Leads captured, answered and copied to BoldTrail by NRG Agent</td></tr>
<tr><td>Sold prices behind a RealtyNinja sign-in</td><td>Your own sold-prices page, where every registration is your lead</td></tr>
<tr><td>Each month's market report written and designed by you</td><td>Drafted on your schedule, in your brand, ready for your approval</td></tr>
<tr><td>Birthdays and anniversaries tracked one by one</td><td>Greetings drafted a week ahead, in each client's language</td></tr>
</tbody></table>
""")

# ---------- 04 day one ----------
DAYONE = [
    ("Today screen and morning brief", "A 7:30 brief on your phone: appointments, to-dos, clients waiting on a follow-up, drafts to approve, birthdays coming up. An evening wrap at 9 pm."),
    ("Client records with consent", "Every contact carries a CASL consent status, notes, to-dos and timed reminders."),
    ("Lead replies", "A website lead becomes a client record, a to-do and a drafted first reply by email or text. Optional after-hours autopilot for that first reply."),
    ("A team texting number", "A Canadian business number. Incoming texts reach the app; replies are drafted when you ask. Texts are blocked for anyone who has opted out."),
    ("Inbox and calendar", "With Microsoft 365 (Outlook): inbox triage every 5 minutes, portal lead emails such as REALTOR.ca picked up, your calendar in the brief."),
    ("MLS® search, sold data and CMAs", "Once your feed is approved: live search, sold prices, CMA reports as PDF, Word or PowerPoint, and new-listing alerts to you for your buyers."),
    ("Documents, library and brand kit", "Branded documents on request, your files searchable from chat, a brand kit and an email signature on every send."),
    ("Deals and calculators", "A deal record with a deal-sheet PDF; land transfer tax and mortgage estimates; a route for your showings when you ask."),
]
page(f"""
{eyebrow("03", "THE SOLUTION · WHAT YOU HAVE ON DAY ONE")}
<h2>NRG Agent is live. You start with it on day one.</h2>
<p>NRG Agent is running today at app.nrgtech.ca; Ottawa Ideal Homes, our first team, runs on it. You both start with a 14-day free trial, no card needed, and these features work from the first day:</p>
<div class="dayone">
{''.join(f'<div><span class="tick">✓</span><h4>{t}</h4><p>{d}</p></div>' for t, d in DAYONE)}
</div>
<div class="eyebrow plain" style="margin-top:4px">THREE LEVELS OF AUTOMATION, USED THROUGHOUT THIS PROPOSAL</div>
<div class="levels">
  <div class="lv a"><span class="dot"></span><h4>Runs on its own</h4><p>Routine, rule-based work: capturing leads, updating listings, tracking dates, preparing drafts on schedule.</p></div>
  <div class="lv t"><span class="dot"></span><h4>One-tap approval</h4><p>Anything sent in your name starts as a draft you approve. When you trust a step, you can switch it to autopilot.</p></div>
  <div class="lv y"><span class="dot"></span><h4>Stays with you</h4><p>Judgement and relationships: pricing advice, negotiation, signatures and the conversations that win clients.</p></div>
</div>
<div class="note"><b>How to read the next pages.</b> Each of your eleven goals has a page section: what it does for you day to day, how it works, and its automation level. A <span class="pill pl-live">Live today</span> tag means you can use it now. A phase tag such as <span class="pill pl-p2">Phase 2 · weeks 3–8</span> means we build or connect it for your team during the rollout. Those parts are planned, and we say so wherever they appear.</div>
""")

# ---------- 05-08 features ----------
F = [
 dict(n="01", t="Newsletter and semi-automated communications", tags=["p3"],
  day="On the day you set, a fresh issue of your market report is waiting in NRG Agent: written in your voice, in your colours, with the month's figures, your new listings, your latest blog posts and the photos or video you gave it. You change anything by typing or by asking (“shorter intro, add Saturday's open house”) and approve. One-off emails to a client work the same way from a chat request.",
  how=["Inputs: chat, links, uploaded images, files and PDFs, plus your brand kit", "Each scheduled issue is generated fresh, then held for your approval", "Bulk sending in batches, with an unsubscribe link for every recipient and bounces removed", "Video appears as a picture that opens the clip; one-to-one emails go from your mailbox with your signature"],
  auto="Issue drafted on schedule; sending at the set time once approved; unsubscribes and bounces handled",
  tap="Every issue and every one-off email",
  you="What to feature, the final read, and who is on the list",
  live="brand kit, signature, drafts with one-tap approval, document engine", plan="scheduler, bulk sender, edit by chat"),
 dict(n="02", t="Automatic lead follow-up by email and text", tags=["live", "p1"],
  day="Someone asks for a home evaluation at 10 pm. Within minutes they have a warm reply by email, and by text if they gave a mobile number and agreed to texts. The lead is in NRG Agent and in BoldTrail, and it is on your Today screen in the morning. Follow-ups continue on the schedule you choose (for example a text the same day, an email on day 1, a text on day 3) and stop as soon as they reply or you take over.",
  how=["Your six website forms forward to NRG Agent through a small change to your site's contact function", "Calendly bookings and sign-ups from the new listings and sold-prices pages arrive as leads too", "Every lead is copied to BoldTrail, so it stays your system of record", "Templates in your own wording and in the client's language"],
  auto="Capture, logging, the copy to BoldTrail and the follow-up schedule; first replies after hours if you switch autopilot on",
  tap="By default, each reply is a draft; turn on autopilot step by step when you are ready",
  you="The conversation once a lead replies, calls and meetings",
  live="lead capture with a drafted first reply, after-hours autopilot, texting", plan="multi-step follow-ups, your six forms, BoldTrail and Calendly links"),
 dict(n="03", t="AI home evaluations, with your edit and a CMA PDF", tags=["p2"],
  day="A seller fills in your existing “Free Home Evaluation” form. NRG Agent prepares a draft value range with comparable sales from your own MLS® feed and a branded CMA PDF, and tells you it is ready. You swap a comparable, adjust the range or add a note, by tapping or by asking, regenerate, and release it. Nothing reaches the seller until you approve it.",
  how=["The valuation engine already running on ottawaidealhomes.ca, set up for your team", "Sold data from your feed's Premium tier (two years of closed sales)", "CMA PDF in your brand, saved with each version you make", "The feed has no square footage, year built, garage or basement, so your knowledge of the home completes the picture"],
  auto="Draft range, comparables, PDF, the lead record and the copy to BoldTrail",
  tap="Releasing the report to the seller",
  you="The final value range and the listing conversation",
  live="CMA reports from your feed in NRG Agent; the engine runs for Ottawa Ideal Homes", plan="the engine for your team, edit and regenerate by chat"),
 dict(n="04", t="Listings and sold prices on your own website", tags=["p2"],
  day="Your new listing appears on andradehometeam.ca with photos, price and details straight from the MLS® feed, and shows as sold when it closes. Nobody edits HTML. Your seven hand-made listing pages become automatic pages, with the old links redirected. Your “View Ottawa sold prices” button keeps working: visitors register, accept the board's terms and search sold prices, and each registration becomes a lead.",
  how=["Your own SimplyRETS feed under your PropTx IDX/VOW agreement, which names andradehometeam.ca", "A small script replaces the RealtyNinja embed on your listings and sold-listings pages", "Listing detail pages hosted by NRGTech in your site's look", "The same feed powers MLS® search, sold data and alerts inside NRG Agent"],
  auto="Listings appear, update and close by themselves; registrations become leads",
  tap="Nothing to approve day to day",
  you="Which listings to feature; signing the board's data agreement",
  live="MLS® feed in NRG Agent (search, sold, alerts); Ottawa Ideal Homes runs listing and sold-prices pages", plan="the widget, listing pages and sold-prices page on your site"),
 dict(n="05", t="Webforms and e-signature", tags=["live", "p1", "p4"],
  day="A buyer completes a branded intake form online, or you give the details in chat. NRG Agent builds the deal record and a deal sheet. When it is time to sign, the OREA forms are prepared in SkySlope (we confirm your access through the board at kickoff) and sent for e-signature. Your own non-OREA documents can go out through DocuSign. The signed package goes to NexOne with one upload or one email.",
  how=["Intake forms hosted by NRGTech; answers land in the deal record", "We have asked SkySlope for partner access; it is not confirmed yet. Once it is, OREA forms are filled in SkySlope from your deal data", "NexOne has no connection for outside apps, so filing there stays a single upload", "See Honest limits for the detail"],
  auto="Intake answers into the deal record; the deal sheet",
  tap="Sending a document for signature",
  you="The final check of every form, signing, and the NexOne upload",
  live="deal records and the deal-sheet PDF", plan="intake forms (Phase 1); e-signature (Phase 4, timing depends on SkySlope)"),
 dict(n="06", t="Canva marketing in your brand", tags=["p4"],
  day="“Make a listing presentation for 1318 Lisgar.” NRG Agent fills your Canva brand template with the listing facts, photos and your details, hands you the Canva link to finish it, and attaches the PDF to a draft email. The same works for just-listed and just-sold posts and open-house flyers.",
  how=["A Canva connection each of you approves once from your own Canva account", "Template filling needs Canva Pro, Teams or Enterprise", "We help you set up the first templates at onboarding", "Our Canva integration needs Canva's review before it goes live"],
  auto="Filling the template and exporting the PDF",
  tap="Attaching it to an email or sending it",
  you="Final design touches in Canva, and posting",
  live="brand kit and branded images in NRG Agent", plan="the Canva connection, after Canva's review"),
 dict(n="07", t="Branded buyer, seller and follow-up checklists", tags=["live", "p1"],
  day="“Send the Smiths the buyer checklist.” They get a page with your logo, in their language. They tick items as they go, you see their progress on Today, and the completed checklist is saved as a PDF on their record. Seller and follow-up checklists work the same way, and your current dream-home questionnaire becomes one of them.",
  how=["Checklist content written with you, then designed in your brand", "Sent by email or text from chat", "Answers land on the client's record and as to-dos for you", "Printable PDF versions for meetings"],
  auto="Progress tracking, your reminders and the completed PDF",
  tap="Sending the checklist",
  you="Approving the checklist content once",
  live="branded checklist PDFs from the document engine", plan="interactive checklist forms"),
 dict(n="08", t="NRG Agent by text", tags=["live", "p3"],
  day="Between showings you text the team number: “what did the Lisgar seller say yesterday?” and get the answer. Clients text the same number; their message lands in NRG Agent with a reply drafted for you. If you choose, NRG Agent can answer simple client questions itself, such as listing facts, a document from your library or your booking link, and hand everything else to you.",
  how=["One Canadian business number for the team, registered with the carriers", "Each text is logged to the client's record; a STOP reply will record the opt-out on the client's consent (part of the build)", "Client answers never cover prices, legal questions or negotiation", "Client-facing answers stay off until you switch them on"],
  auto="Logging, consent checks and your teammate questions answered by text",
  tap="Replies to clients, unless you switch on client answers",
  you="Every conversation that needs your judgement",
  live="team number, incoming texts in the app, drafted replies, consent gate", plan="texting NRG Agent as a teammate; client answer mode; STOP-to-consent handling"),
 dict(n="09", t="NRG Agent by voice", tags=["p4"],
  day="In the car, you tap the microphone in the app, ask “who do I need to call today?” and hear the answer. Or a Siri shortcut opens NRG Agent; one tap to talk. Calling the NRG Agent number to talk hands-free is planned, priced when it ships. Today, your phone's keyboard dictation already works in the chat.",
  how=["Push-to-talk in the app, with spoken replies", "A Siri shortcut opens NRG Agent; one tap to talk", "A phone number you can call and talk to (planned, priced when it ships)", "Anything that sends a message still waits for your approval"],
  auto="Listening, answering and reading back",
  tap="Any message the conversation produces",
  you="Approving and sending",
  live="keyboard dictation in the chat", plan="push-to-talk, Siri shortcut; call-in voice planned, priced when it ships"),
 dict(n="10", t="Birthdays and home anniversaries", tags=["live", "p1"],
  day="A week before a client's birthday or each anniversary of their home purchase, a branded greeting is drafted in their language, by email or text. You approve it once and it goes out on the day. A short digest shows the week ahead.",
  how=["Contacts and dates imported from a BoldTrail export, refreshed monthly or live if BoldTrail allows", "New dates captured from your intake forms and checklists", "Occasions also appear in your morning brief", "Each greeting respects the client's consent status"],
  auto="Finding the dates, drafting ahead and sending on the day once approved",
  tap="Each greeting, or switch a type to autopilot",
  you="The personal note, and the gifts and calls",
  live="upcoming occasions in chat and in the morning brief", plan="BoldTrail import, greetings drafted ahead, weekly digest"),
 dict(n="11", t="Four languages: English, French, German and Spanish", tags=["p3"],
  day="A buyer writes in Spanish: the reply, the follow-ups and the checklist arrive in Spanish. A French-speaking seller gets the evaluation letter and newsletter in French. You choose each client's language once, and NRG Agent remembers it. French is included at no extra cost.",
  how=["Language set per client and per agent", "Newsletters by language group, or one bilingual issue", "Eduardo checks French and Spanish templates, Elisabeth German and Spanish, before first use", "App screens in all four languages are planned; your site's translation widget can stay"],
  auto="Writing in the client's language",
  tap="Every message, as with the other features",
  you="A native read of each new template",
  live="NRG Agent can already draft in other languages on request", plan="language per client, four-language templates and screens"),
]

def feat(f):
    tags = "".join(pill(k) for k in f["tags"])
    return f"""<div class="feat">
  <div class="fh"><span class="fn">{f['n']}</span><h3>{f['t']}</h3><div class="tags">{tags}</div></div>
  <div class="fb">
    <div class="fl"><p class="dd">{f['day']}</p><ul>{''.join(f'<li>{x}</li>' for x in f['how'])}</ul></div>
    <div class="fr">
      <div class="al a"><span>Runs on its own</span>{f['auto']}</div>
      <div class="al t"><span>One-tap approval</span>{f['tap']}</div>
      <div class="al y"><span>Stays with you</span>{f['you']}</div>
    </div>
  </div>
  <div class="fs"><span><b>Live today:</b> {f['live']}</span><span><b>Built for you:</b> {f['plan']}</span></div>
</div>"""

page(f'{eyebrow("03", "THE SOLUTION · FEATURE BY FEATURE")}' + feat(F[0]) + feat(F[1]) + feat(F[2]), "feats")
page(feat(F[3]) + feat(F[4]) + feat(F[5]), "feats")
page(feat(F[6]) + feat(F[7]) + feat(F[8]), "feats")
WEEK = [
    ("Monday 7:30", "Your morning brief: two showings, a CMA to finish, three follow-ups due and Maria's birthday on Thursday, with the greeting already drafted."),
    ("Monday 10 pm", "A Spanish-speaking seller asks for a home evaluation. Your after-hours autopilot replies in Spanish within minutes; the draft estimate and CMA wait for you in the morning."),
    ("Tuesday", "You adjust one comparable by chat, regenerate the CMA and release it. The lead is already in BoldTrail."),
    ("Wednesday", "Between showings you text the team number for the Lisgar seller's last message and dictate a note by voice."),
    ("Thursday", "The monthly market report is drafted in English and French. You change the intro, approve, and it goes out at 9 am."),
    ("Friday", "A new team listing appears on andradehometeam.ca and in your buyers' alerts; you ask for a listing presentation in Canva."),
]
page(feat(F[9]) + feat(F[10]) + f"""
<div class="eyebrow plain" style="margin-top:4px">A WEEK WITH NRG AGENT, ONCE ALL FOUR PHASES ARE LIVE</div>
<div class="week">{''.join(f'<div><span class="t">{a}</span><p>{b}</p></div>' for a, b in WEEK)}</div>""", "feats")

# ---------- honest limits ----------
LIMITS = [
    ("NexOne has no connection for outside apps", "NexOne does not publish an API, a webhook or an email intake that other software can use, so no outside app can push forms into it today.",
     "Forms and signatures run through NRG Agent and SkySlope. The signed package goes into NexOne with one upload or one email, which we prepare for you. If you ever move transaction work to SkySlope, the whole flow becomes end to end."),
    ("There is no “Hey NRG Agent” wake word", "Phones do not let a web app listen in the background, and even native iPhone apps cannot run a custom always-on wake word.",
     "Push-to-talk in the app, and a Siri shortcut that opens NRG Agent; one tap to talk. Calling the NRG Agent number from the car is planned, priced when it ships."),
    ("OREA forms are filled in SkySlope, never by us", "OREA licenses its forms only to approved vendors such as SkySlope; we are not one, so we never host or fill blank OREA forms.",
     "SkySlope Forms can fill them from your deal data. We have asked SkySlope for partner access; it is not confirmed yet. Until it is, you complete the OREA form in SkySlope or NexOne as today, and NRG Agent tracks the rest."),
    ("BoldTrail's connection depends on your account", "BoldTrail (rlpSPHERE) does not publish an open connection for individual agents. What your Royal LePage account allows is something we check together.",
     "We copy each lead into BoldTrail through its lead-email address (the Lead Dropbox) or through Zapier, whichever your account shows. Contacts, birthdays and anniversaries come out through a CSV export. BoldTrail stays your system of record."),
]
page(f"""
{eyebrow("04", "HONEST LIMITS")}
<h2>Four things we can't do exactly as asked, and what you get instead.</h2>
<p>We would rather tell you now than surprise you later. In each case the nearest alternative still removes most of the manual work.</p>
<div class="limits">
{''.join(f'<div class="lim"><div class="lq"><span>THE LIMIT</span><h4>{a}</h4><p>{b}</p></div><div class="la"><span>WHAT YOU GET</span><p>{c}</p></div></div>' for a, b, c in LIMITS)}
</div>
<p class="small">Also good to know: the MLS® feed does not include square footage, year built, garage or basement details, so evaluations lean on what you know about the home. A Gmail mailbox is planned but not connected yet; Microsoft 365 (Outlook) connects today.</p>
""")

# ---------- rollout ----------
WEEKS = 16
def bar(start, end, cls, label):
    left = start / WEEKS * 100
    width = (end - start) / WEEKS * 100
    if end - start < 4:   # short bar: label sits to the right of it
        return (f'<div class="bar {cls}" style="left:{left:.2f}%;width:{width:.2f}%"></div>'
                f'<span class="bl" style="left:calc({left + width:.2f}% + 6px)">{label}</span>')
    return f'<div class="bar {cls}" style="left:{left:.2f}%;width:{width:.2f}%">{label}</div>'
ROWS = [
    ("Kickoff and free trial", "Both agents in NRG Agent; brand kit; data agreement signed", bar(0, 2, "b0", "14-day free trial")),
    ("Board approval of your feed", "PropTx IDX/VOW approval, usually 1–3 weeks", bar(0.5, 3, "bw", "Board's timing, 1–3 weeks")),
    ("Phase 1 · Day-one value", "Lead follow-up, BoldTrail copy, Calendly, birthdays, checklists, intake forms", bar(1, 3, "b1", "Weeks 1–3")),
    ("Phase 2 · Your website", "Listings, listing pages, sold-prices page, home evaluations", bar(3, 8, "b2", "Weeks 3–8")),
    ("Phase 3 · Communications", "Newsletter and scheduling, NRG Agent by text, four languages", bar(7, 12, "b3", "Weeks 7–12")),
    ("Phase 4 · Partner-dependent", "E-signature via SkySlope, Canva connection, voice", bar(10, 16, "b4", "Weeks 10–16, partner timing")),
]
ticks = "".join(f'<span style="left:{w / WEEKS * 100:.2f}%">{w}</span>' for w in range(0, WEEKS + 1, 2))
page(f"""
{eyebrow("05", "ROLLOUT AND TIMELINE")}
<h2>Four phases, value from the first weeks.</h2>
<p>We start with what saves you time immediately and uses what is already live, then retire RealtyNinja, then grow your communications. Partner-dependent items come last because their timing is not ours to set.</p>
<div class="gantt">
  <div class="gh"><div class="gx">WEEKS FROM KICKOFF</div><div class="ticks">{ticks}</div></div>
  {''.join(f'<div class="gr"><div class="gl"><b>{a}</b><span>{b}</span></div><div class="gt">{c}</div></div>' for a, b, c in ROWS)}
  <div class="gr ms"><div class="gl"><b>Milestones</b></div><div class="gt">
    <i class="mk" style="left:{3 / WEEKS * 100:.2f}%"><span>Supabase can be cancelled</span></i>
    <i class="mk" style="left:{8 / WEEKS * 100:.2f}%"><span>RealtyNinja can be cancelled</span></i>
    <i class="mk" style="left:{12 / WEEKS * 100:.2f}%"><span>First scheduled newsletter</span></i>
  </div></div>
</div>
<div class="grid2">
  <div class="card soft"><h4>No double running for longer than needed</h4><p>Keep Supabase until your leads arrive in NRG Agent and BoldTrail correctly (end of Phase 1; export its records before cancelling), and RealtyNinja until your new listings and sold-prices pages are live (end of Phase 2). We tell you the day each one can go.</p></div>
  <div class="card soft"><h4>Targets, not promises</h4><p>Weeks count from kickoff. Board approval, SkySlope and Canva's review run on their own calendars; we keep you posted at each step and never switch anything off before its replacement works.</p></div>
</div>
""")

# ---------- savings + time ----------
page(f"""
{eyebrow("06", "WHAT YOU SAVE")}
<h2>Two subscriptions you no longer need.</h2>
<table class="price sv">
<thead><tr><th>Today</th><th>Replaced by</th><th class="r">Monthly, incl. tax</th><th class="r">Yearly, incl. tax</th></tr></thead>
<tbody>
<tr><td><b>RealtyNinja MLS®/IDX widget</b><br><span>{m(RN_M, 0)}/month or {m(RN_Y, 0)}/year + HST (plan inferred from your site)</span></td><td>Your own MLS® feed, listings and sold-prices pages</td><td class="r">{m(rn_y_inc_m)}–{m(rn_m_inc)}</td><td class="r">{m(RN_Y * (1 + HST))}–{m(rn_m_inc * 12)}</td></tr>
<tr><td><b>Supabase Pro</b><br><span>US${SB_USD_INC:.2f}/month incl. tax, at US$1 = CA${FX:.2f}</span></td><td>NRG Agent lead capture and the copy to BoldTrail</td><td class="r">{m(sb_inc)}</td><td class="r">{m(sb_inc * 12)}</td></tr>
<tr class="tot"><td colspan="2">You stop paying about</td><td class="r">{m(save_lo)}–{m(save_hi)}</td><td class="r">{m(save_lo * 12, 0)}–{m(save_hi * 12, 0)}</td></tr>
</tbody></table>
<div class="netrow">
  <div><span>NRG Agent package</span><b>{m(PRICE_HST)}</b><em>{m(PRICE, 0)} + HST</em></div>
  <div class="op">−</div>
  <div><span>What you stop paying</span><b>{m(save_lo)}–{m(save_hi)}</b><em>incl. tax</em></div>
  <div class="op">=</div>
  <div class="hl"><span>Net new spend</span><b>≈ {m(net_lo, 0)}–{m(net_hi, 0)}</b><em>a month incl. HST (≈ {m(net_lo_pre, 0)}–{m(net_hi_pre, 0)} before tax)</em></div>
</div>
<div class="eyebrow plain" style="margin-top:22px">TIME BACK IN YOUR WEEK, ONCE ALL FOUR PHASES ARE LIVE · AN ESTIMATE, NOT A MEASUREMENT</div>
<table class="price tm">
<thead><tr><th>Task</th><th>What we assumed</th><th class="r">Hours saved a week</th></tr></thead>
<tbody>
{''.join(f'<tr><td><b>{a}</b></td><td>{b}</td><td class="r">{c:.1f}–{d:.1f}</td></tr>' for a, b, c, d in TIME)}
<tr class="tot"><td colspan="2">Estimated total, across both of you</td><td class="r">about {t_lo:g}–{t_hi:g} h</td></tr>
</tbody></table>
<p class="small">Monthly figures are converted at {WPM} weeks a month. These are planning assumptions, not your data and not results from other clients. Your real lead volume, subscriber list and number of evaluations will move the figure up or down. We are happy to walk through it with your own numbers at kickoff. RealtyNinja's price is the public price of the plan that matches your site; please confirm what you actually pay and when it renews.</p>
""")

# ---------- investment ----------
INCL = [
    "NRG Agent for both of you, with every feature in this proposal as each phase goes live",
    "Your own MLS® data feed with sold data (SimplyRETS Premium), shared by NRG Agent and your website",
    "Listings, listing pages and the sold-prices page on andradehometeam.ca",
    "Home evaluations with your edit and the branded CMA PDF",
    "Lead capture, follow-up by email and text, and the copy to BoldTrail",
    "Newsletter and scheduled communications, with consent and unsubscribe handled",
    "Branded checklists and intake forms; deal records and e-signature workflow",
    "Canva connection, NRG Agent by text, push-to-talk voice, birthdays and anniversaries",
    "English, French, German and Spanish",
    "A Canadian business texting number for the team, onboarding, support and every NRG Agent update",
]
KEEP = [
    ("Canva", "Pro, Teams or Enterprise, needed for template filling"),
    ("NexOne", "as required by your brokerage"),
    ("Vercel", "hosting for andradehometeam.ca"),
    ("BoldTrail (rlpSPHERE)", "through Royal LePage"),
    ("Calendly, Google Workspace and your domain", "as today"),
    ("DocuSign", "only if you choose it for non-OREA documents"),
]
confirm_box = ""
if SHOW_CONFIRM_BOX:
    confirm_box = f"""<div class="confirm"><div class="ch">TO CONFIRM WITH NRGTECH<span>Assumptions in this draft, confirmed in writing before you sign</span></div>
<ul>{''.join(f'<li>{c}</li>' for c in CONFIRM)}</ul></div>"""
page(f"""
{eyebrow("07", "YOUR INVESTMENT")}
<h2>One price for the team, everything included.</h2>
<div class="invest">
  <div class="big"><span class="mono">CUSTOM TEAM PACKAGE · 2 AGENTS</span><b>{m(PRICE, 0)}<small>/month + HST</small></b><em>{m(PRICE_HST)} a month with 13% HST · billed monthly through Stripe · $0 setup fees</em></div>
  <div class="terms">
    <div><b>14-day free trial</b><span>Start with NRG Agent free, no card</span></div>
    <div><b>Monthly billing</b><span>Secure Stripe subscription with automatic receipts</span></div>
    <div><b>12-month minimum</b><span>Then month to month</span></div>
    <div><b>Your data is yours</b><span>Contacts, content and photos always belong to you</span></div>
  </div>
</div>
<div class="incl">
  <div><div class="eyebrow plain">INCLUDED</div><ul class="chk">{''.join(f'<li>{x}</li>' for x in INCL)}</ul></div>
  <div><div class="eyebrow plain">STAYS YOUR OWN COST</div><ul class="kp">{''.join(f'<li><b>{a}</b>, {b}</li>' for a, b in KEEP)}</ul></div>
</div>
{confirm_box}
""")

# ---------- onboarding ----------
STEPS = [
    ("Week 0", "Kickoff call", "30 minutes with both of you. We confirm the questions below and start your free trial at app.nrgtech.ca."),
    ("Week 0", "Brand kit", "Logo files, colours (your navy), fonts, headshots and signature details. We build your kit and email signature in NRG Agent."),
    ("Week 0–3", "MLS® data agreement", "You sign the PropTx IDX/VOW agreement naming andradehometeam.ca; your Broker of Record approves it; the board's approval usually takes 1–3 weeks. We prepare the paperwork and connect the feed."),
    ("Week 1", "Website access", "Your web developer adds our forward to your contact function and our listings script (we supply both), or gives us access to the repository."),
    ("Week 1", "BoldTrail", "Together we find your Lead Dropbox address or Zapier option, and you export your contacts to CSV, with birthdays and anniversaries if stored."),
    ("Week 1", "Mailbox, calendar and texting", "Connect your mailbox and calendar; check whether Royal LePage must approve app access. We register the team's texting number."),
    ("Week 4–7", "Newsletter list and sending domain", "Your subscriber list with consent records, and two DNS records on andradehometeam.ca so your newsletter is authenticated."),
    ("Week 8+", "Canva, SkySlope and languages", "Canva plan and first templates, SkySlope access through your board, and your native review of French, German and Spanish templates."),
]
QS = [
    "Will the team grow in the next 12 months, and will anyone else (an assistant, say) need access?",
    "Is your royallepage.ca mailbox on Microsoft 365 or Google?",
    "Who maintains andradehometeam.ca, and can we work with them or the repository?",
    "In BoldTrail, do you see a Lead Dropbox address, a Zapier page or an API option?",
    "Roughly how many newsletter subscribers do you have, and are consent records kept?",
    "Which RealtyNinja plan do you pay for, and when does it renew?",
    "What does Royal LePage Team Realty require you to do in NexOne, and do you use SkySlope today?",
    "Which Canva plan do you have, and do you want clients to be able to text NRG Agent directly?",
]
page(f"""
{eyebrow("08", "ONBOARDING")}
<h2>What happens after you say yes.</h2>
<div class="onb">
{''.join(f'<div><span class="w">{w}</span><h4>{h}</h4><p>{p}</p></div>' for w, h, p in STEPS)}
</div>
<div class="eyebrow plain" style="margin-top:18px">EIGHT QUESTIONS FOR THE KICKOFF CALL</div>
<div class="qs">
{''.join(f'<div><b>{i+1}</b><p>{q}</p></div>' for i, q in enumerate(QS))}
</div>
""")

# ---------- why + privacy ----------
page(f"""
{eyebrow("09", "WHY NRGTECH AND NRG AGENT")}
<h2>Built in Ottawa. Ottawa Ideal Homes, our first team, runs on it.</h2>
<div class="why">
  <div class="card"><h4>A live product, not a promise</h4><p>NRG Agent is running today, with a 14-day free trial. Ottawa Ideal Homes, our first team, runs on it, and the home-evaluation engine and CMA reports you are getting already run on ottawaidealhomes.ca.</p></div>
  <div class="card"><h4>We fit around you</h4><p>Your website, your CRM, Calendly, Canva and NexOne all stay. We replace only the two tools that NRG Agent makes unnecessary.</p></div>
  <div class="card"><h4>Clear about what is live</h4><p>Every feature in this proposal is marked as live today or planned for a named phase. When something cannot be done, we say so and offer the nearest working alternative.</p></div>
  <div class="card"><h4>You work with the people who build it</h4><p>As one of our first teams, you talk directly to Narges and Roozbeh. Your feedback goes straight to the people building NRG Agent.</p></div>
</div>
{eyebrow("10", "DATA, PRIVACY AND CASL")}
<div class="priv">
  <div><h4>Your data stays yours</h4><p>Contacts, content and photos always belong to you, and you can export them at any time. We use them only to run your service, never sell them, and handle them under Canada's privacy law (PIPEDA). Our service providers (AI, hosting, texting) may process data outside Canada.</p></div>
  <div><h4>AI without training on your clients</h4><p>NRG Agent's AI runs on Anthropic's Claude API under Anthropic's commercial terms, which do not allow Anthropic to train its models on our customers' content. Any other provider we add (for example for voice) is chosen on the same terms and named before we switch it on.</p></div>
  <div><h4>Consent on every contact</h4><p>Each contact carries a consent record with its source and date. An inquiry gives implied consent for a limited time (six months under CASL), so the newsletter goes only to contacts who have given express consent.</p></div>
  <div><h4>Unsubscribe that works</h4><p>Every newsletter and every automated follow-up email we build for you carries a working unsubscribe link, processed automatically, and a STOP reply to a text records the opt-out on that contact's consent. Your name, your brokerage and its address appear in each one.</p></div>
  <div><h4>Nothing sent without you</h4><p>Until you switch on autopilot for a specific step, every message to a client waits for your approval. NRG Agent never signs, sends offers or moves money.</p></div>
  <div><h4>Brokerage-ready</h4><p>Templates carry Royal LePage Team Realty's name, and we check your brokerage's rules for listing display and advertising with you before launch.</p></div>
</div>
""")

# ---------- next steps ----------
page(f"""
{eyebrow("11", "NEXT STEPS")}
<h2>One step to start.</h2>
<div class="cta">
  <div class="ctab">{MESH}<div><b>Reply “yes” to Narges</b><span>and we'll book your 30-minute kickoff call within a week of your reply.</span></div></div>
</div>
<div class="next">
  <div><b>1</b><p><b>Kickoff call.</b> We go through the eight questions, start your 14-day free trial and set up your brand kit.</p></div>
  <div><b>2</b><p><b>Paperwork, in parallel.</b> Your MLS® data agreement goes to the board, and your web developer receives the forward and the listings script.</p></div>
  <div><b>3</b><p><b>Phase 1 live in about three weeks.</b> Leads followed up automatically, copied to BoldTrail, birthdays drafted ahead, checklists ready to send.</p></div>
</div>
<div class="sum">
  <div><span>Price</span><b>{m(PRICE, 0)}/month + HST</b></div>
  <div><span>Setup fees</span><b>$0</b></div>
  <div><span>You stop paying</span><b>≈ {m(save_lo, 0)}–{m(save_hi, 0)}/month</b></div>
  <div><span>Languages</span><b>EN · FR · DE · ES</b></div>
</div>
<div class="contact"><div><b>Narges Shahsavarani</b>, Founder<br><b>Roozbeh Abbasi</b>, CTO</div><div class="right">NRGTech · Ottawa<br>info@nrgtech.ca · nrgtech.ca</div></div>
<p class="small" style="margin-top:20px">All prices in Canadian dollars, plus HST (13%). Savings use the public RealtyNinja price for the plan that matches your site and the Supabase amount you gave us, at US$1 = CA$1.37. NRG Agent is in active development: features marked by phase are planned, and their weeks are targets counted from kickoff. Time savings are estimates. MLS® and the associated logos are trademarks of The Canadian Real Estate Association; REALTOR® is a trademark controlled by CREA and identifies its members. This proposal is valid until {VALID}.</p>
""")

# ---------- CSS ----------
CSS = "".join(f'@font-face{{font-family:Inter;font-weight:{w};src:url("fonts/Inter-{w}.ttf") format("truetype")}}' for w in (400, 500, 600, 700, 800)) + "".join(
      f'@font-face{{font-family:"IBM Plex Mono";font-weight:{w};src:url("fonts/IBMPlexMono-{w}.woff2") format("woff2")}}' for w in (500, 600)) + """
@page{size:Letter;margin:0}
*{box-sizing:border-box}html,body{margin:0;background:#f6f7f9;color:#13131a;font:10.2pt/1.48 Inter,system-ui,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{width:8.5in;height:11in;padding:.6in .68in .78in;position:relative;overflow:hidden;page-break-after:always;background:#f6f7f9}
.page::before{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;
 background:radial-gradient(circle at 8% 4%,rgba(79,167,184,.15),transparent 38%),radial-gradient(circle at 96% 96%,rgba(107,121,214,.13),transparent 40%),
 radial-gradient(rgba(19,19,26,.05) 1px,transparent 1.2px) 0 0/18px 18px}
.page>*{position:relative;z-index:1}
.logo{display:flex;align-items:center;gap:10px}.logo svg{width:34px;height:34px}.logo img{height:20px}
.mono,.eyebrow{font-family:"IBM Plex Mono",ui-monospace,monospace;letter-spacing:.13em;font-size:7.9pt;font-weight:500;color:#1f7d90;text-transform:uppercase}
.eyebrow{margin-bottom:8px;display:flex;align-items:center;gap:8px}
.badge{display:inline-grid;place-items:center;min-width:24px;height:18px;padding:0 6px;border-radius:999px;background:linear-gradient(135deg,#1f7d90,#6b79d6);color:#fff;font-weight:600;letter-spacing:.04em;font-size:7.5pt}
h1{font-size:33pt;line-height:1.08;letter-spacing:-.02em;margin:10px 0 18px;font-weight:800}
h2{font-size:19.5pt;line-height:1.15;letter-spacing:-.015em;margin:0 0 10px;font-weight:700}
h3{font-size:12pt;margin:0;letter-spacing:-.005em}
h4{margin:0 0 3px;font-size:10.4pt}
p{margin:0 0 9px;color:#3b3d48}.accent{color:#1f7d90}
.lede{font-size:12.6pt;color:#3b3d48;max-width:6.3in}
.cover{display:flex;flex-direction:column;justify-content:space-between}
.cover-top{display:flex;justify-content:space-between;align-items:center}
.cover-mid{margin-top:-.2in}
.cover-cards{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:28px}
.cover-cards div{background:#fff;border:1px solid #e3e6ec;border-radius:18px;padding:15px 16px;box-shadow:0 8px 24px rgba(31,125,144,.08)}
.cover-cards b{display:block;font-size:18pt;color:#1f7d90;letter-spacing:-.01em}.cover-cards span{font-size:8.9pt;color:#676a76;line-height:1.35;display:block}
.cover-bot{display:flex;justify-content:space-between;align-items:flex-end;border-top:1px solid #dfe3ea;padding-top:16px;font-size:9.4pt;color:#3b3d48}
.right{text-align:right}
.goals{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0 14px}
.goal{display:grid;grid-template-columns:30px 1fr;gap:8px;background:#fff;border:1px solid #e3e6ec;border-radius:14px;padding:9px 12px}
.goal h4{font-size:9.8pt}.goal p{margin:0;font-size:8.7pt;line-height:1.38;color:#3b3d48}
.gn{font-family:"IBM Plex Mono",monospace;font-weight:600;font-size:9pt;color:#6b79d6;padding-top:1px}
.goal.keep{background:#eef6f8;border-color:#d4e9ee}.goal.keep .gn{color:#1f7d90;font-size:12pt;line-height:1}
.profile{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.profile div{background:#fff;border:1px solid #e3e6ec;border-radius:12px;padding:10px 11px}.profile b{display:block;color:#1f7d90;font-size:10.4pt}.profile span{font-size:8.3pt;color:#676a76;line-height:1.35;display:block}
.hub{display:grid;grid-template-columns:1fr 1.55in 1fr;gap:16px;align-items:center;margin-top:12px;position:relative}
.hub::before{content:"";position:absolute;left:50%;top:50%;width:5.2in;height:3.7in;transform:translate(-50%,-50%);border:1.5px dashed #b9d9e0;border-radius:50%;z-index:0}
.col{display:grid;gap:9px;position:relative;z-index:1}
.spoke{background:#fff;border:1px solid #e3e6ec;border-radius:14px;padding:9px 12px 8px;position:relative}
.spoke b{display:block;font-size:9.6pt}.spoke span{display:block;font-size:8.2pt;color:#676a76;line-height:1.33;margin-bottom:4px}
.spoke.new{border-color:#9fd0da;background:#f3fafb}
.k{font-style:normal;font-family:"IBM Plex Mono",monospace;font-size:7.5pt;letter-spacing:.08em;font-weight:600;padding:1px 7px;border-radius:999px}
.k.keep{background:#f1f3f6;color:#676a76}.k.swap{background:#dff1f4;color:#15606f}
.core{position:relative;z-index:1;text-align:center;background:#fff;border:2px solid #4fa7b8;border-radius:22px;padding:14px 10px;box-shadow:0 12px 32px rgba(31,125,144,.2)}
.core svg{width:44px;height:44px}.core b{display:block;font-size:13pt;color:#1f7d90}.core span{font-size:8.2pt;color:#676a76;line-height:1.3;display:block}
.levels{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.lv{background:#fff;border:1px solid #e3e6ec;border-radius:14px;padding:11px 13px;border-top:4px solid}
.lv p{margin:0;font-size:8.8pt}.lv .dot{display:none}
.lv.a{border-top-color:#4fa7b8}.lv.t{border-top-color:#6b79d6}.lv.y{border-top-color:#13131a}
.dayone{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:12px 0 14px}
.dayone div{background:#fff;border:1px solid #e3e6ec;border-radius:14px;padding:10px 13px 9px 38px;position:relative}
.dayone .tick{position:absolute;left:12px;top:10px;width:18px;height:18px;border-radius:50%;background:#dff1f4;color:#1f7d90;font-size:9pt;font-weight:700;display:grid;place-items:center}
.dayone h4{font-size:9.9pt}.dayone p{margin:0;font-size:8.7pt;line-height:1.4}
.note{margin-top:12px;background:#fff;border-left:3px solid #4fa7b8;border-radius:0 12px 12px 0;padding:11px 15px;color:#3b3d48;font-size:9.2pt}
.pill{display:inline-block;font-family:Inter,sans-serif;font-size:7.5pt;font-weight:700;padding:2px 8px;border-radius:999px;white-space:nowrap;letter-spacing:0}
.pl-live{background:#dcf2e6;color:#1d6b45}.pl-p1{background:#dff1f4;color:#15606f}.pl-p2{background:#e7e9fa;color:#3d4aa8}
.pl-p3{background:#efe6fa;color:#5d3a9b}.pl-p4{background:#fff0d6;color:#7a4a00}
.feats .feat{margin-bottom:9px}
.feat{background:#fff;border:1px solid #e3e6ec;border-radius:18px;padding:11px 15px 8px;box-shadow:0 6px 18px rgba(31,125,144,.05)}
.fh{display:grid;grid-template-columns:auto 1fr auto;gap:10px;align-items:center;margin-bottom:7px}
.fn{font-family:"IBM Plex Mono",monospace;font-weight:600;font-size:8.5pt;color:#fff;background:linear-gradient(135deg,#1f7d90,#6b79d6);border-radius:999px;padding:3px 8px}
.tags{display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end}
.fb{display:grid;grid-template-columns:1fr 2.05in;gap:14px}
.dd{font-size:8.9pt;line-height:1.45;margin:0 0 5px;color:#13131a}
.fl ul{margin:0;padding-left:15px}.fl li{font-size:8.3pt;color:#3b3d48;line-height:1.38;margin-bottom:1px}
.fl li::marker{color:#4fa7b8}
.fr{display:grid;gap:5px;align-content:start}
.al{border-radius:10px;padding:6px 9px;font-size:8pt;line-height:1.35;color:#3b3d48;border-left:3px solid}
.al span{display:block;font-family:"IBM Plex Mono",monospace;font-size:7.5pt;letter-spacing:.08em;text-transform:uppercase;font-weight:600;margin-bottom:1px}
.al.a{background:#eef7f9;border-color:#4fa7b8}.al.a span{color:#1f7d90}
.al.t{background:#f0f1fb;border-color:#6b79d6}.al.t span{color:#4a57b8}
.al.y{background:#f3f3f5;border-color:#13131a}.al.y span{color:#13131a}
.fs{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:7px;padding-top:6px;border-top:1px dashed #e0e4ea;font-size:7.7pt;color:#676a76;line-height:1.35}
.fs b{color:#13131a;font-weight:600}
.limits{display:grid;gap:10px;margin-top:10px}
.lim{display:grid;grid-template-columns:1fr 1fr;background:#fff;border:1px solid #e3e6ec;border-radius:16px;overflow:hidden}
.lim>div{padding:12px 15px}.lim span{font-family:"IBM Plex Mono",monospace;font-size:7.5pt;letter-spacing:.1em;font-weight:600}
.lq span{color:#8a90a0}.lq p{font-size:8.8pt;margin:0}.lq h4{margin:3px 0 4px}
.la{background:#eef7f9;border-left:1px solid #d4e9ee}.la span{color:#1f7d90}.la p{font-size:8.9pt;margin:4px 0 0;color:#13131a}
.small{font-size:8pt;color:#676a76;margin-top:10px;line-height:1.45}
.gantt{background:#fff;border:1px solid #e3e6ec;border-radius:16px;padding:12px 14px 6px;margin:12px 0 14px}
.gh,.gr{display:grid;grid-template-columns:2.05in 1fr;gap:12px}
.ticks{position:relative;height:26px;border-bottom:1px solid #e3e6ec}
.ticks span{position:absolute;top:0;transform:translateX(-50%);font-family:"IBM Plex Mono",monospace;font-size:7.5pt;color:#8a90a0}
.ticks em{position:absolute;right:0;bottom:2px;font-style:normal;font-size:7.5pt;color:#8a90a0;font-family:"IBM Plex Mono",monospace;letter-spacing:.06em}
.gx{font-family:"IBM Plex Mono",monospace;font-size:7.5pt;letter-spacing:.1em;color:#8a90a0;align-self:end;padding-bottom:6px}
.bl{position:absolute;top:50%;transform:translateY(-50%);font-size:7.5pt;font-weight:600;color:#3b3d48;white-space:nowrap}
.gr{padding:7px 0;border-bottom:1px solid #f0f2f5}.gr:last-child{border-bottom:0}
.gl b{display:block;font-size:9pt}.gl span{display:block;font-size:7.8pt;color:#676a76;line-height:1.3}
.gt{position:relative;background:repeating-linear-gradient(90deg,transparent 0,transparent calc(12.5% - 1px),#f0f2f5 calc(12.5% - 1px),#f0f2f5 12.5%)}
.bar{position:absolute;top:50%;transform:translateY(-50%);height:22px;border-radius:999px;color:#fff;font-size:7.5pt;font-weight:600;display:flex;align-items:center;padding:0 9px;white-space:nowrap;overflow:hidden}
.b0{background:#13131a}.bw{background:repeating-linear-gradient(45deg,#c9ccd6 0 6px,#b8bcc8 6px 12px);color:#13131a}
.b1{background:#1f7d90}.b2{background:#4a57b8}.b3{background:#7b55c0}.b4{background:repeating-linear-gradient(45deg,#e0a43a 0 8px,#d4952a 8px 16px);color:#3d2600}
.ms .gt{height:46px}
.mk{position:absolute;top:2px;bottom:2px;width:0;border-left:2px dashed #1f7d90;font-style:normal}
.mk span{position:absolute;left:6px;top:4px;font-size:7.5pt;color:#1f7d90;font-weight:600;white-space:nowrap;line-height:1.2;max-width:1.15in;white-space:normal}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:12px 0}
.card{background:#fff;border:1px solid #e3e6ec;border-radius:16px;padding:13px 15px}.card p{margin:0;color:#3b3d48;font-size:9pt}
.card.soft{background:#eef6f8;border-color:#d4e9ee}
table{width:100%;border-collapse:separate;border-spacing:0;background:#fff;border:1px solid #e3e6ec;border-radius:14px;overflow:hidden}
th{font-family:"IBM Plex Mono",monospace;font-size:7.5pt;letter-spacing:.1em;text-transform:uppercase;color:#676a76;text-align:left;padding:8px 11px;background:#f1f3f6;font-weight:500}
td{padding:8px 11px;border-top:1px solid #edf0f4;vertical-align:top;font-size:8.8pt;color:#3b3d48}
.r{text-align:right;white-space:nowrap}
.price td span{font-size:8pt;color:#676a76}
.price tr.tot td{background:#1f7d90;color:#fff;font-weight:700;font-size:10pt}
.sv td:nth-child(2){width:1.9in;font-size:8.4pt}
.tm td:nth-child(2){font-size:8.1pt;color:#676a76}.tm td:first-child{width:2.1in}
.netrow{display:grid;grid-template-columns:1fr 18px 1fr 18px 1.25fr;gap:6px;align-items:stretch;margin-top:12px}
.netrow>div{background:#fff;border:1px solid #e3e6ec;border-radius:14px;padding:10px 12px}
.netrow span{display:block;font-family:"IBM Plex Mono",monospace;font-size:7.5pt;letter-spacing:.1em;text-transform:uppercase;color:#676a76}
.netrow b{display:block;font-size:15pt;color:#13131a;letter-spacing:-.01em}.netrow em{font-style:normal;font-size:7.8pt;color:#676a76;line-height:1.3;display:block}
.netrow .op{background:none;border:0;padding:0;display:grid;place-items:center;font-size:16pt;color:#8a90a0}
.netrow .hl{background:linear-gradient(135deg,#1f7d90,#4a5bc0);border:0}.netrow .hl span,.netrow .hl em{color:#dfe9f5}.netrow .hl b{color:#fff}
.invest{display:grid;grid-template-columns:1.25fr 1fr;gap:12px;margin:10px 0 12px}
.big{background:linear-gradient(135deg,#1f7d90,#4a5bc0);border-radius:20px;padding:16px 20px;color:#fff;box-shadow:0 12px 30px rgba(31,125,144,.22)}
.big .mono{color:#cfe6ee}.big b{display:block;font-size:34pt;letter-spacing:-.02em;margin:4px 0 2px}.big small{font-size:11pt;font-weight:500;margin-left:4px}
.big em{font-style:normal;font-size:8.6pt;color:#e4eef8}
.terms{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.terms div{background:#fff;border:1px solid #e3e6ec;border-radius:12px;padding:8px 10px}.terms b{display:block;font-size:9.2pt;color:#1f7d90}.terms span{font-size:7.9pt;color:#676a76;line-height:1.3;display:block}
.incl{display:grid;grid-template-columns:1.2fr 1fr;gap:14px}
.incl>div{background:#fff;border:1px solid #e3e6ec;border-radius:16px;padding:11px 14px}
.chk,.kp{margin:2px 0 0;padding:0;list-style:none}
.chk li,.kp li{font-size:8.4pt;line-height:1.36;color:#3b3d48;padding:2px 0 2px 16px;position:relative}
.chk li::before{content:"✓";position:absolute;left:0;color:#1f7d90;font-weight:700}
.kp li::before{content:"·";position:absolute;left:4px;color:#8a90a0;font-weight:700}
.kp b{color:#13131a}
.confirm{margin-top:12px;border:1.5px dashed #e0a43a;background:#fffaf0;border-radius:14px;padding:10px 14px}
.ch{font-family:"IBM Plex Mono",monospace;font-size:7.6pt;letter-spacing:.12em;font-weight:600;color:#7a4a00;display:flex;justify-content:space-between;gap:10px}
.ch span{font-family:Inter,sans-serif;letter-spacing:0;font-weight:500;font-size:7.8pt;color:#9a6a1a}
.confirm ul{margin:5px 0 0;padding-left:15px}.confirm li{font-size:7.9pt;line-height:1.38;color:#4a3a1a;margin-bottom:1px}
.onb{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
.onb div{background:#fff;border:1px solid #e3e6ec;border-radius:14px;padding:9px 13px}
.onb .w{font-family:"IBM Plex Mono",monospace;font-size:7.5pt;color:#6b79d6;font-weight:600;letter-spacing:.08em;text-transform:uppercase}
.onb h4{margin:2px 0 2px}.onb p{margin:0;font-size:8.5pt;line-height:1.4}
.qs{display:grid;grid-template-columns:1fr 1fr;gap:7px}
.qs div{display:grid;grid-template-columns:22px 1fr;gap:8px;align-items:start;background:#fff;border:1px solid #e3e6ec;border-radius:12px;padding:8px 11px}
.qs b{width:20px;height:20px;border-radius:50%;background:linear-gradient(135deg,#4fa7b8,#6b79d6);color:#fff;display:grid;place-items:center;font-size:8pt}
.qs p{margin:0;font-size:8.5pt;line-height:1.38}
.why{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0 20px}
.priv{display:grid;grid-template-columns:1fr 1fr;gap:9px}
.priv div{background:#fff;border:1px solid #e3e6ec;border-radius:14px;padding:10px 13px;border-top:3px solid #4fa7b8}
.priv p{margin:0;font-size:8.6pt;line-height:1.42}
.cta{margin:16px 0 18px}
.ctab{display:flex;align-items:center;gap:18px;background:linear-gradient(135deg,#1f7d90,#4a5bc0);border-radius:24px;padding:22px 26px;color:#fff;box-shadow:0 14px 34px rgba(31,125,144,.25)}
.ctab svg{width:58px;height:58px;background:#fff;border-radius:16px;padding:8px;flex:none}
.ctab b{display:block;font-size:22pt;letter-spacing:-.015em}.ctab span{font-size:11pt;color:#e4eef8}
.next{display:grid;gap:8px}.next div{display:grid;grid-template-columns:28px 1fr;gap:10px;align-items:center;background:#fff;border:1px solid #e3e6ec;border-radius:12px;padding:10px 13px}
.next>div>b{width:26px;height:26px;border-radius:50%;background:linear-gradient(135deg,#4fa7b8,#6b79d6);color:#fff;display:grid;place-items:center;font-size:9.5pt}.next p{margin:0;font-size:9.4pt}
.sum{display:grid;grid-template-columns:repeat(4,1fr);gap:9px;margin-top:18px}
.sum div{background:#fff;border:1px solid #e3e6ec;border-radius:14px;padding:11px 12px}
.sum span{display:block;font-family:"IBM Plex Mono",monospace;font-size:7.5pt;letter-spacing:.1em;text-transform:uppercase;color:#676a76}.sum b{font-size:11pt;color:#1f7d90}
.contact{display:flex;justify-content:space-between;margin-top:22px;border-top:1px solid #dfe3ea;padding-top:14px;font-size:9.4pt;color:#3b3d48}
.eyebrow.plain{display:block}
.ba th{width:50%}.ba td{font-size:8.7pt;padding:6px 11px}.ba td:last-child{color:#13131a;background:#f3fafb}
.week{display:grid;gap:6px;margin-bottom:4px}.week div{display:grid;grid-template-columns:1.05in 1fr;gap:10px;background:#fff;border:1px solid #e3e6ec;border-radius:12px;padding:7px 12px}
.week .t{font-family:"IBM Plex Mono",monospace;font-size:7.8pt;color:#6b79d6;font-weight:600;padding-top:1px}.week p{margin:0;font-size:8.7pt;line-height:1.4}
.foot{position:absolute;left:.68in;right:.68in;bottom:.38in;display:flex;justify-content:space-between;font-family:"IBM Plex Mono",monospace;font-size:7.5pt;letter-spacing:.06em;color:#8a90a0;z-index:1}
"""

CHECK = """<script>
addEventListener('load',function(){document.fonts.ready.then(function(){var bad=[];document.querySelectorAll('.page').forEach(function(p){
var lim=p.getBoundingClientRect().bottom-0.56*96;p.querySelectorAll('*').forEach(function(e){if(e.closest('.foot')||e.closest('.hub')&&e.tagName==='DIV'&&false)return;
var r=e.getBoundingClientRect();if(r.height>0&&r.bottom>lim+1&&!e.closest('.foot'))bad.push(p.dataset.n+':'+(e.className||e.tagName));});});
document.body.setAttribute('data-overflow',bad.slice(0,20).join('|')||'none');});});
</script>"""

html = f"""<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><title>NRGTech Proposal for Andrade Home Team</title>
<style>{CSS}</style></head><body>{''.join(PAGES)}{CHECK}</body></html>"""
out_html = HERE / "proposal.html"
out_html.write_text(html)

chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
dom = subprocess.run([chrome, "--headless=new", "--virtual-time-budget=8000", "--window-size=816,1056", "--dump-dom", out_html.as_uri()],
                     check=True, capture_output=True, text=True).stdout
ov = re.search(r'data-overflow="([^"]*)"', dom)
print("overflow check:", ov.group(1) if ov else "NOT RUN")

import os
pdf = pathlib.Path(os.environ["PDF_OUT"]) if os.environ.get("PDF_OUT") else OUT / "NRGTech-Proposal-Andrade-Home-Team.pdf"
subprocess.run([chrome, "--headless=new", "--no-pdf-header-footer", "--virtual-time-budget=8000", "--run-all-compositor-stages-before-draw",
                f"--print-to-pdf={pdf}", out_html.as_uri()], check=True, capture_output=True)
import fitz
doc = fitz.open(pdf)
doc.set_metadata({"title": "NRGTech Proposal for Andrade Home Team", "author": "NRGTech",
                  "subject": "NRG Agent custom team package for Andrade Home Team (2 agents)"})
doc.saveIncr()
print("pages:", doc.page_count, "size(in):", round(doc[0].rect.width / 72, 2), "x", round(doc[0].rect.height / 72, 2))
fonts = sorted({f[3] for p in doc for f in p.get_fonts()})
print("fonts:", fonts)
prev = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / "_preview"
prev.mkdir(exist_ok=True)
for i, p in enumerate(doc):
    p.get_pixmap(dpi=110).save(prev / f"p{i+1:02d}.png")
print("numbers:", m(PRICE), m(PRICE_HST), "| save", m(save_lo), "-", m(save_hi), "/mo,", m(save_lo * 12), "-", m(save_hi * 12), "/yr",
      "| net incl HST", m(net_lo), "-", m(net_hi), "| net pre-tax", m(net_lo_pre), "-", m(net_hi_pre), "| time", t_lo, "-", t_hi, "h/wk")
