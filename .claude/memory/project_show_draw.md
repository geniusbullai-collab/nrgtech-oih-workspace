---
name: project-show-draw
description: "2026-10-21: Ottawa Real Estate Show (Oct 22, booth 26) prize draw — A4 flyer + live /draw entry page, admin Draw tab, NRG AI-drafted winner email, prize-code redemption"
metadata:
  node_type: memory
  type: project
  originSessionId: fe9a5094-ce5a-432a-a21b-1e2d8cf0ac93
  modified: 2026-10-21T18:09:14.880Z
---

Trade-show prize draw for the **Ottawa Real Estate Show, October 22 2026, NRGTech booth 26**. Built and deployed 2026-10-21, the day before the show.

**Prize = "Agent Essentials"**, which is `PRICING_CATALOG`'s **Solo Starter** tier renamed for the giveaway (user's explicit instruction: use Solo Starter's options, change the name). Its 7 services + "technical support" are listed as 8 items. Terms the user chose: full build free **plus the first 3 months** of managed hosting/monitoring and content & data updates and support, then standard monthly rate, cancellable; third-party costs (MLS® board feed, domain, CRM platform fee) billed at cost, no markup; **no dollar figure anywhere** (flyer or site) — unlike [[project-rri-show-flyer]], this piece keeps the no-pricing rule. Any attendee 19+ may enter; winner's email is **drafted for review, never auto-sent**.

**Print:** `NRGTech-Show-Draw/` — A4 **landscape** PRINT (with bleed) + NO-BLEED PDFs, preview PNG, `README-PRINTING.txt`, `DRAW-SPEC.md`. Rebuild with `python3 _source/build_flyer.py` (EVENT/DATE/BOOTH/PACKAGE/INCLUDES constants at the top). QR → `https://nrgtech.ca/draw`, verified by decoding it back out of the finished PDF (crop needs padding/quiet zone or OpenCV's detector fails).

**Live code:** added to `nrg-ai/src/worker.js` by the idempotent `nrg-ai/scripts/patch_show_draw.py`; deployed via `deploy_worker.sh` (see [[feedback-nrgtech-deploy-gate]]). New D1 tables `draw_entries` / `draw_results` / `draw_winner_emails`, created lazily by `ensurePrizeDrawTables`. No new bindings (the binding-count assertion would have blocked that).
- Public `/draw` + `POST /api/draw/enter`: name+email required, brokerage/phone/note optional, honeypot, one entry per email (re-entry updates and COALESCEs optional fields rather than wiping them), auto-closes at `DRAW_CLOSES_AT` = 2026-10-23T03:59Z, optional marketing opt-in writes a `subscribers` row with the consent wording.
- Admin **Draw** tab (`/admin/draw`): entries + CSV export, "Pick the winner" (random winner + 2 runner-ups, recorded in `draw_results` so a re-roll is visibly a re-draw), prize code `NRG-SHOW-XXXXXX` (ambiguity-free alphabet), "Draft with NRG AI" (claude-sonnet-5, system prompt forbids dollar figures/invention), edit, then explicit Send via Resend.
- `/nrg-ai?code=…` validates against the winner entry, shows a named banner, and `handleNrgAiFinalize` marks the code redeemed + links the proposal. **`renderNrgAiPage` is now async** (it does a DB lookup) — its call site awaits it.

**Why:** the whole booth flow had to exist before doors opened; the draw result is deliberately append-only and the winner email deliberately human-approved because both are outward-facing commitments.

**How to apply:** change terms/copy in `build_flyer.py` (print) and the `DRAW_*` constants in worker.js (site) — they are duplicated by design, so update both. Live-tested: entry, duplicate, bad email, missing name, bot, admin auth redirect, phone submit, valid/fake/absent prize code; all test rows deleted, draw starts at 0. **Not yet clicked through by a human: the admin Draw tab** (needs the user's login).

**2026-10-21 (same day): booth brief.** `NRGTech-Booth-Brief/` — ONE A5 page, **internal** staff crib sheet summarising `nrgtech.ca/pitch` (`renderPitchDeckPage`, worker.js ~12081: svcClusters/diffCards/segCards/afterLead/team arrays are the source of its copy). Rebuild `python3 _source/build_brief.py` (OFFER/DIFF/FLOW/PROOF/ASKS lists hold the copy; build prints the page count — keep it at 1). Deliberately **white background** (read at arm's length, staff self-print) unlike every other NRGTech piece, and **no prices** — it scripts the "what does it cost?" answer instead. Carries opener, qualifying question, the 5 "after the lead" steps, 11 services in 3 clusters, 4 differentiators, 3 segments, 3 real clients (OIH, Pouya, Sonya), 5 objection answers, and a fixed close (draw QR → free NRG AI assessment).

**2026-10-22 (show day): booth monitor slide.** `NRGTech-Booth-Slide/` — one full-screen 16:9 slide for the booth's second monitor (the first runs /pitch). Animated `NRGTech-booth-slide.html` (sized in vh/vw, assets+fonts must stay beside it; pulses travel inward along each spoke, hub ring breathes, glow drifts) + static `NRGTech-booth-slide-1920x1080.png` for image-only TVs. Rebuild `python3 _source/build_slide.py` (SPOKES/PILLARS + headline in page_html). **Light background on request.** Message: "Not just a website. Your own AI agent for Canadian real estate." → hub diagram (NRG AI connecting Website/Custom CRM/MLS-DDF/Marketing/Email+SMS/Analytics) → 3 pillars (Canadian by design, learns every night, works your day with you) → closer "Anyone can build you a website. We build the agent that runs everything behind it." QR → https://nrgtech.ca, decode-verified from the PNG. **Claim boundary recorded in its README:** the slide says grounded in live local MLS data + nightly self-recalibration (both true today) and deliberately does NOT claim a from-scratch Canadian-trained model — honest answer for a technical visitor is in the README.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: NRGTech._
