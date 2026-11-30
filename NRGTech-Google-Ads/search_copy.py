#!/usr/bin/env python3
"""The Search campaign's copy and keywords, with Google Ads length limits checked.
Run: python3 search_copy.py   -> prints every string over its limit (none expected) and a summary.
Limits: headline 30, description 90, sitelink text 25 + two 35-char lines, callout 25, snippet value 25,
        price item header 25 + description 25, video headline 15, long headline 90, description 70, CTA 10."""

ADGROUPS = [
 {"name": "NRG Agent · AI assistant", "url": "https://nrgtech.ca/nrg-agent",
  "keywords": ['"ai assistant for realtors"', '"ai assistant for real estate agents"', '"real estate ai assistant"', '"ai for realtors"',
               '"ai for real estate agents"', '"real estate ai app"', '"ai tools for real estate agents"', '"chatgpt for realtors"',
               '"real estate virtual assistant ai"', '"ai real estate agent software"', '[nrg agent]'],
  "headlines": ["AI Assistant for Realtors", "Real Estate PA in Your Pocket", "NRG Agent: Free 14-Day Trial", "No Card Needed to Start",
                "Answers Your Leads for You", "Morning Brief, Every Day", "Follow-Ups in Your Voice", "Live MLS® Data on Your Phone",
                "Built for Canadian Realtors", "From $49.99/mo, Priced in CAD", "CASL Built In, PIPEDA-Minded", "Every Message Is a Draft",
                "Works With Gmail & Outlook", "Start Your Free Trial Today", "Made in Ottawa, Canada"],
  "pins": {"1": ["AI Assistant for Realtors", "Real Estate PA in Your Pocket"], "2": ["NRG Agent: Free 14-Day Trial", "No Card Needed to Start"]},
  "descriptions": ["NRG Agent answers leads, briefs you every morning and drafts follow-ups from your phone.",
                   "AI assistant for Canadian realtors. 14-day free trial, no card needed. From $49.99/mo CAD.",
                   "Every message is a draft you approve with one tap. CASL consent built into every contact.",
                   "Pro adds live MLS® search, sold data and CMA valuations through your board-approved feed."]},
 {"name": "Real estate CRM", "url": "https://nrgtech.ca/digital-foundation#crm",
  "keywords": ['"real estate crm canada"', '"crm for realtors"', '"crm for real estate agents"', '"best crm for real estate agents"',
               '"real estate crm software"', '"realtor crm"', '"real estate crm with mls integration"', '"real estate lead follow up software"',
               '"follow up boss alternative"', '"kvcore alternative"', '"crm for real estate teams"'],
  "headlines": ["Real Estate CRM Made in Canada", "CRM for Realtors, $29.99/mo", "Pipeline, Inbox and Reminders", "CASL Consent Records Built In",
                "Import From Your Old CRM", "Add NRG Agent, Your AI PA", "Nurture Sequences & Alerts", "No Setup Fees, Month to Month",
                "Priced in CAD, Plus Tax", "One Team, Not Six Vendors", "Website, MLS® and CRM Together", "Built for Canadian Realtors",
                "See Public Pricing Today", "Leads Land in Your Pipeline", "Birthday & Anniversary Touches"],
  "pins": {"1": ["Real Estate CRM Made in Canada", "CRM for Realtors, $29.99/mo"]},
  "descriptions": ["A CRM built for real estate: contacts, pipeline, inbox, tasks and CASL consent records.",
                   "NRGTech CRM from $29.99/mo CAD. Automation adds nurture sequences and new-listing alerts.",
                   "Import from spreadsheets or your old CRM. Add NRG Agent to reply to leads for you.",
                   "Public pricing in CAD, no setup fees, month to month. Built and run by NRGTech's team."]},
 {"name": "Realtor websites · MLS®", "url": "https://nrgtech.ca/digital-foundation#website",
  "keywords": ['"realtor website design"', '"real estate agent website canada"', '"real estate website design canada"', '"idx website canada"',
               '"mls website for realtors"', '"real estate website with mls search"', '"ddf website"', '"crea ddf integration"',
               '"real estate agent website builder"', '"website for realtors"', '"real estate website developer"'],
  "headlines": ["Agent Websites From $19.99/mo", "MLS® Search on Your Own Site", "Mobile-First Real Estate Sites", "Hosted, Secured, Run for You",
                "Built for Canadian Realtors", "Your Own Board-Approved Feed", "Lead Forms With CASL Consent", "Website Pro: Blog & Area Pages",
                "Home Evaluation Lead Form", "No Setup Fees, Month to Month", "Your Domain Stays Yours", "Google Reviews Block Included",
                "Add NRG Agent, Your AI PA", "See Public Pricing Today", "Priced in CAD, Plus Tax"],
  "pins": {"1": ["Agent Websites From $19.99/mo", "MLS® Search on Your Own Site"]},
  "descriptions": ["Mobile-first agent, team and office sites on a real estate framework, hosted and secured.",
                   "Website Starter from $19.99/mo: 5 pages, hosting, SSL, CASL lead form and basic SEO.",
                   "MLS® search and sold data on your site through your board-approved feed, never scraped.",
                   "Website Pro: your brand, blog, community pages, testimonials and a home-evaluation form."]},
 {"name": "Real estate marketing services", "url": "https://nrgtech.ca/digital-foundation",
  "keywords": ['"real estate marketing agency canada"', '"digital marketing for realtors"', '"real estate marketing services"',
               '"marketing for real estate agents canada"', '"realtor seo services"', '"seo for real estate agents"',
               '"social media management for realtors"', '"real estate lead generation canada"', '"google ads for realtors"', '"real estate content marketing"'],
  "headlines": ["Realtor Marketing Done for You", "11 Solutions, One Team", "SEO, GEO and Google Profile", "Blog, Social, Newsletters",
                "Google & Meta Ads Managed", "Ad Spend Passed at Cost", "Solutions From $9.99/mo CAD", "Built for Canadian Realtors",
                "Be Found by AI Answer Engines", "Monthly Report, Live Dashboard", "Content in Your Voice", "One Team, Not Six Vendors",
                "No Setup Fees, Month to Month", "Pick One Service or All 11", "See Public Pricing Today"],
  "pins": {"1": ["Realtor Marketing Done for You", "11 Solutions, One Team"]},
  "descriptions": ["Eleven solutions run by our team: websites, MLS® data, CRM, SEO and GEO, content and ads.",
                   "Local SEO and Google Business Profile from $39.99/mo. GEO gets you cited by AI answers.",
                   "Blog posts, social and newsletters in your voice, drafted by AI and edited by our team.",
                   "Google and Meta campaigns managed for you, ad spend passed through at cost, in CAD."]},
 {"name": "Brand", "url": "https://nrgtech.ca/",
  "keywords": ['[nrgtech]', '"nrgtech"', '[nrg agent]', '"nrg agent"', '[nrg tech]', '"nrgtech.ca"', '[nrg agent app]', '[nrg ai agent]'],
  "headlines": ["NRGTech, Makers of NRG Agent", "NRG Agent: Free 14-Day Trial", "Real Estate Digital Foundation", "AI Assistant for Realtors",
                "See Public Pricing Today", "Built for Canadian Realtors", "Websites, MLS®, CRM, Marketing", "Made in Ottawa, Canada",
                "No Card Needed to Start", "Book a Demo for Your Team", "Free Assessment From NRG AI", "Case Studies & Testimonials",
                "Teams & Brokerages Welcome", "One Team, Not Six Vendors", "Start Your Free Trial Today"],
  "pins": {"1": ["NRGTech, Makers of NRG Agent"]},
  "descriptions": ["NRG Agent, the AI real estate PA, plus websites, MLS® data, CRM and marketing under it.",
                   "Public pricing, no setup fees, month to month. 14-day NRG Agent trial, no card needed.",
                   "Built in Ottawa for Canadian agents, teams and brokerages. CASL and PIPEDA built in.",
                   "Ask NRG AI for a free tailored plan, or book a 30-minute demo for your team or brokerage."]},
]

