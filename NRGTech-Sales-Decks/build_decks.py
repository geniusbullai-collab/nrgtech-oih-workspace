# -*- coding: utf-8 -*-
"""Builds the three NRG Agent sales decks (Solo, Team, Brokerage) as Slides-type artifact files.
Facts: _team/reports/2026-11-24-nrg-agent-feature-facts.md + status_nrg_agent.md (2026-12-03).
Live = in daily use at app.nrgtech.ca. Rolling out = built and deployed but still being validated with tenant 1.
Coming = planned, not built."""
import json, os, datetime

OUT = os.path.dirname(os.path.abspath(__file__))
NOW = datetime.datetime.utcnow().replace(microsecond=0).isoformat() + "Z"

BLOBS = {
    "solo": {"wordmark": "/_blob/998127922207d4b5b3b31ebc6b5a2610", "icon": "/_blob/3a05698cbdae34781a962b1faaddc231",
             "phone": "/_blob/d980cded72eb963cc6e4117958c19d5b", "teamview": "/_blob/20f174b7b461a73a9402d327c0cc2a63",
             "admin": "/_blob/2485f607d94788fff20df4daa3705c91"},
    "team": {"wordmark": "/_blob/cf689ac2e4b3f3e507583305e3153211", "icon": "/_blob/e1a077fc2e98a4a30442ae5938901def",
             "phone": "/_blob/7a65154b129e052d2985eb36815311ea", "teamview": "/_blob/c970b15fd16ce6146416cd8e9a172e14",
             "admin": "/_blob/acccc3614677c11304f6a9a740107201"},
    "brokerage": {"wordmark": "/_blob/f75cdc17de90d7cd483ee0622d5226d7", "icon": "/_blob/95522b8f2495be1a4907be049bd78b66",
                  "phone": "/_blob/859870afb3491f18d24e0f0fa5113c3b", "teamview": "/_blob/b7eecbea88a88608c35775419c1e0f45",
                  "admin": "/_blob/c0160d09b8986c0ff55ce9fdc1873db6"},
}

CSS = r"""
:root {
  --ink: #13131A;
  --paper: #F6F7F9;
  --card: #FCFCFD;
  --line: #DCE0E6;
  --body: #4A5160;
  --muted: #7A8290;
  --teal: #1F7D90;
  --teal-bright: #4FA7B8;
  --teal-soft: #E1F1F4;
  --indigo: #4A57C2;
  --indigo-soft: #E8EAFA;
  --amber: #8A5A00;
  --amber-soft: #FBEFD6;
  --dark-body: #B9C2CC;
  --dark-card: #1E2129;
  --dark-line: #2E323C;
}
section {
  padding: 128px;
  background: var(--paper);
  color: var(--ink);
  font-family: 'Inter', Arial, sans-serif;
  display: flex;
  flex-direction: column;
  gap: 28px;
}
section.dark { background: var(--ink); color: var(--paper); }
section.teal { background: var(--teal); color: var(--paper); }
section.tight { gap: 20px; }

.eyebrow {
  font-family: 'JetBrains Mono', 'Courier New', monospace;
  font-size: 24px; font-weight: 700; letter-spacing: 0.14em;
  text-transform: uppercase; color: var(--teal); margin: 0;
}
section.dark .eyebrow { color: var(--teal-bright); }
section.teal .eyebrow { color: #D4EEF1; }

h1 { font-size: 100px; line-height: 1.04; font-weight: 800; letter-spacing: -0.02em; margin: 0; }
h2 { font-size: 60px; line-height: 1.08; font-weight: 800; letter-spacing: -0.015em; margin: 0; }
h3 { font-size: 34px; line-height: 1.2; font-weight: 700; margin: 0; }
p { font-size: 28px; line-height: 1.42; margin: 0; color: var(--body); }
section.dark p { color: var(--dark-body); }
section.teal p { color: #E6F4F6; }
section.dark h3, section.dark h2, section.dark h1 { color: var(--paper); }
.lead { font-size: 34px; line-height: 1.4; max-width: 1460px; }
.accent { color: var(--teal); }
section.dark .accent { color: var(--teal-bright); }
.small { font-size: 24px; }
.mono { font-family: 'JetBrains Mono', 'Courier New', monospace; }
.inkp { color: var(--ink); }
section.dark .inkp { color: var(--paper); }

.topbar { display: flex; justify-content: space-between; align-items: center; gap: 24px; }

/* status chips */
.chip {
  display: inline-block; font-family: 'JetBrains Mono', 'Courier New', monospace;
  font-size: 24px; font-weight: 700; padding: 6px 18px; border-radius: 999px;
  background: var(--teal-soft); color: var(--teal); line-height: 1.3;
}
.chip.coming { background: var(--indigo-soft); color: var(--indigo); }
.chip.rolling { background: var(--amber-soft); color: var(--amber); }
section.dark .chip { background: #17393F; color: var(--teal-bright); }
section.dark .chip.coming { background: #272B4F; color: #AEB5F5; }
section.dark .chip.rolling { background: #3D2E0C; color: #F0C36A; }
section.teal .chip { background: #E6F4F6; color: var(--teal); }
.chips { display: flex; gap: 16px; flex-wrap: wrap; align-items: center; }

/* cards */
.cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; }
.cards.four { grid-template-columns: repeat(4, 1fr); }
.cards.two { grid-template-columns: repeat(2, 1fr); }
.cards.five { grid-template-columns: repeat(5, 1fr); }
.card {
  background: var(--card); border: 1px solid var(--line); border-radius: 24px;
  padding: 36px; display: flex; flex-direction: column; gap: 14px;
}
section.dark .card { background: var(--dark-card); border-color: var(--dark-line); }
section.teal .card { background: #2A8DA0; border-color: #5FB2C1; }
section.teal .card h3 { color: var(--paper); }
.card .num {
  font-family: 'JetBrains Mono', 'Courier New', monospace; font-size: 44px;
  font-weight: 700; color: var(--teal); line-height: 1.1;
}
section.dark .card .num { color: var(--teal-bright); }
.card .tag { font-family: 'JetBrains Mono', 'Courier New', monospace; font-size: 22px; font-weight: 700; color: var(--teal); letter-spacing: 0.08em; text-transform: uppercase; }
.card .tag.coming { color: var(--indigo); }
.card .tag.rolling { color: var(--amber); }
section.dark .card .tag { color: var(--teal-bright); }
section.dark .card .tag.coming { color: #AEB5F5; }
section.dark .card .tag.rolling { color: #F0C36A; }
.cards.dense .card { padding: 28px 30px; gap: 10px; }
.cards.dense .card p { font-size: 24px; }
.cards.dense .card h3 { font-size: 30px; }
.card.you { background: var(--indigo-soft); border-color: #C5CAF0; }
.card.hi { border: 2px solid var(--teal); }
.card.ghost { background: transparent; border: 2px dashed #B9C0CC; }
.icon { width: 44px; height: 44px; color: var(--teal); }
section.dark .icon { color: var(--teal-bright); }

/* the day timeline */
.day { display: flex; flex-direction: column; gap: 0; }
.row {
  display: grid; grid-template-columns: 150px 1fr; gap: 32px;
  padding: 16px 0; border-top: 1px solid var(--line); align-items: baseline;
}
.row .time { font-family: 'JetBrains Mono', 'Courier New', monospace; font-size: 28px; font-weight: 700; color: var(--teal); }
.row .what { font-size: 27px; line-height: 1.38; color: var(--body); }
.row .what b { color: var(--ink); }
section.dark .row { border-color: var(--dark-line); }
section.dark .row .time { color: var(--teal-bright); }
section.dark .row .what b { color: var(--paper); }

/* step flow with arrows */
.flow { display: flex; align-items: stretch; gap: 0; }
.flow .node {
  flex: 1; background: var(--card); border: 1px solid var(--line); border-radius: 22px;
  padding: 28px; display: flex; flex-direction: column; gap: 10px; border-top: 8px solid var(--teal);
}
.flow .node.you { border-top-color: var(--indigo); background: var(--indigo-soft); border-color: #C5CAF0; }
.flow .node.soft { background: var(--teal-soft); }
.flow .node .n { font-family: 'JetBrains Mono', 'Courier New', monospace; font-size: 21px; font-weight: 700; color: var(--teal); letter-spacing: 0.06em; }
.flow .node.you .n { color: var(--indigo); }
.flow .node p { font-size: 24px; }
.flow .node h3 { font-size: 28px; }
.flow x-shape.arr { width: 52px; height: 30px; background: var(--teal); align-self: center; margin: 0 6px; }
section.dark .flow .node { background: var(--dark-card); border-color: var(--dark-line); }
section.dark .flow .node.you { background: #272B4F; }
section.dark .flow .node .n { color: var(--teal-bright); }

/* hub diagram */
.hub { display: grid; grid-template-columns: 1fr 64px 1.15fr 64px 1fr; gap: 16px; align-items: center; }
.hub .col { display: flex; flex-direction: column; gap: 14px; }
.hub .box { background: var(--card); border: 1px solid var(--line); border-radius: 18px; padding: 18px 24px; display: flex; flex-direction: column; gap: 4px; }
.hub .box h3 { font-size: 27px; }
.hub .box p { font-size: 23px; }
.hub .box.coming { border: 2px dashed #B3B9F0; background: transparent; }
.hub .centre { background: var(--teal); border-radius: 28px; padding: 40px 32px; display: flex; flex-direction: column; gap: 12px; align-items: center; text-align: center; }
.hub .centre h3 { color: var(--paper); font-size: 44px; }
.hub .centre p { color: #E1F1F3; font-size: 24px; }
.hub .centre .you { background: var(--indigo-soft); border-radius: 16px; padding: 14px 20px; margin-top: 10px; width: 100%; }
.hub .centre .you p { color: var(--indigo); font-weight: 700; }
.hub x-shape.arr { width: 56px; height: 28px; background: var(--teal); }

/* two-column split and lists */
.split { display: grid; grid-template-columns: 1fr 1fr; gap: 56px; }
.split.wide { grid-template-columns: 1.3fr 1fr; }
.split.img { grid-template-columns: 1fr 560px; align-items: start; }
.col { display: flex; flex-direction: column; gap: 18px; }
ul.list { margin: 0; padding-left: 36px; display: flex; flex-direction: column; gap: 10px; }
ul.list li { font-size: 27px; line-height: 1.38; color: var(--body); }
ul.list.small li { font-size: 24px; }
ul.list.xs { gap: 6px; padding-left: 30px; }
ul.list.xs li { font-size: 23px; line-height: 1.32; }
section.dark ul.list li { color: var(--dark-body); }
ol.list { margin: 0; padding-left: 40px; display: flex; flex-direction: column; gap: 10px; }
ol.list li { font-size: 26px; line-height: 1.38; color: var(--body); }

/* tables */
table.t { border-collapse: collapse; width: 100%; font-size: 26px; color: var(--body); }
table.t th { font-family: 'JetBrains Mono', 'Courier New', monospace; font-size: 22px; text-align: left; color: var(--teal); padding: 14px 20px; font-weight: 700; }
table.t td { padding: 16px 20px; }
table.t td.name { color: var(--ink); font-weight: 700; }
table.t.compact td { padding: 12px 18px; font-size: 24px; }
section.dark table.t { color: var(--dark-body); }
section.dark table.t td.name { color: var(--paper); }
section.dark table.t th { color: var(--teal-bright); }

/* phone and screenshot frames */
.frame { border-radius: 24px; overflow: hidden; border: 1px solid var(--line); background: var(--card); }
.phone { width: 400px; height: 587px; object-fit: contain; border-radius: 28px; }

/* stat tiles */
.stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 24px; }
.stat { background: var(--card); border: 1px solid var(--line); border-radius: 24px; padding: 32px; display: flex; flex-direction: column; gap: 8px; }
.stat .big { font-family: 'JetBrains Mono', 'Courier New', monospace; font-size: 56px; font-weight: 700; color: var(--teal); line-height: 1.1; }
.stat p { font-size: 24px; }
section.dark .stat { background: var(--dark-card); border-color: var(--dark-line); }
section.dark .stat .big { color: var(--teal-bright); }

.foot {
  position: absolute; left: 128px; bottom: 56px; width: 1664px;
  font-family: 'JetBrains Mono', 'Courier New', monospace; font-size: 22px; color: var(--muted);
}
.spacer { flex: 1; }
.cover-logo { width: 480px; height: 78px; object-fit: contain; }

/* arrival motion */
@keyframes rise { from { opacity: 0; transform: translateY(16px); } }
.cards .card, .flow .node, .stats .stat { animation: rise 420ms ease-out both; animation-delay: calc(var(--i, 0) * 90ms); }
"""

