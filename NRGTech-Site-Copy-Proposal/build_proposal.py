#!/usr/bin/env python3
"""Generates proposal.html (the review page). Edit the data below and re-run."""
import html, os
E = html.escape
HERE = os.path.dirname(os.path.abspath(__file__))

# status: ready | ok | hold
HOME = [
 dict(id="H1", where="Homepage · hero paragraph", rows="3, 4, 72", status="ready",
  why="The sheet's core line: sell the business system, not the website. The H1 already says it; the paragraph under it doesn't.",
  now="NRGTech builds and runs the digital backbone for Canadian real estate professionals — website, MLS/DDF integration, CRM, and marketing, all under one accountable team built specifically for this industry, not retrofitted from a generic template.",
  new="We don't just build your website — we build what happens after the lead arrives. CRM follow-up, marketing, ads, and reporting, run by one accountable team built specifically for Canadian real estate, with AI in every layer."),
 dict(id="H2", where="Homepage · under the NRG AI box (new line)", rows="60", status="ready",
  why="Answers the 'unlimited free trial' gap honestly. We don't offer a trial, but the flow as built already means nothing is paid until the plan is confirmed.",
  now="(nothing under the assessment box)",
  new="Free 2-minute assessment · Tailored plan within 24 hours · Live demo call · You pay nothing until you've seen your plan and confirmed it."),
 dict(id="H3", where="Homepage and /platform · Ongoing Support list", rows="57", status="ready",
  why="'TBD' is visible on the live site today (two places). Removing it needs no commitment; a response-time promise is decision D2.",
  now="Technical Support (response-time tiers TBD)",
  new="Technical Support — included with every package"),
 dict(id="H4", where="Homepage · 'NRGTech' comparison card (new 6th bullet)", rows="67", status="ready",
  why="The sheet says to say 'no markup' out loud. Already true in the catalog: GoHighLevel, the MLS board feed, and ad spend are billed at cost.",
  now="(five bullets; none mention third-party costs)",
  new="No Markup On Third-Party Costs — GoHighLevel, your MLS board feed, and ad spend are passed through at cost."),
 dict(id="H5", where="Homepage · scrolling value pills", rows="62, 67", status="ready",
  why="'Straightforward Pricing' promises pricing we deliberately don't publish. 'No markup' is the trust point we can prove.",
  now="Straightforward Pricing. No Surprises.",
  new="No Markup. No Surprises."),
 dict(id="H6", where="Homepage · new section after the hero (reuses the existing 5-step layout)", rows="4, 23–28, 39–44, 51–53, 72", status="ready",
  why="Row 72 calls this NRGTech's most important distinction: Leads → CRM → nurture → marketing → ads → reporting. Shown once, high up, without naming anyone.",
  now="(no such section)",
  new="AFTER THE LEAD ARRIVES\nMany real estate website platforms stop at lead capture. We start there.\n1 Lead arrives — website, landing page, or ad, with CASL-compliant consent captured.\n2 Routed — the CRM assigns it to the right agent; team inbox and call tracking log every touch.\n3 Followed up — automated email and SMS sequences, so follow-up actually happens.\n4 Marketed to — content, social, Google and Meta ads, and retargeting keep you in front of them.\n5 Measured — attribution, monthly reporting, and ROI by channel show what's working."),
]
OVERVIEW = [
 dict(id="S1", where="Solutions · Solo Agents tile", rows="23, 67", status="ready",
  why="Swaps a pricing-flavoured promise for two provable ones: follow-up that happens, and no markup.",
  now="You don't have time to manage six different tools. Solo agents need a website and CRM that work quietly in the background — transparent, predictable monthly cost, no surprises.",
  new="You don't have time to manage six different tools. Solo agents need a website and CRM that work quietly in the background — follow-up that actually happens, and third-party costs passed through at cost, no markup."),
 dict(id="S2", where="Solutions · Growing Teams tile (adds one sentence)", rows="22, 24, 25", status="ready",
  why="Team inbox and call tracking are the sheet's 'strong differentiators' and aren't mentioned here.",
  now="…so every agent looks and works like part of the same business.",
  new="…so every agent looks and works like part of the same business. A shared inbox, call tracking, and lead routing make sure every lead is answered by the right person."),
 dict(id="S3", where="Solutions · Brokerages tile", rows="50, 70", status="ready",
  why="Row 70: sell systems, compliance, reporting.",
  now="Brokerages need multi-agent architecture with compliance built in from day one, so agents can move fast without the back office losing control.",
  new="Brokerages need systems, not just websites: multi-agent architecture, CASL and PIPEDA compliance built in from day one, and reporting that rolls up to the back office — so agents move fast without the brokerage losing control."),
 dict(id="S4", where="Solutions · new 'What sets NRGTech apart' grid (8 tiles, above the final call-to-action)", rows="18, 19, 23–28, 32–35, 37, 39–47, 51–53", status="ready",
  why="Puts the sheet's suggested wording where it will be read: eight short tiles, each a claim already in the service catalog. No competitor is named.",
  now="(no such section)",
  new="Follow-up, not just capture — Automated email and SMS sequences keep leads warm. A lead alert alone doesn't close a deal.\nEvery call and message in one place — A shared team inbox and call tracking log every conversation.\nOne connected workflow — Showing scheduling, e-signature, and payments connect to your CRM.\nFound where buyers now ask — GEO, an AI concierge, AI lead qualification, and custom AI workflows built around how you work.\nDone-for-you marketing — Blog content, social media management, Google and Meta ads, retargeting, and listing ads that feed straight into CRM follow-up.\nBusiness intelligence, not website stats — Conversion and funnel tracking, call attribution, monthly reporting, and ROI by channel.\nA brand partner, not just a web team — Logo, identity, guidelines, and print collateral.\nLanding pages that convert, microsites for campaigns — Built for a listing, a development, a builder, or a team push."),
 dict(id="S5", where="Solutions · new 'In production today' proof card", rows="6", status="ok",
  why="The sheet's biggest trust gap. This uses only what's true today (one live case study and the founder story). More proof needs real facts from you — see D1.",
  now="(no proof on this page)",
  new="IN PRODUCTION TODAY\nOttawa Ideal Homes runs an AI home-valuation assistant, a custom CRM and admin hub, MLS and commercial data integration, and a 60+ article resource library — all built by NRGTech.\nBuilt by a working Ottawa real estate agent, first for her own practice, then opened to other agents, teams, and brokerages."),
 dict(id="S6", where="Solutions · closing call-to-action (adds one line)", rows="60", status="ready",
  why="Repeats the 'start free' answer where the visitor decides.",
  now="Tell NRG AI about your business and we'll figure it out together.",
  new="Tell NRG AI about your business and we'll figure it out together. A free 2-minute assessment, a tailored plan within 24 hours, and a live demo — you pay nothing until you've seen your plan and confirmed it."),
]
SOLO = [
 dict(id="A1", where="Solo Agents page · 'A Website That Works While You Don't'", rows="8, 9, 10, 18", status="ready",
  why="Row 9: don't compete only on MLS/IDX. Lead with custom-vs-template and landing pages as campaigns.",
  now="A custom-built site with IDX/MLS-powered listing search, hosted and maintained continuously — not a template you have to babysit.",
  new="A custom-built site with MLS/CREA DDF and IDX-powered listing search, plus landing pages built as conversion campaigns, hosted and maintained continuously — not a template you have to babysit."),
 dict(id="A2", where="Solo Agents page · same feature, one added sentence", rows="11, 12, 15, 16", status="ok",
  why="Says what we CAN build for the sheet's medium-priority feature gaps, without claiming a packaged product. Needs your OK on which are safe to name (decision D5).",
  now="(not mentioned)",
  new="Sold-listing search (where your MLS board permits), a mortgage calculator, and AI-powered neighbourhood insight can be built in."),
 dict(id="A3", where="Solo Agents page · 'A CRM That Remembers For You'", rows="21, 23", status="ready",
  why="Row 23: emphasize follow-up, not capture.",
  now="GoHighLevel set up with pipeline stages built for real estate, plus automated nurture sequences so a lead never goes cold from a missed follow-up.",
  new="GoHighLevel set up with pipeline stages built for real estate, plus email and SMS nurture sequences, so follow-up actually happens — not just an alert in your inbox."),
 dict(id="A4", where="Solo Agents page · 'Found Where Buyers And AI Actually Look'", rows="32, 33", status="ready",
  why="Google Business Profile is a service advantage the sheet says isn't listed by the competitor.",
  now="A technical SEO baseline plus GEO, so you show up when someone asks an AI assistant to recommend an agent, not just on page one of Google.",
  new="A technical SEO baseline, Google Business Profile, and GEO, so you show up when someone asks an AI assistant to recommend an agent, not just on page one of Google."),
 dict(id="A5", where="Solo Agents page · 'Room To Grow' becomes 'Marketing That Runs For You'", rows="39–46", status="ready",
  why="'Done-for-you content vs. a blank blog' and 'ongoing management vs. one-off listing ads'.",
  now="Add digital advertising, content marketing, or an AI lead-qualification bot later, on the same system, without switching providers.",
  new="Done-for-you blog content, social media management, and Google and Meta ads with retargeting — added when you're ready, on the same system, without switching providers."),
 dict(id="A6", where="Solo Agents page · new 6th feature 'Know What's Working'", rows="51–53", status="ready",
  why="'Business intelligence vs. website stats' and 'ROI by channel: excellent selling point'.",
  now="(no reporting feature)",
  new="Monthly reporting and ROI by channel, so you can see which marketing actually brings in clients."),
 dict(id="A7", where="Solo Agents page · process step 3 (adds migration)", rows="58, 59", status="ready",
  why="We can't say 'free setup', but 'we set it up and move you over' is true and lowers friction.",
  now="Your website, CRM, and integrations get built and connected as one working system.",
  new="We set up your website, CRM, and integrations as one working system, and move over your existing site content."),
 dict(id="A8", where="Solo Agents page · first stat tile", rows="67", status="ready",
  why="'1 Flat Monthly Cost' is imprecise (packages have a setup fee plus a monthly amount). 'No markup' is provable.",
  now="1 · Flat Monthly Cost",
  new="0% · Markup On Third-Party Costs"),
 dict(id="A9", where="Solo Agents page · closing call-to-action", rows="60", status="ready",
  why="Same 'start free' answer at the decision point.",
  now="Tell NRG AI about your business — we'll show you exactly what's included.",
  new="Tell NRG AI about your business — you'll see exactly what's included, and a live demo, before you pay anything."),
]
TEAMS = [
 dict(id="T1", where="Growing Teams page · 'One CRM, Every Lead Routed Correctly'", rows="22, 24, 25", status="ready",
  why="Team inbox and call tracking are 'strong differentiators'.",
  now="A shared GoHighLevel instance with rules-based lead assignment, so leads go to the right agent automatically — not whoever checks email first.",
  new="A shared GoHighLevel instance with rules-based lead assignment, a shared team inbox, and call tracking — so leads go to the right agent automatically and every conversation is logged."),
 dict(id="T2", where="Growing Teams page · new feature 'Microsites For Every Campaign'", rows="18, 19", status="ready",
  why="Row 19: opportunity for builders, developments, teams, campaigns.",
  now="(not mentioned)",
  new="Dedicated microsites and landing pages for a listing, a development, or a team campaign — built as conversion campaigns, not just pages."),
 dict(id="T3", where="Growing Teams page · 'Visibility Team Leads Actually Use'", rows="51–53", status="ready",
  why="Attribution and ROI by channel are the reporting differentiators.",
  now="Dashboards showing lead source, response time, and conversion by agent — not a spreadsheet someone updates manually.",
  new="Dashboards showing lead source, response time, and conversion by agent, plus call attribution and ROI by channel — not a spreadsheet someone updates manually."),
 dict(id="T4", where="Growing Teams page · closing call-to-action", rows="60", status="ready",
  why="Same 'start free' answer.",
  now="Tell NRG AI where things are breaking down — we'll map it to the right systems.",
  new="Tell NRG AI where things are breaking down — we'll map it to the right systems, and you'll see a live demo before you pay anything."),
]
BROK = [
 dict(id="B1", where="Brokerages page · 'Brokerage-Wide Compliance, Built In'", rows="49, 50", status="ready",
  why="PIPEDA is 'not positioned' by the competitor: an advantage with brokerages.",
  now="CASL-compliant lead capture and PIPEDA-aware data handling enforced the same way across every agent, not left to individual discretion.",
  new="CASL-compliant lead capture and PIPEDA-aware data handling built in and enforced the same way across every agent — a risk the back office no longer has to police."),
 dict(id="B2", where="Brokerages page · 'Back-Office Reporting That Rolls Up'", rows="51–53", status="ready",
  why="Row 70: sell systems, compliance, reporting.",
  now="Dashboards showing performance by agent, office, or the whole brokerage — without manually collecting numbers every month.",
  new="Dashboards and ROI by channel, by agent, office, or the whole brokerage — without manually collecting numbers every month."),
 dict(id="B3", where="Brokerages page · 'Integrations At Brokerage Scale'", rows="27–29", status="ready",
  why="Custom APIs are 'an advantage for sophisticated brokerages'.",
  now="MLS/DDF feeds, e-signature, and payment processing that work the same whether you're onboarding one agent or fifty.",
  new="MLS/DDF feeds, e-signature, payment processing, and custom API integrations that work the same whether you're onboarding one agent or fifty."),
 dict(id="B4", where="Brokerages page · closing call-to-action", rows="60", status="ready",
  why="Same 'start free' answer.",
  now="Tell NRG AI about your brokerage — we'll map it to the right systems.",
  new="Tell NRG AI about your brokerage — we'll map it to the right systems, and you'll see a live demo before you pay anything."),
]
HOLD = [
 dict(id="X1", where="Rental listings, buildings search, listing enhancements (packaged features)", rows="13, 14, 17", status="hold",
  why="No evidence in our own work that these are packaged offerings today: I found no rentals or buildings-search product, and the sheet itself says 'custom development'. Publishing them would promise something we may not deliver.",
  now="Not on the site.", new="No change until you confirm they're real (D5)."),
 dict(id="X2", where="Any 'starting at' price, show-only discount, or prices anywhere", rows="62–66", status="hold",
  why="Conflicts with your earlier decision to remove all public prices. Nothing here changes until you choose (D3, D4).",
  now="No prices anywhere on the public site.", new="No change."),
]

