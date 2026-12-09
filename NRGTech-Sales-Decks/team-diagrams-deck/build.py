# Builds the eight-slide "NRG Agent for Teams · Diagrams" deck (Slides artifact type) from one source.
# Slides format: 1920x1080, 128px margins (content 128..1792 x 128..920), text never under 24px.
import json, math, os
ROOT = os.path.dirname(os.path.abspath(__file__))
P = os.path.join(ROOT, "project")
LOCKUP = "/_blob/893c538405cf0d528c47465f85f681e0"
PHONE = "/_blob/6f35099f6d071b93a27884d6c7a1bbee"
TEAL, TEALB, INK, INDIGO, INDIGOB, GREY = "#1F7D90", "#4FA7B8", "#13131A", "#4A57C2", "#6B79D6", "#9AA0AD"

def w(path, s):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w").write(s)

def head(x, y, ang, color, size=12):
    a = math.radians(ang)
    p1 = (x, y)
    p2 = (x - size*math.cos(a) + size*0.55*math.sin(a), y - size*math.sin(a) - size*0.55*math.cos(a))
    p3 = (x - size*math.cos(a) - size*0.55*math.sin(a), y - size*math.sin(a) + size*0.55*math.cos(a))
    return '<polygon points="%.1f,%.1f %.1f,%.1f %.1f,%.1f" fill="%s"/>' % (p1+p2+p3+(color,))
def line(x1, y1, x2, y2, color, dash=False, width=3):
    ang = math.degrees(math.atan2(y2-y1, x2-x1))
    d = ' stroke-dasharray="9 8"' if dash else ''
    return '<line x1="%d" y1="%d" x2="%d" y2="%d" stroke="%s" stroke-width="%d"%s/>' % (x1, y1, x2, y2, color, width, d) + head(x2, y2, ang, color)
def curve(x1, y1, cx1, cy1, cx2, cy2, x2, y2, color, dash=False, width=3):
    ang = math.degrees(math.atan2(y2-cy2, x2-cx2))
    d = ' stroke-dasharray="9 8"' if dash else ''
    return '<path d="M%d %dC%d %d,%d %d,%d %d" fill="none" stroke="%s" stroke-width="%d"%s/>' % (x1, y1, cx1, cy1, cx2, cy2, x2, y2, color, width, d) + head(x2, y2, ang, color)
def poly(points, color, dash=False, width=3):
    (x1, y1), (x2, y2) = points[-2], points[-1]
    ang = math.degrees(math.atan2(y2-y1, x2-x1))
    d = ' stroke-dasharray="9 8"' if dash else ''
    return '<polyline points="%s" fill="none" stroke="%s" stroke-width="%d" stroke-linejoin="round"%s/>' % (" ".join("%d,%d" % p for p in points), color, width, d) + head(x2, y2, ang, color)
def svg(body, label):
    return '<svg aria-label="%s" style="position:absolute;left:0;top:0;width:1920px;height:1080px" viewBox="0 0 1920 1080">%s</svg>\n' % (label, body)

MARK = '<svg aria-label="NRGTech mark" viewBox="0 0 64 64" style="width:%dpx;height:%dpx"><line x1="18" y1="16" x2="48" y2="22" stroke="#7C8CE0" stroke-width="2.5"/><line x1="48" y1="22" x2="28" y2="50" stroke="#4FA7B8" stroke-width="2.5"/><line x1="28" y1="50" x2="18" y2="16" stroke="#4FA7B8" stroke-width="2.5"/><circle cx="18" cy="16" r="6" fill="#4FA7B8"/><circle cx="48" cy="22" r="6.5" fill="#7C8CE0"/><circle cx="28" cy="50" r="6" fill="#4FA7B8"/></svg>'

def chrome(eyebrow, title, lede=None):
    s = '<img src="%s" alt="NRGTech" class="brand">\n<p class="eyebrow">%s</p>\n<h2>%s</h2>\n' % (LOCKUP, eyebrow, title)
    if lede: s += '<p class="lede">%s</p>\n' % lede
    return s
def foot(n):
    return '<div class="foot"><p>NRGTech · NRG Agent for Teams · %d / 13</p><p>Status 9 December 2026 · Live = in daily use at app.nrgtech.ca</p></div>\n' % n
def S(sid, body, cls="", notes=""):
    a = ("<aside>%s</aside>\n" % notes) if notes else ""
    return '<section id="%s" class="%s" data-transition="fade">\n%s%s</section>\n' % (sid, cls, body, a)
def pin(x, y, wdt, inner, cls="box", h=None):
    hh = ("height:%dpx;" % h) if h else ""
    return '<div class="%s" style="position:absolute;left:%dpx;top:%dpx;width:%dpx;%s">%s</div>\n' % (cls, x, y, wdt, hh, inner)
def lbl(x, y, text, color=GREY):
    return '<p class="lbl" style="position:absolute;left:%dpx;top:%dpx;color:%s">%s</p>\n' % (x, y, color, text)

def fb(x, y, i, h, p=None, cls="box fb", wdt=300):
    inner = '<p class="mono eb">%s</p><h3>%s</h3>' % (i, h) + ('<p>%s</p>' % p if p else '')
    return pin(x, y, wdt, inner, cls=cls)

slides = {}

# ---------- 1 · big picture ----------
src = [("Team website", "Chat, Home Evaluation, forms"), ("Portal lead emails", "REALTOR.ca, Zillow, Point2"),
       ("Outlook inbox + calendar", "Each agent’s own, every 5 min"), ("Texts and WhatsApp", "On the team’s business number"),
       ("Live MLS® feed (Pro)", "Search, sold comps, alerts"), ("Follow Up Boss", "Contacts, occasions, consent")]
