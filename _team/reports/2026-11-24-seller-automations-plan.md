# NRG Agent — seller automations plan (F1 ShowingTime feedback note, F2 weekly seller report)

_Rome, task chat 3 of Narges's 2026-11-23 feedback. Phase A (plan only, no code). Written 2026-11-24 for Roozbeh's approval._
_Built from five specialist reports, each verified against the code by Rome where it made a code claim:_
- research: `2026-11-23-seller-automations-research.md` (34 dated sources, every claim tagged verified / inferred / unverified)
- ai-model: `2026-11-23-seller-automations-ai.md`
- uiux: `2026-11-23-seller-automations-ux.md` + phone preview `previews/2026-11-23-seller-automations.html`
- content: `2026-11-23-seller-automations-content.md`
- tech: `2026-11-23-seller-automations-tech.md`

## 1. Outcome in brief
- **F1.** NRG Agent reads ShowingTime emails in Narges's Outlook, where they already arrive. It logs each showing on her listing. Two hours after the showing ends, it drafts a short personal note to the buyer's agent asking for feedback. She sends it with one tap. If nothing comes back in 48 hours, it drafts one reminder.
- **F2.** Every Monday at 7 am Ottawa time, a report is drafted for each listing she switched on. It covers the week's showings and feedback, her area's market figures, new competing listings and recent sales nearby, as an email with a 2-page PDF. She reviews it one seller at a time and sends it.
- **Drafts only.** Nothing goes out without her tap until she turns autopilot on for that listing. Automatic sending stays switched off in code until you approve it as a new exception to the "asks first" rule.
- **Cost.** AI costs about US$0.15 a month for Ottawa Ideal Homes, and about $15 a month for 100 agents of the same size.
- **Build.** About 6.5 working days. About 4 days can start as soon as you approve. The weekly report's sales data waits on chat 1's sold-search fix.

## 2. Decisions already made by Roozbeh (2026-11-24)
| Topic | Decision |
|---|---|
| ShowingTime samples | none yet; build on the published format + synthetic fixtures, tune on real ones later |
| Language | English only for v1 |
| Showings in the seller report | buyer's agent name **and** brokerage (research leaned brokerage-only for PIPEDA; the report adds a line saying the details come from the showing records) |
| Weekly report timing | draft ready Monday 07:00 America/Toronto, changeable per seller |
| No feedback after 48 h | draft one reminder email for her tap; only if no ShowingTime feedback-received email and no reply in the thread; never more than one |

## 3. How ShowingTime emails are recognised and read
**What we know (research):**
- ShowingTime has no public API, webhook or Zapier app.
- The workable inputs are its notification emails, which Graph already reads, and an undocumented per-user calendar feed.
- It sends from six documented addresses on showingtime.com / showingtime.net.
- A real "Showing Confirmed" email to a listing agent carries the address, listing ID, date, start and end time, an appointment code, and a "Buyer's Agent Details" block with name, brokerage, phones and a `mailto:` email.
- The listing agent's per-listing sharing setting can hide the agent's email.
- The time carries no zone.
- The emails contain one-click login links, and ShowingTime tells members never to forward them.

**Pipeline (hybrid, per ai-model + tech):**
1. **Gate (code, free).** Hook the existing 5-minute Outlook sync. Match the sender against an allow-list kept as data. Until real samples arrive, the match uses the sender only; subject patterns are added afterwards.
2. **Full body (code).** Fetch the message by id through Graph. Store only the extracted fields, never the raw HTML or its links. The Outlook message id is the key, so a message is never processed twice.
3. **Extraction (Haiku 5.5, strict JSON schema).** Event type (requested / confirmed / cancelled / rescheduled / feedback received), address, MLS® number, start and end time read as Ottawa local time, appointment code, agent name, brokerage, email, phone, and feedback answers.
4. **Verification (code, the real guard).** Every extracted value must appear word for word in the email. An email address never comes from the model; it must be printed in the message. Anything that fails becomes a "check this ShowingTime email" card. Nothing is guessed.
5. **Shadow mode.** For the first two weeks, or until tuned on real samples, the parser logs showings and drafts nothing. Rome recommends this.

**What waits for real samples:** subject patterns, per-layout fast parsers, matching on the appointment code, whether Ottawa emails print the agent's email, the feedback-form link, the French version, and the feedback answer mapping.

## 4. Data model (D1 only, never KV; created by the module's own additive ensure step)
| Table | One row per | Key fields | Links |
|---|---|---|---|
| `ag_seller_listings` (new) | listing switched on | address, MLS®, area key + lat/lng fixed at switch-on, `feedback_mode` / `report_mode` (off · draft · auto), report day/time, recipients | `ag_deals` kind sell (read only), `ag_clients` seller |
| `ag_showings` (new) | showing | times in UTC, status, agent name/brokerage/email/phone, feedback, `feedback_due_at`, `feedback_state`, claim + retry fields | listing, approval |
| `ag_showing_mail` (new) | ShowingTime message read | Outlook message id (unique), parse result, retry queue | `ag_mail.id` |
| `ag_showing_agents` (new) | buyer's agent | saved email, "no thanks" opt-out | — |
| `ag_seller_reports` (new) | listing × week (unique pair) | document id, approval id, status | `ag_documents`, `ag_approvals` |
| `ag_approvals` (+3 columns) | existing drafts table | `attach_json`, `ref_kind`, `ref_id` | — |

