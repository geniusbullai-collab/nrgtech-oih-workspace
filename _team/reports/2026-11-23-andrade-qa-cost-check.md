# Andrade Home Team cost analysis: QA check (2026-11-23)

_QA for Rome. Read-only: no product file, report or deliverable edited; nothing deployed, sent, signed up for or submitted. Scratch copies of the two scripts (with one constant changed each, to measure impact) live only in the QA scratchpad._

## Verdict: fix first

The monthly tables reproduce exactly from the scripts and the arithmetic is sound, but three source-level errors change the numbers Roozbeh would price from:

1. The build-token figures (one-time cost) are about 2.5 to 4.6 times too high, because Tech's token sums count every transcript line, and Claude Code writes the same usage once per content block.
2. The SimplyRETS low band uses Basic, but Basic's plan card strikes through "Closed listings". Sold data needs Premium in every band.
3. The texting line prices inbound SMS with carrier fees that are really MMS-outbound fees. Canadian inbound SMS has no carrier fee on Twilio's page today.

## Verdict per check

| # | Check | Result |
|---|---|---|
| 1 | Arithmetic | **PASS** (internal). Both scripts reproduce every table in 02 and the reports to the cent. Section 3c sums to 3a within 0.01, a rounding difference. Phase rows sum to the feature totals. 17 USD to CAD conversions are correct. The inputs are wrong, though (findings 1 to 3). |
| 2 | Sources | **FAIL, partly.** Every vendor price in 02 is in the vendor report with a URL. Live checks: Resend, DocuSign, Deepgram, the SimplyRETS prices and the Twilio number price all match. The SimplyRETS Basic sold-data reading is wrong (F2) and Twilio's inbound SMS carrier fees are misread (F3). Canva returned 403 and was not verified. |
| 3 | Anthropic prices | **PASS for AI-model; Tech has one stale price that does not matter.** The live pricing page, read 2026-11-23, gives Sonnet 5.5 cache hits at **US$0.10/M** (0.05x). AI-model is right. Tech's US$0.20/M comes from the `claude-api` skill cache dated 2026-10-06, which is stale. Tech does not use Sonnet anywhere in its build cost, so no total changes. Even if US$0.20 were used, the AI line would rise only CA$0.38 to 1.22 at expected (scratch run below). Fable 5.1 (10/50/12.50/20/0.25), Opus 5.5 (4/20/5/8/0.20) and Haiku 5.5 (0.10/0.50/0.125/0.20/0.01) match. One gap in Tech's pricing: Claude Code writes the **1-hour** cache (US$20/M on Fable 5.1), while Tech priced the 5-minute write (US$12.50). That is folded into F1. |
| 4 | Assumptions | **PASS with two exceptions.** Every band in 3a and 3b is explained, and the guesses are labelled as guesses. Exception 1: "measured" build rates come from mis-summed transcripts (F1). Exception 2: the SimplyRETS low is labelled "unverified" but is in fact contradicted by the vendor page (F2). |
| 5 | "Exists today" claims | **PASS.** All 14 claims checked are present at the cited lines (list below). Max plan with extra usage off is confirmed by `get_usage`. Workers Paid is supported only by the owner's own confirmation (memory, 2026-11-03), not by an account read. The cron trigger Tech cites is not proof, since Free also allows 5 crons. |
| 6 | Exclusions | **PASS.** No labour row, no proposed client price, no client-facing text. One caveat (F5): 02 §7 already says "checked by QA ... logged in STATUS.md", written before QA reported. STATUS.md has no QA entry. |
| 7 | Missing items | **Flags, no numbers invented** (F6). These include the SimplyRETS Market Analytics add-on (the OIH engine calls it), Google Geocoding calls, TTS for voice replies, Deepgram's promo pricing, DocuSign's annual commitment and the Max subscription itself. |

## Findings, ranked by effect on the totals

### F1 (largest): build tokens overstated about 3x. One-time cost should be about CA$386 / 581 / 750, not CA$730 / 1,816 / 2,875