out = [("Replies and follow-ups", "From the agent’s own Outlook"), ("Texts and WhatsApp", "Consent checked first"),
       ("CMAs, letters, checklists", "PDF, Word or PowerPoint"), ("Morning brief and alerts", "Every phone, 07:30 and all day")]
b = chrome("1 · The big picture", "One assistant in the middle of every agent’s day", "It reads what comes in, remembers every client, pulls live MLS® data and drafts. The agent reads, edits and taps Send.")
b += '<div class="hub" style="position:absolute;left:128px;top:318px;width:1664px;height:590px">\n<div class="col">' + "".join('<div class="box"><h3>%s</h3><p>%s</p></div>' % s for s in src) + '</div>\n'
b += '<div class="col arr">' + '<x-shape kind="arrow-right" class="arr t"></x-shape>'*6 + '</div>\n'
b += '<div class="centre">' + (MARK % (100, 100)) + '<h3>NRG Agent</h3><p class="mono">READS · REMEMBERS · DRAFTS</p><p>Knows every client, note and deadline<br>Pulls live listings and sold comparables<br>Writes in the agent’s voice and the team brand<br>Follows the team’s routing rules</p><div class="pill"><p>Nothing leaves without a tap</p></div></div>\n'
b += '<div class="col arr">' + '<x-shape kind="arrow-right" class="arr k"></x-shape>'*4 + '</div>\n'
b += '<div class="col">' + "".join('<div class="box"><h3>%s</h3><p>%s</p></div>' % s for s in out) + '</div>\n</div>\n'
b += foot(1)
slides["picture"] = S("picture", b, notes="Left: what it reads. Middle: what it is. Right: what leaves, and only after a tap. Live for Ottawa Ideal Homes since November 2026.")

# ---------- 2 · the loop ----------
b = chrome("2 · The operating principle", "Every message is a draft until the agent taps Send", "The same four steps run for a brief, a lead, a client’s text, a CMA or a seller update.")
steps = [("1 · TRIGGER", "Something happens", "07:30 arrives, a lead lands, a client texts, a condition date nears"),
         ("2 · GATHER + DRAFT", "The AI reads first", "Record, inbox, calendar, MLS® feed, team facts. Then a draft"),
         ("3 · ONE TAP", "The agent decides", "Read, edit by typing or asking, then Send, Edit or Skip"),
         ("4 · SEND + LOG", "Out, and remembered", "From the agent’s Outlook or the team number; record updated")]
for i, (e, h, p) in enumerate(steps):
    x = 128 + i*431
    b += pin(x, 400, 370, '<p class="mono">%s</p><h3>%s</h3><p>%s</p>' % (e, h, p), cls="box step" + (" you" if i == 2 else ""))
wires = "".join(line(128 + i*431 + 372, 505, 128 + (i+1)*431 - 2, 505, INK) for i in range(3))
wires += poly([(1607, 640), (1607, 700), (313, 700), (313, 640)], TEAL)
b += svg(wires, "Four steps left to right, then a loop back to the first")
b += pin(760, 712, 400, '<p class="mono" style="text-align:center">…AND THE NEXT ONE</p>', cls="plain")
b += pin(128, 780, 1664, '<p><b>Autopilot is off by default.</b> Live exception, if switched on: the first reply to a new website lead between 21:00 and 08:00.<br>Coming: a per-action ladder you set yourself: just does it · asks first · always asks · never.</p>', cls="centre-note")
b += foot(2)
slides["loop"] = S("loop", b, notes="This answers “will the AI embarrass me?”. Nothing reaches a client without a tap; the one autopilot exception is opt-in and narrow.")

# ---------- 3 · a day ----------
b = chrome("3 · A day with NRG Agent", "Each agent’s day, hour by hour", "Everything on this slide is live. Teal moments are the assistant working; indigo moments are the agent deciding.")
moments = [("07:30", "Morning brief", "Appointments, to-dos, clients waiting, drafts to approve, new listings for buyers. Ends with the one best first action.", TEALB),
           ("09:10", "A lead lands", "Filed with consent and the listing, routed to the right agent, first reply drafted. One tap sends it.", INDIGO),
           ("11:00", "Inbox and texts", "Outlook triaged every 5 minutes. A client texts the team number; “reply to Priya’s text” drafts the answer.", TEALB),
           ("13:00", "Live comps in the chat", "“Sold on Maple Crescent in 90 days?” Live MLS® data with sold prices, between showings.", TEALB),
           ("14:00", "A CMA in a minute", "“CMA for 12 Sample Crescent.” A branded PDF from sold and active comps; swap a comp by chat.", INDIGO),
           ("16:30", "Tomorrow’s route", "Showing order with drive times and a Maps link. Land transfer tax and mortgage estimates on request.", TEALB),
           ("21:00", "Evening wrap", "What moved, what waits tomorrow. Nothing went out without a tap.", TEALB)]
