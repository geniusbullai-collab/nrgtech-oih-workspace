# NRG Agent seller automations: architecture note and build plan (tech)

_Tech → Rome, 2026-11-24. Chat 3 of the Narges-feedback programme (`_team/briefs/2026-11-23-narges-feedback/03-seller-automations.md`). Read-only: no file under `nrg-ai/src` was edited, no patch was run, no deploy, no lock taken, no model call, nothing sent. Line numbers are from the working tree on 2026-11-24 (`nrg-ai/src/b0_agent_app.js` 2,947 lines, uncommitted, includes the LIVE deals work). The model, prompt and cost decisions are in `2026-11-23-seller-automations-ai.md`; this note uses its field names and does not repeat its prompts._

**Scope.** F1: a ShowingTime email about a showing on the agent's own listing → record the showing → two hours after it, a personalised feedback request to the showing agent, held as an approval (or sent automatically when autopilot is on for that listing). F2: a weekly report per seller client (showings and feedback, market figures, new competing listings, recent sales nearby) as an email with a PDF, drafted Monday morning or sent automatically.

---

## 0. Six findings from the code that shape the design

1. **`ag_approvals.kind` is the channel, not the purpose.** `agApprovalSend` (l.990) sends `kind === "email"` through Outlook and **everything else as an SMS** (`agSmsSend`). The client (`b0_agent_client.js` l.591–597) labels a row "Email to"/"Text to" from the same field. If we created approvals with `kind = 'showing_feedback'` or `'seller_report'`, the Send tap would try to text them. **Decision: `kind` stays `email`; the purpose goes in `lead_source` (`showing_feedback`, `seller_report`) plus two new reference columns** (§1.5).
2. **Approvals cannot carry attachments today.** `agApprovalSend` calls `agMailSend(env, tenant, user, { to, subject, body })` with no `attach`, although `agMailSend` (l.1759) already supports `attach: [{doc: id}]` through `agAttachmentsFor` (l.1493: reads the PDF from R2 via `agDocAttachment`, Graph `fileAttachment`, cap `AG_ATTACH_MAX` 3 MB). F2 needs one additive column (`attach_json`) and a one-argument change in `agApprovalSend`.
3. **The mail sync keeps only a 320-character preview, but fetching the full body by id is already done.** `agMailSync` (l.1705) lists `/me/mailFolders/inbox/messages` with `$select=…bodyPreview…`, `$top=25`, since `last_sync_at − 2 min`. `agPortalLead` (l.968) already fetches `/me/messages/{id}?$select=body` (HTML) for one message. That is the exact precedent for ShowingTime.
4. **The 5-minute cron sees every new inbox message, not only triaged ones.** Every `fresh` message (not already in `ag_mail`) goes through the loop at l.1730; the portal-lead branch runs before triage results are used and inserts an `ag_mail` row with status `done`, which is what stops a re-sync from processing it again. A ShowingTime branch goes in the same place.
5. **Background jobs are not under the daily cost ceiling.** `AG_CAPS.day_usd` (US$2) is enforced only in `agChat` (l.2627); briefs and triage are not gated. And `agJobUsage` prices a job from `AG_JOB_MODEL[job]` (l.1930): a job name missing from that map logs `cost_usd: null`, which `agTodayUsd` then counts as zero. New job names must be added to the map or our spend is invisible.
6. **The document cap is shared.** `agDocCapOk` (b0_docs.js l.517) counts every `ag_documents` row a user made today against `AG_DOC_PER_DAY` = 25. Thirteen Monday reports plus Narges's own CMAs could block her afternoon. Reports must be excluded from that count (one-line change in chat 1's file, §5.6).

---

## 1. Data model

All tables are created by the new module's own `agShowEnsureTables(env)` (same additive style as `agEnsureTables` l.56–137: `CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, then `PRAGMA table_info` checks and `ALTER TABLE … ADD COLUMN` for anything added later), called at the top of every module entry point (API, tools, cron) behind an isolate flag. Nothing goes in KV. Small cached values (the market-update copy) use D1 `app_state` through the existing `appStateGet`/`appStateSet` (worker.js l.4735).

| Table | One row per | Key columns | Relates to |
|---|---|---|---|
| `ag_seller_listings` (new) | listing the agent represents | `id, tenant_id, user_id, client_id, deal_id, address, address_key, city, mls, mls_id, area_key, district, lat, lng, type_class, subtype, beds, baths, sqft, list_price, listed_at, status, feed_checked_at, feedback_mode, report_mode, report_weekday, report_time, report_to, consent_note, last_report_week, created_at, updated_at` | `client_id` → `ag_clients` (kind LIKE `%seller%`); `deal_id` → `ag_deals` (kind `sell`), optional |
| `ag_showings` (new) | showing | `id, tenant_id, user_id, listing_id, address, address_key, mls, start_at, end_at, start_local, status, role, source, appointment_ref, agent_id, agent_name, agent_brokerage, agent_email, agent_phone, feedback_json, feedback_at, interest, feedback_due_at, feedback_state, feedback_claim_at, feedback_tries, feedback_approval_id, feedback_error, superseded_by, created_at, updated_at` | `listing_id` → `ag_seller_listings`; `feedback_approval_id` → `ag_approvals` |
| `ag_showing_mail` (new) | Graph message we read | `mail_id` PK, `user_id, showing_id, event_type, status (parsed, pending, failed, ignored), tries, parsed_json, verified, received_at, created_at` | `mail_id` = `ag_mail.id`; idempotency |
| `ag_showing_agents` (new) | buyer's agent we have seen | `id, user_id, email, name, brokerage, phone, showings, opted_out_at, last_seen_at`; UNIQUE `(user_id, email)` | recipient book + CASL opt-out |
| `ag_seller_reports` (new) | listing × week | `id, tenant_id, user_id, listing_id, week_start, status (claimed, built, drafted, sent, skipped, failed), claim_at, tries, error, facts_json, document_id, approval_id, sent_at, cost_usd, created_at, updated_at`; UNIQUE `(listing_id, week_start)` | `document_id` → `ag_documents`; `approval_id` → `ag_approvals` |
| `ag_approvals` (3 added columns) | — | `attach_json TEXT`, `ref_kind TEXT` (`showing`, `seller_report`), `ref_id INTEGER` | back-link to the row that made the draft |

