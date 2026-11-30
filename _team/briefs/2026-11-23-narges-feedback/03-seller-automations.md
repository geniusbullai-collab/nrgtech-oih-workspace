# Chat 3 — NRG Agent: seller automations (ShowingTime feedback + weekly seller report)

_Rome brief, 2026-11-23. Read `00-coordination.md` first. Project: NRG Agent. Memory: `project_nrgtech_offer_2027` (Outlook sync, approvals, autopilot rules), `project_nrg_agent_documents`, `project_oih_ottawa_guide` (Market Update data), `project_nrg_ai_cma_spec`._

## Items
- **F1 ShowingTime feedback → personalised email to the showing agent, 2 h after the showing.** When a ShowingTime feedback request (or showing confirmation) email arrives in the agent's Outlook, NRG Agent recognises it, waits until two hours after the showing time, drafts a personalised note to the buyer's agent asking for feedback, and (per autopilot rules) either queues it for a tap or sends it. Needs: what ShowingTime emails look like (ask Roozbeh/Narges for 2–3 real samples forwarded to info@nrgtech.ca, redacted if needed), parsing (listing, showing time, showing agent name + email), scheduling (cron + D1 state, never KV), approval flow, CASL (business-to-business professional email; still with identification + unsubscribe where required).
- **F2 Weekly seller report.** For every active seller client: number of showings that week (+ feedback received), market update for their area, new competing listings, recent sales nearby, other useful facts; delivered as an email (and PDF) for Narges to approve or on autopilot. Needs: the seller's listing record (MLS number, area), the showing log (from F1's parsing), feed queries that are correct (depends on chat 1's sold-search fix), the document engine, a schedule (e.g. Monday 7 am Ottawa), per-seller opt-in.

## Phase A (now): spec and plan, no code
- **research** — ShowingTime notification formats and any API/ICS/webhook options (Ottawa, PropTx/OREB context); what competitors' seller reports contain; CASL position for agent-to-agent feedback emails.
- **ai-model** — prompts, tools and cost per report/email; what must be deterministic (counts, comps) vs. written by the model; model choice.
- **uiux** — the approval and settings flows in the app (per-seller toggle, preview, edit-by-chat, send), and what Narges sees on Today.
- **content** — the email templates (feedback ask, weekly report) in OIH's voice, English; ask whether Persian variants are wanted.
- **tech** — architecture note: where the showing log and seller settings live (new tables), cron design, dependencies on chat 1 (sold search) and the deal record from the forms/e-sign chat; a build plan in steps with a size for each.
Deliver one plan `_team/reports/2026-11-2x-seller-automations-plan.md` for Roozbeh's approval (he wants a plan before any algorithm change). Ask him in this chat for the ShowingTime samples and the decisions the plan needs.

## Phase B (after Roozbeh approves in this chat AND Rome confirms chat 1 shipped its sold-search fix)
Build in new blocks/modules of your own (e.g. `b0_showings.js` with its own patch script), tests, qa, deploy via `deploy_worker.sh` with the lock; every send stays a draft until Narges turns autopilot on for it.

## Rules
No code before approval. Never fire a real email in tests; samples go to @nrgtech.ca. Scheduling state in D1 (`app_state`), never KV. Deploy lock; fetch live first. Questions for Roozbeh in this chat, one at a time.