# ------------------------------------------------------------------ helpers
def S(sid, body, cls="", notes="", trans="fade"):
    c = (' class="%s"' % cls) if cls else ""
    n = ("\n<aside>%s</aside>" % notes) if notes else ""
    return sid, '<section id="%s"%s data-transition="%s">\n%s%s\n</section>\n' % (sid, c, trans, body.strip(), n)

def cards(items, cls="cards", dense=False):
    out = ['<div class="%s%s">' % (cls, " dense" if dense else "")]
    for i, it in enumerate(items):
        tag, title, text, extra = (it + (None,) * 4)[:4]
        kind = ""
        if tag:
            low = tag.lower()
            if "coming" in low or "planned" in low: kind = " coming"
            elif "rolling" in low or "shadow" in low: kind = " rolling"
        inner = ""
        if tag: inner += '<p class="tag%s">%s</p>' % (kind, tag)
        inner += "<h3>%s</h3><p>%s</p>" % (title, text)
        out.append('<div class="card%s" style="--i:%d">%s</div>' % ((" " + extra) if extra else "", i, inner))
    out.append("</div>")
    return "\n".join(out)

def flow(steps):
    out = ['<div class="flow">']
    for i, (n, title, text, cls) in enumerate(steps):
        if i: out.append('<x-shape kind="arrow-right" class="arr"></x-shape>')
        out.append('<div class="node%s" style="--i:%d"><p class="n">%s</p><h3>%s</h3><p>%s</p></div>' % ((" " + cls) if cls else "", i, n, title, text))
    out.append("</div>")
    return "\n".join(out)

def chips(pairs):
    return "".join('<div class="chips"><span class="chip%s">%s</span><p class="small">%s</p></div>' % ((" " + k) if k else "", lab, txt) for k, lab, txt in pairs)

def day_rows(rows):
    out = ['<div class="day">']
    for t, w in rows:
        out.append('<div class="row"><span class="time">%s</span><p class="what">%s</p></div>' % (t, w))
    out.append("</div>")
    return "\n".join(out)

def stats(items):
    return '<div class="stats">' + "".join('<div class="stat" style="--i:%d"><p class="big">%s</p><h3>%s</h3><p>%s</p></div>' % (i, a, b, c) for i, (a, b, c) in enumerate(items)) + "</div>"

# ------------------------------------------------------------------ shared slides
def slide_what(seg):
    who = {"solo": "your", "team": "every agent’s", "brokerage": "every agent’s"}[seg]
    body = """
<p class="eyebrow">What NRG Agent is</p>
<h2>One assistant that reads %s day<br>and drafts the work. You tap Send.</h2>
<p class="lead">A personal AI assistant installed on the phone, with a desktop view. It reads the inbox, texts and calendar, knows every client, pulls live MLS® data and drafts every reply, follow-up and document for a one-tap send.</p>
%s
%s
""" % (who, cards([
        (None, "Reads", "Outlook inbox every 5 minutes, portal lead emails such as REALTOR.ca, client texts and WhatsApp, the calendar."),
        (None, "Knows", "Every client: notes, to-dos, reminders, CASL consent, birthdays and home anniversaries, deals and documents."),
        (None, "Pulls", "Live MLS® search, sold comparables, CMAs, market counts and new-listing alerts for buyers (Pro)."),
        (None, "Drafts", "Replies, follow-ups, CMAs, letters and checklists in the agent’s voice and brand. Nothing leaves without a tap."),
    ], "cards four"),
    chips([("", "Live today", "app.nrgtech.ca · installs from the browser, no app store · running Ottawa Ideal Homes’ day since November 2026")]))
    return S("what", body, notes="Keep it to one sentence: it reads, it knows, it pulls, it drafts. The agent stays the agent and taps Send.")

def slide_principle(seg):
    body = """
<p class="eyebrow">The operating principle</p>
<h1>Every message is a draft<br>until you tap Send.</h1>
<p class="lead">NRG Agent works in a loop: a trigger (a time, a lead, a text, a status change), the AI gathers and drafts, the agent approves, the system sends and logs it. Autopilot is off by default and, when on, only ever answers a brand-new website lead after hours.</p>
<div class="cards four" style="margin-top:16px">
<div class="card" style="--i:0"><p class="tag">1 · Trigger</p><p>07:30 brief, a new lead, a client text, a showing confirmed, a condition date.</p></div>
<div class="card" style="--i:1"><p class="tag">2 · Gather and draft</p><p>Client record, inbox, calendar, MLS® feed, your notes. A draft in your voice.</p></div>
<div class="card you" style="--i:2"><p class="tag" style="color:#4A57C2">3 · You decide</p><p>Read, edit by typing or by asking, then Send, Edit or Skip. One tap.</p></div>
<div class="card" style="--i:3"><p class="tag">4 · Send and log</p><p>Sent on your Outlook, number or WhatsApp; the client record, to-dos and the log are updated.</p></div>
</div>
"""
    return S("principle", body, cls="teal", notes="This is the answer to “will the AI embarrass me?”. Nothing reaches a client without a tap, and the one autopilot exception is opt-in.")

def slide_inapp(seg, b):
    body = """
<p class="eyebrow">Inside the app</p>
<h2>Five tabs. The whole day fits in a pocket.</h2>
<div class="split img">
<div class="col">
%s
<p class="small">Installs to the home screen from the browser on iPhone and Android, with push notifications. The same app runs on a laptop. Signs in with an email code, no password to lose.</p>
</div>
<div class="col" style="align-items:center">
<img src="%s" alt="The Today tab on a phone: setup checklist, calendar, to-dos" class="phone">
<p class="small mono">Today tab, sample data</p>
</div>
</div>
""" % (cards([
        (None, "Today", "Setup checklist, good-morning summary, calendar, to-dos, clients waiting, drafts to approve, listing alerts."),
        (None, "Chat", "Ask for anything in plain English: comps, a CMA, a route, a letter, a client’s history. Tools run behind the chat."),
        (None, "Clients", "Every client with consent status, notes, to-dos, occasions, texts and deals. Mine / Team view on a team."),
        (None, "Documents and More", "Branded PDFs, Word and PowerPoint files; connections, brand kit, texting number, team seats, export."),
    ], "cards two", dense=True), b["phone"])
    return S("inapp", body, notes="Show the live app here if you can: open app.nrgtech.ca on your phone and flip through the tabs.")

def slide_day(seg):
    you = "you" if seg == "solo" else "the agent"
    title = {"solo": "Your day, hour by hour.", "team": "Each agent’s day, hour by hour.", "brokerage": "Each agent’s day, hour by hour."}[seg]
    body = """
<div class="topbar"><p class="eyebrow">A day with NRG Agent</p><span class="chip">Everything on this slide is live</span></div>
<h2>%s</h2>
%s
""" % (title, day_rows([
        ("07:30", "<b>Morning brief</b> on the phone: appointments, overdue and today’s to-dos, clients waiting on a follow-up, inbox items, drafts to approve, new listings for buyers, birthdays. Ends with the single best first action."),
        ("09:10", "<b>A website lead arrives.</b> The client is filed with CASL consent, a to-do is added and a first reply is drafted. One tap sends it."),
        ("11:00", "<b>Inbox triaged every 5 minutes.</b> Client texts land on the business number; “reply to Priya’s text” drafts the answer."),
        ("13:00", "<b>Between showings:</b> “Sold comps on Maple Crescent in the last 90 days?” Live MLS® data in the chat, with sold prices."),
        ("14:00", "<b>“Make a CMA for 12 Sample Crescent.”</b> A branded PDF from sold and active comparables, revised by chat if a comp should change."),
        ("16:30", "<b>Tomorrow’s showings:</b> a route with drive times, plus land transfer tax and mortgage estimates for the buyer."),
        ("21:00", "<b>Evening wrap:</b> what moved today and what waits tomorrow. Nothing was sent without a tap."),
    ]))
    return S("day", body)