Mapping to the ai-model note: its `ag_seller_reports` *settings* row is `ag_seller_listings` here (settings belong to the listing, which outlives any one week); `ag_seller_reports` here is the per-week run log. Its `mail_ids` JSON column becomes the `ag_showing_mail` table, which gives a unique key instead of a JSON scan. Feedback stays as columns on `ag_showings` (one showing has one feedback; history is kept in `ag_showing_mail.parsed_json`), so no `ag_showing_feedback` table.

### 1.1 `ag_seller_listings`
- `address_key` = `agAddrKey(address, city)` from b0_deals.js l.62 (already normalises St/Street, Cres, Pvt…). UNIQUE `(user_id, address_key)`; INDEX `(user_id, status)`.
- `status`: `active`, `pending` (feed shows sold conditional), `sold`, `ended` (expired or withdrawn), `paused`. Reports and feedback drafts stop when the status is not `active`.
- `feedback_mode` `off|draft|auto` (default `draft`), `report_mode` `off|draft|auto` (default `off`: F2 is opt-in per seller, as the brief requires). `auto` can only be set by the tenant owner, and only once Roozbeh has approved autopilot for these two flows (§4.2).
- `report_weekday` (1 = Monday), `report_time` (`07:00`), `report_to` (defaults to the client's email), `consent_note` (who turned it on and when).
- `area_key`, `district`, `lat`, `lng`, `subtype`, `beds`, `sqft`: resolved **once** at opt-in from the feed (chat 1's subject locator, §5.1) and reused every week, so the area cannot drift between Mondays (Narges's Bridlewood vs Orleans error, B1).
- Created three ways: by the tool `seller_report_settings`, by the first ShowingTime email that names one of her listings, or from an `ag_deals` row (`kind = 'sell'`, status not `closed`/`dead`) matched by `address_key`. **`ag_deals` is read, never written**: the forms chat owns it. When a deal exists we copy `client_id` and `property_mls` and keep `deal_id`; a deal that goes `firm`/`closed` sets the listing to `sold`.

### 1.2 `ag_showings`
- `start_at`, `end_at`, `feedback_due_at` are UTC ISO strings; `start_local` = `YYYY-MM-DD HH:MM` Toronto, kept for display and matching.
- `status`: `requested`, `confirmed`, `cancelled`, `done`, `needs_review`. `role`: `listing_agent`, `showing_agent`, `unknown` (only `listing_agent` gets F1). `source`: `showingtime`, `manual`.
- `feedback_state` is the scheduler's own state, separate from the showing status: `none`, `due`, `claimed`, `drafted`, `sent`, `skipped` (late, opted out, feedback already in), `cancelled`, `failed`.
- Indexes: `(feedback_state, feedback_due_at)` for the cron; `(user_id, listing_id, start_at)` for F2; UNIQUE `(user_id, appointment_ref)` WHERE `appointment_ref IS NOT NULL`; INDEX `(user_id, address_key, start_at)` for matching without a reference.

### 1.3 `ag_showing_mail`
The second idempotency layer (the first is `ag_mail.id`, §2.3). Also the retry queue for messages we could not parse (Claude API error, Graph timeout): `status = 'pending'`, `tries` up to 3. Purge `parsed_json` after 90 days with `agJobPurge`.

### 1.4 `ag_seller_reports`
`week_start` = the local Monday date (`YYYY-MM-DD`). The UNIQUE `(listing_id, week_start)` row is inserted with `INSERT OR IGNORE` **before** any work, which is what makes the report at-most-once per week even if two cron runs overlap. `facts_json` keeps the deterministic numbers the report was built from (audit trail and re-render).

### 1.5 `ag_approvals` (additive)
`attach_json` (`[{"doc": 412, "name": "Weekly update - 251 Tofino Private.pdf"}]`), `ref_kind`, `ref_id`. `kind = 'email'`, `lead_source = 'showing_feedback' | 'seller_report'`, `client_id` = the seller for F2 and NULL for F1 (the buyer's agent is not her client; `agApprovalSend`'s "close the lead to-do" update then matches nothing, which is correct). For F1 with no verified email, `to_addr = NULL`; the Send tap already fails with "Add the recipient's email address first." (`agMailSend` → `agEmailOk`).

### 1.6 Privacy and lifecycle
`agAccountExport`, `agDeleteUserData` and `agJobPurge` (b0_agent_app.js l.2125–2209) must include the five new tables (PIPEDA export and delete). Retention: showings and reports for the listing's life plus 12 months; report PDFs in R2 `docs/<tenant>/<user>/` like every other document.

---

## 2. Recognition (F1 input)

### 2.1 Where the hook goes
In `agMailSync`'s per-message loop (l.1730), directly before the `agIsPortalLead(m)` branch:

```js
if (typeof agShowIsCandidate === "function" && agShowIsCandidate(m)) { if (await agShowHandleMail(env, tenant, user, m)) { out.showings = (out.showings || 0) + 1; continue; } }
```

`agShowIsCandidate` is the ai-model's deterministic gate: `AG_SHOWING_SENDERS` (`showingtime.com`, `showingtimeplus.com`) or `AG_SHOWING_SUBJECTS`, from the list fields only (`from`, `subject`). Only candidates cost a Graph call and a model call.

### 2.2 Getting the full body
`agGraph(env, tenant, user, "/me/messages/" + encodeURIComponent(m.id) + "?$select=body,subject,from,receivedDateTime")`, exactly as `agPortalLead` does. Keep the HTML: the verifier needs `mailto:` and `tel:` hrefs. Strip to text plus a link list in our module (the portal branch's strip regex is the starting point). Neither the raw body nor the stripped text is stored in D1; only `parsed_json` (the extracted, verified fields).

Graph cost: one body fetch per ShowingTime message, about three per showing. The per-mailbox Graph limit (10,000 requests per 10 minutes per app) is far away; the real ceiling is the sync's `$top=25` per 5 minutes (§7, risk table).

### 2.3 Idempotency
- Level 1: `agMailSync` skips any message id already in `ag_mail`. Our handler inserts the `ag_mail` row itself (status `done`, triage text "ShowingTime: showing logged for 251 Tofino Private, Tue 2:00 pm"), like the portal branch does, so the message never shows in her inbox list and is never re-read.
- Level 2: `INSERT OR IGNORE INTO ag_showing_mail (mail_id, …)` first; if `changes = 0` we return `true` without doing anything. This covers the sync's 2-minute look-back overlap and a crash between the Graph fetch and the `ag_mail` insert.
- Event-to-showing matching (from the ai-model note): `appointment_ref` when the email carries one, else `(address_key, start_at)`, else for a reschedule `(address_key, previous start)`.

### 2.4 Events
`requested` creates `requested`. `confirmed` creates or upgrades and computes `feedback_due_at`. `cancelled` sets `cancelled`, `feedback_state = 'cancelled'`, and dismisses any waiting F1 approval (`UPDATE ag_approvals SET status='dismissed' WHERE id = feedback_approval_id AND status='waiting'`). `rescheduled` moves the times, recomputes the due time and resets `feedback_state` to `due` if a draft was not yet made (if a draft exists it is dismissed and re-drafted at the new time). `feedback_received` stores the feedback, sets `done` and `feedback_state = 'skipped'` (feedback already in: never ask), dismisses a waiting draft, and pushes "Feedback in for 251 Tofino Private". The buyer-side case (Narges is the showing agent) is `role = 'showing_agent'`: stored, no F1.

### 2.5 Parse failures
Address or time fails verification → `status = 'needs_review'` and an **`ag_tasks` row** (`source = 'showing:<id>'`, title "Check a ShowingTime email I couldn't read fully: 251 Tofino Private"). A task shows on Today with zero client changes. Claude API error → `ag_showing_mail.status = 'pending'`; the next cron run re-fetches the body by id and retries, up to 3 times, then `failed` and a task.

### 2.6 When Outlook is not connected
`agMailSync` returns `{ connected: false }` before any listing, so nothing is recognised. Showings can still be entered by chat (`record_showing`). F1 drafts for showings already recorded are still created at their due time (they wait on Today; Send fails with "Outlook isn't connected." until she reconnects). Auto mode quietly downgrades to draft and sends one push a day: "Reconnect Outlook in More to send the showing notes". F2 is built as usual (feed + documents do not need Outlook) and waits as a draft.

---

## 3. Scheduler

Both jobs run inside the existing 5-minute cron. One hook line in `agRunJobs` (l.2027), per user, **after** the mail sync (so a ShowingTime email that arrived in this tick is parsed first) and **before** the brief (so the 07:30 brief counts the new drafts under "replies waiting for your tap"):

```js
try { const r = await agShowJobs(env, await agTenantFor(env, u), u, local, opts); if (r.drafted || r.reports) { out.showings = (out.showings || 0) + (r.drafted || 0); out.seller_reports = (out.seller_reports || 0) + (r.reports || 0); } } catch (e) { out.errors.push("showings u" + u.id + ": " + String(e && e.message || e)); }
```

Errors then flow into the existing `cron_errors` alert email. All state is in D1; the cron writes no KV.

### 3.1 F1: the two-hour timer
- **Due time:** `feedback_due_at = (end_at, or start_at + 30 min) + 2 h`. Held to 08:00 Toronto when it falls between 21:00 and 08:00 (ai-model rule). Local → UTC in code with `new Date(date + "T" + hhmm + ":00" + agTzOffset(date))` (l.1551).
- **Pick-up:** `SELECT … FROM ag_showings WHERE user_id = ? AND feedback_state = 'due' AND feedback_due_at <= ? ORDER BY feedback_due_at LIMIT 5`.
- **Claim:** `UPDATE ag_showings SET feedback_state = 'claimed', feedback_claim_at = ?, feedback_tries = feedback_tries + 1 WHERE id = ? AND feedback_state = 'due'`; continue only when `meta.changes === 1`. D1 serialises writes, so two overlapping cron runs cannot both claim a row.
- **Draft:** Haiku writes the note (ai-model §2), code adds subject, greeting, sign-off and the opt-out line, then an `ag_approvals` row (`kind 'email'`, `lead_source 'showing_feedback'`, `ref_kind 'showing'`, `ref_id`) → `feedback_state = 'drafted'`, `feedback_approval_id` set, push "Feedback note ready for Jordan Lee (251 Tofino Private)".
- **Retries:** a row still `claimed` 15 minutes after `feedback_claim_at` goes back to `due` (the Worker died mid-job). After 3 tries: `failed` + an `ag_tasks` row. A model failure never blocks the draft: the deterministic template (ai-model §2.2) is used instead.
- **Email arrives after the showing:** if `now ≥ due` at parse time, `due = now` (next tick), still inside quiet hours. If it arrives more than 48 h after the showing, `feedback_state = 'skipped'` with a Today task "ShowingTime told me late about Tuesday's 2:00 pm showing; ask for feedback yourself?" No automatic note days later.
- **Cancellation or reschedule:** superseding rules in §2.4. The claim guard (`feedback_state = 'due'`) means a cancellation that lands while a draft is being built makes the cron's final update a no-op (`UPDATE … SET feedback_state='drafted' WHERE id=? AND feedback_state='claimed'`); if `changes = 0` the just-made approval is dismissed.
- **Skips:** opted-out agent (`ag_showing_agents.opted_out_at`), listing `feedback_mode = 'off'` or listing not `active`, feedback already received.

### 3.2 F2: once a week at a local time
The pattern is `agJobBrief` (l.1953: `nowM` in `[at, at+30)` and `last_brief_date !== local.date`), with two changes. The window is wider so a missed tick does not lose the week. The at-most-once guarantee is the UNIQUE row, not a date column.
- **Build window:** Monday from 06:00 to Tuesday 06:00 local (`local.weekday === 'Monday'`, or Tuesday before 06:00 for catch-up). For each listing with `report_mode != 'off'`, `status = 'active'` and `last_report_week != week_start`: `INSERT OR IGNORE INTO ag_seller_reports (listing_id, week_start, status 'claimed', …)`; continue only when a row was inserted (or an existing `claimed` row is older than 20 minutes, which is treated as a crash and retried, up to 3 tries).
- **Per-tick cap:** 2 reports per user per tick (each one is several feed calls, one Sonnet call and a PDF). Thirteen OIH sellers finish in about 35 minutes, all before 07:00.
- **Surfacing:** drafts are visible as soon as they are built. In auto mode the send waits until `report_time` (07:00) so nothing reaches a seller at 06:05.
- **Stops:** the Monday refresh reads the listing from the feed by MLS® number (§5.1). Pending → one final "conditional sale" variant, then `status = 'pending'`; Closed → `sold`, no more reports; listing gone from the feed for two weeks → `ended` and a task.

### 3.3 Time zones
Everything user-facing is computed in `America/Toronto` via `agLocalParts` (l.154) and `agTzOffset`. Known edge: `agTzOffset(date)` takes the offset at noon of that date, so on the two DST change days a time between 00:00 and 03:00 can be off by one hour. Showings are not booked at those hours; the harness pins both dates (2026-11-01, 2027-03-14) with a 14:00 showing, plus a 21:30 → 08:00 quiet-hours case.

### 3.4 Cost caps for cron-made model calls
- Add `showing_parse`, `showing_feedback` (Haiku 5.5) and `seller_report` (Sonnet 5.5) to `AG_JOB_MODEL` (l.1930) so `agJobUsage` prices them and `agTodayUsd` counts them. Without this they run unmetered (finding 5).
- Before every model call: `agTodayUsd(env, user.id) < AG_CAPS.day_usd`, otherwise use the deterministic template (F1) or the fallback narrative (F2). The automation never stops for cost; it just stops using the model. The platform alert (`platform_day_usd` 25) stays as is.
- Per-user hard limits: 30 parse calls, 20 F1 drafts and 30 reports per day. Expected spend (ai-model): about US$0.0012 per showing and US$0.01 per weekly report, roughly US$0.15 a month for OIH.

---

## 4. Approvals, autopilot, and what we need from chat 2

### 4.1 Approvals (no new kinds)
Rows as in §1.5. Changes in `b0_agent_app.js` (approvals block, not chat 1's area):
- `agApprovalSend` passes `attach: a.attach_json ? JSON.parse(a.attach_json) : undefined` to `agMailSend`, and after a successful send calls `agShowApprovalSent(env, a)` when `a.ref_kind` is set (marks `feedback_state = 'sent'` or the report `sent`, updates `ag_showing_agents.last_seen_at`).
- `agApprovalList` (l.986) adds `attach`, `ref_kind`, `ref_id` to each item, so `/api/today` (`agTodayData` l.2760 → `approvals`) carries them.
- `agChat`'s rework note (l.2671) says "the drafted first reply"; make it neutral ("the drafted email") and, for a report, include the document id so `draft_message` re-attaches it with `attach_document_ids`.
- New route `POST /api/showings/approvals/<id>/recipient {to}`: sets `to_addr` after `agEmailOk`, also saves the address in `ag_showing_agents`.

**Today needs no new top-level key for v1.** F1 and F2 drafts appear under "Waiting for you" today, because the client renders any `approvals` row generically (subject, body, Send / Edit in chat / Dismiss). Parse problems surface as `ag_tasks` rows. The weekly report also posts a chat message with the existing `document` card.

### 4.2 Autopilot
- Per-listing flags `feedback_mode`/`report_mode = 'auto'`, owner-only, set through `seller_report_settings` (chat) or `/api/showings/settings`. Default `draft`/`off`. Turning on `auto` writes `consent_note` and an `ag_events` row.
- An automatic send happens only when every guard holds: Outlook connected; verified recipient; not opted out; inside 08:00–21:00 (F1) or at `report_time` (F2); seller `consent_type != 'none'` (F2); under 20 automatic sends per user per day; feedback not already received. Otherwise it stays a draft. Every automatic send pushes "Sent on autopilot: …" and appears in the wrap.
- **Separate from the after-hours lead autopilot** (`settings.autopilot_after_hours`, l.291). That switch never enables these, and these never touch it. They live in our table, not in `settings_json` (`agSettings` drops unknown keys and `/api/settings` rewrites the object, so adding keys there would mean editing both).
- **Rule check for Rome:** the project rule is "Autopilot asks first except the first reply to a new web lead after 9 pm". Both `auto` modes are a new exception. They are built but not exposed until Roozbeh approves (a constant `AG_SHOW_AUTO_ALLOWED = false` gates the setting).

### 4.3 What we need from chat 2 (`b0_agent_client.js`; we cannot edit it)
Required for F2, optional for F1:
1. **Approval row: show attachments.** When `a.attach` is non-empty, render "Attached: <name>" with an Open link to `/api/documents/<doc>/file` (the `docCard` viewer, which also gets B8's close button). Without this, a report draft looks like a bare email.
2. **Approval row: label by source.** `a.source === 'showing_feedback'` → title "Feedback request to Jordan Lee" and confirm text "Send this feedback request to Jordan Lee?"; `'seller_report'` → "Weekly update to <seller>". Today the label is "Email to <client or address>", which is wrong-ish but works.
3. **Approval row: missing recipient.** When `a.to` is null, show "Add <name>'s email" (an email input + Save) that calls `POST /api/showings/approvals/<id>/recipient {to}`, then enables Send.
4. **Approval row: long bodies.** Collapse bodies over about 600 characters to 6 lines with "Show all".
5. **(v1.1) More → Seller automations.** Per listing: weekly report off/draft/auto, feedback notes off/draft/auto, report day/time, recipient. Data from `GET /api/showings/listings`, saved with `POST /api/showings/listings/<id>`. Until it exists, the chat tool `seller_report_settings` does the same job.
6. **(v1.1, optional) Today "Showings" section** from `GET /api/showings/today` (today's and tomorrow's showings, feedback in). Not needed for v1.

Payload shapes for items 1–4 are fixed by this note: `approvals[i] = { id, kind: "email", to, subject, body, context, client_id, client, source, at, attach: [{doc, name}], ref_kind, ref_id }`.

---

## 5. Weekly report pipeline (F2)

### 5.1 The subject listing
At opt-in and every Monday: look the listing up in the tenant feed **by MLS® number across every status and type** (Active, ActiveUnderContract, Pending, Closed; RES, CND, RNT; repeated `status=`/`type=` parameters, never `type=RES,CND`). That rule comes from `project_oih_sold_listings_fix`, which found `RES,CND` silently returns RES only. **This helper does not exist in the NRG Agent today:** `agFeedSearch` (l.519) only sets `q=` for free text that is not a preset area, and only for Active or Closed. It is item (f) in the ai-model note and part of chat 1's B1 subject locator. We call it; we do not write a second one.

### 5.2 Feed queries
Both use `agFeedSearch(env, tenant, params, conn)` (l.519) with the tenant connection from `agFeedConn` (l.517), area preset from `conn.meta.preset` (`AG_AREA_PRESETS` l.448), and type passes from `agFeedPasses` (l.475).
- **New competing listings.** `{ status: "active", type: <listing type word>, area: <listing area_key>, min_price: 0.85 × list, max_price: 1.15 × list, min_beds: beds − 1, days: 7, max_results: 20, sort: "newest" }`, minus the subject's own MLS® number. `days` filters on `mls.originalEntryTimestamp`, the real listing date on this feed: correct for "listed this week" **today, with no change needed**. With chat 1's radius helper this becomes "within 2 km" instead of the whole preset area.
- **Recent sales nearby.** `{ status: "sold", type, near: subject, radius steps 1 → 2 → 4 km, then district, closed within 30 days, max_results: 20 }`. **This depends on chat 1:** today `days` filters sold rows on the *listing* date (l.552), so "sold in the last 30 days" drops every sale whose listing is older than 30 days. That is Narges's B2 "sold count says zero" bug. Shipped before chat 1's fix, the report would say "no recent sales nearby" most weeks.
- **Sold conditional.** Chat 1 is adding `status: "pending"`; F2 shows "N sold conditionally this week" only when that exists.
- **Area snapshot (computed by us, every tenant):** from the same sold and active pulls: median sold price over 30 and 90 days, sales count, active count, average DOM, sale-to-list ratio, months of inventory (active ÷ monthly sales). All deterministic.

### 5.3 What F2 depends on in chat 1's work (exact list)
1. **`agFeedSearch`**: for `status: "sold"` the `days` window applies to `sales.closeDate` (fallback `mls.statusChangeDate`/`modified`); new `status: "pending"`; the result carries `window`, `count`, `truncated`.
2. **The B1 subject locator and radius search, currently being built inline in `agCmaCreate` (b0_docs.js l.584).** We need them as two standalone helpers, not inline code, e.g. `agFeedLocateSubject(env, tenant, address | mls)` → `{ mls, mlsId, lat, lng, district, area_key, class, subtype, beds, baths, sqft, list_price, status, listed_at }` and `agFeedNear(env, tenant, subject, { status, days | months, radiusSteps, sameClass })` → ranked listings with `distance_km`. **This is the one request to send chat 1 now**, before their code settles, so F2 does not have to copy or refactor their CMA code later.
3. **`agListingSimple` (l.493)** adds `lat`, `lng` (from `p.geo`) and keeps `sold_date`/`sold_price`. Today it drops `geo`, so distance cannot be computed from search results.
4. **The by-MLS lookup** (`agFeedListingByMls`, §5.1).
5. **`agDocCapOk` (b0_docs.js l.517)** excludes `kind = 'seller_report'` rows from the daily 25 (finding 6). Also add `"seller_report"` to `AG_DOC_KINDS` (l.10) so the Documents page can filter them. Until then we store them as kind `report`.

Not needed from chat 1: the B6 auto-attach work (F2 attaches explicitly through `attach_json`).

### 5.4 Market figures
- **OIH (tenant 1):** the OREB figures live in the OIH Worker's D1 `app_state` (`market_update:current`, `market_update:<YYYY-MM>`, `market_update:history`), loaded by `loadMarketUpdate(env)` (root `worker.js` ~l.44224). Record: `{ month, label, source, headline, summary, buyerTakeaway, sellerTakeaway, stats: { avgPrice, avgPriceYoY, medianPrice, medianPriceYoY, hpiBenchmark, hpiYoY, sales, salesYoY, newListings, activeListings, monthsInventory, salesToNewListings, saleToList, medianDom, singleFamilyBenchmark/YoY, townhouseBenchmark/YoY, apartmentBenchmark/YoY } }`. **City-wide only**: OREB gives no per-neighbourhood figures here, so "market update for their area" = OREB city figures (with the matching property-type benchmark: single-family, townhouse or apartment) + our own feed-computed area snapshot (§5.2).
- **Bridge (same precedent as the library):** a new read-only OIH route `GET /api/nrg-agent/market-update`, authenticated by the existing `nrgAgentLibraryAuthed` (`Authorization: Bearer <NRG_AGENT_LEAD_KEY>`, root worker.js l.2179), returning `loadMarketUpdate(env)` (+ `isDefault`). That is an OIH Worker change: chat 4 builds it with a smoke check; Roozbeh deploys with `./_checks/deploy.sh`. On the NRG side, read it through the tenant's existing `library` connection (`agLibRemoteConn` / `agLibRemoteFetch`, b0_library.js), cached in D1 `app_state` as `ag:market:<tenant>` for 12 h. No new secret, no new connection kind.
- **Any other tenant:** the feed-computed area snapshot only, labelled "Calculated by NRG Agent from MLS® listings in <district>, <dates>". Later option: a per-tenant "board figures" entry in Admin → Customers.
- When the OIH record `isDefault` (no month saved yet) or is older than 45 days, the report says "OREB <month> figures (latest available)".

### 5.5 PDF and email
- **Spec in code** (the `agCmaCreate` pattern): sections At a glance (kpis: showings, feedback received, new competing, recent sales), Showings this week (table: date, time, brokerage, feedback; buyer-agent names off by default), Your listing (price, DOM, status), New competition (table), Recent sales nearby (table + bar), Market (OREB figures + area snapshot), What this means + suggestions (Sonnet narrative with ai-model guards; deterministic fallback), Method and notes (sources, dates, "not an appraisal").
- `agDocBytes(env, tenant, user, spec, "pdf")` (b0_docs.js l.489) → `agDocStore(…, { kind: "report", title: "Weekly update – <address> – week of <date>", client_id: seller })` (l.499). We do not call `agDocCreate` (that runs its own Sonnet writer and the cap check). Photos at most 4 × `AG_DOC_IMAGE_MAX` (450 KB), so the PDF stays well under `AG_ATTACH_MAX` (3 MB).
- **Email:** subject and greeting from code, the narrative's opening and closing as the body text, the PDF as `attach_json`. `agMailSend` wraps the text with the tenant signature (`agMailHtml`, b0_brand.js l.153) and attaches through `agAttachmentsFor`. v1 is a plain-text email plus PDF. The ai-model's HTML tile strip needs `agMailSend` to accept HTML (a second change in the shared mail path), so it is v1.1.
- CASL: seller = existing client (implied consent; opt-in recorded in `consent_note`); unsubscribe line added by code ("Reply 'stop the weekly update' and I'll stop.", which sets `report_mode = 'off'` through triage).

---

## 6. Module layout

### 6.1 Files
- `nrg-ai/src/b0_showings.js` (new; markers `/* AG_SHOWINGS_START */ … /* AG_SHOWINGS_END */` at the top and bottom of the file, like `AG_WEBPUSH_START`): constants (`AG_SHOWING_SENDERS`, `AG_SHOWING_SUBJECTS`, `AG_SHOW_*` caps), `agShowEnsureTables`, gate + parse + verify + event machine, scheduler (`agShowJobs`), F1 drafting, F2 data + spec + narrative, market bridge client, `AG_SHOWING_TOOLS`, `agShowingsTool`, `agShowingsApi`.
- **Recommendation: no separate `patch_b0_showings.py`. Add the file to `patch_b0_agent.py`'s concatenation list, before `b0_agent_app.js`, next to `b0_deals.js`.** Reasons: (a) `AG_TOOLS` concatenates the module's tool list at module evaluation (`.concat(AG_DEAL_TOOLS)`, l.2337), so the module must sit **before** `b0_agent_app.js` inside the same block or it hits the temporal dead zone; a second block after `B0_AGENT_END` would throw at load. (b) A second script anchored on `A5_ADMIN_END` would fight `patch_b0_agent.py` for the same anchor. (c) The change to `patch_b0_agent.py` is one entry in one list, the same way the deals chat did it, and conflicts are trivial to re-apply. The module's functions are only *called* at run time, so order matters only for the tool-list constant.

### 6.2 Hook lines in `b0_agent_app.js` (one small diff, applied once after chat 1 lands, through Rome)
| # | Where | Change |
|---|---|---|
| H1 | `AG_TOOLS` l.2337 | `.concat(AG_DEAL_TOOLS, AG_SHOWING_TOOLS)` |
| H2 | `agRunTool` l.2397 | `const showOut = await agShowingsTool(env, user, name, input, cards); if (showOut !== undefined) return showOut;` |
| H3 | router l.2900 area | `if (path.indexOf("/api/showings") === 0) return agShowingsApi(request, env, user, path, url);` |
| H4 | `agMailSync` l.1730 | the candidate branch (§2.1) |
| H5 | `agRunJobs` after mail sync | the job line (§3) |
| H6 | `agApprovalSend` / `agApprovalList` | `attach`, `ref` call-back, list fields (§4.1) |
| H7 | `AG_JOB_MODEL` l.1930 | three job names (§3.4) |
| H8 | `agSystemPrompt` | two lines (ai-model §4) |
| H9 | export / delete / purge | the five tables (§1.6) |
| H10 | `agChat` l.2671 | neutral rework note + document id (§4.1) |

Migrations for `ag_approvals` live in `agShowEnsureTables`, not in `agEnsureTables`, so H-lines stay one-liners. Each hook is guarded with `typeof … === "function"` so the module can be removed without breaking the app.

### 6.3 Routes (`/api/showings/...`, signed-in, same-origin)
`GET /api/showings` (recent showings), `GET /api/showings/listings`, `POST /api/showings/listings/<id>` (modes, day, time, recipient), `POST /api/showings/record` (manual), `POST /api/showings/<id>/feedback`, `POST /api/showings/approvals/<id>/recipient`, `POST /api/showings/report/preview {listing_id}`, `GET /api/showings/today` (v1.1). `lint_routes.py` must accept the new prefix.

### 6.4 Tools
`record_showing`, `log_showing_feedback`, `list_showings`, `seller_report_settings`, `preview_seller_report`, with the ai-model's schemas (its §4).

### 6.5 Journey test (`journey_test.py`)
One new step after "NRG Agent deals", as `journey-test@nrgtech.ca`, nothing sent, all rows removed:
1. `record_showing` via `/api/tools/run` for "7 Journey Way", start 3 h ago, agent `journey-showing-agent@nrgtech.ca` → `ag_showings` row, `feedback_state = 'due'`, due ≤ now.
2. `POST /api/cron/run` → one `ag_approvals` row: `kind 'email'`, `lead_source 'showing_feedback'`, `ref_kind 'showing'`, `status 'waiting'`, not sent (the journey account has no Outlook). One Haiku call (about US$0.0002), the same order as the brief the step already triggers.
3. `seller_report_settings start` + `POST /api/showings/report/preview` with `{dry: true}` → facts JSON with the showings count = 1 and the market block marked "no feed" (the journey tenant has no feed); no Sonnet call, no PDF in the live gate. The full PDF path is covered by the local harness.
4. Cleanup and assert zero rows left in the five tables and `ag_approvals` for the journey user.

### 6.6 Local harness `nrg-ai/scripts/test_showings_local.mjs`
Pattern of `test_deals_local.mjs`: `nrg-agent-local` on :8791, `local_db.mjs` for SQL, sign in with a local code, assert, clean up. Fixtures in `nrg-ai/evals/showings-2026-11/emails/*.json` (synthetic until real samples arrive, §7): `{ id, from, subject, receivedOffsetMin, html, expected }`; every address in them is `…@nrgtech.ca`. `a2_local_server.mjs` needs three mock additions: a `POST /__local/inbox` that queues fixture messages into the mocked `/me/mailFolders/inbox/messages`; `/me/messages/<id>?$select=body` serving the fixture HTML; the Anthropic mock returning the fixture's `expected` JSON when it sees the fixture marker in the prompt. (Chat 1 is also extending this file's `mockFeed`; coordinate through Rome: add lat/lng-preserving sold rows with `closeDate` and a Pending row once.)

Checks (each a PASS/FAIL line): gate accepts or rejects; body fetched once; re-sync and 2-minute overlap make no duplicates; confirm → due = end + 2 h; 21:30 → 08:00 hold; DST dates; late arrival (now) and stale (> 48 h, skipped + task); cancel dismisses a waiting draft; reschedule re-drafts; feedback received → no draft; buyer-side → no draft; no-email → `to_addr` NULL + recipient route; parse failure → `needs_review` task; API failure → pending → retried; opt-out honoured; draft mode never calls `/me/sendMail` (`/__local/sent` empty); auto mode sends once inside hours, with attachment for F2; cost cap over → template used, no model call; F2 at-most-once over two cron runs on the same Monday; Tuesday-06:00 catch-up; Pending listing → final variant then stop; PDF opened with `validate_doc.py` (pypdf) and its text contains the deterministic numbers and no buyer-agent names; export and delete include the new tables.

---

## 7. Build plan

S ≤ 2 h, M ≤ half day, L ≤ a day. Coordination rule: nothing in `nrg-ai/src` changes before Roozbeh approves the plan; "can start" below means "right after his approval, without waiting for chat 1".

| # | Step | Size | Who | Gate | Blocked on |
|---|---|---|---|---|---|
| 1 | Schema + module skeleton: `b0_showings.js`, `agShowEnsureTables`, one line in `patch_b0_agent.py`, hooks H1–H3, H7, H9 (stubs) | M | tech | `node --check` on worker.js, `eslint_check.sh`, `lint_routes.py`, local server boots, harness PRAGMA checks | approval only |
| 2 | Synthetic fixtures (10 cases incl. French, HTML-only, no email, buyer side) + mock additions in `a2_local_server.mjs` | M | ai-model (fixtures, expected JSON) + tech (mocks) | harness can queue a fixture and read it back | approval only |
| 3 | Recognition: gate, body fetch, Haiku extraction, code verifier, event state machine, `ag_showing_mail` idempotency, agent book, `needs_review` task, H4 | L | tech + ai-model (prompt) | harness: all synthetic fixtures pass; replay twice = zero duplicates | approval only |
| 4 | F1 scheduler + draft: due time, quiet hours, DST, claim/retry, late and stale arrivals, supersede, Haiku note + template fallback, approval columns, H5, H6, opt-out | M | tech | harness timing cases; `/__local/sent` empty in draft mode | approval only |
| 5 | Chat tools (5) + H8 system-prompt lines + H10 | M | tech + ai-model | harness through `/api/tools/run` and mocked chat | approval only |
| 6 | **Parser tuning on real ShowingTime samples**: redact 2–3 real emails into fixtures, fill `AG_SHOWING_SUBJECTS`, add per-template deterministic parsers where the format is stable, re-run the replay | M | ai-model + tech | real fixtures pass; zero wrong recipients or times; anything unsure lands in `needs_review` | **real samples (none yet)** |
| 7 | F2 data layer: subject refresh, competing, sales nearby, pending, area snapshot | M | tech | harness on the mock feed; live read-only probe (`feed_probe.py` style) for one OIH listing with plausible counts | **chat 1 shipped (§5.3 items 1–4)** |
| 8 | Market bridge: OIH route + smoke check (chat 4 builds, Roozbeh deploys); NRG client + `app_state` cache + non-OIH fallback | S + S | tech (NRG side), chat 4 (OIH side) | OIH `node _checks/smoke.cjs`; NRG harness with a mocked bridge | OIH deploy by Roozbeh (NRG side can start with the mock) |
| 9 | F2 report build: deterministic spec → PDF, Sonnet narrative + guards + fallback, text email + attachment, approval | M | tech + ai-model (guards) + content (template wording) | `validate_doc.py` on the PDF; numbers present; no agent names; attachment reaches `/__local/sent` in auto mode | can start on the mock feed; real data needs step 7 |
| 10 | Weekly scheduler: Monday window, catch-up, at-most-once, per-tick cap, send at `report_time`, stop on Pending/Sold | S | tech | harness two-run and catch-up checks | approval only |
| 11 | Autopilot per listing: modes, guards, daily cap, `AG_SHOW_AUTO_ALLOWED` gate | S | tech | harness (auto sends once; any failed guard keeps it a draft) | build now; **expose only after Roozbeh approves the autopilot exception** |
| 12 | Client work in `b0_agent_client.js` (§4.3 items 1–4; 5–6 later) | S–M | chat 2 (uiux + tech) | their own harness + phone click-through | chat 2's queue |
| 13 | Journey step (§6.5) + independent QA review of the diff and harness | S + M | tech + qa | `journey_test.py --local-agent` style dry run, qa report | steps 1–11 |
| 14 | Deploy under `DEPLOY-LOCK.md`: `fetch_worker.sh`, local == live diff, patch, `deploy_worker.sh` (full journey), `check_live_page.py` on app.nrgtech.ca, binding count unchanged (no new secret) | S | tech, then ops/qa verify | gate green; live test with the journey account; then Narges's first real showing in **draft** mode | chat 1 deployed; lock free |

**Total:** about 6.5 working days of tech + ai-model time at the upper end of each size (52 h: 4+4+8+4+4+4+4+4+4+2+2+6+2), plus chat 2's half day and the OIH bridge deploy. Steps 1–5, 10, 11 and the mock-feed half of 9 (about 4 days) can run before chat 1 ships and before samples arrive. Step 6 waits for real samples, step 7 and F2's live data wait for chat 1, the market figures wait for one OIH deploy.

**What synthetic fixtures can and cannot prove meanwhile:** they prove the plumbing end to end (gate, idempotency, state machine, timing, approvals, autopilot guards, F2 at-most-once, PDF, attachment, cleanup) and the verifier's refusal to keep anything not literally in the text. They cannot prove the gate regexes match ShowingTime's real senders and subjects, that the real templates print the buyer agent's email (if they usually do not, F1 drafts arrive "add the email" and a text variant via Twilio becomes the better path), the real time and address formats, or French templates. Until step 6, F1 ships off by default (`feedback_mode` default could be `off` until the first real email is parsed correctly; recommendation: `draft`, because every draft is reviewed anyway).

**The deal record (forms chat):** not a blocker. `ag_deals` is LIVE since 2026-11-23; we only read `kind = 'sell'` rows to link `deal_id`/`client_id`/`property_mls`. Risk is only a later column rename in their table; the read is a single guarded query.

### Risks
| Risk | Effect | Mitigation |
|---|---|---|
| **Parsing without samples** (biggest) | a note to the wrong agent or at the wrong time | code verifier (field must be literally in the email), drafts by default, `needs_review` instead of guessing, auto mode gated until step 6 has passed on real mail |
| **Shared files and the deploy lock** | three chats edit `b0_agent_app.js`, `a2_local_server.mjs` and `patch_b0_agent.py`; a merge drops someone's work or our hooks land on code chat 1 is rewriting | all our logic in one new file; ten guarded one-line hooks applied once, after chat 1 deploys, through Rome; fetch + diff before every patch; take the lock only for our own deploy |
| **Dependency on chat 1's feed fixes** | F2 reports "0 recent sales" or the wrong area (the very B1/B2 bugs) | do not ship F2's market sections before §5.3 items 1–4 are live; ask chat 1 now for standalone helpers |
| **Cron CPU and wall time** | building a PDF inside the scheduled handler is the heaviest cron work so far; the account's CPU limit for scheduled events is unconfirmed | per-tick caps (2 reports, 5 drafts), measure CPU on the first live run (Workers observability), fall back to building on first open of the draft if needed |
| **Cost and document caps** | jobs unmetered (`AG_JOB_MODEL`), Monday reports exhaust the 25 documents/day | H7; `agDocCapOk` excludes reports; per-user daily limits; template fallbacks |
| **Inbox reach** | `$top=25` per 5 min can drop messages in a burst; an Outlook rule that moves ShowingTime mail out of the Inbox hides it completely | page with `@odata.nextLink` up to 100 when a page is full (small change in `agMailSync`, H4 neighbour); setup note telling the agent to keep ShowingTime mail in the Inbox |
| **Time zones** | DST-day offset quirk; quiet hours | all conversions in one helper, harness pins both DST dates |
| **D1 growth** | about 4 rows per showing + one per report-week; 100 agents ≈ 8,000 rows/month | 90-day purge of `parsed_json`; reports kept 12 months; R2 PDFs about 200 MB/year per busy agent |

### Cross-discipline needs for Rome
- **Roozbeh:** the plan approval; 2–3 real ShowingTime emails (forwarded to info@nrgtech.ca); the autopilot exception for these two flows; whether F1 starts as `draft` or `off`.
- **Chat 1:** the §5.3 list, especially the standalone subject-locator and radius helpers.
- **Chat 2:** §4.3 items 1–4.
- **Chat 4:** the OIH `GET /api/nrg-agent/market-update` route + smoke check, then Roozbeh's `./_checks/deploy.sh`.
- **Shared-function note:** the ai-model note proposes structured outputs through an `opts.format` in `callClaudeModel`. That function sits outside the B0 block (worker.js l.16705, after `NRG_AI_KB_END`) and is shared with NRG AI. Not needed for v1: the existing "find the JSON in the text" pattern plus the code verifier is the real guard. If wanted later, it is a two-line pass-through owned by whoever owns the NRG AI block.

Nothing was created that needs cleanup.