LINE_Y = 640
wires = '<line x1="128" y1="%d" x2="1792" y2="%d" stroke="#DFE3EA" stroke-width="4"/>' % (LINE_Y, LINE_Y)
boxes = ""
for i, (t, h, p, c) in enumerate(moments):
    x = 328 + i*224
    above = i % 2 == 0
    top = 330 if above else 700
    wires += '<line x1="%d" y1="%d" x2="%d" y2="%d" stroke="#DFE3EA" stroke-width="3"/>' % (x, (top+250) if above else LINE_Y, x, LINE_Y if above else top)
    wires += '<circle cx="%d" cy="%d" r="13" fill="%s" stroke="#F6F7F9" stroke-width="5"/>' % (x, LINE_Y, c)
    boxes += pin(x-150, top, 300, '<p class="mono time">%s</p><h3>%s</h3><p>%s</p>' % (t, h, p), cls="box mom")
b += svg(wires, "A timeline from 07:30 to 21:00 with seven moments") + boxes
b += foot(3)
slides["day"] = S("day", b)


# ---------- A · automations ----------
b = chrome("4 · Automations", "Work that runs by itself, around the clock", "A background worker runs every 5 minutes for every agent. Each card says whether it is live today, rolling out, or planned.")
auto = [("live", "Inbox triage, every 5 minutes", "Reads each agent’s Outlook, files leads, flags what needs a reply"),
        ("live", "Lead filed and routed in seconds", "Consent, the listing, the routing rule, then a first reply drafted"),
        ("live", "15-minute hand-off", "No reply: next agent, team lead alerted, every move in the routing log"),
        ("live", "07:30 brief · 21:00 wrap", "Plus timed reminders, listing alerts for buyers, the Monday team brief"),
        ("live", "After-hours autopilot", "First reply to a new website lead 21:00–08:00, if the team switches it on"),
        ("roll", "ShowingTime seller automations", "Feedback note, 48 h reminder, Monday seller report (slide 9)"),
        ("coming", "Quiet-client nudges", "Drafted on the channel the client replies on, as soon as they go quiet"),
        ("coming", "Nurture sequences", "New matches to buyers, market updates, greetings ahead, newsletters"),
        ("coming", "Showing booking", "Propose times, confirm with the client, BrokerBay / ShowingTime requests")]
CH = {"live": '<span class="chip">Live</span>', "roll": '<span class="chip roll">Rolling out</span>', "coming": '<span class="chip coming">Coming</span>'}
b += '<div class="grid3" style="position:absolute;left:128px;top:300px;width:1664px">'
b += "".join('<div class="box auto"><p>%s</p><h3>%s</h3><p>%s</p></div>' % (CH[k], h, p) for k, h, p in auto)
b += '</div>\n' + foot(4)
slides["automations"] = S("automations", b, notes="Five of the nine run today. ShowingTime is live in shadow mode. The three planned ones are in the proposal roadmap, not built.")

# ---------- B · AI ----------
b = chrome("5 · AI-powered", "25 tools behind one chat box", "Every answer starts with reading: the record, the inbox, the calendar, the MLS® feed and the team’s facts.")
cols = [("READS AND UNDERSTANDS", "Before it writes", ["Triages every email and text, spots portal leads", "Reads the lead’s language and routes to the agent who speaks it", "Pulls facts from documents in the library", "Reads ShowingTime emails in place, never forwards them", "Live MLS® search and sold comparables"], False),
        ("WRITES IN YOUR VOICE", "Drafts for one tap", ["Replies and follow-ups by email, text, WhatsApp", "CMAs from live comps, revised by chat", "Letters, checklists, deal sheets, PowerPoint", "A brand kit from a few answers, or your uploads", "Listing descriptions, captions, newsletters (coming)"], True),
        ("DECIDES AND PLANS", "Judgement calls, logged", ["Applies the team’s routing rules", "The one best first action in each brief", "Showing routes with drive times", "Land transfer tax and mortgage estimates", "Compliance review queue from the deal record"], False)]
b += '<div class="cols4" style="position:absolute;left:128px;top:318px;width:1664px;height:470px">'
for i, (eb, h, items, g) in enumerate(cols):
    b += '<div class="colbox%s"><p class="mono eb">%s</p><h3>%s</h3><ul>%s</ul></div>' % (" g" if g else "", eb, h, "".join("<li>%s</li>" % it for it in items))
    if i < 2: b += '<x-shape kind="arrow-right" class="arr %s"></x-shape>' % ("g" if i == 1 else "t")
b += '</div>\n'
b += '<div class="guard" style="position:absolute;left:128px;top:808px;width:1664px"><div><h3>Claude Haiku 5.5</h3><p>The daily work, in a second</p></div><div><h3>Claude Sonnet 5.5</h3><p>Documents, CMAs, brand kits</p></div><div><h3>Learns from edits</h3><p>Coming: your edits shape the next draft</p></div><div><h3>Voice</h3><p>Coming later; dictation works today</p></div></div>\n'
b += foot(5)
slides["ai"] = S("ai", b, notes="Tool count from the live tool list (24 at the 24 November audit plus recent_leads on 7 December). Learning from edits and voice are planned, not built.")

# ---------- 4 · the app ----------
b = chrome("6 · Inside the app", "Five tabs. The whole day fits in a pocket", "Installs from the browser on iPhone, Android and laptop. Email-code sign-in, no password. Pushes all day.")
tabs = [("Today", "<b>Needs you</b> ranked, schedule, pipeline, buyers, closings, GCI vs goal. A team lead gets a <b>Me / Team</b> switch."),
        ("Chat", "Plain English: comps, a CMA, a route, a letter, “reply to Mark’s email”. <b>24 tools</b> run behind the box."),
        ("Clients", "Consent status, notes, to-dos, occasions, texts and deals. <b>Mine / Team</b> view and a one-tap <b>hand-over</b>."),
        ("Documents", "CMAs, deal sheets, letters, checklists and guides as PDF, Word or PowerPoint in the team brand. Attach with a tap."),
        ("More", "<b>Team</b>: seats, lead routing, team knowledge, goals and GCI · connections · brand kit and signature · texting number.")]
