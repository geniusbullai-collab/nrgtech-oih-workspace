# Builds the thirteen-slide "NRG Agent Brokerage · Diagrams" deck from one source, with the shared deck-kit helpers.
# Only live features are shown as live. Brokerage (P5) console facts follow nrg-ai/src/b0_today.js as of 2026-12-04:
# owner / lead / member roles, teams, Office scope on Today, review queue from the deal record, audit log with CSV export.
import os, sys
ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(ROOT), "deck-kit"))
from decklib import *
import decklib
P = os.path.join(ROOT, "project")
decklib.FOOT = {"name": "NRG Agent Brokerage", "count": 13, "status": "Status 10 December 2026 · Live = in daily use at app.nrgtech.ca"}
slides = {}

# ---------- 1 · big picture ----------
src = [("The brokerage website", "Chat, Home Evaluation, forms"), ("Portal lead emails", "REALTOR.ca, Zillow, Point2"),
       ("Each agent’s Outlook + calendar", "Read every 5 minutes"), ("Texts on each agent’s number", "Clients text, the agent taps"),
       ("One MLS® feed for the office", "Search, sold comps, alerts, CMAs"), ("Follow Up Boss", "Contacts, occasions, consent")]
out = [("Replies and follow-ups", "From each agent’s Outlook, office signature"), ("Leads routed to teams", "By area, source, language, then the team’s rules"),
       ("CMAs and documents", "In the office brand: PDF, Word, PowerPoint"), ("Briefs and reports", "Agents 07:30 · leads and the broker Monday")]
b = chrome("1 · The big picture", "One assistant for every agent, one view for the office", "Each agent gets their own assistant. Team leads see their team. The broker of record sees the office, the review queue and the audit log.")
b += '<div class="hub" style="position:absolute;left:128px;top:318px;width:1664px;height:590px">\n<div class="col">' + "".join('<div class="box"><h3>%s</h3><p>%s</p></div>' % s for s in src) + '</div>\n'
b += '<div class="col arr">' + '<x-shape kind="arrow-right" class="arr t"></x-shape>'*6 + '</div>\n'
b += '<div class="centre">' + (MARK % (100, 100)) + '<h3>NRG Agent</h3><p class="mono">READS · ROUTES · DRAFTS · LOGS</p><p>One account per agent, one brokerage above them<br>Office facts and brand in every draft<br>Routing rules by team, then the team’s rules<br>Every send, hand-over and deal in the audit log</p><div class="pill"><p>Nothing leaves without a tap</p></div></div>\n'
b += '<div class="col arr">' + '<x-shape kind="arrow-right" class="arr k"></x-shape>'*4 + '</div>\n'
b += '<div class="col">' + "".join('<div class="box"><h3>%s</h3><p>%s</p></div>' % s for s in out) + '</div>\n</div>\n'
b += foot(1)
slides["picture"] = S("picture", b, notes="Left: what it reads, per agent and for the office. Middle: what it is. Right: what leaves, and only after a tap.")

# ---------- 2 · the loop ----------
b = chrome("2 · The operating principle", "Every message is a draft until an agent taps Send", "The same four steps run for a brief, a lead, a client’s text, a CMA or a seller report, for every agent in the office.")
steps = [("1 · TRIGGER", "Something happens", "A lead lands, a client texts, 07:30 arrives, a deal goes firm, a condition date nears"),
         ("2 · GATHER + DRAFT", "The AI reads first", "The client record, inbox, calendar, the office feed and the office facts. Then a draft"),
         ("3 · ONE TAP", "The agent decides", "Read, edit by typing or asking, then Send, Edit or Skip"),
         ("4 · SEND + LOG", "Out, and on the record", "From the agent’s Outlook or texting number; the client record and the audit log are updated")]
for i, (e, h, p) in enumerate(steps):
    b += pin(128 + i*431, 400, 370, '<p class="mono">%s</p><h3>%s</h3><p>%s</p>' % (e, h, p), cls="box step" + (" you" if i == 2 else ""))
