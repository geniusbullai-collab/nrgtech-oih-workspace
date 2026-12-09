---
name: project_nrg_agent_team_diagrams
description: 2026-12-09 NRG Agent for Teams presentation diagrams: eight one-subject full-screen screens as a plain-page artifact; one dense all-in-one page was rejected as too complicated
metadata:
  type: project
---

Roozbeh asked (2026-12-09) for one full-screen diagram to present NRG Agent for Teams in his meetings that day. The first build, one dense 1920×1080 page with every component, data flow, automation and the team layer at once, he rejected: "so complicated and not what I was looking for"; he said to split it into a few diagrams, each on one subject, that together show everything.

Result: `NRGTech-Sales-Decks/team-diagram/index.html`, eight screens (big picture hub, the one-tap approval loop, a day hour by hour, inside the app, under the hood, the team layer, one lead across the team, live / rolling out / coming + plan lines), each a fixed 1920×1080 stage scaled to the window, arrow keys / 1–8 / F. Published: https://claude.ai/artifact/4jr75ho1kTp4Eu7cwojixL. Local preview: `team-diagram` entry in `.claude/launch.json` (port 8797).

Same day, two corrections: the logo mark I had drawn (a 5-node mesh) was wrong; the real NRGTech mark is the 3-node mesh (`MESH_ICON_SVG` in the Worker: nodes at 18,16 / 48,22 / 28,50, teal #4fa7b8 + periwinkle #7c8ce0) and the lockup PNG lives in `NRGTech-Calendly-Branding/2-Logo/`. And he wanted a slideshow version in his artifacts: `NRGTech-Sales-Decks/team-diagrams-deck/` (Slides type, https://claude.ai/artifact/XtF7oosFouN5rjsvYbNkSD). The Slides type refuses text under 24 px, so those layouts are simplified (fewer bullets, one line per box); `preview.html` + `window.__over()` is the local overflow check because the artifact page needs a claude.ai sign-in the built-in browser does not have.

Same afternoon he found features missing and asked for an automation/AI emphasis: marketing automation (Google Business Profile, social accounts, Mailchimp/Klaviyo, Canva, and the OIH social media calendar + Social Studio as the model for NRG Agent's next module), branded communications from the team's brand booklet (= the live brand kit), and ShowingTime seller automations on a path to full automation. Deck is now 13 slides; the plain-page artifact was deleted at his request, the Slides artifact is the only version. Rule he set: the deck must cover the whole deployment, built and planned, with each item tagged live / rolling out / coming.

**Why:** a presentation diagram has to read from the back of a room; one subject per screen with 16–22 px labels and a handful of labelled arrows works, a 12 px everything-at-once map does not.

**How to apply:** when Roozbeh asks for a presentation of NRG Agent, cover every area in the fact sheet AND the planned modules (marketing, brand, ShowingTime, forms, autopilot ladder), tagged by status; he reads omissions as errors. Never draw an NRGTech mark from memory; reuse `MESH_ICON_SVG` or the lockup PNG. For any future "one diagram" ask from Roozbeh, start from one subject per full screen and a small set of screens; keep facts to the 2026-11-24 fact sheet plus its Dec 3/4 updates (Team and Brokerage live and on sale). Related: [[project_nrgtech_sales_decks]], [[project_nrg_agent_team_brokerage_roadmap]].
