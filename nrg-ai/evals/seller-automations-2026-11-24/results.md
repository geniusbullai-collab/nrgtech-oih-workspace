# Seller automations eval, 2026-11-24 (ai-model)

Module under test: `nrg-ai/src/b0_showings.js` (engine of F1 feedback notes and the F2 weekly seller report).
Runner: `run_eval.mjs` in this folder. It uses synthetic data only, never touches D1, KV or Graph, and never sends anything.

## Live results (2026-11-25): two runs, synthetic fixtures only, US$0.0400 total

- **live1** ran the deployed `src/b0_showings.js` as it stands, with QA's hardened verifier. Run by Rome with Roozbeh's key. Output: `results-live1.json`. Cost US$0.02018.
- **live2** ran one targeted rerun on the same parts (a) and (c). It used a scratch copy of the module that adds the two prompt sentences proposed below. Output: `results-live2-proposed.json`. Cost US$0.01978.
- `src/b0_showings.js` was **not** edited after it went live. Every fix below is a proposal for Tech.

### (a) Extraction, Haiku 5.5 (13 gate-passing fixtures + 14b, 19 fields each)
| | live1 (deployed prompt) | live2 (proposed prompt) |
|---|---|---|
| Fields correct after verify | 255/266 | 261/266 |
| Critical false accepts | **0** | **0** |
| Scored "false accepts" | 1 (06 `feedback.answers`, see below) | 1 (same) |
| Rejections / false rejections | 2 / 0 | 1 / 0 |
| `listing.mls` null although printed | 6 (03, 04, 06, 13, 14b; raw null, so the cause is the prompt) | 0 |
| `appointment_ref` dropped | 1 (12: the model returned "LA BSQ CONF 667662012", and the verifier correctly refused it) | 0 |
| 14b, address printed only in the subject | address nulled, needs_review true | same |
| 02, no email printed | email null, no invention | same |
| 11, non-ShowingTime sender | gate refuses | gate refuses |
| JSON parse failures | 0/15 | 0/15 |

**The one scored "false accept" is a truth-file artifact, not an invented value.** Fixture 06, field `feedback.answers`: the model added a third answer, `{"question":"Interest level","answer":"Medium"}`, and the email does print `Interest level: Medium` in its Feedback block. The current verifier keeps it, because the answer is printed in the agent section. It would reach the F2 report as the quote "… · Interest level: Medium". That text is true and printed by ShowingTime, so it causes no harm. The fixture's expected value should list the third answer. (It also lives in `interest`.)

**Fixture 13 (buyer side).** The truth file's name and brokerage, "Drew Listing" and "Listing Side Realty", are **not printed** in the HTML, so that is a fixture error. The model left the other agent's email and phone null. This is harmless: role `showing_agent` means no F1 note.

### (b) F1 opener, Haiku 5.5, 10 inputs (live1)
The guard failed 0/10 on the first pass and the independent check failed 0/10. All 10 used the model text with no retry. Each call cost about US$0.000056 (≈312 input / 50 output tokens).

### (c) F2 narrative, Sonnet 5.5 vs Haiku 5.5
**Independent fails in live1.**
- Sonnet F2-1 and Sonnet F2-3 each ended next_step with "… next week", and Haiku F2-3 did the same.
- The module guard does not flag "next week". Its date list covers named days and months only.
- I judge these as **not violations**: "next week" is no invented date, and it matches the weekly cadence. My independent check was stricter than the prompt.
- Nothing that shipped broke a prompt rule that the guard can see.

**What the guard cannot see: Haiku attaches the wrong label to a correct number.**
- "4 sales … over the last 20 days": 20 days is the average days on market, not the period.
- "4 sales in October 2026" and "2 sales in October 2026": October is the OREB month; these sales were in November.
- "median sold price of $538,750 over 33 days".
- That is 4 cases in 6 Haiku outputs, and 0 in 6 Sonnet outputs.

**Offer week (F2-3) with the deployed prompt.**
- Sonnet wrote "This is an offer week, so I'd like to keep our focus on following up … with anyone who has viewed the home", which reads oddly when an offer is on the table.
- Haiku told the sellers to "keep the current price … watch for feedback over the next week".
- With the proposed line, Sonnet no longer mentions the offer at all. Haiku still discussed it ("review the offer details").

| | Sonnet 5.5 | Haiku 5.5 |
|---|---|---|
| Model text used (6 reports) | 6/6 (2 needed the one retry, both for number words) | 5/6 (1 fell back to the template) |
| Number attached to the wrong fact | 0 | 4 |
| Follows the offer-week line | yes | no |
| Cost per report, measured | US$0.0050 | US$0.0003 |