wires = "".join(line(128 + i*431 + 372, 505, 128 + (i+1)*431 - 2, 505, INK) for i in range(3))
wires += poly([(1607, 640), (1607, 700), (313, 700), (313, 640)], TEAL)
b += svg(wires, "Four steps left to right, then a loop back to the first")
b += pin(760, 712, 400, '<p class="mono" style="text-align:center">…AND THE NEXT ONE</p>', cls="plain")
b += pin(128, 780, 1664, '<p><b>Autopilot is off by default</b> for every agent. Live exception, per agent, if they switch it on: the first reply to a new website lead between 21:00 and 08:00.<br>The broker sees every send in the audit log, by whom and when.</p>', cls="centre-note")
b += foot(2)
slides["loop"] = S("loop", b, notes="This answers “will the AI embarrass my brokerage?”. Nothing reaches a client without an agent’s tap, and every send is logged.")

# ---------- 3 · a day ----------
b = chrome("3 · A day at the brokerage", "Agent, team lead and broker, hour by hour", "Everything on this slide is live. Teal moments are the assistant working; indigo moments are a person deciding.")
moments = [("07:30", "Briefs land", "Each agent’s brief; each team lead’s Monday team brief; the broker’s Monday office report with every team side by side.", TEALB),
           ("08:02", "A lead lands", "Routed to a team by the office rules, to an agent by the team’s. Filed, first reply drafted, a push on the agent’s phone.", INDIGO),
           ("08:04", "One tap: Send", "From the agent’s own Outlook, with the brokerage signature. Logged in the audit log.", INDIGO),
           ("09:00", "Team Today", "The team lead sees their team only: not contacted, speed to lead, agents ranked by GCI, nudges with one tap.", TEALB),
           ("09:30", "Office Today", "The broker sees every team: teams at a glance, agents active, needs across the office, the compliance review queue.", INDIGO),
           ("09:40", "A CMA in a minute", "Any agent: “CMA for 42 Maple Crescent.” Sold comps from the office feed, a PDF in the office brand.", TEALB),
           ("21:00", "Evening wrap", "Each agent’s day: what moved, what waits tomorrow. Nothing went out without a tap.", TEALB)]
LINE_Y = 640
wires = '<line x1="128" y1="%d" x2="1792" y2="%d" stroke="#DFE3EA" stroke-width="4"/>' % (LINE_Y, LINE_Y)
boxes = ""
for i, (t, h, p, c) in enumerate(moments):
    x = 328 + i*224; above = i % 2 == 0; top = 330 if above else 700
    wires += '<line x1="%d" y1="%d" x2="%d" y2="%d" stroke="#DFE3EA" stroke-width="3"/>' % (x, (top+250) if above else LINE_Y, x, LINE_Y if above else top)
    wires += '<circle cx="%d" cy="%d" r="13" fill="%s" stroke="#F6F7F9" stroke-width="5"/>' % (x, LINE_Y, c)
    boxes += pin(x-150, top, 300, '<p class="mono time">%s</p><h3>%s</h3><p>%s</p>' % (t, h, p), cls="box mom")
b += svg(wires, "A timeline from 07:30 to 21:00 with seven moments") + boxes
b += foot(3)
slides["day"] = S("day", b)

# ---------- 4 · automations ----------
b = chrome("4 · Automations", "Work that runs by itself, for every agent", "A background worker runs every 5 minutes per agent. Each card says whether it is live today, rolling out, or planned.")
auto = [("live", "Inbox triage, every 5 minutes", "Each agent’s Outlook read, leads filed, client matters turned into to-dos"),
        ("live", "Leads routed to a team, then an agent", "Office rules by area, source, language; the team’s rules inside; 15-min hand-off"),
        ("live", "Listing alerts for every buyer", "The office feed checked against each buyer’s criteria; matches in the brief"),
        ("live", "Briefs and reports", "07:30 agent brief · 21:00 wrap · Monday team brief · Monday office report"),
        ("live", "Compliance review queue", "Conditional, firm and closed deals checked for missing records, every 5 minutes"),
        ("roll", "ShowingTime seller automations", "Feedback note, 48 h reminder, Monday seller report (shadow mode)"),
        ("coming", "Quiet-client nudges", "Drafted on the channel the client replies on, as soon as they go quiet"),
        ("coming", "Nurture sequences", "New matches to buyers, market updates, greetings ahead, newsletters"),
        ("coming", "Forms checklist in the queue", "FINTRAC, representation agreements, OREA forms, once the forms program lands")]
