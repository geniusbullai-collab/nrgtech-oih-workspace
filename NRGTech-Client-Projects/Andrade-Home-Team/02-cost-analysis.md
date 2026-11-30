# Andrade Home Team — cost analysis for NRGTech (phase 1)

_Rome, 2026-11-23 (corrected after QA, 2026-11-24). The file Roozbeh prices from. It is not a price, not a proposal, and nothing in it goes to the client._

**Basis.**
- **Vendor prices:** Research, `_team/reports/2026-11-23-andrade-vendor-research.md`. Each price there has its source URL, read 2026-11-23, and the file includes a QA corrections section.
- **Anthropic API running cost:** AI-model, `_team/reports/2026-11-23-andrade-ai-running-cost.md` and its calculator.
- **Build size and build tokens:** Tech, `_team/reports/2026-11-23-andrade-tech-gap-analysis.md`, recounted after QA.
- **QA findings:** `_team/reports/2026-11-23-andrade-qa-cost-check.md`.
- **Roll-up:** `_team/reports/2026-11-23-andrade-cost-rollup.py`. It reproduces every total in sections 1–3; run it with `python3 -I`.

**Currency.** All figures are CAD at a working rate of US$1 = CA$1.37. The Bank of Canada rate on 2026-11-20 was 1.4325. At that rate every USD-billed line is about 4.6 % higher.

**Exclusions.**
- **Human time is excluded everywhere**, per Roozbeh. No row in this file contains labour.
- Taxes are excluded.
- Stripe card fees are excluded. They are a percentage of whatever price is set.

## 1. Headline

| | Low | Expected | High |
|---|---|---|---|
| **One-time deployment cost** (third-party setup + Anthropic build tokens at pay-as-you-go prices) | CA$386 | CA$674 | CA$1,558 |
| **Monthly running cost, 3 agents** | CA$172 | CA$242 | CA$598 |
| **Monthly running cost, 5 agents** | CA$177 | CA$272 | CA$737 |
| **Monthly running cost, 10 agents** | CA$189 | CA$403 | CA$1,085 |
| _For reference: the 2 realtors on their website today_ | _CA$170_ | _CA$226_ | _CA$528_ |

**How to read the bands.**
- Low and high move every volume driver at once, so the high column is a ceiling, not a likely month.
- **On the current Claude Max plan the build tokens cost CA$0 in cash**, because the plan is flat-rate and extra usage is off. They use about 18 build session-days, roughly 4 working weeks of plan capacity. The pay-as-you-go figure is a shadow price, useful for pricing but not an invoice (section 2c).
- **The biggest line is fixed: the MLS feed.** SimplyRETS Premium is CA$135.63, about half the expected month at 2–5 agents and a third at 10. It is needed because Basic has no sold data. The newsletter sender comes next, then texting. The Anthropic API line is small: CA$18 to CA$55 a month expected.

## 2. One-time deployment cost

### 2a. By line

| Line | Low | Expected | High | Source / note |
|---|---|---|---|---|
| SimplyRETS feed connection setup (US$99) | 135.63 | 135.63 | 135.63 | simplyrets.com pricing, read 2026-11-23 |
| Twilio Canadian sender registration (brand US$4.50 + campaign vetting US$15) | 0.00 | 26.71 | 26.71 | Low applies if the free identity-check path does. Low confidence: the rule comes from secondary sources. |
| Anthropic tokens Claude Code burns to build all 11 features (pay-as-you-go equivalent, Claude Fable 5.1 list prices) | 250 | 512 | 1,396 | Tech, measured from this account's November build days (definitions under the table) |
| Canva developer app registration | 0 | 0 | 0 | free |
| DocuSign developer account | 0 | 0 | 0 | already created 2026-11-20 |
| **Total** | **385.63** | **674.34** | **1,558.34** | |

**How the build-token bands are defined:**
- **Low:** 9,600 lines at US$0.0190 a line. That is the measured rate of the smoothest past build (brand kit, documents and library).
- **Expected:** 18 build session-days at US$20.75, the median of 19 measured November build days. It includes reading, tests, deploy gates and fixes.
- **High:** 18 session-days at US$56.62, the 90th-percentile day. That is full specialist rounds or hard debugging every day.

