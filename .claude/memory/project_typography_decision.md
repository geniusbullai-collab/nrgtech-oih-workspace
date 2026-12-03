---
name: project-typography-decision
description: "SUPERSEDED — old WordPress-era decision (Montserrat + Felina/Filena). Current live typography is Inter + IBM Plex Mono; see [[project_brand_kit]]."
metadata: 
  node_type: memory
  type: project
  originSessionId: 6c1a8e7f-68e3-493a-8745-c79d87b03c3f
  modified: 2026-09-10T15:02:02.790Z
---

**Superseded.** This documents a 2026-07-29 decision made while the site still ran on WordPress/CoachAva: use Montserrat for all website text (H1 included), reserving Felina/Filena for the logo, brand marks, favicon, and social icons only.

That decision no longer applies. Once the site [[project_home_about_narges_migration|moved off WordPress and onto worker.js]] (2026-08-21), the whole visual system was rebuilt as a dark tech product, and typography changed along with it: **Inter** (weights 400–800) for all UI text, **IBM Plex Mono** for numbers/data, loaded via Google Fonts. Montserrat and Felina/Filena are both retired — neither is used anywhere on nrgtech.ca today. Verified 2026-09-10 directly against the live `SITE_CSS` in worker.js.

**Current source of truth**: [[project_brand_kit]] — read that file for the live palette, fonts, and logo assets. This file is kept only as historical record of the original WordPress-era reasoning (Felina/Filena wasn't licensed for web use, so Montserrat was the fallback that became permanent) — do not apply anything in this file to current work.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: NRGTech._
