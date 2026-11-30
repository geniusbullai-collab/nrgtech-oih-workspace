# Andrade Home Team: monthly Anthropic API running cost (NRG Agent)

_AI Model lead, 2026-11-23, for Rome (task "Andrade Home Team: needs + cost analysis"). Analysis only. No code was changed, nothing was deployed, and nothing goes to the client. This covers Anthropic API tokens only. Third-party per-use fees (Twilio, speech-to-text and text-to-speech, Canva, e-sign, email sending) belong to Research's line, and no human-hour cost is counted._

**FX used throughout: US$1 = CA$1.37.**

Calculator (every assumption is a named constant; it reproduces every table below):
`/Users/roozbeh/NRGTech Website-Code-Claude/_team/reports/2026-11-23-andrade-ai-cost-model.py`, run with `python3 2026-11-23-andrade-ai-cost-model.py`.

## Bottom line

| Agents on the team | Low (CA$/mo) | Expected (CA$/mo) | High (CA$/mo) | Expected per agent |
|---|---|---|---|---|
| **2 (the team shown on andradehometeam.ca today)** | 2.28 | **12.50** | 45.28 | 6.25 |
| 3 | 3.13 | **17.77** | 62.58 | 5.92 |
| 5 | 4.84 | **28.31** | 97.18 | 5.66 |
| 10 | 9.12 | **54.65** | 183.68 | 5.46 |

- The bands are whole-scenario bands: every volume driver sits at its low (or high) value at the same time. In reality the drivers do not all peak together, so the high column is a ceiling, not a likely month.
- **The agents' own chat with NRG Agent makes up 72–82% of the expected AI cost.** All 11 requested features together add about CA$3–10 a month to a team, because almost every one of them runs on Haiku 5.5 at fractions of a cent per operation. The one exception is the Sonnet 5.5 work: newsletters, home evaluations, listing copy and Canva specs.
- A hard ceiling already exists in the code: `AG_CAPS.day_usd = 2`, a US$2 per agent per day stop (`nrg-ai/src/b0_agent_app.js` line 2090). That caps one agent's chat at CA$82 a month whatever happens. Team-level jobs (newsletter, evaluations) are not under that per-agent cap.
- Client Success reports a **2-realtor team with no admin staff**. The 3, 5 and 10 scenarios are kept as Rome asked. The 2-agent row is the case to price today. Team-level items (newsletter, home evaluations) do not shrink with headcount, which is why its cost per agent is highest.

## 1. Prices (source and date)

Source: Anthropic pricing page `https://platform.claude.com/docs/en/about-claude/pricing`, fetched 2026-11-23, cross-checked with the `claude-api` skill (models table cached 2026-10-06). USD per million tokens (MTok):

| Model (id) | Input | 5-min cache write | 1-h cache write | Cache hit | Output | Batch in / out |
|---|---|---|---|---|---|---|
| Claude Haiku 5.5 (`claude-haiku-5-5`), prompts ≤100K tokens | 0.10 | 0.125 | 0.20 | 0.01 (0.1x) | 0.50 | 0.05 / 0.25 |
| Claude Haiku 5.5, prompts >100K tokens | 0.50 | 0.625 | 1.00 | 0.05 | 2.50 | 0.25 / 1.25 |
| Claude Sonnet 5.5 (`claude-sonnet-5-5`) | 2.00 | 2.50 | 4.00 | 0.10 (0.05x) | 10.00 | 1.00 / 5.00 |
| Claude Opus 5.5 (`claude-opus-5-5`) | 4.00 | 5.00 | 8.00 | 0.20 (0.05x) | 20.00 | 2.00 / 10.00 |

Other priced facts used:
- Any request with tools carries 286 system-prompt tokens on all three models (pricing page, tool-use section).
- The Batch API discount is 50% and stacks with the cache multipliers.
- Image tokens follow `ceil(w/28) x ceil(h/28)`. All three models are on the high-resolution tier: maximum 2,576 px on the long edge, up to 4,784 tokens per image. A 1092x1092 image costs 1,521 tokens, and a 1920x1080 image costs 2,691 (vision page `https://platform.claude.com/docs/en/build-with-claude/vision`, fetched 2026-11-23).
- None of the operations below sends a Haiku prompt over 100K tokens, so the higher Haiku tier never applies. Keep it that way: a large PDF on Haiku would cost five times as much.

