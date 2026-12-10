# Builds the twelve-slide "NRG Agent Pro · Diagrams" deck (solo agent) from one source, with the shared deck-kit helpers.
# Only live features are shown as live; Assist vs Pro follows offer_2027 (Assist $49.99 without MLS data, Pro $128.99 with the feed).
import os, sys
ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(ROOT), "deck-kit"))
from decklib import *
import decklib
P = os.path.join(ROOT, "project")
decklib.FOOT = {"name": "NRG Agent Pro · solo agent", "count": 12, "status": "Status 10 December 2026 · Live = in daily use at app.nrgtech.ca"}
slides = {}

# ---------- 1 · big picture ----------
src = [("Your website", "Chat, Home Evaluation, forms"), ("Portal lead emails", "REALTOR.ca, Zillow, Point2"),
       ("Your Outlook inbox + calendar", "Read every 5 minutes"), ("Texts on your number", "Clients text, you tap to reply"),
       ("Your live MLS® feed (Pro)", "Search, sold comps, alerts"), ("Follow Up Boss", "Contacts, occasions, consent")]
out = [("Replies and follow-ups", "From your own Outlook, your signature"), ("Texts", "Consent checked first"),
       ("CMAs, letters, checklists", "PDF, Word or PowerPoint, in your brand"), ("Morning brief and alerts", "Your phone, 07:30 and all day")]
b = chrome("1 · The big picture", "One assistant in the middle of your day", "It reads what comes in, remembers every client, pulls live MLS® data and drafts. You read, edit and tap Send.")
b += '<div class="hub" style="position:absolute;left:128px;top:318px;width:1664px;height:590px">\n<div class="col">' + "".join('<div class="box"><h3>%s</h3><p>%s</p></div>' % s for s in src) + '</div>\n'
b += '<div class="col arr">' + '<x-shape kind="arrow-right" class="arr t"></x-shape>'*6 + '</div>\n'
b += '<div class="centre">' + (MARK % (100, 100)) + '<h3>NRG Agent</h3><p class="mono">READS · REMEMBERS · DRAFTS</p><p>Knows every client, note and deadline<br>Pulls live listings and sold comparables<br>Writes in your voice with your facts<br>Keeps your to-do list by itself</p><div class="pill"><p>Nothing leaves without a tap</p></div></div>\n'
b += '<div class="col arr">' + '<x-shape kind="arrow-right" class="arr k"></x-shape>'*4 + '</div>\n'
b += '<div class="col">' + "".join('<div class="box"><h3>%s</h3><p>%s</p></div>' % s for s in out) + '</div>\n</div>\n'
b += foot(1)
slides["picture"] = S("picture", b, notes="Left: what it reads. Middle: what it is. Right: what leaves, and only after a tap.")

# ---------- 2 · the loop ----------
b = chrome("2 · The operating principle", "Every message is a draft until you tap Send", "The same four steps run for a brief, a lead, a client’s text, a CMA or a listing alert.")
steps = [("1 · TRIGGER", "Something happens", "07:30 arrives, a lead lands, a client texts, a condition date nears"),
         ("2 · GATHER + DRAFT", "The AI reads first", "Your record, inbox, calendar, MLS® feed and facts. Then a draft"),
         ("3 · ONE TAP", "You decide", "Read, edit by typing or asking, then Send, Edit or Skip"),
         ("4 · SEND + LOG", "Out, and remembered", "From your Outlook or your texting number; the record is updated")]
for i, (e, h, p) in enumerate(steps):
    b += pin(128 + i*431, 400, 370, '<p class="mono">%s</p><h3>%s</h3><p>%s</p>' % (e, h, p), cls="box step" + (" you" if i == 2 else ""))
wires = "".join(line(128 + i*431 + 372, 505, 128 + (i+1)*431 - 2, 505, INK) for i in range(3))
wires += poly([(1607, 640), (1607, 700), (313, 700), (313, 640)], TEAL)
b += svg(wires, "Four steps left to right, then a loop back to the first")
b += pin(760, 712, 400, '<p class="mono" style="text-align:center">…AND THE NEXT ONE</p>', cls="plain")
b += pin(128, 780, 1664, '<p><b>Autopilot is off by default.</b> Live exception, if you switch it on: the first reply to a new website lead between 21:00 and 08:00.<br>Coming: a per-action ladder you set yourself: just does it · asks first · always asks · never.</p>', cls="centre-note")
b += foot(2)
slides["loop"] = S("loop", b, notes="This answers “will the AI embarrass me?”. Nothing reaches a client without a tap.")

