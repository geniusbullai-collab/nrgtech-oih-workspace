# Chat 2 — NRG Agent: app experience, leads and team

_Rome brief, 2026-11-23. Read `00-coordination.md` first. Project: NRG Agent (`_team/projects/nrg-agent.md`; memory `project_nrgtech_offer_2027` (B0 build log: Today/Clients/approvals/Outlook sync), `project_oih_nrg_agent_onboarding`, `project_nrg_agent_library`, `project_admin_crm_panel` for how the OIH admin models subscribers)._

## Items
- **B8 Can't close PDFs on the phone.** Opening a PDF in the PWA leaves no close button; she has to kill the app. Fix: open documents in an in-app viewer with a visible Close, or open in a new tab/share sheet; test on an iPhone-width viewport, installed-PWA mode (standalone display, no browser chrome).
- **B9 App doesn't refresh by itself.** New emails, approvals, to-dos only appear after a restart. Fix: refresh on `visibilitychange`/focus, a light poll while open, and when a push arrives; plus a pull-to-refresh or refresh affordance.
- **B10 No archive for unread emails.** She cannot archive unread emails without opening each. Add archive (and done) actions on the list rows (swipe or button), bulk select if cheap; server endpoint if missing; archived = Outlook archive folder or our own state, decide and say which.
- **Q1 How do I add or edit a team member in the dashboard?** Find what exists today (admin Customers → tenant users; invite flow) and either answer with a short owner guide or build the missing piece (tenant owner invites/edits members from More → Team).
- **Q2 Can we assign a new lead to a team member?** Today's data model is per-tenant, user 3 = Narges. Propose and, if small, build: client `owner_user_id`, assign action, Today filtered by owner; otherwise spec it for Rome.
- **Q3 Clients vs Subscribers.** Jack Smith added as a lead in NRG Agent shows under Clients in the app but not in the OIH admin's Subscribers, and has no FUB tag. Establish the truth: what a new NRG Agent client writes today (ag_clients only? FUB? Mailchimp? OIH admin?) and propose the rule, then build the agreed sync: NRG Agent lead → FUB person with tag (consent permitting) → visible in OIH admin Subscribers (FUB tab) within the sync window. Also answer whether the OIH admin needs its own Clients/Leads list (route the admin-side build to Rome → chat 4 if yes).

## Team
- **uiux** — flows and specs for B8/B9/B10 and the assign-lead/team screens; phone-first; checks the result in a real browser at 390 px, standalone mode.
- **tech** — implements in `b0_agent_client.js` (+ the endpoints it needs in `b0_agent_app.js` and `a5_admin.js` for tenant users); patch scripts; harness; deploys via `deploy_worker.sh` with the lock.
- **qa** — reproduces B8–B10 first (installed PWA on a phone-sized viewport), verifies after, regression on Today/Clients/Chat.
- **client-success** — writes the plain-language answers for Narges to Q1–Q3 (what to do today, what changes after the fix) and the FUB tag/consent rules; checks Jack Smith's record is a test record to clean or a real lead to keep.

## Done looks like
B8–B10 fixed and verified in a browser at phone width; Q1–Q3 answered in writing in `_team/reports/2026-11-2x-nrg-agent-leads-and-team.md` with what was built vs. what needs Roozbeh's decision; `PROGRESS.md` lines; §5 report to Rome with the exact words for Narges.

## Rules
You own `b0_agent_client.js`, the PWA shell and the clients/leads model; chat 1 owns `b0_docs.js` and the document/MLS tools; the forms/e-sign chat owns `ag_deals`. Deploy lock before every deploy; fetch live first. No client-facing sends; no real-client data in tests; test records @nrgtech.ca, listed for cleanup. Questions for Roozbeh in this chat, one at a time.
