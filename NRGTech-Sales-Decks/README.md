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

## Team diagrams (built 2026-12-09)

`team-diagram/index.html` is a set of eight full-screen diagrams for presenting NRG Agent for Teams in a meeting,
one subject per screen: 1 the big picture (sources → NRG Agent → what leaves with a tap), 2 the one-tap approval loop,
3 a day hour by hour, 4 inside the app (phone with the five tabs), 5 under the hood (connections, Claude AI, team data,
the 5-minute worker, guardrails), 6 the team layer (team lead over the agents: routing, knowledge, Needs the team lead,
goals and GCI, agent performance), 7 how one lead moves across the team (routing branches, 15-minute hand-off),
8 live / rolling out / coming plus the Team and Brokerage plan lines.

The plain-page artifact (4jr75ho1kTp4Eu7cwojixL) was DELETED on 2026-12-09 at Roozbeh's request; the slideshow below is the
only published version. `team-diagram/` stays as the source of the original eight screens (local preview only).
The brand corner and the hub use the real NRGTech mark (the 3-node mesh from `MESH_ICON_SVG`) and the lockup PNG
copied beside the page (`nrgtech-lockup.png`); the first build used an invented 5-node mark, which Roozbeh rejected.

**Slideshow version (the deliverable, 13 slides since 2026-12-09 afternoon):** `team-diagrams-deck/` is a Slides-type artifact (Present mode,
export to PowerPoint/PDF): https://claude.ai/artifact/XtF7oosFouN5rjsvYbNkSD. `build.py` writes `project/deck.json`,
`project/deck.css` and `project/slides/*.html` from one source; the lockup and the phone screenshot are uploaded
assets (`/_blob/…` ids inside build.py). The Slides format forbids text under 24 px, so the layouts are simplified
versions of the page's (fewer bullets, one line per box), not pixel copies. Preview locally with `preview.html`
(launch entry `team-diagrams-deck`, port 8798; `_preview_assets/` stand in for the blobs; `window.__over()` lists
anything outside the 1920×1080 canvas).

Slide list: 1 big picture · 2 one-tap principle (+ planned autopilot ladder) · 3 a day · 4 automations (nine cards, live /
rolling out / coming) · 5 AI-powered (25 tools: reads, writes, decides; Haiku/Sonnet) · 6 inside the app · 7 under the hood ·
8 branded communications (brand kit = the team's booklet, where it shows up, 3 set-up steps) · 9 marketing automation (OIH
social calendar + Social Studio running today; GBP, Instagram/Facebook, Canva, Mailchimp/Klaviyo newsletters coming into
NRG Agent) · 10 ShowingTime seller automations (5-step flow + shadow → live drafts → full automation) · 11 team layer ·
12 one lead · 13 where it stands + plans. Facts: fact sheet + Dec 3/4 updates + `project_oih_social_calendar`,
`project_nrg_agent_seller_automations`, `project_nrg_agent_brand`. Only Mailchimp consent sync is live on the marketing slide.
Each screen is a fixed 1920×1080 stage scaled to the window; ← → or the dots move between screens, keys 1–8 jump,
F (or the button) goes full screen. Preview locally with the `team-diagram` entry in `.claude/launch.json` (port 8797).
Facts and statuses follow `_team/reports/2026-11-24-nrg-agent-feature-facts.md` with its 2026-12-03/04 updates
(Team and Brokerage plans live and on sale); no time-saved or ROI figures.