def slide_dayflow(seg):
    body = """
<p class="eyebrow">How information moves through the day</p>
<h2>A daily loop that never drops a client.</h2>
%s
<p class="inkp" style="font-weight:700;margin-top:8px">Every new lead during the day runs the same small loop</p>
%s
""" % (flow([
        ("21:00–07:30", "Collected", "Leads, emails, texts, WhatsApp and new listings gathered overnight.", ""),
        ("07:30", "Morning brief", "Appointments, to-dos, clients waiting, drafts to approve, alerts.", ""),
        ("All day", "You act", "Tap Send, call, show homes, ask for a CMA or a route.", "you"),
        ("As you go", "Logged", "Client record, to-dos, Follow Up Boss copy, consent, approvals.", ""),
        ("21:00", "Evening wrap", "What moved, what waits. It feeds tomorrow’s brief.", ""),
    ]), flow([
        ("01", "Lead arrives", "Website, home evaluation, REALTOR.ca email, text or WhatsApp.", "soft"),
        ("02", "Filed", "Client, consent record and a to-do, created for you.", "soft"),
        ("03", "Reply drafted", "In your voice, by email or text, within minutes.", "soft"),
        ("04", "You tap Send", "Or edit first. After-hours autopilot is optional.", "you"),
        ("05", "Followed up", "Stays in the brief until it is handled.", "soft"),
    ]))
    return S("dayflow", body, cls="tight")

def slide_leads(seg):
    body = """
<p class="eyebrow">Workflow 1 · New leads</p>
<h2>From “just looking” at 10 pm<br>to a reply before breakfast.</h2>
%s
%s
""" % (flow([
        ("01 · Lead", "Any source", "Website chat, home evaluation, contact form, REALTOR.ca and other portal emails, a text or a WhatsApp message.", ""),
        ("02 · Filed", "Client record", "Contact, the conversation, a to-do and a CASL consent status, created automatically.", ""),
        ("03 · Drafted", "First reply", "Written in your voice by email or text. Never quotes a price; asks the right next question.", ""),
        ("04 · You", "Tap Send", "Read, edit by typing or by asking, then send. Or switch on after-hours autopilot for new web leads.", "you"),
        ("05 · Done", "Nothing slips", "The lead sits in Today and the morning brief until it is handled. Quiet clients resurface after 10 days.", ""),
    ]), chips([("", "Live", "lead capture, drafted first reply, portal-email detection, after-hours autopilot, texting, WhatsApp inbound"),
               ("coming", "Coming", "multi-step follow-up sequences that stop when the client replies; listings matched into the first reply")]))
    return S("leads", body, cls="tight", notes="The 9 pm rule: with autopilot on, only the very first reply to a brand-new website lead goes out alone, and only between 21:00 and 08:00.")

def slide_buyers(seg):
    body = """
<p class="eyebrow">Workflow 2 · Working with buyers</p>
<h2>Every buyer feels like the only buyer.</h2>
%s
""" % cards([
        ("Live · Pro", "Search and alerts", "Live MLS® search from the chat; each morning, new listings that match a buyer’s areas and budget, with a note drafted on request."),
        ("Live", "Showing day", "“Route for tomorrow’s showings”: stop order with drive times and a Maps link. Land transfer tax and mortgage estimates on request."),
        ("Live", "After the showing", "“Draft a follow-up for today’s showing.” A note in your voice with next steps, ready to send by email or text."),
        ("Live", "Checklists and guides", "Branded buyer checklist or guide as a PDF, in your colours, made from the chat and attached to an email."),
        ("Live", "Deal record", "Offer accepted? A deal record, a deal-sheet PDF and key dates that show up in the brief."),
        ("Coming", "Buyer showing kit", "Tour builder that drops sold homes and flags tenanted units, itinerary email, photo-to-comparison, Friday buyer update."),
    ], dense=True)
    return S("buyers", body)

def slide_sellers(seg):
    body = """
<p class="eyebrow">Workflow 3 · Sellers and CMAs</p>
<h2>A CMA in about a minute.<br>Your judgement on the final number.</h2>
%s
%s
""" % (flow([
        ("01 · Request", "Seller asks", "A homeowner uses the home evaluation on your website, or you type “CMA for 12 Sample Crescent”.", ""),
        ("02 · Draft", "Comps and range", "Subject lookup, then sold and active comparables from the live MLS® feed, sold prices shown, leases excluded.", ""),
        ("03 · You", "Adjust by chat", "“Swap comp 3 for 18 Maple, widen the range.” You know the basement and the garage; the feed does not.", "you"),
        ("04 · Deliver", "Branded report", "CMA as PDF, Word or PowerPoint with clickable comparables, and a draft email to the seller waiting for your tap.", ""),
    ]), chips([("", "Live", "CMA reports and revise-by-chat (Pro), sold and sold-conditional counts, website home evaluation for Digital Foundation clients"),
               ("coming", "Coming", "Canva listing presentations in your brand, monthly listing report")]))
    return S("sellers", body, cls="tight", notes="Narges’s own accuracy fixes went in on 2026-11-25: comps are deterministic, sold counts use the sale date, and leases never count as sales.")

def slide_sellerauto(seg):
    body = """
<p class="eyebrow">Workflow 4 · Your listings, on autopilot you control</p>
<h2>Sellers hear from you after every showing<br>and every Monday.</h2>
%s
%s
""" % (flow([
        ("01 · Showing", "ShowingTime email", "A confirmed showing lands in the inbox. NRG Agent files it under the listing.", ""),
        ("02 · +2 hours", "Feedback note", "A short note to the seller: the showing happened, feedback to follow. Drafted, or sent automatically once you validate it per listing.", ""),
        ("03 · Monday", "Seller report", "Showings, feedback received, new competing listings and nearby solds, with a pricing note if activity is falling. Always a draft.", ""),
        ("04 · You", "Approve", "Read, adjust, send. Showing data is kept 12 months; report PDFs stay in Documents.", "you"),
    ]), chips([("rolling", "Rolling out", "built and deployed 2026-11-30; runs in shadow mode on Ottawa Ideal Homes’ listings until the first real ShowingTime email is reviewed"),
               ("coming", "Coming", "calendar sync for showings, seller-side itinerary, listing analytics from REALTOR.ca stats")]))
    return S("sellerauto", body, cls="tight", notes="Be precise: this is deployed and recording, not yet sending for real. The owner validates each listing before anything goes automatically.")

def slide_touch(seg):
    body = """
<p class="eyebrow">Workflow 5 · Staying in touch</p>
<h2>The database, remembered for you.</h2>
%s
""" % cards([
        ("Live", "Quiet clients resurface", "Anyone not contacted in 10 days shows on Today and in the brief. “Draft a check-in for Priya” writes it in your voice, on the channel they use."),
        ("Live", "Birthdays and anniversaries", "Imported from Follow Up Boss custom fields. Upcoming occasions appear in the brief so the card or call happens on the day."),
        ("Live", "Your own texting number", "A Canadian business number. Texts land in the app; a text to a contact without consent is blocked before it leaves."),
        ("Live", "WhatsApp", "Inbound WhatsApp messages filed under the client; replies drafted from your notes and the listing, ready to approve."),
        ("Live", "Branded documents", "Letters, checklists, guides and market notes on request, with your brand kit and email signature on every send."),
        ("Coming", "Greetings drafted ahead", "Birthday and home-anniversary messages drafted a week early, follow-up sequences, newsletters edited by chat."),
    ], dense=True)
    return S("touch", body, notes="WhatsApp: the sender is live for Ottawa Ideal Homes since 2026-11-30 and template approval is in progress; each new tenant gets its own sender.")

def slide_deals(seg):
    body = """
<p class="eyebrow">Workflow 6 · Deals, documents and files</p>
<h2>From accepted offer to a tidy file.</h2>
%s
%s
""" % (cards([
        ("Live", "Deal record and deal sheet", "“Save the deal: 12 Sample Crescent, $812,000, closing March 31.” A deal record on the client, a deal-sheet PDF, key dates in the brief."),
        ("Live", "Documents engine", "PDF, Word, PowerPoint and HTML made in the app: CMAs, letters, checklists, guides, market notes. Attached to Outlook with one tap."),
        ("Live", "Library and files", "Your uploads, your website’s document library and OneDrive, searchable from the chat: “find the buyer rep agreement”."),
        ("Coming", "Forms and e-signature", "Your own non-OREA PDFs filled from the deal (in build). OREA forms stay in SkySlope, with a send-for-signature slot via DocuSign or SkySlope DigiSign."),
    ], "cards four", dense=True),
    chips([("coming", "Coming", "Deals pipeline (accepted → conditional → firm → closed) with condition reminders, deposit instructions and a sold checklist")]))
    return S("deals", body, notes="OREA will not licence third-party prefill, so OREA forms are never filled inside NRG Agent. OREB members already have SkySlope Forms through PropTx.")

def slide_ask(seg):
    body = """
<p class="eyebrow">Things you can just ask</p>
<h2>24 tools behind one chat box.</h2>
%s
<p class="small">Each line above is a real tool the assistant calls. It asks before anything a client would see, and says when the feed does not know something instead of guessing.</p>
""" % cards([
        (None, "Clients and memory", "“Add Priya Shah, buyer, Kanata, under $750k.” · “What did I promise the Hendersons?” · “Remember: she prefers texts after 6.” · “Who has a birthday this month?”"),
        (None, "To-dos and calendar", "“Remind me Thursday 9 am to call the lawyer.” · “What’s on tomorrow?” · “Mark the inspection to-do done.”"),
        (None, "Listings and numbers", "“Active 3-beds in Barrhaven under $800k.” · “Sold on this street in 90 days.” · “Land transfer tax on $812,000.” · “Mortgage at 4.5% over 25 years.”"),
        (None, "Messages", "“Reply to Mark’s email.” · “Text Priya a reminder.” · “Check my inbox.” · “Check my texts.” · “Draft a WhatsApp to the Lees about offer dates.”"),
        (None, "Documents", "“CMA for 12 Sample Crescent.” · “Swap comp 2.” · “Make a seller checklist.” · “Write a letter on letterhead.” · “Find the buyer guide.”"),
        (None, "Deals and brand", "“Save the deal.” · “Find my open deals.” · “Prefill the intake form.” · “Make my brand kit from these files.” · “Route for tomorrow’s showings.”"),
    ], dense=True)
    return S("ask", body)