# ---------- 3 · a day ----------
b = chrome("3 · A day with NRG Agent", "Your day, hour by hour", "Everything on this slide is live. Teal moments are the assistant working; indigo moments are you deciding.")
moments = [("07:30", "Morning brief", "Appointments, to-dos, clients waiting, drafts to approve, new listings for your buyers. Ends with the one best first action.", TEALB),
           ("09:10", "A lead lands", "Filed with consent and the listing, first reply drafted in your voice. One tap sends it from your Outlook.", INDIGO),
           ("11:00", "Inbox and texts", "Outlook triaged every 5 minutes. A client texts your number; “reply to Emma’s text” drafts the answer.", TEALB),
           ("13:00", "Live comps in the chat", "“Sold on Maple Crescent in 90 days?” Live MLS® data with sold prices, between showings.", TEALB),
           ("14:00", "A CMA in a minute", "“CMA for 42 Maple Crescent.” A branded PDF from sold and active comps; swap a comp by chat.", INDIGO),
           ("16:30", "Tomorrow’s route", "Showing order with drive times and a Maps link. Land transfer tax and mortgage estimates on request.", TEALB),
           ("21:00", "Evening wrap", "What moved, what waits tomorrow. Nothing went out without a tap.", TEALB)]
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
b = chrome("4 · Automations", "Work that runs by itself, around the clock", "A background worker runs every 5 minutes for you. Each card says whether it is live today, rolling out, or planned.")
auto = [("live", "Inbox triage, every 5 minutes", "Reads your Outlook, files leads, turns client matters into to-dos, flags what needs a reply"),
        ("live", "Lead filed in seconds", "Consent, the listing, a client record, a to-do, then a first reply drafted"),
        ("live", "Listing alerts for your buyers (Pro)", "Your feed checked for every buyer’s criteria; matches in the brief and on request"),
        ("live", "07:30 brief · 21:00 wrap", "Plus timed reminders, occasions from Follow Up Boss, overdue to-dos"),
        ("live", "After-hours autopilot", "First reply to a new website lead 21:00–08:00, if you switch it on"),
        ("roll", "ShowingTime seller automations", "Feedback note, 48 h reminder, Monday seller report (slide 10)"),
        ("coming", "Quiet-client nudges", "Drafted on the channel the client replies on, as soon as they go quiet"),
        ("coming", "Nurture sequences", "New matches to buyers, market updates, greetings ahead, newsletters"),
        ("coming", "Showing booking", "Propose times, confirm with the client, BrokerBay / ShowingTime requests")]
CH = {"live": '<span class="chip">Live</span>', "roll": '<span class="chip roll">Rolling out</span>', "coming": '<span class="chip coming">Coming</span>'}
b += '<div class="grid3" style="position:absolute;left:128px;top:300px;width:1664px">'
b += "".join('<div class="box auto"><p>%s</p><h3>%s</h3><p>%s</p></div>' % (CH[k], h, p) for k, h, p in auto)
b += '</div>\n' + foot(4)
slides["automations"] = S("automations", b, notes="Five of the nine run today. ShowingTime is live in shadow mode. The three planned ones are in the roadmap, not built.")

# ---------- 5 · AI ----------
b = chrome("5 · AI-powered", "25 tools behind one chat box", "Every answer starts with reading: your record, your inbox, your calendar, your MLS® feed and your facts.")
cols = [("READS AND UNDERSTANDS", "Before it writes", ["Triages every email and text, spots portal leads", "Reads the lead’s language and drafts in it", "Pulls facts from documents in your library", "Reads ShowingTime emails in place, never forwards them", "Live MLS® search and sold comparables (Pro)"], False),
        ("WRITES IN YOUR VOICE", "Drafts for one tap", ["Replies and follow-ups by email and text", "CMAs from live comps, revised by chat (Pro)", "Letters, checklists, deal sheets, PowerPoint", "A brand kit from a few answers, or your uploads", "Listing descriptions, captions, newsletters (coming)"], True),
        ("DECIDES AND PLANS", "Judgement calls, logged", ["The one best first action in each brief", "Showing routes with drive times", "Land transfer tax and mortgage estimates", "Which to-do is overdue, and what to do about it", "Remembers what you tell it, per client"], False)]