CH = {"live": '<span class="chip">Live</span>', "roll": '<span class="chip roll">Rolling out</span>', "coming": '<span class="chip coming">Coming</span>'}
b += '<div class="grid3" style="position:absolute;left:128px;top:300px;width:1664px">'
b += "".join('<div class="box auto"><p>%s</p><h3>%s</h3><p>%s</p></div>' % (CH[k], h, p) for k, h, p in auto)
b += '</div>\n' + foot(4)
slides["automations"] = S("automations", b, notes="Five of the nine run today. ShowingTime is live in shadow mode. The forms checklist waits for the forms program (SkySlope / DocuSign).")

# ---------- 5 · AI ----------
b = chrome("5 · AI-powered", "25 tools behind one chat box, for every agent", "Every answer starts with reading: the client record, the inbox, the calendar, the office feed and the office facts.")
cols = [("READS AND UNDERSTANDS", "Before it writes", ["Triages every email and text, spots portal leads", "Reads the lead’s language and drafts in it", "Pulls facts from the office library and the agent’s own", "Reads ShowingTime emails in place, never forwards them", "Live MLS® search and sold comparables from the office feed"], False),
        ("WRITES IN THE AGENT’S VOICE", "Drafts for one tap", ["Replies and follow-ups by email and text", "CMAs from live comps, revised by chat", "Letters, checklists, deal sheets, PowerPoint", "The office brand kit on everything, a team’s on top", "Listing descriptions, captions, newsletters (coming)"], True),
        ("DECIDES AND PLANS", "Judgement calls, logged", ["The one best first action in each brief", "Which team and agent a lead goes to", "Which deal is missing which record", "Showing routes, land transfer tax, mortgage estimates", "Remembers what each agent tells it, per client"], False)]
b += '<div class="cols4" style="position:absolute;left:128px;top:318px;width:1664px;height:470px">'
for i, (eb, h, items, g) in enumerate(cols):
    b += '<div class="colbox%s"><p class="mono eb">%s</p><h3>%s</h3><ul>%s</ul></div>' % (" g" if g else "", eb, h, "".join("<li>%s</li>" % it for it in items))
    if i < 2: b += '<x-shape kind="arrow-right" class="arr %s"></x-shape>' % ("g" if i == 1 else "t")
b += '</div>\n'
b += '<div class="guard" style="position:absolute;left:128px;top:808px;width:1664px"><div><h3>Claude Haiku 5.5</h3><p>The daily work, in a second</p></div><div><h3>Claude Sonnet 5.5</h3><p>Documents, CMAs, brand kits</p></div><div><h3>Learns from edits</h3><p>Coming: edits shape the next draft</p></div><div><h3>Voice</h3><p>Coming later; dictation works today</p></div></div>\n'
b += foot(5)
slides["ai"] = S("ai", b, notes="Tool count from the live tool list. Learning from edits and voice are planned, not built.")

# ---------- 6 · the app ----------
b = chrome("6 · Inside the app", "Five tabs for every agent. Office on top", "Installs from the browser on iPhone, Android and laptop. Email-code sign-in, no password. Pushes all day.")
tabs = [("Today", "<b>Needs you</b> ranked, schedule, pipeline, buyers, closings, GCI vs goal. Team leads get a <b>Team</b> switch; the broker gets <b>Office</b>."),
        ("Chat", "Plain English: comps, a CMA, a route, a letter, “reply to Emma’s email”. <b>25 tools</b> run behind the box."),
        ("Clients", "Consent status, notes, to-dos, occasions, texts and deals. Hand a client to a colleague with one tap; the record moves with them."),
        ("Documents", "CMAs, deal sheets, letters, checklists and guides as PDF, Word or PowerPoint in the office brand. Attach with a tap."),
        ("More · Team", "Members, roles and teams · routing rules · office facts and brand · goals and GCI · audit log and CSV exports (owner only).")]
b += '<div class="phone" style="position:absolute;left:128px;top:318px;width:245px"><img src="%s" alt="The Today tab of NRG Agent on a phone: tiles, Needs you, schedule" style="width:245px;height:530px;object-fit:contain"><p class="small">Today tab, sample data</p></div>\n' % PHONE
b += '<div class="calls" style="position:absolute;left:430px;top:318px;width:1362px">'
b += "".join('<div class="call"><div class="n"><p>%d</p></div><p><b>%s</b> · %s</p></div>' % (i+1, t, p) for i, (t, p) in enumerate(tabs))
b += '</div>\n' + foot(6)
slides["app"] = S("app", b, notes="If you can, open app.nrgtech.ca on your own phone here and flip through the five tabs.")