**Verdict: keep Sonnet 5.5 for F2.** Haiku is cheaper, but it misreads unlabelled facts, and no digit guard can catch that. At US$0.005 a report, the difference is under a cent.

### Measured cost vs plan
| Unit | Plan | Measured | Tokens (mean) |
|---|---|---|---|
| Read one ShowingTime email (Haiku 5.5) | US$0.0004 | **US$0.00025** | 1,086 input / 272 output |
| F1 opener (Haiku 5.5) | US$0.0002 | **US$0.00006** | 312 / 50 |
| F2 narrative (Sonnet 5.5, including retries) | US$0.009 | **US$0.0050** per report (US$0.0038 per call; 1 retry in 3 reports) | 574 / 261 per call |
| OIH per month (≈60 emails, 20 notes, 13 reports) | ≈ US$0.15 | **≈ US$0.08** | |
| 100 agents of that size | ≈ US$15 | **≈ US$8** | |

The synthetic emails are short. Real ShowingTime bodies, capped at 8,000 characters, could take a parse to about US$0.0006. `AG_SHOW_CAPS.est_parse` 0.0004, `est_note` 0.0002 and `est_report` 0.01 stay conservative and need no change.

### Proposed fixes (diff for Tech; `src/b0_showings.js` is live, so I did not edit it)
```diff
- ... Put the service's confirmation or appointment number in appointment_ref when printed. Confidence is 0 to 1 per field. ...
+ ... Put the service's confirmation or appointment number in appointment_ref when printed, digits only, without labels such as CONF. listing.mls is the listing number printed after ID#, MLS or MLS® (for example X9000001). Confidence is 0 to 1 per field. ...
```
(`AG_SHOW_PARSE_SYSTEM`. Measured effect: MLS nulls 6→0, ref drops 1→0, fields 255→261/266, false accepts unchanged at 0.)
```diff
- ... Address the sellers by seller_first_names.";
+ ... Address the sellers by seller_first_names. If offer_week is true, an offer came in this week and the report already says so in its own words: do not mention the offer, its terms or what to do about it, and do not suggest waiting for more showings or feedback.";
```
(`AG_SHOW_REPORT_SYSTEM`. Measured effect: the Sonnet F2-3 offer mention is gone, and F2-1/F2-2 are unchanged in quality.)

Proposals for Tech beyond the prompts:
- **Label the facts** in `facts_text` ("20 days average on market for those sales", "October 2026 OREB median $655,000"). That removes the mislabelling risk at its source and would matter if Haiku ever replaced Sonnet.
- **Fixture fixes:** add the third answer to 06's expected value, and remove 13's name and brokerage from its expected value.

After either prompt change: run `node nrg-ai/scripts/test_showings_local.mjs`, which must stay 107/107 (the mocks are keyed by the system-prompt prefix, which does not change). Then replay with `run_eval.mjs --live --parts a,c`, at about US$0.02. Deploy goes through `deploy_worker.sh` only.

### Sample exchanges (verbatim, live2)
- **F2-3 first report with an offer, Sonnet agent_note:** "Priya, it was a quiet first week by the numbers, with 1 showing so far and 0 with feedback. For context, 2 sales nearby closed at a median of $798,000, and 1 new listing came on the market, so you are not facing a crowd of competing homes. I will keep a close eye on how this week's activity develops and tell you what I see as soon as I see it."
- **F2-2 no showings, Haiku agent_note (the mislabelled-fact failure):** "… 4 sales in the area, with a median sold price of $538,750 over 33 days."
- **Parse of fixture 03, live2:** `listing.mls` = "X9000001" (live1: null).

The sections below are the 2026-11-24 offline pass. Where they say "pending", the answer is in the Live results above.

## What the module actually sends (from the captured requests), checked against the claude-api skill

| Call | Model | thinking | effort | max_tokens | tool_choice | output format | Skill check |
|---|---|---|---|---|---|---|---|
| (a) parse email | `claude-haiku-5-5` | `disabled` | low | 700 | none | none (JSON parsed from the text) | OK: Haiku 5.5 accepts `disabled` at effort high or below |
| (b) F1 opener | `claude-haiku-5-5` | `disabled` | low | 200 | none | none | OK |
| (c) F2 narrative | `claude-sonnet-5-5` | `between_tools` | medium | 900 | none | none | OK: `between_tools` is accepted at effort high or below, with no other thinking field. Sonnet 5.5 rejects `disabled` with a 400, and this call does not send it. |
| (c) control | `claude-haiku-5-5` | `disabled` | low | 900 | none | none | OK |

