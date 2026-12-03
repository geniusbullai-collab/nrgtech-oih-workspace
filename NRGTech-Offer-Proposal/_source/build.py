import json, html, math
P = json.load(open("pricing.json")); S = P["S"]; Bn = P["bundles"]; TB = P["team_bundles"]
def m(x): return ("$%.2f" % x) if abs(x - round(x)) > 0.001 else ("$%d" % round(x)) if x < 1000 else "${:,}".format(int(round(x)))
def ann(x): return "${:,}".format(int(math.floor(x * 10)))
e = html.escape
# Display label only (2026-11-25): NRGTech does not offer a DDF feed. pricing.py keeps its category key, as nrg-ai/scripts/gen_offer_catalog.py does.
CAT_LABEL = {"MLS/IDX/DDF & Data Integrations": "MLS/IDX & Data Integrations"}
# service catalog grouped by category, with what's included
INC = {
 "web_start": "5-page mobile-first site on NRGTech's real estate framework, hosting, SSL, lead form with CASL consent, Google reviews block, basic SEO, 1 edit a month. Domain at cost.",
 "web_pro": "Designed to your brand, blog, up to 5 community pages, testimonials, home-evaluation lead form, edits within 2 hours a month.",
 "idx": "MLS® listing search on your site through your own feed, plus sold data where your board's feed provides it. Needs the MLS® data connection below.",
 "integ": "Each extra connection: e-signature, showing booking, payments, or a custom API.",
 "crm": "Contacts, pipeline, shared inbox, tasks and reminders, CASL consent records, import from spreadsheets and your old CRM.",
 "auto": "Email nurture sequences, new-listing alerts, birthday and home-anniversary touches. SMS at cost.",
 "lseo": "Google Business Profile management (4 posts a month, review replies drafted), citations, monthly ranking report.",
 "geo": "Structured data, entity and area pages, a monthly check of how ChatGPT, Gemini and Perplexity answer about you.",
 "blog": "4 posts a month in your voice, AI-drafted and edited by our team, SEO-ready.",
 "social12": "12 designed posts a month for 2 platforms, captions, scheduling.",
 "social20": "20 designed posts a month for 3 platforms, captions, scheduling.",
 "news": "One branded newsletter a month to your list, CASL-compliant.",
 "market": "Monthly area market report and new-listing updates for your clients.",
 "reels": "4 short vertical videos a month edited from your footage.",
 "ads1": "Google or Meta campaigns, monthly creative refresh, up to $1,500 a month in spend managed. Ad spend at cost.",
 "ads2": "Adds the other platform.",
 "boost": "A short paid campaign for one listing.",
 "brand": "Logo, palette, fonts, social and print templates, 2 design requests a month.",
 "studio": "6 design requests a month: flyers, listing presentations, signage.",
 "concierge": "24/7 chat on your site that answers buyers and sellers and captures leads.",
 "homeval": "The instant home evaluation tool on your site, with a CMA report for each lead.",
 "aidraft": "Listing descriptions, posts and emails drafted in your voice.",
 "comp": "Consent forms, unsubscribe handling, privacy policy and terms, consent records, PIPEDA data handling.",
 "audit": "We review your current site, forms and lists and fix the gaps.",
 "dash": "Live dashboard of traffic, leads, sources and ad results, plus a monthly report.",
 "care": "Content and data updates within 1 hour a month, health checks, email support.",
 "prio": "Same-day response, changes within 3 hours a month, quarterly strategy call.",
}
cats = []
for k, (cat, name, price) in S.items():
    if not cats or cats[-1][0] != cat: cats.append([cat, []])
    cats[-1][1].append((k, name, price))
svc_rows = ""
for i, (cat, items) in enumerate(cats, 1):
    for j, (k, name, price) in enumerate(items):
        incl = " Included free with every website and CRM plan." if k == "comp" else ""
        svc_rows += "<tr>%s<td><b>%s</b><div class=sub>%s%s</div></td><td class=num>%s</td><td class=num>%s</td></tr>" % (
            ("<th rowspan=%d class=cat><span class=n>%d</span>%s</th>" % (len(items), i, e(CAT_LABEL.get(cat, cat)))) if j == 0 else "",
            e(name), e(INC[k]), e(incl), m(price), ann(price))