b += '<div class="phone" style="position:absolute;left:128px;top:318px;width:245px"><img src="%s" alt="The Today tab of NRG Agent on a phone: tiles, Needs you, schedule" style="width:245px;height:530px;object-fit:contain"><p class="small">Today tab, sample data</p></div>\n' % PHONE
b += '<div class="calls" style="position:absolute;left:430px;top:318px;width:1362px">'
b += "".join('<div class="call"><div class="n"><p>%d</p></div><p><b>%s</b> · %s</p></div>' % (i+1, t, p) for i, (t, p) in enumerate(tabs))
b += '</div>\n' + foot(6)
slides["app"] = S("app", b, notes="If you can, open app.nrgtech.ca on your own phone here and flip through the five tabs.")

# ---------- 5 · under the hood ----------
b = chrome("7 · Under the hood", "It reads before it writes, and it remembers", "Built on Anthropic’s Claude and Cloudflare’s edge. One isolated account per team; client data never trains the models.")
cols = [("READS", "Connections", ["<b>Outlook</b> inbox and calendar", "<b>Texts and WhatsApp</b> on the team number", "<b>Live MLS® feed</b>: search, comps, alerts", "<b>Website and portal leads</b>, Follow Up Boss"], False),
        ("THINKS", "Anthropic Claude", ["<b>Claude Haiku 5.5</b> for the daily work", "<b>Claude Sonnet 5.5</b> for documents and CMAs", "<b>24 tools</b> read before anything is written", "Canadian rules built in: CREA, RECO, CASL, PIPEDA"], True),
        ("REMEMBERS", "Team data", ["Clients with <b>consent status</b>, notes, to-dos", "Deals, commission and splits, documents", "<b>Routing log</b> and audit log: who approved what", "Agents see theirs; the team lead sees all"], False),
        ("WORKS", "Every 5 minutes", ["Syncs and triages every inbox", "Files new leads, applies the routing rules", "Moves a lead nobody answered in 15 min", "<b>07:30</b> brief · <b>Monday</b> team brief · <b>21:00</b> wrap"], False)]
b += '<div class="cols4" style="position:absolute;left:128px;top:318px;width:1664px;height:470px">'
for i, (eb, h, items, g) in enumerate(cols):
    b += '<div class="colbox%s"><p class="mono eb">%s</p><h3>%s</h3><ul>%s</ul></div>' % (" g" if g else "", eb, h, "".join("<li>%s</li>" % it for it in items))
    if i < 3: b += '<x-shape kind="arrow-right" class="arr %s"></x-shape>' % ("g" if i == 1 else "t")
b += '</div>\n'
b += '<div class="guard" style="position:absolute;left:128px;top:808px;width:1664px"><div><h3>Drafts, not sends</h3><p>Every send waits for a tap</p></div><div><h3>CASL built in</h3><p>Consent on every contact</p></div><div><h3>Logged and honest</h3><p>Who approved what, kept</p></div><div><h3>Cost you can see</h3><p>Cap US$2 per agent per day</p></div></div>\n'
b += foot(7)
slides["hood"] = S("hood", b, notes="If asked which model: Haiku 5.5 by default, Sonnet 5.5 for documents. Each tool call is logged.")


# ---------- C · branded communications ----------
b = chrome("8 · Branded communications", "The team’s brand booklet, on everything that leaves", "Upload the booklet or let NRG Agent write one. From then on every email, text, document and draft carries it.")
b += pin(128, 318, 800, '<h3>The brand kit is the booklet</h3><ul><li>Name, tagline, colours, fonts, logo and mark</li><li>The team’s <b>voice</b>: how it writes, what it never says</li><li><b>Uploaded</b> as files, or <b>generated</b> by NRG Agent from a few answers</li><li>Team facts: office, lawyer, lender, clauses, sign-off</li><li>Logos composed for profile, cover and the app icon</li></ul>', cls="box dark tall", h=352)
b += pin(992, 318, 800, '<h3>Where it shows up</h3><ul><li><span class="chip">Live</span> Signature on every email, per agent</li><li><span class="chip">Live</span> CMAs, letters, checklists, decks in the brand</li><li><span class="chip">Live</span> Drafts in the team voice with the team facts</li><li><span class="chip">Live</span> The team’s own app icon on every phone</li><li><span class="chip coming">Coming</span> Canva templates filled with the listing</li><li><span class="chip coming">Coming</span> Social posts and newsletters in the brand</li></ul>', cls="box tall", h=352)
b += svg(line(930, 518, 988, 518, TEAL) + "".join(line(660 + i*566, 816, 692 + i*566, 816, INDIGOB) for i in range(2)), "The booklet feeds every output; three steps to set it up")
for i, (e, h, p) in enumerate([("STEP 1", "Upload, or answer a few questions", "Logo, colours, fonts, voice, team facts"), ("STEP 2 · AI", "NRG Agent writes the kit", "Claude Sonnet drafts it, logos composed"), ("STEP 3", "Every agent inherits it", "Review once in More › Brand; done")]):
    b += fb(128 + i*566, 745, e, h, p, cls="box fb" + (" g" if i == 1 else ""), wdt=532)