b += '<div class="cols4" style="position:absolute;left:128px;top:318px;width:1664px;height:470px">'
for i, (eb, h, items, g) in enumerate(cols):
    b += '<div class="colbox%s"><p class="mono eb">%s</p><h3>%s</h3><ul>%s</ul></div>' % (" g" if g else "", eb, h, "".join("<li>%s</li>" % it for it in items))
    if i < 2: b += '<x-shape kind="arrow-right" class="arr %s"></x-shape>' % ("g" if i == 1 else "t")
b += '</div>\n'
b += '<div class="guard" style="position:absolute;left:128px;top:808px;width:1664px"><div><h3>Claude Haiku 5.5</h3><p>The daily work, in a second</p></div><div><h3>Claude Sonnet 5.5</h3><p>Documents, CMAs, brand kits</p></div><div><h3>Learns from edits</h3><p>Coming: your edits shape the next draft</p></div><div><h3>Voice</h3><p>Coming later; dictation works today</p></div></div>\n'
b += foot(5)
slides["ai"] = S("ai", b, notes="Tool count from the live tool list. Learning from edits and voice are planned, not built.")

# ---------- 6 · the app ----------
b = chrome("6 · Inside the app", "Five tabs. Your whole day fits in a pocket", "Installs from the browser on iPhone, Android and laptop. Email-code sign-in, no password. Pushes all day.")
tabs = [("Today", "<b>Needs you</b> ranked, schedule, pipeline, buyers, closings, your GCI vs goal. The day in one screen."),
        ("Chat", "Plain English: comps, a CMA, a route, a letter, “reply to Emma’s email”. <b>25 tools</b> run behind the box."),
        ("Clients", "Consent status, notes, to-dos, occasions, texts and deals. Everything you ever told it about them."),
        ("Documents", "CMAs, deal sheets, letters, checklists and guides as PDF, Word or PowerPoint in your brand. Attach with a tap."),
        ("More", "Connections (Outlook, Google Calendar, Follow Up Boss, your feed) · brand kit and signature · texting number · your facts.")]
b += '<div class="phone" style="position:absolute;left:128px;top:318px;width:245px"><img src="%s" alt="The Today tab of NRG Agent on a phone: tiles, Needs you, schedule" style="width:245px;height:530px;object-fit:contain"><p class="small">Today tab, sample data</p></div>\n' % PHONE
b += '<div class="calls" style="position:absolute;left:430px;top:318px;width:1362px">'
b += "".join('<div class="call"><div class="n"><p>%d</p></div><p><b>%s</b> · %s</p></div>' % (i+1, t, p) for i, (t, p) in enumerate(tabs))
b += '</div>\n' + foot(6)
slides["app"] = S("app", b, notes="If you can, open app.nrgtech.ca on your own phone here and flip through the five tabs.")

# ---------- 7 · under the hood ----------
b = chrome("7 · Under the hood", "It reads before it writes, and it remembers", "Built on Anthropic’s Claude and Cloudflare’s edge. One isolated account per agent; your client data never trains the models.")
cols = [("READS", "Connections", ["<b>Outlook</b> inbox and calendar, <b>Google Calendar</b>", "<b>Texts</b> on your own number", "<b>Live MLS® feed</b> (Pro): search, comps, alerts", "<b>Website and portal leads</b>, Follow Up Boss"], False),
        ("THINKS", "Anthropic Claude", ["<b>Claude Haiku 5.5</b> for the daily work", "<b>Claude Sonnet 5.5</b> for documents and CMAs", "<b>25 tools</b> read before anything is written", "Canadian rules built in: CREA, RECO, CASL, PIPEDA"], True),
        ("REMEMBERS", "Your data", ["Clients with <b>consent status</b>, notes, to-dos", "Deals, documents, what you told it to remember", "Your facts: brokerage, lawyer, lender, clauses", "Yours alone; export any time"], False),
        ("WORKS", "Every 5 minutes", ["Syncs and triages your inbox", "Files new leads, drafts the first reply", "Checks your feed for your buyers", "<b>07:30</b> brief · <b>21:00</b> wrap · reminders"], False)]
