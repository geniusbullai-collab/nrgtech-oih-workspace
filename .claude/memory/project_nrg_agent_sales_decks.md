---
name: project_nrg_agent_sales_decks
description: 2026-12-03 three NRG Agent meeting decks (Solo 27 / Teams 26 / Brokerages 26 slides) as Claude Slides artifacts; generator + README in NRGTech-Sales-Decks/; status labels Live / Rolling out / Coming; how to revise
metadata:
  type: project
---

**Built 2026-12-03** for client meetings (solo agents, teams, brokerages). Links: Solo https://claude.ai/artifact/6AFm5zZmnH8QDpyNWJZnuL · Teams https://claude.ai/artifact/29EWfkgNNw7GaMmi8xZZF6 · Brokerages https://claude.ai/artifact/VVNCUrJ7N7d9KGcNPL8QSZ. The two earlier short decks (He3vAZfLwFdp2LFzm3s3BW, PQPk2y5smuCj4sDDXXLvNf) stay as they were.

**How:** one generator `NRGTech-Sales-Decks/build_decks.py` writes all three decks (shared slides identical); NRGTech light kit (paper #F6F7F9, teal #1F7D90, indigo #4A57C2, Inter + JetBrains Mono as the mono stand-in so PowerPoint export keeps the face). Images are per-deck uploaded assets (ids in `BLOBS`). Previewed in the built-in browser via a scratch static server (one slide per 800×450 screen) because no Playwright is installed on this Mac.

**Content rules applied:** every feature tagged Live / Rolling out (deployed, shadow or pending verification) / Coming (not built) per `_team/reports/2026-11-24-nrg-agent-feature-facts.md` and `status_nrg_agent.md`; no time-saved or ROI numbers (none measured); Team deck cites Andrade unnamed (about $100/mo of tools replaced); Team/Brokerage = demo first, broker console planned; OREA forms only via SkySlope.

**Why:** Roozbeh is approaching solo agents, teams and brokerages at once and wants one comprehensive deck per segment that never overstates what is live ([[project_nrgtech_false_claims_fix]]).
**How to apply:** when a feature ships, move it between the Live / Rolling out / Coming lists in the generator (roadmap, leads, sellerauto, teamview, console slides), rebuild, republish changed files. Related: [[project_nrg_agent_team_brokerage_roadmap]], [[project_nrgtech_offer_2027]], [[project_andrade_home_team]].
