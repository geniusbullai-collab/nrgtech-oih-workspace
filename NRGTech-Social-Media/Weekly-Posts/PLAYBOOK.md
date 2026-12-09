# NRGTech weekly social posts: playbook

The scheduled tasks `nrgtech-ig-fb-posts` (Mon + Thu) and `nrgtech-linkedin-post` (Wed) read this file on every run. Keep it current.

**2026-11-03 update (user instruction):** nrgtech.ca relaunched on 2026-10-27 with a new product (NRG Agent), a light theme, 11 "Digital Foundation" solutions and PUBLIC subscription pricing. Posts from now on follow the new site. Everything below was re-verified against the live pages on 2026-11-03 (home, /nrg-agent, /digital-foundation, /pricing, /teams-and-brokerages, /nrg-ai, /about). Re-check the live page before leading a post with a price or a feature.

**2026-11-24 update (Roozbeh's decision): NRG Agent is LIVE.** Anyone can start a 14-day free trial, no card, at nrgtech.ca/nrg-agent. Every NRG Agent post now ends on that trial, never on a waitlist. The same day, false feature claims were removed from the site; the NRG Agent claims below were rewritten from the code-checked fact sheet (`_team/reports/2026-11-24-nrg-agent-feature-facts.md`) and the live pages (/nrg-agent, /pricing, /teams-and-brokerages, fetched 2026-11-24). **If a scheduled task's own prompt still says "in development" or "waitlist", that wording is out of date: this file wins.**

**2026-12-07 update (Roozbeh): NRG Agent Team and Brokerage are LIVE and the LinkedIn task now makes a VIDEO + an IMAGE every week.** The Today + Team program shipped 2026-12-03/04: Today v2 for every plan, Team Today, lead routing, goals/GCI/leaderboard, the brokerage Office Today with a compliance review queue and an audit log. Team and Brokerage sell with Subscribe and the 14-day trial (no plan is "Book a demo" only any more; a 30-minute demo is still offered). The claims below were re-checked on 2026-12-07 against nrgtech.ca/nrg-agent and /teams-and-brokerages and the fact-sheet addenda for 2026-12-03 and 2026-12-04. **Before every post, check what is new** (see "Fresh-features check" below): NRG Agent ships fast, and the newest live feature is usually the best topic.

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
- **NRG Agent** = the product: "Your real estate PA, in your pocket." An AI assistant for realtors on the move; lives at nrgtech.ca/nrg-agent and the app at app.nrgtech.ca. **LIVE (open since 2026-11-05; Roozbeh confirmed on 2026-11-24 that posts present it as live): 14-day free trial, no card, month to month.** Say it is live and available now. Live features go in the present tense, exactly as on the verified list below; anything not built yet is said with the word "planned" or left out. Never write "in development", "coming soon", "launching", "join the waitlist" or "planned for launch". Never claim users, results, time saved or client counts. Voice/phone calls are NOT in the first version.
- **Digital Foundation** = the 11 solutions NRGTech's team builds and runs, which NRG Agent plugs into: 01 Website Design & Development · 02 MLS® & Data Integrations · 03 CRM Build & Automation · 04 SEO, GEO & Technical Optimization · 05 Content & Marketing · 06 Digital Advertising · 07 Branding & Creative · 08 AI Tools for Real Estate · 09 Compliance & Data Handling · 10 Analytics & Reporting · 11 Ongoing Support & Maintenance
- **Packages** = NRG Agent + foundation in one monthly price: Launch, Presence (foundation only, no NRG Agent; "Subscribe" online today) · Essentials, Growth, Complete (include NRG Agent Pro; the button on /pricing is "Start free trial": the client starts the NRG Agent trial and NRGTech's team sets the bundle up with them after). Team and brokerage versions exist and work the same way. (The /pricing package intro still says "open at launch"; that line is stale, don't repeat it.)
- **NRG AI** = the free assessment assistant on nrgtech.ca/nrg-ai (NOT the product): a few quick questions, a tailored plan within 24 hours, can quote prices and recommend a package. Don't confuse NRG AI with NRG Agent in copy.
- Company line: "Real Estate's Digital Foundation. Makers of NRG Agent."
- Old URLs are gone: /platform, /solutions, /packages now redirect. Use /nrg-agent, /digital-foundation, /pricing, /teams-and-brokerages, /nrg-ai, /case-studies, /about.

## Voice and rules (non-negotiable)
- Confident, plain-spoken, second person ("you"). No hype, no vague superlatives, no jargon soup.
- **Prices are PUBLIC and allowed since 2026-10-27** (this reverses the old no-pricing rule). Quote them exactly as on nrgtech.ca/pricing (list below), in CAD, "plus tax" where a package is bought, never rounded, never discounted, never invented; "from $X/mo" is fine. Founding-member wording = "lock $49.99/mo for as long as they stay subscribed" (NEVER "for life"). Yearly = "2 months free on NRGTech's part of the price" (the MLS® data connection is billed every month, no annual discount). No setup fees.
- NO invented stats, client counts, results or case studies. Real proof points: Ottawa Ideal Homes (Narges Shahsavarani's own practice, where the platform runs in production) and the two published testimonials (Pouya Davoudi, pouyarealtor.ca; Sonya Schirmacher, sonyaschirmacher.com), quoted verbatim from nrgtech.ca only.
- Only claim features on the verified list below. If something isn't on the list, or is on the "NOT to be claimed" list, don't claim it. NRG Agent: live features in the present tense; planned features only with the word "planned", and never as the hook of a post. It **drafts**; it does not "answer", "reply to" or "send to" clients by itself (the one exception is the optional overnight first reply, described below).
- One call to action per post. NRG Agent posts → `nrgtech.ca/nrg-agent`, CTA "Start your 14-day free trial, no card" (never a waitlist). Package posts that include NRG Agent (Essentials/Growth/Complete) → `nrgtech.ca/pricing`, same trial CTA. Pricing/foundation posts → `nrgtech.ca/pricing` or `nrgtech.ca/digital-foundation`. Assessment posts → `nrgtech.ca/nrg-ai`. Teams/brokerages → `nrgtech.ca/teams-and-brokerages`, CTA "Start your 14-day free trial, no card" (since 2026-12-04; "Book a demo" only as a soft secondary line in the body, never a second CTA). Instagram: "link in bio".
- Hashtags: 5–8 on Instagram, 3–5 on LinkedIn, 0–3 on Facebook. Never use #REALTOR, #REALTORS or #MLS (trademark rules). Write MLS® and CREA DDF® with the ® sign.
- Canadian spelling (neighbourhood, colour).

## Verified features and claims (NRG Agent rewritten 2026-11-24 from the code-checked fact sheet and the live /nrg-agent, /pricing and /teams-and-brokerages pages; Digital Foundation and company lists from the live site, 2026-11-03)
**NRG Agent (live; 14-day free trial, no card)** Use the site's wording; the phrases in quotes are on nrgtech.ca/nrg-agent today.
- Lead replies: "Drafts first replies to new leads from your site and lead emails" (website form leads, and portal lead emails such as Realtor.ca that arrive in Outlook). A new website lead becomes a client record with a to-do and a drafted reply to send. The draft does not include listing suggestions.
- Morning brief: a push notification in the app at 7:30 by default (the agent can move it between 6:00 and 9:00, or turn it off): today's calendar (showings are the appointments on it), to-dos due or overdue, clients waiting on a follow-up, new emails and texts, drafts waiting for a tap, new listings for buyers (Pro), birthdays and home anniversaries, and one suggested first move. Evening wrap at 9 pm: what got done, what's waiting, tomorrow's first move. (No email or SMS version of the brief; no lead ranking.)
- Drafting: "Drafts emails and texts in your voice, sent with one tap." Email sends from the agent's own Outlook mailbox; texts go through two-way texting on the agent's own number. Inbound texts land in the app; tap Reply and a draft is ready.
- Today screen: "Your calendar, what's overdue, what's waiting for your tap, and the texts and emails that came in." Clients with no contact for 10 days show up there and in the brief; ask, and a friendly nudge is drafted in your voice.
- Chat: tell it about a client, ask for a to-do, a draft, the land transfer tax or a mortgage estimate; "It keeps the record." Ask for a route between showings and it returns the stop order, drive times and a Maps link. It also makes documents (PDF, Word, PowerPoint), finds files to attach, keeps deal records with a deal sheet, and builds a brand kit.
- Connections live today: Outlook email, Google and Outlook calendars (read: shown on Today and in the brief), Follow Up Boss (contacts imported, with birthdays and closing anniversaries), Mailchimp ("Newsletter consent, kept in sync"), two-way texting, leads from your site's forms, OneDrive files; on Pro, your own MLS® feed via SimplyRETS. The agent connects them "a step each"; NRGTech helps with the board approval for the feed.
- Pro adds: "Live MLS® search and sold data, from your phone"; "Valuations with a CMA report, in minutes" (a CMA draft to review, built from the feed's comparables); "New-listing alerts matched to your buyers" (the alert goes to the agent, who can ask for a note to the client).
- How it works: 01 Connect · 02 Set your voice ("Tell it how you write, which areas you cover and what it may never say. It remembers what you tell it.") · 03 Approve and go ("Every message is a draft you approve with one tap. Optional: overnight first replies to new leads.")
- Autopilot: off by default; when the agent switches it on, the only thing it sends alone is the first reply to a new lead between 9 pm and 8 am. Everything else waits for a tap.
- Planned (say "planned", never present tense): WhatsApp (after Meta approval), voice (a later add-on), Enterprise multi-office routing and reporting. Sending from Gmail is "coming soon" on the live page (2026-12-07): say "coming soon" or leave it out.
- Today (all plans, live 2026-12-03): tiles, a ranked "Needs you" list (drafted replies and texts first, then deadlines and overdue to-dos), the day's schedule merged from the calendar, pipeline, active buyers, closings soon from deal records, and "Stay in touch" from Follow Up Boss birthdays and anniversaries. Deal records with a deal sheet; yearly GCI goal with pace (amounts hidden until you tap Show amounts).
- Today "Needs you" sheet (all plans, LIVE 2026-12-07 build 15:38:14Z; source memory `project_nrg_agent_lead_listing_bridge`, added 2026-12-09): tap any row on Today and it opens in place: a drafted reply can be read, edited, sent, reworked in chat, marked handled or dismissed; a to-do can be edited, snoozed, marked done or deleted. Signed-in phone click-through still open on the status board (2026-12-09).
- Website leads keep the listing (LIVE 2026-12-07, same source): when a lead from your site's form is about a listing, the to-do, the drafted reply's context, the client record and the chat card name the listing (address, price, beds/baths, MLS® number, link); ask the chat for recent leads and it brings the inquiry back. Only where the site's form sends the listing (NRGTech-built sites); say "a lead about a listing arrives with the listing", never a promise for any website.
- Canadian by design: CASL built in ("Every contact carries a consent record, and nothing goes to a client who has opted out"); PIPEDA-minded (client data used for your business only, exportable any time); your own MLS® feed, "never scraped"; made in Ottawa, priced in CAD, no setup fees
- Terms: month to month, 14-day free trial with no card, yearly = 2 months free on NRGTech's part; domain, content, contacts and photos always belong to the client
- Team (LIVE, Subscribe + 14-day trial since 2026-12-03): NRG Agent Pro for 5 agents on one account, "Invite your agents from the app", extra agents $24.99/mo each up to 15. "Lead routing with a 15-minute no-reply hand-off" (rules by source, language, round robin or a named agent; the lead moves once, the owner gets an alert; routing log; owner can reassign), "Team Today, leaderboard, goals and GCI" (Me / Team switch, "Needs the team lead", agent performance, everyone's schedule, nudge a teammate), "Shared team facts in every agent's assistant", Monday team brief, CSV export.
- Brokerage (LIVE, Subscribe + 14-day trial since 2026-12-04, 15 seats from day one): "Teams inside the office, each with a team lead", "Office Today with a compliance review queue" (deals missing records or signatures, flagged for the broker to approve or send back), "Audit log, office report and routing by team", extra agents $19.99/mo each up to 50. Enterprise: more than 50 agents, several offices or custom integrations; priced on request ("Talk to us"); multi-office routing and reporting is planned.
- Founding members: the first 20 solo agents lock $49.99/mo for as long as they stay subscribed and help shape what comes next. Never say how many founding places are left.
- Hold until Roozbeh decides (don't feature in posts): "Website chat concierge and AI drafting included" (Assist) and "Instant Home Evaluation on your site included" (Pro). These are Digital Foundation builds done by NRGTech's team, not features a trial user gets in the app.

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
- Onboarding for teams/brokerages: 01 MLS® feed set-up and board IDX/VOW approval · 02 import contacts, consent records and pipelines · 03 training session + playbook · 04 a monthly look at how leads were handled, response times and what to change; "Book a demo" = a 30-minute walk-through with the team's real workflow

**Company / proof**
- Built exclusively for Canadian real estate; "Built for real estate, not retrofitted", "One team, not six vendors", "Transparent, not opaque"
- Founded 2011 (data analytics for the Government of Canada); founder Narges Shahsavarani, a licensed Realtor with 20+ years investing in the Ottawa market, built the platform for her own practice first (Ottawa Ideal Homes) and then opened it to other agents, teams and brokerages. Team: Roozbeh Abbasi (CTO), Sara Jelveh (COO)
- In production at Ottawa Ideal Homes: Home Evaluation with an automatic CMA report, AI property-search assistant, custom CRM and admin hub (inquiries inbox, email from the agent's real mailbox, calendar, blog editor, bulk email, ad campaign management), client portal, mobile-friendly admin, 60+ article resource library
- NOT to be claimed (updated 2026-11-24): NRG Agent users, results, time saved or client counts; response-time guarantees; voice or phone calls; buildings search; listing enhancements; "pay nothing until you've seen your plan" (replaced by the 14-day trial and public pricing). For NRG Agent also never claim: email open or click tracking, read receipts, "they opened your email"; WhatsApp sending or receiving; Gmail as working today (it is "coming soon"); learning from your edits ("it learns how you write"); "hot leads", lead scoring or "who to call first"; nudges or follow-ups drafted automatically; listing suggestions inside lead replies ("three similar homes"); "answers your leads" or replies to texts by itself; an unsubscribe link on every message; booking showings or creating calendar events; an automatic daily route; listing alerts sent to clients; posting to social media; e-signature; multi-office routing or reporting; any speed-to-lead, GCI or response-time figure (the app measures them per customer; never publish a number). Screens from `_checks/preview/` hold seeded sample data (names, dollar figures, minutes): never put them in a post.

## Public price list (CAD, per month unless noted; re-verified 2026-11-24 on nrgtech.ca/pricing and /nrg-agent, no changes since 2026-11-09)
- NRG Agent solo: Assist $49.99/mo ($499/yr, no MLS® data) · Pro $128.99/mo ($1,447/yr, includes the $79/mo MLS® data connection) · Team $258/mo ($2,738/yr; 5 seats, +$24.99/seat up to 15; includes the $79/mo MLS® connection) · Brokerage $648/mo ($6,778/yr; 15 seats, +$19.99/seat up to 50; includes the $149/mo MLS® connection) · Enterprise custom (re-checked 2026-12-07)
- Solo packages: Launch $49.99 ($499/yr, Website Pro + Compliance Pack + hosting and security; changed 2026-11-09) · Presence $129 ($1,448/yr; changed 2026-11-09 from $158) · Essentials $178 ($1,938/yr) · Growth $328 ($3,438/yr) · Complete $578 ($5,938/yr). Team: $49.99 / $228 / $378 / $678 / $1,078. Brokerage: $99 / $498 / $948 / $1,748 / $2,648
- Solutions start at: websites from $19.99, MLS® & data from $14.99, CRM & automation from $19.99 (the NRGTech CRM itself is $29.99), SEO/GEO from $29.99, content from $19.99, ads from $14.99, branding from $19.99, AI tools from $9.99, compliance from $9.99, analytics from $19.99, support from $14.99
- Team/brokerage à-la-carte prices are 2×/4× solo. Prices may change: re-check the live page the day you post.

## Fresh-features check (do this before picking a topic, every run)
1. Read `.claude/memory/status_nrg_agent.md` ("Recently done" and the In-flight rows marked LIVE) and the newest "Update" sections at the end of `_team/reports/2026-11-24-nrg-agent-feature-facts.md`.
2. Fetch the live pages and strip the tags: nrgtech.ca/nrg-agent, /teams-and-brokerages, /pricing (curl with a browser user agent works). Only what the live page or the fact sheet shows as live may be said in the present tense.
3. If something went live since the last post in the log and isn't on the verified list below, add it to the list with the date and source, then prefer it as the topic (a narrow angle, one feature per post).
4. If the live page and this file disagree, the live page wins for wording and prices; note the change here.

## Weekly video (LinkedIn, since 2026-12-07)
- Every LinkedIn post gets a 1080×1080 MP4 as well as the 1200×1200 image. Aim for 25–40 s in 4–6 scenes: a hook (the problem, in one line), 2–3 scenes on the feature, then the end card (CTA URL, price line, "14-day free trial, no card").
- Build it with `_source/video_kit.py` from a `video.py` in the post folder (copy `Weekly-Posts/2026-12-07-linkedin-team-lead-routing/video.py`). Scene types: statement + pills, cards, flow diagram, end card. The voice is Kokoro `af_heart` (the voice of the NRG Agent ads), and captions run word by word, so the video works muted. Run `NRG_TMP=<scratchpad> python3 video.py --sheet`: it prints the path of a contact sheet (one frame per second). Read the sheet, and pull single frames with the bundled ffmpeg (`-ss <s> -frames:v 1`) to check that nothing overlaps or clips and the text is readable.
- Every spoken and on-screen line follows the same claim rules as the text. Never use app screenshots from `_checks/preview/` (seeded sample data). Draw illustrative UI with no names and no numbers beyond the published plan facts. Spell numbers out in the narration where the voice might misread them (`tts_text` in the kit holds the substitutions; add new ones there). **Voice cache gotcha (2026-12-09):** the kit caches each scene's voice by key + scene number, NOT by the text, so after changing a `vo` line delete `<NRG_TMP>/<key>_s*` before re-rendering, or the old narration is reused. Scenes with cards can set `cards_y` to move the cards down (added 2026-12-09).
- On LinkedIn the video is the main post (one post takes a video OR images). The image is for a reshare later in the week or another day; post.md says which to post.

## Topic bank (pick an unused one or create a new angle; never repeat a message already in the log)
NRG Agent (LIVE: present tense, CTA "Start your 14-day free trial, no card" at nrgtech.ca/nrg-agent; never a waitlist):
1. Meet NRG Agent: the PA in your pocket (DONE LinkedIn 2026-11-04, as "in development"; a new "it's live, try it free for 14 days" angle is fine)
2. The 7:30 morning brief: your showings, follow-ups due, new leads and drafts waiting for your tap, before your coffee
3. "Every message is a draft you approve" (DONE IG/FB 2026-11-03; new angle only: the one optional exception is the overnight first reply to a new lead)
4. Set your voice: tell it how you write, which areas you cover and what it may never say; it remembers what you tell it
5. Assist vs Pro: do you need MLS® data in your pocket?
6. Comps from the curb: sold comps and a CMA draft between showings (Pro). HOLD: don't use until Roozbeh clears it (CMA accuracy fixes in progress 2026-11-24)
7. The quiet client: clients you haven't contacted in 10 days show up on Today; ask, and a nudge is drafted by email or text
8. Your own MLS® feed, never scraped: why board-approved data matters
9. PIPEDA-minded: client data for your business only, exportable any time
10. Founding members: the first 20 solo agents lock $49.99/mo for as long as they stay subscribed and help shape what comes next
11. Team + Brokerage launch: routing with the 15-minute hand-off, Team Today, Office Today (DONE LinkedIn 2026-12-07; next angles must be narrower, see 38–44)
12. For brokerages: 15 agents on one account, the $149/mo MLS® connection included, set-up in four steps (feed, import, train, review). CTA: trial at /teams-and-brokerages
13. What NRG Agent does NOT do (honesty post): no phone calls; nothing goes out unless you tap Send, apart from the optional overnight first reply; WhatsApp and Gmail are planned
14. Texts in, drafts out: two-way texting on your own number; a buyer texts, you tap Reply, a draft is ready
15. The 9 pm wrap: what got done, what's waiting on you, tomorrow's first move
16. Between showings: ask for a route and get the stop order, drive times and a Maps link; ask for the land transfer tax or a mortgage estimate
17. New website lead at 9:10: saved as a client, a to-do added, a reply drafted for you to send
18. Your inbox, sorted: new Outlook email turned into to-dos; ask, and a reply is drafted for your tap
19. Follow Up Boss birthdays and closing anniversaries in your brief, with a note drafted when you ask
20. What your 14-day trial looks like: connect mail, calendar, CRM and texting a step each, no card
Digital Foundation / pricing:
21. Simple, public pricing: say who you are (solo, team, brokerage) and what you want to price, and you see your price; no setup fees
22. Build your own: pick one solution or any mix of the 11
23. Launch at $49.99/mo: a professional site for an agent who just needs to be found
24. Presence at $129/mo: website + MLS® search on your own site, without NRG Agent
25. Essentials at $178/mo: NRG Agent Pro plus the website, listing search and CRM it works from; start with the 14-day trial, the team sets up the bundle after
26. Compliance Pack: consent forms, unsubscribe handling, policies, PIPEDA handling
27. Compliance audit + fix for the site and lists you already have
28. GEO: a monthly check of how ChatGPT, Gemini and Perplexity answer about you (angle must differ from the 2026-09-23 post)
29. Ad spend at cost, domain at cost, SMS at cost: what "no markup" means
30. Yearly billing: 2 months free on NRGTech's part, MLS® data billed monthly (explain why)
31. Team onboarding in four steps: feed, import, train, review
Evergreen (still valid):
32. Speed to lead / follow-up sequences for buyers who aren't ready for 6 months
33. Consent at the source / CASL (new angle only; the 2026-09-30 post covered the consent record)
34. MLS®/CREA DDF® listings on your own site vs. portals (covered on IG/FB 2026-10-08)
35. Founder story: built for a real practice first; founded 2011 in data analytics
36. One team vs six vendors (covered IG/FB launch post 3; new angle only)
37. Seasonal / market-timing angle (year-end planning, spring market prep)
NRG Agent Team / Brokerage (LIVE since 2026-12-03/04):
38. The compliance review queue: deals missing a legal description, deposit, lawyer or signatures, flagged for the broker before they become a problem
39. Shared team facts: write your office's rules once (areas, fees, how you answer) and every agent's assistant knows them
40. Goals and GCI with pace: each agent's year at a glance, amounts hidden until you tap (no figures in the post)
41. The audit log: sends, hand-overs, routing and exports in one place, exportable to CSV (a PIPEDA / brokerage-accountability angle)
42. Routing by language: a lead written in French, Farsi or Chinese goes to the agent who speaks it
43. The Monday team brief: the week ahead for the whole team, in the team lead's chat
44. The new Today for every plan: Needs you, ranked; schedule, pipeline, closings and who to stay in touch with (DONE LinkedIn 2026-12-09 with the tap-a-row sheet)
45. A lead about a listing arrives with the listing: address, MLS® number and link in the to-do, the draft and the client record; ask the chat to bring it back (live 2026-12-07; NRGTech-built site forms)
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
| 2026-10-21 | LinkedIn (not posted) | Orphan: "not ready yet" follow-up timeline, dark theme, PNG only, superseded; logged 2026-12-07 so the angle isn't reused by accident | Weekly-Posts/2026-10-21-linkedin-not-ready-yet/ |
| 2026-12-07 | LinkedIn (video + image; Monday this week only) | NRG Agent Team + Brokerage are live: a new lead lands while the agent is in a showing; routing by your rules (source, language, round robin), no reply in 15 min → it moves once + owner alert; Team Today (needs the team lead, leaderboard, goals and GCI, shared team facts); Brokerage = teams with team leads, Office Today with compliance review queue, audit log + office report; Team $258/5 agents, Brokerage $648/15 agents, MLS® included; CTA trial at /teams-and-brokerages; routing flow diagram | Weekly-Posts/2026-12-07-linkedin-team-lead-routing/ |
| 2026-12-03 | LinkedIn (company post + Roozbeh's personal repost note) | Team view (logged 2026-12-09 from the folder; only the repost note is on file): a lead handed from one agent to another arrives with notes, to-dos, drafts and listing alerts | Weekly-Posts/2026-12-03-linkedin-repost-note-team-view/ |
| 2026-12-09 | LinkedIn (video + image) | NRG Agent Today for every plan: between showings the hard part is knowing what's next; "Needs you" ranked (drafted replies and texts first, then deadlines and overdue to-dos, then schedule/pipeline/closings/stay in touch); new: tap any row to send/edit a draft or snooze/finish a to-do in place; still a draft you approve; Assist $49.99 / Pro $128.99; CTA trial at /nrg-agent; numbered ranked-list image | Weekly-Posts/2026-12-09-linkedin-today-needs-you/ |