- **Where:** Tech report §B.3 and §B.4, which feed 02 §1 (one-time row), §2a, §2b, §2c, §4 item 5, and 01 (which cites them).
- **What is wrong:** Claude Code's transcript has one JSONL line per content block (thinking, text, each tool_use). Every one of those lines repeats the same `message.usage`. Tech summed every line.
  - Yardstick A (session c5300c42) matches the raw-line sum exactly: 419 lines, output 1,001,827, cache-write 2,960,998, cache-read 175,788,385. But that is only **166 unique API messages**.
  - In that session, 116 of the 166 message ids have 2 to 6 lines with identical usage.
  - Tech also priced cache writes at the 5-minute rate, but those writes are 100 % 1-hour TTL (`ephemeral_1h_input_tokens`).
- **Evidence (deduplicated by message id + requestId, priced at the live Fable 5.1 rates with the real TTL):**

| Yardstick | Tech (raw lines, 5-min write) | Deduplicated, actual TTL |
|---|---|---|
| A c5300c42 | 419 turns, US$131 | 165 msgs, out 314,884, cw 1,079,022 (all 1 h), cr 71,090,172, **US$55.15** |
| B 73ec87c1 | 492 turns (11-04 only), US$173 | whole file 534 msgs, US$164 (4 days) |
| D 8c081cbc + 8 subagents | 1,010 turns, US$556 | 282 msgs, **US$120.42** |
| Nov 1–23 all | 6,115 turns, US$2,034 | 2,264 msgs, **US$686** (US$591 if writes are priced at the 5-min rate); raw-line method now gives US$2,141 as more sessions ran today |

- **Corrected figure, using Tech's own two methods with only the measurement fixed:**
  - Low: US$55.15 / 2,900 lines = US$0.0190 a line. Over 9,600 lines that is **CA$250** (was 594).
  - High: Tech's US$110 a session × (120.42 / 556) = US$23.82 a session. Over 18 sessions that is **CA$588** (was 2,713).
  - Expected (midpoint): **CA$419** (was 1,654).
  - One-time totals with SimplyRETS setup and Twilio registration: **CA$385.74 / 581.15 / 749.84** (was 729.63 / 1,815.84 / 2,875.34).
  - Opus 5.5 reading (×0.53): **CA$133 – 311** (was 315 – 1,438). The 0.53 ratio still holds on deduplicated yardstick A: US$29.17 / 55.15.
  - Per feature, CA$ low – high: 1 33–65; 2 18–33; 3 43–98; 4 38–98; 5 25–65; 6 12–33; 7 17–33; 8 16–33; 9 12–33; 10 12–33; 11 26–65.
  - Phases: 1 47–98; 2 81–196; 3 74–163; 4 48–131.
  - Options: phone voice 23–65; French 3–8.
  - 02 §2c's "about US$2,034" for November becomes about US$686.
- **Caveat:** the "high = sessions × per-session rate" method depends on what one "session" is. Tech defined a heavy session as ~200 raw lines. If it instead meant ~200 real API calls, high would be about 18 × 200 × US$0.427 = US$1,537 (CA$2,106). Tech should restate the session unit when re-deriving. Either way the low end, and the November total quoted in 02, are overstated about 2.4 to 3x.
- **Not affected:** CA$0 cash on Max, and the capacity framing (18 sessions, about 4 weeks). `get_usage` now shows the weekly Fable window at 35 % and the 5-hour window at 13 %.

### F2: SimplyRETS Basic carries no sold data. The low band is impossible as modelled (+CA$68.50/month to every low)

- **Where:** 02 §1 (low column), §3a SimplyRETS row (low 67.13), its note, §4 item 2, and §6 ("Whether Basic includes any sold history"). Also rollup `SIMPLYRETS`, and the vendor report §4 and summary row.
- **Evidence:** the live HTML of simplyrets.com, fetched 2026-11-23:
  - Basic shows `<li><del>Closed listings</del></li>`, which is struck through.
  - Premium shows "Closed listings*" with the tooltip "Includes 2 years of closed data if available from your MLS."
  - Enterprise shows "Closed listings" with no tooltip.
  - Prices US$49 / 99 / 199 and the US$99 connection fee match.
