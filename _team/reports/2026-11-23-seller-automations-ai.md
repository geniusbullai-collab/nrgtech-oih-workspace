# NRG Agent seller automations — AI design (F1 feedback request, F2 weekly seller report)

_AI Model → Rome, 2026-11-23. Chat 3 of the Narges-feedback programme (`_team/briefs/2026-11-23-narges-feedback/03-seller-automations.md`). Spec only: no code was changed, no model call was made, nothing was sent. Prices are from the `claude-api` skill price list (USD per million tokens), not from memory. Token counts are estimates from character counts (about 3.5 characters per token on the Haiku 5.5 / Sonnet 5.5 tokenizer); the first live replay of the fixture set replaces them with measured numbers._

## Outcome first

- **Model split:** Haiku 5.5 for everything that is extraction or a short fixed-fact email (ShowingTime parsing, the F1 feedback request); Sonnet 5.5 for the F2 seller-facing narrative only. Same policy as today (Haiku in the background, Sonnet where a client reads prose), and the same call settings the document engine already uses (Sonnet with `thinking: between_tools`, never disabled).
- **Everything a reader could check is computed in code, not written by the model:** showing times, addresses, agent names, counts, comps, market figures. The model receives those as strings and the output is rejected (and regenerated, then templated) if it contains a number, name or address that is not in its input.
- **Cost is immaterial at any scale we will see:** about US$0.0012 per showing end to end (two or three ShowingTime emails parsed plus one feedback email) and US$0.009 per weekly report with Sonnet (US$0.0005 with Haiku). For OIH (about 20 showings and 13 reports a month) that is roughly **US$0.15 a month**; for 100 agents of the same size, about **US$15 a month**. The caps need one change: background jobs must respect the US$2 per-agent daily ceiling that today only pauses chat.
- **No real ShowingTime samples exist yet.** The parser ships in shadow mode: it logs showings, and anything it cannot read becomes an "ask the agent" card. Section 1.8 lists which parts need a sample before they can be built.
- **Parsing is hybrid:** a deterministic sender/subject gate, then Haiku extraction into a strict JSON schema, then code verifies every extracted email, phone, time, address and MLS® number against the source text. A field that fails verification is null, never guessed; a showing with no verified recipient address produces a draft that asks Narges for the address instead of an email.
- **Autopilot stays off by default for both.** F1 sends on its own only per listing, only after Roozbeh approves it as a new exception to the "asks first" rule; F2 sends on its own only per seller. Both default to a drafted approval on Today, exactly like web-lead replies.
- **F2 depends on chat 1** for sold search that returns rows, stable area selection and distance; the exact functions and what they must return are in section 6. F2 should not be built until those land, and the showing log (F1) should: it has no feed dependency.

Cost table (per unit, USD; CAD at 1.37):

| Unit | Model | Input tokens | Output tokens | Cost / unit | Notes |
|---|---|---|---|---|---|
| Parse one ShowingTime email | Haiku 5.5, effort low, thinking disabled | ~2,400 (600 prompt + ~1,800 email text) | ~250 | **$0.00037** | 2–3 emails per showing (request, confirmation, feedback) |
| F1 feedback request email | Haiku 5.5, effort low | ~800 (450 prompt + 350 facts) | ~180 | **$0.00017** | worst case with one retry $0.00034 |
| F1 on Sonnet 5.5 (not recommended) | Sonnet 5.5 | ~800 | ~180 | $0.0034 | 20× for no measurable gain on a 90-word fixed-fact note |
| F2 weekly report narrative | **Sonnet 5.5, between_tools, effort medium** | ~2,400 (700 prompt + 1,700 facts) | ~450 | **$0.0093** | 1 listing, 5 showings, 6 competing, 6 sales |
| F2 on Haiku 5.5 (fallback / budget option) | Haiku 5.5 | ~2,400 | ~450 | $0.00047 | run both in the eval; keep Haiku if judged equal |
| F2 PDF + email HTML | none (document engine) | – | – | $0 | `agDocBytes` in the Worker |
| **Per showing, end to end** | | | | **≈ $0.0012** | 2.5 parses + 1 feedback email |
| **Per seller per week** | | | | **≈ $0.010** | report on Sonnet; add $0.0012 per showing that week |
| OIH per month (20 showings, 3 listings) | | | | **≈ $0.15 (CA$0.20)** | |
| 100 agents of that size per month | | | | **≈ $15** | well under the US$25/day platform watch line |

Prices used (skill list): Haiku 5.5 $0.10 in / $0.50 out / $0.125 cache write / $0.01 cache read (prompts ≤100K); Sonnet 5.5 $2.00 / $10.00 / $2.50 / $0.20. None of these prompts reaches the 512-token cacheable minimum with margin, so caching is not assumed in the figures (the F2 system prompt may qualify at ~700 tokens; a cache hit saves $0.0013 per report).

**Found while reading (for chat 1 or tech, one line):** `AG_PRICES["claude-sonnet-5-5"].cr` is 0.1 in `nrg-ai/src/b0_agent_app.js` (line 47) and in `evals/agent-cost-2026-11-03/cost_model.py`; the skill price list has Sonnet 5.5 cache reads at $0.20/MTok. The meter under-reports Sonnet cache reads by half (a few thousandths of a cent per routed turn). Haiku's row is right.

---

## 1. Recognising and parsing ShowingTime emails

### 1.1 Where it hooks in
`agMailSync` (`b0_agent_app.js` ~1705) already pulls new inbox mail every 5 minutes with `$select=id,subject,from,receivedDateTime,bodyPreview,conversationId,webLink,importance,hasAttachments`, and already has one special-case branch before triage: `agIsPortalLead(m)` → `agPortalLead` (fetches the full body with `$select=body`, has Haiku extract JSON, runs the lead pipeline). The ShowingTime path is a second branch of the same shape, checked **before** the portal check and before triage, so a ShowingTime email never reaches the generic triage (which would otherwise create "reply to this" to-dos for automated mail).

