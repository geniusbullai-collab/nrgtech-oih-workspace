---
name: project-nrgtech-trade-show-print
description: "NRGTech trade-show print kit (roll-up 33x81, tri-fold 8.5x14, business card): v1 2026-09-21, v2 same day matching new website wording — NO PRICING in print or at the booth; location, decisions, rebuild steps"
metadata:
  node_type: memory
  type: project
  originSessionId: unknown
  modified: 2026-09-21T15:32:50.627Z
---

Print kit lives in `NRGTech Website-Code-Claude/NRGTech-Trade-Show-Print/` (PDFs with bleed + trim-size PDFs + preview PNGs per piece, plus `README-PRINTING.txt` with fold layout, safe zones, colour notes for the printer). Source in `_source/` (`*.tpl.html`, `common.css`, `build.py`, fonts, QR svg, hi-res wordmark).

**Decisions (user, 2026-09-21):** business card is a generic company card (no person's name, no phone); every QR → `https://nrgtech.ca/nrg-ai`; no event name/date/booth number so pieces are reusable at any show; no prices anywhere (matches the public site). Design = the live dark brand kit ([[project_brand_kit]]), copy reused from the site and [[project_nrgtech_pitch_deck]] — no invented metrics.

**Rebuild:** edit the `.tpl.html`, run `python3 _source/build.py [rollup|brochure|card|all]` (needs Google Chrome headless + PyMuPDF; QR regeneration needs `pip install segno` in a throwaway venv).

**Gotchas learned:**
- Chrome silently falls back to Helvetica/Menlo if the @font-face path is wrong — always confirm embedded fonts with PyMuPDF (`page.get_fonts()`), not by eye. Inter as a *variable* font embeds as Type 3 (print pre-flight flags it); static instances cut with fontTools `instancer` embed as TrueType.
- CSS `.push{margin-top:auto}` was overridden by later single-class margin rules — needs `!important` when pushing flex children to a panel bottom.
- QR verified by decoding the final PDFs with OpenCV (all three decode correctly); a home-made module-sampler gave false mismatches because the caption text under the QR polluted the bounding box.
- Brochure fold geometry: inward flap is 4.5625", other panels 4.71875" (outside L→R: flap, back, front; inside L→R: P1, P2, flap).

**v2 (2026-09-21, later same day):** rebuilt to the new website wording ("we build what happens after the lead arrives"): banner hub diagram → 5-step after-the-lead flow + trust row; brochure outside flap → after-the-lead flow, AI panel gains "Found where buyers now ask", proof card carries the founder line; card back → "We build what happens after the lead arrives", QR caption "SCAN FOR A FREE AI ASSESSMENT". Files are `*-v2-PRINT.pdf` / `*-v2-NO-BLEED-trim-size.pdf`; v1 in `_archive-v1/`. **User decision: NO pricing anywhere in print or at the booth** (pricing depends on the NRG AI assessment) — this supersedes the earlier "booth price sheet" idea (D3 option C); don't propose price sheets/"starting at" for print. Verified: no $/fee/price words in extracted PDF text, QR decodes on all three, fonts embedded TrueType.

**Open items for the user:** confirm claims printed (24-hour follow-up, "Ontario, Canada", Ottawa Ideal Homes proof line, Narges founder story), order a hard proof of brochure + card (dark full-bleed, ask for rich black + scored folds), get the printer's own bleed/template spec.

**2026-09-21 (banner resize):** Vistaprint's upload template for the roll-up is **23.7" x 81.34" (bleed included)**, not 33x81. Banner rebuilt to that size: `1-Roll-Up-Banner/NRGTech-rollup-banner-VISTAPRINT-23.7x81.34in.pdf` (rebuild `_source/build_rollup_vistaprint.py`, template `rollup-vp.tpl.html`; Chrome rounds pages to whole CSS px so the script rescales to the exact size). Old 33x81 files moved to `_archive-33x81-banner/`. Vertical stack layout (5-step flow as a list, QR 5.6"). Verified: exact page size, fonts embedded, QR decodes, no price words. Brochure/card sizes not yet checked against Vistaprint's templates — ask the user if they match.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: NRGTech._