# ---------- 7 · under the hood ----------
b = chrome("7 · Under the hood", "It reads before it writes, and it keeps the record", "Built on Anthropic’s Claude and Cloudflare’s edge. One isolated account per brokerage, one seat per agent; client data never trains the models.")
cols = [("READS", "Connections", ["<b>Outlook</b> inbox and calendar per agent, <b>Google Calendar</b>", "<b>Texts</b> on each agent’s own number", "<b>One MLS® feed</b> for the office: search, comps, alerts", "<b>Website and portal leads</b>, Follow Up Boss"], False),
        ("THINKS", "Anthropic Claude", ["<b>Claude Haiku 5.5</b> for the daily work", "<b>Claude Sonnet 5.5</b> for documents and CMAs", "<b>25 tools</b> read before anything is written", "Canadian rules built in: CREA, RECO, CASL, PIPEDA"], True),
        ("REMEMBERS", "The office’s data", ["Clients with <b>consent status</b>, notes, to-dos, per agent", "Deals with their records; documents; office facts", "Teams, roles, routing rules, goals", "Yours alone; CSV exports by the owner"], False),
        ("WORKS", "Every 5 minutes", ["Syncs and triages every agent’s inbox", "Routes new leads, drafts the first reply", "Checks the feed for every buyer", "<b>07:30</b> briefs · <b>21:00</b> wraps · Monday reports"], False)]
b += '<div class="cols4" style="position:absolute;left:128px;top:318px;width:1664px;height:470px">'
for i, (eb, h, items, g) in enumerate(cols):
    b += '<div class="colbox%s"><p class="mono eb">%s</p><h3>%s</h3><ul>%s</ul></div>' % (" g" if g else "", eb, h, "".join("<li>%s</li>" % it for it in items))
    if i < 3: b += '<x-shape kind="arrow-right" class="arr %s"></x-shape>' % ("g" if i == 1 else "t")
b += '</div>\n'
b += '<div class="guard" style="position:absolute;left:128px;top:808px;width:1664px"><div><h3>Drafts, not sends</h3><p>Every send waits for an agent’s tap</p></div><div><h3>CASL built in</h3><p>Consent on every contact</p></div><div><h3>Audit log</h3><p>Sends, hand-overs, deals, exports, sign-ins</p></div><div><h3>Cost you can see</h3><p>Cap US$2 per agent per day</p></div></div>\n'
b += foot(7)
slides["hood"] = S("hood", b, notes="If asked which model: Haiku 5.5 by default, Sonnet 5.5 for documents.")

# ---------- 8 · the office layer ----------
b = chrome("8 · The office layer", "Agents, team leads and the broker of record", "15 seats included, up to 50. Every agent works in their own app; numbers and needs roll up to the team lead, then to the office.")
wires = line(960, 486, 960, 600, INK) + line(520, 600, 1400, 600, TEAL)
for i in range(3):
    wires += line(520 + i*440, 600, 520 + i*440, 640, TEAL)
b += svg(wires, "Three teams feed the broker’s Office Today; each team’s agents feed its lead")
b += pin(560, 300, 744, '<h3>The broker of record · Office Today</h3><p>Every team and agent: leads today, not contacted, needs across the office, <b>teams at a glance</b> with GCI pace, <b>agents active today</b>, the <b>compliance review queue</b>, the <b>audit log</b>.</p>', cls="box dark")
b += pin(128, 300, 340, '<h3>Office routing</h3><p>Rules send each lead to a <b>team</b>: by area, source, language. Seller inquiries to that team’s lead.</p>')
b += pin(1396, 300, 340, '<h3>Office facts + brand</h3><p>Brokerage, trust instructions, lawyer, clauses, signature: in <b>every</b> agent’s drafts.</p>')
b += pin(128, 490, 320, '<h3>Hand-overs</h3><p>A client moves to a colleague with one tap, record and drafts with them; logged.</p>')
b += pin(1416, 490, 320, '<h3>Owner only</h3><p>The audit log, CSV exports and plan seats belong to the broker of record.</p>')
for i, (name, lead, n) in enumerate([("Team Kanata", "Lead: Daniel", 5), ("Team Orléans", "Lead: Luc", 4), ("Team Westboro", "Lead: Amira", 5)]):
    b += pin(352 + i*440, 642, 280, '<h3>%s</h3><p>%s · %d agents<br><b>Team Today</b>: their team only · own rules · nudges, goals, Monday brief</p>' % (name, lead, n), cls="box soft")
