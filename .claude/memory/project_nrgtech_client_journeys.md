---
name: project_nrgtech_client_journeys
description: NRGTech admin Client journeys (/admin/journeys): per-client journey, follow-up rules, timeline and send; P1+P2 live 2026-12-15, P3-P4 planned
metadata:
  type: project
---

**P1 LIVE 2026-12-15** at nrgtech.ca/admin/journeys (sidebar "Client journeys", first after Dashboard). Source `nrg-ai/src/a6_journeys.js`, inserted by `nrg-ai/scripts/patch_a6_journeys.py` (re-runnable, `--check`, `--remove`; block markers A6_JOURNEYS_START/END after A5_ADMIN_END; router hook before routeA5Admin). Journey test step "admin Client journeys" (guarded: 404 = skipped; uses the journey-test row, send logs `test_not_sent`, deletes its rows).

- People: `nrg_agent_waitlist` rows (key `w<id>`) + agent-tier `nrg_customers` with no sign-up row (`c<id>`); test rows hidden unless `?tests=1`.
- List reads app milestones in 8 grouped queries (`a6Bulk`), never per person (D1 per-request query cap); the open person also gets NRG AI chats, inquiries + `proposal_communications`, `client_comms`.
- Rules (`a6Journey`): trial no sign-in 24 h → check-in, 72 h → call offer; signed in with <2 of 3 set-up items (calendar, notifications, a client) by day 3 → set-up help; day 7 → how's it going; ends −4 d → founding price note; ended +2 d → feedback; paid → thank-you, +30 d check-in. Handled/snoozed in `client_journey_actions` (email, action_key).
- Send: plain form POST, Resend from RESEND_FROM_VISITOR, reply_to info@, logged in `client_comms` (status sent / failed / test_not_sent); success marks the follow-up handled. Starting drafts are fixed templates in `a6Draft`.
- Privacy line: app content is never shown (no client names, chats, mail), only dates and counts.
- **P2 LIVE 2026-12-15** (journey 52/52): "Draft with NRG AI" (+ optional instruction) posts to `/api/admin/journeys/<key>/draft`; `a6AiDraft` calls claude-opus-5-5 (raw fetch, effort low, fallbacks default) with the timeline (dates/counts only) and `A6_FACTS` (live features only, from the 2026-11-24 fact sheet) + prices from OFFER_2027 (Pro = $49.99 + own MLS feed $79). Drafts saved as client_comms direction 'draft' (kind ai/manual), hidden from the timeline, reloaded in the writer; Save draft button; cap 100 AI drafts/day. Sidebar red count from `/api/admin/journeys/count` (small script hook in getAdminChrome, no backticks/${/backslashes). Journey test covers draft-save + count only (no AI call). Test draft for fake 'Jordan' read well.
- The journeys page itself has no inline scripts (forms only).

Open: P3 connect info@ (decision A internal OAuth recommended, B service account, C forwarding) so replies land in the thread; P4 inquiry clients' steps.

**Why:** Roozbeh 2026-12-15 wants every client's communications and steps from the trial onward, follow-up flow per client, drafting with NRG AI. **How to apply:** extend a6_journeys.js and re-run the patch on a fetched live copy in the deploy window; keep Send human-pressed. Related: [[project_nrg_agent_trial_lifecycle]], [[project_client_reminders]].