DECISIONS = [
 dict(id="D1", rows="6", title="What proof can we truthfully add before the show?",
  body="The sheet calls track record RealtyNinja's biggest trust advantage. We have one live case study, and S5 uses it well. Anything more has to be real. Useful, if true and you're comfortable publishing it:",
  opts=["A client name/logo or a short testimonial, with that client's written permission","The year NRGTech started serving clients, or how many live client sites there are","A second, smaller case study (even a before/after on one feature)"],
  rec="Recommended: ship S5 now, and only add what you can stand behind. I won't invent numbers, quotes, or logos."),
 dict(id="D2", rows="57", title="Do you want to commit to a support response time?",
  body="H3 removes 'TBD' with no promise. A specific standard reads stronger, but only if you'll keep it.",
  opts=["No number: 'included with every package' (H3 as written)","A standard you choose, e.g. 'replies within one business day'"],
  rec="Recommended: H3 as written for the show; add a number once you've decided what the team can honour."),
 dict(id="D3", rows="62, 63, 64", title="Prices and a 'starting at' figure",
  body="The sheet's pricing rows are its strongest HIGH items, but they cut against your decision to keep the public site unpriced. For context (internal): the entry package, Solo Starter, is currently $3,600 setup + $100/month, with third-party fees at cost. RealtyNinja's figures ($89/month, $899+ one-time design) are from the sheet and I haven't verified them; they also cover a narrower scope.",
  opts=["A. Stay unpriced. Lean on 'no markup', fixed scope, and plan-within-24-hours (what this proposal does)","B. Publish one 'from' price for the entry package on /packages","C. Keep the site unpriced, and give booth visitors a printed price sheet or a show-only offer"],
  rec="Recommended: A on the site plus C at the booth. It keeps your decision, and price-shoppers get an answer where you can qualify them face to face."),
 dict(id="D4", rows="66", title="A show-only or new-agent offer?",
  body="RealtyNinja publishes referral and new-agent discounts. This is a business decision, not a copy one, so I've drafted nothing.",
  opts=["No offer","An offer you define (I can add it to the booth print and a simple page)"],
  rec="Your call. If yes, tell me the terms and end date."),
 dict(id="D5", rows="11–17", title="Which listing features can we promise clients?",
  body="From our own work: the Ottawa Ideal Homes build has VOW-gated features, sold data, a mortgage calculator, area search, and neighbourhood/community pages. I found no evidence of a packaged rentals product, buildings search, or listing enhancements. Please tell me which you're happy to say we build for clients.",
  opts=["VOW-gated registration and sold search (where the board permits)","Mortgage calculator","AI-powered Ottawa neighbourhood insight","Rentals · Buildings search · Listing enhancements"],
  rec="Recommended: approve the first three in A2 wording ('can be built in'). Leave the fourth out until it exists."),
]

