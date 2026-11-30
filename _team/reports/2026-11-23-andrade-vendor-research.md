# Andrade Home Team: vendor fact sheet (CAD)

Prepared by Research for Rome, 2026-11-23. Question: what each third-party tool behind the 11 Andrade features costs and permits, so Rome can build the one-time and monthly cost tables without guessing. Decision served: Roozbeh's monthly price for Andrade.

**FX.** Working rate US$1 = CA$1.37 (the existing cost model's rate), used for every USD conversion below. Bank of Canada daily rate, latest business day: **1 USD = 1.4325 CAD on 2026-11-20** (Valet series FXUSDCAD; 2026-11-19 was 1.4317, 2026-11-18 was 1.4326). At the BoC rate, USD-billed lines cost about 4.6% more than shown. Where a vendor shows CAD directly, the CAD figure is used as-is.

All web facts were checked 2026-11-23 unless a date says otherwise. UNVERIFIED marks anything found only in secondary sources or not found. No vendor was contacted, nothing was signed up for, no form was submitted. Human cost is excluded everywhere.

## Summary table

| Tool | What it is for (feature #) | One-time CAD | Monthly CAD | Per-use CAD | Confidence | Source |
|---|---|---|---|---|---|---|
| SimplyRETS Basic | MLS feed, active/pending residential, condo, rental only: **no sold, multifamily, commercial, land or open houses** (struck through on Basic) | 135.63 (US$99 per connection) | 67.13 (US$49) | none | High (vendor page, DOM checked) | S10 |
| SimplyRETS Premium | **Minimum plan for Andrade**: adds 2 years of closed (sold) data, multifamily, commercial, land (3, 4); no open houses (Enterprise US$199 only) | 135.63 | 135.63 (US$99) | none | High | S10 |
| SimplyRETS add-ons (per feed) | Market Analytics API (market stats); Geocoding (lat/long if MLS lacks it); Multi-MLS extra feed | 0 | Market Analytics 54.80 (US$40); Geocoding 20.55 (US$15); Multi-MLS 34.25 / 68.50 / 137.00 (US$25/50/100 on Basic/Premium/Enterprise) | none | High | S10 |
| RealtyNinja MLS/IDX Widget | What the client pays today and stops paying (4) | 0 (no setup fee) | 59 (currency not stated; Canadian vendor) or 628/yr; OREB data fee none | none | Medium (plan the client is on is inferred) | S7, S8 |
| Twilio local CA number | Client-facing texting + phone (2, 8, 9) | 0 | 1.58 (US$1.15) | SMS out 0.0114 + carrier 0.0088–0.0119 ≈ 0.020–0.023/segment; SMS in 0.0114/segment (no inbound carrier fee listed) | Medium-high (currency assumed USD) | S11 |
| Twilio Voice (local number) | Phone-call voice to the agent (9) | 0 | incl. above | in 0.0116/min, out 0.0192/min; ConversationRelay +0.0959/min; Media Streams +0.0060/min | Medium-high | S12 |
| Twilio Canadian 10DLC registration | Sender registration for numbers bought after 2025-03-26 (2, 8) | 0 (Persona path) or ≈ 26.71 (US$4.50 brand + US$15 campaign vetting) | 0 or 2.06–13.70 (US$1.50–10 campaign fee) | none | Low (secondary sources) | S13, S14, S15 |
| Resend Marketing (Broadcasts) | Newsletter bulk send (1) | 0 | 54.80 (≤5,000 contacts, US$40); 109.60 (≤10,000, US$80) | none | High | S16 |
| Mailchimp Standard (CAD page) | Newsletter bulk send, alternative (1) | 0 | 86.59 (≤2,500); 144.32 (≤5,000); 194.83 (≤10,000) | overages if limits exceeded | High | S17 |
| Amazon SES | Newsletter bulk send, cheapest (1) | 0 | ≈ 1.10 / 2.74 / 5.48 at 2k/5k/10k subscribers × 4 sends | 0.137 per 1,000 emails | High | S18 |
| Canva Pro / Business | Brand templates + Autofill via Connect API (6) | 0 | Pro 18.00 (1 person); Business 26.00 per person | API: no fee published | High (prices); Medium (Autofill plan gate) | S19, S20, S21 |
| DocuSign Developer Starter | e-sign send/track fallback (5) | 0 | 66 = monthly equivalent of CA$792 billed annually (40 envelopes/mo); no monthly-billing price found | overage rate unpublished | High (from 2026-11-20 report) | S29 |
| SkySlope Forms Partnership API | OREA forms + DigiSign path (5) | unpublished | unpublished | unpublished | n/a | S30 |
| NexOne Agent | Client's own forms/e-sign tool, no API (5) | 0 | Basic 15.95 (7 e-sign/mo); Premium 19.95; Premium Plus 29.95 (client's cost) | none | High (prices); High (no API found) | S5, S6 |
| rlpSPHERE (kvCORE) | Client CRM: lead push-in, birthdays read-out (2, 10) | 0 | 0 (core free to RLP agents, 2020) | none | Low (API/Zapier access for RLP agents unknown) | S1–S4 |
| Zapier Professional | Only if rlpSPHERE exposes kvCORE's Zapier app (2, 10) | 0 | 27.39 (US$19.99 annual) or 41.09 (US$29.99 monthly), 750 tasks | none | High (price); Low (needed?) | S27, S28 |
| Deepgram Nova-3 STT | Speech-to-text for voice (9) | 0 | 0 (pay as you go, US$200 free credit) | **Regular** streaming 0.0105/min mono (US$0.0077), 0.0126/min multilingual (US$0.0092); current promo 0.0066 / 0.0079 (US$0.0048 / 0.0058), end date not stated | High | S22 |
| Deepgram Aura-2 TTS | Spoken replies for voice (9) | 0 | 0 | 0.0411 per 1,000 characters (US$0.030); Growth US$0.027 | High | S22 |
| OpenAI gpt-4o-mini-transcribe / tts-1 | STT/TTS alternative (9) | 0 | 0 | STT 0.0041/min; TTS 20.55 per 1M characters | High | S23 |
| ElevenLabs | TTS in a natural (or cloned) voice (9) | 0 | Creator 30.14; Pro 135.63 | 0.11 per 1,000 characters overage | High | S24 |
| Picovoice Porcupine | Wake word (9) | 0 | Foundation ≈ 685 (US$6,000/yr); free tier ended 2026-06-30 | none | Low (third-party) | S25, S26 |
| DeepL API Growth | Optional translation engine (11) | 0 | 36.00 (billed annually; 12M chars/yr) | 33.00 per extra 1M characters | High | S31 |
| Cloudflare Workers Paid | Our runtime (all) | 0 | 6.85 (US$5) min | 0.41 per extra 1M requests | High | S33 |
| Cloudflare Stream | Hosted newsletter video, optional (1) | 0 | 6.85 per 1,000 min stored | 1.37 per 1,000 min delivered | High | S34 |

## Corrections (QA, 2026-11-23)

QA reviewed the first version of this report; each point was re-checked on the live page the same day and fixed in place.
1. **Twilio inbound SMS.** The Canada carrier-fee table's columns are SMS Outbound / SMS Inbound / MMS Outbound / MMS Inbound, and every SMS Inbound cell is empty. The figures previously given as inbound carrier fees (0.0079–0.017 USD) are the **MMS outbound** carrier fees. Inbound SMS = base US$0.0083 (CA$0.0114) per segment only. Summary row and §6 corrected; outbound SMS figures were correct.
2. **SimplyRETS Basic has no sold data.** On the live pricing page Basic's "Closed listings", "MultiFamily Listings", "Commercial Listings", "Farm, Lot, Land Listings" and "Open Houses" are struck through (`<del>`); Premium strikes only "Open Houses". So Basic is active/pending residential, condo and rental only; **Premium (US$99) is the minimum for sold data**, which Home Evaluation, CMA and the sold-listings page need; open houses need Enterprise (US$199). The earlier "UNVERIFIED" is withdrawn. Side note for Rome: our own price-list feed line (CA$79) sits between Basic and Premium in cost, so check which plan the OIH feed is on.
3. **Deepgram.** The rates first quoted are promotional ("PROMO PRICING", shown as "was" prices). Regular pay-as-you-go streaming: Nova-3 monolingual US$0.0077/min, multilingual US$0.0092/min (Growth US$0.0065 / 0.0078). Use the regular rates in the cost model. Aura-2 TTS US$0.030 per 1,000 characters added as its own row. The earlier pre-recorded figure (US$0.0043) was not re-checked and is removed.
4. **DocuSign Starter.** CA$66/mo is the monthly equivalent of CA$792 billed annually; no monthly-billing price was found.
5. **SimplyRETS add-ons** added as their own row: Market Analytics API US$40/mo per feed, Geocoding US$15/mo per feed, Multi-MLS US$25/50/100 per extra feed.

## 1. rlpSPHERE (Royal LePage on kvCORE)

What the agent gets. Royal LePage built rlpSPHERE on kvCORE (Inside Real Estate) for its REALTORS: website, CRM, lead tools and mobile app, described on royallepage.ca as "a fully-integrated, custom business solution" [S1]. The 2020 launch said the core solution would be "provided at no cost" to agents and brokerages [S2]. No current Royal LePage price list was found. A reseller lists an rlpSPHERE website template at $299 and says recurring services are bought separately (UNVERIFIED, not Royal LePage) [S2b]. Both Andrade realtors use @royallepage.ca emails (Royal LePage Team Realty), so they are on Royal LePage's enterprise deployment, not a self-bought kvCORE.

What a third party could use (kvCORE features; whether rlpSPHERE exposes each one to agents is the open question):
- **Lead Dropbox (email-to-CRM).** Every kvCORE account has a unique parse address (a `leads+…@kvcore.com` style address under Lead Engine > Lead Dropbox). Forwarded lead emails become leads; a team dropbox routes through Team Lead Routing, a personal one goes to the agent's database [S3]. This is the lowest-friction way to push NRG Agent's captured web leads into RLP Sphere: no API, no partner deal. Which email formats it parses reliably: UNVERIFIED (Zapier and Mailparser templates exist for formats it does not parse) [S3].
- **Zapier app.** kvCORE on Zapier: triggers New Lead ("may be delayed about 15 minutes") and Campaign Action; actions Create Contact and Update Contact [S27]. No read or search action for contacts was listed, so Zapier alone cannot pull birthdays out.
- **Public API V2.** apidocs.kvcore.com documents Account, Listing, Contact, Super Account, OAuth SSO and Website endpoints at api.kvcore.com [S4]. Secondary sources say it is invite-only for partners, docs are not public, and each account can have at most 3 API tokens (UNVERIFIED) [S4b, S4c]. No published price for API access.
- **CSV export of contacts, and birthday/anniversary fields:** not confirmed in any public source (UNVERIFIED).

Does Royal LePage allow third-party connections on an agent's account? No public evidence either way. The only statement is a 2021 RISMedia piece saying the platform was chosen for its "open API platform" for "key Royal LePage partners" [S2c]. Treat it as unknown until the client checks in their own rlpSPHERE. **Ask the client:** (a) does Lead Engine show a Lead Dropbox address; (b) is there an API token or Zapier/integrations page in settings; (c) can they export contacts to CSV, and are birthdays/anniversaries stored in fields.

## 2. NexOne

Facts. NexOne (Canadian; products NexOne Agent, Office, Legend) is an OREA and AREA forms licensee with e-signatures ("in-person or email signing"), MLS auto-population, document storage and transaction management [S5]. Agent plans: Basic $15.95/mo ($159.95/yr, 7 e-signatures/month), Premium $19.95/mo ($199.95/yr, unlimited), Premium Plus $29.95/mo ($299.95/yr) [S6]; the homepage's structured data marks 15.95 as CAD [S5]. A NexOne legal page says e-signature is provided "in partnership with eSignlive" (secondary) [S6b].

Integration reality (confirmed again today): no API, developer docs or webhook is published anywhere on nexone.ca. Listed integrations are inbound document flows from other vendors: CREA WEBForms ("send webforms directly into NexOne"), DocuSign ("connects with your DocuSign account"), Lone Wolf back office, GeoWarehouse, Instanet Forms, WorldLine payments [S6c]. Partnership is a "Become a partner" contact form [S6c]. No Zapier app or email-to-NexOne intake was found. GetApp's "API" checkbox remains UNVERIFIED (2026-11-20 report, S28 there).

Realistic alternative (cross-reference `_team/reports/2026-11-20-forms-esign-research.md` and `2026-11-23-skyslope-followup.md`; not re-researched): website forms land in NRG Agent (we own the form endpoint), NRG Agent drafts the deal record and the agent's own non-OREA documents; OREA forms are completed in SkySlope Forms (bundled free for PropTx/OREB members, Partnership API with field prefill, credentials partner-gated, price unpublished) or, as fallback, the agent completes the form in NexOne or WEBForms and NRG Agent sends/tracks a DocuSign envelope for the PDF. The NexOne-native route would require a NexOne partnership; to open it, Rome would need an email drafted to NexOne (not sent).

## 3. RealtyNinja (what the client stops paying)

How the site uses it (Client Success, verified 2026-11-23; my own fetch matches): listings.html embeds `s.realtyninja.com/static/js/prod/embed.min.js` with account `eduardoandrade2`, paths `featured-properties` and `listing-search`; sold-listings.html is RealtyNinja's VOW sold-prices gate. RealtyNinja does not host the site.

Plan that matches: the **MLS/IDX Widget** account (for agents keeping their own non-RealtyNinja website): **$59/mo or $628/yr**, "+ data fee for certain boards", no setup fee, cancel anytime, optional one-time widget styling "$99+tax" [S7]. Embeddable content includes "listings (active, sold, rentals …)", user registration, saved searches and alerts; delivered by "javascript/iframe embed codes"; "one domain per account"; "not a direct MLS® data feed (API)" [S7]. OREB is "Direct (PropTX) IDX & VOW", data fee "None" [S8]. Full RealtyNinja website plan: $89/mo or $928/yr, up to 100 agents at no extra fee [S9]. Currency is not stated on either page; RealtyNinja is Canadian and our 2026-09-29 competitor notes treat $89 as CAD (UNVERIFIED). Which plan the client actually pays: ask them (widget $59 is the inference).

## 4. SimplyRETS

Plans [S10]: Basic US$49/mo, Premium US$99/mo, Enterprise US$199/mo; "one time $99 connection fee" per RETS/RESO Web API connection; "Pay monthly, no long term contracts". All plans: "Developer API & WordPress access", 30-minute refresh, active/under contract/pending. Premium's closed-listings tooltip: "Includes 2 years of closed data if available from your MLS." On Basic, "Closed listings", "MultiFamily Listings", "Commercial Listings", "Farm, Lot, Land Listings" and "Open Houses" are struck through; Premium strikes only "Open Houses". **Basic has no sold data; Premium is the minimum plan for Andrade** (sold-listings page, Home Evaluation, CMA). Add-ons per feed/month: Multi-MLS US$25/50/100, Geocoding US$15, Market Analytics US$40, Agents US$40, Offices US$40 [S10]. FAQ: "no more than 5 concurrent API requests" and a daily maximum that depends on account type (number not published); you need RETS/RESO credentials from the MLS; not charged until the feed passes QA [S10b].

For Andrade: SimplyRETS offers a REST API and a WordPress plugin, no JS widget [S10]. The site is static HTML on Vercel, so the listings widget would be ours: a script served from our Worker that calls our API, which proxies SimplyRETS (keeps the key server-side). Sold prices on a public site need a PropTx VOW agreement and a registration gate, as RealtyNinja does today; PropTx IDX/VOW agreements are signed by the member, approved by the Broker of Record, and allow up to 3 domains (secondary vendor guides) [S10c]. Whether one SimplyRETS account may serve both an NRG Agent tenant and the client's own domain: not addressed in SimplyRETS's pages (UNVERIFIED); the PropTx agreement names the domains, so list andradehometeam.ca on it. Known ceiling: no sqft/yearBuilt/garage/basement in the feed (memory, not re-researched).

## 5. andradehometeam.ca

Verified facts (Client Success, 2026-11-23, plus my public lookups the same day): static hand-built HTML on **Vercel** (`server: Vercel`, edge `yul1`), no CMS; DNS at **GoDaddy** (ns21/ns22.domaincontrol.com), www is a Vercel CNAME; mail on **Google Workspace** (aspmx MX, SPF include:_spf.google.com; no DKIM/DMARC record checked); forms (Home Evaluation Request, Sold Data Request, Client Referral, Concierge/Contact, Market Report Subscription, Trade Recommendation Request) post to one Vercel function `/api/contact` with Cloudflare Turnstile; other scripts: RealtyNinja embed, Elfsight platform, Chart.js, Calendly (`eduardoandrade/phone-chat`), Google Analytics (G-2JFFQN9K38), Vercel Speed Insights, a consent manager, and the free GTranslate widget (en/fr/de/es; content is English only). PWA manifest present. Nothing was submitted.

Vercel, if we host or build there [S32]: Hobby $0; Pro US$20/mo (CA$27.40) with US$20 usage credit included; Enterprise custom; prices in USD. Vercel's restriction of Hobby to non-commercial use was not re-read today (UNVERIFIED); the client's own account plan is unknown.

## 6. Twilio in Canada

Prices from Twilio's Canada pages; they show "$" without a code and Twilio bills in USD, so treated as USD [S11, S12].
- Numbers: local US$1.15/mo (CA$1.58), toll-free US$2.15/mo (CA$2.95), BYON US$0.50.
- SMS per segment: long code and toll-free US$0.0083 out and in (CA$0.0114). Carrier fees added to outbound SMS: Bell/Virgin 0.0087, Rogers/Fido 0.0084, Telus 0.0073, Freedom/Videotron 0.0067, others 0.0064 (USD); outbound total US$0.0147–0.0170 (CA$0.020–0.023). No inbound SMS carrier fee is listed (the column is empty), so inbound SMS is US$0.0083 (CA$0.0114). The carrier table's MMS outbound column (Bell 0.0323, Rogers 0.017, Telus 0.0146, Freedom/Videotron 0.0089, others 0.0079) applies only to MMS. Failed-message fee US$0.001. MMS out US$0.022, in US$0.0165 (long code).
- Registration: Twilio's own Canada guidelines say carriers "enforce strict filtering on A2P messages" and recommend short codes or verified toll-free [S13]. Secondary sources (GoHighLevel, Bloyal, Telerivet) agree that Canadian long codes bought on or after 2025-03-26 need A2P 10DLC registration **or** Persona identity verification for Canada-only traffic, and A2P for Canada-to-US (UNVERIFIED against Twilio docs) [S14]. US A2P fees on Twilio's page: low-volume brand US$4 one-time, campaign vetting US$15, campaign US$1.50–10/mo [S15]; a Twilio support article cited in search says brand fees rose to US$4.50 on 2025-08-01 (could not open it). Toll-free verification is required for US/Canada SMS, free, about 3–5 business days, paid account needed [S15b]. NRG Agent already runs a Twilio number per tenant, so whichever path OIH's number used applies here.
- Voice: local inbound US$0.0085/min (CA$0.0116), outbound to US/Canada US$0.0140/min (CA$0.0192), toll-free inbound US$0.0220/min; ConversationRelay US$0.07/min (CA$0.0959, on top of the voice minute); Media Streams US$0.0044/min; recording US$0.0025/min, transcription US$0.05/min; Gather speech US$0.02–0.025/use; TTS premium US$0.0008–0.0130 per 100 characters [S12] ("Pricing current as of October 2026").

## 7. Bulk email at team scale

Assumption: 2 to 4 sends/month; monthly volume 4,000–8,000 / 10,000–20,000 / 20,000–40,000 emails.

| Subscribers | Resend Marketing | Mailchimp Standard (CAD) | Mailchimp Essentials (USD→CAD) | Amazon SES (4 sends) |
|---|---|---|---|---|
| 2,000 | CA$54.80 (Pro, 5,000-contact tier; Free stops at 1,000) | CA$86.59 (1,501–2,500 tier, 30,000 sends) | US$49 → CA$67.13 | 8,000 emails → CA$1.10 |
| 5,000 | CA$54.80 | CA$144.32 (2,501–5,000, 60,000 sends) | US$83 → CA$113.71 | 20,000 → CA$2.74 |
| 10,000 | CA$109.60 (Pro 10,000) | CA$194.83 (5,001–10,000; 15% off first 12 months on 10,000+) | US$110 → CA$150.70 | 40,000 → CA$5.48 |

Sources: Resend [S16], Mailchimp (USD and CAD toggles read live) [S17], SES US$0.10/1,000, attachments US$0.12/GB, optional dedicated IP US$24.95/mo [S18]. Resend's transactional Pro (US$20, 50,000/mo) is a separate meter; NRGTech already uses Resend for transactional mail. Deliverability needs at any vendor: a sending subdomain of the client's domain (e.g. news.andradehometeam.ca) with SPF/DKIM and a DMARC record in GoDaddy DNS (the root has SPF only today), CASL identification plus a one-click unsubscribe in every message, list hygiene. Mailchimp also bills unsubscribed contacts kept in the audience (secondary).

## 8. Canva Connect API

- Plans in CAD (Canada pricing page): Free; **Pro CA$18/mo** (one person); **Business CA$26/mo per person** (the renamed Teams plan); Enterprise contact sales; "Prices exclude applicable tax"; a 50%-off-first-3-months promo ends 2026-12-04 [S19].
- Brand templates and Autofill: current Connect docs say Autofill and brand templates are "available to users on Canva Pro … Canva Teams, or Canva Enterprise" (the old Enterprise-only rule appears in older Apps-SDK pages and a Workato page, now superseded per the Connect changelog) [S20]. Scopes for Autofill: design:content read/write, design:meta read, brandtemplate:meta read, brandtemplate:content read, asset read/write; MFA must be on [S20].
- Integration types: a **Private** integration needs Canva Enterprise ("Private apps are only available to teams on an Enterprise plan"); a **Public** integration works for any Canva user but must pass Canva's review (scopes justified; preview APIs fail review) [S21]. For NRG Agent that means a public integration reviewed once by Canva, then each team member connects their own Pro/Business account by OAuth.
- Rate limits: export endpoint 20 requests/min per user; exports capped at 75 per 5 min and 500 per 24 h per user, 750 per 5 min and 5,000 per 24 h per app [S21b]. Premium export options (pro quality, transparent PNG) need a paid plan.
- No API fee found. Non-Enterprise teams can: create designs, autofill brand templates, upload assets, export PDF/PNG.

## 9. Voice stack

Speech-to-text (per minute, CAD at 1.37): Deepgram Nova-3 streaming, regular pay-as-you-go US$0.0077 (0.0105) monolingual and US$0.0092 (0.0126) multilingual; the page currently shows promo prices US$0.0048 / US$0.0058 ("PROMO PRICING", end date not stated); US$200 free credit [S22]. OpenAI gpt-4o-mini-transcribe US$0.003 (0.0041), gpt-4o-transcribe and Whisper US$0.006 (0.0082) [S23]. AssemblyAI STT-3.7 US$0.21/hr pre-recorded, US$0.30/hr streaming (about CA$0.0048/0.0069 per min); US$50 credit [S23b]. Google STT V2 standard US$0.016/min (0.0219), dynamic batch US$0.003 [S23c].

Text-to-speech: Deepgram Aura-2 US$0.030/1,000 chars (0.0411), Growth US$0.027; Aura-1 US$0.015; Flux TTS US$0.045 [S22]; OpenAI tts-1 US$15/1M chars, tts-1-hd US$30/1M, gpt-4o-mini-tts US$12/1M audio tokens [S23]; ElevenLabs Starter US$6, Creator US$22 (275k chars), Pro US$99 (1.238M chars), Scale US$299, Business US$990, overage US$0.08/1,000 chars (Flash/Turbo US$0.04), agent minutes US$0.08 [S24] (NAIGES already uses ElevenLabs clones); Google Neural2 US$16/1M chars, Chirp 3 HD US$30/1M (from search snippets of Google's page, Medium). Speech-to-speech alternatives: Deepgram Voice Agent US$0.075/min standard; OpenAI gpt-realtime-mini US$10/US$20 per 1M audio tokens in/out [S22, S23].

Wake word and PWA reality:
- iOS home-screen web apps lose microphone access when backgrounded or the screen locks (WebKit bugs 226620, 236509); Safari tabs behave differently; Apple has not shipped background WebRTC for the web [S25b]. Web Speech API on iOS Safari is "partial" (caniuse), home-screen PWA support is disputed, and audio goes to Apple's service [S25c].
- Picovoice Porcupine (runs in browser via WebAssembly): Picovoice told users its Free Tier ended 2026-06-30 and "There is no non-commercial tier planned" [S26]; a third-party page (checked 2026-11-11) lists Foundation US$6,000/yr and Enterprise US$30,000/yr [S25]; picovoice.ai/pricing now redirects to Contact Sales (seen today). Even licensed, it only listens while the PWA is open in the foreground.
- Conclusion: feasible on the PWA = **push-to-talk** (tap mic, STT, Claude, TTS reply) while the app is open. **Not feasible on iOS PWA** = always-listening "Hey NRG Agent". Hands-free options = phone-call voice (agent calls their NRG Agent Twilio number, e.g. from CarPlay or Siri "call NRG Agent": Twilio voice + ConversationRelay, about CA$0.11/min before Claude tokens) or a native app (background audio mode, plus a wake-word licence).

## 10. Multilingual (English, German, Spanish)

Anthropic's multilingual page (Global-MMLU, % of the same model's English score, adaptive thinking at max effort): German / Spanish = Haiku 5.5 97.4% / 98.1%; Sonnet 5.5 98.5% / 99.0%; Opus 5.5 99.1% / 99.3%. The page says to set the output language explicitly in the system prompt and treat sub-1-point differences as noise [S35]. So no separate translation API is needed for agent replies or generated content. Optional: DeepL API Growth CA$36/mo billed annually with 12M characters/yr, CA$33 per extra 1M; Developer is free with a one-time 1M characters [S31]. Google Cloud Translation NMT about US$20/1M characters after 500,000 free/month (search snippet of Google's page, Medium) [S31b]. CASL: no language requirement for the identification or unsubscribe found in CRTC guidance; the mechanism must be "clear and prominent" and simple [S36]. Practical rule: write the unsubscribe and sender block in the language of the message (UNVERIFIED as a legal requirement). Note the site already offers French via GTranslate.

## 11. e-signature (summary of existing reports)

From `_team/reports/2026-11-20-forms-esign-research.md` and `2026-11-23-skyslope-followup.md`: DocuSign Developer (API) plans in Canada, annual billing: Starter CA$66/mo, i.e. CA$792 billed annually (40 envelopes/mo; no monthly-billing price found), Intermediate CA$399/mo (100/mo), Advanced CA$638/mo (100/mo), Enhanced custom [S29]. eSignature plans read today: Personal CA$13/mo (5 envelopes), Standard CA$33/user/mo, Business Pro CA$53/user/mo, "up to 10 envelopes per user per month" on monthly Standard/Business Pro, 100/user/yr on annual; overage per-envelope rate not published [S29b]. Lone Wolf Inkless US$0.75 per completed envelope (Canada availability UNVERIFIED). SkySlope Forms Partnership API: credentials partner-gated, **no price published** [S30].

## 12. Other things a feature needs

- Push notifications: Web Push (VAPID) from our Worker, no vendor fee; NRG Agent already has push. iOS needs the PWA installed to the home screen (iOS 16.4+).
- Runtime: Cloudflare Workers Paid US$5/mo min (CA$6.85), 10M requests and 30M CPU-ms included, then US$0.30/M requests [S33].
- Newsletter video: email clients do not play embedded video, so a thumbnail linking to YouTube (free) or a hosted page. Cloudflare Stream if self-hosted: US$5/1,000 min stored, US$1/1,000 min delivered [S34].
- Images: Cloudflare Images US$5/100k stored, US$1/100k delivered, 5,000 transformations free [S34b]; R2 (already used) is enough for newsletter images.
- Website hosting if we take over the site: Vercel Pro US$20/mo (section 5), or move to our Cloudflare Worker.
- Zapier, only if rlpSPHERE exposes kvCORE's Zapier app: Professional US$19.99/mo annual (750 tasks) [S28].

## What cannot be done as asked, and the nearest alternative

| Ask | Why not | Nearest thing |
|---|---|---|
| Webforms flow into NexOne with e-signature | NexOne has no public API, webhook, Zapier app or email intake; integrations are vendor partnerships | Forms land in NRG Agent; OREA forms via SkySlope Forms Partnership API (PropTx bundle) once credentials come; meanwhile DocuSign send/track for PDFs the agent completes in NexOne; or a NexOne partnership request (draft only) |
| NRG Agent reads RLP Sphere contacts for birthdays/anniversaries | No confirmed agent-level API, Zapier read action or export on Royal LePage's deployment; kvCORE API is partner-gated | Push leads in via the Lead Dropbox email (no API); for occasions, a CSV export the agent uploads, or NRG Agent keeps its own contact book from Outlook/Google contacts; ask Royal LePage IT whether an API token is allowed |
| "Hey NRG Agent" hands-free on the phone app | iOS PWAs lose the mic in the background; wake-word licence US$6,000/yr minimum and still foreground-only | Push-to-talk in the PWA; phone-call voice via Twilio number (works hands-free through CarPlay/Siri); native app later |

## Sources (checked 2026-11-23 unless dated)

- S1 Royal LePage, innovative technology (rlpSPHERE): https://www.royallepage.ca/en/realestate/join-our-team/innovative-technology/
- S2 Royal LePage / Inside Real Estate launch, 2020-09 ("no cost"): https://www.prweb.com/releases/canadas_largest_real_estate_company_royal_lepage_partners_with_inside_real_estate_to_deliver_powerful_new_tech_ecosystem_rlpsphere/prweb17417321.htm
- S2b rlpSPHERE website template reseller: https://www.rlpdqservices.com/rlpsphere
- S2c RISMedia 2021-01-10 "Achieving an Audacious Goal": https://www.rismedia.com/2021/01/10/achieving-audacious-goal/
- S3 kvCORE Lead Dropbox help (search snippets; article page returned 404 to fetch): https://intercom.help/kvcore/en/articles/9385667-new-lead-email-imports-via-the-lead-dropbox ; https://help.insiderealestate.com/en/articles/3317473-kvcore-how-to-setup-lead-dropbox-for-lead-imports-by-email-parsing
- S4 kvCORE Public API V2: https://apidocs.kvcore.com/
- S4b API Evangelist kvCORE profile ("invite-only for partners"): https://github.com/api-evangelist/kvcore
- S4c SellerCompass kvCORE integrations guide (3-token limit; undated "2026"): https://sellercompass.net/kvcore-integrations-guide
- S5 NexOne homepage: https://nexone.ca/
- S6 NexOne Agent pricing: https://nexone.ca/resources-pricing/
- S6b NexOne e-signature via eSignlive (search snippet): https://legend.nexone.ca/Packages.htm
- S6c NexOne partners and integrations: https://nexone.ca/company-partners/
- S7 RealtyNinja MLS/IDX Widget (price + FAQ): https://www.realtyninja.com/mls-idx-widget
- S8 RealtyNinja MLS coverage (OREB data fee none): https://www.realtyninja.com/mls-coverage
- S9 RealtyNinja website pricing: https://www.realtyninja.com/real-estate-website-pricing
- S10 SimplyRETS plans (incl. tooltips): https://simplyrets.com/#home-pricing
- S10b SimplyRETS FAQ: https://simplyrets.com/faq
- S10c PropTx agreements, up to 3 domains (vendor guides): https://help.repliers.com/en/article/how-to-initiate-and-complete-the-trrebproptx-data-agreement-61hop5/ ; https://support.realtyninja.com/article/156-how-to-fill-out-the-propttx-data-agreement
- S11 Twilio SMS pricing, Canada: https://www.twilio.com/en-us/sms/pricing/ca
- S12 Twilio Voice pricing, Canada: https://www.twilio.com/en-us/voice/pricing/ca
- S13 Twilio Canada SMS guidelines: https://www.twilio.com/en-us/guidelines/ca/sms
- S14 Canadian 10DLC rule (secondary): https://help.gohighlevel.com/support/solutions/articles/155000004915 ; https://mysupport.bloyal.com/hc/en-us/articles/52678533963411-SMS-Registration-Requirements-for-Canadian-Businesses
- S15 Twilio A2P 10DLC page (fees): https://www.twilio.com/en-us/phone-numbers/a2p-10dlc ; fee change 2025-08-01 cited at https://support.twilio.com/hc/en-us/articles/1260803965530 (not openable)
- S15b Twilio toll-free verification: https://www.twilio.com/docs/messaging/compliance/toll-free/console-onboarding ; https://support.twilio.com/hc/en-us/articles/360038172934-Best-Practices-for-Using-Toll-Free-SMS-and-MMS-in-the-US-and-Canada
- S16 Resend pricing: https://resend.com/pricing
- S17 Mailchimp marketing pricing (USD and CAD read live): https://mailchimp.com/pricing/marketing/?currency=CAD
- S18 Amazon SES pricing: https://aws.amazon.com/ses/pricing/
- S19 Canva pricing, Canada: https://www.canva.com/pricing/?countryCode=ca
- S20 Canva Connect Autofill guide: https://www.canva.dev/docs/connect/autofill-guide/ ; brand templates reference: https://www.canva.dev/docs/connect/api-reference/brand-templates/
- S21 Canva creating integrations (public vs private): https://www.canva.dev/docs/connect/creating-integrations/ ; review: https://www.canva.dev/docs/connect/submitting-integrations/
- S21b Canva export job rate limits: https://www.canva.dev/docs/connect/api-reference/exports/create-design-export-job/
- S22 Deepgram pricing: https://deepgram.com/pricing
- S23 OpenAI API pricing: https://developers.openai.com/api/docs/pricing
- S23b AssemblyAI pricing: https://www.assemblyai.com/pricing
- S23c Google Speech-to-Text pricing: https://cloud.google.com/speech-to-text/pricing
- S24 ElevenLabs API pricing: https://elevenlabs.io/pricing/api
- S25 Picovoice pricing (third-party, checked by author 2026-11-11): https://www.activepieces.com/blog/picovoice-pricing-2026-free-foundation-enterprise
- S25b WebKit bugs on PWA mic in background: https://bugs.webkit.org/show_bug.cgi?id=226620 ; https://bugs.webkit.org/show_bug.cgi?id=236509 ; Apple forum: https://developer.apple.com/forums/thread/774239
- S25c Speech Recognition support: https://caniuse.com/speech-recognition ; https://bugs.webkit.org/show_bug.cgi?id=225298
- S26 Picovoice free tier end (forum post 2026-06-04 quoting Picovoice): https://community.home-assistant.io/t/fyi-picovoice-confirmed-free-tier-accesskeys-will-stop-working-after-june-30-2026/1012744
- S27 kvCORE on Zapier: https://zapier.com/apps/kvcore/integrations
- S28 Zapier pricing: https://zapier.com/pricing
- S29 DocuSign developer plans, Canada (per 2026-11-20 report): https://ecom.docusign.com/en-CA/plans/developer
- S29b DocuSign eSignature plans, Canada: https://ecom.docusign.com/en-CA/isv/plans-and-pricing/esignature
- S30 SkySlope: `_team/reports/2026-11-23-skyslope-followup.md`
- S31 DeepL API plans (CAD): https://www.deepl.com/en/pro#api
- S31b Google Cloud Translation pricing: https://cloud.google.com/translate/pricing
- S32 Vercel pricing: https://vercel.com/pricing
- S33 Cloudflare Workers pricing: https://developers.cloudflare.com/workers/platform/pricing/
- S34 Cloudflare Stream pricing: https://developers.cloudflare.com/stream/pricing/
- S34b Cloudflare Images pricing: https://developers.cloudflare.com/images/pricing/
- S35 Claude multilingual support: https://platform.claude.com/docs/en/build-with-claude/multilingual-support
- S36 CRTC CASL FAQ: https://crtc.gc.ca/eng/com500/faq500.htm
- FX Bank of Canada Valet FXUSDCAD: https://www.bankofcanada.ca/valet/observations/FXUSDCAD/json?recent=3