**Listing = the existing Sell deal** (uiux). There is no second listing record. Our settings live in our own table keyed by deal id, so the forms chat's `ag_deals` is never edited, only read.

**Code fact (Rome verified, `agApprovalSend`).** In the drafts table, the draft type is the sending channel: anything not marked email is sent as a **text message**. So every seller-automation draft is stored as an email, with its purpose recorded in the source field. Today drafts cannot carry attachments, hence the new attachment column.

## 5. The two-hour timer and the weekly job (D1 + existing 5-minute cron)
- **F1:**
  - When a showing is confirmed, the app sets `feedback_due_at` to the showing's end plus 2 hours, converted from Ottawa time to UTC, daylight saving handled.
  - The existing 5-minute cron claims rows that are due, drafts the note and marks the row done.
  - **Quiet hours:** nothing is drafted for sending between 9 pm and 8 am. A slot that falls in quiet hours moves to the next morning.
  - **Cancel and reschedule:** these emails update or cancel the queued row.
  - **Late emails:** if the email arrives after the showing, the note is drafted at once, inside waking hours.
  - **Skip rules:** the note is skipped if a feedback-received email already arrived, the agent's email is unknown (Narges gets a card instead), or the agent said "no thanks".
  - **Reminder:** when a note is sent, a reminder becomes due 48 hours later and follows the same rules.
- **F2:** the weekly job follows the morning-brief pattern, once per listing per local week, guaranteed by the unique listing-and-week pair. It drafts at 07:00 Monday.
- **Cost guard:** background AI calls are not metered or capped today; the US$2 daily cap only gates chat. Every call from this module checks the agent's daily budget first. Each run has a cap, and the module falls back to fixed templates when the budget is reached.

## 6. Approval and autopilot flow (what Narges sees)
- **Switch-on:** from the Sell deal page, "Turn on seller updates". The first ShowingTime email for a listing that isn't switched on shows a suggestion card. A listing is never switched on without her tap.
- **Today:**
  - A Showings section lists today's showings with address, time and agent.
  - Two hours after a showing, the note appears under "Waiting for you" with Send, Edit in chat, and Skip with undo.
  - Feedback that comes back appears as a card.
  - On Monday, one grouped card says "3 reports ready". It opens a review screen showing one seller at a time, about 6 taps for 3 reports.
- **Per-listing Showings view:** every showing with its status and feedback, and the week's counts. It opens from the client profile and from chat cards.
- **Past reports:** on the client profile and on the Documents page.
- **Autopilot:** separate switches per listing for feedback notes and for weekly reports. A report on autopilot waits 2 hours before sending, so she can still stop it. Anything with missing data always waits for her tap. The existing after-hours lead autopilot stays separate.
- **Chat tools (ai-model):**
  - `record_showing`, the manual add, needed now
  - `list_showings`
  - `preview_seller_report` / `send_seller_report_now`
  - `set_seller_updates`, which switches a listing's feedback notes and reports on or off
- **Microcopy and templates:** all written by content, in OIH's voice, with no exclamation marks.
  - **F1 first note:** 83 words, three short questions, and the line "reply 'no thanks' and I won't follow up again".
  - **F2 email:** about 140 words of fixed copy, with variants for a week with no showings, the first report, and an offer received.

## 7. Weekly report contents
1. At a glance (one line)
2. This week's showings: day, time, agent and brokerage, feedback quote or "no feedback yet"
3. What buyers said (model summary of the quotes only)
4. Your market this week: OREB monthly figures from OIH's Market Update, the month named
5. New competing listings: same area and type, price band, listed in the last 7 days
6. Recent sales nearby: sold in the last 30 days, nearest first, firm sales only, never buyer names
7. Narges's note: one paragraph the model drafts and she edits
8. Next step + "reply to this email"; identification + unsubscribe ("stop reports" reply or link)

Every number, name, address and date is computed in code. The model only writes sections 1, 3 and 7. Any output with a number, address or name not in its input is rejected, retried once, then replaced by a fixed template.