ROWS = [ # (row, category/item, priority, where handled)
 ("6","Track record","high","S5 + D1"),
 ("57","Support ('TBD')","high","H3 + D2"),
 ("60","Free trial","high","H2, S6, A9, T4, B4"),
 ("62","Pricing transparency","high","D3"),
 ("63","Entry price","high","D3"),
 ("11","VOW","med","A2 + D5"),
 ("12","Sold listings","med","A2 + D5"),
 ("13","Rental listings","med","X1 (hold)"),
 ("14","Buildings search","med","X1 (hold)"),
 ("15","Neighbourhood info","med","A2 + D5"),
 ("16","Mortgage calculator","med","A2 + D5"),
 ("17","Listing enhancements","med","X1 (hold)"),
 ("45","Listing-specific ads","med","S4"),
 ("58","Setup","med","A7"),
 ("66","Discounts","med","D4 / X2"),
]
LABEL = {"ready":"Ready","ok":"Needs your OK","hold":"Hold"}

def block(c):
    def fmt(t):
        return "".join(f"<p>{E(l)}</p>" for l in t.split("\n"))
    return f'''<article class="chg" data-status="{c["status"]}" id="{c["id"]}">
  <header><span class="cid">{c["id"]}</span><h3>{E(c["where"])}</h3><span class="pill {c["status"]}">{LABEL[c["status"]]}</span></header>
  <p class="why">{E(c["why"])} <span class="rows">Sheet row{'s' if any(x in c['rows'] for x in ',–') else ''} {E(c["rows"])}</span></p>
  <div class="ba"><div class="now"><h4>Now</h4>{fmt(c["now"])}</div><div class="new"><h4>Proposed</h4>{fmt(c["new"])}</div></div>
</article>'''