def slide_systems(seg):
    right_last = {"solo": ("Admin dashboard", "Inbox, CRM, marketing, stats"), "team": ("Team dashboard", "Shared inbox, CRM, team numbers"), "brokerage": ("Brokerage dashboard", "Office CRM, reporting, compliance")}[seg]
    body = """
<p class="eyebrow">How it connects</p>
<h2>One assistant in the middle of the business.</h2>
<div class="hub">
<div class="col">
<div class="box"><h3>Your website</h3><p>Chat concierge, evaluations, forms</p></div>
<div class="box"><h3>Portal leads</h3><p>REALTOR.ca and other lead emails</p></div>
<div class="box"><h3>Live MLS® feed</h3><p>Search, sold comps, alerts (Pro)</p></div>
<div class="box"><h3>Texts and WhatsApp</h3><p>Your business number</p></div>
<div class="box coming"><h3>Coming</h3><p>Gmail inbox · Canva · ShowingTime calendar</p></div>
</div>
<div class="col"><x-shape kind="arrow-right" class="arr"></x-shape><x-shape kind="arrow-right" class="arr"></x-shape><x-shape kind="arrow-right" class="arr"></x-shape><x-shape kind="arrow-right" class="arr"></x-shape></div>
<div class="centre"><h3>NRG Agent</h3><p>reads · remembers · drafts</p><p>on the phone and the desktop</p><div class="you"><p>You review, edit, tap Send</p></div><p>then email, text or WhatsApp to the client, CASL-checked</p></div>
<div class="col"><x-shape kind="arrow-right" class="arr"></x-shape><x-shape kind="arrow-right" class="arr"></x-shape><x-shape kind="arrow-right" class="arr"></x-shape><x-shape kind="arrow-right" class="arr"></x-shape></div>
<div class="col">
<div class="box"><h3>Outlook</h3><p>Inbox every 5 min, sends, calendar</p></div>
<div class="box"><h3>Google</h3><p>Calendar today; Gmail sending in verification</p></div>
<div class="box"><h3>Follow Up Boss</h3><p>Stays your CRM; contacts and occasions imported</p></div>
<div class="box"><h3>Mailchimp</h3><p>Consent and subscribers in sync</p></div>
<div class="box"><h3>%s</h3><p>%s</p></div>
</div>
</div>
""" % right_last
    return S("systems", body, cls="tight")

def slide_tech(seg):
    body = """
<p class="eyebrow">The technology and AI behind it</p>
<h2>Built on Anthropic’s Claude, wrapped in guardrails<br>for Canadian real estate.</h2>
%s
""" % cards([
        ("AI models · Anthropic Claude", "Two models, one assistant", "Claude Haiku 5.5 does the daily work (briefs, triage, replies) in about a second. Claude Sonnet 5.5 writes documents and CMAs and thinks between steps. Client data is never used to train the models."),
        ("24 tools, not a chatbot", "It reads before it writes", "The AI does not guess: it calls tools that read the inbox, the clients, the MLS® feed and the calendar, and writes back through the same tools. Every tool call is logged."),
        ("Grounded in three sources", "Rules, feed, your business", "A Canadian real-estate knowledge base (CREA and MLS® rules, RECO and TRESA, CASL, PIPEDA, FINTRAC, land transfer tax), the live board feed, and your clients, deals and notes."),
        ("Platform · Cloudflare edge", "Fast, isolated, encrypted", "Cloudflare Workers with a D1 database, one tenant boundary per account, encrypted in transit and at rest. A worker checks mail, texts and jobs every 5 minutes and sends push notifications."),
        ("Connections · least privilege", "Only the scopes it needs", "Microsoft Graph for Outlook, Twilio for texting and WhatsApp, the board feed through SimplyRETS, Google Routes for drive times, Stripe for billing. Each can be revoked any time."),
        ("Cost you can see", "Metered, capped", "A per-turn cost meter in the app. A typical chat turn costs a fraction of a cent; a hard cap of US$2 per agent per day is built into the code. Measured on real use, not estimated."),
    ], dense=True)
    return S("tech", body, cls="tight", notes="If asked which model: Haiku 5.5 by default, Sonnet 5.5 for documents. Measured on tenant 1: a Haiku chat turn averaged US$0.001; the daily cap is in the code.")

def slide_accuracy(seg):
    body = """
<p class="eyebrow">Accuracy is earned</p>
<h2>It shows its sources, says “not in this feed”,<br>and lets you correct it.</h2>
%s
""" % cards([
        (None, "Comps you can check", "Every CMA comparable links to the listing. Sold counts use the sale date. Conditional sales are flagged as such. Leases never count as sales."),
        (None, "No invented prices", "First replies never quote a price. Market counts say “not in this feed” when the board data lacks a figure, instead of guessing."),
        (None, "Your voice, your edits", "Drafts follow your tone and brand kit. Edit by typing or by asking; the sent version is what you approved, and that is what gets logged."),
        (None, "Where it stops", "Never legal, tax or mortgage advice: it explains and points to the lawyer, accountant or lender. Board and brokerage rules win over its defaults."),
    ], "cards four")
    return S("accuracy", body)

def slide_guardrails(seg):
    body = """
<p class="eyebrow">Guardrails and compliance</p>
<h2>You stay the agent.</h2>
%s
""" % cards([
        (None, "Drafts, not sends", "Every email, text and WhatsApp waits for a tap. Autopilot is off by default and never signs, sends an offer or moves money."),
        (None, "CASL built in", "A consent record on every contact. Texts to contacts without consent are blocked. Promotional sends carry an unsubscribe line."),
        (None, "PIPEDA by design", "Client data is used for the agent’s business only. Full export of clients, notes and documents from the app, deletion on request."),
        (None, "Logged and honest", "Every send is logged with who approved it. What we call live is in daily use; what is coming is tagged Coming everywhere, including here."),
    ], "cards four")
    return S("guardrails", body, cls="dark")

def slide_website(seg):
    site = {"solo": "ON YOUR WEBSITE · built and run for you", "team": "ON THE TEAM WEBSITE · built and run for you", "brokerage": "ON EACH AGENT’S OR THE OFFICE WEBSITE"}[seg]
    dash = {"solo": "IN YOUR ADMIN DASHBOARD", "team": "IN THE TEAM DASHBOARD", "brokerage": "IN THE BROKERAGE DASHBOARD"}[seg]
    body = """
<p class="eyebrow">Behind the app · NRGTech’s Digital Foundation</p>
<h2>The website works the night shift.<br>The dashboard runs the back office.</h2>
<div class="split">
<div class="col card">
<p class="tag">%s</p>
<ul class="list">
<li><b>AI chat concierge</b> that answers visitors 24/7 and hands leads to NRG Agent</li>
<li><b>Instant home evaluation</b> for sellers, from area listings, with a branded CMA</li>
<li><b>MLS® property search</b> and sold listings (VOW) on your own domain</li>
<li><b>Mortgage, pre-approval and net-proceeds calculators</b> with Canadian rules</li>
<li>Guides, checklists, blog and market updates that capture consent</li>
</ul>
</div>
<div class="col card">
<p class="tag">%s</p>
<ul class="list">
<li><b>Today page</b>: who needs a reply, waiting inquiries, today’s schedule, listings</li>
<li><b>Inbox and CRM</b> with stages, CASL consent, notes and history</li>
<li><b>Subscribers, newsletter and monthly Market Update</b> from board figures</li>
<li><b>Ads, blog and Video Studio</b> for marketing in your brand</li>
<li><b>Analytics</b>: traffic, leads, sources and ad results, exportable</li>
</ul>
</div>
</div>
<p class="small">Every website lead flows into NRG Agent with a reply drafted. The website and dashboard are Digital Foundation services, priced separately or in a package.</p>
""" % (site, dash)
    return S("website", body, cls="tight")

def slide_efficiency(seg):
    body = """
<p class="eyebrow">What it takes off the plate</p>
<h2>The busywork moves to the assistant.<br>The judgement stays with the agent.</h2>
<table class="t compact">
<tr><th style="width:26%%">Task</th><th style="width:37%%">Today, by hand</th><th>With NRG Agent</th></tr>
<tr><td class="name">New lead at 9 pm</td><td>Noticed in the morning, reply typed between showings, often after the lead has called someone else</td><td>Filed, consent recorded, reply drafted within minutes; one tap, or autopilot after hours</td></tr>
<tr><td class="name">Daily plan</td><td>Three inboxes, a CRM, a calendar and a notebook, checked one by one</td><td>One 07:30 brief with the single best first action, and a 21:00 wrap</td></tr>
<tr><td class="name">CMA</td><td>Board search, spreadsheet, template, formatting, an evening</td><td>About a minute to a branded PDF; swap comps by chat; the agent sets the range</td></tr>
<tr><td class="name">Quiet clients</td><td>Remembered when they list with someone else</td><td>Surface after 10 days, with a check-in drafted on request</td></tr>
<tr><td class="name">Seller updates</td><td>Written Sunday night, or skipped</td><td>Feedback note after each showing and a Monday report, drafted for approval</td></tr>
<tr><td class="name">Documents and letters</td><td>Templates hunted down, logo pasted, PDF exported</td><td>Made from the chat in your brand kit, attached to the email</td></tr>
</table>
<p class="small">We do not publish time-saved figures yet; the first tenant has used it daily since November 2026 and your trial will show your own numbers.</p>
"""
    return S("efficiency", body, cls="tight", notes="Resist inventing hours saved. Offer the trial as the measurement.")

def slide_stack(seg):
    body = """
<p class="eyebrow">Cost and the stack it replaces</p>
<h2>One subscription instead of a stitched-together stack.</h2>
<div class="split">
<div class="col">
<div class="card" style="--i:0"><p class="tag">What agents told us (RRI members group, Dec 2026)</p><p>Working Realtors are stitching together ChatGPT, Claude, Muse, Maze and Google Sheets by hand, with a prompt per task, and most wins came from someone else setting it up. One place that connects the CRM, email, calendar, texting and MLS® is the point.</p></div>
<div class="card" style="--i:1"><p class="tag">Lines that can go</p><p>A general AI chat subscription · a separate texting app and number · a CMA or report tool · a document-template tool · a lead-notification database or widget on the website · the hours of an assistant spent on first replies and updates.</p></div>
</div>
<div class="col">
<div class="card hi" style="--i:2"><p class="tag">What NRG Agent costs</p><p><b>Assist $49.99/mo</b>: everything except MLS® data. <b>Pro $128.99/mo</b>: adds your own board feed ($79 included), live search, CMAs and alerts. CAD, plus tax, no setup fee, cancel monthly. Texting and WhatsApp usage at cost.</p></div>
<div class="card" style="--i:3"><p class="tag">Transparent AI usage</p><p>The app shows what each conversation cost. A typical day of real use costs cents, and a US$2-per-agent daily cap is built into the code.</p></div>
</div>
</div>
"""
    return S("stack", body, cls="tight")

