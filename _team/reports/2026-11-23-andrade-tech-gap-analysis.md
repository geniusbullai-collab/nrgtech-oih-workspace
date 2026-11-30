# Andrade Home Team: per-feature gap analysis and build-cost estimate (Tech, 2026-11-23)

_Read-only analysis for Rome's cost total. No code changed, nothing deployed, no vendor contacted. Code evidence is from the working copy on 2026-11-23 (`nrg-ai/src/*.js`, OIH `worker.js`); line numbers are from that copy. All money in CAD at **US$1 = CA$1.37** (stated once here, used throughout). Every external price carries its URL and the date it was read. Human time is excluded everywhere, per Roozbeh. Estimates are marked "est." with the method in §B._

## 0. Headline

- **7 of the 11 features are partial** (a real foundation exists in NRG Agent today), **4 are new** (home-evaluation port, Canva, voice, three languages). Nothing requested is impossible, but three asks need re-framing with the client: NexOne (no API: hand-off by email/manual upload), true "Hey NRG Agent" wake word (not possible on an iOS PWA; push-to-talk and Siri-shortcut launch are), and RLP Sphere automation (no agent-level API known: email-parsed leads + CSV import).
- **The website is not a blocker.** Client Success verified on 2026-11-23 that andradehometeam.ca is hand-built static HTML on Vercel (no CMS). RealtyNinja is only a JS embed on `listings.html` (featured listings and search), plus its **VOW sold-prices gate** on `sold-listings.html`, which is the main header button. The site also has 7 hand-maintained per-listing pages. All six forms post JSON to one Vercel function `/api/contact`; where it delivers is unknown. Content is English only, with the free GTranslate widget providing en/fr/de/es. The team is 2 realtors (Eduardo EN/FR/ES, Elisabeth EN/DE/ES) at Royal LePage Team Realty. The site has no trace of kvCORE/Sphere, NexOne, Canva or Mailchimp. What this changes:
  - We ship embed snippets plus Worker-hosted pages, not a WordPress plugin.
  - Replacing RealtyNinja also means replacing the VOW sold-data page. OIH already has this pattern.
  - Lead follow-up can start on day one by pointing `/api/contact` at our lead endpoint. This is the OIH pattern: a few lines in their repo.
- **Roughly 9,600 new lines of code** across 11 features (est.). About 85 % is shared platform work every future tenant gets. Only the embed install on their static pages, the `/api/contact` forward and the RLP Sphere email/CSV mappings are Andrade-specific.
- **Anthropic tokens to build, API-equivalent at Claude Fable 5.1 list prices: CA$250 low / CA$512 expected / CA$1,396 high** (Opus 5.5: CA$132 / 273 / 641). These are revised after QA F1. The first version double-counted transcript lines and priced the wrong cache TTL, and overstated about 3x.
  - Low = lines × measured code-only rate.
  - Expected = 18 session-days × the median November build day.
  - High = 18 × the 90th-percentile day. **On the current Max subscription the marginal dollar cost is CA$0**, because the plan is flat-rate and "extra usage" is off. The real cost on Max is calendar time: about 18 build sessions, roughly 4 working weeks at one heavy session per day.
- **No Cloudflare plan change is forced.** The NRGTech Worker is already on Workers Paid (US$5/mo minimum; cron trigger live). Three features would have been impossible on Free (home-evaluation CPU, bulk sends, phone voice); one (phone-call voice) needs a Durable Object; none needs Queues at Andrade's likely volume.
- **Vendor-gated items:**
  - e-sign: SkySlope partnership, or the DocuSign fallback.
  - SimplyRETS feed for their board, with sold data for the VOW page and evaluations.
  - Twilio number for their tenant.
  - Canva app credentials.
  - Write access to their Vercel repo, or their developer pasting our snippets and the `/api/contact` forward.

## A. Summary table

| # | Feature | Status today | Shared vs Andrade-specific | New code (est. lines) | Sessions (est.) | Est. tokens, deduplicated (output / 1-h cache-write / cache-read) | Est. build cost, CA$, Fable 5.1 API-equivalent (low / expected / high) | Forces Workers Paid? | Vendor dependency |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Newsletter + scheduled bulk sends | **Partial** (Mailchimp read-only, drafts, brand kit, docs engine incl. `newsletter` kind, Outlook/Resend send) | Shared | 1,250 | 2 | 136 K / 0.47 M / 30.6 M | 33 / 57 / 155 | Needs Paid (already) | Resend domain for client (DNS) or Mailchimp write key |
| 2 | Automatic lead follow-up, email + text | **Partial** (lead intake, Haiku first reply, approvals, after-hours autopilot, SMS send) | Shared (`/api/contact` forward + RLP Sphere email parser = client-specific) | 700 | 1 | 76 K / 0.26 M / 17.2 M | 18 / 28 / 78 | No | Twilio number (tenant); edit to their Vercel `/api/contact`; RLP Sphere notification-email samples |
| 3 | Home evaluations + agent edit + CMA PDF | **New in NRG Agent** (exists single-tenant in OIH `worker.js`) | Shared | 1,650 | 3 | 179 K / 0.61 M / 40.4 M | 43 / 85 / 233 | Needs Paid CPU (already) | SimplyRETS feed with sold data; Google Geocoding kept (≈75–300 calls/mo, inside free cap); Market Analytics add-on **dropped** |
| 4 | Listings on their website + VOW sold-data page | **Partial** (tenant feed + `search_listings`; OIH renders pages and runs a VOW gate) | Shared widget/VOW + Andrade install | 1,450 | 3 | 157 K / 0.54 M / 35.5 M | 38 / 85 / 233 | No | SimplyRETS for their board **incl. sold/VOW data**; access to their static site |
| 5 | Webforms into NexOne + e-sign | **Partial** (deal record Phase 1 in build; docs; approvals) | Shared | 950 | 2 (+ vendor wait) | 103 K / 0.35 M / 23.3 M | 25 / 57 / 155 | No | DocuSign (sandbox exists) or SkySlope partner API; NexOne = email hand-off only |
| 6 | Canva connection | **New** | Shared | 450 | 1 | 49 K / 0.17 M / 11.0 M | 12 / 28 / 78 | No | Canva integration (Connect API); client's Canva Pro/Teams for autofill |
| 7 | Branded checklists as forms | **Partial** (docs `checklist` kind, brand kit, OIH checklist PDFs) | Shared | 650 | 1 | 71 K / 0.24 M / 15.9 M | 17 / 28 / 78 | No | none |
| 8 | NRG Agent by text (clients + team) | **Partial** (signed Twilio webhook, tenant routing, SMS inbox, CASL gate) | Shared | 600 | 1 | 65 K / 0.22 M / 14.7 M | 16 / 28 / 78 | No | Twilio (exists); carrier registration (Research) |
| 9 | Voice | **New** (out of v1) | Shared | 450 push-to-talk (+900 phone voice) | 1 (+2) | 49 K / 0.17 M / 11.0 M (+98 K / 0.33 M / 22.1 M) | 12 / 28 / 78 (+23 / 57 / 155) | Phone voice needs a Durable Object (Paid, already) | Browser STT free; server STT/TTS vendor optional; Twilio Voice |
| 10 | Birthdays/anniversaries from RLP Sphere | **Partial** (FUB custom-field import, `upcoming_occasions`, brief line; OIH has the digest cron) | Shared (CSV mapping = client-specific) | 450 | 1 | 49 K / 0.17 M / 11.0 M | 12 / 28 / 78 | No | kvCORE CSV export format |
| 11 | Three languages (EN/DE/ES; FR a cheap add) | **New** (site uses GTranslate; NRG Agent is English-only) | Shared | 1,000 | 2 | 109 K / 0.37 M / 24.5 M | 26 / 57 / 155 | No | none |
| | **Total (push-to-talk voice only)** | | | **9,600** | **18** | **1.04 M / 3.57 M / 235 M** | **CA$250 / 512 / 1,396** | | |
| | Optional: phone-call voice | | | +900 | +2 | | +23 / 57 / 155 | | |
| | Optional: French | | | +100 | +0.25 | | +3 / 7 / 19 | | |

