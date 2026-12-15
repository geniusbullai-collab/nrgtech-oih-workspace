# NRGTech admin: Client journeys (plan for Roozbeh's approval)

_2026-12-15. Request: "see all the communications with any client from when they started the free trial all the way, communicate with them (using NRG AI) to draft and send emails/replies, a process flow per client for follow-ups, and show the steps they have taken and the actions we need to take at each step."_

Mockup: `_checks/preview/nrgtech-client-journey-mockup-2026-12-15.html` (sample client "Jordan Reyes", made up). Nothing is built yet.

## What exists today (checked in code and D1)

| Piece | Where | Gap |
|---|---|---|
| Trial row, consent, source/UTM, trial end, reminder timestamps | `nrg_agent_waitlist` | shown only as a table row |
| Welcome email, 4-days-left / last-day / ended emails | `startNrgAgentTrial`, `agJobTrialMail` (Resend) | welcome not logged anywhere; reminders only as timestamps |
| App milestones (code_sent, signed_in, connected, push_subscribed, setup_*, chat, cap_hit…) | `ag_events`, `ag_users.last_seen_at`, `/api/setup` state | not visible in the NRGTech admin |
| NRG AI website chats (email when given) | `nrg_ai_sessions` | not linked to a trial |
| Inquiries: emails we send, meetings, notes, NDA/intake/payment reminders | `proposals`, `proposal_communications`, `project_events` | only for inquiries, not trials |
| Stripe subscription | `nrg_customers` | separate tab |
| Client replies | land in the info@nrgtech.ca Google mailbox | **the Worker cannot read info@ at all** |

## What gets built

**One page per person ("Client journeys")**, joined on email across all of the above:

1. **Journey bar**: Signed up → First sign-in → Set up (calendar, notifications, first client) → Using it (3+ active days) → 4 days left → Last day → Subscribed / Ended. Each step is done, current, late or not yet, with its date.
2. **What we do now**: one card with the next action, why, and buttons (Draft with NRG AI, Snooze, Mark handled, +7 days). Rules:
   - no sign-in after 24 h → check-in email; after 72 h → personal note offering a 15-minute setup call
   - signed in but under 2 of 4 set-up items by day 3 → set-up help
   - day 7 → "how's it going" + ask for feedback
   - 4 days left → personal note on the founding price (the automatic email still goes)
   - client replied → answer the reply (top of the queue)
   - ended without subscribing → day +2 feedback ask, offer +7 days
   - subscribed → thank-you, MLS® feed steps for Pro, 30-day check-in
   - inquiries (Digital Foundation) reuse their existing steps: portal sign-up, confirm, NDA, intake, payment
3. **Timeline**: everything newest first: automatic emails, our emails, their replies, app milestones, NRG AI chats, Stripe events, notes.
4. **Write to them**: pick a goal, **NRG AI drafts** from the timeline (Claude, same staff-drafting style as the inquiry reminders), you edit, **Send**. Nothing is sent without your press (non-negotiable).
5. **Needs-you queue**: list on the left + a count on the sidebar and the Dashboard: everyone with a due action, replies first.

**Privacy line:** the admin shows milestones and counts from the app, never the agent's own clients, chats or emails inside NRG Agent. I will check the NRG Agent privacy page says we see usage of this kind and propose a wording line if it doesn't.

## Phases (each one deployed and verified before the next)

| Phase | What | Needs you |
|---|---|---|
| **P1** | Client journeys page, journey bar, rules + Needs-you queue, timeline from existing data; new `client_comms` log so every email from now on (welcome, reminders, ours) is recorded; send from the page through Resend with reply-to info@ | approve the mockup |
| **P2** | NRG AI drafting (goal chips, redraft), saved drafts | — |
| **P3** | Connect the info@ mailbox so replies appear in the thread and our sends go out from the real info@ (threaded, in your Sent folder) | one decision + Google steps (below) |
| **P4** | Inquiry clients on the same page (their existing steps as a second journey), optional rule tuning | — |

Until P3, replies still arrive in info@ as now; the page shows "replied?" only for what it can see.

## Decision for P3: how the admin reads info@

- **A (recommended): Gmail API on info@ through a Google Workspace "Internal" OAuth client.** You click "Connect info@" once in the admin. Reads only mail from/to known clients' addresses; sends as info@. Internal apps need no Google review. About 6 console steps I'll write out one at a time.
- B: Workspace service account with domain-wide delegation. Works without a click but can reach any mailbox in the domain: more power than needed.
- C: Gmail forwarding rule to a Cloudflare inbound address. No Google API, but outbound sends still come from Resend, not your Sent folder.

## Size and order

P1 ≈ one working session, P2 ≈ half, P3 ≈ one after your Google steps, P4 ≈ half. Each goes through `deploy_worker.sh` (journey test + auto-rollback) with a new guarded journey step.
