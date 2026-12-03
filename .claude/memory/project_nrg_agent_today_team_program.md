---
name: project_nrg_agent_today_team_program
description: 2026-12-03 NRG Agent Today + Team program for solo/team/brokerage: audit of live vs promised, 5-phase plan (P1 Today v2, P2 Team Today + view, P3 routing, P4 goals/GCI/leaderboard, P5 brokerage console), mockup, decisions; waiting on Roozbeh's confirmation
metadata:
  type: project
---

**Program opened by Roozbeh 2026-12-03:** reach "NRG Agent fully deployed for solo, team and brokerage" with a comprehensive Today tab for each and a Team view. Plan and audit: `_team/reports/2026-12-03-nrg-agent-today-team-plan.md`. Mockup (every element tagged Live / P1–P5): `_checks/preview/nrg-agent-today-team-mockup-2026-12-03.html`, artifact https://claude.ai/artifact/4r8vm7X4YVMapHqTJ7BBHG. Model = the OIH admin Today (phases B–G: tiles, ranked Needs-you with one shared predicate, tone words).

**Audit result:** Today (solo) is live but flat (greeting, summary, calendar, to-dos, drafts, texts, WhatsApp, inbox, follow-up); no tiles, ranking, pipeline, closings, desktop layout. Team plan live = seats/invites/hand-over/tenant library only; routing, leaderboard, analytics, shared facts NOT built. Brokerage = nothing beyond 15 seats. Both plans stay "Book a demo" (see [[project_nrg_agent_team_brokerage_roadmap]]).

**Phases (one gated deploy each):** P1 Today v2 for all plans (5–7 d) → P2 Team Today + Team view, owner-only Me/Team switch (5–7) → P3 lead routing + 15-min reassign on the 5-min cron (4–6) → P4 numeric commission/goals/GCI tiles/leaderboard/weekly team brief/export (4–6) → Team back to Subscribe → P5 brokerage console: roles + teams, review queue (needs forms 2A), audit log, office report, office routing (9–12) → Brokerage back to Subscribe. Multi-office = Later.

**Decisions waiting on Roozbeh (recs):** 1 Team view = Today switch + More→Team page (yes); 2 speed to lead = NRG Agent replies only (accept); 3 routing on by default for 2+ members (yes); 4 commission + goals in NRG Agent in P4, mirrors OIH L/N (yes); 5 "team lead" role + teams only in P5 (yes).

**How to apply:** build each phase on a copy (`b0_today.js` new in P1; patch script per phase), journey step per phase, previews first, deploy only via `deploy_worker.sh` on his go, then switch site copy per [[project_nrgtech_false_claims_fix]] rules. Related: [[project_nrg_agent_app_team_leads]], [[project_oih_admin_redesign]], [[project_admin_specs_review]].