- **Corrected:** low = Premium 135.63. Low totals become **3: 173.68, 5: 179.35, 10: 193.53, 2: 170.85**, with F3 not applied. Expected and high do not change. The "unverified" item in §6 can close: Basic excludes closed listings.

### F3: inbound SMS priced with MMS-outbound carrier fees. Texting is overstated about 30 % at expected (−CA$12.6 / −20.9 / −41.8 a month at 3 / 5 / 10 agents)

- **Where:** vendor report §6 ("inbound Rogers 0.017, Telus 0.0146, Freedom/Videotron 0.0089, others 0.0079"), rollup `SEG_IN = (0.022, 0.030, 0.035)`, and 02 §3b ("Price per segment out / in ... 0.022 / 0.030 ...").
- **Evidence:** I parsed the table cells on twilio.com/en-us/sms/pricing/ca. The columns are SMS Outbound, SMS Inbound, MMS Outbound, MMS Inbound. Every row has SMS Inbound **empty**. For example:
  - Bell & Virgin: `['$0.0087', '', '$0.0323', '']`
  - Rogers & Fido: `['$0.0084', '', '$0.017', '']`

  The second figure Research read is MMS outbound. A plain-text extract shows only two numbers a row, which is how the misreading happens. Base SMS inbound is US$0.0083 (CA$0.0114) with no carrier fee. Bell & Virgin MMS outbound is US$0.0323, which Research did not list. Outbound SMS figures (0.020–0.023) are right.
- **Corrected:** `SEG_IN = 0.0114` in all bands.
  - Texting per agent: 1.56 / 9.58 / 42.68 (was 1.98 / 13.76 / 65.34).
  - Totals with F2 and F3 together, low / exp / high:
    - 2 agents: 170.00 / 226.20 / 525.82
    - 3 agents: 172.41 / 241.28 / 595.48
    - 5 agents: 177.23 / 271.45 / 734.80
    - 10 agents: 189.29 / 401.67 / 1,083.09
  - The 3c rows for features 2, 8 and 10 drop too. Feature 8 moves most: CA$117.87 becomes about 76 at 10 agents.
- **Confidence:** high on the table structure. An empty cell plausibly means "no fee"; Twilio's downloadable CSV would confirm.

### F4 (immaterial): Sonnet 5.5 cache-read price mismatch settled

The live pricing page says US$0.10/M (footnote 2: "Cache hits ... on Claude Opus 5.5 and Claude Sonnet 5.5 are priced at 0.05x"). AI-model is right. Tech's US$0.20 (B.1 table) is from the stale skill cache. Fix the table for accuracy; no total moves.

The page also now lists **Claude Fable 5.2** at US$8 / 40, US$0.20 cache read. It does not appear in this account's November transcripts. If Claude Code moves to it, the shadow price drops about 20 %. This is a note, not a defect.

### F5: 02 §7 claims a QA check that had not happened

02 §7 says "The numbers were checked by QA on 2026-11-23. Findings and fixes are logged in STATUS.md." STATUS.md has no QA entry. Its §3 is still the placeholder, and §4 still lists 01 and 02 as "pending". Rewrite §7 after the fixes land and the log entry exists.

### F6: costs that may be missing (flags only, no numbers invented)