b += lbl(990, 540, "numbers and needs roll up", INK)
b += pin(128, 884, 1664, '<p class="small" style="text-align:center">Each agent: their own assistant, inbox, signature and clients · roles: owner (the broker of record), lead, member</p>', cls="plain")
b += foot(8)
slides["office"] = S("office", b, notes="Sample team names. Roles live since 4 December 2026: owner (broker of record), lead, member; teams via groups. Multi-office is planned, not built.")

# ---------- 9 · review queue + audit log ----------
b = chrome("9 · Compliance, from the deal record", "The review queue and the audit log", "Every conditional, firm or closed deal is checked for its records. What is missing waits for the broker; what was done is in the log.")
wires = line(430, 470, 466, 470, TEAL) + line(770, 470, 806, 470, TEAL) + line(1110, 470, 1146, 470, INDIGOB)
wires += curve(1450, 450, 1470, 450, 1470, 380, 1486, 380, INK) + curve(1450, 490, 1470, 490, 1470, 560, 1486, 560, INK)
b += svg(wires, "Deal record, record check, queue on Office Today, then Review or Nudge")
b += fb(128, 372, "THE DEAL RECORD", "Conditional · firm · closed", "Each agent’s deals, with buyer, seller, price, dates, deposit, lawyer")
b += fb(468, 372, "EVERY 5 MINUTES", "Records checked", "Missing: Deposit, Lawyer, Legal description, PIN, Completion date, Irrevocable until, Buyer, Seller, Brokerage, RECO…", cls="box fb rule")
b += fb(808, 372, "OFFICE TODAY", "Review queue", "“3 missing records · 1 ready to approve”, per deal, team and agent", cls="box fb g")
b += fb(1148, 372, "THE BROKER", "Opens the item", "Or the deal itself", cls="box fb you", wdt=240)
b += fb(1488, 310, "ONE TAP", "Review", "Reviewed and off the queue; undo puts it back", cls="box fb dark")
b += fb(1488, 500, "ONE TAP", "Nudge the agent", "A push and a to-do on the agent’s phone, logged")
b += pin(128, 690, 1000, '<h3>The audit log · owner only</h3><p><b>Sends</b> · <b>hand-overs</b> · <b>deals</b> (updated, reviewed) · <b>routing</b> · <b>exports</b> · <b>sign-ins</b>, by whom and when. Filter by team or agent; <b>Export CSV</b> for the file (nrg-agent-audit-&lt;date&gt;.csv). The export itself is logged.</p>', cls="box dark")
b += pin(1168, 690, 624, '<h3>Not in the queue yet</h3><p><span class="chip coming">Coming</span> A forms checklist (FINTRAC, representation agreements, OREA forms) once the forms program lands. Until then the queue checks the deal record only.</p>')
b += foot(9)
slides["review"] = S("review", b, notes="Record labels from the live AG_REVIEW_LABELS list. Honest limit: no forms checklist yet.")

# ---------- 10 · one lead across the office ----------
b = chrome("10 · One lead, start to finish", "How a lead moves across the office", "A buyer fills in the form at 21:40. Office rules pick the team, the team’s rules pick the agent, and the broker can see every step.")
wires = line(430, 570, 466, 570, TEAL)
wires += curve(770, 550, 790, 550, 790, 400, 806, 400, TEAL) + line(770, 570, 806, 570, TEAL) + curve(770, 590, 790, 590, 790, 740, 806, 740, TEAL)
wires += curve(1110, 400, 1130, 400, 1130, 556, 1146, 556, INDIGOB) + line(1110, 570, 1146, 570, INDIGOB) + curve(1110, 740, 1130, 740, 1130, 584, 1146, 584, INDIGOB)
wires += line(1450, 570, 1486, 570, INK) + line(1638, 482, 1638, 446, INK) + line(1700, 660, 1700, 758, GREY, dash=True)
b += svg(wires, "A lead is filed, routed by office rules to one of three teams, drafted for an agent, sent with one tap, or moved after 15 minutes")
b += fb(128, 452, "21:40", "Lead arrives", "Website, portal, text or WhatsApp. Filed with consent and the listing.")
b += fb(468, 484, "+ SECONDS", "Office rules", "Top to bottom, first match wins a team", cls="box fb rule")
b += fb(808, 330, "KANATA, STITTSVILLE?", "Team Kanata · round robin")
b += fb(808, 500, "ORLÉANS, FRENCH?", "Team Orléans · round robin")
b += fb(808, 670, "OTHERWISE", "Team Westboro · the team’s rules")
b += fb(1148, 452, "+ 1 MIN · AI", "Reply drafted", "In that agent’s voice, with the office facts. A push on their phone.", cls="box fb g")
b += fb(1488, 484, "07:30 · AGENT", "One tap: Send", "Or edit by asking first", cls="box fb you")
b += fb(1488, 330, "THEN", "Handled · logged", cls="box fb dark")
b += fb(1148, 760, "NO REPLY IN 15 MINUTES?", "Next agent in the team, team lead told", "Draft moves with it; routing log and audit log keep it", wdt=640)
b += lbl(1652, 450, "sent", INK)
b += lbl(1714, 694, "no reply", GREY)
b += pin(128, 760, 640, '<p class="small">Routing Off keeps every lead with the broker. Seller inquiries go to the team lead. After-hours autopilot, if an agent switches it on, sends their first reply to a new website lead by itself between 21:00 and 08:00.</p>', cls="plain")
b += foot(10)
slides["lead"] = S("lead", b)