Definitions (§B.4; figures revised after QA F1, deduplicated by message id, cache writes at the 1-hour TTL Claude Code uses):
- **Low:** lines × US$0.0190 a line (yardstick A).
- **Expected:** sessions × US$20.75 (median November build session-day, 84 real API messages).
- **High:** sessions × US$56.62 (90th-percentile build session-day).

**Opus 5.5 reading of the total: CA$132 / 273 / 641.** On the Max subscription: CA$0 marginal, 18 session-days of time.

---

## A. Detailed per-feature analysis

### 1. e-Newsletter and semi-automated client communications

**What exists (evidence).**
- Mailchimp connection, tenant-scoped, **read-only**: `b0_agent_app.js:1202-1320` (`agMcSync` pulls audience members into `ag_clients` with CASL consent; comment at `:1206` "Nothing is written back to Mailchimp"; 6-hourly sync).
- Drafting + one-tap approval: `draft_message` tool (`:2314`), `ag_approvals` table, `agApprovalSend` (`:990-1002`) sends email via Outlook (`agMailSend` `:1759`) or SMS (`agSmsSend` `:1091`).
- Brand kit per tenant (`b0_brand.js`, `agMailHtml :153` wraps HTML in brand, signature appended to every send).
- Document engine with a `newsletter` document kind already declared (`b0_docs.js` `AG_DOC_KINDS`), HTML writer `agDocHtml :304`, images in R2 (`agDocImages :481`, 6 images ≤ 450 KB each), Sonnet writes the spec from a brief (`agDocCreate :539`).
- Transactional email via Resend (`agResend :710`, `RESEND_API_KEY` binding; sends from `send.nrgtech.ca`).
- Cron every 5 minutes (`agRunJobs :2027`, `scripts/ensure_cron.sh`), per-job metering `agJobUsage :1931`, push `agPushUser :1897`.

**What is missing.** A campaign object (audience segment, schedule, status), a generation step that assembles an *issue* from the agent's inputs (chat text, links, uploaded images/PDFs) into branded email HTML, a review/edit loop (edit by hand in a page, or by chat: "shorter intro, swap the photo"), a scheduler, a **bulk-send engine** with per-recipient unsubscribe links and bounce handling, send statistics, and video handling (email clients do not play video; the standard is a poster image linking to the hosted clip).

**Approach.** `ag_campaigns` (+ `ag_campaign_recipients`) in D1; `create_campaign` tool reusing `agDocCreate`'s Sonnet spec pass with a newsletter template (brand colours, logo from `/brand/<tenant>/…`, images uploaded to R2 under `campaigns/<tenant>/…`); a Campaigns page in the PWA (preview, edit blocks, "ask NRG Agent to change", approve, schedule); a `campaign_send` job in `agRunJobs` that sends in chunks of 100 through **Resend's batch endpoint** (recipients = `ag_clients` with `consent_type = 'express'` and a Newsletter tag, unsubscribe token per recipient, suppression list), or alternatively through the Mailchimp campaigns API if the client keeps Mailchimp (that needs a write-capable key and makes Mailchimp the sender of record). Outlook is **not** the bulk channel (Graph per-mailbox sending limits and reputation risk); Outlook stays for 1:1 sends. Single-recipient "semi-automated" comms already exist via `draft_message` + approval.

**Dependencies.** The site shows no Mailchimp, so the default path is Resend. That needs a verified sending domain for the client in Resend: DKIM/SPF records on andradehometeam.ca or a `mail.` subdomain, added wherever their DNS lives (Vercel DNS or the registrar). A Mailchimp write key applies only if they already pay for Mailchimp elsewhere. CASL express consent per recipient (the consent model already exists). Resend plan tier depends on monthly volume (Research has the price).

**Risks.** Deliverability (new domain warm-up); the 25-document/day cap pattern should get a campaign-per-day cap too; images > R2 free tier only at scale; "video in the newsletter" expectation (poster + link).

**Shared vs specific.** Shared: every tenant gets Campaigns. Nothing Andrade-specific.

**Build size.** ≈ 900 server + 250 client + 100 tests/journey = **1,250 lines, 2 sessions.**

### 2. Automatic lead follow-up by email and text

**What exists.** Website lead key per tenant (`agLeadKeyLookup :885`, `POST /api/leads/in :2876`); the shared pipeline `agLeadProcess :922` (client row, to-do, **Haiku-drafted first reply as email or 300-char text** `agDraftFirstReply :893`, push, autopilot after 9 pm when the owner switched it on and consent ≠ none `:953`); portal-email leads parsed from Realtor.ca-style notifications (`agIsPortalLead :963`, `agPortalLead :968`); SMS sending with the tenant's Twilio number (`agSmsSend :1091`); inbox and text sync every 5 minutes (`agMailSync :1705`, `agSmsInbound :1060`).

**What is missing.** Multi-step cadences (day 0 text, day 1 email, day 3 text, day 7 email…), stop-on-reply (link inbound mail/SMS back to the enrolment), per-tenant cadence templates editable in chat, and RLP Sphere as a lead source.

**Approach.** `ag_sequences` + `ag_sequence_steps` + `ag_enrolments`; `agLeadProcess` enrols new leads by category; a `sequence_tick` job fires the next step as an **approval** (or sends under autopilot, honouring the existing consent gate); `agMailSync`/`agSmsInbound` mark the enrolment "replied" when the sender matches. RLP Sphere (kvCORE) has no agent-level API that Research has found, so leads arrive several ways.

(a) **Their website, day one.** All six site forms (Home Evaluation Request, Sold Data Request, Client Referral, Concierge/Contact, Market Report Subscription, Trade Recommendation) POST JSON to a single Vercel function, `/api/contact`. Adding one `fetch` to that function forwards each submission to `https://app.nrgtech.ca/api/leads/in` with the tenant's lead key. This is exactly what the OIH Worker does at `worker.js:1565-1570`, and the six form names map onto our lead categories. Whatever the function does today (email them, push to Sphere) keeps running. The change is about 20 lines in their repo, done by their developer or by us with repo access. On our side, the lead key needs a category map plus an admin check: ≈ 60 of the 700 lines.

(b) **kvCORE's new-lead notification email** is parsed like the Realtor.ca one (needs 2–3 real samples from the client to write the parser), (c) CSV import for backfill; (d) optional Zapier if their plan includes it (Zapier → our `/api/leads/in`).

**Dependencies.**
- A Twilio number bought through `agSmsBuy :1154` for the Andrade tenant: a Canadian number, with carrier registration details from Research.
- The `/api/contact` edit on their Vercel project.
- The client's kvCORE email samples. These are needed only if leads also reach Sphere from sources outside their site (for example the Royal LePage portal).

**Risks.** CASL: texting a lead who filled a web form is implied consent (6 months); the cadence must stop at the consent boundary and carry an opt-out line (the SMS path already has the CASL gate). Autopilot for multi-step sends is a bigger trust step than the first reply; keep it off by default.

**Shared vs specific.** Sequences are shared; the kvCORE parser is Andrade-specific until a second kvCORE client appears.

**Build size.** ≈ 500 server + 120 client + 80 tests = **700 lines, 1 session.**

### 3. Home evaluations with agent edit and CMA PDF

**What exists.** All of it in the **OIH Worker, single-tenant**: valuation engine `runValuationEngine worker.js:14040`, `computeEngineValuation :14298`, comps `fetchHomeEvalComps :12607`, `homeEvalCompScore :12587`, reconciliation `reconcileEstimateWithComps :12455`, narrative `generateValuationNarrative :14551`, CMA PDF `generateHomeCmaPdf :14577` + `renderCmaReportHtml :39304`, **Edit & Regenerate** (`interpretValuationInstructions :14800`, `regenerateHomeValuation :14911`, admin editor `renderValuationEditor :26486`, draft email `handleAdminValuationDraftEmail :15128`), versions/snapshots `saveValuationSnapshot :14411`, nightly learning `runEngineLearningTick` (in the `scheduled` handler `:57409`), the public form/widget `homeEvalWidgetMarkup :33292` + `initHomeEvalWidget :33602` + page `renderHomeEvaluationPage :34280`, lead capture ahead of the engine `sendHomeEvalLead :18020`, land branch `runLandValuation :17922`. Span: roughly 6,250 lines (engine + handlers, 12344–18600) plus 2,300 lines of widget/page (33292–35600) plus the admin editor and CMA renderer. NRG Agent has the tenant feed (`agFeedSearch :519`), `cma_report` from feed comps (`b0_docs.js agCmaCreate :584`, sold + active comps, median/percentile helpers), the PDF writer, approvals and Outlook attachments.

