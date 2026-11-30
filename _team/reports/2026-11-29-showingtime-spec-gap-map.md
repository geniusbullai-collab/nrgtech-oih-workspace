# ShowingTime spec gap map (2026-11-29)

**What this compares:** Narges's spec `_team/reports/2026-11-27-narges-showingtime-spec.md` against the seller-automations module `nrg-ai/src/b0_showings.js`. That module is the working-tree build from 2026-11-29. It is NOT deployed. Live is still build 2026-11-25T00:56:02Z with shadow mode ON.

**Evidence:** harness `nrg-ai/scripts/test_showings_local.mjs` passes 247/247. The check numbers below refer to that run.

**Caveat that applies to every row:** only two real ShowingTime emails exist so far, and both are FEEDBACK RECEIVED (R01 and R02). Request, confirmation, decline, cancellation and reschedule emails are tested on synthetic fixtures only, so the parsing of those emails is unverified against real OREB layouts (spec §10 says the same).

## Headline

| Area | Covered | Partly | Not covered |
|---|---|---|---|
| 15 acceptance tests (§8) | 11 | 4 (#2, #5, #8, #15) | 0 |
| 8 modules (§2) | 2 built (Email Intelligence, Feedback Assistant) | 3 partly (Appointment Management, Listing Intelligence, CRM) | 3 not built (Calendar, Seller/Tenant Coordination, Showing Assistant) |

**One conflict, now resolved by Roozbeh (2026-11-29).** Her spec makes the 2-hour email automatic (§4, §10 "fixed user requirement"). The module had automatic sending locked off. Roozbeh then decided: "allow automatic sending of the 2-hour feedback note per listing, but only after a real confirmed ShowingTime email has been checked; weekly reports stay drafts." The build implements that rule.

What still differs from her spec:
- Automatic sending is opt-in: per tenant (the owner validates it) and per listing. The default is still a draft for her tap.
- It only works once shadow mode is off.
- Until it is switched on, the 2-hour email waits as a draft, which falls short of her "send automatically".

## 1. Acceptance tests (§8)

| # | Scenario | Status | Harness checks | Why |
|---|---|---|---|---|
| 1 | Confirmed incoming showing ends 2:30 PM, email at 4:30 PM | Covered | 14, 33, 51 | The timer is end + 2 h in America/Toronto, stored in UTC. It sends automatically only when the gates in §3 are open; otherwise a draft is ready at 4:30. |
| 2 | Pending or declined appointment, no email | Partly | 213 | A pending (requested) showing has no timer and gets no note. "Declined" is not an event type. The module has no declined state and no fixture for it. A declined email would be read as "other" or go to review, so no note follows, but this is untested. |
| 3 | Outgoing buyer showing, no listing-agent request | Covered | 45 | A buyer-side email (role = showing_agent) is stored, and no note is ever drafted for it. |
| 4 | Cancellation before dispatch, email suppressed | Covered | 53, 225 | A cancellation dismisses the waiting draft. The autopilot re-reads the status just before it sends. |
| 5 | Rescheduled showing ends 5 PM, old job invalidated, new one at 7 PM after confirmation | Partly | 51, 150, 156, 227 | The old draft is dismissed and the timer is recomputed from the new end time. However, the module treats the reschedule notice itself as confirmed. It has no RESCHEDULE_PENDING state, and it cannot tell "reschedule requested" from "reschedule confirmed" without real samples. |
| 6 | Feedback arrives before dispatch, initial email suppressed | Covered | 64, 226 | |
| 7 | Feedback arrives after the initial email, follow-up cancelled | Covered | 72, 226, 238 | A reply in the thread stops the reminder (the new subject is matched too). The send-time re-check refuses a reminder once feedback is in. |
| 8 | Duplicate confirmation or job retry, no duplicate email or calendar event | Partly | 56, 57, 162, 236 | No duplicate email is possible: message ids are deduplicated, claims are atomic, and the send key is kind:showing:start time. There is no calendar, so the calendar half is not applicable yet. |
| 9 | Automation disabled or sender disconnected, no unauthorized send, reason recorded | Covered | 221, 222, 231, 241 | Each refusal is logged as `showing_auto_held: <reason>` and the draft stays waiting. |
| 10 | Missing recipient or ambiguous appointment, human review, no guessed recipient | Covered | 42, 46, 61, 178, 223 | An address is never taken from the model unless it is printed in the email. Conflicts go to review. A typed-in address never auto-sends. |
| 11 | No response after 48 h, one follow-up if enabled | Covered | 69, 70, 71, 237 | There is never more than one reminder. It auto-sends only under the same gates as the note. |
| 12 | Automatic out-of-office reply, not genuine feedback | Covered | 138, 173, 175 | Detected from headers and wording, in English and French. |
| 13 | DST transition, send two elapsed hours after the end instant | Covered | 15, 33, 135 | |
| 14 | Late historical import, no unsolicited catch-up by default | Covered | 40, 211, 212, 230 | Uses Roozbeh's explicit catch-up policy (2026-11-29): within 24 h of end + 2 h, the note is drafted at once; older, no note and a Today line instead. The autopilot also refuses anything past that window. |
| 15 | Provider timeout after a possible send, reconcile before retrying | Partly | 239, 240 | Nothing is ever retried automatically. An unknown outcome marks the approval and the showing as `check` (so no tap can send it twice) and adds a Today line asking Narges to look in Sent Items. The module does not yet check Sent Items through Graph by itself. |

## 2. Modules (§2)

| Module | Status | What exists / what is missing |
|---|---|---|
| Email Intelligence | Built | **Exists:** a sender gate plus a DMARC check, Haiku extraction into a strict schema, and a code verifier (every value must be printed in the email). Ambiguity goes to review. **Missing:** tuning on real samples covers FEEDBACK RECEIVED only. |
| Appointment Management | Partly | **Exists:** statuses requested, confirmed, cancelled and done; reschedules move the row; per-email audit in `ag_showing_mail` plus events. **Missing:** DECLINED, RESCHEDULE_PENDING and EXPIRED; visit status (UPCOMING, ELAPSED, NOT_SHOWN); an explicit revision number (the start time is used instead); a full per-revision history. |
| Calendar Integration | Not built | No calendar writes. The Outlook connection has Mail.Read and Mail.Send only. |
| Seller/Tenant Coordination | Not built | The weekly seller report is a different feature. Nothing handles request approval or tenant notice. |
| Showing Assistant | Not built | Today lists today's and tomorrow's showings. There is no itinerary, no reminders and no access instructions. |
| Feedback Assistant | Built | The 2 h note and the one 48 h reminder use her wording. Replies are matched and parsed default-deny. Automatic sending is behind gates (a)–(d), and reports are hard-locked. |
| Listing Intelligence | Partly | The weekly seller report covers showings, feedback quotes, competing listings, sales and market figures. There is no running per-listing analysis of themes or pricing objections. |
| CRM Integration | Partly | **Exists:** showings link to the listing (the Sell deal and client); buyer agents are deduplicated by email in `ag_showing_agents`. **Missing:** buyer agents and buyers are not linked to CRM contacts (`ag_clients`). |

## 3. New scope beyond the approved plan (2026-11-24), with size estimates

**Calendar sync — Medium.** Create, update and cancel Outlook events from confirmed, changed and cancelled showings, without duplicates. Needs a new Graph scope (Calendars.ReadWrite), so the mailbox owner must consent again. One event per showing revision, keyed like the send key.

**Seller/tenant coordination — Large.** Parse request emails, notify the seller or tenant, and record their consent; consent is never assumed. Ontario tenant-notice rules apply (a Research item). Drafts only. Needs real request emails first.

**Itinerary (Showing Assistant) — Medium.** A daily itinerary, reminders, and authorized access instructions. Lockbox codes are sensitive, so they need encrypted storage. That runs against today's rule that raw ShowingTime content is never stored, and Roozbeh must decide it.

**Outgoing buyer showings — Medium.** Narges as the buyer's agent. The parser already stores these (role = showing_agent). Still needed: their own flows, Today and itinerary entries, and no listing-side automation.

**Listing intelligence — Small on top of the weekly report; Medium as a standalone view.** A theme and objection summary from feedback that has already passed the guards.

**CRM integration — Medium.** Link buyer agents and buyers to contacts with deduplication. This touches `ag_clients`, which is owned by the core and chat 2.

Smaller items her spec also implies:
- **Small:** the DECLINED, RESCHEDULE_PENDING and EXPIRED statuses plus visit status.
- **Small:** automatic Sent Items reconciliation for test #15.

## 4. Feedback autopilot as built (for review)

**Gates.** A note or its reminder sends only through `agShowAutoSend`, which calls the core's `agApprovalSend` with auto = 1, when ALL of these hold:
- (a) the tenant is not in shadow mode;
- (b) the tenant owner has set `feedback_auto_validated`;
- (c) the listing's `feedback_mode` is `auto`;
- (d) every existing guard passes. That means:
  - the recipient was printed in a verified ShowingTime email (`agent_email_src = 'email'`) and the draft is addressed to that person;
  - a fresh re-read finds the showing not cancelled, not superseded, with no feedback or reply in, and the draft still waiting;
  - the agent has not opted out;
  - it is outside quiet hours;
  - it is within 24 h of the due time;
  - Outlook is connected;
  - the caps hold: 3 sends per run and 20 per user per day;
  - a unique send key exists per showing revision.

If any of these fails, the draft stays waiting and the reason is logged. Weekly seller reports have no send path (`AG_SHOW_REPORT_AUTO_ALLOWED = false`, plus static checks 4 and 5 in the harness).

**Setting.** `POST /api/showings/auto-feedback`:
- To turn on, send `{ "on": true, "confirm": true, "mail_id": "<optional>" }`. Only the owner can do it (403 otherwise). It also needs a verified, parsed, *confirmed* ShowingTime email on the tenant (409 otherwise); a feedback email does not count. It records who, when and which email, and logs `showing_auto_validated`.
- To turn off, send `{ "on": false }`. Anyone on the tenant can do it, and no confirm is needed.
- No chat tool or model path can reach it (harness static check 3).
- A listing's `feedback_mode: "auto"` can be set only from the app (the agent's tap), never from chat (check 30).

**Proof.** 34 mutants, one per gate condition plus the label, the late rule and the template wording. All 34 were killed by the harness, none by a crash.