1. **SimplyRETS Market Analytics add-on (US$40/month in the vendor report).** The OIH engine calls `fetchMarketAnalytics` (`worker.js:18939`, `GET api.simplyrets.com/properties/analytics`) from the valuation path (engine span line 2679 → `worker.js` ≈15022). It is wrapped in try/catch, so a port can drop it. Tech should decide: drop it, or add CA$54.80/month. The Geocoding add-on (US$15) may matter too if the board feed lacks lat/lng.
2. **Google Geocoding** calls per evaluation and per comp without coordinates (`geocodePoint`, worker.js 18812; used at engine lines ≈14300 and 17282). The key exists, but per-call cost and free-credit headroom are not stated in 02.
3. **Voice expected band.** It pays for server STT (Deepgram) but no TTS for spoken replies. Aura-2 is US$0.030 per 1,000 characters (live). Deepgram's US$0.0058/min multilingual is marked **promo** ("down from $0.0092"). Both are small at 30 min per agent.
4. **DocuSign Starter CA$66** is the monthly equivalent of **CA$792 billed annually** (live page; "annual billing can save up to 44%"). The high band should say "annual commitment", or use the monthly-billed price.
5. **Claude Max subscription** (US$100/month per Tech B.2). It is the capacity the CA$0 build actually uses and is not allocated anywhere. This is a policy choice for Roozbeh, not a defect.
6. **MMS** (image texts: US$0.022 out plus up to US$0.0323 carrier fee for Bell) and Twilio's US$0.001 failed-message fee are not modelled. Both are small unless occasion or newsletter texts carry images.
7. **Board/PropTx VOW data fee for a new vendor feed.** Not researched. RealtyNinja's page says OREB data fee "None" for their widget, which may not carry over.
8. Wording, 02 §4 item 4: "moves ±CA$30" should be "−15 / +16 (a CA$30 swing)", per the sensitivity table.

## "Exists today" spot-checks (all found)

| Claim | Location found |
|---|---|
| Mailchimp sync read-only | `b0_agent_app.js:1206` comment "Nothing is written back to Mailchimp", `agMcSync :1218` |
| Lead key + first reply | `agLeadKeyLookup :885`, `agDraftFirstReply :893`, `/api/leads/in` endpoint `:1027` |
| Twilio inbound webhook + signature | `agSmsInbound :1060`, `agTwilioSignatureOk :1049` |
| SMS CASL gate | agSmsSend body: "consent is recorded as none, so NRG Agent won't text them (CASL)" |
| Number buy/attach | `agSmsAttach :1139`, `agSmsBuy :1154` |
| Upcoming occasions tool | tool def `:2310`, handler `:2464`, `agOccasions :2369` |
| Docs newsletter + checklist kinds | `b0_docs.js:10` AG_DOC_KINDS |
| Deals tables | `b0_deals.js` (`ag_deals` :2, :218), `ag_form_templates` schema `b0_agent_app.js:93` |
| US$2/day cap | `AG_CAPS ... day_usd: 2` `:2090`, enforced `:2627` |
| Sonnet between_tools | `b0_docs.js:554`, `b0_agent_app.js:12` |
| Resend sender | `agResend :710` |
| OIH occasion digest | `worker.js:6555 runOccasionDigestTick` |
| OIH Edit & Regenerate / CMA PDF | `worker.js:14800`, `:14577` |
| OIH VOW gate | `handleVowRegister :997`, `renderVowAccessPage :21838`; OIH lead forward to `app.nrgtech.ca/api/leads/in` at `:1568` |
| Max plan, extra usage off | `get_usage`: plan "Max", extraUsage.enabled false |
| Workers Paid | owner-confirmed only (memory `project_nrgtech_offer_2027`, 2026-11-03 "Workers Paid confirmed"); not read from the Cloudflare account |

## Commands run and key output