**What is missing in NRG Agent.** The engine itself, its inputs model, the review/edit loop, the public form on the client's site, the nightly self-check, the CMA layout OIH uses.

**Approach (port into the tenant model, per the handover rule "don't port single-tenant code": lift the pure functions, rebuild the I/O).** New module `b0_valuation.js`: (a) pure engine functions copied from OIH (`runValuationEngine`, comp scoring, reconciliation, clamp-vs-comps; they take plain inputs and comps and are tenant-agnostic) with the feed I/O replaced by `agFeedSearch`; (b) `ag_valuations` table (inputs, comps, estimate, versions, status draft|reviewed|sent); (c) **intake.** For Andrade, the existing "Home Evaluation Request" form on their static site already posts to `/api/contact`. The forward from #2 delivers it to `agLeadProcess`, which saves the lead first (the OIH lost-lead lesson) and then queues a draft valuation for the agent to review. No new public form is needed on their site. For tenants without one, a public hosted form `app.nrgtech.ca/f/<tenant>/home-evaluation` (built on the #7 form framework) plus an embed snippet. This saves about 150 lines against a from-scratch widget; (d) a `home_evaluation` tool and a Valuation card in the PWA with **Edit & Regenerate by chat** (Sonnet with `thinking` between tool calls, as the documents engine already does) and a "Build final report" button; (e) CMA PDF through the existing `b0_docs.js` writer, extending the `cma_report` spec with the OIH sections (estimate band, comp table, map link, methodology, disclaimers); (f) a nightly `valuation_selfcheck` job per tenant (sold-data backtest, flag drift) in `agRunJobs`; (g) approval + Outlook send with the PDF attached (exists).

**Paid add-ons in the ported engine: decision.**
- **SimplyRETS Market Analytics (US$40/mo add-on): DROP.** In OIH, `fetchMarketAnalytics` (`worker.js:18939`, `GET /properties/analytics`, hard-coded `counties: "Ottawa"`) is called only inside `try { … } catch { marketBenchmark = null; }` (`:15022`, `:17934`, `:18146`, `:18427`). Its output reaches two places:
  - a "citywide market snapshot, broad backdrop only" paragraph in the narrative prompt (`buildEvaluationUserPrompt :12367`);
  - one CMA section (`generateHomeCmaPdf :14577`).

  It does not feed the estimate (`runValuationEngine`). The port computes the same averages (count, average price, beds, baths, top areas) from the tenant feed rows it already pulls for comps, and omits the section when the sample is thin. No add-on cost.
