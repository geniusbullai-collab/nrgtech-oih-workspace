# NRG Agent sales decks (built 2026-12-03)

Three presentation decks for client meetings, one per segment. They are Claude Slides artifacts
(private until shared from each deck's Share menu; export to PDF or PowerPoint from the same menu).

| Deck | Slides | Link |
|---|---|---|
| NRG Agent for Solo Agents · Sales Deck | 27 | https://claude.ai/artifact/6AFm5zZmnH8QDpyNWJZnuL |
| NRG Agent for Teams · Sales Deck | 26 | https://claude.ai/artifact/29EWfkgNNw7GaMmi8xZZF6 |
| NRG Agent for Brokerages · Sales Deck | 26 | https://claude.ai/artifact/VVNCUrJ7N7d9KGcNPL8QSZ |

The two short decks from earlier (NRG Agent for Solo Agents, NRG Agent for Teams) are untouched and still in the account.

## How they are built

`build_decks.py` writes every slide file (`<deck>/project/deck.json`, `deck.css`, `slides/*.html`) from one source,
so shared slides (what, principle, day, dayflow, systems, tech, accuracy, guardrails, roadmap, why) stay identical
across the three decks. Images are uploaded assets on each artifact (ids in `BLOBS`): the NRGTech wordmark and icon,
the Today-tab phone mock from the intro email, the Team-view mockup (`_checks/preview/nrg-agent-team-mockup-1280.png`)
and the OIH admin Today page (`_team/reports/2026-11-23-admin-specs-review/F4-today-phone-for-narges.png`).

To change a deck: edit `build_decks.py`, run `python3 build_decks.py` (it rewrites the three folders next to it),
then publish the changed files to the deck's URL with the Artifact tool (`root` = the deck folder).

## Facts and labels

Every feature carries a status: **Live** (in daily use at app.nrgtech.ca), **Rolling out** (deployed, still being
validated with tenant 1: ShowingTime seller automations in shadow mode, WhatsApp templates, Gmail sending pending
Google verification, Clients list clean-up) or **Coming** (planned, not built: routing rules, team numbers, broker
console, review queue, audit log, FINTRAC checklist, forms/e-sign, deals pipeline, showing kit, voice, Canva).
Sources: `_team/reports/2026-11-24-nrg-agent-feature-facts.md`, `.claude/memory/status_nrg_agent.md` (2026-12-03),
`_team/reports/2026-11-29-nrg-agent-pending-decisions.md`, the Agent AI Workflows spec (claude.ai artifact
2u5zQVDkHoaeXoDDr4nkH1), the NRG Agent proposal (NRGTech-Offer-Proposal/nrg-agent-proposal.html).
Prices from `nrg-ai/src/offer_2027.json`: Assist $49.99, Pro $128.99, Team $258 (+$24.99/seat to 15),
Brokerage $648 (+$19.99/seat to 50), packages solo 19.99/158/178/328/578, team 49.99/228/378/678/1,078,
brokerage 99/498/948/1,748/2,648; yearly = 10x the service price + 12 x the MLS feed.
No time-saved or ROI figures are quoted anywhere (none measured yet); the Team deck's "two-agent team" example is
Andrade Home Team (about CA$98–105/mo of tools replaced), unnamed on the slide.
