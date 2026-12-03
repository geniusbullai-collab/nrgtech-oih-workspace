---
name: feedback-section-header-pattern
description: Every homepage section reuses the OUR SERVICES eyebrow-label + title pattern; content below the title is section-specific
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 6c1a8e7f-68e3-493a-8745-c79d87b03c3f
  modified: 2026-07-30T15:41:17.433Z
---

Every section on the NRGTech homepage (and future pages) must open with the same two-part header established in the Platform section:

1. **Separator/eyebrow label** — small uppercase text, same font, colour (`custom-secondary-accent` teal), size (`has-large-font-size`), weight (700), letter-spacing, and position as "OUR SERVICES": top of the section, flush left, sitting almost directly on top of the title (~5px gap). Implemented via the reusable `.nrg-section-label` CSS class. Wording changes per section; the visual style does not.
2. **Section title** — immediately below the label, in the exact same format/position as the Platform section's H2 (`wp:heading`, `fontSize: x-large`, `textColor: custom-primary-text`, `align: wide`).

**Why:** User explicitly confirmed (2026-07-30) this is now the standing header pattern for every section on the site, established while building the Platform section. See [[project_site_ia]] for overall section order.

**How to apply:** For each new section, add a `<!-- wp:paragraph --><p class="nrg-section-label ...">` immediately before the section's `wp:heading`, reusing the existing `.nrg-section-label` / `.nrg-section-label + h2` global-styles CSS rather than inventing new label styling. Do NOT assume the content layout below the title — the Platform section used a slideshow/carousel, but each subsequent section will get its own explicit content-format instructions from the user (cards, grid, etc.). Only the label+title header is fixed across all sections.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: NRGTech._