SITELINKS = [("NRG Agent", "https://nrgtech.ca/nrg-agent", "Your real estate PA in your pocket", "14-day free trial, no card"),
             ("Pricing", "https://nrgtech.ca/pricing", "Public prices in CAD, no setup fees", "Solo, team and brokerage plans"),
             ("Digital Foundation", "https://nrgtech.ca/digital-foundation", "11 solutions, run by our team", "Websites, MLS®, CRM, SEO, content"),
             ("Teams & Brokerages", "https://nrgtech.ca/teams-and-brokerages", "Lead routing and a broker console", "Book a 30-minute demo"),
             ("Case Studies", "https://nrgtech.ca/case-studies", "Real agents on the platform", "Pouya, Sonya and Ottawa Ideal Homes"),
             ("Free Assessment", "https://nrgtech.ca/nrg-ai", "A few questions, a tailored plan", "Within 24 hours, no obligation")]
CALLOUTS = ["14-day free trial", "No card needed", "Priced in CAD", "No setup fees", "Month to month", "CASL built in", "Made in Ottawa", "Your own MLS® feed"]
SNIPPET = ("Services", ["Website design", "MLS® integration", "CRM", "SEO & GEO", "Content", "Ads management", "Branding", "AI tools", "Compliance", "Analytics", "Support"])
PRICES = [("NRG Agent Assist", "AI PA, no MLS® data", "49.99", "https://nrgtech.ca/pricing"),
          ("NRG Agent Pro", "Adds live MLS® data", "128.99", "https://nrgtech.ca/pricing"),
          ("Launch package", "Website Pro + compliance", "49.99", "https://nrgtech.ca/pricing?tab=packages"),
          ("Presence package", "Website + MLS® search", "129", "https://nrgtech.ca/pricing?tab=packages")]
