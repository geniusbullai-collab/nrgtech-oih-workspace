# NRGTech weekly social posts: playbook

The scheduled tasks `nrgtech-ig-fb-posts` (Mon + Thu) and `nrgtech-linkedin-post` (Wed) read this file on every run. Keep it current.

**2026-11-03 update (user instruction):** nrgtech.ca relaunched on 2026-10-27 with a new product (NRG Agent), a light theme, 11 "Digital Foundation" solutions and PUBLIC subscription pricing. Posts from now on follow the new site. Everything below was re-verified against the live pages on 2026-11-03 (home, /nrg-agent, /digital-foundation, /pricing, /teams-and-brokerages, /nrg-ai, /about). Re-check the live page before leading a post with a price or a feature.

## Channels
- Instagram `@nrgtech.ca` and the Facebook page (the same image posts to both, with separate captions)
- LinkedIn company page `/company/nrgtechca/`

## Brand (must match nrgtech.ca, LIGHT theme since 2026-10-27)
- Background `#f6f7f9`, cards/surfaces `#fff` and `#f1f3f6`, ink `#13131a`, secondary text `#3b3d48`, muted `#676a76`
- Accents: teal `#4fa7b8` (fills, bubbles, dots), teal ink `#1f7d90` (teal TEXT on light, eyebrows, gradient start), indigo `#6b79d6` (gradient end, second accent)
- Aurora glows on the light background (from the booth slide / live site): teal 20% at 12%/10%, indigo 17% at 88%/88%, teal 10% at 72%/16%; faint dot grid `rgba(19,19,26,.09)`
- Fonts: Inter 400–800 for text; IBM Plex Mono 500/600 for eyebrows, labels and numbers. Local copies are in `_source/fonts/`
- Logo: the three-node mesh icon plus the teal NRGTECH wordmark (`_source/assets/wordmark-teal-hires.png`), same lockup on light; see `icon()` / `lockup()` in `_source/build_posts.py`. The `page()`/`CSS` helpers there are still the OLD dark defaults: override them with a light block (copy `LIGHT` from `Weekly-Posts/2026-11-04-linkedin-meet-nrg-agent/build.py`)
- Visual motifs: phone/chat-card mockups (NRG Agent), numbered 01–11 badges, pill buttons, white cards with 22–44px radius and a soft teal shadow, node-and-line network graphics
- Sizes: Instagram/Facebook 1080×1350 (4:5); LinkedIn 1200×1200 (or 1200×627)
- The dark style (black background) is retired for posts. The already-published LinkedIn covers/profile icon stay as they are.

## What NRGTech sells now (names to use exactly)
- **NRG Agent** = the product: "Your real estate PA, in your pocket." An AI assistant for realtors on the move; lives at nrgtech.ca/nrg-agent and the app at app.nrgtech.ca. **IN DEVELOPMENT with founding members**: always say in development / coming / join the waitlist; integrations are "planned for launch"; never say it is live, never claim results. Voice/phone calls are NOT in the first version.
- **Digital Foundation** = the 11 solutions NRGTech's team builds and runs, which NRG Agent plugs into: 01 Website Design & Development · 02 MLS® & Data Integrations · 03 CRM Build & Automation · 04 SEO, GEO & Technical Optimization · 05 Content & Marketing · 06 Digital Advertising · 07 Branding & Creative · 08 AI Tools for Real Estate · 09 Compliance & Data Handling · 10 Analytics & Reporting · 11 Ongoing Support & Maintenance
- **Packages** = NRG Agent + foundation in one monthly price: Launch, Presence (foundation only, buyable today) · Essentials, Growth, Complete (include NRG Agent, open when it launches). Team and brokerage versions exist.
- **NRG AI** = the free assessment assistant on nrgtech.ca/nrg-ai (NOT the product): a few quick questions, a tailored plan within 24 hours, can quote prices and recommend a package. Don't confuse NRG AI with NRG Agent in copy.
- Company line: "Real Estate's Digital Foundation. Makers of NRG Agent."
- Old URLs are gone: /platform, /solutions, /packages now redirect. Use /nrg-agent, /digital-foundation, /pricing, /teams-and-brokerages, /nrg-ai, /case-studies, /about.