def slide_roadmap(seg):
    extra_live = {"solo": [], "team": ["Seats, invites, Mine / Team view, one-tap hand-over"], "brokerage": ["Seats, invites, Mine / Team view, one-tap hand-over"]}[seg]
    extra_coming = {"solo": ["Voice: push-to-talk and a Siri shortcut"],
                    "team": ["Routing rules, team numbers, agent performance, “needs the team lead” queue"],
                    "brokerage": ["Broker console: review queue, audit log, office reporting, office-wide routing, FINTRAC checklist"]}[seg]
    live = ["Morning brief, evening wrap, push", "Lead capture, drafted first reply, portal leads, after-hours autopilot",
            "Outlook triage, calendars, texting number, WhatsApp inbound", "Live MLS® search, sold counts, CMAs with revise-by-chat, alerts (Pro)",
            "Clients with CASL consent, occasions, archive, export; FUB and Mailchimp sync", "Deal record, documents, brand kit, signature, library and OneDrive search", "Routes, land transfer tax, mortgage estimates"] + extra_live
    rolling = ["ShowingTime feedback note and Monday seller report (shadow mode)", "WhatsApp replies with approved templates", "Gmail sending (built; Google verification in progress)", "Clients list clean-up: subscribers kept apart"]
    coming = ["Forms: own PDFs from the deal, then e-signature (DocuSign, SkySlope)", "Deals pipeline with condition reminders and a sold checklist", "Buyer showing kit, receipts, brand-voice profile", "Follow-up sequences, greetings ahead, newsletters by chat", "Canva templates, social posting via Meta review"] + extra_coming
    def ul(items): return '<ul class="list xs">' + "".join("<li>%s</li>" % i for i in items) + "</ul>"
    body = """
<p class="eyebrow">Live today, rolling out, coming</p>
<h2>Use it tomorrow. Watch it grow every week.</h2>
<div class="cards">
<div class="card" style="--i:0"><span class="chip" style="align-self:flex-start">Live</span>%s</div>
<div class="card" style="--i:1"><span class="chip rolling" style="align-self:flex-start">Rolling out</span>%s</div>
<div class="card" style="--i:2"><span class="chip coming" style="align-self:flex-start">Coming</span>%s</div>
</div>
<p class="small">Status as of 3 December 2026. Early customers shape the order of the Coming column and get each feature first.</p>
""" % (ul(live), ul(rolling), ul(coming))
    return S("roadmap", body, cls="tight")

def slide_why(seg):
    body = """
<p class="eyebrow">Who is behind it</p>
<h2>Built by Realtors, for Realtors. Made in Ottawa.</h2>
%s
""" % cards([
        (None, "NRGTech", "Real Estate’s Digital Foundation: websites, MLS® search, CRM, marketing, compliance and AI tools for Canadian agents, teams and brokerages. Makers of NRG Agent."),
        (None, "Ottawa Ideal Homes", "Narges Shahsavarani’s brokerage team is tenant 1. NRG Agent has run her inbox, leads, CMAs and listings since November 2026; her feedback sets the roadmap."),
        (None, "Canadian by design", "CREA and MLS® display rules, RECO and TRESA, CASL, PIPEDA and FINTRAC are in the knowledge base. Prices in CAD, data handled under Canadian law, support in Ottawa."),
    ])
    return S("why", body)

# ------------------------------------------------------------------ SOLO deck
def solo_slides(b):
    s = []
    s.append(S("cover", """
<p class="eyebrow">NRG Agent by NRGTech · for solo agents</p>
<h1>Your real estate PA,<br>in your pocket.</h1>
<h1 class="accent">Your whole day, handled.</h1>
<p class="lead">Answers your leads, briefs you every morning, drafts follow-ups and CMAs in your voice and pulls live MLS® data, all from your phone. You stay the agent; it does the busywork.</p>
<p class="mono small" style="margin-top:40px">Live at app.nrgtech.ca · 14-day free trial, no card · December 2026</p>
""", cls="dark", notes="Open with Narges’s line: I knew what to do. I just didn’t have the hours to do all of it."))
    s.append(S("problem", """
<p class="eyebrow">The solo agent’s week</p>
<h2>You know what to do.<br>You just don’t have the hours.</h2>
%s
""" % cards([
        ("", "Leads wait", "A website or portal lead lands at 9 pm or mid-showing. By the time you reply, they have called someone else."),
        ("", "Clients drift", "Buyers, past clients and birthdays live in your head, a CRM and three inboxes. The quiet ones fall off the list first."),
        ("", "Admin wins the evening", "CMAs, seller updates, deal sheets and emails eat the hours you meant for clients, prospecting and family."),
    ])))
    s.append(slide_what("solo")); s.append(slide_principle("solo")); s.append(slide_inapp("solo", b))
    s.append(slide_day("solo")); s.append(slide_dayflow("solo")); s.append(slide_leads("solo")); s.append(slide_buyers("solo"))
    s.append(slide_sellers("solo")); s.append(slide_sellerauto("solo")); s.append(slide_touch("solo")); s.append(slide_deals("solo")); s.append(slide_ask("solo"))
    s.append(slide_systems("solo")); s.append(slide_tech("solo")); s.append(slide_accuracy("solo")); s.append(slide_guardrails("solo"))
    s.append(slide_efficiency("solo")); s.append(slide_stack("solo")); s.append(slide_website("solo"))
    s.append(S("pricing", """
<p class="eyebrow">Pricing for solo agents · CAD, plus tax, no setup fees</p>
<h2>Start small. Grow when you are ready.</h2>
<table class="t">
<tr><th style="width:24%">Plan</th><th style="width:18%">Monthly</th><th style="width:16%">Yearly</th><th>What you get</th></tr>
<tr><td class="name">NRG Agent Assist</td><td>$49.99</td><td>$499</td><td>Brief, lead replies, follow-ups, inbox, calendar, texting, documents, brand kit, deal record. No MLS® data.</td></tr>
<tr><td class="name">NRG Agent Pro</td><td>$128.99</td><td>$1,447</td><td>Everything in Assist plus your own board feed ($79/mo included): live search, sold comps, CMAs, listing alerts.</td></tr>
<tr><td class="name">Essentials package</td><td>$178</td><td>$1,938</td><td>NRG Agent Pro, a website with MLS® search, CRM and a care plan.</td></tr>
<tr><td class="name">Growth package</td><td>$328</td><td>$3,438</td><td>Essentials plus automation, local SEO and AI-search visibility, content and a performance dashboard.</td></tr>
</table>
<div class="chips"><span class="chip">Founding offer</span><p class="small">The first 20 solo seats keep $49.99/mo on Assist for as long as they stay subscribed. Yearly = two months free; the MLS® feed is billed for 12 months at $79.</p></div>
""", notes="Pro yearly: $499 agent + 12 × $79 feed = $1,447. The feed is the agent’s own board IDX/VOW feed, set up through their board’s paperwork."))
    s.append(S("packages", """
<p class="eyebrow">Packages · NRG Agent plus the foundation under it</p>
<h2>One monthly price for the agent and the business.</h2>
%s
<p class="small">Any Digital Foundation service can also be added on its own: website, listing search, CRM and automation, email marketing, local SEO and GEO, content, advertising, branding, AI tools, compliance, analytics, support. Twelve-month minimum on monthly website, brand and CRM builds; no setup fees.</p>
""" % cards([
        ("$19.99/mo", "Launch", "Starter website and compliance pages. No agent."),
        ("$158/mo", "Presence", "Website with MLS® search, CRM and care plan. Add NRG Agent any time."),
        ("$178/mo", "Essentials", "NRG Agent Pro + website + MLS® search + CRM + care plan.", "hi"),
        ("$328/mo", "Growth", "Essentials + automation, local SEO and GEO, content, performance dashboard."),
        ("$578/mo", "Complete", "NRG Agent Pro + all eleven Digital Foundation services, fixed scope."),
    ], "cards five", dense=True)))
    s.append(S("onboarding", """
<p class="eyebrow">Onboarding · your first 14 days</p>
<h2>Set up in an afternoon. A real brief tomorrow at 7:30.</h2>
%s
<p class="small">The app’s own setup checklist (9 steps) tracks this. Pro adds your board feed: PropTx IDX/VOW paperwork takes one to three weeks, so we file it on day one and Assist features run meanwhile.</p>
""" % flow([
        ("Day 1 · 10 min", "Start and install", "Trial at nrgtech.ca/nrg-agent, email code, no card. Add to the home screen. Connect Outlook and your calendar.", ""),
        ("Day 1 · 20 min", "Bring your people", "Import Follow Up Boss or Mailchimp, or send us a CSV. Consent status comes with them. Pick your texting number in the app.", ""),
        ("Day 2", "Your voice and brand", "Upload logo, colours and a few sent emails; the brand kit and signature are generated. We wire your website forms to the lead key.", ""),
        ("Days 2–14", "Live, with us beside you", "A real morning brief, real leads answered, a CMA from the chat. A 20-minute check-in each week; your edits shape the next release.", "you"),
    ])))
    s.append(slide_roadmap("solo")); s.append(slide_why("solo"))
    s.append(S("start", """
<p class="eyebrow">Next step</p>
<h1>Try it for 14 days.<br>No card needed.</h1>
<p class="lead">In two weeks you will have seen a real morning brief, a lead answered in minutes and a CMA made from the chat. Keep it at $49.99 as a founding member, or walk away with nothing owed.</p>
<div class="cards" style="margin-top:40px">
<div><h3>Start your trial</h3><p>nrgtech.ca/nrg-agent</p></div>
<div><h3>Narges Shahsavarani</h3><p>Realtor, Ottawa Ideal Homes · uses NRG Agent every day · 613-263-4943</p></div>
<div><h3>Roozbeh · NRGTech</h3><p>builds it · info@nrgtech.ca · app.nrgtech.ca</p></div>
</div>
""", cls="teal"))
    return s

SOLO_SECTIONS = {"s1": ("Why a solo agent needs a PA, what NRG Agent is and how it thinks", "cover"),
                 "s2": ("The day, hour by hour, and every workflow inside the app", "day"),
                 "s3": ("Connections, the technology and AI behind it, guardrails", "systems"),
                 "s4": ("Efficiency, cost, the foundation, pricing, onboarding and what is next", "efficiency")}