b += foot(8)
slides["brand"] = S("brand", b, notes="Brand kit, signature, documents and app icon are live since 10 November 2026 and seeded for Ottawa Ideal Homes. Canva and social are planned.")

# ---------- D · marketing automation ----------
b = chrome("9 · Marketing automation", "The next module: already running for Ottawa Ideal Homes", "Calendar, AI studio, email approvals, auto-publishing. Built for Ottawa Ideal Homes in December; next, into NRG Agent.")
b += pin(128, 318, 820, '<p class="mono eb">RUNNING TODAY AT OTTAWA IDEAL HOMES</p><h3>Marketing calendar + Social Studio</h3><ul><li>A month of posts planned with research notes and links</li><li>AI studio drafts each post and caption in the brand</li><li>The realtor approves from one email per post</li><li>Auto-publishes to Instagram, Facebook, YouTube, Google Business Profile</li><li>Paid boosts, each approved on its own with a budget</li><li>Google Business Profile reviews shown on the website</li></ul>', cls="box tall", h=422)
b += pin(972, 318, 820, '<p class="mono eb" style="color:#4A57C2">COMING INTO NRG AGENT</p><h3>Connections and automations</h3><ul><li><span class="chip coming">Coming</span> Google Business Profile: posts, review replies</li><li><span class="chip coming">Coming</span> Instagram and Facebook posting, Canva templates</li><li><span class="chip">Live</span> Mailchimp consent sync · <span class="chip coming">Coming</span> newsletters, Klaviyo</li><li><span class="chip coming">Coming</span> The calendar and studio inside the app</li><li><span class="chip coming">Coming</span> Listing launch kit: description, captions, post</li><li><span class="chip coming">Coming</span> Replies to new Google reviews, drafted</li></ul>', cls="box tall g", h=422)
b += '<div class="guard" style="position:absolute;left:128px;top:808px;width:1664px"><div><h3>Always asks first</h3><p>Anything published or sent in bulk</p></div><div><h3>CASL on every list</h3><p>Consent checked before a newsletter</p></div><div><h3>Ad and board rules</h3><p>Built into the drafts</p></div><div><h3>One brand kit</h3><p>Same booklet as slide 8</p></div></div>\n'
b += foot(9)
slides["marketing"] = S("marketing", b, notes="OIH’s calendar went live on 8 December 2026 at ottawaidealhomes.ca/social-media-calendar. In NRG Agent only the Mailchimp consent sync is live; everything else here is planned.")

# ---------- E · ShowingTime ----------
b = chrome("10 · Seller automations", "ShowingTime, from showing to seller report, by itself", "Live now in shadow mode on the first team’s listings. The goal is full automation, one approval step at a time.")
st = [("SHOWINGTIME EMAIL", "Showing confirmed", "Read in place in the agent’s inbox; never forwarded"),
      ("+ 2 HOURS · AI", "Feedback note", "A short personal note to the seller, skipped once feedback arrives"),
      ("+ 48 HOURS", "Reminder", "One nudge if no feedback or reply came back"),
      ("MONDAY 07:00", "Seller report", "The week’s showings, feedback, agent and brokerage, market context"),
      ("ONE TAP", "Sent to the seller", "From the agent’s Outlook; every send logged")]
for i, (e, h, p) in enumerate(st):
    b += fb(128 + i*340, 330, e, h, p, cls="box fb" + (" you" if i == 4 else ""))
b += svg("".join(line(428 + i*340, 440, 466 + i*340, 440, TEAL) for i in range(4)), "Five steps from the confirmation email to the sent report")
lad = [("NOW · ROLLING OUT", "Shadow mode", "Drafts are made and checked; nothing goes to a seller yet"),
       ("NEXT", "Live drafts", "The agent sees each note and report and taps Send"),
       ("THEN", "Full automation", "Per seller, the agent switches a step to “send by itself”")]
for i, (e, h, p) in enumerate(lad):
    b += fb(128 + i*566, 650, e, h, p, cls="box fb" + (" g" if i == 2 else ""), wdt=532)
b += svg("".join(line(660 + i*566, 740, 692 + i*566, 740, INDIGOB) for i in range(2)), "Three stages toward full automation")
b += foot(10)
slides["showings"] = S("showings", b, notes="Built 30 November 2026 in b0_showings.js; shadow mode until the first real ShowingTime email. English only in v1; the seller report names the showing agent and brokerage.")

# ---------- 6 · the team layer ----------
b = chrome("11 · The team layer", "Each agent gets an assistant. The lead sees it all", "Each agent works in their own app; 5 seats included, up to 15. Numbers and needs roll up to the team lead.")
wires = ""
for i in range(4):
    x = 715 + i*170
    wires += line(x, 608, x, 492, TEAL)
wires += line(598, 370, 638, 370, INDIGO)
wires += line(548, 680, 638, 680, GREY, dash=True)
wires += line(1282, 370, 1320, 370, INK)
wires += line(1370, 680, 1282, 680, GREY, dash=True)
b += svg(wires, "Four agents feed the team lead’s Team Today; routing and knowledge feed the agents")
b += pin(640, 300, 640, '<h3>The team lead · Team Today</h3><p>Week, month or quarter: <b>speed to lead</b>, leads not handed over, new leads without a reply, closings in 30 days, <b>team GCI vs goal</b>.</p>', cls="box dark")
b += pin(128, 300, 470, '<h3>Lead routing</h3><p>Sellers to the team lead · a lead’s <b>language</b> to the agent who speaks it · the rest <b>round robin</b> · no reply in <b>15 min</b>: next agent.</p>')
b += pin(1322, 300, 470, '<h3>Needs the team lead</h3><p>Leads waiting: <b>Reassign</b> · deadlines in 48 h: <b>Nudge</b> · 30+ days without a price review: <b>Draft review</b>.</p>')
for i, letter in enumerate("ABCD"):
    b += pin(640 + i*170, 610, 150, '<div class="av"><p>%s</p></div><h3>Agent %s</h3>' % (letter, letter), cls="box agent")