NEGATIVES = ["jobs", "job", "salary", "career", "careers", "course", "courses", "license", "licence", "exam", "school", "training", "become a realtor",
             "how to become", "template", "templates", "download", "wordpress theme", "theme", "zillow", "realtor.ca", "homes for sale", "house for sale",
             "houses for sale", "condos for sale", "for rent", "rental", "apartment", "mortgage", "near me", "top realtors", "best realtor", "wikipedia",
             "reddit", "definition", "meaning", "what is", "india", "usa", "uk", "australia", "lawyer", "appraiser", "home evaluation", "house value",
             "home value", "pdf", "resume", "prompts", "free crm", "open source"]
VIDEO = [("headline", 15, ["Try NRG Agent", "AI for realtors"]), ("cta", 10, ["Start free", "Free trial"]),
         ("long headline", 90, ["NRG Agent answers your leads, briefs you every morning and drafts your follow-ups.",
                                "The AI assistant for Canadian realtors on the move. 14-day free trial, no card needed."]),
         ("description", 70, ["For Canadian realtors. 14-day free trial, no card. From $49.99/mo.",
                              "Lead replies, morning brief, follow-ups and live MLS® data."])]

def check():
    bad = 0
    def c(kind, s, lim):
        nonlocal bad
        if len(s) > lim: bad += 1; print(f"OVER {kind} {len(s)}/{lim}: {s}")
    for g in ADGROUPS:
        assert len(g["headlines"]) == 15 and len(g["descriptions"]) == 4, g["name"]
        assert len(set(g["headlines"])) == 15, ("duplicate headline", g["name"])
        for h in g["headlines"]: c("headline", h, 30)
        for d in g["descriptions"]: c("description", d, 90)
        for p, hs in g["pins"].items():
            for h in hs: assert h in g["headlines"], (g["name"], h)
    for t, u, l1, l2 in SITELINKS: c("sitelink", t, 25); c("sitelink line", l1, 35); c("sitelink line", l2, 35)
    for s in CALLOUTS: c("callout", s, 25)
    for s in SNIPPET[1]: c("snippet", s, 25)
    for h, d, p, u in PRICES: c("price header", h, 25); c("price desc", d, 25)
    for kind, lim, items in VIDEO:
        for s in items: c("video " + kind, s, lim)
    n_kw = sum(len(g["keywords"]) for g in ADGROUPS)
    print(f"checked: {len(ADGROUPS)} ad groups, {n_kw} keywords, {len(NEGATIVES)} negatives, {sum(len(g['headlines']) for g in ADGROUPS)} headlines; over limit: {bad}")
    return bad

if __name__ == "__main__":
    raise SystemExit(1 if check() else 0)