b += '<div class="cols4" style="position:absolute;left:128px;top:318px;width:1664px;height:470px">'
for i, (eb, h, items, g) in enumerate(cols):
    b += '<div class="colbox%s"><p class="mono eb">%s</p><h3>%s</h3><ul>%s</ul></div>' % (" g" if g else "", eb, h, "".join("<li>%s</li>" % it for it in items))
    if i < 3: b += '<x-shape kind="arrow-right" class="arr %s"></x-shape>' % ("g" if i == 1 else "t")
b += '</div>\n'
b += '<div class="guard" style="position:absolute;left:128px;top:808px;width:1664px"><div><h3>Drafts, not sends</h3><p>Every send waits for your tap</p></div><div><h3>CASL built in</h3><p>Consent on every contact</p></div><div><h3>Logged and honest</h3><p>What was sent, when, kept</p></div><div><h3>Cost you can see</h3><p>Cap US$2 per agent per day</p></div></div>\n'
b += foot(7)
slides["hood"] = S("hood", b, notes="If asked which model: Haiku 5.5 by default, Sonnet 5.5 for documents.")

# ---------- 8 · Assist vs Pro (the MLS feed) ----------
b = chrome("8 · Assist or Pro", "Pro adds your own MLS® feed. Everything else is in both", "Assist works without MLS® data. Pro connects your board’s feed through your own VOW or IDX agreement and unlocks the four data features.")
b += pin(128, 318, 800, '<p class="mono eb">ASSIST · $49.99 / MONTH</p><h3>The assistant, without MLS® data</h3><ul><li>Leads from your site and lead emails, first reply drafted</li><li>Outlook inbox triage and calendar, every 5 minutes</li><li>Emails and texts in your voice, sent with one tap</li><li>Morning brief, evening wrap, to-dos, reminders</li><li>Documents, brand kit, signature, Follow Up Boss</li><li>Showing routes, land transfer tax, mortgage estimates</li></ul>', cls="box tall", h=392)
b += pin(992, 318, 800, '<p class="mono eb" style="color:#4A57C2">PRO · $128.99 / MONTH · ASSIST + YOUR FEED</p><h3>Four things only the feed can do</h3><ul><li><b>Live MLS® search</b> in the chat: any area, any filter, right now</li><li><b>Sold comparables</b> with sold prices, where your board’s feed provides them</li><li><b>CMA reports</b> in minutes: branded PDF, Word or PowerPoint, comps swapped by chat</li><li><b>New-listing alerts</b> matched to each buyer’s criteria, in the brief</li><li>Listing facts in every lead reply and seller update</li></ul>', cls="box tall g", h=392)
b += svg(line(930, 518, 988, 518, INDIGOB), "Assist plus the feed makes Pro")
for i, (e, h, p) in enumerate([("STEP 1", "Sign your board’s VOW / IDX form", "We send it filled; your board approves the feed"), ("STEP 2 · NRGTECH", "We connect the feed", "Search, sold data and alerts switch on in the same account"), ("STEP 3", "Ask in plain English", "“What sold near 42 Maple in 90 days?”")]):
    b += fb(128 + i*566, 760, e, h, p, cls="box fb" + (" g" if i == 1 else ""), wdt=532)
b += svg("".join(line(660 + i*566, 831, 692 + i*566, 831, INDIGOB) for i in range(2)), "Three steps to the feed")
b += foot(8)
slides["mls"] = S("mls", b, notes="Prices CAD plus tax, from offer_2027. Sold data depends on the board: OREB provides it through the VOW feed.")