def dblock(d):
    opts = "".join(f"<li>{E(o)}</li>" for o in d["opts"])
    return f'''<article class="dec" id="{d["id"]}"><header><span class="cid">{d["id"]}</span><h3>{E(d["title"])}</h3></header>
<p>{E(d["body"])}</p><ul>{opts}</ul><p class="rec">{E(d["rec"])} <span class="rows">Sheet row{'s' if any(x in d['rows'] for x in ',–') else ''} {E(d["rows"])}</span></p></article>'''

def section(idn, title, sub, items):
    return f'<section id="{idn}"><div class="sh"><h2>{E(title)}</h2><p>{E(sub)}</p></div>' + "".join(block(c) for c in items) + '</section>'

allc = HOME+OVERVIEW+SOLO+TEAMS+BROK+HOLD
n_ready=sum(c["status"]=="ready" for c in allc); n_ok=sum(c["status"]=="ok" for c in allc); n_hold=sum(c["status"]=="hold" for c in allc)
rows_html = "".join(f'<tr><td class="num">{r}</td><td>{E(i)}</td><td><span class="pill {"hold" if p=="high" else "ok"} pri">{"HIGH" if p=="high" else "MEDIUM"}</span></td><td>{E(w)}</td></tr>' for r,i,p,w in ROWS)