## 2. What is measured and what is assumed

**Measured (read-only).** These come from SELECT queries on the NRGTech D1 `ag_events` table, the per-turn cost meter. The date range is 2026-10-29 to 2026-11-23. The query used the same read path as `nrg-ai/scripts/agent_chat_probe.py`, with SELECT enforced and no writes.

| Measured item | n | Tokens (avg: fresh in / out / cache read / cache write) | US$ each |
|---|---|---|---|
| Haiku 5.5 chat turn, **Narges, real use** | 48 | 5 / 195 / 7,287 / 7,097; 1.73 rounds; **75% cold** | **0.00106** (max 0.00199) |
| Haiku 5.5 chat turn, journey-test account | 150 | 6 / 265 / 5,287 / 1,567; 1.87 rounds; 33% cold | 0.00038 |
| Haiku 5.5 chat turn, 10-turn bench 2026-11-03 (cache warm) | 10 | 6 / 225 / 6,450 / 686 | 0.00026 |
| Sonnet 5.5 routed chat turn, **Narges** | 7 | 5 / 288 / 6,724 / 10,012; 86% cold | **0.0286** |
| Sonnet 5.5 routed chat turn, journey-test | 60 | 6 / 500 / 5,785 / 2,093; 38% cold | 0.0108 |
| `create_document` (Sonnet 5.5) | 2 | 1,139 in / 1,856 out, no cache | 0.0208 |
| `cma_report` narrative (Sonnet 5.5) | 2 | 1,559 in / 908 out | 0.0122 |
| Inbox triage call (Haiku) | 29 | 3,476 in / 258 out | 0.00048 |
| Morning brief (Haiku) | 71 | 679 in / 188 out | 0.00016 |
| Website-lead first reply (Haiku) | 25 | 485 in / 215 out | 0.00016 |

Tenant 1 activity so far:
- Narges sent 57 chat messages in 20 days, which is about 85 a month.
- 31 inbox emails were triaged.
- 1 SMS came in and 1 went out.
- 1,754 clients are on file (521 from Follow Up Boss, which carry birthdays and anniversaries).
- The OIH website (one agent) received 18, 62, 11 and 7 Home Evaluation inquiries in Aug, Sep, Oct and Nov 2026, counted with the read-only `_checks/d1_select.sh`. The 62 in September was an ad push.
- OIH ran 82 valuations and 14 regenerations since September, which is 17% regenerated.

**Sized from code (read-only).** These figures come from the source files, measured in characters and divided by 3.6 to estimate tokens:
- NRG Agent cached prefix is about 7.3K tokens: system prompt about 2.5K, 21 tool schemas (`AG_TOOLS`, 17.8K characters) about 4.9K, plus the 286-token tool overhead.
- Real chat turns also replay up to 24 messages of history. The model uses **9.5K tokens of context per turn**, calibrated so that it reproduces Narges's measured US$0.00106 Haiku turn and US$0.0286 Sonnet turn.
- Model routing:
  - Haiku 5.5 handles chat and every background job (`AG_JOB_MODEL`).
  - Sonnet 5.5 handles documents, the CMA narrative and the brand kit, with `thinking: between_tools` (`b0_docs.js` line 554).
  - Sonnet 5.5 also takes chat turns routed as "hard" or "better".
- OIH Home Evaluation calls:
  - `generateValuationNarrative`: `VALUATION_SYSTEM_PROMPT` about 2.2K tokens, max_tokens 2,600.
  - `interpretValuationInstructions` (used by Edit & Regenerate): system about 0.9K tokens plus tool about 0.5K, max_tokens 4,000.
  - The valuation engine and the CMA PDF are code and cost no tokens.
- OIH's `worker.js` runs everything on `claude-sonnet-5`. The cost for Andrade assumes those calls are ported to `claude-sonnet-5-5` inside NRG Agent.

**Assumed.** Everything else is an assumption, labelled A1–A29 in §7 with the reason for each.

## 3. Table (a): unit cost per operation

Shape notation: **P** = cacheable prefix (system + tools + history), **F** = fresh input, **O** = output, **T** = thinking. Cost is the expected band. Cache hit shows the share of turns that find the cache warm.