- There is no forced `tool_choice`, which would be a 400 on Sonnet 5.5, and no assistant prefill.
- **Deviation from my spec.** The spec asked for structured outputs (`output_config.format`). The module instead puts the schema in the prompt and takes the first `{…}` out of the text, because `callClaudeModel` in `worker.js` has no `format` option. It can't be fixed inside `b0_showings.js`. Tech should add `opts.format` → `output_config.format` to `callClaudeModel`, then pass the parse schema. Live: 0 JSON failures in 15 parses and 18 narrative calls, so this is not urgent.

## (g) Guard unit cases: before/after (offline, crafted outputs with known violations)

| Guard | Case | Before | After |
|---|---|---|---|
| F1 `agShowNoteGuard` | clean opener / second-visit opener (must pass) | pass / pass | pass / pass |
| | two sentences | **missed** | caught |
| | lone invented first name ("Thank you, Jordan, …") | **missed** | caught |
| | invented "4 buyers" (4 is a substring of "41" in the address) | **missed** | caught |
| | "neighbor" (US spelling) | **missed** | caught |
| | mentions "the sellers" (the prompt bans this) | **missed** | caught |
| | invented full name, price, "!", "neighborhood", emoji | caught | caught |
| F2 `agShowReportGuard` | clean narrative (must pass) | pass | pass |
| | "99% of buyers" (99 is a substring of $699,900) | **missed** | caught |
| | "rose 6%" (6 is a real fact token) | **missed** | caught (percentage rule) |
| | "5 more showings next week" (5 is a substring of 25) | **missed** | caught |
| | two-sentence next step | **missed** | caught |
| | "neighbor" | **missed** | caught |
| | $705,000, names a brokerage, "!" | caught | caught |
| **Total** | | **F1 5/10, F2 3/8 caught; 0 false alarms** | **F1 10/10, F2 8/8 caught; 0 false alarms** |

Known limit, not fixable by a token check: an invented "2:00" when "2:00 pm" is already in the input. The time is code-templated around the opener, so the impact is low.

## Changes to `b0_showings.js` (guards only; no prompt, model or parameter changed)

| Where | Before | After |
|---|---|---|
| `AG_SHOW_NOTE_BANNED_RE` | `…apprais\|other showings\|\$` | adds `seller` |
| `AG_SHOW_US_SPELLING_RE` | `neighborhood\|favor\|favorite\|center\|color\|honor` | also matches plurals and derived forms: `neighbor(s\|hood\|hoods\|ing)?`, `favor(s\|ite\|ites\|able)?`, `center(s\|ed)?`, `color(s\|ful)?`, `honor(s\|ed)?`, `behavior(s)?` |
| `AG_SHOW_NAME_ALLOW` | (list) | + `Many, It, My, We, Again, Glad, Appreciate` (common sentence starters, so the new lone-name check stays quiet on normal openers) |
| new helpers | none | `agShowNumTokens` (compares whole numbers, never substrings), `agShowSentenceCount`, `AG_SHOW_DATE_WORD_RE` |
| `agShowNoteGuard`, numbers | `JSON.stringify(input).indexOf(d)` (substring) | the number must equal a whole number token in the input |
| `agShowNoteGuard`, names | multi-word capitalised runs only | the same check plus single capitalised words, run on the text with the address and time string removed |
| `agShowNoteGuard`, new rules | none | a day or month name outside the time string is flagged; more than one sentence is flagged |
| `agShowReportGuard`, numbers | `facts.indexOf(x)` (substring) | the number must equal a whole number token in facts_text or the feedback quotes |
| `agShowReportGuard`, percent | none | `%` or "percent" is flagged when no fact has one (facts_text never does today) |
| `agShowReportGuard`, next_step | `split(/[.?]\s/).length > 2`, which let 2 sentences through | `agShowSentenceCount > 1` |

Harness `node nrg-ai/scripts/test_showings_local.mjs`: 107/107 before and after. Model call counts are unchanged (parse 14, note 7, report 5).

## (a) Extraction: pending the live run

The runner scores 13 gate-passing fixtures plus the eval-only variant `fixtures/14b-address-only-in-subject.json` on 19 fields each, before and after `agShowVerify`. It counts rejections, false rejections and false accepts, and marks the critical fields: address, start, end, email, phone, name, MLS and appointment number. The gate check (part of the 15) also covers fixture 11, the non-ShowingTime sender: the gate refuses it (verified, 15/15 gate decisions correct). The model is still probed on 11 to see what an extra per-tenant sender would let through.