page = open(os.path.join(HERE,"template.html"),encoding="utf-8").read()
page = (page.replace("%%ROWS%%",rows_html)
 .replace("%%DECISIONS%%","".join(dblock(d) for d in DECISIONS))
 .replace("%%HOME%%",section("home","Homepage","Only what earns a place on the front door: the after-the-lead message, the free-start answer, and two fixes.",HOME))
 .replace("%%OVERVIEW%%",section("solutions","Solutions overview","The main home for the sheet's wording: sharper tiles, a differentiators grid, and one proof card.",OVERVIEW))
 .replace("%%SOLO%%",section("solo","Solutions · Solo Agents","Rewrites the five features and adds a sixth. Keeps the structure, changes the claims.",SOLO))
 .replace("%%TEAMS%%",section("teams","Solutions · Growing Teams","Brings team inbox, call tracking, microsites, and attribution to the surface.",TEAMS))
 .replace("%%BROK%%",section("brokerages","Solutions · Brokerages","Already close to the sheet's 'systems, compliance, reporting'. Small sharpenings only.",BROK))
 .replace("%%HOLD%%",section("hold","Held back on purpose","Not changing these until you decide.",HOLD))
 .replace("%%N_READY%%",str(n_ready)).replace("%%N_OK%%",str(n_ok)).replace("%%N_HOLD%%",str(n_hold)).replace("%%N_TOTAL%%",str(len(allc))))
open(os.path.join(HERE,"proposal.html"),"w",encoding="utf-8").write(page)
print("changes:",len(allc),"ready",n_ready,"needs-OK",n_ok,"hold",n_hold)