| # | Operation | Model and why | P / F / O / T tokens | Tool rounds | Cache hit | US$ | CA$ |
|---|---|---|---|---|---|---|---|
| 1 | Agent chat turn (team member) | Haiku 5.5: live default, eval-proven on the 2026-11-03 bench (same numbers, dates and tools as Sonnet) | 9.5K / 50 / 200 / 0 | 1.8 | 25% (measured 75% cold) | 0.00112 | 0.00154 |
| 2 | Hard or "better" chat turn (routed) | Sonnet 5.5: long drafts and multi-step requests | 9.5K / 50 / 450 / 0 (between_tools) | 1.9 | 14% | 0.02664 | 0.03650 |
| 3 | Single email draft | Haiku 5.5: one chat turn with `draft_message` | as #1 | 1.8 | as #1 | 0.00112 | 0.00154 |
| 4 | Lead first reply (+ portal email extraction half the time) | Haiku 5.5: live today (`AG_LEAD_MODEL`) | 0 / 485 (+3K) / 215 (+150) | 1 | none (one-off) | 0.00034 | 0.00047 |
| 5 | Follow-up sequence step, email | Haiku 5.5: short templated personal note | 500 / 800 / 250 | 1 | 10% | 0.00026 | 0.00036 |
| 6 | Follow-up sequence step, SMS | Haiku 5.5 | 500 / 800 / 80 | 1 | 10% | 0.00018 | 0.00024 |
| 7 | Client-facing SMS conversation turn | Haiku 5.5: client-facing prompt plus 3 lookup tools, never sends on its own | 2.5K / 600 / 80 | 1.3 | 10% | 0.00040 | 0.00055 |
| 8 | Voice turn, Claude part only | Haiku 5.5: same agent and tools; latency matters | 9.5K / 80 / 150 | 1.6 | 50% | 0.00080 | 0.00110 |
| 9 | Occasion touchpoint message | Haiku 5.5: nightly, short, batchable | 500 / 300 / 120 | 1 | 50% | 0.00012 | 0.00017 |
| 10 | **Newsletter issue**: draft from links, images and PDFs, then 3 revisions and 2 translations (DE, ES) | Sonnet 5.5: long brand-voice writing and vision; Haiku not eval-proven for this | draft: 26K written to cache (20K inputs + 4 images x 1,521) / 0 / 2.5K / T 1K; revision: 26K cache read / 2.7K / 2K; translation: 0 / 2.8K / 3.1K | 1 + 3 + 2 calls | revisions read the cache | 0.25794 | 0.35337 |
| 11 | Other bulk communication (one email to many) | Sonnet 5.5 | 0 / 1.5K / 800, plus 1 revision 2.3K / 800 | 2 calls | none | 0.02360 | 0.03233 |
| 12 | Home evaluation narrative (engine and CMA PDF are code) | Sonnet 5.5: client-facing figures, honesty rules (no "appraisal") | 2.2K / 3K comps and stats / 1.5K | 1 | 30% | 0.02492 | 0.03413 |
| 13 | Edit & Regenerate pass | Sonnet 5.5: instruction interpreter (3.6K in / 500 out) plus a new narrative | as shown | 2 calls | as #12 | 0.03712 | 0.05085 |
| 14 | Listing description | Sonnet 5.5: public copy under the brokerage's name | 0 / 3K / 600 | 1 | none | 0.01200 | 0.01644 |
| 15 | Listing presentation (long document) | Sonnet 5.5 via `create_document` (long) | 0 / 1.2K / 4K, plus half a revision | 1.5 | none | 0.06790 | 0.09302 |
| 16 | Listing photo captions (10 photos) | Haiku 5.5 vision: 10 x 1,521 image tokens after downsampling to 1092 px | 0 / 15.5K / 400 | 1 | none | 0.00175 | 0.00240 |
| 17 | Canva design spec (autofill payload for a brand template) | Sonnet 5.5: picks copy and layout fields; sees 2 photos | 0 / 4.5K / 800 | 1 | none | 0.01708 | 0.02341 |
| 18 | Checklist template (branded form) | Sonnet 5.5 via `create_document` (measured) | 0 / 1.1K / 1.9K | 1 | none | 0.02084 | 0.02855 |
| 19 | Personalised checklist fill per lead | Haiku 5.5 | 0 / 900 / 300 | 1 | none | 0.00024 | 0.00033 |
| 20 | Document (guide, letter, report) | Sonnet 5.5 (measured) | 0 / 1.1K / 1.9K | 1 | none | 0.02084 | 0.02855 |
| 21 | Inbox triage (one call per batch of new mail) | Haiku 5.5 (measured) | 0 / 3.5K / 260 | 1 | none | 0.00048 | 0.00066 |
| 22 | Morning brief or evening wrap | Haiku 5.5 (measured) | 0 / 680 / 190 | 1 | none | 0.00016 | 0.00022 |
| 23 | MLS alert match blurb (matching itself is code) | Haiku 5.5 | 0 / 400 / 60 | 1 | none | 0.00007 | 0.00010 |