# ------------------------------------------------------------------ TEAM deck
def team_slides(b):
    s = []
    s.append(S("cover", """
<p class="eyebrow">NRG Agent by NRGTech · for real estate teams</p>
<h1>An AI assistant in<br>every agent’s pocket.</h1>
<h1 class="accent">A team view for the lead.</h1>
<p class="lead">NRG Agent is live and runs Ottawa Ideal Homes’ day. For teams it adds the team layer: shared leads, one-tap hand-over, a Mine / Team view, and a team back office built around how you already work.</p>
<p class="mono small" style="margin-top:40px">Live at app.nrgtech.ca · Team plan from $258/mo for 5 agents · December 2026</p>
""", cls="dark"))
    s.append(S("problem", """
<p class="eyebrow">The problem on a team</p>
<h2>Many agents, many phones, one team lead.<br>Nobody sees the whole day.</h2>
%s
""" % cards([
        ("", "Leads wait", "A website or portal lead lands with one agent. If that agent is in a showing, the lead waits, and most leads do not wait long."),
        ("", "Nobody owns the quiet ones", "Buyers and past clients who have not heard from anyone slip off every to-do list until they list with someone else."),
        ("", "Monday-meeting surprises", "Speed to lead, appointments, conditions expiring this week: the team lead hears about them on Monday, not when it matters."),
    ])))
    s.append(slide_what("team")); s.append(slide_principle("team")); s.append(slide_inapp("team", b)); s.append(slide_day("team"))
    s.append(S("leadday", """
<p class="eyebrow">A day for the team lead</p>
<h2>Same app. Switch to Team.</h2>
%s
""" % day_rows([
        ("07:30", "<b>Your own brief,</b> plus the leads that landed on your list overnight with a first reply drafted. <span class=\"chip\">Live</span>"),
        ("09:05", "<b>Assign now:</b> one tap hands a lead to an agent with the client, open to-dos, notes, waiting drafts and listing alerts. <span class=\"chip\">Live</span>"),
        ("12:00", "<b>Repeat client?</b> A lead from a teammate’s existing client goes straight to that teammate, without you. <span class=\"chip\">Live</span>"),
        ("15:00", "<b>Team view of clients and to-dos:</b> who holds whom, who is waiting on a reply, what was archived. <span class=\"chip\">Live</span>"),
        ("15:30", "<b>“Needs the team lead” queue:</b> conditions expiring in 48 h, deals missing documents, listings over 30 days without a price review. <span class=\"chip coming\">Coming</span>"),
        ("Mon", "<b>Team meeting on one screen:</b> unassigned leads, median speed to lead, appointments, under contract, GCI vs goal. <span class=\"chip coming\">Coming</span>"),
    ]), cls="dark"))
    s.append(slide_dayflow("team"))
    s.append(S("routing", """
<p class="eyebrow">Lead routing</p>
<h2>Every lead has an owner within minutes.</h2>
%s
<div class="card" style="margin-top:4px;border-color:#C5CAF0">
<p class="tag coming">Coming · routing rules built with your team</p>
<p>Website leads round robin across agents · sellers to your listing specialist · French- or Farsi-speaking leads to the agent who speaks it · no reply in 15 minutes: reassign to the next agent and alert the team lead. Rules live in the team dashboard; the 5-minute worker enforces them.</p>
</div>
""" % flow([
        ("01 · Lands", "Team list", "Website, home evaluation, portal email, text or WhatsApp. A first reply is already drafted.", ""),
        ("02 · Known?", "Straight to them", "If a teammate already holds the client, the lead goes to that teammate automatically.", ""),
        ("03 · Lead", "Assign now", "One tap moves the client with to-dos, notes, waiting drafts and listing alerts.", "you"),
        ("04 · Agent", "Reply, follow up", "The agent taps Send. The lead sits in their brief until it is handled.", ""),
    ]), cls="tight"))
    s.append(S("teamview", """
<p class="eyebrow">The team layer in NRG Agent</p>
<h2>One screen for the team lead.</h2>
<div class="split img" style="grid-template-columns: 1fr 720px">
<div class="col">
<span class="chip" style="align-self:flex-start">Live today</span>
<ul class="list small">
<li>Team members and seats (5 included), invites by email, rename and remove</li>
<li>Each agent signs in with their own email, Outlook, calendar, texting number and signature</li>
<li>Mine / Team switch on clients and to-dos; archive with undo</li>
<li>One-tap hand-over with to-dos, notes, drafts and alerts; a removed agent’s clients return to the owner</li>
<li>A lead from a teammate’s client goes straight to that teammate</li>
</ul>
<span class="chip coming" style="align-self:flex-start">Coming, built with your team</span>
<ul class="list small">
<li>Team numbers: GCI vs goal, unassigned leads, median speed to lead, closings in 30 days</li>
<li>Agent performance: new leads, not contacted, speed to lead, appointments, under contract</li>
<li>Routing rules, the 15-minute reassign, the “needs the team lead” queue</li>
</ul>
</div>
<div class="col">
<div class="frame" style="width:720px;height:640px"><img src="%s" alt="Design mockup of the Team view: team numbers, agent performance table, lead routing" style="width:1024px;height:1802px;object-fit:contain;margin:-40px 0 0 -24px"></div>
<p class="small mono">Team view design (mockup, sample data), reviewed with Ottawa Ideal Homes on 2 December 2026</p>
</div>
</div>
""" % b["teamview"], cls="tight", notes="Say clearly that the picture is the design we are building from, with every element marked exists / new. The Live list on the left is what runs today."))
    s.append(S("workflows", """
<p class="eyebrow">What every agent on the team runs daily</p>
<h2>Same playbook, every agent, in their own voice.</h2>
%s
""" % cards([
        ("New leads · Live", "Answered in minutes", "Client filed with CASL consent, to-do added, first reply drafted by email or text. Optional after-hours autopilot per agent."),
        ("Buyers · Live", "Search, alerts, routes", "Live MLS® search, new-listing alerts each morning, showing routes with drive times, mortgage and land transfer tax estimates."),
        ("Sellers · Live", "CMA in a minute", "Sold and active comps into a branded PDF, Word or PowerPoint; the agent swaps comps by chat and sets the range."),
        ("Listings · Rolling out", "Seller updates", "A feedback note two hours after each ShowingTime showing and a Monday seller report, drafted for approval."),
        ("Stay in touch · Live", "Follow-ups in their voice", "Quiet clients resurface after 10 days; birthdays and anniversaries in the brief; texting and WhatsApp on the team’s numbers."),
        ("Deals and documents · Live", "Deal record and files", "Deal sheet PDF, key dates in the brief, branded checklists and letters, the team library and OneDrive searchable from the chat."),
    ], dense=True)))
    s.append(slide_sellers("team")); s.append(slide_deals("team")); s.append(slide_ask("team")); s.append(slide_systems("team")); s.append(slide_tech("team")); s.append(slide_accuracy("team")); s.append(slide_guardrails("team"))
    s.append(S("efficiency", """
<p class="eyebrow">What changes for the team</p>
<h2>Consistency you can see, without a script.</h2>
%s
<p class="small">We do not publish time-saved figures yet. The pilot measures your own speed to lead and follow-up coverage before and after.</p>
""" % cards([
        (None, "Speed to lead", "Every lead gets a drafted reply within minutes of landing, whoever is in a showing. The team lead sees unassigned leads instead of discovering them on Monday."),
        (None, "Nothing falls between agents", "Each client has one owner. A hand-over carries everything. Quiet clients resurface on the owner’s Today after 10 days."),
        (None, "One voice, many agents", "Every agent’s drafts use the team brand kit and their own signature. New agents sound like the team from week one."),
        (None, "Less busywork per agent", "Briefs, triage, CMAs, seller updates and documents come from the assistant; agents spend the time on calls and showings."),
    ], "cards four")))
    s.append(S("savings", """
<p class="eyebrow">Cost and what it replaces</p>
<h2>One team subscription instead of five tools and a spreadsheet.</h2>
<div class="split">
<div class="col">
<div class="card" style="--i:0"><p class="tag">A real example · two-agent team, joining January 2027</p><p>Keeps its website, CRM, Calendly and Canva. Replaces a listing-search widget and a lead-routing database with the NRG Agent setup: about $100 a month in tools it no longer pays for, before any hours saved. All eleven requested features plus a fourth language are on the plan.</p></div>
<div class="card" style="--i:1"><p class="tag">Lines that typically go</p><p>Per-agent AI chat subscriptions · a texting app · a CMA tool · a document-template tool · a lead-notification database or widget · part of an assistant’s hours on first replies and seller updates.</p></div>
</div>
<div class="col">
<div class="card hi" style="--i:2"><p class="tag">Team plan</p><p><b>$258/mo</b>: NRG Agent Pro for 5 agents, invites from the app, team hand-over, one MLS® feed for the team ($79 included). Extra agents <b>$24.99/mo</b> each, up to 15. CAD plus tax, no setup fee.</p></div>
<div class="card" style="--i:3"><p class="tag">Transparent AI usage</p><p>Per-conversation cost in the app; a US$2 daily cap per agent in the code. Texting and WhatsApp usage billed at cost.</p></div>
</div>
</div>
""", cls="tight", notes="The example is a Royal LePage team of two who accepted a $250/mo proposal on 2026-12-03 and start in January; name them only if they have agreed to be a reference."))
    s.append(S("backoffice", """
<p class="eyebrow">Team dashboard and CRM</p>
<h2>The back office the team lead runs<br>from a laptop or a phone.</h2>
<div class="split img" style="grid-template-columns: 1fr 420px">
<div class="col">
<p class="lead" style="font-size:27px">NRG Agent is each agent’s pocket assistant. The team dashboard is the shared desk behind it, built to your workflow the way Ottawa Ideal Homes’ admin was: it runs their inbox, CRM, listings and marketing today.</p>
%s
</div>
<div class="col" style="align-items:center">
<div class="frame" style="width:380px;height:620px"><img src="%s" alt="The admin Today page on a phone: new inquiries, waiting on you, needs you today" style="width:380px;height:2573px;object-fit:contain;margin-top:-2px"></div>
<p class="small mono">Today page, Ottawa Ideal Homes admin</p>
</div>
</div>
""" % (cards([
        (None, "Today page", "New inquiries, who is waiting on a reply, today’s schedule, inquiries by stage, listings, where leads came from."),
        (None, "Shared inbox and CRM", "Every lead from website, portals and email in one list with stage, notes and history. Imports from Follow Up Boss and Mailchimp."),
        (None, "Team marketing", "Bulk email, a monthly Market Update from board figures, listing pages, blog, ads and video, in the team’s brand."),
        (None, "Your numbers", "First-reply time, leads per agent, closings and pipeline for the Monday meeting. Exportable."),
    ], "cards two", dense=True), b["admin"]), cls="tight"))
    s.append(S("pricing", """
<p class="eyebrow">Pricing for teams · CAD, plus tax, no setup fees</p>
<h2>A seat for every agent, one bill for the team.</h2>
<table class="t compact">
<tr><th style="width:26%">Plan or package</th><th style="width:16%">Monthly</th><th>What you get</th></tr>
<tr><td class="name">NRG Agent Team</td><td>$258</td><td>NRG Agent Pro for 5 agents, invites from the app, hand-over and Team view, one MLS® feed ($79 included). Extra agents $24.99/mo each, up to 15.</td></tr>
<tr><td class="name">Team Essentials</td><td>$378</td><td>NRG Agent Team plus a team website with MLS® search, team CRM and care plan.</td></tr>
<tr><td class="name">Team Growth</td><td>$678</td><td>Essentials plus automation, local SEO and GEO, content and a performance dashboard.</td></tr>
<tr><td class="name">Team Complete</td><td>$1,078</td><td>NRG Agent Team plus all eleven Digital Foundation services, fixed scope.</td></tr>
</table>
<div class="chips"><span class="chip">Demo first</span><p class="small">Team plans start with a demo and a pilot, not a self-serve checkout, so that routing rules and the dashboard are scoped to your team before you pay for them. Yearly billing: two months free on the service price.</p></div>
"""))
    s.append(S("pilot", """
<p class="eyebrow">How we would start</p>
<h2>Small pilot first. Team build around it.</h2>
%s
""" % cards([
        ("1 · This week", "Pilot: lead plus two or three agents", "14-day free trial, no card. Each connects Outlook, calendar and a texting number in about ten minutes; we sit with them for the first morning brief. Follow Up Boss import and website forms wired on day one."),
        ("2 · Week 2", "Workflow session", "One hour with the team lead: where leads come from, who should get what, what the Monday meeting needs to show. That becomes the routing rules and the dashboard scope, with a fixed quote."),
        ("3 · Weeks 3–6", "Roll out", "Team plan for everyone, the dashboard goes live for the team lead, routing rules switch on. Your rules shape the Coming features, and you get them first. Weekly 20-minute check-ins."),
    ])))
    s.append(slide_roadmap("team")); s.append(slide_why("team"))
    s.append(S("start", """
<p class="eyebrow">The ask</p>
<h1>Pick three agents.<br>We start this week.</h1>
<p class="lead">Two weeks from now you will have seen a real morning brief, a real lead handed over in one tap and a real CMA made from the chat. Then we scope the team build together.</p>
<div class="cards" style="margin-top:40px">
<div><h3>Narges Shahsavarani</h3><p>Ottawa Ideal Homes · runs her team on NRG Agent · 613-263-4943</p></div>
<div><h3>Roozbeh · NRGTech</h3><p>builds it · info@nrgtech.ca</p></div>
<div><h3>See it</h3><p>nrgtech.ca/teams-and-brokerages · app.nrgtech.ca</p></div>
</div>
""", cls="teal"))
    return s

