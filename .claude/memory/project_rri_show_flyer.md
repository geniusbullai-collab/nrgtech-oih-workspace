---
name: project-rri-show-flyer
description: "2026-09-29: RRI-show booth flyer built with real 'starting from' prices + 15% setup discount — reverses the earlier 'no pricing in print' decision, print-only, not on the site"
metadata:
  type: project
---

Built for a Richard Robbins International (RRI) trade-show booth: `NRGTech-RRI-Show-Flyer/` — `NRGTech-rri-show-flyer-5.5x8.5-PRINT.pdf` + no-bleed + preview PNGs, half-letter double-sided. Rebuild: `python3 _source/build.py`. Full reasoning for every number is in `README-PRINTING.txt`.

**Reverses a standing decision**, done on explicit, detailed user instruction (2026-09-29): [[project_nrgtech_trade_show_print]] and [[project_competitor_copy_realtyninja]] both previously said no pricing anywhere in print or at the booth. This flyer is the one deliberate exception — print-only, explicitly NOT added to nrgtech.ca or NRG AI's pricing rules (verified: PRICING_CATALOG's "never quote a dollar figure" rule untouched).

**Prices used:** "Website + CRM starting from $99/mo" — charm-priced $1 below the real PRICING_CATALOG figure ($100, Solo Starter's monthly fee) on the user's explicit instruction 2026-09-29; catalog itself untouched, so $99 must be honored manually for flyer-sourced signups or the catalog updated to match. "AI Visibility (GEO) starting from $199/mo" is the real, unmodified standalone GEO add-on price. Both verified ≥20% below the closest real competitor from the two Google Sheets the user shared (AgentLocator $249/mo entry, AvenueHQ $189–299/mo) — DIY/budget builders (RealtyNinja, myRealPage, Jumptools, InCom) were excluded as "not the relevant competitor" per both sheets' own conclusion. The $3,600 real setup fee is the highest of every vendor compared and was NOT forced 20% below competitors (would mean ~$720, below real cost) — instead it gets a genuine 15% show-only discount (code **RRI15**, $3,600→$3,060), applied via a real, non-fabricated percentage.

**Competitor research source:** two Google Sheets the user shared (public "anyone with link" access, fetched via direct xlsx export, not a Drive connector) — an Aug/Sept 2026 NRGTech-vs-RealtyNinja-vs-AI-Playbook comparison, and a newer merged file with a "Pricing Snapshot" tab covering 12 vendors (AgentLocator, AvenueHQ, myRealPage, InCom, Jumptools, Luxury Presence, Lone Wolf, EZ Media, Virtual Roots, HouseMe.ai) + the RRI AI Playbook itself.

**Design:** headline hook "Ask ChatGPT who the best agent in your city is. Is it you?" — lifted directly from the research file's own Trade Show Plan (validated opener for this exact RRI audience, whose own AI Positioning Playbook teaches the same ChatGPT test). Evergreen (no event name/date/booth #), same convention as the banner/brochure/card. QR → `nrgtech.ca/nrg-ai?promo=RRI15&from=/print/rri-show-flyer`, decodes verified; the `/print/rri-show-flyer` value was added to NRG AI's `fromPageLabel` map (worker.js) so it greets scanners with RRI-show context — small, deployed, zero risk to pricing rules.

**Gotcha found:** background-clip:text gradient headlines (used safely elsewhere via `--screenshot` PNG rendering) leave a visible stray border artifact when exported via Chrome's `--print-to-pdf` pipeline (used by all the print-kit PDFs). Fixed by using a solid accent color instead of a gradient clip for any headline text in a print-to-pdf piece — do this for any future print PDF, not just this one.

**Open:** the back-page quote from Narges is paraphrased, not a verbatim quote — flag for her review before printing. No live discount-code redemption system exists; RRI15 must be honored manually when a proposal is drafted.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: NRGTech._