```
$ python3 -I 2026-11-23-andrade-cost-rollup.py      (cwd _team/reports)
| **Total** | **105.18** | **253.84** | **663.45** | **110.85** | **292.38** | **848.08** | **125.03** | **443.51** | **1309.65** |
| 2 | 102.35 | 234.57 | 571.13 | 117.28 |
SMS per agent CA$ (low/exp/high): 1.98 / 13.76 / 65.34
| **Total** | **729.63** | **1815.84** | **2875.34** |
EXIT 0

$ python3 -I 2026-11-23-andrade-ai-cost-model.py
| 3 | US$2.29 / CA$3.13 | US$12.97 / CA$17.77 | US$45.68 / CA$62.58 | CA$5.92 |
| 5 | US$3.53 / CA$4.84 | US$20.66 / CA$28.31 | US$70.94 / CA$97.18 | CA$5.66 |
| 10 | US$6.65 / CA$9.12 | US$39.89 / CA$54.65 | US$134.07 / CA$183.68 | CA$5.46 |
(sensitivity A2 swing 23.42 -> 1.56/pt; matches 02 §4)

$ (3c / 2b / phase re-sum)  3c sums 253.85 292.39 443.52 | 2b 18 594 2713 | phases 111-453, 192-904, 176-753, 115-603

$ scratch AI model with Sonnet cr=0.20
| 3 | ... CA$18.15 ... | 5 | ... CA$28.93 ... | 10 | ... CA$55.87 ...   (vs 17.77 / 28.31 / 54.65)

$ transcript usage, raw vs dedup (c5300c42)
c5300c42 raw lines 419 unique msg ids 166 out 1001827 cw 2960998 cr 175788385
ids with >1 line: 116 of 166 ; ids whose repeated lines carry identical usage: 116
c5300c42 dedup {'n': 165, 'out': 314884, 'cw': 1079022, 'cw5': 0, 'cw1h': 1079022, 'cr': 71090172, 'cost_split': 55.15}
8c081cbc dedup {'n': 282, 'cost_split': 120.42}
Nov 1-23 RAW 6265 lines US$2141 | DEDUP 2264 msgs US$591 (5m-write) / US$686 (actual TTL)

$ Twilio CA table cells (curl + parse)
['Carrier', 'SMS Outbound*', 'SMS Inbound*', 'MMS Outbound*', 'MMS Inbound*']
['Bell & Virgin', '$0.0087', '', '$0.0323', '']
['Rogers & Fido', '$0.0084', '', '$0.017', '']

$ SimplyRETS plan markup (curl + parse)
Basic ... <li><del>Closed listings</del></li>
Premium ... data-tooltip="Includes 2 years of closed data if available from your MLS."><strong>Closed</strong> listings*

$ scratch roll-up, SimplyRETS low=Premium + SEG_IN=0.0114
| 3 | 172.41 | 241.28 | 595.48 | ; | 5 | 177.23 | 271.45 | 734.80 | ; | 10 | 189.29 | 401.67 | 1083.09 |
```

Live vendor reads, 2026-11-23:

| Vendor | Result |
|---|---|
| Resend | Transactional Pro $20 / 50k; Marketing Free 1,000 contacts, $40 / 5,000, $80 / 10,000. Matches. |
| DocuSign Developer | Starter CA$66/mo or CA$792 annually, 40 envelopes. Matches; annual note in F6.4. |
| Deepgram | Nova-3 streaming $0.0048 mono, $0.0058 multi (both promo), Aura-2 $0.030 per 1k chars, $200 credit. Matches; promo note in F6.3. |
| Twilio number | Long code $1.15. Matches. |
| SimplyRETS | $49 / 99 / 199, $99 connection fee. Matches, except the Basic sold-data reading (F2). |
| Canva | HTTP 403 to both WebFetch and curl. Not verified. A secondary search snippet gives Business at CA$260 a year per person. |
| Anthropic pricing page | Read live. |

## Not verified

- Canva CAD prices (403). This is the client's own cost and is not in NRGTech's totals.
- Whether Twilio's empty SMS-inbound carrier cells mean "no fee". Twilio's CSV would confirm.
- Workers Paid on the NRGTech Cloudflare account. Only the owner's confirmation exists; I made no Cloudflare read.
- Twilio voice per-minute rates (not re-read). Canadian 10DLC/Persona rules (secondary sources only, as Research says).
- Which "session" unit Tech intended for the high method (F1 caveat).

## Test records / cleanup

None created. The scratch files are in the QA scratchpad only: modified script copies, fetched HTML, and usage-sum scripts.

## Re-check of the corrected version (2026-11-24)

Read-only. I re-checked the rewritten `02-cost-analysis.md`, the patched roll-up, Tech's recount and Research's Corrections section.