TEAM_SECTIONS = {"s1": ("The team problem, what NRG Agent is and how it thinks", "cover"),
                 "s2": ("A day for each agent and for the team lead, routing, the team view and every workflow", "day"),
                 "s3": ("Connections, technology and AI, guardrails", "systems"),
                 "s4": ("Efficiency, cost, the team back office, pricing, the pilot and what is next", "efficiency")}

# ------------------------------------------------------------------ BROKERAGE deck
def brokerage_slides(b):
    s = []
    s.append(S("cover", """
<p class="eyebrow">NRG Agent by NRGTech · for brokerages</p>
<h1>An AI assistant for<br>every agent in the office.</h1>
<h1 class="accent">Oversight for the broker.</h1>
<p class="lead">NRG Agent is live and runs a brokerage team’s day in Ottawa today. For brokerages it becomes an office benefit: the same assistant for every agent, consistent and compliant, with a broker console designed with your broker of record.</p>
<p class="mono small" style="margin-top:40px">Live at app.nrgtech.ca · Brokerage plan $648/mo for 15 agents · December 2026</p>
""", cls="dark"))
    s.append(S("problem", """
<p class="eyebrow">The broker’s view</p>
<h2>Forty agents, forty ways of answering a lead,<br>and the brokerage’s name on every one.</h2>
%s
""" % cards([
        ("", "Inconsistent client experience", "Speed to lead and follow-up depend on which agent a lead happens to reach. The quiet clients belong to nobody."),
        ("", "Compliance exposure", "Agents already paste client details into consumer AI tools. CASL consent, PIPEDA, TRESA advertising rules and FINTRAC records are left to each agent’s habits."),
        ("", "Recruiting and retention", "Every brokerage offers a CRM and a website. Few offer an assistant that answers the agent’s leads and briefs them every morning."),
        ("", "Tool sprawl", "A dozen subscriptions per agent, none connected to the office’s CRM, feed or email, and no office view of any of it."),
    ], "cards four")))
    s.append(slide_what("brokerage")); s.append(slide_principle("brokerage")); s.append(slide_inapp("brokerage", b)); s.append(slide_day("brokerage"))
    s.append(S("brokerday", """
<p class="eyebrow">A day for the broker of record or office manager</p>
<h2>The console we design with you.</h2>
%s
""" % day_rows([
        ("Today", "<b>Every agent has the same assistant,</b> on the brokerage’s brand kit, with their own signature, Outlook, calendar and number. Seats and invites from the app. <span class=\"chip\">Live</span>"),
        ("Today", "<b>Every send is logged</b> with who approved it and when; consent is recorded on every contact; client data is exportable per agent under PIPEDA. <span class=\"chip\">Live</span>"),
        ("08:00", "<b>Office brief:</b> unassigned leads by office, median speed to lead, deals conditional and firm this week, documents missing before deal review. <span class=\"chip coming\">Coming</span>"),
        ("10:00", "<b>Review queue:</b> drafts flagged by policy (price claims, comparisons, unlicensed advice) wait for a compliance look before the agent can send. <span class=\"chip coming\">Coming</span>"),
        ("14:00", "<b>Deal review:</b> the deal file checked against RECO and TRESA rules and a FINTRAC completeness checklist before the broker signs off. <span class=\"chip coming\">Coming</span>"),
        ("Month end", "<b>Office reporting:</b> leads, speed to lead, appointments, under contract and closings by agent and office, exportable. Audit log on request. <span class=\"chip coming\">Coming</span>"),
    ]), cls="dark", notes="Be plain: the agent layer is live for every seat today; the broker console is the next build and the first brokerage shapes it."))
    s.append(slide_dayflow("brokerage"))
    s.append(S("console", """
<p class="eyebrow">The broker console · planned, designed with you</p>
<h2>Oversight without reading every message.</h2>
<div class="split img" style="grid-template-columns: 1fr 720px">
<div class="col">
<span class="chip" style="align-self:flex-start">Live today for every seat</span>
<ul class="list small">
<li>Seats, invites, roles (owner / member), hand-over, Mine / Team views</li>
<li>Approval log on every send, consent record on every contact, CASL unsubscribe line on promotional sends</li>
<li>Brand kit and signature per agent; per-agent cost meter and daily cap</li>
<li>Client export per agent (PIPEDA); archive with undo</li>
</ul>
<span class="chip coming" style="align-self:flex-start">Coming · the brokerage layer</span>
<ul class="list small">
<li>Broker console: office numbers, agent performance, unassigned leads by office</li>
<li>Compliance review queue with policy rules; audit log viewer</li>
<li>Office-wide lead routing (round robin, specialist, language, 15-minute reassign)</li>
<li>FINTRAC completeness checklist and deal review before broker sign-off</li>
<li>Multi-office routing and reporting (Enterprise)</li>
</ul>
</div>
<div class="col">
<div class="frame" style="width:720px;height:640px"><img src="%s" alt="Design mockup of the team view that the broker console extends: numbers, agent table, routing rules" style="width:1024px;height:1802px;object-fit:contain;margin:-40px 0 0 -24px"></div>
<p class="small mono">The team-view design the console extends (mockup, sample data)</p>
</div>
</div>
""" % b["teamview"], cls="tight"))
    s.append(S("workflows", """
<p class="eyebrow">What every agent in the office runs daily</p>
<h2>Same playbook, every agent, in their own voice.</h2>
%s
""" % cards([
        ("New leads · Live", "Answered in minutes", "Client filed with CASL consent, to-do added, first reply drafted by email or text. Optional after-hours autopilot per agent."),
        ("Buyers · Live", "Search, alerts, routes", "Live MLS® search, new-listing alerts each morning, showing routes with drive times, mortgage and land transfer tax estimates."),
        ("Sellers · Live", "CMA in a minute", "Sold and active comps into a branded PDF, Word or PowerPoint; the agent swaps comps by chat and sets the range."),
        ("Listings · Rolling out", "Seller updates", "A feedback note two hours after each ShowingTime showing and a Monday seller report, drafted for approval."),
        ("Stay in touch · Live", "Follow-ups in their voice", "Quiet clients resurface after 10 days; birthdays and anniversaries in the brief; texting and WhatsApp on business numbers."),
        ("Deals and documents · Live", "Deal record and files", "Deal sheet PDF, key dates in the brief, branded checklists and letters, the office library searchable from the chat."),
    ], dense=True)))
    s.append(slide_sellers("brokerage"))
    s.append(S("forms", """
<p class="eyebrow">Deals, forms and the paperwork your office already uses</p>
<h2>Built around OREA, SkySlope and your deal review,<br>not around them.</h2>
%s
<p class="small">OREA does not licence third-party prefill, so OREA forms are never filled inside NRG Agent; OREB members already have SkySlope Forms through PropTx. NRG Agent fills the agent’s own non-OREA documents and hands off to the e-signature platform.</p>
""" % cards([
        ("Live", "Deal record and deal sheet", "Accepted offer → a deal record on the client, a deal-sheet PDF, key dates in the agent’s brief and the office’s view."),
        ("Live", "Documents and library", "Branded PDFs, Word and PowerPoint in the app; the office document library and OneDrive searchable from the chat."),
        ("Coming", "Forms and e-signature", "Own PDFs filled from the deal (in build); DocuSign send-and-track with a SkySlope DigiSign slot; NexOne by hand-off where there is no API."),
        ("Coming", "Deal review and pipeline", "Accepted → conditional → firm → closed with condition reminders, deposit instructions, sold checklist and a compliance check before broker review."),
    ], "cards four", dense=True), cls="tight"))
    s.append(slide_ask("brokerage")); s.append(slide_systems("brokerage")); s.append(slide_tech("brokerage"))
    s.append(S("security", """
<p class="eyebrow">Security, privacy and data governance</p>
<h2>Each agent’s clients stay theirs.<br>The brokerage gets the oversight it is responsible for.</h2>
%s
<p class="small">Hosting today is on Cloudflare’s global edge with encryption in transit and at rest; Canadian-region data hosting is evaluated for brokerages that require it. Under Anthropic’s commercial terms, client data is not used to train AI models.</p>
""" % cards([
        (None, "Tenant isolation", "One tenant per brokerage; every record carries the tenant and the agent who owns it. Agents see their own clients, the team lead sees the team’s, the broker sees office numbers."),
        (None, "Least-privilege connections", "Outlook, Google, Follow Up Boss, Mailchimp and the board feed each use the narrowest scope the provider allows and can be revoked by the agent or the office."),
        (None, "Consent and records", "CASL consent per contact before any promotional message; an approval log on every send; showing data kept 12 months; full export and deletion on request."),
        (None, "Policy you control", "Autopilot off by default for every seat. Brand kit, signature and (coming) policy rules for the review queue are set at the office, not by each agent."),
    ], "cards four"), cls="tight"))
    s.append(slide_accuracy("brokerage")); s.append(slide_guardrails("brokerage"))
    s.append(S("value", """
<p class="eyebrow">What changes for the brokerage</p>
<h2>A consistent client experience, a benefit agents notice,<br>and fewer tools to govern.</h2>
%s
<p class="small">We do not publish time-saved figures yet. An office pilot measures your own speed to lead and follow-up coverage before and after.</p>
""" % cards([
        (None, "Speed to lead, office-wide", "Every lead gets a drafted reply within minutes whoever receives it, and (coming) unassigned leads show by office instead of being discovered later."),
        (None, "A recruiting line that is true", "“Every agent here has an AI assistant that answers their leads and briefs them at 7:30.” Live on day one for each seat, on the brokerage brand."),
        (None, "Compliance by default", "Consent recorded, sends logged, no advice outside the agent’s licence, OREA forms through the licensed platform. One tool to govern instead of a dozen."),
        (None, "Less busywork per agent", "Briefs, triage, CMAs, seller updates and documents come from the assistant, so agents spend the time with clients and the office spends less on admin."),
    ], "cards four")))
    s.append(S("stack", """
<p class="eyebrow">Cost and what it replaces</p>
<h2>One office subscription, priced per seat, usage at cost.</h2>
<div class="split">
<div class="col">
<div class="card" style="--i:0"><p class="tag">What agents told us (RRI members group, Dec 2026)</p><p>Working Realtors are stitching together ChatGPT, Claude, Muse, Maze and Google Sheets by hand, with a prompt per task. Most wins came from someone else setting it up, and none of it connects to the office CRM, feed or email.</p></div>
<div class="card" style="--i:1"><p class="tag">Lines that typically go, per agent</p><p>A general AI chat subscription · a texting app and number · a CMA or report tool · a document-template tool · part of an assistant’s hours on first replies and seller updates.</p></div>
</div>
<div class="col">
<div class="card hi" style="--i:2"><p class="tag">Brokerage plan</p><p><b>$648/mo</b>: NRG Agent Pro for 15 agents on one account, invites from the app, one Premium MLS® feed for the office ($149 included). Extra agents <b>$19.99/mo</b> each, up to 50. More than 50 agents or several offices: Enterprise, quoted. CAD plus tax, no setup fee.</p></div>
<div class="card" style="--i:3"><p class="tag">Transparent AI usage</p><p>Per-conversation cost in the app and a US$2 daily cap per agent in the code; a typical day of real use costs cents. Texting and WhatsApp billed at cost.</p></div>
</div>
</div>
""", cls="tight"))
    s.append(S("backoffice", """
<p class="eyebrow">Brokerage dashboard and CRM</p>
<h2>The office desk behind every agent’s assistant.</h2>
<div class="split img" style="grid-template-columns: 1fr 420px">
<div class="col">
<p class="lead" style="font-size:27px">NRG Agent is each agent’s pocket assistant. The brokerage dashboard is the shared desk behind it, built to your workflow the way Ottawa Ideal Homes’ admin was, which runs its inbox, CRM, listings and marketing today.</p>
%s
</div>
<div class="col" style="align-items:center">
<div class="frame" style="width:380px;height:620px"><img src="%s" alt="The admin Today page on a phone: new inquiries, waiting on you, needs you today" style="width:380px;height:2573px;object-fit:contain;margin-top:-2px"></div>
<p class="small mono">Today page, Ottawa Ideal Homes admin</p>
</div>
</div>
""" % (cards([
        (None, "Office Today page", "New inquiries, who is waiting on a reply, schedule, inquiries by stage, listings, where leads came from, by office."),
        (None, "Centralised CRM", "Every lead from websites, portals and email in one list with owner, stage, notes and history. Imports from the brokerage CRM and Mailchimp."),
        (None, "Office marketing", "Bulk email, a monthly Market Update from board figures, listing pages, blog, ads and video, on the brokerage brand with agent co-branding."),
        (None, "Office numbers", "First-reply time, leads per agent, appointments, closings and pipeline for the office meeting. Exportable."),
    ], "cards two", dense=True), b["admin"]), cls="tight"))
    s.append(S("pricing", """
<p class="eyebrow">Pricing for brokerages · CAD, plus tax, no setup fees</p>
<h2>Every agent equipped, the broker in control.</h2>
<table class="t compact">
<tr><th style="width:28%">Plan or package</th><th style="width:16%">Monthly</th><th>What you get</th></tr>
<tr><td class="name">NRG Agent Brokerage</td><td>$648</td><td>NRG Agent Pro for 15 agents, invites from the app, team views and hand-over, one Premium MLS® feed ($149 included). Extra agents $19.99/mo each, up to 50. Broker console: planned, built with the first brokerages.</td></tr>
<tr><td class="name">Brokerage Essentials</td><td>$948</td><td>NRG Agent Brokerage plus an office website with MLS® search, centralised CRM and care plan.</td></tr>
<tr><td class="name">Brokerage Growth</td><td>$1,748</td><td>Essentials plus automation, local SEO and GEO, content and a performance dashboard.</td></tr>
<tr><td class="name">Brokerage Complete</td><td>$2,648</td><td>NRG Agent Brokerage plus all eleven Digital Foundation services, fixed scope.</td></tr>
<tr><td class="name">Enterprise</td><td>Quoted</td><td>More than 50 agents or several offices: multi-office routing and reporting (planned), custom integrations and data exports, a named account manager.</td></tr>
</table>
<div class="chips"><span class="chip">Demo first</span><p class="small">Brokerage plans start with a demo and an office pilot. Nothing in the Coming column is charged for before it is live.</p></div>
""", cls="tight"))
    s.append(S("rollout", """
<p class="eyebrow">How we would roll it out</p>
<h2>One office first. Then the rest, by office.</h2>
%s
""" % flow([
        ("1 · Week 1", "Discovery with the broker of record", "Lead sources, office structure, CRM and feed, advertising and compliance rules, what the console must show. Agreement and PropTx feed paperwork filed (one to three weeks).", ""),
        ("2 · Weeks 2–4", "Office pilot", "One team of three to five agents plus the office manager. 14-day trial seats, Outlook, calendars and numbers connected in an afternoon; we sit in for the first briefs. Measure speed to lead before and after.", ""),
        ("3 · Weeks 5–8", "Console scope and build", "Routing rules, review-queue policy, reporting and the FINTRAC checklist scoped from the pilot and quoted fixed. Brand kit, signatures and training sessions for the office.", "you"),
        ("4 · From week 9", "Roll out by office", "Brokerage plan for everyone, seats invited in waves, the console live for the broker, weekly check-ins. The first brokerages shape the console and get it first.", ""),
    ]), cls="tight"))
    s.append(slide_roadmap("brokerage")); s.append(slide_why("brokerage"))
    s.append(S("start", """
<p class="eyebrow">The ask</p>
<h1>One office. One pilot team.<br>We start this month.</h1>
<p class="lead">In four weeks the broker of record will have seen real briefs, real leads answered in minutes and real CMAs from the chat, on the brokerage brand. Then we scope the console together.</p>
<div class="cards" style="margin-top:40px">
<div><h3>Narges Shahsavarani</h3><p>Ottawa Ideal Homes · runs her team on NRG Agent · 613-263-4943</p></div>
<div><h3>Roozbeh · NRGTech</h3><p>builds it · info@nrgtech.ca</p></div>
<div><h3>See it</h3><p>nrgtech.ca/teams-and-brokerages · app.nrgtech.ca</p></div>
</div>
""", cls="teal"))
    return s