# ---------- 11 · team leads inside the brokerage ----------
b = chrome("11 · The team layer inside the office", "Each team lead sees their team. Only their team", "Team Today for the lead, Office Today for the broker. The same numbers, scoped by role.")
b += pin(128, 318, 800, '<p class="mono eb">TEAM LEAD · TEAM TODAY</p><h3>Their team, week, month or quarter</h3><ul><li><b>Speed to lead</b>, leads not handed over, new leads without a reply</li><li><b>Needs the team lead</b>: Reassign · Nudge · Draft review (30+ days without a price review)</li><li>Agents <b>ranked by GCI</b> against goals; showings; CSV</li><li>Team schedule, closings in 30 days, team GCI vs goal</li><li><b>Monday team brief</b> at 07:30, with the best first action</li><li>The team’s own routing rules and facts on top of the office’s</li></ul>', cls="box tall", h=392)
b += pin(992, 318, 800, '<p class="mono eb" style="color:#4A57C2">BROKER OF RECORD · OFFICE TODAY</p><h3>Every team, side by side</h3><ul><li><b>Teams at a glance</b>: leads, contacted within the hour, GCI pace per team</li><li><b>Agents active today</b> and who never signed in</li><li><b>Needs you</b> across the office; nudge any agent with one tap</li><li><b>Compliance review queue</b> from the deal record</li><li><b>Monday office report</b>: speed to lead, hand-overs, closings, office GCI</li><li><b>Audit log</b> and CSV exports, owner only</li></ul>', cls="box tall g", h=392)
b += svg(line(930, 518, 988, 518, INDIGOB), "The team view rolls up into the office view")
for i, (e, h, p) in enumerate([("STEP 1", "Invite the agents", "Email-code sign-in; each gets their own assistant"), ("STEP 2 · BROKER", "Make teams, name the leads", "Members, roles and teams in More › Team"), ("STEP 3", "Set the office rules", "Routing by team, office facts, brand, goals")]):
    b += fb(128 + i*566, 760, e, h, p, cls="box fb" + (" g" if i == 1 else ""), wdt=532)
b += svg("".join(line(660 + i*566, 831, 692 + i*566, 831, INDIGOB) for i in range(2)), "Three steps to set the office up")
b += foot(11)
slides["teams"] = S("teams", b, notes="Nothing changes for an agent until they are put in a team; then their lead’s Today gets the Team switch.")