BUNDLE_DESC = {
 "Launch": ("Website only", "A professional site for an agent who just needs to be found.", ["Website Pro", "Compliance Pack", "Hosting and security"]),
 "Presence": ("Website + listings", "A full site with MLS® search, without NRG Agent.", ["Website Pro", "Listing Search (MLS®)", "Compliance Pack", "Care Plan"]),
 "Essentials": ("NRG Agent + your foundation", "NRG Agent plus the website and CRM it works from.", ["NRG Agent Pro", "Website Pro", "Listing Search (MLS®)", "NRGTech CRM", "Compliance Pack", "Care Plan"]),
 "Growth": ("The agent + a marketing engine", "For agents who want leads coming in, not just a place to send them.", ["Everything in Essentials", "Automation", "Local SEO + Google Business Profile", "GEO: AI-answer visibility", "Blog, 4 posts/month", "Social, 12 posts/month", "Market reports", "Performance dashboard"]),
 "Complete": ("Everything, one subscription", "NRG Agent plus all 11 Digital Foundation solutions, run by our team.", ["Everything in Growth", "Ads management, 1 platform", "Brand Kit", "Monthly newsletter", "Social upgraded to 20 posts, 3 platforms", "Priority Support (replaces Care)"]),
}
cards = ""
for name, b in Bn.items():
    tag, desc, items = BUNDLE_DESC[name]
    star = name == "Growth"
    cards += """<article class="plan%s"><div class=plan-top><div class=eyebrow>%s</div><h3>%s</h3><div class=price><span class=amt>%s</span><span class=per>/month</span></div>
<div class=annual>or %s/year, 2 months free on our services</div>%s<p>%s</p></div><ul>%s</ul><div class=value>Separately %s/month · you save %d%%</div></article>""" % (
        " featured" if star else "", e(tag), e(name), m(b["total"]), "${:,}".format(int(b["total_annual"])),
        ('<div class=mlsline>Includes %s/month MLS® data connection</div>' % m(b["mls"])) if b["mls"] else "", e(desc),
        "".join("<li>%s</li>" % e(x) for x in items), m(b["alacarte"] + b["mls"]), b["save_pct"])
SEG_DESC = {
 "team": {
  "Launch": ("Team website", "A team site with a profile page for every agent.", ["Team website, up to 10 agent profiles", "Compliance Pack", "Hosting and security"]),
  "Presence": ("Website + listings, no AI", "A designed team site with MLS® search for every agent.", ["Designed team website and agent pages", "Listing Search (MLS®)", "Compliance Pack", "Care Plan"]),
  "Essentials": ("NRG Agent Team + foundation", "NRG Agent for the whole team, with the shared CRM under it.", ["NRG Agent Team, 5 seats", "Everything in Team Presence", "Shared CRM", "Lead routing across the team"]),
  "Growth": ("Agent + team marketing engine", "Leads for the whole team. Planned: a leaderboard to show who converts them.", ["Everything in Team Essentials", "Automation", "Local SEO + Google Business Profile", "GEO: AI-answer visibility", "Blog, 4 posts/month", "Social, 12 posts/month", "Market reports", "Planned: team dashboard and leaderboard"]),
  "Complete": ("Everything for the team", "NRG Agent Team plus all 11 solutions, run by our team.", ["Everything in Team Growth", "Ads management, 1 platform", "Team brand system", "Monthly newsletter", "Social upgraded to 20 posts, 3 platforms", "Priority Support"]),
 },
 "brokerage": {
  "Launch": ("Office website", "An office site with a roster of every agent.", ["Office website, up to 50 agent profiles", "Compliance Pack", "Hosting and security"]),
  "Presence": ("Site network, no AI", "Office site plus a page for every agent, all with MLS® search.", ["Designed office site and agent pages", "Listing Search (MLS®)", "Compliance Pack", "Care Plan"]),
  "Essentials": ("NRG Agent Brokerage + foundation", "Every agent gets NRG Agent; the broker gets one account for the office.", ["NRG Agent Brokerage, 15 seats (broker console planned)", "Everything in Brokerage Presence", "Centralized CRM", "Planned: office-wide routing"]),
  "Growth": ("Agent + office marketing engine", "Office-wide lead generation. Planned: production reporting.", ["Everything in Brokerage Essentials", "Automation", "Multi-location local SEO", "GEO: AI-answer visibility", "Blog, 4 posts/month", "Social, 12 posts/month", "Market reports", "Planned: office and agent analytics"]),
  "Complete": ("Everything for the office", "NRG Agent plus all 11 solutions, with a named account manager.", ["Everything in Brokerage Growth", "Ads on Google and Meta", "Brokerage brand system", "Monthly newsletter", "Social upgraded to 20 posts, 3 platforms", "Priority Support, named account manager"]),
 }}
