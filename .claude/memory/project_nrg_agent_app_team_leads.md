---
name: project-nrg-agent-app-team-leads
description: Chat 2 of Narges's feedback: NRG Agent doc viewer/refresh/archive + Team page + lead hand-over LIVE 2026-11-25; OIH tenant 1 = Team; FUB write-back built but OFF
metadata:
  type: project
---
Narges's 2026-11-23 feedback, chat 2 (B8 PDFs no close, B9 no refresh, B10 no archive; Q1 team, Q2 assign, Q3 Clients vs Subscribers).

Decisions (Roozbeh 2026-11-24): new app contacts → Follow Up Boss (source + tag "NRG Agent", "CASL Express Consent" when express; Mailchimp only express; website leads never pushed, OIH site already sends them); lead assignment = hand-over (client + open to-dos, notes, waiting drafts, listing alerts move; mail and deals stay; owner sees Mine/Team); OIH tenant 1 → Team, 5 seats, no charge; seat cap = included seats until extras are billed. Log: `_team/briefs/2026-11-23-narges-feedback/02-decisions.md`.

**Why:** Narges uses the installed iPhone PWA; same-origin target=_blank traps her in the PDF; old windows ran a stale client for days (chat 1 traced her raw-code card to that).

**How to apply:**
- Code: `nrg-ai/src/b0_team.js` (new), `b0_agent_client.js`, hooks in `b0_agent_app.js`, 2 admin routes in a5 (segment select, CRM write-back On/Off per tenant, default OFF).
- Release only our work: `nrg-ai/scripts/release_chat2.py` (+ `release_chat2_hunks.py`) cuts from live; `module_drift.py` compares modules with live. Runbook `_team/briefs/2026-11-23-narges-feedback/02-deploy-runbook.md`.
- 2026-11-24 23:42 UTC the release passed every check on chat 1's live build, but deploy_worker.sh was refused by the auto-mode permission classifier; nothing uploaded. Needs Roozbeh's OK (Rome relays; Roozbeh now talks only to Rome).
- After deploy: live check at 390 px, staff switch tenant 1 → Team, write-back stays OFF until Roozbeh says on; answers for Narges in `_team/reports/2026-11-24-nrg-agent-leads-and-team.md`. Jack Smith (client 1828) looks like a test; Narges decides.
- Open: real-iPhone checks (PDF.js memory, share sheet, swipe vs back, reload after deploy); forms chat decides whether deals follow a handed-over client.
Related: [[project_nrgtech_offer_2027]], [[feedback_nrgtech_deploy_gate]], [[project_oih_nrg_agent_onboarding]].

**2026-11-25 update:** LIVE 00:26 UTC, build 2026-11-25T00:26:08Z (Rome deployed with Roozbeh's OK; journey 43/43). The first try rolled back on an ALTER TABLE race ("duplicate column assigned_by"). agTeamEnsureColumns now treats a duplicate column as done; that fix is in the repo and ships with the next nrgtech-site deploy. Tenant 1 switched to Team through the staff form (logged). The auto-mode classifier refuses both deploy_worker.sh and live D1 test sign-ins in sub-chats, so Rome deploys and a human does the signed-in phone check. Roozbeh talks only to Rome since 2026-11-25. release_chat2.py is not re-runnable once live contains the hunks; for later fixes use module_drift.py plus patch_b0_agent.py on the live worker.

2026-12-01: chat delete LIVE (build 2026-12-01T15:26:34Z, release nrg-ai/releases/2026-12-01-chat-delete): "delete/remove/erase <name>" (incl. "contact") → archive_client action delete (tap-to-confirm card); archive/close/hide → archive. FUB-linked clients can only be archived (parked gap: still undeletable after removal from FUB). Same day: 8 WhatsApp v2 templates submitted to Meta via Twilio Content API (SIDs in _team/reports/2026-11-30-whatsapp-templates.md); Narges chose REALTOR® title.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: NRG Agent._
