---
name: project_nrg_agent_team_brokerage_roadmap
description: 2026-11-25 Roozbeh: NRG Agent Team and Brokerage plans are "Book a demo" only until each is fully built; NEXT program after Narges's feedback = complete Team, then Brokerage, then reopen Subscribe for each
metadata:
  type: project
---

**Decision (Roozbeh, 2026-11-25):** both NRG Agent **Team** ($258/mo) and **Brokerage** ($648/mo) plans switch from self-serve Subscribe to **"Book a demo"** on nrgtech.ca (pricing, teams-and-brokerages, NRG AI quote/join, checkout) until each is fully deployed. Prices stay shown; solo Assist/Pro keep Subscribe.
**Why:** core Team/Brokerage features are not built (lead routing, leaderboard, office analytics, broker console); selling them self-serve would charge for features that do not exist.

**Next program (queued for AFTER the open Narges-feedback tasks are finished and the Narges test guide has gone to Lux):**
1. Complete the **Team** plan (what exists live 2026-11-25: Team page with invite/rename/remove, 5 seats, client hand-over with Assigned on Today, team view of clients; missing per the site copy: lead routing, team dashboard + leaderboard, office/agent analytics, shared CRM routing). Ship → switch Team back to Subscribe.
2. Then complete the **Brokerage** plan (broker console, office-wide routing, centralized CRM, 15 seats, multi-office). Ship → switch Brokerage back to Subscribe.
**How to apply:** don't re-enable Subscribe for either plan until its features are live and verified; plan each as its own Rome program with briefs. Related: [[project_nrgtech_offer_2027]], [[project_narges_feedback_2026_11_23]], [[feedback_roozbeh_rome_only_and_narges_test_guide]].

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: NRG Agent._

**2026-12-03 update:** Team plan COMPLETE (P1 Today v2, P2 Team Today + Team view, P3 lead routing, P4 goals/GCI/leaderboard/team brief/export, all live the same day). The Team tier is back on Subscribe + 14-day trial since the 20:53Z deploy, via `nrg-ai/scripts/patch_team_subscribe_2026_12_03.py` (a2DemoOnly = brokerage only, a4DemoOnlyTier = brokerage only, Team bullets live, NRG AI facts, a Team trial gets a team-sized tenant via the waitlist segment). Team packages that bundle a website stay demo (set-up work). Brokerage stays "Book a demo" until P5 (broker console, review queue, audit log, office reporting), which needs the forms program's 2A document checklist.

**2026-12-04 update:** Brokerage plan COMPLETE (P5 live 13:20Z) and back on Subscribe + trial via `patch_brokerage_subscribe_2026_12_04.py` (a2DemoOnly / a4DemoOnlyTier now always false, Brokerage bullets live, catalog source + kb, a Brokerage trial gets 15 seats from day one). The whole 2026-11-25 program is done: no plan is "Book a demo" any more. Enterprise multi-office stays planned.