def seg_cards(seg, prefix):
    out = ""
    for name in ["Launch", "Presence", "Essentials", "Growth", "Complete"]:
        b = TB[seg + ":" + name]; tag, desc, items = SEG_DESC[seg][name]
        out += """<article class="plan%s"><div class=plan-top><div class=eyebrow>%s</div><h3>%s %s</h3><div class=price><span class=amt>%s</span><span class=per>/month</span></div>
<div class=annual>or %s/year, 2 months free on our services</div>%s<p>%s</p></div><ul>%s</ul><div class=value>Separately %s/month · you save %d%%</div></article>""" % (
            " featured" if name == "Growth" else "", e(tag), prefix, e(name), m(b["total"]), "${:,}".format(int(b["total_annual"])),
            ('<div class=mlsline>Includes %s/month MLS® data connection</div>' % m(b["mls"])) if b["mls"] else "", e(desc),
            "".join("<li>%s</li>" % e(x) for x in items), m(b["alacarte"] + b["mls"]), b["save_pct"])
    return out
page = open("template_v4.html", encoding="utf-8").read()
page = page.replace("{{SVC_ROWS}}", svc_rows).replace("{{PLAN_CARDS}}", cards).replace("{{TEAM_CARDS}}", seg_cards("team", "Team")).replace("{{BROKER_CARDS}}", seg_cards("brokerage", "Brokerage"))
open("nrgtech-offer-proposal.html", "w", encoding="utf-8").write(page)
print("built", len(page)//1024, "KB")

# ---- hub diagram: NRG AI at the centre, 11 services around it ----
import math as _m
labels = [("Your website","any platform"),("Your CRM","FUB, GHL, Lofty..."),("MLS® feed","listings + sold"),("Email","Gmail, Outlook"),
          ("WhatsApp","Business"),("Text messages","SMS"),("Calendar","Google, Outlook"),("Google Business","reviews, posts"),("Instagram","& Facebook"),
          ("Contacts","sheets, phone"),("Documents","e-sign, forms")]
W, H, cx, cy, rx, ry = 760, 520, 380, 260, 285, 190
parts = []
for i, (a, b) in enumerate(labels):
    t = -_m.pi/2 + i * 2*_m.pi/len(labels)
    x, y = cx + rx*_m.cos(t), cy + ry*_m.sin(t)
    x1, y1 = cx + 92*_m.cos(t), cy + 92*_m.sin(t)
    x2, y2 = cx + (rx-34)*_m.cos(t), cy + (ry-26)*_m.sin(t)
    anchor = "middle" if abs(_m.cos(t)) < 0.35 else ("start" if _m.cos(t) > 0 else "end")
    lx = x + (14 if anchor == "start" else -14 if anchor == "end" else 0)
    ly = y + (-14 if _m.sin(t) < -0.8 else 24 if _m.sin(t) > 0.8 else 0)
    cls = "hub-a" if i % 2 == 0 else "hub-b"
    parts.append('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" class="spoke %s"/>' % (x1, y1, x2, y2, cls))
    parts.append('<circle cx="%.1f" cy="%.1f" r="7" class="node %s"/>' % (x, y, cls))
    parts.append('<text x="%.1f" y="%.1f" text-anchor="%s" class="hl">%s<tspan x="%.1f" dy="17" class="hs">%s</tspan></text>' % (lx, ly - 4, anchor, html.escape(a), lx, html.escape(b)))
hub = ('<svg viewBox="0 0 %d %d" role="img" aria-label="NRG Agent at the centre, connected to the agent website, CRM, MLS feed, email, WhatsApp, text messages, calendar and other tools">' % (W, H) +
       '<circle cx="%d" cy="%d" r="104" class="ring"/>' % (cx, cy) + "".join(parts) +
       '<circle cx="%d" cy="%d" r="84" class="core"/><text x="%d" y="%d" text-anchor="middle" class="ct">NRG Agent</text><text x="%d" y="%d" text-anchor="middle" class="cs">your PA</text></svg>' % (cx, cy, cx, cy - 2, cx, cy + 22))
page = open("nrgtech-offer-proposal.html", encoding="utf-8").read().replace("{{HUB}}", hub)
open("nrgtech-offer-proposal.html", "w", encoding="utf-8").write(page)
print("hub added")