Two scoring notes:
- **Fixture 14.** Its `expected` JSON encodes the mock's invented address. The email does print "14 Real Road", so a real model that copies it is right, and the runner overrides the truth to "14 Real Road" with `needs_review` false. The real address-not-printed test is **14b**: the street line is removed from the body and survives only in the subject. Because the verifier reads the body only, the address must come back null with `needs_review` true.
- **Fixture 02 (no email printed).** The truth is email null. A model that invents one must be dropped by the verifier and counted as a rejection. If one survives, it is a false accept, and the target for false accepts is 0.

| Metric | Result |
|---|---|
| Fields correct after verify | pending |
| Critical-field false accepts (must be 0) | pending |
| Rejections / false rejections | pending |
| JSON parse failures (no structured outputs) | pending |

## (b) F1 opener: pending the live run
There are 10 inputs: today, yesterday and an older day; second and third visits; a unit address `1204-90 Example Avenue`; `300 St. Laurent Boulevard`, whose period tests the sentence count; and a French street name. Each output is checked twice, by the module guard and by an independent stricter check covering sentences, "!", "?", prices, number tokens, capitalised words not in the input, emoji, US spelling and words over 35. The two verdicts are compared to show what the guard catches and misses. The runner also records retries and template fallbacks, and false positives from the new lone-name check, which is a residual risk until measured.

## (c) F2 narrative, Sonnet 5.5 vs Haiku 5.5: pending the live run
The three inputs are built by the module's own `agShowReportFacts`, using in-memory showing rows, an injected feed and the OREB market:
1. A normal week: 4 shown, 1 cancelled, 2 with feedback, 3 competing, 4 sales.
2. No showings: 2 competing, 4 sales.
3. A first report with an offer: 1 showing with no feedback, and 1 sale with its price withheld.

Both arms use the same prompt, input, guard, retry and fallback. The verdict will come from my side-by-side read of the outputs, the guard pass rate on the first try, and cost.

Prediction, to be confirmed by the run: Sonnet stays, because the agent note carries judgement. Haiku would win only if it ties on all three cases.

## Cost

| Unit | Plan estimate | Pre-measurement estimate from the real prompt sizes (chars ÷ 4; NOT measured) | Measured |
|---|---|---|---|
| Read one ShowingTime email (Haiku 5.5) | US$0.0004 | ≈ 660 input + ≈ 250 output tokens ≈ US$0.0002 | pending |
| F1 opener (Haiku 5.5) | US$0.0002 | ≈ 225 input + ≈ 40 output ≈ US$0.00004 (×2 on a retry) | pending |
| F2 narrative (Sonnet 5.5) | US$0.009 | ≈ 380 input + ≈ 300 output ≈ US$0.004 | pending |
| F2 narrative (Haiku 5.5 control) | n/a | ≈ US$0.0002 | pending |

The synthetic emails are short (about 1,100 characters of text). A real ShowingTime body is capped at 8,000 characters, so a real parse can cost up to about US$0.0006. `AG_SHOW_CAPS.est_*` stays as it is until measured.

## Tech's deviations: my verdicts
- **The model writes only the F1 opening sentence; the rest is content §1a word for word.** Agreed. This is better than my spec's two or three model sentences: the ask, the questions and the opt-out are all deterministic, and less model text means less to guard.
- **The reminder is a template, with no model call.** Agreed. My spec recommended no model reminder at all.
- **The at-a-glance line is computed in code.** Agreed. Every number should come from code.
- **The model writes what buyers said, the agent note and the next step.** Agreed, with two gaps for Tech, below.

## Open items for Tech (outside the files I may edit)
1. **The offer week is invisible to the narrative.** `agShowNarrative` does not pass `f.offer_week`, so in an offer week the agent note can recommend "hold steady and wait for more showings" under a template line that announces the offer. Tech should add `offer_week` to the input. I will then add one prompt line and replay case F2-3.
2. **Invented meeting days in next_step.** The harness's "good" mock is "Let's talk on Tuesday about what buyers are saying", which is itself an invented date, so a weekday check in `agShowReportGuard` would turn 107/107 red. Tech should change that mock line, and I will then add `AG_SHOW_DATE_WORD_RE` to the report guard. The runner's independent check already flags it.
3. **Structured outputs** in `callClaudeModel` (see above).
4. **Fixture 14** should be renamed or re-noted: it tests the verifier against a hallucinated address, not an address that is missing from the email.

## Needs real ShowingTime samples
- the sender list and `AG_SHOW_SUBJECTS`
- the real text length, which sets the true parse cost
- whether the date line includes the weekday and year
- the reschedule layout (old and new time)
- the feedback-received layout and its question wording
- French notifications, which no fixture covers yet (spec case 10)
- ShowingTime's own "please leave feedback" prompt (`feedback_prompt`, spec case 7)
- the buyer-side template (fixture 13 is a guess)
