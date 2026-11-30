# Andrade Home Team — requirements (phase 1: needs analysis)

_Written by Client Success for Rome, 2026-11-23. Source: `_team/briefs/2026-11-23-andrade-home-team-cost-analysis.md` plus a read-only visit to the public website on 2026-11-23. Analysis only: this is not a proposal, quotes no prices, and nothing in it goes to the client. Roozbeh sets the price after the cost analysis; the proposal is a later phase._

---

## 1. What we know about the client

### 1a. From the brief (Roozbeh, 2026-11-23)

| Point | What we know |
|---|---|
| Who | Andrade Home Team, a growing real-estate team on Royal LePage. Size unknown. |
| Website | https://www.andradehometeam.ca — they **keep** it. |
| CRM | RLP Sphere (Royal LePage's rlpSPHERE, kvCORE-based) — they **keep** it; we integrate, we do not replace. |
| MLS on the site today | RealtyNinja (paid). We **replace** it with SimplyRETS (our standard). |
| Ask | 11 features (section 2). |
| Our position | Likely first early adopter for NRG Agent plus other NRGTech solutions. |

### 1b. From the public website (https://www.andradehometeam.ca, visited 2026-11-23, read-only; no form touched)

| # | Fact | Evidence |
|---|---|---|
| 1 | **Team shown = 2 realtors, no admin staff visible.** Eduardo Andrade (REALTOR, MBA; English, French, Spanish; 613-795-5457; eduardoa@royallepage.ca) and Elisabeth Andrade (REALTOR, MBA; first-time-buyer focus; English, German, Spanish; 613-408-7988; elisabeth.andrade@royallepage.ca). Brokerage: Royal LePage Team Realty, 1723 Carling Ave., Ottawa K2A 1C8, office 613-725-1171. | `/about.html` ("Meet the people behind the Andrade Home Team" lists exactly two people); footer on every page. |
| 2 | **The site is hand-built static HTML hosted on Vercel, not a CMS.** No generator tag; `server: Vercel` response header; `vercel-speed-insights.js`; versioned asset query strings (`?v=2026…`) that look like a developer's manual releases; Tailwind-style utility classes; Playfair Display + Inter; PWA manifest (theme navy `#0A1E4A`); homepage `last-modified` 2026-11-23 14:48 UTC, so someone is actively maintaining it. | HTTP headers of `/`; `<head>` of every page; `manifest.webmanifest`. |
| 3 | **Listings come from a RealtyNinja JS embed (account `eduardoandrade2`), and they also hand-maintain per-listing pages.** `listings.html` loads `s.realtyninja.com/static/js/prod/embed.min.js` into two `.rn-embed` divs (`featured-properties` and `listing-search`, table view). `sold-listings.html` embeds RealtyNinja's `vow` path (sold prices behind a RealtyNinja VOW login) — and "View Ottawa sold prices" is the header's main button. Separately, `featured-listings.html` lists 7 addresses with their own static pages (e.g. `/1318-lisgar-road`: address, MLS area, status, "Verified 2026-11-23", no price or photos) — exactly the manual work feature 4 wants to remove. | `third-party-loader.js`; `listings.html`; `sold-listings.html`; `featured-listings.html`; `/1318-lisgar-road`. |
| 4 | **All six website forms POST JSON to a Vercel serverless function `/api/contact`** (`{label, fields, pageUrl, submittedAt}`; HEAD returns 405/`allow: POST`), then redirect to `/contact-confirmed.html`. Labels: "Home Evaluation Request" (name, email, phone, address, property type, beds, baths, timeline, condition notes, preferred meeting day/time/mode), "Sold Data Request", "Client Referral", "Concierge / Contact", "Market Report Subscription" (name, email, phone, neighbourhoods, situation: curious homeowner / future buyer / future seller / investor / researcher) and "Trade Recommendation Request". `buyer-checklist.html` is a multi-step "dream home" questionnaire. Where `/api/contact` delivers (email? Sphere?) is **not visible** from outside. No Mailchimp, kvCORE, NexOne or Canva trace anywhere in the public code. | inline `submitLead()` in `/`; `contact-modal.js`; HTTP probe of `/api/contact`. |
| 5 | **Content is English only; the four languages are delivered by the free GTranslate float widget (id 63801670) with `en, fr, de, es`.** `<html lang="en">`, no hreflang, no translated pages. The copy sells a "Multilingual Team" in English, French, German and Spanish; German appears only via Elisabeth, Spanish via both. **French is on the site and in both bios but not in the ask.** | `translate-widget.js` (loads `cdn.gtranslate.net/widgets/latest/float.js`); `/about.html`. |
| 6 | **A newsletter sign-up already exists as the "Monthly market report" form, and the blog already carries a monthly market update** (April → October 2026, 7 issues, OREB-sourced figures via `market-data.js`) plus ~30 evergreen buyer/seller/investor/neighbourhood guides. Subscriber count and sending tool: unknown (no ESP trace). | `/` form "Market Report Subscription"; `sitemap.xml` (`blog/ottawa-real-estate-market-update-*`). |
| 7 | Other tooling visible: Calendly `calendly.com/eduardoandrade/phone-chat` ("Book a 15-min call"); Elfsight widget `cd011eed-…` for Google reviews ("5.0 on Google, based on 132 Google reviews"); GA4 `G-2JFFQN9K38` behind a cookie-consent manager; socials Instagram `andradehometeam`, Facebook `HousesforSaleOttawa`, LinkedIn (Eduardo), X `eeddandra`, one YouTube client-event video; performance stats "as of May 2026, from REality™" (Royal LePage's REality tool). The sellers-page trades directory still shows placeholder phone numbers (613-555-01xx), i.e. the site has unfinished sections. | `/`, `/sellers.html`, `tracking-events.js`. |

### 1c. What this means for the ask (Client Success reading; Tech/Research confirm)

- **Website platform:** static files on Vercel means there is no CMS plugin path. "Automatic listing uploads" (feature 4) will be either (a) a SimplyRETS-powered JS embed that replaces the two `.rn-embed` divs and the hand-made listing pages, (b) a sub-path/sub-domain we host on our Worker, or (c) a build hook into whoever's repository deploys the site. Which one depends entirely on **who maintains the site** (question D1).
- **Lead capture is already centralised** in `/api/contact`. Feature 2 can start by pointing that one function at the NRG Agent lead endpoint (the same pattern as OIH's website-lead key), if their developer agrees.
- **Replacing RealtyNinja also removes their sold-prices (VOW) page**, which is the header's main call to action. Any replacement plan must say what happens to sold data (SimplyRETS sold coverage is known from OIH work; a VOW gate is a compliance question). This is a scope risk the client may not have considered.
- **Team size is probably small today** (two realtors shown), but "growing" and the German/Spanish split suggests at least two different communication styles; the newsletter and touchpoints must be per-agent or per-team (question A2).
- **French is a real question**, not a detail: it is on the site today and in both bios, so dropping it when we replace machine translation would be a step back.
- **Monthly cadence is likely already their habit** (blog market updates), which simplifies feature 1's scheduling: one scheduled issue a month plus ad-hoc sends.

---

## 2. Requirements table (the 11 features)

Priority is a **guess** for the cost analysis, not the client's ranking: must = they will judge the project by it; should = expected, but a phased delivery is acceptable; nice = valued, but feasibility or value is uncertain.

| # | Client's words (cleaned) | Our reading of the ask | Acceptance signal (how they will know it works) | Priority guess and why |
|---|---|---|---|---|
| 1 | e-Newsletter and semi-automated client communications: recurring newsletter with video and images; every client/subscriber communication semi-automated; NRG Agent designs and writes from their input (chat, links, uploaded images/files/PDFs) and brand kit; they review, edit by hand or by chat, approve; NRG Agent sends single or bulk; bulk sends can be scheduled, each issue freshly generated. | A branded newsletter and one-to-one email pipeline inside NRG Agent: content generation from their inputs + brand kit, a draft-review-approve loop, a scheduler that generates each issue fresh at a set time and holds it for approval (or sends on approval), bulk send with CASL consent and unsubscribe, single sends via their mailbox. Video = embedded thumbnail/link, not attached media. | A scheduled monthly issue appears as a draft on the set day, reads in their voice with their logo/colours and the images/links they gave, they edit it by chat, tap approve, and every opted-in subscriber receives it with a working unsubscribe; one-off emails to a client go the same way from a chat request. | **Must.** Listed first, described in the most detail, and their site already collects "Monthly market report" subscribers; this is the feature they will use weekly. |
| 2 | Automatic lead follow-up: online leads captured and followed up automatically by email and text. | Every website form submission (and ideally Sphere leads) lands in NRG Agent as a lead, gets an immediate first reply by email and, where phone + consent exist, by SMS; then a follow-up sequence (e.g. day 1/3/7) until the agent takes over, with autopilot per their approval rules. | A test lead submitted on their site receives an email within minutes and a text if a mobile number was given; the agent sees the lead and the replies in Today; follow-ups stop when the agent marks it handled. | **Must.** Directly extends what NRG Agent does today for OIH (lead key + first reply); client-facing SMS is the new part. |
| 3 | AI home evaluations for sellers, with the agent's edit in the back end. | OIH's Home Evaluation flow on their site: seller fills address + facts, engine produces an estimate and a branded CMA PDF, the agent reviews/edits/regenerates before it is released; results also surface as a lead (feature 2). | A seller enters an Ottawa address on andradehometeam.ca, the agent gets a notification with a draft estimate and CMA, edits a comp or the range, regenerates, and the seller receives the branded report by email; no report goes out unreviewed. | **Must.** "Free Home Evaluation" is already their primary website form; the engine exists for OIH and must be ported to the multi-tenant model. |
| 4 | Uploading listings: listings added to their website without doing it by hand. | Replace the RealtyNinja embed and the hand-made per-listing pages with a SimplyRETS-fed listings section (featured/team listings + Ottawa search + listing detail pages) that updates itself from the MLS feed; decide what replaces the RealtyNinja sold-prices (VOW) page. | A new team listing appears on andradehometeam.ca within the feed's refresh window with photos, price and facts, and disappears or shows Sold when it closes, with nobody editing HTML; the sold-prices button still leads somewhere that works. | **Must.** It is the one line item they pay for today and want gone; but the VOW/sold page is a hidden dependency that must be settled with them. |
| 5 | Webforms connected to NexOne, including e-signatures. | Website/intake forms whose answers flow into their transaction/forms system and end in a signed document. NexOne has no public API, and OREA forms cannot be prefilled by a third party, so the realistic version is: structured intake in NRG Agent (deal record) + hand-off to SkySlope (our first choice) or DocuSign for the signature step, with NexOne kept for what the brokerage requires. The analysis must say this plainly. | A buyer completes an intake form online; the agent sees a prepared deal record; the signing document is sent for e-signature from a system the brokerage accepts, and the signed copy is filed where their brokerage needs it, with the fewest manual re-typing steps. | **Should**, with a reality check. High value to them, but "into NexOne" as asked is not possible today; we deliver the nearest thing and name the gap. |
| 6 | Canva connection: listing presentations and marketing made in Canva with their brand. | NRG Agent uses the Canva Connect API to create designs from their brand templates (autofill with listing facts/photos), export them, and attach/send; depends on their Canva plan and whether a brand kit/templates exist. | From a chat request ("listing presentation for 1318 Lisgar"), a Canva design in their brand appears in their Canva account with the facts filled in, and a PDF export is attached to a draft email. | **Should.** Clear value, but gated by their Canva tier and the API's limits; a phase-2 item if the plan does not allow autofill. |
| 7 | Checklists: buyer and seller checklists, plus a follow-up checklist as a branded form. | Branded buyer and seller checklists (PDF and web), and an interactive follow-up checklist/form the client completes, with answers landing on the agent's Today and in the client's record. Their site already has a multi-step "dream home checklist" questionnaire to build from. | The agent sends a checklist from chat; the client opens a branded page, ticks items, and the agent sees completion; PDFs carry their logo and colours. | **Should.** Small build on top of the documents engine and their existing questionnaire; low risk. |
| 8 | NRG Agent by text: clients and the team can text NRG Agent. | Team texting exists (Twilio number per tenant). New: a client-facing SMS channel where a client texts the team number and NRG Agent answers within rules (consent, hours, hand-off to the agent), with every reply logged to the client's record. | A client texts the team number and gets a helpful, on-brand reply within a minute (or an "the agent will reply" message after hours); the agent sees the thread and can take over; anyone texting STOP is honoured. | **Should.** Channel exists; the new work is the client-facing policy, consent and hand-off. Ask whether they want this at all for clients (A6, L1). |
| 9 | NRG Agent by voice: hands-free "Hey NRG Agent". | Voice interaction with the assistant. A true always-listening wake word is not feasible in a PWA (browsers do not allow background microphone); feasible options are in-app push-to-talk (tap, speak, hear the answer), a phone number to call and talk to the agent, or a native app later. The analysis must state which. | Pressing the microphone button in the app (or calling the agent's number) lets the agent dictate a note, ask for a client's details or a listing fact, and hear the answer read back; the limit on "Hey NRG Agent" is stated to them before purchase. | **Nice.** Valued for a realtor in a car, but the exact ask (wake word) cannot be delivered as a web app today; push-to-talk is the honest version. |
| 10 | Birthdays and anniversaries: automatic client touchpoints. | Occasion detection (birthday, home anniversary, closing anniversary) from their CRM, with a drafted card/email/text per occasion for approval or autopilot, and a weekly digest. Exists for OIH on Follow Up Boss data; here the source would be RLP Sphere, so it depends on getting their contact data out of Sphere (export or API). | Seven days before a client's occasion the agent sees a drafted branded message in Today; on approval it goes out on the day; the digest lists the week's occasions. | **Should.** Exists conceptually; the cost driver is the Sphere connection, not the feature. |
| 11 | Three languages: English, German and Spanish. | Generated content (newsletters, replies, checklists, evaluations) in the client's language; agent replies in the language the client writes in; optionally the app UI in German/Spanish. Which audiences need which languages decides the size (H1). French is on their site today and should be asked about. | A German-speaking lead who writes in German receives the first reply and follow-ups in German; a Spanish newsletter segment receives the Spanish issue; content reads as written by a native speaker (checked by Elisabeth/Eduardo). | **Must** for client-facing content (it is the team's stated differentiator); **nice** for the agent-side UI (both realtors read English). |

---

## 3. Question list for the client (grouped)

Each question says why we need it and what changes if the answer differs. Rome brings these to Roozbeh; nothing is sent to the client in this phase.

### A. Team, roles and approvals
| # | Question | Why we need it | If X vs Y |
|---|---|---|---|
| A1 | How many people are on the team today, and in 12 months: licensed agents, unlicensed assistants/admins, marketing help? | Seats, per-user mailboxes/signatures, SMS numbers, and the cost scenarios (3 / 5 / 10 agents). | 2 realtors + 1 admin = one tenant with 3 users and one shared newsletter; 8–10 agents = per-agent signatures, per-agent lead routing rules and a team admin role. |
| A2 | Who approves what goes out: each agent for their own clients, or one person (e.g. Eduardo) for everything team-branded? | NRG Agent's approval loop is per user; team sends need an approver role. | One approver = simpler; per-agent = routing + visibility rules per client. |
| A3 | Which mailboxes send: royallepage.ca addresses (Microsoft 365 or Google?), a team domain mailbox, or both? | Outlook/Graph vs Gmail connector; bulk sender domain for the newsletter; DKIM/SPF on whichever domain sends bulk. | M365 under Royal LePage = our existing Outlook path; Google = Gmail connector (planned, not live); bulk from andradehometeam.ca needs DNS access (K1). |
| A4 | Does Royal LePage control their royallepage.ca mailboxes (admin consent for app access)? | Our Outlook connection needs the tenant admin's consent for mailbox and calendar access. | If RLP's IT must consent, onboarding depends on a third party; if they use a team domain mailbox they control, we proceed directly. |
| A5 | Who is our day-to-day contact and who signs? | Onboarding, NDA, intake. | — |
| A6 | Do they want clients to be able to text the assistant directly (feature 8), or only the team? | Changes feature 8 from "exists" to a new consent-gated channel. | Team-only = done today; client-facing = policy, consent and hand-off work. |

### B. Communications: subscribers and cadence
| # | Question | Why we need it | If X vs Y |
|---|---|---|---|
| B1 | How many newsletter subscribers today, and where is the list (Sphere, a spreadsheet, an email tool)? With consent records? | Bulk-email volume drives the sending cost; CASL needs consent per address. | Hundreds = transactional sender is enough; 5,000+ = a bulk provider and list hygiene; no consent records = a re-permission campaign before the first issue. |
| B2 | Newsletter cadence: monthly (as the blog suggests), bi-weekly, or weekly? Same issue for everyone or segments (buyers/sellers/investors, language)? | Number of generated issues per month and segment variants multiply the generation and review work. | Monthly single issue = 1 generation/month; weekly × 3 segments × 3 languages = 36. |
| B3 | What goes into an issue: market stats (OREB), their listings, blog links, video, events? Who supplies the inputs and by when? | Decides which data sources the generator pulls automatically versus what they upload. | Mostly automatic (OREB + feed + blog) = schedulable with little input; mostly their photos/videos = they must upload before the run. |
| B4 | What do they send today and with what tool (Mailchimp, Sphere campaigns, Outlook)? | Migration and whether Sphere's campaigns must keep running in parallel. | Sphere campaigns required by the brokerage = coexistence rules; nothing today = greenfield. |
| B5 | Which one-to-one communications should be semi-automated beyond leads: showing confirmations, closing follow-ups, review requests, holiday cards? | Scopes the "every form of client communication" line. | A list of 5 templates = small; "everything" = an open-ended library. |

### C. Leads
| # | Question | Why we need it | If X vs Y |
|---|---|---|---|
| C1 | How many online leads per month, from which sources (website forms, Realtor.ca, RLP Sphere/kvCORE lead routing, Facebook/Instagram ads, Zillow-type portals, open-house sign-ins)? | Sizes the follow-up volume (email/SMS/AI cost) and the number of intake connectors. | 20 leads/month from the website only = one connector; 200/month from five sources = Sphere becomes the hub and we must read from it. |
| C2 | Where does `/api/contact` deliver today (email to Eduardo, Sphere, both)? Who built it? | We can point that one function at NRG Agent; we need the developer's cooperation. | Email only = we add one POST; Sphere = we keep both and dedupe. |
| C3 | What should the first reply say and how fast, and when should the agent take over? Business hours vs after-hours behaviour? | Autopilot rules per tenant. | Full autopilot = fewer taps, more guardrails; approve-every-send = OIH's current mode. |
| C4 | Do they want SMS follow-up to leads who gave a phone number with no explicit texting consent? | CASL: implied consent on an inquiry has limits; sets the consent capture on their forms. | Yes = we add a consent checkbox to their forms; no = email-first, SMS after opt-in. |

### D. Website platform and hosting
| # | Question | Why we need it | If X vs Y |
|---|---|---|---|
| D1 | Who built and who maintains the site (an agency, a freelancer, a family member, themselves)? Where is the source (GitHub + Vercel)? Can we get access or a hand-off? | The site is static HTML on Vercel: listing pages, forms and language versions can only change through whoever deploys it. | We get repo access = we add our embed/pages directly; a third party maintains it = every change is a hand-off and a dependency; nobody maintains it = we propose hosting the dynamic parts on our Worker under a sub-path or sub-domain. |
| D2 | Are they open to the listings, home-evaluation and checklist pages living on our Worker (e.g. a sub-domain) while the rest stays on Vercel? | Avoids rebuilding their site and removes the deploy dependency. | Yes = fastest path; no = embed-only inside their pages. |
| D3 | Do they want to keep the GTranslate widget once we provide real German/Spanish content? | Two translation layers conflict. | Keep = our translated pages must be excluded from it; drop = we must cover French too (H2). |
| D4 | Is the Vercel account theirs, and on which plan? | Serverless function limits and who pays. | — |

### E. RLP Sphere (kvCORE)
| # | Question | Why we need it | If X vs Y |
|---|---|---|---|
| E1 | Which Sphere/kvCORE tier do they have through Royal LePage, and do they have API access, Zapier, or only CSV export/import? | Features 2 and 10 need contacts and leads out of Sphere; feature 2 may need leads back in. | API/Zapier = live two-way sync; CSV only = scheduled exports by them and one-way import, occasions from a spreadsheet. |
| E2 | Can they ask Royal LePage for an integration/API key for a third party, or is that locked at the brokerage level? | Decides whether a Sphere connector is possible at all. | Locked = we work from exports and their mailbox; open = Research/Tech scope a connector. |
| E3 | Do birthdays and home/closing anniversaries exist as fields in their Sphere contacts today, and for roughly how many contacts? | Feature 10 is only as good as the data. | Populated = occasions work day one; empty = a data-capture step (forms, intake) comes first. |
| E4 | Must leads continue to be routed and reported inside Sphere for brokerage reasons? | Coexistence vs replacement of lead routing. | Yes = NRG Agent reads from Sphere and writes activity back; no = NRG Agent becomes the lead hub. |

### F. NexOne, forms and e-signature
| # | Question | Why we need it | If X vs Y |
|---|---|---|---|
| F1 | What do they use NexOne for today (transaction management, OREA forms, e-signature, brokerage deal submission), and which part is mandated by Royal LePage Team Realty? | NexOne has no public API; we must know what must stay there. | Only deal submission is mandated = we do intake and e-sign elsewhere and they upload the signed PDF; forms + signing mandated in NexOne = our role shrinks to structured intake. |
| F2 | Which forms do they mean by "webforms": client intake (buyer/seller info), showing/offer intake, or the OREA agreement forms themselves? | OREA forms cannot be prefilled by us; intake forms can. | Intake = feasible in full; OREA forms = SkySlope/DocuSign path only. |
| F3 | Do they already have SkySlope (via OREB/PropTx) or DocuSign accounts, and who pays for them? | Our forms/e-sign direction is SkySlope-first with DocuSign fallback. | Existing accounts = connect; none = a new subscription enters the running cost. |
| F4 | How many signatures per month, roughly? | E-sign plans cap API sends per user. | 5/month = standard plan; 50/month = higher tier or a different vendor. |

### G. Canva and brand
| # | Question | Why we need it | If X vs Y |
|---|---|---|---|
| G1 | Which Canva plan (Free, Pro, Teams, Enterprise), and whose account? | Brand kits, brand templates and autofill via the API depend on the tier. | Pro/Teams = brand kit + templates; Free = no brand templates, so we generate assets in our own engine instead. |
| G2 | Does a brand kit already exist (logo files, colours, fonts) in Canva or elsewhere? Which designs do they make most (listing presentations, just-listed/just-sold posts, newsletters, open-house flyers)? | We need the kit at onboarding for features 1, 6, 7; the design list defines the templates. | Kit exists = import; none = we create one (our brand-kit tool) first. |
| G3 | Should the AI create designs for them in Canva, or is a one-click "open this listing in my Canva template" enough? | Autofill via API vs link-out. | Autofill = API build; link-out = small. |

### H. Languages
| # | Question | Why we need it | If X vs Y |
|---|---|---|---|
| H1 | Who needs German and Spanish: clients (newsletters, replies, checklists, evaluation reports), the agents' own app screens, or both? | UI translation is a different build from content generation. | Content only = prompt + review work; UI too = full app localisation. |
| H2 | Is French in or out? It is on the site and in both bios. | Avoid removing a language they market when we replace machine translation. | In = 4 languages everywhere we add content; out = 3, and the GTranslate widget may stay for French. |
| H3 | Who checks the German and Spanish quality before launch (Elisabeth for German, both for Spanish)? Any brokerage review of translated material? | Native review is our quality gate; it also sets the review loop. | — |
| H4 | Roughly what share of clients speak each language? Do they want language-segmented newsletters or one bilingual issue? | Segments multiply issues (B2). | — |

### I. RealtyNinja and listings
| # | Question | Why we need it | If X vs Y |
|---|---|---|---|
| I1 | What do they pay RealtyNinja per month/year today, what is included (embed, VOW sold data, hosting?), and when does the contract renew or allow cancellation? | Research needs the real figure; the renewal date sets the switch-over deadline. | Month-to-month = switch when ready; annual renewing soon = a hard date, or a period of double cost. |
| I2 | Which RealtyNinja features do they actually use: featured listings, Ottawa search, the sold-prices (VOW) gate, saved searches/alerts for visitors, lead capture inside the embed? | Everything they use must have a replacement, especially the VOW sold page, which is their header's main button. | VOW used heavily = we must provide gated sold data (compliance + accounts); not used = simpler. |
| I3 | How many active team listings at a time, and do they also want other agents' Ottawa listings searchable (full board search) or only their own? | Feed scope, pages, and whether a VOW/IDX gate is needed. | Own listings only = light; full board search with sold data = full feed + consumer accounts. |
| I4 | The seven hand-made listing pages (e.g. `/1318-lisgar-road`): who updates them, and should they redirect to the new automatic pages? | Removes manual work and preserves SEO. | — |
| I5 | Do they want listings pushed to social (Instagram/Facebook "just listed") automatically as part of this? | Not in the 11 but adjacent; Meta app review is weeks of lead time. | Yes = add to scope later; no = note as future. |

### J. Brokerage-mandated tools and compliance
| # | Question | Why we need it | If X vs Y |
|---|---|---|---|
| J1 | Which tools does Royal LePage Team Realty require them to keep (Sphere, NexOne, REality, specific e-sign, brokerage email)? | Defines what we integrate with vs replace. | — |
| J2 | Does the brokerage need to approve client-facing automated messages, AI-generated content, or the website's listing display (branding/disclaimer rules)? | Review steps and disclaimers in templates. | Yes = a brokerage sign-off step before launch. |
| J3 | Do they have a consent record (CASL) for existing contacts, and an existing unsubscribe mechanism? | Required before any bulk send from our side. | No records = a re-permission step before the first newsletter. |

### K. Domain, DNS and accounts
| # | Question | Why we need it | If X vs Y |
|---|---|---|---|
| K1 | Who owns andradehometeam.ca (registrar) and where is DNS managed? Who can add records? | Bulk-email authentication (SPF/DKIM/DMARC) and any sub-domain for hosted pages need DNS changes. | They control DNS = fast; the web developer or an agency does = a hand-off per change. |
| K2 | Who owns the Vercel, Calendly, Google Analytics, Elfsight and social accounts? | Hand-offs and what we may touch. | — |

### L. Voice and text (features 8, 9)
| # | Question | Why we need it | If X vs Y |
|---|---|---|---|
| L1 | For voice: is in-app push-to-talk (tap, speak, hear the answer) acceptable, or is a hands-free wake word a must? Would a phone number they can call and talk to the agent be useful (e.g. in the car)? | A true wake word is not feasible as a web app; sets expectations before purchase. | Push-to-talk = feasible now; wake word = native app later or not at all; call-in voice = telephony per-minute costs. |
| L2 | Which phone(s) do they use (iPhone/Android) and do they drive a lot? | Native vs PWA options and CarPlay/Android Auto expectations. | — |
| L3 | For text: one team number or one number per agent? | Twilio numbers and routing rules. | Per agent = more numbers and per-agent policies. |

---

## 4. Not determinable from public information (left as "unknown")

- Team size beyond the two realtors shown; any admin staff.
- Where `/api/contact` delivers; who built and maintains the site; Vercel plan.
- RLP Sphere tier and API access; whether occasion fields are populated.
- NexOne plan and mandated scope; existing SkySlope/DocuSign accounts.
- Canva plan and whether a brand kit exists.
- Subscriber count, newsletter tool, consent records.
- Lead volume and sources.
- RealtyNinja price and renewal date (Research is pulling public pricing; the actual invoice is a client question, I1).
- Domain registrar / DNS control.

## 5. Out of scope for this file

No pricing, no proposal, no client-facing text. Our list prices in `_team/projects/nrgtech.md` §Prices are context for Rome only. Gap/build analysis is `01-gap-and-build-analysis.md` (Tech); costs are `02-cost-analysis.md` (Rome, from Research/Tech/AI-Model/QA).