Notes on specific operations:
- **Translation (feature 11).**
  - Newsletters: write the English master on Sonnet, then translate it with Sonnet. That gives one approved source and two reviewable translations. This is priced into #10 at about US$0.034 per language.
  - One-to-one messages (lead replies, SMS, occasions): generate natively in the client's language on Haiku. There is no extra call, only longer output.
  - Assumed token inflation for German output is 1.25x English (range 1.15–1.35) and about 1.15x for Spanish. This is **not measured**. Measure it with `count_tokens` on 20 real Andrade messages before the contract is signed. The effect on the total is small (row A27 in table d).
- **Voice (feature 9).** Only the Claude turn is counted, at about CA$0.0011. Speech-to-text and text-to-speech per minute are third-party costs (Research's line) and will be far larger than the Claude part per minute.
- **Webforms to NexOne / e-sign (feature 5).** There is no Claude operation of its own. Deal records and form prefill happen inside chat turns, which are counted in #1.
- **Listings on their website (feature 4).** The SimplyRETS feed into the site is code and costs no tokens. Only the copy is AI.

## 4. Volume assumptions (per agent unless marked "team")

| Driver | Low | Expected | High | Source |
|---|---|---|---|---|
| A1 chat turns per agent per month | 300 | 880 | 1,500 | 880 = the 2027 offer's pricing assumption (memory `project_nrgtech_offer_2027`). Tenant 1 measured about 85/month in its first 3 weeks, so 880 is conservative. |
| A2 share of chat turns routed to Sonnet 5.5 | 5% | 10% | 20% | 2026-11-03 cost model recommendation; Narges measured 7/57 = 12% |
| A3 / A4 cold-cache share (Haiku / Sonnet turns) | 33% / 40% | 75% / 86% | 90% / 100% | measured: journey 33/38%, Narges 75/86% |
| A5 web and portal leads per agent | 5 | 15 | 40 | 2026-11-03 cost model; OIH's one-agent site 7–62 inquiries a month |
| A6 follow-up steps per lead (email and SMS mixed) | 4 | 6 | 8 | guess |
| A8 client SMS conversations per agent (A9: 4–6 turns each) | 10 | 30 | 80 | guess; tenant 1 has had 1 inbound SMS so far |
| A10 voice minutes per agent (A11: 1.5–2.5 turns a minute) | 10 | 30 | 90 | guess; an earlier offer draft included 60 voice minutes |
| A12 occasion touchpoints per agent | 10 | 35 | 100 | guess; OIH has 521 Follow Up Boss contacts with dates, which is about 45 a month |
| **A13 newsletter issues (team)** | 0.5 | **1** | 4 | monthly is the expected case: their site already has a monthly market-report sign-up and monthly blog market updates (Client Success, 2026-11-23) |
| A14 newsletter fresh inputs (links, PDFs, brand kit) | 10K | 20K | 40K | guess; the pricing page puts a 10 kB web page at about 2,500 tokens |
| A15 images per issue / A16 revision passes / A17 languages | 2 / 1 / 1 | 4 / 3 / 3 | 10 / 5 / 3 | brief says about 3 edits; 3 languages requested |
| A18 other bulk sends (team) | 1 | 2 | 6 | guess |
| **A19 home evaluations (team)** | 10 | 25 | 60 | OIH measured 7–62 a month for one agent's site |
| A20 Edit & Regenerate passes per evaluation | 0.2 | 0.5 | 2.0 | OIH measured 0.17; Andrade agents may edit more |
| A21 listings per agent / A22 Canva designs / A23 documents | 0.5 / 2 / 1 | 1 / 6 / 3 | 3 / 15 / 8 | guess |
| A24 inbox triage calls per agent | 100 | 300 | 600 | 2026-11-03 cost model; tenant 1 measured 29 in 19 days (light mailbox) |
| A25 MLS alert matches per agent | 20 | 60 | 150 | guess |
| A26 share of client messages in German or Spanish | 0% | 20% | 50% | guess; ask the client |

## 5. Table (b): monthly AI cost per feature (CA$/month)

| Feature | 3 low | 3 exp | 3 high | 5 low | 5 exp | 5 high | 10 low | 10 exp | 10 high |
|---|---|---|---|---|---|---|---|---|---|
| NRG Agent chat (every team member; carries 5, deal and form work) | 1.77 | 13.49 | 45.40 | 2.96 | 22.49 | 75.67 | 5.91 | 44.97 | 151.33 |
| Inbox triage + morning brief + evening wrap | 0.24 | 0.63 | 1.22 | 0.39 | 1.05 | 2.04 | 0.79 | 2.10 | 4.08 |
| 1 e-Newsletter + bulk communications (team) | 0.10 | 0.42 | 2.42 | 0.10 | 0.42 | 2.42 | 0.10 | 0.42 | 2.42 |
| 2 Automatic lead follow-up (email + text) | 0.03 | 0.16 | 0.72 | 0.06 | 0.27 | 1.19 | 0.11 | 0.53 | 2.39 |
| 3 Home evaluations + Edit & Regenerate + CMA PDF (team) | 0.44 | 1.49 | 8.15 | 0.44 | 1.49 | 8.15 | 0.44 | 1.49 | 8.15 |
| 4 Listings: description, presentation, photo captions | 0.17 | 0.34 | 1.01 | 0.28 | 0.56 | 1.68 | 0.56 | 1.12 | 3.36 |
| 5 Webforms to NexOne / e-sign | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 6 Canva designs (spec generation) | 0.14 | 0.42 | 1.05 | 0.23 | 0.70 | 1.76 | 0.47 | 1.40 | 3.51 |
| 7 Checklists (templates + per-lead fills) | 0.03 | 0.07 | 0.15 | 0.03 | 0.08 | 0.18 | 0.03 | 0.11 | 0.25 |
| 8 NRG Agent by text (client-facing SMS) | 0.07 | 0.26 | 0.93 | 0.11 | 0.43 | 1.55 | 0.22 | 0.87 | 3.10 |
| 9 NRG Agent by voice (Claude part only) | 0.05 | 0.20 | 0.74 | 0.08 | 0.33 | 1.24 | 0.16 | 0.66 | 2.47 |
| 10 Birthdays and anniversaries | 0.01 | 0.02 | 0.06 | 0.01 | 0.03 | 0.10 | 0.02 | 0.06 | 0.20 |
| 11 Three languages (cost already inside 1, 2, 8, 10 and chat) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Documents (guides, letters, reports) | 0.09 | 0.26 | 0.69 | 0.14 | 0.43 | 1.14 | 0.29 | 0.86 | 2.28 |
| MLS alert blurbs | 0.01 | 0.02 | 0.04 | 0.01 | 0.03 | 0.07 | 0.02 | 0.06 | 0.14 |
| **Total** | **3.13** | **17.77** | **62.58** | **4.84** | **28.31** | **97.18** | **9.12** | **54.65** | **183.68** |

2-agent expected split (CA$/month): chat 8.99, home evaluations 1.49, newsletter 0.42, triage/brief/wrap 0.42, Canva 0.28, listings 0.22, SMS 0.17, documents 0.17, voice 0.13, lead follow-up 0.11, checklists 0.07, occasions and MLS 0.02. Total **12.50**.

## 6. Table (c): totals per scenario

| Agents | Low | Expected | High | Expected per agent |
|---|---|---|---|---|
| 2 | US$1.66 / CA$2.28 | US$9.12 / CA$12.50 | US$33.05 / CA$45.28 | CA$6.25 |
| 3 | US$2.29 / CA$3.13 | US$12.97 / CA$17.77 | US$45.68 / CA$62.58 | CA$5.92 |
| 5 | US$3.53 / CA$4.84 | US$20.66 / CA$28.31 | US$70.94 / CA$97.18 | CA$5.66 |
| 10 | US$6.65 / CA$9.12 | US$39.89 / CA$54.65 | US$134.07 / CA$183.68 | CA$5.46 |

## 7. Table (d): sensitivity (5 agents, expected base CA$28.31)

Each row moves one assumption to its low and then its high value while everything else stays at expected. The three that matter:

| Assumption | at low | at high | swing |
|---|---|---|---|
| **A1 chat turns per agent per month** (300 / 880 / 1,500) | −14.82 | +15.84 | **CA$30.66** |
| **A2 share of chat turns routed to Sonnet 5.5** (5% / 10% / 20%) | −7.81 | +15.61 | **CA$23.42** |
| **A4 cold-cache share of Sonnet-routed turns** (40% / 86% / 100%) | −6.42 | +1.95 | **CA$8.37** |
| A3 cold-cache share of Haiku turns | −2.53 | +0.90 | 3.43 |
| A19 home evaluations per team | −0.89 | +2.08 | 2.98 |
| A20 Edit & Regenerate passes | −0.38 | +1.91 | 2.29 |
| A24 inbox triage calls | −0.66 | +0.99 | 1.64 |
| A22 Canva designs | −0.47 | +1.05 | 1.52 |
| A21 listings | −0.28 | +1.12 | 1.40 |
| A13 newsletter issues | −0.18 | +1.06 | 1.24 |
| A26 German/Spanish share | −0.37 | +0.55 | 0.92 |
| A10 voice minutes | −0.22 | +0.66 | 0.88 |
| A5 leads per agent | −0.19 | +0.48 | 0.68 |

Every other assumption swings the total by less than CA$0.35. The full list is in the calculator's output.

Reading: **how much each agent chats, and how much of that goes to Sonnet, decides the bill.** The feature list hardly matters. One Sonnet-routed turn costs about 24 times a Haiku turn (US$0.0266 vs US$0.0011), so the routing rule is the cost lever to watch.

## 8. Table (e): caching discipline and Haiku-vs-Sonnet routing (5 agents, expected)

| Configuration | CA$/month | vs base |
|---|---|---|
| As modelled (75% of Haiku turns cold, 10% Sonnet-routed) | 28.31 | 0% |
| Prompt caching switched off | 41.14 | +45% |
| Cold share 33% (desk use, or turns closer together) | 25.78 | −9% |
| 1-hour cache TTL on the Haiku prefix (2x write, cold share about 30%) | 26.80 | −5% |
| No Sonnet routing in chat (Sonnet only inside documents, CMA, newsletter, evaluations) | 12.69 | −55% |
| Sonnet routing 5% | 20.50 | −28% |
| Sonnet routing 20% | 43.92 | +55% |
| Everything on Sonnet 5.5, cached (the pre-2026-11-03 setup) | 168.83 | +496% |
| Opus 5.5 for the newsletter draft and the evaluation narrative | 29.30 | +3% |

- **Caching** is already on and is worth about 31% of the bill. Without it the bill would be 45% higher.
- Phone use keeps 75% of Haiku turns cold: replies more than 5 minutes apart let the cache expire. A cold Haiku turn still costs only about US$0.0014, because a Haiku cache write is US$0.125/MTok.
- The 1-hour TTL saves 5% and is not worth the complexity yet.
- **Routing is the real lever.** Every percentage point of chat sent to Sonnet adds about CA$1.56 a month to a 5-agent team.
  - Keep the "hard/better" router narrow.
  - Use Sonnet for the deliverables that are client-facing and long: newsletter, evaluation narrative, listing copy, documents.
  - Run Andrade's eval set before widening it.
- **Opus 5.5** would add only 3% if used for the two highest-stakes outputs. That is not recommended by default: Sonnet 5.5 is what the OIH narrative and NRG Agent documents are proven on. It stays available if quality review asks for it.

## 9. Table (f): Batch API

The Batch API gives 50% off every token, cache tokens included. It suits single-shot jobs nobody is waiting on. It cannot run a mid-batch tool loop, and results can take up to 24 hours.

| Feature | Batchable share | CA$/month (5 agents, exp) | Saving CA$/month |
|---|---|---|---|
| Scheduled newsletter first draft + translations (not the live revision loop) | 60% | 0.42 | 0.13 |
| Birthday and anniversary messages (nightly) | 100% | 0.03 | 0.02 |
| MLS alert blurbs (nightly) | 100% | 0.03 | 0.01 |
| Evening wrap (morning brief and triage are time-bound) | 10% | 1.05 | 0.05 |
| Home evaluations (the seller is waiting for the report) | 0% | 1.49 | 0 |
| **Total** | | | **0.21** |

**Verdict:** the saving is about CA$0.21 a month at 5 agents. The batchable jobs already run on Haiku at fractions of a cent, so it is not worth a separate code path for Andrade. Revisit it only if nightly jobs grow to thousands of contacts per tenant.

## 10. Comparison with tenant 1 (OIH) and the 2026-11-03 bench

| Figure | US$ per Haiku turn | Why it differs |
|---|---|---|
| Bench 2026-11-03 (10 scripted turns, back to back) | 0.00026 | cache always warm; short history |
| Journey-test account (150 turns) | 0.00038 | 33% cold |
| **Narges, real use (48 turns)** | **0.00106** | **75% cold** (phone use, gaps over 5 minutes) and longer history (about 9.5K tokens of context, against 7.3K for the bench) |
| This model, expected | 0.00112 | calibrated to Narges |

- The **Sonnet-routed** turn shows the same pattern, more strongly. The bench measured US$0.0051 warm; Narges's real figure is US$0.0286, because 86% of her Sonnet turns were cold. Sonnet keeps its own cache, separate from Haiku's, so an occasional routed turn almost never finds a warm cache, and each one pays a ~10K-token cache write at US$2.50/MTok.
- **The 2026-11-03 per-agent estimate was CA$2.95** (90% Haiku and 10% Sonnet at 40% cold, plus background jobs). The same chat-plus-background scope in this model, with measured cold shares, gives **CA$4.64 per agent**. The gap is mostly the measured 75–86% cold shares against the assumed 40%.
- **The offer memo figure of CA$17.65 to 24 per solo agent** was priced on Sonnet 5 without caching, before the Haiku switch. It is now about 4 times too high for chat-only use. Even with all 11 Andrade features, the expected cost is CA$5.46–6.25 per agent.
- Not measured yet:
  - client-facing SMS conversations: no live data, as the feature is new;
  - voice: out of v1;
  - newsletter, Canva, translation and Edit & Regenerate inside NRG Agent: none of these exists in NRG Agent yet. Their shapes come from the OIH code and from guesses.

## 11. Residual risks and what to verify

1. **Chat volume is unknown.** 880 turns per agent per month is the offer's assumption; tenant 1 runs at about 85. Ask Andrade how they work. The price should not depend on 880 being right: the per-agent cap (US$2/day) bounds the worst case at CA$82 per agent per month.
2. **Sonnet routing creep.** A wider router, or a "better" button used freely, moves the bill fastest (table d). Watch the `routed` field in `ag_events` during the first month.
3. **The newsletter could become expensive if built badly.** If the revision loop re-sends all inputs uncached, or runs on Haiku with PDFs over 100K tokens (the price tier jumps 5x), the cost rises. The design priced here caches the inputs for the revision loop and runs on Sonnet.
4. **German token inflation is an assumption** (1.25x). Measure it with `count_tokens` before contract. The effect on the total is under CA$1.
5. **Prices** are from the pricing page on 2026-11-23. Haiku 5.5's two-tier pricing (≤100K vs >100K tokens) is the one to watch.
6. **Not included** (Research's line): Twilio SMS and voice minutes, speech-to-text and text-to-speech per minute, Canva API tier, e-sign envelopes, bulk email sending, Cloudflare. None of those is a Claude cost.

## 12. Process notes

- Analysis only.
- No prompt or tool code changed, so there is no eval set to replay and no before/after eval table. Sample exchanges are not applicable either: there is no new behaviour.
- For traceability, two verbatim measured usage lines:
  - Haiku chat turn, live bench 2026-11-03: `[usage haiku55] in 6 out 190 cacheR 5948 cacheW 340 rounds 2 tools add_task cost $0.00020 3.5s`
  - Sonnet routed turn on a cold cache, live 2026-11-03: `[usage sonnet55 routed=hard] in 6 out 608 cacheR 3420 cacheW 4327 rounds 2 tools land_transfer_tax,draft_message cost $0.01725 7.6s`
- D1 access was read-only: SELECT queries on `ag_events`, `ag_messages`, `ag_sms`, `ag_mail`, `ag_clients` and `ag_documents` (NRGTech), and on `inquiries`, `valuations`, `haipa_conversations` and `inquiry_activity` (OIH, via `_checks/d1_select.sh`). Nothing was written.
- No deploy step is needed. Nothing was committed.