- **Google Geocoding: KEEP (Essentials SKU only).** `geocodePoint` (`worker.js:18812`) → `geocodePlace :18747` tries three Google services in order: Place Details (only when the form supplies a place id), Geocoding, then legacy Find Place. Nominatim is the free fallback. In the valuation path it geocodes:
  - the **subject** once per evaluation (`:14300`; `:17925` for land; `:18261` on report build);
  - a **comp only when the feed row has no lat/lng** (`:14866` manual comps added in the editor, `:17282`). Feed rows normally carry coordinates.

  The port keeps Geocoding for the subject and coordinate-less comps, **drops the legacy Find Place step** (Pro SKU, US$17 per 1,000 above 5,000 free per the same page) in favour of Nominatim, and caches address → point in D1 so Edit & Regenerate does not re-geocode.
  - **Volume at 25 evaluations/month:** expected about **75 calls** (subject plus about 2 coordinate-less comps each); high about **300** (12 per evaluation if the board feed lacks coordinates).
  - **Price** (https://developers.google.com/maps/billing-and-pricing/pricing, read 2026-11-23): Geocoding Essentials is **free up to 10,000 events a month**, then **US$5.00 per 1,000** (10,001–100,000). So about **CA$0/month**. Even with the free cap fully used elsewhere on the same billing account, 300 calls would be US$1.50 = CA$2.06/month.
  - Andrade's intake comes from their static form, so no Places Autocomplete cost.

**Dependencies.** SimplyRETS feed for the client's board **with sold records** (OIH needed a SimplyRETS unblock for sold data; Premium tier per the brief); `GOOGLE_MAPS_API_KEY` exists for geocoding (see the decision above); Sonnet for narrative/edit; the client's market: the OIH engine is tuned on 1,010 Ottawa sales; a different board means re-baselining the clamps (one extra session, included in the "3").

**Risks.** Accuracy and liability wording per market (RECO: an AI estimate is not an appraisal; OIH's disclaimers carry over); CPU time (engine + PDF run inside one request today on OIH's Paid plan; fine on NRGTech Paid); feed field coverage (sqft/year built ~0 % populated in Ottawa; may differ elsewhere).

**Shared vs specific.** Shared: becomes the NRG Agent Pro/Team "Home Evaluation" feature. Nothing Andrade-specific except the embed on their site.

**Build size.** ≈ 700 engine port + 400 edit UI/tool + 150 intake (lead → valuation queue; hosted form reuses #7) + 200 PDF spec + 200 tests = **1,650 lines, 3 sessions**, tied with #4 as the largest item.

### 4. Listings on their website (SimplyRETS), including the VOW sold-data page

**Their site today (Client Success, verified 2026-11-23).** andradehometeam.ca is hand-built static HTML on Vercel. It has no CMS, uses versioned assets, is actively maintained, and the homepage was modified today. RealtyNinja (account `eduardoandrade2`) appears in two places:
- a **JS embed** on `listings.html` showing featured listings and search;
- RealtyNinja's **VOW sold-prices gate** on `sold-listings.html`. This is the **main header button**, so sold data is their lead magnet.

The team also hand-maintains **7 static per-listing pages**. Replacing RealtyNinja therefore means replacing three things: the search embed, the VOW sold page, and the manual listing pages.

**What exists.**
- NRG Agent: tenant feed connection and search (`agFeedPage :502`, `agFeedSearch :519`, `agListingSimple :493`, Ottawa preset/areas).
- OIH renders complete listing surfaces: `fetchSimplyRetsListings :19037`, `handleSearchResults :19380`, `renderSearchPage :19520`, `listingCardHtml :24592`, `renderListingsPage :24709`, `handleGetListing :19434`, photos `fetchListingPhotos :12102`, and the compliance-field and MLS®-number display rules from memory.
- OIH runs the **VOW pattern in production**: registration and login (`handleVowRegister worker.js:997`, `handleVowLogin :1061`, `handleVowResetPassword :1095`, sessions `createVowSession :946` / `getVowSessionUser :957`, `handleVowSessionCheck :1127`), a registration lead `sendVowRegistrationLead :982`, a stale-password rule for sold data `vowPasswordStaleForSoldData :977`, the gate page `renderVowAccessPage :21838`, the client portal `renderClientPortalPage :22067`, sold pages `renderSoldListingPage :24638`, and the 401 → `/vow-access?redirect=` pattern in its page scripts (`:33977`).
- NRG Agent's own email-code sign-in (`agAuthStart :218`, `agAuthVerify :246`) is a ready passwordless model for a VOW account.

**What is missing.**
- A **public, keyed JSON API** per tenant.
- An **embeddable search widget**, with caching.
- A **tenant VOW**: visitor registration with the board's VOW terms acceptance, a session cookie, sold-data search behind the gate, and every registration delivered as a lead.
- **Hosted listing pages** that replace the 7 hand-made ones.

**Approach.**
1. **API.** `GET /api/public/<tenant>/listings?key=…&area=&beds=&min=&max=` and `/api/public/<tenant>/listing/<mls>` with the Cache API (5–15 min TTL, so SimplyRETS calls are bounded regardless of site traffic) and a per-tenant public key, separate from the lead key.
2. **Widget.** `app.nrgtech.ca/widget/listings.js`: vanilla JS + CSS in the tenant's brand colours. It drops into `listings.html` exactly where the RealtyNinja embed sits today: one `<script>` and one `<div>`. Featured listings come from the agents' own listings in the feed (agent/office id filter), which replaces the hand-maintained per-listing pages with hosted pages at `app.nrgtech.ca/l/<tenant>/<mls>`. They link from their site or 301 the old static pages. The compliance footer (listing brokerage, board disclaimer, MLS® mark) is baked in, and "Ask about this home" posts to the lead key (feeds #2).
3. **VOW sold page.** `app.nrgtech.ca/v/<tenant>/sold` (or the same widget in `mode=sold` on `sold-listings.html`): email-code registration with the VOW terms checkbox, recorded with a timestamp and IP for the board audit. The session cookie is scoped to the widget origin. Sold search runs from the tenant feed's sold records, and each registration becomes an NRG Agent client with source "Sold data request" and a to-do. The site already has a "Sold Data Request" form on `/api/contact`, which #2's forward also captures.
4. **Branded domain (optional).** A cross-site cookie inside an embed on a static third-party domain is unreliable (Safari ITP). The robust options are (a) a full-page hosted VOW that the header button links to, or (b) a subdomain such as `homes.andradehometeam.ca` pointed at our Worker. Option (b) needs Cloudflare for SaaS custom hostnames on the NRGTech account, because their DNS is not on our Cloudflare. That price was not checked in this pass; Ops/Research to confirm.
5. **No WordPress plugin is needed** (static site).

**Dependencies.**
- A SimplyRETS feed for the client's board **with sold data and VOW display rights**. The brief lists Basic US$49/mo + US$99 one-time and Premium US$99 for brokerage; Research confirms which tier carries sold/VOW data for their board.
- The broker's data-licence and VOW paperwork (SimplyRETS handles the broker form).
- Edit access to the static site, or their developer pasting two snippets and changing the header link.

**Risks.**
- **VOW compliance is the hard part.** Board rules require registration, terms acceptance, sold-data limits and a retention/audit trail. OIH's implementation is the template, but rules differ per board.
- **SEO.** A JS widget is not indexed the way RealtyNinja's pages are; the hosted detail pages mitigate this.
- **GTranslate** translates in-page embeds but not iframes or hosted pages. Our own i18n (#11) covers those.
- **Photo bandwidth.** Proxy photos through the Worker only if the board blocks hotlinking.

**Shared vs specific.** The widget, the API and the tenant VOW are shared (they also sell to Pouya/Sonya-type clients). The install on their static pages and the retirement of the 7 hand-made pages are Andrade-specific.

**Build size.** ≈ 400 server API + 500 widget + 450 tenant VOW (registration, terms, session, sold search, lead hand-off) + 100 tests/journey = **1,450 lines, 3 sessions** (the WordPress plugin is dropped; the VOW is added).

### 5. Webforms connected to NexOne, with e-signatures

**What exists.** Deal record Phase 1 is in build in another chat: `b0_deals.js` (638 lines today: `ag_deals`, `ag_deal_parties`, `ag_forms`, `ag_form_templates`, `ag_form_mappings`; tools `save_deal`, `find_deals`, `prefill_form` `:555-566`; deal sheet PDF via docs; guard rule `AG_DEAL_RULE`); the full assessment is `_team/reports/2026-11-20-forms-esign-tech-assessment.md` (connection framework, approvals gate, webhook pattern) and the plan `…-forms-esign-plan.md`.

**What is actually buildable.**
- **Webforms → our deal record:** yes. Public branded form pages (the same framework as #7) for buyer/seller intake, posting into `ag_deals`/`ag_clients` with the missing-fields checklist. ~200 lines on top of Phase 1.
- **E-sign:** SkySlope Forms first (OREA-licensed forms stay inside the licensee; partner API credentials by partnership, pending Roozbeh's emails), DocuSign fallback (developer account exists; `docusign` connection kind, template-based `send_for_signature` behind an `esign` approval, Connect webhook, `signature_status`). ~500 lines per the assessment's Phase 2.
- **NexOne:** no public API ("become a partner" form only). What we can do: email the completed/signed package to the agent (or to a NexOne intake address if NexOne offers email-to-transaction; unknown, Research) with a one-line checklist, so the agent uploads to NexOne in one step; plus a "deal export" ZIP (deal sheet + signed PDFs) from the Documents page. ~100 lines. **Say plainly to the client: forms do not flow *into* NexOne automatically; they flow into NRG Agent, get signed through SkySlope/DocuSign, and are handed to NexOne by email/upload.** If they would switch from NexOne to SkySlope (bundled in OREB dues if they are OREB members), the flow becomes end-to-end.

**Dependencies.** SkySlope partnership (unpriced, gated) or DocuSign (CA$66/mo Starter per the plan, billed to the agent's own account when they connect it); new Worker secrets `DOCUSIGN_CLIENT_ID`, `DOCUSIGN_CLIENT_SECRET`, `DOCUSIGN_CONNECT_SECRET` (+3 bindings, 25 → 28; `fetch_bindings.sh` before deploy) and/or SkySlope client id/secret (+2).

**Risks.** Highest vendor risk of the eleven; OREA licensing forbids us hosting/prefilling blank OREA forms ourselves; "never signs, never sends offers" rule must stay enforced server-side.

**Shared vs specific.** Shared.

**Build size.** ≈ 950 lines beyond Phase 1, **2 sessions after vendor access** (DocuSign path can start now against the sandbox).

### 6. Canva connection

**What exists.** Nothing Canva-specific. Reusable: OAuth start/callback framework (`agConnectStart :1568`, `agConnectCallback :1589`, hard-coded allow-list `microsoft`/`google` to extend), sealed per-user credentials, brand kit files in R2 with public URLs, the brand-kit generator that already produces logo/social PNGs in the browser, documents engine for the content.

**What Canva's Connect API allows (read 2026-11-23).** Create design: blank by preset (`doc`, `email`, `presentation`, `whiteboard`) or custom size, or from an **image asset only** ("Currently, this only supports image assets"), scope `design:content:write`, 20 req/min/user; no parameter to place text (https://www.canva.dev/docs/connect/api-reference/designs/create-design/). **Autofill of brand templates is available when the app acts on behalf of a user on Canva Pro, Teams or Enterprise**, scope `design:content:write` (https://www.canva.dev/docs/connect/api-reference/autofills/create-design-autofill-job/), so it is **not Enterprise-only**; creating the brand templates themselves is done by the client in Canva (Teams/Enterprise feature; Research to confirm their plan). Export (PDF/PNG/PPTX) and asset upload are standard.

**Approach.** `canva` connection kind (user scope, OAuth + PKCE), secrets `CANVA_CLIENT_ID`/`CANVA_CLIENT_SECRET` (+2 bindings); tools: `canva_upload_asset` (push our generated images/PDF pages/logo into their Canva), `canva_create_design` (from a brand template + autofill dataset built by NRG Agent: headline, listing facts, photos, agent name; or blank/from-asset when no template), `canva_export` (PDF/PNG back into Documents/attachments); the Canva **edit URL** opens the design in the Canva editor for the human finish. Realistic promise: "NRG Agent fills your Canva listing-presentation and flyer templates and hands you the link; you polish in Canva." Not realistic: free-form layout generation from text.

**Note.** The site shows no trace of Canva, so whether they hold Canva Pro or Teams is a client question.

**Dependencies.** A Canva integration registered by NRGTech (free developer portal; public-app review if other tenants use it), the client's Canva Pro/Teams with brand templates built once (Design can help them set up the templates: a Design discipline task, not code).

**Risks.** Canva API rate limits and review process for public apps; template fields must match our dataset names (one-time mapping per template).

**Shared vs specific.** Shared; template mapping per tenant.

**Build size.** ≈ 450 lines, **1 session.**

### 7. Buyer/seller checklists and a follow-up checklist as a branded form

**What exists.** Documents engine with a `checklist` kind rendered in brand (`b0_docs.js`), library uploads and the website-library bridge (`b0_library.js`), brand kit, OIH's 7 checklist PDFs (`checklist_pdf_lib.py`, served through `/downloads/` with the name+email gate `/api/guide-unlock`), to-dos (`add_task`, `ag_tasks`), clients. **No public form framework in NRG Agent yet** (deals has an internal fill page `POST /api/deals/<id>/facts`, agent-only).

**What is missing.** A hosted, branded, public **form framework**: form definitions, public pages `app.nrgtech.ca/f/<tenant>/<slug>`, submissions table, spam guard, and routing of a submission to a client record + to-dos + push; a "send checklist" action (email/text link to the form or the PDF); progress tracking per client (which items are ticked).

**Approach.** `ag_form_defs` (JSON schema of sections/items, brand), `ag_form_submissions`; renderer in brand (reusing `agMailHtml`-style brand wrapping); tools `send_checklist` (approval → email/text with the link) and `checklist_status`; submission → `agLeadProcess`-like handler (client upsert, to-do "review X's checklist", push); PDF snapshot of the completed checklist via the docs engine. This same framework carries the home-evaluation form (#3) and the webforms (#5), so **build it first**.

**Delivery on a static site.** The checklist forms are hosted on our Worker (`app.nrgtech.ca/f/<tenant>/<slug>`, or a branded subdomain; see #4 step 4) and linked or embedded from their pages. Their existing six forms stay on `/api/contact` and reach NRG Agent through the #2 forward, so nothing on their site has to be rebuilt.

**Dependencies.** None external. Content writes the three checklists (Content discipline), Design approves the form look.

**Risks.** Spam on public forms (honeypot + IP limit pattern exists from sign-up hardening); PIPEDA notice on the form.

**Shared vs specific.** Shared framework; Andrade's three checklists are content.

**Build size.** ≈ 650 lines, **1 session.**

### 8. NRG Agent by text, for clients and the team

**What exists.** Twilio inbound webhook with signature check (`agSmsInbound :1060`, `agTwilioSignatureOk :1049`), tenant routing by the `To` number (`:1071`), `ag_sms` inbox, texts surfaced on Today with a drafted answer for the agent to tap (setup copy `:743` "replies land on Today with a drafted answer"), `check_texts` tool (`:2322`), outbound `agSmsSend`, CASL consent gate, number purchase/attach/release (`agSmsBuy :1154`, `agSmsAttach :1139`, release on account delete `:2163`).

**What is missing.** A **conversational mode**: identify the sender (client by phone in `ag_clients`, teammate by `ag_users.phone`), consent keywords (START/STOP/HELP with CASL record), an auto-reply policy per tenant (off by default; "answer from the library/FAQ and listings, never pricing/legal, hand off to the agent for anything else"), conversation state per number, hand-off (push to the agent, "I've asked <agent> to call you"), and **team mode** (a teammate texting the number gets the full agent with their own tools, after a one-time code to bind the phone to the account).

**Approach.** Extend `agSmsInbound`: resolve sender → `client`|`team`|`unknown`; for `team`, run `agChat` with the user's context and reply in ≤ 2 SMS segments (long answers become "see the app" links); for `client`, run a restricted Haiku turn with a client-facing system prompt and the tenant's library + listings tools, log to `ag_sms` and the client timeline, and escalate on keywords/uncertainty; `unknown` gets the consent prompt. Owner switch in More → "Clients can text NRG Agent" (default off) to keep the drafts-only rule intact until they opt in.

**Dependencies.**
- Twilio: exists.
- Canadian carrier filtering and registration for application-to-person traffic: Research.
- Haiku 5.5 per turn: the running cost is in AI-model's table.
- Team mode is 2 phones today (Eduardo and Elisabeth; no admin staff shown on the site).

**Risks.** Client-facing auto-replies are the first place NRG Agent speaks to the public unsupervised: strict prompt, no prices/legal, hand-off path, full logs; SMS segment cost per reply; identity spoofing by phone number (team mode must bind numbers with a code and never expose other clients' data).

**Shared vs specific.** Shared.

**Build size.** ≈ 600 lines, **1 session.**

### 9. NRG Agent by voice

**What exists.** Nothing: no `getUserMedia`, `SpeechRecognition` or audio code in `b0_agent_client.js` or the server (grep returned only "voice" as brand-voice copy). The PWA is a single-page app with a service worker and push.

**Three options, sized honestly.**
1. **Push-to-talk in the PWA (recommended first).** A mic button: browser speech-to-text (`webkitSpeechRecognition`, available in iOS Safari and in the installed PWA, and Chrome on Android) streams text into the existing chat box; replies read aloud with `speechSynthesis` (device voices, free) when the agent is hands-free; auto-send on silence. **≈ 200 client lines, half a session.** Quality upgrade: server STT (upload a short recording to a `/api/voice/transcribe` route that calls a transcription vendor; `≈ 250` more lines, one secret, per-minute vendor cost in Research's table). Total **450 lines, 1 session.**
2. **"Hey Siri, NRG Agent" launch.** Not code on our side beyond a `?listen=1` deep link that opens the PWA already listening; the user creates an iOS Shortcut once (we ship the guide). Gets 80 % of the hands-free feel at zero marginal build.
3. **True wake word ("Hey NRG Agent" with the phone in a pocket): not possible from a web app on iOS.** iOS suspends background PWAs and gives no background microphone or wake-word hook to web apps; even native apps cannot run an always-on custom wake word in the background on iOS. Android native could. Say this plainly to the client.
4. **Phone-call voice (call the NRG Agent number and talk).** Twilio Voice with speech recognition (`<Gather input="speech">` → our webhook → agent turn → `<Say>`/neural TTS), or Twilio's realtime voice-to-AI relay over a WebSocket, which needs a long-lived connection: on Workers that means a **Durable Object** holding the call session (SQLite-backed DOs are on both plans). **≈ 900 lines, 2 sessions**, plus per-minute Twilio voice and STT/TTS costs. Useful for the team in the car; latency of a turn ≈ 2–4 s with Haiku.

**Dependencies.** Browser APIs (free); optional STT vendor; Twilio Voice on the existing account (Canadian voice-capable number; the SMS number may already be voice-capable).

**Risks.** iOS Safari speech recognition sends audio to Apple's servers (privacy notice); background mic is impossible; call recordings are personal information (PIPEDA: do not store audio by default).

**Shared vs specific.** Shared.

**Build size.** Base **450 lines, 1 session** (option 1 + guide for option 2). Optional phone voice **+900 lines, +2 sessions**.

### 10. Birthdays and anniversaries from RLP Sphere

**What exists.** NRG Agent: FUB import stores every `custom*` field (`agFubShape :1333`, line 12 of the function), `agOccasions :2369` scans `fub_json.custom` for keys matching `birth`/`anniv` (`agOccasionKind :2362`), `agNextOccurrence :2348` computes the next date (leap-day safe), `upcoming_occasions` tool (`:2310`), and the morning brief line (`agOccasionsLine :2388`). OIH: `fubUpcomingOccasions worker.js:6470`, `buildOccasionDigest :6534`, `runOccasionDigestTick :6555` (7 am Ottawa cron email, once a day via `app_state`), settings `occasionDigestSettings :6519`, admin test button `handleAdminOccasionDigest :6579`, occasion videos `currentOccasionVideos :6609`. Brief A ("occasions") for NRG Agent is pending in the OIH tenant folder.

**What is missing.** Occasions that do not come from FUB: first-class columns on `ag_clients` (`birthday`, `home_anniversary`, `move_in`, source), a **CSV import** with a column-mapping step (kvCORE export → our columns), the **digest job** (weekly push + email like OIH's), drafted greetings (email or text) as approvals a week ahead and on the day, optional autopilot for greetings, and the "Occasions" view in Clients.

**Approach.** Migration adds the columns; `agOccasions` reads columns first, FUB custom fields second; `POST /api/clients/import` (CSV, mapping UI, dedupe by email/phone, consent column → CASL record); `occasion_digest` job in `agRunJobs` (per user, once a day, D1 state); `draft_greeting` via the existing approvals (brand signature appended automatically). RLP Sphere: export contacts to CSV from kvCORE (client does it monthly, or Zapier if available).

**Dependencies.** kvCORE CSV column names, from a client sample. The website shows no kvCORE/Sphere trace, so RLP Sphere is known only from the client's own statement; whether their Sphere plan exports birthdays and home anniversaries at all is a client question.

**Risks.** Date formats in exports; duplicate contacts across CSV + website leads (dedupe exists for FUB, extend).

**Shared vs specific.** Shared; the kvCORE column preset is a saved mapping.

**Build size.** ≈ 450 lines, **1 session.**

### 11. Three languages (English, German, Spanish)

**What exists.** Nothing: `b0_agent_client.js:122` is `<html lang="en">`; roughly 450 hard-coded English string literals in the PWA (grep count of capitalised quoted strings); all `toLocaleString("en-CA")` formatting; the system prompt (`agSystemPrompt :2588`, ~9.7 KB) is English with "Canadian spelling"; the first-reply prompt (`:896`) is English. The model answers in the language the user writes in by default, but no setting pins it and drafts to clients are always English.

**Where translation happens.**
- **Agent replies and drafts:** no translation layer; Claude writes directly in the target language. Add `language` to `ag_users` (UI + reply language) and `ag_clients` (the client's language) and inject two sentences into `agSystemPrompt` and `agDraftFirstReply` ("Reply in German." / "This client reads Spanish; drafts to them are in Spanish."). ≈ 80 lines.
- **Generated content, newsletters, checklists, CMA narrative:** a `language` field on the document/campaign spec passed to Sonnet; brand-kit voice rules per language; number/date/currency formatting by locale (`de-DE`, `es-ES` or `es-MX`, keep CAD). ≈ 120 lines.
- **A `translate` tool** for reviewing (agent pastes an English draft, asks for German) and for the bilingual newsletter case (one issue, two language versions, segment by `ag_clients.language`). ≈ 60 lines.
- **PWA UI strings:** an i18n table (EN/DE/ES, ~450 keys) with a `t()` helper, language picker in More, `lang` attribute, locale-aware dates. Claude Code writes the tables once; Content reviews DE/ES (Content discipline, not code). ≈ 700 lines, mostly strings.
- Public forms/widgets (#4, #7) and email templates take the same table.

**Fit with their site and team.** The site's own content is English, with machine translation into en/fr/de/es from the free GTranslate widget. That keeps working for their static pages and for in-page embeds; it does not reach iframes, hosted pages or emails, which are what our i18n covers. Their two realtors speak EN/FR/ES (Eduardo) and EN/DE/ES (Elisabeth), so the per-user language setting matters more than a team-wide one. **French was not asked but is cheap**: once the `t()` framework exists, each extra language is a string table (≈ 450 keys) plus a locale entry. That is about 100 lines and a fraction of a session (est. CA$6–40), with Content reviewing the strings. Canadian French also helps with every Quebec-border client.

**Dependencies.** None external. Running cost: German/Spanish tokenise about 1.3–1.5× English (est.; AI-model owns the number).

**Risks.** Legal/compliance wording (RECO disclaimers) must stay in English alongside any translation; quality review for real-estate terms in German/Spanish.

**Shared vs specific.** Shared.

**Build size.** ≈ 1,000 lines, **2 sessions.**

---

## B. Build-size and token estimate: method and evidence

_Revised 2026-11-23 after QA finding F1 (`_team/reports/2026-11-23-andrade-qa-cost-check.md`). The first version summed every transcript line, but Claude Code writes one line per content block and each line repeats the message's usage. It also priced cache writes at the 5-minute rate, while Claude Code writes the 1-hour cache. Both errors are fixed below. The earlier figures overstated build tokens about 3x._

### B.1 Pricing used (Anthropic list, US$ per million tokens)

Sources:
- `claude-api` skill model table and migration notes, read 2026-11-23 (skill cache dated 2026-10-06).
- Sonnet 5.5 cache read corrected to **US$0.10/M** from the live pricing page, as QA confirmed on 2026-11-23 (finding F4). The skill cache's US$0.20 is stale.

| Model | Input | Output | Cache write 5-min | Cache write 1-hour | Cache read |
|---|---|---|---|---|---|
| Claude Fable 5.1 (`claude-fable-5-1`) | 10 | 50 | 12.50 | **20** | 0.25 |
| Claude Opus 5.5 (`claude-opus-5-5`) | 4 | 20 | 5 | 8 | 0.20 |
| Claude Sonnet 5.5 | 2 | 10 | 2.50 | 4 | **0.10** |
| Claude Haiku 5.5 (≤100K prompt) | 0.10 | 0.50 | 0.125 | 0.20 | 0.01 |

**Model mix Claude Code actually used here.** Deduplicated, 1–23 November 2026 was almost entirely `claude-fable-5-1`; a few dozen messages were `claude-opus-5-5` and `claude-haiku-5-5`. The API-equivalent is therefore priced at **Fable 5.1**, with an **Opus 5.5 reading** alongside, computed from the same token counts at Opus prices rather than by a fixed ratio.

**Cache-write TTL.** Claude Code writes the **1-hour cache**. Across all transcripts in this project, 172.6 M cache-write tokens were 1-hour and 28.3 M were 5-minute. The 5-minute share came only from subagent threads. Each write below is priced at the TTL it actually used, from the `cache_creation.ephemeral_1h_input_tokens` / `ephemeral_5m_input_tokens` fields.

### B.2 What the subscription changes

`get_usage` (Claude Code's own plan card, read 2026-11-23) reports **plan: Max, extra usage: disabled**. claude.com/pricing (read 2026-11-23) lists Max at **US$100/month** ("5x Pro usage" per 5 hours and per week), with Claude Code included.

On this plan the marginal Anthropic cost of a build session is **CA$0**. The constraint is throughput (5-hour and weekly windows). The API-equivalent figures below are a **shadow price**: what the same work would cost pay-as-you-go. They are useful for pricing, but they are not an invoice. The Max subscription itself is not allocated to this client; QA F6.5 flags that as a policy choice for Roozbeh.

### B.3 Evidence: measured token usage, deduplicated

**Method.**
- **Source:** the local Claude Code transcripts (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/*.jsonl`, plus subagent transcripts under each session folder).
- **Dedup:** one count per unique `(message.id, requestId)`; `<synthetic>` messages are excluded.
- **Pricing:** cache writes are split by TTL and everything is priced with B.1.
- **Build session-day:** one session file's activity on one calendar day, counting only days with ≥ 20 real API messages and ≥ 10 tool calls that touched code (`b0_*`, `a5_admin.js`, `worker.js`, `journey_test.py`, `smoke.cjs`, `patch_*`, `test_*`). This analysis session is excluded.
- **Reproducibility:** the script is in the scratchpad and is not part of the repo; QA reproduced the same yardstick figures independently.

| Yardstick | What shipped | Real API messages | Output | Cache write (TTL) | Cache read | Fable 5.1 | Opus 5.5 |
|---|---|---|---|---|---|---|---|
| **A** `c5300c42`, 2026-11-10/11 | Brand kit + Documents + Library ≈ **2,900 lines** (incl. client, tests, patch; commits 5216341 and 6bdafb0 plus the brand commit) | 165 | 314,884 | 1,079,022 (100 % 1 h) | 71,090,172 | **US$55.15** | US$29.17 |
| **B** `73ec87c1`, 2026-11-03/04/05/09 | Phase 1 steps 1–12 incl. **Twilio SMS**, leads + autopilot, FUB, Mailchimp, Google Calendar, OneDrive | 534 | 874,589 | 2,959,084 (1 h) | 243,885,265 | US$164.02 | US$90.00 |
| **C** `25213a80`, 2026-11-02 (OIH) | Sold-listings fix, Subscribers fix, **occasion digest** cron | 67 | 156,652 | 329,336 (1 h) | 18,286,620 | US$19.01 | US$9.43 |
| **D** `8c081cbc` + 8 subagents, 2026-11-20→23 (Rome mode) | Forms/e-sign research, specs, **deals Phase 1** (`b0_deals.js` 638 lines) | 282 | 612,983 | 5,590,022 (5.1 M 5-min from subagents, 0.47 M 1 h) | 67,749,321 | US$121.07 (QA: US$120.42 earlier; the session kept running) | US$55.20 |
| **November 1–23, all chats** | everything | 2,264 | 3,714,466 | 19,426,930 (13.1 M 1 h, 6.4 M 5-min) | 680,506,943 | **US$697** (QA: US$686 earlier in the day) | US$347 |

**Build session-days, November (19 days across 12 build chats, deduplicated).**

| Statistic | Real API messages per session-day | Fable 5.1 per session-day | Opus 5.5 per session-day |
|---|---|---|---|
| Median | 84 | **US$20.75** | US$11.08 |
| 75th percentile | 110 | US$34.30 | — |
| 90th percentile | 159 | **US$56.62** | US$25.99 |
| Maximum | 183 | US$66.73 (Rome-mode deals build, 2026-11-23) | US$30.28 |

Averaged over the 19 build days, a real API message costs US$0.31 on Fable 5.1.

### B.4 The estimate: session unit, three readings, per feature

**Session unit (explicit).** One build session = **one build chat's working day on one feature**. That is the session-day of B.3: median **84 real API messages**, 90th percentile **159**. A session ships roughly 1,000 new lines: yardstick A shipped about 1,450 lines a day in direct mode, and the Rome-mode deals days shipped about 640 lines plus specs over 2 days. The 18 sessions in this report are in this unit.

**The three readings (definitions):**
- **Low:** lines × measured code-only rate. Yardstick A, deduplicated, cost US$55.15 for 2,900 lines, i.e. **US$0.0190 a line** on Fable 5.1 (Opus 5.5 US$0.0101). This assumes the work goes as smoothly as the brand/docs/library build.
- **Expected:** sessions × **median build session-day** (US$20.75 Fable; US$11.08 Opus). This is a typical November build day, including reading, tests, deploy gates and fixes.
- **High:** sessions × **90th-percentile build session-day** (US$56.62 Fable; US$25.99 Opus). This is a Rome-mode day with specialist subagents re-reading the codebase, or a hard debugging day, every day.

Token volumes per line are from yardstick A, deduplicated: output 108.6, 1-hour cache write 372, cache read 24,514.

| # | Feature | Lines | Sessions | Tokens (out / cache-write 1 h / cache-read) | Fable 5.1 CA$ low / expected / high | Opus 5.5 CA$ low / expected / high |
|---|---|---|---|---|---|---|
| 1 | Newsletter + bulk sends | 1,250 | 2 | 136 K / 0.47 M / 30.6 M | 33 / 57 / 155 | 17 / 30 / 71 |
| 2 | Lead follow-up | 700 | 1 | 76 K / 0.26 M / 17.2 M | 18 / 28 / 78 | 10 / 15 / 36 |
| 3 | Home evaluation port | 1,650 | 3 | 179 K / 0.61 M / 40.4 M | 43 / 85 / 233 | 23 / 46 / 107 |
| 4 | Listings + VOW + listing pages | 1,450 | 3 | 157 K / 0.54 M / 35.5 M | 38 / 85 / 233 | 20 / 46 / 107 |
| 5 | Webforms + e-sign | 950 | 2 | 103 K / 0.35 M / 23.3 M | 25 / 57 / 155 | 13 / 30 / 71 |
| 6 | Canva | 450 | 1 | 49 K / 0.17 M / 11.0 M | 12 / 28 / 78 | 6 / 15 / 36 |
| 7 | Checklist forms | 650 | 1 | 71 K / 0.24 M / 15.9 M | 17 / 28 / 78 | 9 / 15 / 36 |
| 8 | Text conversations | 600 | 1 | 65 K / 0.22 M / 14.7 M | 16 / 28 / 78 | 8 / 15 / 36 |
| 9 | Voice push-to-talk | 450 | 1 | 49 K / 0.17 M / 11.0 M | 12 / 28 / 78 | 6 / 15 / 36 |
| 10 | Occasions from RLP Sphere | 450 | 1 | 49 K / 0.17 M / 11.0 M | 12 / 28 / 78 | 6 / 15 / 36 |
| 11 | EN/DE/ES | 1,000 | 2 | 109 K / 0.37 M / 24.5 M | 26 / 57 / 155 | 14 / 30 / 71 |
| | **Total** | **9,600** | **18** | **1.04 M / 3.57 M / 235 M** | **250 / 512 / 1,396** | **132 / 273 / 641** |
| opt | 9 phone-call voice | 900 | 2 | 98 K / 0.33 M / 22.1 M | 23 / 57 / 155 | 12 / 30 / 71 |
| opt | 11 French | 100 | 0.25 | 11 K / 0.04 M / 2.5 M | 3 / 7 / 19 | 1 / 4 / 9 |

Rows are rounded individually, so column sums can differ by CA$1–3 from the totals, which are computed unrounded. **Max subscription reading: CA$0 marginal; 18 session-days, about 4 working weeks.**

**Uncertainty.** Build session-days ranged from US$5.54 to US$66.73 (12×). Any single feature can land anywhere in its low–high band, and a feature that needs debugging can take an extra session (+CA$28 expected, +CA$78 high). The total is steadier than any row.


## C. Platform implications (Cloudflare)

Prices read 2026-11-23 from https://developers.cloudflare.com/workers/platform/pricing/, limits from https://developers.cloudflare.com/workers/platform/limits/, D1 from https://developers.cloudflare.com/d1/platform/pricing/, Queues from https://developers.cloudflare.com/queues/platform/pricing/, Durable Objects from https://developers.cloudflare.com/durable-objects/platform/pricing/.

**Current state.** The NRGTech Worker `nrgtech-site` is on **Workers Paid** (handover §2 "Workers Paid confirmed"; a `*/5` cron trigger is live, `scripts/ensure_cron.sh`), bindings 25 (23 secrets + D1 `DB` + R2 `FILES`; `nrg-ai/src/bindings.live.json`), **no KV binding** (so the OIH KV write-limit rule does not apply here; hot state is already in D1 `ag_jobs`), worker.js 2.43 MB raw. OIH's Worker (7.2 MB raw) is on its own account and is not touched by any of this.

| Plan item | Free | Paid (US$5/mo minimum) | What Andrade's features need |
|---|---|---|---|
| Requests | 100,000/day | 10 M/month included, +US$0.30/M | widget, VOW page and hosted listing pages for their site are the only new public load; well inside (cached) |
| CPU time | 10 ms/invocation | 30 s default, up to 5 min | **#3 engine + CMA PDF** and **#1 HTML/PDF generation** exceed 10 ms: Paid required (already) |
| Subrequests | 50/invocation | 10,000 | **#1 bulk send** (100-recipient Resend batches: a 2,000-recipient issue = 20 subrequests + D1) fine on Paid, impossible on Free at scale |
| Cron triggers | 5/account | 1,000/account; 15 min wall, 30 s CPU (<1 h intervals) | all new jobs ride the existing `*/5` cron inside `agRunJobs`; no new trigger needed |
| Script size | 64 MiB uncompressed, both plans | same | no concern (2.4 MB) |
| D1 | 5 M reads/day, 100 K writes/day | 25 B reads/mo, 50 M writes/mo included, +US$1/M writes, 5 GB +US$0.75/GB-mo | campaigns, sequences, valuations, forms, i18n: thousands of rows/month; negligible |
| R2 | 10 GB-mo, 1 M Class A, 10 M Class B free | US$0.015/GB-mo beyond | newsletter images, CMA PDFs, signed-form copies: tens of MB/month per tenant; free tier covers years of Andrade |
| Queues | 10 K ops/day on Free | 1 M ops/mo included, +US$0.40/M | **not needed**: cron-chunked `ag_jobs` handles bulk sends up to ~10 K recipients/issue; Queues only if a tenant exceeds that |
| Durable Objects | SQLite-backed only, 100 K req/day | 1 M requests + 400 K GB-s included | **only #9 phone-call voice** (one DO per live call for the WebSocket); included quota covers it |

**Features that force Paid:** #3 (CPU), #1 (subrequests + CPU), #9 phone voice (DO duration + WebSockets; DOs exist on Free but a call session's CPU exceeds 10 ms). Since NRGTech is already Paid, the **incremental Cloudflare cost of all 11 features at Andrade's scale is approximately US$0/month above the existing US$5 minimum** (est.; usage stays inside included quotas).

**New secrets/bindings by feature** (each changes the binding count the deploy gate compares; `fetch_bindings.sh` before deploy):

| Feature | New Worker secrets | Tenant-level credentials (sealed in `ag_connections`, no binding) |
|---|---|---|
| 1 | none (Resend key exists) | client's Mailchimp write key (if Mailchimp path); Resend sending-domain id |
| 2 | none | Twilio number (tenant), kvCORE forward address |
| 3 | none (`GOOGLE_MAPS_API_KEY` exists) | SimplyRETS feed (tenant) |
| 4 | none | SimplyRETS feed; public widget key |
| 5 | `DOCUSIGN_CLIENT_ID`, `DOCUSIGN_CLIENT_SECRET`, `DOCUSIGN_CONNECT_SECRET` (+3); SkySlope client id/secret (+2) | per-user DocuSign tokens; SkySlope tokens |
| 6 | `CANVA_CLIENT_ID`, `CANVA_CLIENT_SECRET` (+2) | per-user Canva tokens |
| 7, 8, 10, 11 | none | — |
| 9 | STT/TTS vendor key (+1) only if server STT; Twilio exists | — |

Binding count 25 → up to 33.

**Possible extra Cloudflare item (not priced here).** A branded subdomain for the hosted VOW, forms and listing pages (`homes.andradehometeam.ca`) on a zone that is not in the NRGTech Cloudflare account needs Cloudflare for SaaS custom hostnames. That price was not read in this pass; Research/Ops to confirm. Without it, pages run on `app.nrgtech.ca/...` at no extra cost.

---

## D. Phased build order

Ordered for a fast early-adopter win, then the vendor-free platform pieces, then vendor-gated items. Each phase ends with `deploy_worker.sh` (journey test extended per feature) and a QA click-through.

| Phase | Features | Why this order | Sessions | Tokens, deduplicated (output / 1-h cache-write / cache-read) | CA$ Fable 5.1 API-equiv. low / expected / high | Waits on |
|---|---|---|---|---|---|---|
| **1. Day-one value (week 1)** | #2 `/api/contact` forward + follow-up sequences (+ kvCORE parser if needed), #10 occasions + CSV import, #7 public form framework + checklists | The `/api/contact` forward puts all six site forms into NRG Agent with drafted replies on day one. It uses what is live (leads, SMS, approvals, occasions). #7's form framework is the base for #3 and #5 | 3 | 195 K / 0.67 M / 44.1 M | **47 / 85 / 233** | their developer (or repo access) for the 20-line `/api/contact` edit; Twilio number for the tenant (owner step); kvCORE CSV export |
| **2. Website (weeks 2–4)** | #4 listings widget + public API + **tenant VOW sold page** + hosted listing pages, #3 home-evaluation port (intake via their existing form) + Edit & Regenerate + CMA PDF | Replaces RealtyNinja completely: search embed, VOW sold page (their header's main button) and the 7 hand-made listing pages. This is the saving that funds the subscription, and it also delivers the seller-lead engine. Both need the SimplyRETS feed with sold data | 6 | 337 K / 1.15 M / 76.0 M | **81 / 171 / 465** | SimplyRETS feed for their board with sold/VOW rights (US$49/mo + US$99 setup per brief, tier per Research); board VOW terms; optional branded subdomain (Cloudflare for SaaS) |
| **3. Comms (week 4)** | #1 newsletter + scheduled bulk sends, #8 text conversations (clients + team), #11 three languages | Newsletter needs the brand kit + consented list (#10/#2 fill it); languages land before the first German/Spanish issue | 5 | 310 K / 1.06 M / 69.9 M | **74 / 142 / 388** | Resend domain verification on their DNS (owner + client step); Content review of DE/ES strings |
| **4. Vendor-gated (when access arrives)** | #5 webforms → deal record + DocuSign/SkySlope e-sign + NexOne hand-off, #6 Canva, #9 voice push-to-talk (+ Siri shortcut guide) | Phase 1 of deals is already in build; DocuSign sandbox exists so #5 can start on the fallback path; Canva needs the client's templates | 4 | 201 K / 0.69 M / 45.4 M | **48 / 114 / 310** | SkySlope partnership reply; Canva app registration; client's Canva plan and templates |
| **Optional** | #9 phone-call voice (Durable Object) | Only if the team wants in-car calls; price separately | 2 | 98 K / 0.33 M / 22.1 M | **23 / 57 / 155** | Twilio Voice on the number |
| **Optional** | #11 French string table | Cheap add once the i18n framework exists; Eduardo works in French | 0.25 | 11 K / 0.04 M / 2.5 M | **3 / 7 / 19** | Content review |
| **Total (1–4)** | all 11 | | **18** | **1.04 M / 3.57 M / 235 M** | **CA$250 / 512 / 1,396** | |

Phase rows are rounded individually and sum to CA$250 / 512 / 1,396. **Opus 5.5 reading:**

| Phase | Opus 5.5 CA$ low / expected / high |
|---|---|
| 1 | 25 / 46 / 107 |
| 2 | 43 / 91 / 214 |
| 3 | 39 / 76 / 178 |
| 4 | 25 / 61 / 142 |
| Total | 132 / 273 / 641 |

Max-subscription reading: CA$0 marginal; 18 session-days ≈ 4 working weeks of calendar time, longer where vendors gate.

---

## E. What I could not determine from the code, and the three biggest uncertainties

**Could not determine from the code:**
1. **Settled by Client Success (2026-11-23):** the site is static HTML on Vercel and RealtyNinja is only an embed plus the VOW page, so no website rebuild is needed. **Still unknown:** where their `/api/contact` function delivers today (email? Sphere?) and whether we get repo access or work through their developer; which board's VOW rules apply; and whether their SimplyRETS tier includes sold data.
2. Whether kvCORE (RLP Sphere) offers any agent-level API, webhook or Zapier trigger on their plan; the exact shape of its new-lead notification emails and CSV export. Research + client samples.
3. SkySlope partner API price and whether their member accounts can authorise a third-party app; whether NexOne accepts email-to-transaction. Research/vendor emails already drafted.
4. The client's market/board (the OIH engine is Ottawa-tuned; another board means re-baselining and possibly different sold-data terms).
5. Canadian carrier rules for application-to-person SMS at their volume, and Twilio Voice per-minute costs. Research.
6. Canva: whether the client's plan allows creating brand templates (autofill itself is available on Pro/Teams/Enterprise when acting for a user, confirmed 2026-11-23 from Canva's docs).

**Three biggest uncertainties in the numbers:**
1. **The low/high spread (5.6×, CA$250 → 1,396).** Measured November build days ranged 12× (US$5.54 to US$66.73, deduplicated). Expected uses the median day, high the 90th percentile. The high days were Rome-mode days with specialist subagents re-reading the codebase, so which reading applies depends mostly on how Rome runs the build: direct Tech sessions, or full specialist rounds per feature.
2. **Feature #3's size and #4's VOW.** Porting a 6,000-line single-tenant engine into a 1,650-line tenant module assumes the pure functions lift cleanly. If the OIH engine's data plumbing resists, #3 can double: another 1–2 sessions, +CA$28–155 (expected–high). The tenant VOW in #4 is sized from OIH's working implementation, but a different board's VOW rules (audit, sold-data limits) can add a session.
3. **Vendor-gated items (#5, #6) and the sold-data tier.** Their build cost is small, but their calendar time is not ours to control. If the SimplyRETS tier for their board does not carry sold data, the VOW page and the evaluation engine both stall.

**Rules kept.** No edits to `nrg-ai/src/`, `worker.js`, `_checks/` or scripts; no fetch, no deploy, no wrangler; no live mutations. Token figures come from the account's own Claude Code transcripts on this Mac (counts only, no content copied). Human time excluded everywhere.