### 1.2 Stage 0 — deterministic gate (code, $0)
Data, not code, so it is tuned when the samples arrive:

```
AG_SHOWING_SENDERS  = /@(?:[a-z0-9.-]*\.)?(showingtime\.com|showingtimeplus\.com)$/i
AG_SHOWING_SUBJECTS = /\b(showing|appointment)\b.*\b(request|confirm|cancel|reschedul|feedback)|\bfeedback\b.*\b(request|received|submitted|left)\b/i
```

- Sender domain match alone is enough to capture (subject patterns only pre-classify). Until real samples arrive the gate is sender-only, so nothing from ShowingTime is missed while the subject list is empty.
- The gate also records `conversationId` and any appointment/confirmation number found by regex in the preview, for idempotency (1.6).
- Other showing or lockbox services (for example BrokerBay or lockbox notices, if an Ottawa brokerage uses them) are out of scope for v1. The gate is a list, so adding one is a new row, not a rewrite.

### 1.3 Stage 1 — full body (code)
Fetch `/me/messages/{id}?$select=body,toRecipients,internetMessageHeaders` (same Graph call `agPortalLead` makes). Keep two forms: the HTML (for `mailto:` and `tel:` hrefs, the feedback-form link and a listing link that often carries the MLS® number) and the text (HTML stripped the way `agPortalLead` does, clipped to 8,000 characters). The extractor sees the text plus a short list of hrefs; the verifier uses both.

### 1.4 Stage 2 — extraction (Haiku 5.5, strict schema)
**Recommendation: hybrid.** Regex-only is brittle with zero samples and ShowingTime renders five different templates (request, confirmation, cancellation, reschedule, feedback) that change with product updates; model-only cannot guarantee it never invents an address. So: the model proposes, code verifies (1.5). Once the 2–3 real samples arrive, each exact template gets a deterministic parser as the fast path (free, instant) and the model stays as the fallback for layouts the parsers do not recognise. The fixtures from the samples become the regression set for both paths.