**Not priced, so not in the totals:**
- **SkySlope Forms partner API.** The fee is unpublished and access is by partnership.
- **Cloudflare for SaaS.** It is needed only if they want the sold-prices, form and listing pages on a branded address such as homes.andradehometeam.ca. Without it the pages run on app.nrgtech.ca at no cost.

### 2b. Build tokens by feature and by phase (CA$, Claude Fable 5.1 pay-as-you-go equivalent)

| # | Feature | Lines | Sessions | Low | Expected | High |
|---|---|---|---|---|---|---|
| 1 | Newsletter + scheduled bulk sends | 1,250 | 2 | 33 | 57 | 155 |
| 2 | Lead follow-up, email + text | 700 | 1 | 18 | 28 | 78 |
| 3 | Home evaluations + edit + CMA PDF | 1,650 | 3 | 43 | 85 | 233 |
| 4 | Listings + sold-prices page + listing pages | 1,450 | 3 | 38 | 85 | 233 |
| 5 | Webforms + e-sign (NexOne by hand-off) | 950 | 2 | 25 | 57 | 155 |
| 6 | Canva | 450 | 1 | 12 | 28 | 78 |
| 7 | Branded checklist forms | 650 | 1 | 17 | 28 | 78 |
| 8 | NRG Agent by text | 600 | 1 | 16 | 28 | 78 |
| 9 | Voice, push-to-talk | 450 | 1 | 12 | 28 | 78 |
| 10 | Birthdays + anniversaries | 450 | 1 | 12 | 28 | 78 |
| 11 | English / German / Spanish | 1,000 | 2 | 26 | 57 | 155 |
| | **Total** | **9,600** | **18** | **250** | **512** | **1,396** |
| opt. | Phone-call voice | 900 | 2 | 23 | 57 | 155 |
| opt. | French | 100 | ¼ | 3 | 7 | 19 |

Rows are rounded individually, so they sum to 252 / 509 / 1,399 against the exact totals. About 85 % of this build is shared platform work that every future NRG Agent tenant gets.

| Phase (suggested order, detail in `01-gap-and-build-analysis.md`) | Features | Sessions | Low | Expected | High |
|---|---|---|---|---|---|
| 1. Day-one value | 2, 10, 7 | 3 | 47 | 85 | 233 |
| 2. Website (retires RealtyNinja) | 4, 3 | 6 | 81 | 171 | 465 |
| 3. Communications | 1, 8, 11 | 5 | 74 | 142 | 388 |
| 4. Vendor-gated | 5, 6, 9 | 4 | 48 | 114 | 310 |
| **Total** | | **18** | **250** | **512** | **1,396** |

### 2c. Three readings of the build-token cost