BROKERAGE_SECTIONS = {"s1": ("The broker’s problem, what NRG Agent is and how it thinks", "cover"),
                      "s2": ("A day for each agent and for the broker, the console, every workflow", "day"),
                      "s3": ("Connections, technology and AI, security, guardrails", "systems"),
                      "s4": ("Value, cost, the office back office, pricing, rollout and what is next", "value")}

# ------------------------------------------------------------------ write
FACES = {"inter": {"family": "Inter", "href": "https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap"},
         "jetbrains-mono": {"family": "JetBrains Mono", "href": "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&display=swap"}}

def write_deck(folder, title, slides, sections):
    root = os.path.join(OUT, folder)
    os.makedirs(os.path.join(root, "project", "slides"), exist_ok=True)
    order = [sid for sid, _ in slides]
    assert len(order) == len(set(order)), order
    for sid, html in slides:
        with open(os.path.join(root, "project", "slides", sid + ".html"), "w", encoding="utf-8") as f:
            f.write(html)
    index = {"v": 5, "createdOnFiles": {"v": 1, "at": NOW}, "lists": "css", "format": {"v": 1, "shared": ["project/deck.css"]},
             "title": title, "cover": "cover", "order": order,
             "sections": {k: {"description": d, "start": st} for k, (d, st) in sections.items()},
             "faces": FACES, "designSystems": []}
    for k, (d, st) in sections.items(): assert st in order, st
    with open(os.path.join(root, "project", "deck.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False)
    with open(os.path.join(root, "project", "deck.css"), "w", encoding="utf-8") as f:
        f.write(CSS.strip() + "\n")
    print(folder, len(order), "slides:", ", ".join(order))

write_deck("solo", "NRG Agent for Solo Agents · Sales Deck", solo_slides(BLOBS["solo"]), SOLO_SECTIONS)
write_deck("team", "NRG Agent for Teams · Sales Deck", team_slides(BLOBS["team"]), TEAM_SECTIONS)
write_deck("brokerage", "NRG Agent for Brokerages · Sales Deck", brokerage_slides(BLOBS["brokerage"]), BROKERAGE_SECTIONS)