# ---------- 9 · branded communications ----------
b = chrome("9 · Branded communications", "Your brand booklet, on everything that leaves", "Upload your booklet or let NRG Agent write one. From then on every email, text, document and draft carries it.")
b += pin(128, 318, 800, '<h3>The brand kit is the booklet</h3><ul><li>Name, tagline, colours, fonts, logo and mark</li><li>Your <b>voice</b>: how you write, what you never say</li><li><b>Uploaded</b> as files, or <b>generated</b> by NRG Agent from a few answers</li><li>Your facts: brokerage, lawyer, lender, clauses, sign-off</li><li>Logos composed for profile, cover and the app icon</li></ul>', cls="box dark tall", h=352)
b += pin(992, 318, 800, '<h3>Where it shows up</h3><ul><li><span class="chip">Live</span> Signature on every email</li><li><span class="chip">Live</span> CMAs, letters, checklists, decks in your brand</li><li><span class="chip">Live</span> Drafts in your voice with your facts</li><li><span class="chip">Live</span> Your own app icon on your phone</li><li><span class="chip coming">Coming</span> Canva templates filled with the listing</li><li><span class="chip coming">Coming</span> Social posts and newsletters in your brand</li></ul>', cls="box tall", h=352)
b += svg(line(930, 518, 988, 518, TEAL) + "".join(line(660 + i*566, 816, 692 + i*566, 816, INDIGOB) for i in range(2)), "The booklet feeds every output; three steps to set it up")
for i, (e, h, p) in enumerate([("STEP 1", "Upload, or answer a few questions", "Logo, colours, fonts, voice, your facts"), ("STEP 2 · AI", "NRG Agent writes the kit", "Claude Sonnet drafts it, logos composed"), ("STEP 3", "Every draft carries it", "Review once in More › Brand; done")]):
    b += fb(128 + i*566, 745, e, h, p, cls="box fb" + (" g" if i == 1 else ""), wdt=532)
b += foot(9)
slides["brand"] = S("brand", b, notes="Brand kit, signature, documents and app icon are live since 10 November 2026. Canva and social are planned.")

# ---------- 10 · ShowingTime ----------
b = chrome("10 · Seller automations", "ShowingTime, from showing to seller report, by itself", "Live now in shadow mode on the first listings. The goal is full automation, one approval step at a time.")
st = [("SHOWINGTIME EMAIL", "Showing confirmed", "Read in place in your inbox; never forwarded"),
      ("+ 2 HOURS · AI", "Feedback note", "A short personal note to the seller, skipped once feedback arrives"),
      ("+ 48 HOURS", "Reminder", "One nudge if no feedback or reply came back"),
      ("MONDAY 07:00", "Seller report", "The week’s showings, feedback, agent and brokerage, market context"),
      ("ONE TAP", "Sent to the seller", "From your Outlook; every send logged")]
for i, (e, h, p) in enumerate(st):
    b += fb(128 + i*340, 330, e, h, p, cls="box fb" + (" you" if i == 4 else ""))
b += svg("".join(line(428 + i*340, 440, 466 + i*340, 440, TEAL) for i in range(4)), "Five steps from the confirmation email to the sent report")
lad = [("NOW · ROLLING OUT", "Shadow mode", "Drafts are made and checked; nothing goes to a seller yet"),
       ("NEXT", "Live drafts", "You see each note and report and tap Send"),
       ("THEN", "Full automation", "Per seller, you switch a step to “send by itself”")]
for i, (e, h, p) in enumerate(lad):
    b += fb(128 + i*566, 650, e, h, p, cls="box fb" + (" g" if i == 2 else ""), wdt=532)
b += svg("".join(line(660 + i*566, 740, 692 + i*566, 740, INDIGOB) for i in range(2)), "Three stages toward full automation")
b += foot(10)
slides["showings"] = S("showings", b, notes="Built 30 November 2026; shadow mode until the first real ShowingTime email. English only in v1.")