| # | Item | Result |
|---|---|---|
| 1 | F1–F6 resolved or carried | **Pass, with three small items left** (below). F1, F2, F3 and F4 are resolved. F6.1 (Market Analytics dropped) is verified: `marketBenchmark` is never referenced inside `runValuationEngine` (worker.js 14040–14298), only in the narrative prompt and the CMA. F6.2 is verified: Google's page gives Geocoding Essentials 10,000 free events, then US$5 per 1,000, and legacy Find Place 5,000 free, then US$17 per 1,000. F6.3, F6.4, F6.7 and F6.8 are resolved. Research's broader SimplyRETS strike list is confirmed from the live HTML. Basic strikes Closed, MultiFamily, Commercial, Farm/Lot/Land and Open Houses; Premium strikes only Open Houses. The CA$79 feed line in 02 §3d matches `_team/projects/nrgtech.md` ("Pro $128.99 ($49.99 + $79 SimplyRETS feed)"). |
| 2 | Tables match | **Pass.** The roll-up output equals 02 §1, §2a and §3a to the cent. The per-agent row is right, and so is the 2-agent reference (170 / 226 / 528). 3c sums to 241.72 / 272.17 / 403.08, within 0.01 of 3a. Phase rows sum exactly to 250 / 512 / 1,396. Every 2b row recomputes from 0.0190 × lines, 20.75 × sessions and 56.62 × sessions. The Opus row (132 / 273 / 641) matches Tech's per-day Opus rates. |
| 3 | Session-day rates | **Pass, close reproduction.** I applied Tech's rule (≥20 real messages and ≥10 code-touching tool calls a day, deduplicated, real TTL, subagents merged into their parent chat). It gives **20 build session-days across 13 chats: median US$20.72, P90 US$54.90, min US$5.54, max US$66.73**. Tech reports 19 days, median US$20.75, P90 US$56.62, and the same min and max. Dropping one day reproduces Tech's median. If subagent files are counted as separate "session files", the figures become 24 days, median US$18.98, P90 US$35.45. Tech's wording, "one session file", should say "one build chat including its subagents". |
| 4 | Nothing new is wrong | **Fail, one wording error.** 02 §1 says "Over half of every expected month is one fixed line: the MLS feed", and §4 item 1 says Premium "is over half of every expected month". The real share is 60 % at 2 agents and 56 % at 3, but **49.8 % at 5** (135.63 / 272.16) and **33.6 % at 10** (135.63 / 403.08). |

**Remaining fixes (none change a total):**
- 02 §1 and §4 item 1: replace "over half of every expected month" with "about half the expected month at 2–5 agents, a third at 10".
- 02 §7 again says "QA re-checked this corrected version; the result is logged in STATUS.md". STATUS.md line 71 still says "QA re-check requested". Log this result in STATUS.md before the file goes to Roozbeh.
- 02 §2b: the feature rows sum to 252 / 509 / 1,399 against totals of 250 / 512 / 1,396. Add Tech's note that rows are rounded individually.
- Carry-overs: F6.5 (the Claude Max subscription is not allocated) and F6.6 (MMS and Twilio's US$0.001 failed-message fee) are not mentioned in 02. Each needs one line, as excluded or not priced.

**Commands run (key output):**
```
$ python3 -I 2026-11-23-andrade-cost-rollup.py
| **Total** | **172.41** | **241.71** | **597.54** | **177.23** | **272.16** | **736.86** | **189.29** | **403.08** | **1085.15** |
| 2 | 170.00 | 226.48 | 527.88 | 113.24 |
| **Total** | **385.63** | **674.34** | **1558.34** |   EXIT 0
$ re-sum: 3c 241.72 272.17 403.08 | 2b rows 252 509 1399 | phases 250 512 1396 (from the 02 phase table)
$ session-days (subagents merged): 20 days, 13 chats, median US$20.72, P90 US$54.90, min 5.54, max 66.73
$ session-days (per file): 24 days, median US$18.98, P90 US$35.45
$ SimplyRETS <del>: Basic ['Closed listings','MultiFamily Listings','Commercial Listings','Farm, Lot, Land Listings','Open Houses'] Premium ['Open Houses']
```

No records created; nothing edited except this appended section.