## Voice and rules (non-negotiable)
- Confident, plain-spoken, second person ("you"). No hype, no vague superlatives, no jargon soup.
- **Prices are PUBLIC and allowed since 2026-10-27** (this reverses the old no-pricing rule). Quote them exactly as on nrgtech.ca/pricing (list below), in CAD, "plus tax" where a package is bought, never rounded, never discounted, never invented; "from $X/mo" is fine. Founding-member wording = "lock $49.99/mo for as long as they stay subscribed" (NEVER "for life"). Yearly = "2 months free on NRGTech's part of the price" (the MLS® data connection is billed every month, no annual discount). No setup fees.
- NO invented stats, client counts, results or case studies. Real proof points: Ottawa Ideal Homes (Narges Shahsavarani's own practice, where the platform runs in production) and the two published testimonials (Pouya Davoudi, pouyarealtor.ca; Sonya Schirmacher, sonyaschirmacher.com), quoted verbatim from nrgtech.ca only.
- Only claim features on the verified list below. If something isn't on the list, don't claim it. NRG Agent features are always framed as what it is being built to do.
- One call to action per post. NRG Agent posts → `nrgtech.ca/nrg-agent` (join the waitlist). Pricing/foundation posts → `nrgtech.ca/pricing` or `nrgtech.ca/digital-foundation`. Assessment posts → `nrgtech.ca/nrg-ai`. Teams/brokerages → `nrgtech.ca/teams-and-brokerages` (Book a demo). Instagram: "link in bio".
- Hashtags: 5–8 on Instagram, 3–5 on LinkedIn, 0–3 on Facebook. Never use #REALTOR, #REALTORS or #MLS (trademark rules). Write MLS® and CREA DDF® with the ® sign.
- Canadian spelling (neighbourhood, colour).

## Verified features and claims (from the live site, 2026-11-03)
**NRG Agent (in development)**
- Answers new leads from your website, email and texts with a drafted reply; a morning brief (today's showings, follow-ups due, hot leads); drafts emails, texts and WhatsApp messages in your voice; works with your CRM and calendar; website chat concierge and AI drafting included
- Pro adds live MLS® search and sold data from your phone, valuations with a CMA report, listing alerts for clients, and the Instant Home Evaluation on your site, through the agent's own MLS® data connection (SimplyRETS, board-approved feed, "never scraped"; NRGTech helps with the board approval)
- How it works: 01 Connect (email, calendar, CRM, on Pro your MLS® feed) · 02 Set your voice (how you write, areas you cover, what it may never say; learns from your edits) · 03 Approve and go (every message is a draft you approve with one tap, until you choose to let it send on its own)
- Integrations planned for launch: your website, NRGTech CRM (others to follow), MLS® data via SimplyRETS, Gmail and Outlook, two-way texting, WhatsApp, Google and Outlook calendars, NRG AI website chat
- Canadian by design: CASL built in (every contact carries a consent record, every message has a working unsubscribe); PIPEDA-minded (client data used for your business only, exportable any time); your own MLS® feed; made in Ottawa, priced in CAD, no setup fees
- Terms: month to month, 14-day free trial with no card, yearly = 2 months free on NRGTech's part; domain, content, contacts and photos always belong to the client
- Team: Pro for 5 seats + lead routing across the team, team leaderboard, shared team knowledge (extra agents up to 15). Brokerage: Pro for 15 seats + broker console with compliance review, audit log and office reporting, office-wide lead routing (up to 50). Enterprise: 50+, multi-office, custom integrations, named account manager
- Founding members: the first 20 solo agents lock $49.99/mo for as long as they stay subscribed and help shape what it learns next

**Digital Foundation (sold today, run by NRGTech's team)**
- Websites: mobile-first agent, team and office sites on NRGTech's real estate framework, hosted and secured (Starter: 5 pages, lead form with CASL consent, Google reviews block; Pro: designed to your brand, blog, up to 5 community pages, testimonials, home-evaluation lead form)
- MLS® & data: listing search and sold data on your own site through your own feed; e-sign, booking, payment and custom API connections
- CRM: contacts, pipeline, shared inbox, tasks and reminders, CASL consent records, import from spreadsheets or your old CRM; Automation: nurture sequences, new-listing alerts, birthday and home-anniversary touches
- SEO/GEO: local SEO + Google Business Profile management, citations, monthly ranking report; GEO = structured data, entity and area pages, a monthly check of how ChatGPT, Gemini and Perplexity answer about you
- Content: blog (4 posts/month, AI-drafted and edited by the team), social (12 or 20 designed posts), monthly newsletter, market reports and listing updates, reels pack
- Ads: Google and Meta campaign management, listing boosts, ad spend passed through at cost
- Branding: brand kit, creative studio (flyers, listing presentations, signage)
- AI tools: website AI chat concierge, Instant Home Evaluation with a CMA report per lead, AI content drafting
- Compliance: Compliance Pack (consent forms, unsubscribe handling, privacy policy and terms, consent records, PIPEDA data handling); compliance audit + fix for existing systems
- Analytics: one live dashboard for traffic, leads, sources and ad results + monthly report
- Support: Care Plan and Priority Support
- Onboarding for teams/brokerages: 01 MLS® feed set-up and board IDX/VOW approval · 02 import contacts, consent records and pipelines · 03 training session + playbook · 04 monthly review of routing and response times; "Book a demo" = a 30-minute walk-through with the team's real workflow

**Company / proof**
- Built exclusively for Canadian real estate; "Built for real estate, not retrofitted", "One team, not six vendors", "Transparent, not opaque"
- Founded 2011 (data analytics for the Government of Canada); founder Narges Shahsavarani, a licensed Realtor with 20+ years investing in the Ottawa market, built the platform for her own practice first (Ottawa Ideal Homes) and then opened it to other agents, teams and brokerages. Team: Roozbeh Abbasi (CTO), Sara Jelveh (COO)
- In production at Ottawa Ideal Homes: Home Evaluation with an automatic CMA report, AI property-search assistant, custom CRM and admin hub (inquiries inbox, email from the agent's real mailbox, calendar, blog editor, bulk email, ad campaign management), client portal, mobile-friendly admin, 60+ article resource library
- NOT to be claimed: NRG Agent being live or having users/results, response-time guarantees, voice calls, buildings search, listing enhancements, "pay nothing until you've seen your plan" (replaced by the 14-day trial and public pricing)

## Public price list (CAD, per month unless noted; verified 2026-11-03 on nrgtech.ca/pricing)
- NRG Agent solo: Assist $49.99/mo ($499/yr, no MLS® data) · Pro $128.99/mo ($1,447/yr, includes the $79/mo MLS® data connection) · Team $258/mo (5 seats, +$24.99/seat) · Brokerage $648/mo (15 seats + broker console, +$19.99/seat, includes the $149/mo MLS® connection) · Enterprise custom
- Solo packages: Launch $49.99 ($499/yr, Website Pro + compliance; changed 2026-11-09) · Presence $129 (changed 2026-11-09 from $158) · Essentials $178 · Growth $328 · Complete $578. Team: $49.99 / $228 / $378 / $678 / $1,078. Brokerage: $99 / $498 / $948 / $1,748 / $2,648
- Solutions start at: websites from $19.99, MLS® & data from $14.99, CRM from $19.99, SEO/GEO from $29.99, content from $19.99, ads from $14.99, branding from $19.99, AI tools from $9.99, compliance from $9.99, analytics from $19.99, support from $14.99
- Team/brokerage à-la-carte prices are 2×/4× solo. Prices may change: re-check the live page the day you post.

## Topic bank (pick an unused one or create a new angle; never repeat a message already in the log)
NRG Agent (frame as in development, waitlist CTA):
1. Meet NRG Agent: the PA in your pocket (DONE LinkedIn 2026-11-04)
2. The 7:30 morning brief: start the day knowing who to call first
3. "Every message is a draft you approve": autopilot you control
4. Set your voice: it learns how you write and what it may never say
5. Assist vs Pro: do you need MLS® data in your pocket?
6. Comps from the curb: sold data and a CMA draft between showings
7. The quiet client: follow-ups drafted on the right channel (email / text / WhatsApp)
8. Your own MLS® feed, never scraped: why board-approved data matters
9. PIPEDA-minded: client data for your business only, exportable any time
10. Founding members: 20 solo seats, price locked while subscribed, shape the roadmap
11. For teams: one assistant, lead routing that follows your rules, a leaderboard
12. For brokerages: broker console, compliance review, audit log
13. What NRG Agent does NOT do in v1 (no phone calls, no sending without your say-so): honesty post
Digital Foundation / pricing:
14. Simple, public pricing: two choices and you see your price; no setup fees
15. Build your own: pick one solution or any mix of the 11
16. Launch at $49.99/mo: a professional site for an agent who just needs to be found
17. Presence: website + MLS® search on your own site, without the AI
18. Compliance Pack: consent forms, unsubscribe handling, policies, PIPEDA handling
19. Compliance audit + fix for the site and lists you already have
20. GEO: a monthly check of how ChatGPT, Gemini and Perplexity answer about you (angle must differ from the 2026-09-23 post)
21. Ad spend at cost, domain at cost, SMS at cost: what "no markup" means
22. Yearly billing: 2 months free on NRGTech's part, MLS® data billed monthly (explain why)
23. Team onboarding in four steps: feed, import, train, review
Evergreen (still valid):
24. Speed to lead / follow-up sequences for buyers who aren't ready for 6 months
25. Consent at the source / CASL (new angle only; the 2026-09-30 post covered the consent record)
26. MLS®/CREA DDF® listings on your own site vs. portals (covered on IG/FB 2026-10-08)
27. Founder story: built for a real practice first; founded 2011 in data analytics
28. One team vs six vendors (covered IG/FB launch post 3; new angle only)
29. Seasonal / market-timing angle (year-end planning, spring market prep)
Add new topics here as ideas come up.

## Post log (append one row per post; newest last)
| Date | Channel | Topic / core message | Folder |
|---|---|---|---|
| 2026-09-21 | IG/FB launch kit | Meet NRGTech (intro) | Facebook-Instagram-Posts/ post 1 |
| 2026-09-21 | IG/FB launch kit | After the lead (5-step flow) | Facebook-Instagram-Posts/ post 2 |
| 2026-09-21 | IG/FB launch kit | One team: website + CRM + marketing hub | Facebook-Instagram-Posts/ post 3 |
| 2026-09-21 | IG/FB launch kit | Built for a real practice first (OIH) | Facebook-Instagram-Posts/ post 4 |
| 2026-09-21 | IG/FB launch kit | Start here: NRG AI assessment | Facebook-Instagram-Posts/ post 5 |
| 2026-09-21 | LinkedIn launch | Intro: most sites stop at lead capture, we start there | LinkedIn-Post/ |
| 2026-09-23 | LinkedIn | GEO: buyers ask AI assistants; search vs AI answers comparison — rank vs be cited; SEO + GEO built in | Weekly-Posts/2026-09-23-linkedin-geo-ai-answers/ |
| 2026-09-24 | IG/FB | Myth vs. fact: "a good website is enough". A website catches the lead; a system (routed → followed up → measured) turns it into a client | Weekly-Posts/2026-09-24-igfb-myth-website-enough/ |
| 2026-09-28 | IG/FB | Checklist carousel (3 slides): 5 questions to ask your website provider — own-site MLS® listings, CASL consent, automatic follow-up, ROI by channel, demo before you pay | Weekly-Posts/2026-09-28-igfb-checklist-5-questions/ |
| 2026-09-30 | LinkedIn | CASL: consent is a record, not a checkbox. Burden of proof is on the sender; a usable record = who / what / when / where, captured at the source with the lead | Weekly-Posts/2026-09-30-linkedin-casl-consent-record/ |
| 2026-10-01 | IG/FB | Feature spotlight (UI mockup): Home Evaluation turns "What's my home worth?" into a seller lead, with a CMA report built automatically; live at Ottawa Ideal Homes | Weekly-Posts/2026-10-01-igfb-home-evaluation-cma/ |
| 2026-10-06 | IG/FB | Audience-specific (solo agents; big-type statement + "You / Your system" two-lane diagram): you can't answer every lead mid-showing, your system can — consent captured, follow-up sent, saved in your CRM | Weekly-Posts/2026-10-06-igfb-solo-agent-mid-showing/ |
| 2026-10-07 | LinkedIn | ROI by channel: which channel brought your last client (not your last lead)? Source recorded when the lead arrives, kept attached through follow-up, reported by channel on clients; source-to-client path diagram | Weekly-Posts/2026-10-07-linkedin-roi-by-channel/ |
| 2026-10-08 | IG/FB | Problem → solution (two stacked flow diagrams, "Without" dimmed / "With NRGTech" lit): every visitor you send to a portal is a lead you hand away; MLS®/CREA DDF® search on your own site keeps the visitor and the inquiry (Your site → MLS® search → Your lead) | Weekly-Posts/2026-10-08-igfb-portal-vs-own-site/ |
| 2026-10-13 | IG/FB | Founder / proof (big-number statement + "library" of real article-title chips): 60+ articles on one brokerage's site (OIH), built as long-term SEO; each answers a question buyers/sellers search for; an ad stops when you stop paying, an article keeps answering; SEO built in, not bolted on | Weekly-Posts/2026-10-13-igfb-resource-library-seo/ |
| 2026-10-14 | LinkedIn | Operations lesson from OIH (inbox UI mockup card): an inquiry you can't find is one you can't answer; missed leads are a "where is it?" problem, not a speed problem; every inquiry type in one inbox, routed, consent + source recorded, reply from your own mailbox | Weekly-Posts/2026-10-14-linkedin-one-inbox/ |
| 2026-10-22 | IG/FB (manual reel) | Booth video from the Ottawa Real Estate Show, booth 26: "so you build websites?" — no, we build the AI agent behind the website that connects site, CRM, MLS® search, marketing and follow-up; a website is where a lead arrives, what happens after decides whether it becomes a client | Reel-Covers/ (cover) |
| 2026-11-04 | LinkedIn | Meet NRG Agent (first post under the new offer, light theme): your real estate PA in your pocket; morning brief, drafted lead replies and follow-ups you approve, Pro adds live MLS®/sold data/CMA from your own feed; CASL/PIPEDA built in; in development with founding members, from $49.99/mo CAD, 14-day trial; CTA nrgtech.ca/nrg-agent waitlist; phone chat-card mockup | Weekly-Posts/2026-11-04-linkedin-meet-nrg-agent/ |
| 2026-11-03 | IG/FB | NRG Agent spotlight (first IG/FB post on the light theme; big-type statement + draft-approval UI card with Approve/Edit and a tap ripple): every message is a draft you approve with one tap, drafted in your voice; it learns from your edits; it sends on its own only when you say so; in development, waitlist CTA nrgtech.ca/nrg-agent (topic 3) | Weekly-Posts/2026-11-03-igfb-draft-you-approve/ |
