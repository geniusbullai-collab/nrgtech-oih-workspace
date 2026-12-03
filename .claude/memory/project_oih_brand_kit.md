---
name: project-oih-brand-kit
description: "Ottawa Ideal Homes (OIH) real estate site rebuild — finalized brand kit (fonts, colors, usage), Apple.com-inspired"
metadata: 
  node_type: memory
  type: project
  originSessionId: 04813a71-be77-4252-bb8e-8c0e4ba2cbfe
  modified: 2026-08-04T14:12:03.933Z
---

OttawaIdealHomes.ca (OIH) is being completely rebuilt (theme, branding, features, integrations) using apple.com as the design benchmark: minimal, black/white, with one accent color for buttons/links. This is a separate project from [[project_brand_kit]] (NRGTech) — do not mix the two palettes.

**Deviation from Apple**: instead of Apple's signature blue (#0071E3), OIH uses off-black (#1D1D1F, Apple's own near-black) as the single accent color for buttons and links. User confirmed this via AskUserQuestion on 2026-08-04 after a pixel-sample of the current OIH logo (WhatsApp-sourced green circular badge) showed no black in the actual file — so #1D1D1F was chosen as the closest match to "black" rather than a literal color extracted from the old logo.

**Finalized palette**:
- Off-Black (primary/accent) `#1D1D1F` — text, headlines, buttons, links, icons
- Pure White `#FFFFFF` — page background
- Slate Grey `#6E6E73` — secondary text, captions, link hover state
- Off-White `#F5F5F7` — alternating section backgrounds, cards
- Hairline Grey `#D2D2D7` — borders/dividers

**Typography**: Inter (web-safe stand-in for Apple's proprietary SF Pro), fallback `Inter, "Helvetica Neue", Arial, sans-serif`. Type scale: H1 56px/Semibold, H2 36px/Semibold, H3 22px/Medium, Body 17px/Regular, Body Secondary 14px/Regular, Button 16px/Medium, Eyebrow label 13px/Semibold uppercase.

Full spec delivered as `OIH_Brand_Kit.xlsx` (3 tabs: Colors, Typography, Usage Guide) — this is the source of truth going forward for the OIH rebuild's visual design.

**Old brand being replaced**: current live site (ottawaidealhomes.ca) uses Cinzel serif headlines (all-caps, ornate), Times body text, and a forest-green circular logo badge — traditional/ornate realtor look, being fully replaced by the minimal Apple-style kit above.

**How to apply**: Any future OIH design/content work (page layouts, component styling, new sections) should pull colors and type sizes from this kit rather than improvising or reusing NRGTech's palette.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