# ---------- 12 · office brand + facts ----------
b = chrome("12 · Office brand and facts", "One brand, one set of facts, on everything that leaves", "Upload the brokerage’s booklet or let NRG Agent write one. From then on every agent’s email, text, document and draft carries it.")
b += pin(128, 318, 800, '<h3>The office kit</h3><ul><li>Name, tagline, colours, fonts, logo and mark</li><li>The office <b>voice</b>: how it writes, what it never says</li><li><b>Uploaded</b> as files, or <b>generated</b> by NRG Agent from a few answers</li><li>Office facts: brokerage, trust instructions, lawyer, clauses, sign-off</li><li>A team adds its own lender, clauses and facts on top</li></ul>', cls="box dark tall", h=352)
b += pin(992, 318, 800, '<h3>Where it shows up</h3><ul><li><span class="chip">Live</span> The brokerage signature on every agent’s email</li><li><span class="chip">Live</span> CMAs, letters, checklists, decks in the office brand</li><li><span class="chip">Live</span> Drafts in each agent’s voice with the office facts</li><li><span class="chip">Live</span> Answers in chat from the office’s own facts</li><li><span class="chip coming">Coming</span> Canva templates filled with the listing</li><li><span class="chip coming">Coming</span> Social posts and newsletters in the brand</li></ul>', cls="box tall", h=352)
b += svg(line(930, 518, 988, 518, TEAL) + "".join(line(660 + i*566, 816, 692 + i*566, 816, INDIGOB) for i in range(2)), "The booklet feeds every output; three steps to set it up")
for i, (e, h, p) in enumerate([("STEP 1", "Upload, or answer a few questions", "Logo, colours, fonts, voice, office facts"), ("STEP 2 · AI", "NRG Agent writes the kit", "Claude Sonnet drafts it, logos composed"), ("STEP 3", "Every agent’s draft carries it", "Review once in More › Brand; done")]):
    b += fb(128 + i*566, 745, e, h, p, cls="box fb" + (" g" if i == 1 else ""), wdt=532)
b += foot(12)
slides["brand"] = S("brand", b, notes="Brand kit, signature, documents and app icon are live since 10 November 2026. Canva and social are planned.")

# ---------- 13 · where it stands ----------
b = chrome("13 · Where it stands · 10 December 2026", "Use it tomorrow. Watch it grow every week")
live = ["Briefs, wraps, reminders, push, autopilot", "Leads filed, routed, first reply drafted", "Outlook triage, calendars, texting, WhatsApp in", "MLS® search, sold comps, CMAs, alerts: one feed", "Clients with CASL consent, hand-overs, FUB", "Office brand kit, signature, documents", "<b>Team:</b> Team Today, routing, GCI, Monday brief", "<b>Office:</b> Office Today, review queue, audit log"]
roll = ["ShowingTime seller automations (shadow mode)", "WhatsApp replies with approved templates", "Gmail sending (Google verification)", "Forms filled from the deal record"]
coming = ["Forms checklist in the review queue (FINTRAC, OREA)", "Multi-office brokerages", "Marketing module: social, GBP, Canva", "Newsletters via Mailchimp or Klaviyo", "Quiet-client nudges and sequences", "E-signature: DocuSign, SkySlope", "Autopilot ladder, learns from edits", "Voice, French"]
def ul(items): return "<ul>" + "".join("<li>%s</li>" % i for i in items) + "</ul>"
b += '<div class="stat3" style="position:absolute;left:128px;top:256px;width:1664px;height:490px"><div class="stat"><h3><span class="chip">Live</span> In daily use</h3>%s</div><div class="stat roll"><h3><span class="chip roll">Rolling out</span> Validating now</h3>%s</div><div class="stat coming"><h3><span class="chip coming">Coming</span> Planned, not built</h3>%s</div></div>\n' % (ul(live), ul(roll), ul(coming))
b += '<div class="plan" style="position:absolute;left:128px;top:770px;width:1664px"><div><h3>Brokerage $648/mo</h3><p>15 agents, one MLS® feed included ($499 + $149 feed)</p></div><div><h3>+$19.99 per seat</h3><p>Up to 50 agents; Pro features for every seat</p></div><div><h3>14-day trial</h3><p>CAD plus tax · no card · no setup fee · cancel monthly</p></div></div>\n'
b += foot(13)
slides["status"] = S("status", b, notes="Resist inventing hours saved; the 14-day trial is the measurement. Prices from offer_2027.json.")

order = ["picture", "loop", "day", "automations", "ai", "app", "hood", "office", "review", "lead", "teams", "brand", "status"]
sections = {"s1": {"description": "The big picture, the one-tap principle and a day at the brokerage", "start": "picture"},
            "s2": {"description": "Automations and AI: what runs by itself and what the chat can do", "start": "automations"},
            "s3": {"description": "Inside the app and under the hood", "start": "app"},
            "s4": {"description": "The office layer, compliance, one lead across the office, the team layer", "start": "office"},
            "s5": {"description": "Office brand and facts, and where it stands", "start": "brand"}}
write_deck(P, slides, order, "NRG Agent Brokerage · Diagrams", sections)