# ---------- 11 · one lead ----------
b = chrome("11 · One lead, start to finish", "From the form to a handled lead, with one tap from you", "A buyer asks about a listing at 21:40. What happens before you wake up, and what you do at 07:30.")
wires = line(430, 570, 466, 570, TEAL) + line(770, 570, 806, 570, TEAL) + line(1110, 570, 1146, 570, INDIGOB) + line(1450, 570, 1486, 570, INK) + line(1638, 482, 1638, 446, INK)
wires += curve(1110, 740, 1130, 740, 1130, 584, 1146, 584, GREY, dash=True)
b += svg(wires, "A lead is filed, matched, drafted, then sent with one tap; after-hours autopilot can send it by itself")
b += fb(128, 452, "21:40", "Lead arrives", "Website, portal email or text. Filed with consent and the listing.")
b += fb(468, 452, "+ SECONDS", "Client + to-do", "Record created or matched, a to-do for today, Follow Up Boss updated", cls="box fb rule")
b += fb(808, 452, "+ 1 MIN · AI", "Reply drafted", "In your voice, with your facts and the listing. A push on your phone.", cls="box fb g")
b += fb(1148, 484, "07:30 · YOU", "One tap: Send", "Or edit by asking first", cls="box fb you")
b += fb(1488, 484, "THEN", "Handled", "Contacted, to-do done, follow-up date set", cls="box fb dark")
b += fb(808, 740, "21:00–08:00 · IF YOU SWITCH IT ON", "After-hours autopilot", "The first reply to a new website lead goes out by itself; you see it in the brief", wdt=640)
b += lbl(1652, 450, "sent", INK)
b += pin(128, 760, 640, '<p class="small">Every other message waits for your tap. The morning brief lists the lead, the draft and the one best first action.</p>', cls="plain")
b += foot(11)
slides["lead"] = S("lead", b)

# ---------- 12 · where it stands ----------
b = chrome("12 · Where it stands · 10 December 2026", "Use it tomorrow. Watch it grow every week")
live = ["Brief, wrap, reminders, push, after-hours autopilot", "Leads filed, first reply drafted, one tap to send", "Outlook triage, calendars, texting", "Live MLS® search, sold comps, CMAs, alerts (Pro)", "Clients with CASL consent, FUB and Mailchimp", "Brand kit, signature, documents in your brand", "Routes, land transfer tax, mortgage estimates", "Memory: what you tell it, per client"]
roll = ["ShowingTime seller automations (shadow mode)", "WhatsApp replies with approved templates", "Gmail sending (Google verification)", "Forms filled from the deal record"]
coming = ["Marketing module: social, GBP, Canva", "Newsletters via Mailchimp or Klaviyo", "Quiet-client nudges and sequences", "Showing booking and the day’s route", "E-signature: DocuSign, SkySlope", "Deals pipeline with reminders", "Autopilot ladder, learns from edits", "Voice, French"]
def ul(items): return "<ul>" + "".join("<li>%s</li>" % i for i in items) + "</ul>"
b += '<div class="stat3" style="position:absolute;left:128px;top:256px;width:1664px;height:490px"><div class="stat"><h3><span class="chip">Live</span> In daily use</h3>%s</div><div class="stat roll"><h3><span class="chip roll">Rolling out</span> Validating now</h3>%s</div><div class="stat coming"><h3><span class="chip coming">Coming</span> Planned, not built</h3>%s</div></div>\n' % (ul(live), ul(roll), ul(coming))
b += '<div class="plan" style="position:absolute;left:128px;top:770px;width:1664px"><div><h3>Assist $49.99/mo</h3><p>The assistant without MLS® data</p></div><div><h3>Pro $128.99/mo</h3><p>Assist plus your own MLS® feed: search, sold comps, CMAs, alerts</p></div><div><h3>14-day trial</h3><p>CAD plus tax · no card · no setup fee · cancel monthly</p></div></div>\n'
b += foot(12)
slides["status"] = S("status", b, notes="Resist inventing hours saved; the 14-day trial is the measurement. Prices from offer_2027.json.")

order = ["picture", "loop", "day", "automations", "ai", "app", "hood", "mls", "brand", "showings", "lead", "status"]
sections = {"s1": {"description": "The big picture, the one-tap principle and a day with the assistant", "start": "picture"},
            "s2": {"description": "Automations and AI: what runs by itself and what the chat can do", "start": "automations"},
            "s3": {"description": "Inside the app and under the hood", "start": "app"},
            "s4": {"description": "Assist or Pro, your brand, and ShowingTime seller automations", "start": "mls"},
            "s5": {"description": "One lead start to finish, and where it stands", "start": "lead"}}
write_deck(P, slides, order, "NRG Agent Pro · Diagrams", sections)