| Reading | Build cost (low / expected / high) | When it applies |
|---|---|---|
| Claude Max plan as today (flat-rate, extra usage off) | **CA$0 cash**; about 18 session-days, roughly 4 working weeks of plan capacity | Now. The constraint is capacity: this task hit the plan's limit once. |
| Pay-as-you-go at Claude Fable 5.1 prices (the model behind 98 % of November's Claude Code turns) | CA$250 / 512 / 1,396 | If Claude Code ever runs on an API key; also a fair shadow price |
| Pay-as-you-go at Claude Opus 5.5 prices | CA$132 / 273 / 641 | If the build runs on Opus 5.5 |

**For scale:** all of this account's Claude Code work from 1 to 23 November, every chat included, would have cost about US$697 at pay-as-you-go prices. CA$0 was actually billed.

## 3. Monthly running cost to NRGTech

### 3a. By line, for 3 / 5 / 10 agents (CA$/month)

| Line | 3 low | 3 exp | 3 high | 5 low | 5 exp | 5 high | 10 low | 10 exp | 10 high |
|---|---|---|---|---|---|---|---|---|---|
| Anthropic API (all AI in all features) | 3.13 | 17.77 | 62.58 | 4.84 | 28.31 | 97.18 | 9.12 | 54.65 | 183.68 |
| SimplyRETS feed, Premium (sold data) | 135.63 | 135.63 | 135.63 | 135.63 | 135.63 | 135.63 | 135.63 | 135.63 | 135.63 |
| Twilio number (one per team) | 1.58 | 1.58 | 1.58 | 1.58 | 1.58 | 1.58 | 1.58 | 1.58 | 1.58 |
| Twilio sender registration fee | 0.00 | 2.06 | 13.70 | 0.00 | 2.06 | 13.70 | 0.00 | 2.06 | 13.70 |
| Texting (SMS segments) | 4.67 | 28.73 | 128.05 | 7.78 | 47.89 | 213.42 | 15.56 | 95.78 | 426.84 |
| Voice minutes | 0.00 | 1.13 | 29.03 | 0.00 | 1.89 | 48.38 | 0.00 | 3.78 | 96.75 |
| Bulk email for the newsletter (Resend) | 27.40 | 54.80 | 109.60 | 27.40 | 54.80 | 109.60 | 27.40 | 109.60 | 109.60 |
| e-signature | 0.00 | 0.00 | 66.00 | 0.00 | 0.00 | 66.00 | 0.00 | 0.00 | 66.00 |
| Zapier (only if their CRM allows it) | 0.00 | 0.00 | 41.09 | 0.00 | 0.00 | 41.09 | 0.00 | 0.00 | 41.09 |
| Newsletter video hosting | 0.00 | 0.00 | 8.22 | 0.00 | 0.00 | 8.22 | 0.00 | 0.00 | 8.22 |
| Google Geocoding (evaluations) | 0.00 | 0.00 | 2.06 | 0.00 | 0.00 | 2.06 | 0.00 | 0.00 | 2.06 |
| Cloudflare (above what NRGTech already pays) | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| Canva API | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| **Total** | **172.41** | **241.71** | **597.54** | **177.23** | **272.16** | **736.86** | **189.29** | **403.08** | **1,085.15** |
| Per agent | 57.47 | 80.57 | 199.18 | 35.45 | 54.43 | 147.37 | 18.93 | 40.31 | 108.52 |

What each line assumes:
- **SimplyRETS.** Premium, US$99, in every band. The live pricing page strikes "closed listings" off Basic, so Basic has no sold data. Sold data is needed for the sold-prices page and for home evaluations. The Market Analytics add-on (US$40) is not needed: the ported evaluation engine computes the same averages from the comps it already pulls (Tech).
- **Bulk email.** Their subscriber count is unknown.
  - Low sends through Resend's transactional plan: US$20, 50,000 emails a month, using the batch method Tech designed.
  - Expected uses Resend Marketing at up to 5,000 contacts (US$40), or up to 10,000 contacts for 10 agents (US$80).
  - High uses up to 10,000 contacts. Prices above 10,000 contacts were not read.
  - The cheapest sender, Amazon SES (CA$1–6 a month), would need its own integration, which is not in the build.
- **e-signature.**
  - Low and expected assume the agents sign in SkySlope, which comes with their board dues, or in their own DocuSign. Either way it costs NRGTech nothing.
  - High assumes NRGTech holds DocuSign Developer Starter: CA$66 a month, which is CA$792 billed annually, for 40 envelopes a month.
- **Voice.** Low uses the phone's own speech recognition, which is free. Expected uses Deepgram speech-to-text at its regular multilingual rate, not the current promotion, with replies spoken by the phone for free. High is phoning the NRG Agent number, with Twilio's call and AI relay fees.
- **Zapier.** High is Zapier Professional, US$29.99 monthly. It applies only if rlpSPHERE exposes Zapier and NRGTech pays for it.
- **Video.** Low and expected link to YouTube. High is Cloudflare Stream: 1,000 minutes stored plus 1,000 minutes watched.
- **Geocoding.** About 75 to 300 lookups a month, which is free under Google's 10,000-a-month allowance. High assumes the allowance is used up elsewhere.
- **Cloudflare.** NRGTech is on Workers Paid (US$5 minimum), per Roozbeh's 2026-11-03 note. Added usage stays inside the included quotas (Tech, est.).
- **Canva.** No API fee is published. The Canva plan is the client's own cost.

### 3b. Usage volumes behind the texting and voice lines (per agent per month)

These reuse AI-model's volume assumptions, so the texting, voice and AI lines rest on the same numbers.

| Driver | Low | Expected | High | Source |
|---|---|---|---|---|
| Web and portal leads | 5 | 15 | 40 | 2026-11-03 cost model; OIH site measured 7–62 a month |
| Follow-up steps per lead (half by text) | 4 | 6 | 8 | guess |
| Client text conversations × messages each way | 10 × 4 | 30 × 5 | 80 × 6 | guess; OIH's tenant has received 1 inbound text so far |
| Occasion touchpoints (half by text) | 10 | 35 | 100 | guess; OIH has about 45 occasions a month |
| SMS segments per message | 1.0 | 1.5 | 2.0 | Spanish accented letters (á, í, ó, ú) force short 70-character segments |
| Price per segment, outbound (incl. carrier fee) | 0.020 | 0.022 | 0.023 | Twilio Canada page |
| Price per segment, inbound (no carrier fee on inbound SMS) | 0.0114 | 0.0114 | 0.0114 | Twilio Canada page, re-parsed after QA |
| **Texting cost per agent** | **1.56** | **9.58** | **42.68** | |
| Voice minutes | 10 | 30 | 90 | guess |
| Voice price per minute | 0 (phone's own speech) | 0.0126 (Deepgram regular) | 0.1075 (phone call + AI relay) | Deepgram, Twilio |
| **Voice cost per agent** | **0.00** | **0.38** | **9.68** | |

### 3c. Expected monthly cost by feature (CA$/month)

| Feature | 3 agents | 5 agents | 10 agents | What it is made of |
|---|---|---|---|---|
| Platform: agents' chat, inbox triage, briefs, documents, MLS alerts | 14.40 | 24.00 | 47.99 | Anthropic API |
| 1 Newsletter + bulk comms | 55.22 | 55.22 | 110.02 | Resend tier + AI 0.42 |
| 2 Lead follow-up, email + text | 4.62 | 7.70 | 15.38 | SMS + AI |
| 3 + 4 MLS feed (shared by evaluations, listings, sold-prices page) | 135.63 | 135.63 | 135.63 | SimplyRETS Premium |
| 3 Home evaluations (AI part) | 1.49 | 1.49 | 1.49 | Sonnet narrative + edits, team-level; geocoding free |
| 4 Listings copy (AI part) | 0.34 | 0.56 | 1.12 | AI |
| 5 Webforms + e-sign | 0.00 | 0.00 | 0.00 | Agents' own SkySlope/DocuSign; AI sits in chat |
| 6 Canva | 0.42 | 0.70 | 1.40 | AI design specs |
| 7 Checklists | 0.07 | 0.08 | 0.11 | AI |
| 8 NRG Agent by text | 22.81 | 38.01 | 76.02 | SMS conversations + AI |
| 9 Voice (push-to-talk) | 1.33 | 2.22 | 4.44 | Speech-to-text + AI |
| 10 Birthdays + anniversaries | 1.75 | 2.92 | 5.84 | SMS + AI |
| 11 Three languages | 0.00 | 0.00 | 0.00 | Cost sits inside the other lines |
| Twilio number + registration (features 2, 8, 9) | 3.64 | 3.64 | 3.64 | Twilio |
| **Total** | **241.71** | **272.16** | **403.08** | |

The AI line by feature, with low and high, is in AI-model's report, table (b).

### 3d. Context for pricing (not NRGTech's cost)

- **Our price list charges CA$79/month for the MLS feed.** That covers SimplyRETS Basic (CA$67.13) but not Premium (CA$135.63), and only Premium includes sold data. OIH's sold-data work suggests its feed may already be on Premium; check before the CA$79 line is reused for any client who needs sold prices.
- **The client stops paying RealtyNinja.** The plan matching their setup is the MLS/IDX Widget at $59/month or $628/year. The currency is not stated; RealtyNinja is Canadian. Which plan they actually pay is a client question.
- **The client keeps paying for its own tools:**
  - Canva Pro or Business, per person. Their plan is needed for template autofill.
  - NexOne at CA$15.95–29.95 per agent.
  - rlpSPHERE is free to Royal LePage agents (per the 2020 launch).
- **If they want a natural or cloned voice for replies,** ElevenLabs costs CA$30–136/month. That is not in the bands above.

## 4. The assumptions that move the price most

1. **Which SimplyRETS tier the client needs.** Premium (CA$135.63) is about half the expected month at 2–5 agents and a third at 10. It is required only because of the sold-prices page and home evaluations. Without both, Basic at CA$67.13 would do, but the client has asked for evaluations.
2. **Client texting volume.** At 5 agents, texting is CA$48 expected and CA$213 high, the widest usage swing. The volume is a guess: OIH's tenant has received one inbound text so far. Client-facing texting is also off by default until the team switches it on. Texts written in Spanish can cost up to twice as much per message.
3. **Subscriber count.** It sets the newsletter sender's tier: CA$27 to CA$110 a month.
4. **How hard the agents use the chat.** At 5 agents, the AI line moves from −CA$15 to +CA$16 between 300 and 1,500 chat turns per agent. Each extra 1 % of turns sent to the stronger Sonnet model adds about CA$1.56. The code already stops any one agent at US$2 a day.
5. **How the build is run.** The build-token shadow price is CA$250 to CA$1,396 depending on whether it goes as smoothly as past builds or runs full specialist rounds every day. On the Max plan the cash cost is CA$0 either way; the cost is about 4 weeks of plan capacity.
6. **Exchange rate.** At the Bank of Canada rate, USD-billed lines are about 4.6 % higher.

## 5. What cannot be done as asked (detail in `01-gap-and-build-analysis.md` §3)

| Ask | Nearest thing we can do | Cost effect |
|---|---|---|
| Webforms flowing into NexOne | NexOne has no API, webhook, Zapier app or email intake. Forms go into NRG Agent's deal record and are signed in SkySlope or DocuSign. The signed package then goes to NexOne by email or one upload. | Covered by the build. E-sign is CA$0/month unless NRGTech holds DocuSign (CA$66). |
| "Hey NRG Agent" wake word | There are three options: push-to-talk in the app, a "Hey Siri, NRG Agent" shortcut, or phoning the NRG Agent number hands-free. A wake-word licence starts around US$6,000/yr and still only works with the app open. | The wake-word licence (about CA$685/month) is excluded. The phone option adds about CA$0.11 a minute. |
| OREA forms filled by NRG Agent | OREA will not license third-party prefill. Fill happens inside SkySlope via its partner API, with NRG Agent supplying the deal data. | SkySlope partner fee unpublished. |
| Live RLP Sphere connection | Leads come straight from their site's contact form. Contacts and birthdays come from a CSV export. If their account exposes kvCORE's lead-email address or Zapier, we use it. | Zapier is CA$0–41/month. |

## 6. What is not verified

- **rlpSPHERE access.** We do not know whether Royal LePage lets an agent use kvCORE's lead email, API token, Zapier or CSV export, or whether birthdays are stored in fields. No public source exists either way.
- **Twilio Canadian registration.** The rule and the fee come from secondary sources. Twilio's Canada page shows "$" without a currency; Research treated it as USD.
- **SimplyRETS.** Whether one account can serve both the NRG Agent tenant and their own domain is unknown. The daily request cap is not published. The board's fee for showing sold data on a public site was not researched.
- **RealtyNinja.** Which plan the client pays, and whether the price is in CAD or USD.
- **Usage volumes.** All of them are assumptions except the OIH measurements named above: texting, voice minutes, leads, evaluations, subscribers and chat turns. The German token count (1.25× English) is not measured.
- **Build tokens.** These are estimates. Build days varied 12× in November, so expect ±2× on any single feature.
- **Infrastructure.** Workers Paid on the NRGTech account rests on Roozbeh's own 2026-11-03 note. Whether the NRGTech Google key shares its free geocoding allowance with OIH's key was not checked.
- **Not priced:** the SkySlope partner fee, Cloudflare for SaaS custom hostnames, Stripe card fees, picture messages (MMS), and Twilio's US$0.001 failed-message fee. The last two are small.
- **Not allocated:** the Claude Max subscription itself. The build uses its capacity, but no share of the plan fee is charged to this client. Whether to allocate one is Roozbeh's call.

## 7. QA

QA checked the first version of this file on 2026-11-23 (`_team/reports/2026-11-23-andrade-qa-cost-check.md`). It found three errors that moved the numbers; all are corrected here:
- **Build tokens were counted about 3× too high**, from repeated transcript lines. Tech recounted.
- **SimplyRETS Basic has no sold data**, so Premium applies in every band.
- **Inbound texts carry no carrier fee.** The figure used was the picture-message fee.

QA's smaller points are also fixed: Deepgram's regular price, the DocuSign billing basis, the Sonnet 5.5 cache price, the evaluation engine's add-ons, and the wording in section 4. QA re-checked this corrected version on 2026-11-24. The tables match the roll-up to the cent, and QA independently reproduced Tech's session-day rates (median US$20.72 against Tech's US$20.75). QA's four remaining wording fixes are applied. The result is logged in `STATUS.md`.

## Addendum 2026-11-25 (Rome): 2 agents, French, Supabase (Eduardo's email to Narges)

Client facts from Eduardo (email to Narges, 2026-11-25): team is **2 agents** today; please add **French**; they also pay **Supabase Pro US$25 + US$3.25 HST = US$28.25/mo**, used to log leads from the website, Calendly and RealtyNinja and route them into **BoldTrail** (the platform behind rlpSPHERE).

**Monthly cost to NRGTech, 2 agents (CA$), excluding the Claude account used to build/deploy; including the Anthropic API for their service and SimplyRETS Premium:**

| Line | Low | Expected | High |
|---|---|---|---|
| SimplyRETS Premium (sold data) | 135.63 | 135.63 | 135.63 |
| Anthropic API (their NRG Agent use) | 2.28 | 12.50 | 45.28 |
| Newsletter sender (Resend) | 27.40 | 54.80 | 109.60 |
| Texting | 3.11 | 19.16 | 85.37 |
| Twilio number + sender registration | 1.58 | 3.64 | 15.28 |
| Voice | 0.00 | 0.76 | 19.35 |
| e-sign / Zapier / video / geocoding (only in high) | 0.00 | 0.00 | 117.37 |
| **Total** | **170.00** | **226.48** | **527.88** |

One-time to NRGTech (build tokens excluded): SimplyRETS setup CA$135.63 + Twilio registration CA$0–26.71 = **CA$135.63–162.34**.
French: no extra running cost (language is inside the AI and texting lines; French accents already priced as long SMS segments). Build effort is on the Claude account, excluded here.

**What the client stops paying:**
| Tool | Today | Replaced by |
|---|---|---|
| RealtyNinja MLS/IDX widget (plan inferred, ask) | $59/mo + HST ≈ $66.67 (or $628/yr ≈ $59.14/mo with HST) | our SimplyRETS listings + sold-prices page |
| Supabase Pro | US$28.25/mo ≈ CA$38.70 | NRG Agent lead capture + routing into BoldTrail (needs BoldTrail's lead-email address or Zapier; Zapier would add up to CA$41/mo on our side, already in the high band) |
| **Total saved** | **≈ CA$98–105/mo** (≈ CA$1,180–1,265/yr) | |
They keep: Vercel hosting, Google Workspace, BoldTrail/rlpSPHERE, Calendly, Canva, NexOne, the free GTranslate widget. Unknown: the Elfsight widgets on their site (plan not known; ask).
