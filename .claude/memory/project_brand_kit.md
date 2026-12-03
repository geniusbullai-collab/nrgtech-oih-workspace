---
name: project-brand-kit
description: "NRGTech's actual live brand kit as deployed in worker.js — dark theme, Inter/IBM Plex Mono, teal+indigo accents, mesh logo. Supersedes the old WordPress-era cream/Montserrat kit."
metadata: 
  node_type: memory
  type: project
  originSessionId: 6c1a8e7f-68e3-493a-8745-c79d87b03c3f
  modified: 2026-09-10T15:01:20.862Z
---

NRGTech's brand kit as it actually ships today, verified directly against the live `SITE_CSS` (and `ADMIN_CSS`/`CLIENT_PORTAL_CSS`, which reuse the same tokens) in `worker.js` — this is a single, consistent design system across the entire site: public marketing pages, NRG AI, the admin panel, the client portal, and the /pitch deck.

**This replaces the old brand kit entirely.** The 7-color cream/Deep-Blue/Montserrat kit from Canva (design id `DAHQseVqWuU`) was the WordPress-era identity. It stopped being current once the site [[project_home_about_narges_migration|moved off WordPress]] (2026-08-21) and was rebuilt natively as a dark, modern tech product — a different visual direction, not just a re-skin. Do not use the cream palette or Montserrat for anything on nrgtech.ca going forward.

**Color palette** (CSS custom properties, `:root` in `SITE_CSS`):
- `--bg: #000000` — page background, pure black
- `--bg-raised: #0a0a0c` — slightly-raised surfaces (inputs, sidebars)
- `--surface: #111113` — card/panel background
- `--surface-2: #17171a` — secondary elevated surface
- `--border: rgba(255,255,255,.08)` — hairline dividers
- `--border-strong: rgba(255,255,255,.16)` — visible borders on cards/inputs
- `--text: #f5f5f7` — primary text (near-white)
- `--text-secondary: #c4c4c8` — body copy
- `--text-muted: #a1a1a6` — captions, meta, placeholders
- `--accent: #4fa7b8` (teal) — primary accent: links, primary buttons, active states, the logo's teal nodes
- `--accent-hover: #63bccb` — hover state for the teal accent
- `--accent-soft: rgba(79,167,184,.14)` — teal tint for badges/icon backgrounds
- `--accent-2: #7c8ce0` (indigo/periwinkle) — secondary accent, used for variety in graphics, secondary badges, the logo's second node color
- `--accent-2-soft: rgba(124,140,224,.12)` — indigo tint

**Typography**: Inter for all UI text (weights 400/500/600/700/800), IBM Plex Mono for numbers, prices, counters, and data-ish labels (weights 500/600). Loaded via Google Fonts:
`https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@500;600&display=swap`
Font stacks: `--font-sans: 'Inter', -apple-system, 'system-ui', 'Segoe UI', sans-serif` and `--font-mono: 'IBM Plex Mono', 'SFMono-Regular', Menlo, monospace`. (Montserrat and Felina/Filena are retired — see note above.)

**Shape language**: `--radius-pill: 980px` (buttons, tags, badges), `--radius-lg: 22px` (cards, panels), `--radius-md: 14px` (inputs, smaller cards).

**Logo**: a mesh/network triangle icon (`MESH_ICON_SVG`, inline SVG constant in worker.js) — three connected nodes, teal (`#4fa7b8`) and indigo (`#7c8ce0`), with a subtle pulsing-node animation (`headerMeshPulse` keyframe) used site-wide in the header, admin sidebar, and pitch deck. Paired with the "NRGTECH" wordmark (`NRGTECH_LOGO_B64`, a PNG data-URI baked into worker.js). Favicons served at `/favicon.svg`, `/favicon-32.png`, `/favicon-180.png`.

**Visual motifs**: an animated "aurora" radial-gradient glow (teal top-left, indigo elsewhere, slow drift) used behind hero/page-header sections (`.hero-aurora`, reused as `.deck-bg` on the pitch deck); an animated network/mesh line-and-node SVG background on the homepage hero, echoing the logo itself; connected-vs-disconnected node graphics used narratively (e.g. problem/solution slides in the pitch deck).

**Why:** This is the single source of truth for on-brand styling on nrgtech.ca. Verified 2026-09-10 by reading the actual deployed `SITE_CSS`/`ADMIN_CSS`/`CLIENT_PORTAL_CSS` in worker.js while building the [[project_nrgtech_pitch_deck|pitch deck]], not inferred from an old design doc.

**How to apply:** Use these exact CSS variable names/values (they're already defined once in `SITE_CSS` and reused everywhere) rather than eyeballing colors from screenshots or reverting to the old Canva kit. Any new page should include `SITE_CSS` (or extend it) so it inherits this system automatically.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: NRGTech._