b += pin(640, 750, 640, '<p class="small" style="text-align:center">each with their own assistant, inbox and signature</p>', cls="plain")
b += pin(128, 610, 420, '<h3>Team knowledge</h3><p>Office, lawyer, lender, clauses, sign-off: in <b>every</b> agent’s drafts.</p>')
b += pin(1372, 610, 420, '<h3>Goals and GCI</h3><p>Team and per-agent goals, commission per deal, a <b>Monday team brief</b>.</p>')
b += pin(640, 790, 640, '<h3>Agent performance</h3><p>Ranked by GCI · speed to lead · showings · CSV</p>', cls="box soft")
b += lbl(1250, 540, "numbers and needs roll up", TEAL)
b += foot(11)
slides["team"] = S("team", b, notes="Nothing changes on a solo account until a second person signs in. Then Today gets the Me / Team switch.")

# ---------- 7 · one lead ----------
b = chrome("12 · One lead, start to finish", "How a lead moves across the team", "A buyer asks about a listing at 21:40. What happens before anyone wakes up, and what happens if it stalls.")
wires = line(430, 570, 466, 570, TEAL)
wires += curve(770, 550, 790, 550, 790, 400, 806, 400, TEAL) + line(770, 570, 806, 570, TEAL) + curve(770, 590, 790, 590, 790, 740, 806, 740, TEAL)
wires += curve(1110, 400, 1130, 400, 1130, 556, 1146, 556, INDIGOB) + line(1110, 570, 1146, 570, INDIGOB) + curve(1110, 740, 1130, 740, 1130, 584, 1146, 584, INDIGOB)
wires += line(1450, 570, 1486, 570, INK) + line(1638, 482, 1638, 446, INK) + line(1700, 660, 1700, 758, GREY, dash=True)
b += svg(wires, "A lead is filed, routed by rules to one of three branches, drafted, sent with one tap, or moved after 15 minutes")
b += fb(128, 452, "21:40", "Lead arrives", "Website, portal, text or WhatsApp. Filed with consent and the listing.")
b += fb(468, 484, "+ SECONDS", "Routing rules", "Top to bottom, first match wins", cls="box fb rule")
b += fb(808, 330, "SELLER?", "The team lead")
b += fb(808, 500, "FARSI, FRENCH?", "The agent who speaks it")
b += fb(808, 670, "OTHERWISE", "Round robin")
b += fb(1148, 452, "+ 1 MIN · AI", "Reply drafted", "In that agent’s voice, with the team facts. A push on their phone.", cls="box fb g")
b += fb(1488, 484, "07:30 · AGENT", "One tap: Send", "Or edit by asking first", cls="box fb you")
b += fb(1488, 330, "THEN", "Handled", cls="box fb dark")
b += fb(1148, 760, "NO REPLY IN 15 MINUTES?", "Next agent, team lead alerted", "Draft moves with it, logged", wdt=640)
b += lbl(1652, 450, "sent", INK)
b += lbl(1714, 694, "no reply", GREY)
b += pin(128, 760, 640, '<p class="small">Routing Off keeps every lead with the team lead. After-hours autopilot, if on, sends the first reply to a new website lead by itself between 21:00 and 08:00.</p>', cls="plain")
b += foot(12)
slides["lead"] = S("lead", b)

# ---------- 8 · where it stands ----------
b = chrome("13 · Where it stands · 9 December 2026", "Use it tomorrow. Watch it grow every week")
live = ["Brief, wrap, reminders, push, after-hours autopilot", "Leads filed, routed, first reply drafted", "Outlook triage, calendars, texting, WhatsApp in", "Live MLS® search, sold comps, CMAs, alerts", "Clients with CASL consent, FUB and Mailchimp", "Brand kit, signature, documents in the brand", "<b>Team:</b> Team Today, routing, GCI, Monday brief", "<b>Brokerage:</b> Office Today, review queue, audit log"]
roll = ["ShowingTime seller automations (shadow mode)", "WhatsApp replies with approved templates", "Gmail sending (Google verification)", "Forms filled from the deal record"]
coming = ["Marketing module: social, GBP, Canva", "Newsletters via Mailchimp or Klaviyo", "Quiet-client nudges and sequences", "Showing booking and the day’s route", "E-signature: DocuSign, SkySlope", "Deals pipeline with reminders", "Autopilot ladder, learns from edits", "Voice, French, multi-office"]
def ul(items): return "<ul>" + "".join("<li>%s</li>" % i for i in items) + "</ul>"
b += '<div class="stat3" style="position:absolute;left:128px;top:256px;width:1664px;height:490px"><div class="stat"><h3><span class="chip">Live</span> In daily use</h3>%s</div><div class="stat roll"><h3><span class="chip roll">Rolling out</span> Validating now</h3>%s</div><div class="stat coming"><h3><span class="chip coming">Coming</span> Planned, not built</h3>%s</div></div>\n' % (ul(live), ul(roll), ul(coming))
b += '<div class="plan" style="position:absolute;left:128px;top:770px;width:1664px"><div><h3>Team plan $258/mo</h3><p>Pro for 5 agents, one MLS® feed included; +$24.99 per seat to 15</p></div><div><h3>Brokerage $648/mo</h3><p>15 agents; +$19.99 per seat to 50</p></div><div><h3>14-day trial</h3><p>CAD plus tax · no setup fee · cancel monthly</p></div></div>\n'
b += foot(13)
slides["status"] = S("status", b, notes="Resist inventing hours saved; the 14-day trial is the measurement. Prices from offer_2027.json.")

