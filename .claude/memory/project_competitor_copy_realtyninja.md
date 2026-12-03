---
name: project-competitor-copy-realtyninja
description: "2026-09-21: RealtyNinja comparison sheet turned into site copy (homepage, Solutions overview + 3 detail pages, platform fixes); decisions made: site stays unpriced, rentals added under MLS integration"
metadata:
  node_type: memory
  type: project
  originSessionId: unknown
  modified: 2026-09-21T17:03:11.060Z
---

User supplied `NRGTech vs RealtyNinja – Competitor Comparison (Action Items Highlighted).xlsx` (76 rows, 15 flagged: 5 HIGH, 10 MEDIUM). I proposed 31 copy changes (private artifact "After The Lead Proposal", source in `NRGTech-Site-Copy-Proposal/`, regenerate with `build_proposal.py`), the user approved all, and they were DEPLOYED 2026-09-21 and verified live (desktop + 375px).

**What shipped:** homepage hero paragraph ("we build what happens after the lead arrives"), "Free 2-minute assessment… you pay nothing until you've seen your plan and confirmed it" line under the NRG AI box, new `#after-the-lead` 5-step section, "No Markup On Third-Party Costs" compare bullet, "No Markup. No Surprises." pill; Solutions overview: reworded tiles, new `#what-sets-us-apart` 8-tile grid + `#in-production` proof card (Ottawa Ideal Homes), closing CTA line; Solo/Teams/Brokerages pages: reworded features (Solo now 6, Teams now 6), stat tile "0% Markup On Third-Party Costs", "live demo before you pay anything" CTAs; "TBD" removed from support lists on homepage + /platform.

**Decisions (user):** keep the whole site unpriced — no "starting at" price (D3=A, supersedes the sheet's HIGH pricing rows); no show-only offer; support line has no response-time promise ("included with every package"); rental listings may be claimed as part of MLS integration ("sale and rental listings") — added on homepage, /platform, Solo and Brokerages pages; buildings search and listing enhancements deliberately NOT claimed; sold search/mortgage calculator/neighbourhood insight only as "can be built in".

**Why:** competitor claims in the sheet were never independently verified; public site never names the competitor and invents no proof/stats/testimonials. The "pay nothing until you've confirmed" claim mirrors the portal flow as built (Stripe downpayment only after the client's Confirm, which follows the demo).

**How to apply:** don't reintroduce prices or a "flat monthly cost" promise without asking; any new claim about listing features needs a "real today?" check first. Still open: real extra proof (client names/testimonials) if the user wants more than the one case study; unsoftened absolutes on Teams/Brokerages stat tiles ("100% Consistent Branding", "100% Brokerage-Wide Compliance"); optional print refresh with the "after the lead" wording; "flat monthly cost" phrasing still appears in Solo intro/meta/process step 2.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: NRGTech._
