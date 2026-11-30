# Andrade Home Team — gap and build analysis (phase 1)

_Rome, 2026-11-23. Built from Tech's read-only code audit `_team/reports/2026-11-23-andrade-tech-gap-analysis.md` (full code evidence, function names and line numbers live there), Client Success's website findings in `00-requirements.md`, and the forms/e-sign work in `_team/reports/2026-11-20-forms-esign-plan.md` and `2026-11-23-skyslope-followup.md`. Analysis only: no code changed, nothing deployed, nothing sent. Money in CAD at US$1 = CA$1.37. Human time is excluded everywhere, per Roozbeh._

## 1. The picture in five lines

- **7 of 11 features are partial** (a real foundation is live in NRG Agent today) and **4 are new** (home-evaluation port, Canva, voice, languages). Nothing asked is impossible to approximate; three asks must be re-framed with the client (section 3).
- **About 9,600 new lines over 18 build sessions** (est.). About 85 % is shared platform work every future NRG Agent tenant gets; only the install on their site, the forward from their contact function and the RLP Sphere email/CSV mappings are Andrade-specific.
- **Their website is not a blocker.** andradehometeam.ca is hand-built static HTML on Vercel. RealtyNinja is only an embed (listings + search) plus its gated sold-prices page, so no website rebuild is needed.
- **Replacing RealtyNinja is bigger than "listings".** It also means replacing the gated sold-prices page (their header's main button) and the 7 hand-made listing pages. OIH already runs a working version of both to copy from.
- **No Cloudflare plan change is forced.** The NRGTech Worker is already on Workers Paid; all new jobs ride the existing 5-minute cron; usage stays inside included quotas at their scale (est.).

## 2. Per feature

Status key: **Exists** = live today, **Partial** = foundation live, gap to build, **New** = nothing in NRG Agent yet.

| # | Feature | Status | What exists today | What we build | Depends on | Lines / sessions (est.) |
|---|---|---|---|---|---|---|
| 1 | Newsletter + semi-automated comms, scheduled bulk sends | Partial | Mailchimp connection (read-only), drafts with one-tap approval, brand kit + signature, document engine with a newsletter kind, Outlook and Resend sending, 5-min cron | Campaign object (audience, schedule, status); issue generated from chat, links, uploaded images and PDFs in their brand; edit by hand or by chat; scheduler; bulk-send engine in batches of 100 with per-recipient unsubscribe and bounce handling; video as poster image linking to the clip | A verified sending domain for them in Resend (DNS records on their domain), CASL express consent per recipient | 1,250 / 2 |
| 2 | Automatic lead follow-up, email + text | Partial | Website lead key, Haiku-drafted first reply (email or text), approvals, after-hours autopilot, SMS sending, portal-lead email parsing | Multi-step cadences (e.g. day 0 text, day 1 email, day 3 text) that stop on reply; editable templates; their six site forms forwarded into NRG Agent by a ~20-line edit to their contact function (the OIH pattern); optional RLP Sphere lead-email parser | Their developer or repo access for the contact-function edit; a Twilio number for their tenant; 2–3 RLP Sphere lead-email samples if that source is wanted | 700 / 1 |
| 3 | AI home evaluations + agent edit + CMA PDF | New in NRG Agent (live single-tenant in OIH) | OIH engine, Edit & Regenerate, CMA PDF, nightly self-check; NRG Agent has the feed, a CMA report from comps, the PDF writer, approvals and Outlook attachments | Port the engine's pure functions into a tenant module; valuation record with versions; Edit & Regenerate by chat; final CMA PDF; nightly self-check per tenant. Intake comes through their existing "Home Evaluation Request" form via the feature 2 forward, so no new form on their site | SimplyRETS feed for their board **with sold data**; engine re-baseline if their board differs from Ottawa | 1,650 / 3 |
| 4 | Listings on their website (replace RealtyNinja) | Partial | Tenant feed + listing search in NRG Agent; OIH renders full listing pages and runs a gated sold-prices page | Public keyed listings API with caching; embeddable widget for their static pages; hosted listing detail pages (replace the 7 hand-made pages); tenant sold-prices gate (registration, terms, sold search, lead hand-off) | SimplyRETS for their board incl. sold/gated-sold rights and board paperwork; access to their static site; optional branded subdomain (Cloudflare for SaaS, price not checked) | 1,450 / 3 |
| 5 | Webforms into NexOne + e-signatures | Partial (deal record in build in another chat) | Deal record tables and tools in build; document engine; approval gate | Intake forms into the deal record; e-signature through SkySlope (preferred) or DocuSign (fallback); hand-off of the signed package to NexOne by email/upload plus a deal-export ZIP | SkySlope partner credentials (pending, unpriced) or DocuSign; NexOne has no public API | 950 / 2 after vendor access |
| 6 | Canva connection | New | OAuth connection framework, brand files, generated images | Canva connection; push our images into their Canva; fill their brand templates (autofill) with listing and agent data; export back as PDF/PNG; hand them the Canva edit link to finish | NRGTech Canva app registration; client on Canva Pro/Teams with templates built once | 450 / 1 |
| 7 | Branded buyer, seller and follow-up checklists as forms | Partial | Document engine checklist kind, brand kit, OIH checklist PDFs, to-dos | Public branded form framework hosted on our Worker (also the base for 3 and 5); submissions become client records, to-dos and push; "send checklist" by email/text; completed-checklist PDF | Content writes the three checklists; Design approves the look | 650 / 1 |
| 8 | NRG Agent by text (clients + team) | Partial | Signed Twilio webhook, tenant routing, SMS inbox, drafted answers on Today, CASL gate | Conversation mode: identify client vs teammate vs unknown; consent keywords; teammates get the full agent by text after binding their phone; clients get a restricted assistant (library, listings, hand-off; never prices or legal) behind an owner switch, off by default | Twilio (exists); Canadian carrier rules for business texting | 600 / 1 |
| 9 | NRG Agent by voice | New (voice is out of v1) | Nothing | Push-to-talk in the app (browser speech-to-text, spoken replies), plus a "Hey Siri, NRG Agent" shortcut guide. Optional: call the NRG Agent number and talk (Twilio Voice) | Browser speech APIs (free); optional speech vendor; Twilio Voice for the call option | 450 / 1 (+900 / +2 for phone voice) |
| 10 | Birthdays + anniversaries | Partial | Occasion scan from Follow Up Boss fields, upcoming-occasions tool, morning-brief line; OIH has the daily digest | Occasion columns on clients; CSV import with a column-mapping step (RLP Sphere export preset); daily digest; greetings drafted a week ahead and on the day | A sample RLP Sphere CSV export from the client | 450 / 1 |
| 11 | English, German, Spanish | New | Nothing (UI hard-coded English) | Language per user and per client; agent replies and client drafts in that language; language on generated documents and newsletters; app UI string tables for the three languages. French is a cheap add (≈100 lines) once the framework exists | Content review of German and Spanish strings | 1,000 / 2 |
| | **Total** | | | | | **9,600 / 18** (+ phone voice 900 / 2; + French 100 / ¼) |

## 3. What cannot be done as asked, and the nearest thing we can do

| Ask | Why not as asked | Nearest alternative |
|---|---|---|
| **Webforms flow into NexOne** (feature 5) | NexOne has no public API, only a "become a partner" contact form. OREA licenses the forms, will not license third-party prefill, and we may not host or prefill blank OREA forms ourselves. | Forms flow into NRG Agent's deal record; signatures go through SkySlope Forms (an OREA licensee, bundled in PropTx board dues) or DocuSign for non-OREA documents; the signed package goes to NexOne by email or one upload. If they would switch transaction work to SkySlope, the flow becomes end-to-end. |
| **"Hey NRG Agent" wake word** (feature 9) | iOS gives web apps no background microphone or wake-word hook; even native iOS apps cannot run a custom always-on wake word. | Push-to-talk inside the app, plus a "Hey Siri, NRG Agent" shortcut that opens the app already listening, plus (optional) phoning the NRG Agent number to talk hands-free in the car. |
| **OREA forms filled by NRG Agent** (feature 5) | Needs NRGTech's own OREA Standard Forms licence; OREA said no to third-party prefill (2026-11-23). | Fill happens inside SkySlope through its partner API once credentials arrive; NRG Agent supplies the deal data. |
| **Live connection to RLP Sphere** (features 2 and 10) | No agent-level API, webhook or Zapier trigger for rlpSPHERE (kvCORE) has been found; Research is confirming. | Leads come straight from their site via the contact-function forward (faster than the CRM anyway); RLP Sphere lead emails parsed like Realtor.ca's; contacts and occasions from a monthly CSV export. RLP Sphere stays their system of record. |

## 4. Risks worth naming before pricing

- **Sold data.** If their SimplyRETS tier does not carry sold records, both the sold-prices page (feature 4) and the evaluation engine (feature 3) stall. This is the single biggest technical dependency.
- **Gated sold-data compliance.** Board rules for showing sold prices (registration, terms, limits, audit) differ by board; OIH's version is the template, another board can add a session.
- **Evaluation port size.** The OIH engine is about 6,000 lines single-tenant; if its pieces do not lift cleanly, feature 3 can double (+1–2 sessions).
- **Client-facing texting** (feature 8) is the first place NRG Agent speaks to the public unsupervised. It stays off by default, with strict rules and a hand-off path.
- **Deliverability.** A new sending domain for newsletters needs warm-up and correct DNS records, set by whoever controls their DNS.
- **Vendor calendar time.** SkySlope, Canva and board paperwork are not ours to schedule.

## 5. Suggested build order (for pricing a phased start)

| Phase | Features | Why first | Sessions | Waits on |
|---|---|---|---|---|
| 1. Day-one value | 2 (site forms forwarded + follow-up cadences), 10 (occasions + CSV), 7 (form framework + checklists) | Uses what is live; the client sees automated touchpoints in week one; the form framework underpins 3 and 5 | 3 | Their developer for the contact-function edit; Twilio number; RLP Sphere CSV sample |
| 2. Website | 4 (listings + sold-prices page + listing pages), 3 (home evaluations) | Retires RealtyNinja and adds the seller-lead engine | 6 | SimplyRETS feed with sold data; board terms |
| 3. Communications | 1 (newsletter), 8 (texting), 11 (languages) | Newsletter needs the consented list that phases 1–2 fill; languages land before the first German or Spanish issue | 5 | Sending-domain DNS; Content review of DE/ES |
| 4. Vendor-gated | 5 (e-sign), 6 (Canva), 9 (push-to-talk) | Waits on SkySlope, Canva app, their Canva templates | 4 | SkySlope reply; Canva registration |
| Options | Phone-call voice; French | Only if wanted | +2; +¼ | Twilio Voice; Content review |

Build-token cost per phase is in `02-cost-analysis.md`.