## 8. Dependencies
| On | What exactly | Blocks |
|---|---|---|
| **Chat 1 (accuracy)** | **Sold-date filter:** the sold "last N days" window must use the sale date. Today it filters on the listing date, which Rome verified in `agFeedSearch`; this is likely the cause of the zero-sales bug. Also wanted: a pending (sold conditional) status flag and a date filter applied at the feed. | report sales section |
| Chat 1 | Area selection and the subject-listing locator as standalone helpers, not inline in the CMA code; lat/lng kept on listings; distance from the subject; a lookup by MLS® number across all statuses; stable ordering | report sales + competition |
| Chat 1 | B6 fix (PDF attached, not linked); weekly reports not counted against the 25-documents-a-day cap | report delivery |
| Chat 2 (app experience) | Today Showings section, report review screen, attachment shown on drafts, drafts labelled by purpose, add-a-missing-email on a draft, 44 px buttons (today's Send/Edit/Dismiss are 38 px) | screens |
| Chat 4 (OIH) | read-only `GET /api/nrg-agent/market-update` on the OIH Worker, same key as the library bridge, + smoke check; Roozbeh deploys | report market section |
| Forms chat | none: the Sell deal record is live and we only read it | — |

These requests go through the session that started this chat, not to the other chats directly.

## 9. Build steps (S ≤ 2 h, M ≤ half day, L ≤ day)
| # | Step | Size | Who | Can start |
|---|---|---|---|---|
| 1 | New module `b0_showings.js`, schema, listed in `patch_b0_agent.py`, local harness | M | tech | on approval |
| 2 | Synthetic ShowingTime fixtures (10 incl. cancelled/rescheduled/no-email) + mocks | M | tech + ai-model | on approval |
| 3 | Recognition, extraction, verification, shadow mode | L | tech + ai-model | on approval |
| 4 | F1 timer, quiet hours, drafts, reminder | M | tech | on approval |
| 5 | Chat tools | M | ai-model + tech | on approval |
| 6 | Parser tuning on real samples | M | ai-model | **needs samples** |
| 7 | F2 feed data (sales, competition) | M | tech | **after chat 1 ships** |
| 8 | Market figures bridge (OIH side + ours) | S + S | chat 4 + tech | OIH side needs Roozbeh's deploy |
| 9 | Report PDF + email (mock data first) | M | tech | on approval |
| 10 | Weekly scheduler | S | tech | on approval |
| 11 | Per-listing autopilot (code-locked off) | S | tech | on approval |
| 12 | App screens | S–M | chat 2 | after their queue |
| 13 | Journey-test step + independent QA | S + M | tech + qa | after 1–11 |
| 14 | Deploy via `deploy_worker.sh` under the lock, after chat 1's deploy | S | tech | last |

**Total:** about 6.5 working days for tech and ai-model, plus about half a day for chat 2.

**Shipping:** all our logic sits in one new file, plus about ten guarded one-line hooks in the core file, applied once after chat 1 deploys. Every test uses fixtures and @nrgtech.ca addresses, and no real email is ever sent.

## 10. Cost per unit (USD, from the current Claude price list)
| Unit | Model | Cost |
|---|---|---|
| Read one ShowingTime email | Haiku 5.5 | $0.0004 |
| F1 note (or reminder) | Haiku 5.5 | $0.0002 |
| F2 report narrative | Sonnet 5.5 | $0.009 |
| F2 PDF + email | document engine, no model | $0 |
| OIH per month (≈20 showings, ≈13 reports) | | ≈ $0.15 |
| 100 agents of that size per month | | ≈ $15 |

These are estimates; the first fixture replay replaces them with measured numbers.

**Side finding:** the app's cost meter prices Sonnet 5.5 cache reads at $0.10 per million tokens against a listed $0.20. This is reported to the session that started this chat for whichever chat owns that line.

## 11. Compliance
- **F1 (CASL):** a feedback question to the agent who booked the showing is arguably not a commercial message. If it were, the agent's disclosure of their address through the booking gives implied consent. The note still carries Narges's identification (her signature) and a "no thanks" opt-out, which the app honours.
- **F2:** the report goes to an existing client under a listing agreement, carrying identification and an unsubscribe. The OREB/PropTx rules allow using MLS® data to represent your principal, and a private report is not public marketing.
- **Open:** whether the SimplyRETS/PropTx data-feed licence allows sold prices inside an emailed PDF. Research will draft the one-line question to the provider. Until it's answered, the plan shows firm sales only, with no buyer names and no public link.
- **Privacy:** only extracted fields are stored, never the raw email, links or seller phone numbers. Showing data is deleted with the listing.

## 12. Decisions still open
1. **Approve this plan** so the steps that can start now begin (steps 1–5 and 9–11).
2. **Read-only mailbox search for real samples** (asked separately): Tech searches Narges's Outlook for ShowingTime emails from the last 90 days. Only redacted fixtures are kept, and nothing in her mailbox is changed.
3. **Defaults Rome adopted from the UX spec**, approved with the plan unless you say otherwise:
   - switch-on by tap, with a suggestion card
   - separate autopilots for feedback notes and reports
   - a 2-hour hold on report autopilot
   - two weeks of shadow mode for the parser
4. **Autopilot as a new exception** to the "asks first" rule: stays locked off in code for v1. You decide later, once real showings have run through drafts.
5. **For Narges, not blocking:**
   - Confirm her showings come through ShowingTime, not BrokerBay.
   - She may want to lower ShowingTime's own automatic feedback follow-ups (up to 9) now that her personal note goes out.