order = ["picture", "loop", "day", "automations", "ai", "app", "hood", "brand", "marketing", "showings", "team", "lead", "status"]
for sid in order:
    w(os.path.join(P, "slides", sid + ".html"), slides[sid])

deck = {"v": 5, "createdOnFiles": {"v": 1, "at": "2026-12-09T13:30:18Z"}, "lists": "css", "format": {"v": 1, "shared": ["project/deck.css"]},
        "title": "NRG Agent for Teams · Diagrams", "cover": "picture", "order": order,
        "sections": {"s1": {"description": "The big picture, the one-tap principle and a day with the assistant", "start": "picture"},
                     "s2": {"description": "Automations and AI: what runs by itself and what the chat can do", "start": "automations"},
                     "s3": {"description": "Inside the app and under the hood", "start": "app"},
                     "s4": {"description": "Brand, marketing automation and ShowingTime seller automations", "start": "brand"},
                     "s5": {"description": "The team layer, one lead across the team, and where it stands", "start": "team"}},
        "faces": {"inter": {"family": "Inter", "href": "https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap"},
                  "jetbrains-mono": {"family": "JetBrains Mono", "href": "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&display=swap"}},
        "designSystems": []}
w(os.path.join(P, "deck.json"), json.dumps(deck))

css = """
:root { --ink:#13131A; --paper:#F6F7F9; --card:#FCFCFD; --line:#DFE3EA; --body:#4B4F5C; --muted:#7A7F8C; --teal:#1F7D90; --tealb:#4FA7B8; --teal-soft:#E6F4F7; --indigo:#4A57C2; --indigob:#6B79D6; --indigo-soft:#ECEEFB; --amber:#8A5A00; --amber-soft:#FBEFD6; }
section { padding:128px 128px 160px; background:var(--paper); color:var(--ink); font-family:'Inter', Arial, sans-serif; display:flex; flex-direction:column; gap:16px; }
h2 { font-size:56px; line-height:1.08; font-weight:800; letter-spacing:-0.015em; margin:0; }
h3 { font-size:28px; line-height:1.2; font-weight:700; margin:0; }
p { font-size:24px; line-height:1.38; margin:0; color:var(--body); }
p b, li b { color:var(--ink); font-weight:700; }
.lede { font-size:26px; max-width:1664px; }
.eyebrow { font-family:'JetBrains Mono','Courier New',monospace; font-size:24px; font-weight:700; letter-spacing:0.12em; text-transform:uppercase; color:var(--teal); }
.mono { font-family:'JetBrains Mono','Courier New',monospace; font-size:24px; letter-spacing:0.06em; color:var(--teal); font-weight:700; }
.small { font-size:24px; color:var(--muted); }
.brand { position:absolute; right:128px; top:118px; width:220px; height:54px; object-fit:contain; }
.foot { position:absolute; left:128px; width:1664px; bottom:64px; display:flex; justify-content:space-between; }
.foot p { font-size:24px; color:var(--muted); }
.lbl { font-family:'JetBrains Mono','Courier New',monospace; font-size:24px; font-weight:700; letter-spacing:0.02em; }
.chip { white-space:nowrap; font-family:'JetBrains Mono','Courier New',monospace; font-size:24px; font-weight:700; letter-spacing:0.06em; text-transform:uppercase; padding:4px 16px; border-radius:999px; background:var(--teal-soft); color:var(--teal); }
.chip.roll { background:var(--amber-soft); color:var(--amber); }
.chip.coming { background:#E6E8EE; color:var(--muted); }
.plain { display:flex; flex-direction:column; }

/* boxes */
.box { background:var(--card); border:2px solid var(--line); border-radius:20px; padding:20px 26px; display:flex; flex-direction:column; gap:6px; }
.box.dark { background:var(--ink); border-color:var(--ink); }
.box.dark h3 { color:var(--paper); } .box.dark p { color:#C9CCD6; } .box.dark p b { color:#9FD6E0; }
.box.soft { background:var(--indigo-soft); border-color:#D9DDF5; }
.box.agent { align-items:center; text-align:center; gap:8px; padding:18px 12px; }
.box.agent .av { width:56px; height:56px; border-radius:50%; background:var(--teal-soft); display:flex; align-items:center; justify-content:center; }
.box.agent .av p { color:var(--teal); font-weight:700; font-family:'JetBrains Mono','Courier New',monospace; }
.box.agent h3 { font-size:26px; }

/* 1 · hub */
.hub { display:grid; grid-template-columns:420px 70px 1fr 70px 420px; gap:0; align-items:stretch; }
.hub .col { display:flex; flex-direction:column; gap:10px; justify-content:space-between; }
.hub .col.arr { justify-content:space-around; align-items:center; }
.hub .box { padding:8px 20px; gap:0; justify-content:center; flex:1; }
.hub .box h3 { font-size:26px; }
.hub x-shape.arr { width:44px; height:22px; background:var(--teal); }
.hub x-shape.arr.k { background:var(--ink); }
.hub .centre { background:#EEF7F9; border:3px solid var(--tealb); border-radius:30px; padding:30px; display:flex; flex-direction:column; align-items:center; text-align:center; gap:12px; justify-content:center; }
.hub .centre h3 { font-size:48px; font-weight:800; letter-spacing:-0.01em; }
.hub .centre .pill { background:var(--ink); border-radius:999px; padding:12px 30px; margin-top:8px; }
.hub .centre .pill p { color:var(--paper); font-weight:700; }

/* 2 · loop */
.box.step { gap:8px; padding:22px 26px; }
.box.step.you { background:var(--indigo); border-color:var(--indigo); }
.box.step.you h3 { color:#FFFFFF; } .box.step.you p { color:#DFE2FB; } .box.step.you .mono { color:#C9CDFA; }
.centre-note { text-align:center; }

/* 3 · day */
.box.mom { gap:4px; padding:18px 22px; }
.box.mom .time { font-size:28px; } .box.mom p { line-height:1.3; }

/* 4 · app */
.phone { display:flex; flex-direction:column; gap:10px; align-items:center; }
.phone img { border-radius:24px; border:3px solid var(--line); }
.calls { display:flex; flex-direction:column; gap:14px; }
.call { display:flex; gap:20px; align-items:center; background:var(--card); border:2px solid var(--line); border-radius:20px; padding:14px 26px; }
.call .n { width:50px; height:50px; border-radius:50%; background:var(--indigo); display:flex; align-items:center; justify-content:center; flex:none; }
.call .n p { color:#FFFFFF; font-weight:700; font-family:'JetBrains Mono','Courier New',monospace; }
.call p { line-height:1.35; }

/* 5 · hood */
.cols4 { display:flex; gap:10px; align-items:stretch; }
.colbox { flex:1; background:var(--card); border:2px solid var(--line); border-radius:20px; padding:22px 24px; display:flex; flex-direction:column; gap:10px; }
.colbox .eb { letter-spacing:0.1em; }
.colbox.g .eb { color:var(--indigo); }
.colbox h3 { font-size:30px; }
.colbox ul { margin:4px 0 0; padding-left:28px; display:flex; flex-direction:column; gap:10px; }
.colbox li { font-size:24px; line-height:1.3; color:var(--body); }
.cols4 x-shape.arr { width:40px; height:20px; background:var(--teal); align-self:center; flex:none; }
.cols4 x-shape.arr.g { background:var(--indigob); }
.guard { display:grid; grid-template-columns:repeat(4,1fr); gap:0; background:var(--ink); border-radius:20px; padding:18px 10px; }
.guard div { padding:0 22px; border-left:2px solid #33343F; display:flex; flex-direction:column; gap:2px; }
.guard div:first-child { border-left:none; }
.guard h3 { color:#9FD6E0; font-size:26px; } .guard p { color:#FFFFFF; line-height:1.3; }

/* 7 · lead */
.box.fb { gap:4px; padding:18px 24px; }
.box.fb .eb { letter-spacing:0.08em; } .box.fb p { line-height:1.28; }
.box.fb.rule { border-style:dashed; border-color:#9AA0AD; background:var(--paper); }
.box.fb.g { border-color:var(--indigob); background:var(--indigo-soft); } .box.fb.g .eb { color:var(--indigo); }
.box.fb.you { background:var(--indigo); border-color:var(--indigo); } .box.fb.you h3 { color:#FFFFFF; } .box.fb.you p { color:#DFE2FB; } .box.fb.you .eb { color:#C9CDFA; }
.box.fb.dark { background:var(--ink); border-color:var(--ink); } .box.fb.dark h3 { color:#FFFFFF; } .box.fb.dark .eb { color:#9FD6E0; }

/* automations grid, tall boxes */
.grid3 { display:grid; grid-template-columns:repeat(3,1fr); gap:20px; }
.box.auto { gap:6px; padding:18px 24px; }
.box.auto > p:first-child { display:flex; }
.box.tall { padding:24px 28px; gap:12px; }
.box.tall ul { margin:0; padding-left:28px; display:flex; flex-direction:column; gap:12px; }
.box.tall li { font-size:24px; line-height:1.32; color:var(--body); }
.box.tall.dark li { color:#C9CCD6; } .box.tall.dark li b { color:#9FD6E0; }
.box.tall.g { border-color:var(--indigob); background:var(--indigo-soft); }
.box.tall li .chip { margin-right:6px; }

/* 8 · status */
.stat3 { display:grid; grid-template-columns:1.25fr 1fr 1fr; gap:20px; align-items:stretch; }
.stat { background:var(--card); border:2px solid var(--line); border-radius:20px; padding:24px 26px; display:flex; flex-direction:column; gap:12px; }
.stat h3 { font-size:30px; display:flex; align-items:center; gap:14px; }
.stat ul { margin:0; padding-left:28px; display:flex; flex-direction:column; gap:8px; }
.stat li { font-size:24px; line-height:1.3; color:var(--body); }
.plan { display:grid; grid-template-columns:repeat(3,1fr); gap:0; background:var(--card); border:2px solid var(--line); border-radius:20px; padding:18px 10px; }
.plan div { padding:0 22px; border-left:2px solid var(--line); display:flex; flex-direction:column; gap:2px; }
.plan div:first-child { border-left:none; }
.plan h3 { font-size:26px; }
"""
w(os.path.join(P, "deck.css"), css.strip() + "\n")
print("built", order)