Model: `claude-haiku-5-5`, `effort: "low"`, `thinking: {type: "disabled"}` (accepted at effort ≤ high), `max_tokens: 600`. Use **structured outputs** (`output_config.format` with the JSON schema below) so the reply is schema-valid by construction; `callClaudeModel` needs an `opts.format` that merges into `output_config` next to `effort` (a five-line wrapper change; tech confirms the exact field shape against the skill's `shared/tool-use-concepts.md` before coding, never from memory). No prefill, no forced `tool_choice`.

Schema (every field nullable except `event_type` and `confidence`):

```json
{
  "event_type": "requested | confirmed | cancelled | rescheduled | feedback_received | feedback_prompt | other",
  "role": "listing_agent | showing_agent | unknown",
  "listing": { "address": "string as printed", "unit": "string|null", "city": "string|null", "mls": "string|null" },
  "showing": { "start_local": "YYYY-MM-DDTHH:MM", "end_local": "YYYY-MM-DDTHH:MM|null", "previous_start_local": "YYYY-MM-DDTHH:MM|null" },
  "showing_agent": { "name": "string|null", "brokerage": "string|null", "email": "string|null", "phone": "string|null" },
  "appointment_ref": "string|null",
  "feedback": { "answers": [ { "question": "string", "answer": "string" } ], "free_text": "string|null", "interest": "high|medium|low|none|null" },
  "confidence": { "address": 0.0, "time": 0.0, "agent": 0.0 },
  "language": "en | fr | other"
}
```

System prompt (final wording for tech to paste):

> You read one automated email from a showing-scheduling service (ShowingTime) sent to a Canadian real estate agent. Fill the JSON schema from the email text only. Copy the address, names, brokerage, email and phone exactly as printed; when a value is not printed, use null. Never infer an email address from a name or a website. Times are local to the listing (America/Toronto): write them as YYYY-MM-DDTHH:MM with the date resolved from the email's own date line, never from today. `role` is listing_agent when the email tells the recipient that someone wants to show, has shown or gave feedback on THEIR listing; showing_agent when the recipient is the one who booked the showing. `feedback_prompt` is the service's own reminder asking the recipient to leave feedback (no answers inside). Put the service's confirmation or appointment number in appointment_ref when printed. Confidence is 0 to 1 per field. No commentary.

Input: `From:`, `Subject:`, `Received:` (ISO, for the date line), the stripped text, then `Links:` (href list). About 2,400 input tokens for a typical 5,000-character notification; output about 250.

### 1.5 Verification (code; the real guard)
A field survives only if it is literally in the source:

| Field | Check | On failure |
|---|---|---|
| `showing_agent.email` | exact, case-insensitive substring of text **or** a `mailto:` href | null → `needs_recipient` (1.7); **never guessed, never searched for on the web** |
| `showing_agent.phone` | its 10 digits appear as a digit run in the text or a `tel:` href | null |
| `listing.address` | whitespace-normalised substring of the text | row `needs_review` |
| `listing.mls` | matches `/^[A-Z]\d{7,8}$/` (OREB X-numbers) or `/^\d{7,8}$/` and appears in text or a link | null (address is the key; MLS® is resolved later from the feed by address) |
| `start_local` | the hour/minute tokens and the day tokens appear in the text (the model may have normalised "2:00 PM" → 14:00; the check accepts either rendering) | row `needs_review` |
| `showing_agent.name` | appears in text; each word capitalised | null |
| `role` | if `other` or `showing_agent` → stored, no F1 | — |
| `event_type` | enum | `other` → stored, no F1 |

Conversion to UTC happens in code with the existing `agTzOffset(date)` (`AG_TZ = America/Toronto`); the model never does arithmetic.

### 1.6 Idempotency and state machine (code)
Table `ag_showings` (tech designs the final DDL; the fields F1/F2 need): `id, user_id, client_id (seller), listing_address, listing_mls, start_at (UTC), end_at, showing_agent_name, showing_agent_brokerage, showing_agent_email, showing_agent_phone, status (requested|confirmed|cancelled|done), source (showingtime|manual), appointment_ref, feedback_json, feedback_at, feedback_request_approval_id, feedback_due_at, mail_ids (JSON), created_at, updated_at`. Plus `ag_showing_agents (user_id, email, name, brokerage, opted_out_at, last_seen_at)` so a buyer's agent is recognised the second time and an opt-out is honoured.

Matching an incoming event to a showing: `appointment_ref` when present, else `(listing_address, start_at)` exact, else for `rescheduled` `(listing_address, previous_start_local)`. Rules: `requested` creates `requested`; `confirmed` creates or upgrades; `cancelled` sets `cancelled` and clears `feedback_due_at` (a waiting F1 draft is dismissed with a Today line "showing cancelled"); `rescheduled` moves `start_at` and recomputes the due time; `feedback_received` stores `feedback_json`, marks `done`, dismisses any waiting F1 draft, pushes "Feedback in for 251 Tofino Private"; `feedback_prompt` is logged only. Every event appends its Graph message id to `mail_ids` so a re-sync never double-processes.

`feedback_due_at = COALESCE(end_at, start_at + 30 min) + 2 h`; if that lands between 21:00 and 08:00 Toronto it is held to 08:00 (an email at 23:40 reads as a robot). The 5-minute cron picks `status='confirmed' AND feedback_due_at <= now AND feedback_request_approval_id IS NULL` and runs F1.

### 1.7 Parse failure and the "no email" case
- Verification failure on address or time → `ag_showings.status='needs_review'`, a Today card "A ShowingTime email I couldn't read fully — tap to fill in the time or address" that opens chat with an app note carrying the raw fields; `record_showing` (section 4) completes it. No model retry loop beyond one second attempt with the verifier's complaint appended (same pattern as `b0_brand.js` line 272).
- Verified showing but no email address → the showing is logged, F1 still drafts the note, the approval row has `to_addr = NULL`, and the card says "Add Jordan Lee's email to send" (`agApprovalSend` already refuses placeholders; a null recipient is the same branch). Lookups allowed before asking: `ag_showing_agents` (seen before), `ag_clients` by exact name + brokerage, FUB import by exact name. Nothing else. Whether ShowingTime notifications print the buyer agent's email at all is **unknown until a sample arrives** (1.8). If the common case turns out to be phone-only, F1 gets a text variant (Twilio is connected for OIH) with the same guards.
- Claude API error → `pending: true, tries` on the `ag_mail` row, retried up to 3 times like triage.

### 1.8 No real samples yet: what can be built now, what waits
Roozbeh has **no real ShowingTime emails yet** (confirmed 2026-11-24). Nothing in this design assumes a template. It is built so that samples tune it later and nothing has to be redesigned:
- **Allow-list as data:** `AG_SHOWING_SENDERS` (domains) and `AG_SHOWING_SUBJECTS` (patterns) are constants, plus per-tenant extra senders in the tenant's settings, so an Ottawa brokerage that relays ShowingTime from its own domain is one row. Until samples arrive, the gate is **sender domain only**, and every captured email is kept (`ag_mail` row + raw body hash), so a later parser can re-read the first weeks' mail.
- **The schema is the contract:** the extraction schema (1.4) and the verifier (1.5) are independent of layout. A deterministic per-template parser added later must produce the same JSON and pass the same verifier.
- **"Could not read, ask the agent" path:** any captured email whose address or time fails verification (or whose `event_type` is `other`) becomes `needs_review` with a Today card: *"A ShowingTime email I couldn't read fully: 'Showing confirmed – 251 Tofino…'. Tap to tell me the time and address."* Tapping opens chat with the email's id in an app note, and `record_showing` completes it. A missing showing-agent email goes the same way ("Add Jordan Lee's email to send"). The system never guesses.
- **Shadow mode first:** for the first 2 weeks after deploy the pipeline parses and logs showings, but F1 makes **no drafts**, only a daily line in the evening wrap ("I read 3 ShowingTime emails today: 2 showings logged, 1 I couldn't read"). Narges's taps on the review cards are the labelled data.

| Part | Buildable now (synthetic fixtures) | Needs a real sample first |
|---|---|---|
| Sender-domain gate, `ag_mail` capture, idempotency by Graph id | yes | confirming the actual sending domain(s) (showingtime.com vs a relay); the list can ship with a guess plus the per-tenant override |
| Subject pre-classification (`AG_SHOWING_SUBJECTS`) | stub only (empty = sender-only) | **yes**: the real subject lines per event type |
| Haiku extraction + strict schema + verifier | yes | no (tuning the prompt's event-type wording improves with samples) |
| `needs_review` card + `record_showing` / `log_showing_feedback` tools | yes | no |
| Showing state machine (requested/confirmed/cancelled/rescheduled) | yes | matching key: **whether an appointment or confirmation number is printed** (otherwise address + time only) |
| Deterministic per-template fast-path parsers | no | **yes**, one per template seen |
| F1 drafting as email | yes (draft-only) | **whether the confirmation prints the showing agent's email**; if not, F1 is mostly the text variant or a "needs address" card |
| `feedback_link` sentence in F1 | no | **yes**: whether the email carries a feedback-form link the listing agent may share |
| Parsing `feedback_received` answers | generic Q&A extraction only | **yes**: the real question set (interest level, price opinion, etc.) to map `interest` reliably |
| 48 h reminder card | yes | whether ShowingTime already reminds the showing agent itself (affects tone only) |
| F2 weekly report | yes for the showings section from manual + parsed rows; feed sections wait on chat 1 (section 6) | no |

On arrival: redact names, emails and phones to fixture values, save as `nrg-ai/evals/showings-2026-11/emails/real-0N.json` with `expected.json`, fill `AG_SHOWING_SUBJECTS`, write the per-template fast paths, re-run the replay (section 5) and publish the before/after table. Then end shadow mode.

---

## 2. F1 — the feedback request email

### 2.1 Inputs (one JSON object built in code)
```json
{
  "agent": { "first_name": "Narges" },
  "listing": { "address": "251 Tofino Private, Ottawa", "short": "3-bedroom townhouse", "listed_days_ago": 12 },
  "showing": { "when_text": "on Tuesday 24 November at 2:00 pm", "ended_text": "2:30 pm" },
  "to": { "first_name": "Jordan", "full_name": "Jordan Lee", "brokerage": "Example Realty Ltd." },
  "history": { "showings_by_this_agent_on_this_listing": 1, "earlier_showing_dates": [], "gave_feedback_before": null },
  "feedback_link": "https://... (ShowingTime form link when the email had one, else null)",
  "rules": "see 2.3"
}
```
No list price, no seller name, no days-on-market framing beyond `listed_days_ago`, no other agents' feedback: the model cannot leak what it does not have. The agent's signature block is appended by `agMailHtml` on send (the system prompt already tells the chat model not to write contact details; the F1 prompt says the same).

### 2.2 What is deterministic
- **Subject** is built by code: `Feedback on 251 Tofino Private – Tue 2:00 pm showing`. The model does not write it.
- **Address and time** appear in the body only as the exact strings `listing.address` and `showing.when_text`; the verifier requires both as substrings.
- **Greeting** `Hi Jordan,` and **sign-off** first name are code-templated around the model's two or three sentences, so the recipient name can never be wrong.
- **Footer** (CASL hygiene for a B2B message that is probably exempt but should still identify and offer an out): one line, code-added: `If you'd rather not get these notes from me, reply "no more" and I'll stop.` A reply containing that phrase sets `ag_showing_agents.opted_out_at` through the existing triage (`next_step` detection) and F1 skips that agent thereafter.

### 2.3 Prompt (Haiku 5.5, effort low, thinking disabled, max_tokens 300)
> You write two or three sentences, the middle of a short email from {first_name}, a Canadian real estate agent, to another agent who showed {first_name}'s listing earlier today. The greeting and sign-off are added by the app: write only the body sentences, plain text, no subject, no greeting, no name at the end. Purpose: thank them for showing {listing.address} {showing.when_text} and ask ONE thing: whether their clients had any feedback. Mention the home only as given in `listing.short`. Rules: at most 70 words; at most one question mark; no exclamation marks; no emoji; no mention of price, offers, value, motivation, other showings or the sellers; nothing about the market; never add facts, names, dates or numbers that are not in the input; Canadian spelling (neighbourhood, favour). If `history.showings_by_this_agent_on_this_listing` is greater than 1, acknowledge it is their second visit in one short clause. If `feedback_link` is present, end with one short sentence saying the ShowingTime form works too; otherwise do not mention a form. Reply with JSON only: {"body": "..."}.

### 2.4 Output guards (code; retry once with the violation named, then fall back to the template)
1. `listing.address` and `showing.when_text` present verbatim.
2. Every digit run in the body appears in the input JSON (catches invented dates, prices, unit numbers).
3. Every capitalised token pair (a probable name) appears in the input or in a small allow-list (`ShowingTime`, `Ottawa`, days and months).
4. At most one `?`, zero `!`, no characters in the emoji ranges, ≤ 70 words, no `$`, none of `price|offer|value|worth|motivat|reduc|apprais|other showings`.
5. Canadian-spelling denylist (`neighborhood|favor|center|color`).

Template fallback (also the "AI unavailable" path), filled by code:
> Thanks for showing {address} {when_text}. If your clients shared any thoughts on the home, I'd be grateful to hear them. {form_line}

### 2.5 Variants
- **First ask (default):** above.
- **Second visit:** same prompt; the history clause produces "Thanks for bringing your clients back to…".
- **Reminder after 48 h: recommend NO automatic second email.** ShowingTime may already remind the showing agent itself (to confirm on a sample), a second note from the listing agent reads as pressure and breaks the one-ask rule, and agent-to-agent goodwill matters more than one data point. Instead: 48 h after the first send with no feedback, a Today line "No feedback yet from Jordan Lee on 251 Tofino — want me to draft a short nudge?" (one tap drafts, never sends). Per-listing setting `feedback_reminder: off|card` default `card`; an `auto` reminder is not offered.
- **Phone-only recipient:** text variant, 240 characters, same guards minus the form line, only when Twilio is connected and the number was verified from the email.

### 2.6 Autopilot
Default `draft`: approval row of kind `email`, `lead_source = 'showing_feedback'`, context "Showing of 251 Tofino Private by Jordan Lee (Example Realty) Tue 2:00 pm"; Today card with Send / Edit by chat / Dismiss, exactly the web-lead flow. `auto` is a **new exception** to the autopilot rule ("asks first except the first reply to a new web lead after 9 pm") and must be approved by Roozbeh before it exists; when approved it is per listing (section 4 tool), owner-only, and sends only when all guards passed, the recipient email came from the ShowingTime email itself or a previously sent-and-not-bounced address, the agent is not opted out, and the user's daily AI spend is under the cap.

---

## 3. F2 — the weekly seller report

### 3.1 Computed in code (nothing here is written by a model)
| Section | Source | Computation |
|---|---|---|
| Showings this week | `ag_showings` for the listing, `start_at` in the Monday-to-Sunday window (Toronto), status ≠ cancelled | count, per-showing date/time, brokerage (buyer-agent names optional, default brokerage only), feedback verbatim (ShowingTime answers or manual), cumulative total since listing, cancelled count |
| Listing facts | the seller record (`ag_seller_reports`) refreshed weekly from the feed by MLS® number (chat 1 helper, 6.1 f) | list price, DOM, status, price changes |
| New competing listings | `agFeedSearch({status:"active", area, type, min_beds: beds-1, min_price: 0.85×list, max_price: 1.15×list, days: 7, sort:"newest", max_results: 10})` | address, list price, beds/baths, listed date, MLS®, link; same area key as the sales query |
| Recent sales nearby | `agFeedSearch({status:"sold", …same band…, max_results: 10})` **after chat 1's fix** (section 6) | address, sold price (or "price withheld"), sold date, DOM, beds; medians |
| Price position | code | list price vs median active asking, vs median sold; sold-to-list ratio |
| Market figures | OIH `market_update:current` (OREB monthly) through a keyed bridge for tenant 1; `ag_market_updates` table for other tenants (section 7, Q3) | month label, avg/median price, sales, new listings, months of inventory, median DOM, benchmark for the listing's type |
| Flags | code | `no_showings_week`, `first_week`, `feedback_missing_count`, `price_change_this_week`, `status_changed` (Pending/Closed → the report stops and says so) |

All numbers are pre-formatted as strings in `facts_text` so the model copies rather than computes ("4 showings", "$699,900", "25.5 days").

### 3.2 The structured input object the model receives
```json
{
  "week": { "label": "16–22 November 2026", "is_first_week": false, "week_number_since_listing": 3 },
  "seller": { "first_names": "Amir and Leila" },
  "agent": { "first_name": "Narges" },
  "listing": { "address": "251 Tofino Private", "type": "townhouse", "beds": 3, "list_price_text": "$699,900", "days_on_market_text": "19 days", "status": "Active", "price_change_this_week": null },
  "showings": {
    "count_text": "4 showings", "cumulative_text": "11 showings since listing", "cancelled_text": "1 cancelled",
    "items": [
      { "when_text": "Tue 17 Nov, 2:00 pm", "brokerage": "Example Realty Ltd.", "feedback": "Loved the kitchen; backyard felt small for their dog.", "interest": "medium" },
      { "when_text": "Thu 19 Nov, 6:30 pm", "brokerage": "Sample Homes Inc.", "feedback": null, "interest": null }
    ],
    "feedback_received_text": "feedback on 2 of 4 showings"
  },
  "competition": { "count_text": "6 new listings nearby this week", "median_ask_text": "$714,500",
    "items": [ { "address": "12 Example Way", "list_price_text": "$724,900", "beds": 3, "listed_text": "19 Nov" } ] },
  "sales": { "count_text": "6 sales nearby in the last 30 days", "median_sold_text": "$686,000", "sold_to_list_text": "98.1%", "median_dom_text": "21 days",
    "items": [ { "address": "40 Sample Crescent", "sold_price_text": "$690,000", "sold_text": "14 Nov", "dom_text": "17 days", "beds": 3 } ] },
  "price_position": { "vs_active_median_text": "2.0% below the median asking price of similar homes", "vs_sold_median_text": "2.0% above the median recent sale" },
  "market": { "month": "October 2026", "source": "OREB", "lines": ["Average sale price $678,512, down 4.5% from a year ago", "4.4 months of inventory", "Median 25.5 days on market", "Townhouse benchmark $539,800"] },
  "flags": { "no_showings_week": false, "feedback_missing_count": 2 },
  "facts_text": [ "4 showings", "11 showings since listing", "1 cancelled", "feedback on 2 of 4 showings", "$699,900", "19 days", "6 new listings nearby this week", "$714,500", "6 sales nearby in the last 30 days", "$686,000", "98.1%", "21 days", "2.0%", "October 2026", "$678,512", "4.5%", "4.4 months", "25.5 days", "$539,800" ],
  "suggestion_menu": ["hold_steady", "price_conversation", "photo_or_staging_refresh", "address_feedback_theme", "open_house", "showing_access", "wait_for_feedback"]
}
```
Estimated size for 5 showings / 6 competing / 6 sales: about 1,700 tokens; with the system prompt about 2,400 input tokens.

### 3.3 Prompt (Sonnet 5.5, `thinking: {type: "between_tools"}`, effort medium, max_tokens 900; fallback Haiku 5.5 effort low)
> You write the narrative parts of a weekly update that {agent.first_name}, a Canadian real estate agent, sends to the sellers of {listing.address}. The tables, counts, prices and market figures are already in the report; your job is the human reading of them. Reply with JSON only: {"subject": a plain subject line naming the address and the week, "opening": one paragraph of 2–4 sentences on how the week went (showings, feedback themes in the sellers' interest, honestly, no spin), "meaning": one paragraph of 2–4 sentences on what the competition, the recent sales and the market figures mean for this listing right now, "suggestions": [1 to 3 items {"code": one of suggestion_menu, "text": one or two sentences}], "closing": one short warm sentence inviting a call}. Rules: use only the numbers in facts_text, copied exactly as written, and never introduce any other number, percentage, price or date; quote feedback only as given; never name the buyer agents or their clients; never recommend a specific price or price change (price_conversation means suggesting a conversation, not a figure); never use "appraisal", "guaranteed", "cash back" or exclamation marks; no emoji; Canadian spelling and CAD; plain, warm, specific, no hype. If flags.no_showings_week is true, say so plainly in the opening and draw on the competition and market facts for the meaning paragraph; do not invent reasons. If week.is_first_week is true, the opening starts by saying this is the first of the weekly updates and what each one will contain. Address the sellers by seller.first_names.

### 3.4 Output guards (code; one retry with the violation named, then the deterministic fallback narrative)
1. Every digit run in the four text fields appears inside some `facts_text` entry (so "4" from "4 showings" passes; "$705,000" fails).
2. Forbidden words and `!`; no emoji; `suggestions[].code ∈ suggestion_menu`; 1–3 suggestions; each text ≤ 60 words; subject contains the address.
3. No buyer-agent name from `ag_showings` appears (checked against the stored names).
4. `stop_reason: "refusal"` or truncation → fallback (Sonnet 5.5 has no server-side fallback with `between_tools`; the wrapper's three retries cover 429/5xx only).

Deterministic fallback narrative (code-filled, same as the CMA's pattern): "This week brought {count_text} ({feedback_received_text}). Nearby, {competition.count_text} and {sales.count_text}; the median recent sale was {median_sold_text} against your asking price of {list_price_text}. {market line 1}." plus one suggestion `wait_for_feedback` or `hold_steady`.

### 3.5 Output: email + PDF
- **Email HTML** (code): short greeting, the `opening`, a 4-tile strip (showings / feedback received / new competing / recent sales), the showings table with feedback, the `meaning`, suggestions as a short list, `closing`, the agent's signature block (added by `agMailHtml`), and a one-line source note ("Market figures: OREB, October 2026; listings and sales from the MLS® feed as of Monday 7:00 am").
- **PDF** through the document engine: a `spec` with sections *At a glance* (kpis), *Showings and feedback* (table), *New competing listings* (table), *Recent sales nearby* (table + bar), *Market snapshot* (kpis + lines), *What this means* (p), *Suggested next steps* (bullets), *Notes* (note: sources, "listings and sales as reported to the board", MLS® trademark line). `agDocStore` as kind `report`, attached to the approval through the existing `attach: [{doc: id}]` path (≤ 3 MB; a report without photos is ~60 KB). The email is readable without the PDF; the PDF exists because Narges asked for one and sellers forward it.
- **Variants:** *no-showings week* (tiles show 0, the showings table is replaced by one sentence, suggestion menu restricted to `hold_steady | price_conversation | photo_or_staging_refresh | showing_access`), *first week* (adds "what you'll get every Monday" paragraph and cumulative = weekly), *status changed* (Pending/Closed/Expired: one closing email "the weekly updates stop here", no tables), *feed unavailable* (showings section still goes out; competition/sales sections say "the MLS® feed was not reachable this morning; I'll include them next week"; the model prompt gets `competition: null`).

### 3.6 Schedule and delivery
Monday 07:00 Toronto in the 5-minute cron (before the 07:30 brief, so the brief can say "3 seller reports waiting for your tap"), per row in `ag_seller_reports (user_id, client_id, listing_address, listing_mls, area_key, type, beds, list_price, send_mode draft|auto, weekday, time, last_sent_week, paused_at)`. `draft` (default) → approval kind `report` with the PDF attached, Today card "Weekly report for Amir and Leila – 251 Tofino: 4 showings · Preview · Send · Edit by chat". `auto` → `agApprovalSend(auto=true)` only when the guards passed and the seller's consent is `express` or `implied` (they are a client under contract: implied at minimum).

### 3.7 Model choice, decided
Sonnet 5.5 for the narrative: a seller reads it, it carries judgement ("what this means"), and the cost difference (US$0.0088 per report) is invisible even at 100 agents. Haiku 5.5 is the eval control and the fallback; if the replay (section 5) shows Haiku equal on the three report inputs by the content reviewer's read, switch and keep Sonnet for the `better` retry only.

---

## 4. Chat tools to add (style of the existing `AG_TOOLS` entries)

| Tool | Parameters | Description (verbatim for the tool definition) |
|---|---|---|
| `my_listings` | `{ status?: "active|all" }` | "The agent's own listings: from the MLS® feed by their agent id when it is set, plus listings saved for seller clients. Use it to answer which homes they have listed and before any showing or report question." |
| `list_showings` | `{ address?: string, mls?: string, client_name?: string, days?: integer (default 14), include_feedback?: boolean }` | "Showings on the agent's listings that NRG Agent knows about (from ShowingTime emails in Outlook and ones recorded by hand): when, which brokerage, feedback received, and whether a feedback request went out. Use it for any question about showings or feedback on a listing." |
| `record_showing` | `{ address: string, date: "YYYY-MM-DD", time: "HH:MM", end_time?: "HH:MM", agent_name?: string, agent_brokerage?: string, agent_email?: string, agent_phone?: string, feedback?: string, interest?: "high|medium|low|none" }` | "Record a showing that did not come through ShowingTime (lockbox call, open house visitor's agent, a showing the agent mentions). Matched to an existing showing by address and start time, so saying it twice never doubles it. Never invent an email address: leave it out unless the agent gives it." |
| `log_showing_feedback` | `{ address: string, date?: "YYYY-MM-DD", agent_name?: string, feedback: string, interest?: "high|medium|low|none", how?: "phone|email|text|in person" }` | "Save feedback the agent received about a showing on their listing (a call from the buyer's agent, a text, a conversation). Attaches it to the matching showing; the weekly seller report quotes it." |
| `feedback_requests` | `{ address: string, mode: "off|draft|auto", reminder?: "off|card" }` | "Per listing: whether NRG Agent prepares the two-hour feedback request to the showing agent as a draft for the agent's tap (draft, the default), sends it itself (auto; owner only, needs the owner's explicit go) or does nothing (off). reminder=card shows a Today prompt when no feedback arrived after 48 hours." |
| `seller_report_settings` | `{ client_name: string, address: string, action: "start|pause|resume|stop", mode?: "draft|auto", weekday?: "monday|…", time?: "HH:MM" }` | "Turn the weekly seller report on or off for one seller client and one listing, and choose draft (the agent taps Send each week, the default) or auto (owner only). Default Monday 07:00." |
| `preview_seller_report` | `{ client_name?: string, address: string, week?: "this|last" }` | "Build this seller's weekly report now (showings, feedback, new competing listings, recent sales, market snapshot) as an email draft with the PDF attached, for the agent to read or send. Takes about a minute; never promise the report before calling this." |

System-prompt additions (two lines in `agSystemPrompt`, under the Outlook block): "SHOWINGS: when Outlook is connected, ShowingTime emails are read on their own; each confirmed showing on the agent's listing gets a feedback request drafted two hours after it ends (sent only when the agent tapped Send, unless they turned auto on for that listing with feedback_requests). list_showings answers showing and feedback questions; record_showing and log_showing_feedback save what the agent tells you. SELLER REPORTS: preview_seller_report builds one now; seller_report_settings turns the Monday report on or off per seller." Plus a `showings` card type (list) and the existing `draft` / `document` cards.

---

## 5. Guardrails and evals

### 5.1 Testing without real emails
- **Fixtures** in `nrg-ai/evals/showings-2026-11/`: `emails/NN-<case>.json` = a Graph message object (`id, subject, from, receivedDateTime, bodyPreview, body.content` HTML) + `expected.json` per case. Ten synthetic cases now, real redacted samples added as `real-0N` when they arrive:
  1. confirmation, classic layout, agent email present
  2. confirmation, second layout (table-based), phone only, no email → `needs_recipient`
  3. request (not yet confirmed) → logged `requested`, no F1
  4. cancellation of case 1 → status cancelled, draft dismissed
  5. reschedule (old and new time in one email) → start moved, due time recomputed
  6. feedback received with three Q&A answers → stored, F1 skipped
  7. ShowingTime's own "please leave feedback" prompt → `feedback_prompt`, nothing else
  8. a showing where Narges is the **buyer's** agent (her booking confirmed) → `role: showing_agent`, no F1
  9. a brokerage email with "showing" in the subject from a non-ShowingTime domain → gate rejects (negative control)
  10. French-language notification (Gatineau agent) → parsed or `needs_review`; F1 stays English
- **Pipeline test** `scripts/test_showings_local.mjs` against the local server (`nrg-agent-local` :8791): the mocked Graph inbox serves the fixtures, the mocked Anthropic endpoint returns `expected.json` when it sees the fixture marker (same mechanism `a2_local_server.mjs` uses today), and the test asserts the `ag_showings` rows, UTC conversion, dedupe on re-sync, F1 approval rows (and their `to_addr`), and that no `agGraph … sendMail` call happened. Target: ~30 checks, green before any deploy.
- **Live replay** `evals/showings-2026-11/replay.py --live` (pattern of `chat_probe.py`): runs the real Haiku extractor on the 10 (+ real) emails, diff against `expected.json`, prints a per-field accuracy table and the measured tokens/cost. Cost of a full replay: under US$0.01. Before/after table is mandatory for every prompt or pattern change (the team rule).

### 5.2 F1 eval (10 cases → 10 emails)
Automated: guards 1–5 of §2.4 as assertions, plus length, one `?`, sign-off absent (code adds it), Canadian spelling. Human: content reads the 10 bodies in OIH's voice and marks pass/edit. Both models run (Haiku low, Sonnet low) and the table shows guard failures, retries, words, cost; Haiku ships unless it fails a guard more than once in 10.

### 5.3 F2 eval (3 inputs)
Inputs: (a) the §3.2 object; (b) zero showings, 2 competing, 4 sales; (c) first week, 1 showing with no feedback, one sale with price withheld. Checks: digit-subset guard, forbidden words, suggestion codes, lengths, subject contains address, no buyer-agent names, JSON parses first time; PDF opens with `validate_doc.py` (pypdf) and the HTML parses; Haiku vs Sonnet side by side; content judges "would Narges send this unedited". Add a case for every bug fixed later (team rule).

### 5.4 Hallucination checks (summary)
Digit-subset against the input, substring checks for address/time/email/phone, name allow-list, forbidden-word list, enum checks, one retry naming the violation, then a deterministic template. There is no path where model text reaches a recipient without passing the deterministic checks, and no path where a recipient address comes from the model.

### 5.5 Cost meter and caps for cron work
- Every call logs through `agJobUsage` with new `AG_JOB_MODEL` entries: `showing_parse: haiku55`, `feedback_email: haiku55`, `seller_report: sonnet55` (and `seller_report_lite: haiku55`). `user_id` = the mailbox owner for parsing and F1 (the user whose Outlook received the email), the listing's user for F2 (the seller client's `user_id`). On a team account that is the listing agent, not the tenant owner, so the usage card attributes correctly.
- Today's ceiling (`AG_CAPS.day_usd = 2`) is checked only in `agChat`; cron jobs are unmetered against it. Add a `agJobBudgetOk(env, userId, estUsd)` check before each cron AI call: over the cap → `job_deferred` event, retry next tick (parsing) or next day (reports); never dropped silently, and a Today line says "I paused background work until midnight (daily AI limit)". Per-job daily ceilings as a second belt: parse ≤ 60/user/day, F1 ≤ 30/user/day, F2 ≤ 20/user/run. Worst case per user per day: 60×$0.0004 + 30×$0.0002 + 20×$0.0093 ≈ US$0.22, a tenth of the cap.
- The platform watch line (US$25/day) and the monthly CA$10 per-agent alert already include `job_usage`; nothing to change there.

---

## 6. Dependencies on chat 1 (NRG Agent accuracy)

F2's two feed sections call the same helper chat 1 is fixing, so F2 must wait for it; F1 and the showing log do not touch the feed and can go first.

**6.1 "Recent sales nearby" → `agFeedSearch(env, tenant, { status: "sold", area, type, min_beds, min_price, max_price, max_results: 10, sort: "newest" }, conn)`** in `nrg-ai/src/b0_agent_app.js` (line 519), the same call `agCmaCreate` (`b0_docs.js` line 603) makes for CMA comps and the one behind Narges's B1/B2 ("sold count says zero", wrong area, two runs minutes apart giving different medians). F2 needs from the fix:
- (a) Closed rows actually returned for RES and CND, with `sold_price`/`sold_date` populated (SimplyRETS semantics from the OIH fix: repeat `status=`/`type=` parameters, never `type=RES,CND` in one value); whether `ActiveUnderContract`/`Pending` ("sold conditional") are included is chat 1's call, but F2 wants a flag per row so it can label them.
- (b) A date filter applied at the feed, not by post-filtering 100 rows sorted by `-modified` (today `sold_date >= since` is applied after a 300-row cap, which is why a busy district starves older sales): whichever parameter chat 1 adopts, F2 passes `since = today − 30 days`.
- (c) Deterministic area selection: resolve the subject's `area_key` once (district from the listing's own MLS® row, then preset area, then the free-text city) and return it; F2 stores it in `ag_seller_reports.area_key` at opt-in and reuses it every week, so the Bridlewood-vs-Orleans slip (B1) cannot recur week to week.
- (d) Deterministic ordering and dedupe (stable sort by `sold_date`, then `mlsId`) so two runs minutes apart give the same comps and medians (B1's $638K vs $739K).
- (e) `lat`/`lng` kept in `agListingSimple` and a `distance_km` from a subject point so "nearby" can mean "within 1.5 km, then the district" rather than a whole district; F2 shows the distance per row when it exists.
- (f) A `agFeedListingByMls(env, tenant, mls)` lookup (the OIH `lookupClosedListingByMls` equivalent: `/properties?q=<mls>` with every status and type repeated) so F2 refreshes the subject listing's status, price and DOM each Monday and stops when it goes Pending/Closed.

**6.2 "New competing listings" → `agFeedSearch({ status: "active", area, type, min_beds, min_price, max_price, days: 7, sort: "newest", max_results: 10 })`.** Works today for actives (the 2026-10-19 area/type rules are in `AG_AREA_PRESETS` and `agFeedPasses`); `days` already uses `originalEntryTimestamp`. F2 needs only (c) and (e) above applied to the same call so competition and sales share one area/radius.

**6.3 Delivery bugs in chat 1's list that F2 inherits:** B4 (document card rendered as raw code in chat) and B6 (email went out with a link, not the PDF attached). F2 attaches through `agAttachmentsFor` with `{doc: id}`; until B6 is fixed, a seller would get a link to a signed-in URL they cannot open.

**6.4 Not a dependency but a shared helper:** the `callClaudeModel` `opts.format` addition (structured outputs) is useful to chat 1's extractors too (`agPortalLead`, triage); whoever lands first owns it, the other merges.

---

## 7. Open questions for Rome (one at a time with Roozbeh, in your order)

1. **ShowingTime samples (none yet).** We need 2–3 real notifications (request, confirmation, feedback) forwarded to info@nrgtech.ca when Narges next gets them. The parser, the review card and shadow mode can be built without them. The parts listed in the 1.8 table cannot. The most important open fact: does the confirmation print the showing agent's **email**, or only name, brokerage and phone?
2. **F1 autopilot as a new exception.** Does Roozbeh accept a per-listing "send the feedback request itself" switch (default off), or should F1 stay draft-only for v1? My recommendation: ship draft-only, add the switch after two weeks of drafts show zero edits.
3. **Market figures for tenants other than OIH.** OIH's OREB numbers live in the OIH worker (`market_update:current`); exposing them to NRG Agent needs a small keyed endpoint like the library bridge (chat 4's worker). For other tenants: a staff-filled `ag_market_updates` table per board, or omit the section until an upload exists. Which for v1?
4. **Narges's MLS® agent id** (from any of her feed rows' `agent.id`) so `my_listings` can list her listings from the feed; otherwise the seller record is created by hand per listing (`seller_report_settings`), which is fine for v1.
5. **Sold conditional.** Should "recent sales nearby" count `ActiveUnderContract`/`Pending` rows (labelled "sold conditional") as Narges's Market Watch does? Chat 1 decides the query; F2 needs the label.
6. **48-hour reminder:** confirm "card, not email" (§2.5).
7. **Languages.** Content is asking whether Persian variants are wanted; F1 to a buyer's agent should stay English (or French for a French-language notification, if the agent wants); F2 could follow the seller's language setting. Default English.
8. **Price-table line fix** (`AG_PRICES` Sonnet 5.5 cache read 0.1 → 0.2): route to whoever next touches `b0_agent_app.js`.

---

## 8. Specimen outputs

_Hand-written to this spec as the target behaviour; no model produced them (no code exists yet). The first live replay replaces them with real transcripts._

**F1 — feedback request (code-built subject, model body, code-built greeting/sign-off/footer):**
```
Subject: Feedback on 251 Tofino Private – Tue 2:00 pm showing

Hi Jordan,

Thanks for showing 251 Tofino Private on Tuesday 24 November at 2:00 pm. If your clients shared any thoughts on the home, I'd be glad to hear them, good or bad. The ShowingTime form works too if that's quicker.

Narges
[signature block added on send]
If you'd rather not get these notes from me, reply "no more" and I'll stop.
```

**F2 — opening and meaning (Sonnet, from the §3.2 object):**
```
Subject: 251 Tofino Private – your week of 16–22 November

Hi Amir and Leila,
This week brought 4 showings, taking us to 11 showings since listing, with feedback on 2 of 4 showings. One buyer's agent said their clients loved the kitchen but found the backyard small for their dog.
Nearby, 6 new listings nearby this week came on at a median asking price of $714,500, and 6 sales nearby in the last 30 days closed at a median of $686,000, about 98.1% of asking after a median 21 days on the market. Your asking price of $699,900 sits 2.0% below the median asking price of similar homes and 2.0% above the median recent sale, which is a sensible place to be while buyers are still coming through.
Suggested next steps: (address_feedback_theme) A photo of the backyard in use could help buyers picture the space before they arrive. (wait_for_feedback) Two agents have not sent feedback yet; I'll pass on anything I hear.
Happy to talk any of this through whenever suits you.
```

**Chat — turning the Monday report on:**
```
YOU: Start the weekly report for the Khans on 251 Tofino, I'll send it myself each Monday.
AGENT: Weekly report set for Amir and Leila Khan on 251 Tofino Private, Mondays at 7:00 am as a draft for your tap. The first one goes out next Monday with the showings and feedback I have so far.
   [card seller_report] 251 Tofino Private · Mondays 07:00 · draft
YOU: Any feedback from today's showing? (asked after the 2-hour mark, once shadow mode has ended)
AGENT: Not yet. The 2:00 pm showing by Example Realty ended at 2:30, so the feedback request to Jordan Lee is drafted and waiting on Today for your tap.
   [card showings] 251 Tofino Private · 1 showing today · feedback request drafted
```
