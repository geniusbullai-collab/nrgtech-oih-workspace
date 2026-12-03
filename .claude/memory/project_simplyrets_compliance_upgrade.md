---
name: project_simplyrets_compliance_upgrade
description: "2026-09-15 SimplyRETS compliance fields (basement, garage type, fireplace, inclusions, assessment year) + lot fix rolled into HAI, /search, Home Valuation, CMA, comparison; phase status"
metadata: 
  node_type: memory
  type: project
  originSessionId: 5a6789c8-481d-40e7-9820-bec7a6703347
  modified: 2026-09-15T15:00:24.741Z
---

Plan artifact: https://claude.ai/artifact/VuWjkwxjGx1LGETE443KP6 (SimplyRETS Compliance Upgrade). Email asking Cody (SimplyRETS) for reprocessing of sold records, extra fields and pricing was SENT 2026-09-15.

- Phase 0 (lot parser `parseFeedLotDimensions`, feet after LOT_FEET_SINCE 2026-09-14) DEPLOYED 2026-09-15 as engine 2026-09-15.2, verified live.
- Phases 1+2 DEPLOYED 2026-09-15 and verified live: /search, /hai, /resources/buyers-guide and /home-valuation return 200 with all inline scripts parsing (the valuation widget is inline in those pages, not a separate URL). basement=finished&garage=attached gave 58 results with zero stated opposites. Admin endpoints return 401. Newest 100 active houses: basement stated on 96, garage on 100.
  - Every listing request carries `include=compliance` via `simplyRetsQuery(qs)`; `learning_sales` gains basement_finish/garage_kind; engine-status reports `fieldCoverage`.
  - Search filters basement/garage/fireplace/minLotSqft via `applyListingFeatureFilters`.
  - 2026-09-15 follow-up (user asked, deployed + verified live): garage type "Other" counts as NOT STATED for garage=attached (kept, ranked lower), not as an opposite; "any garage" still treats it as having one.
- Phase 3 (engine adjustments for basement/garage behind measured flags) NOT started: waits until sold records carry the fields (closed coverage was 0.5% on 2026-09-15).

**Why:** user decision: filters must NEVER hide listings missing a detail. Those rank lower, marked "not stated". Only listings stating the opposite are excluded.
**How to apply:** keep this rule for any new filter; check fieldCoverage in engine status before starting Phase 3. Related: [[project_mls_field_coverage]], [[project_nrg_ai_cma_spec]].

2026-11-29 VOW LEAK FIXED LIVE (build a16295bb): /search/api/listing and /listing-photos returned sold price/close date/photos to anyone, unlike the gated sold search. Now Closed records need a fresh VOW or admin session (401 sign_in_required otherwise); Narges's own listings (by agent ID) stay public; the sold popup never shows "For Sale". Script `_checks/patch_vow_listing_api_gate.py`, QA sign-off `OIH/Admin-Redesign/qa/2026-11-29-vow-gate-signoff.md`. Parked: Pending/Sold rows with only a contractDate can still return that date signed out (no price). Lesson: any new public endpoint returning a listing by ID must check status before returning fields.
2026-11-29 Roozbeh: Narges's OWN sold listings stay public with price; he confirms written seller+buyer consents are on file for each (RECO Bulletin 5.4). Any new public sold listing needs those consents first. Research on status display rules: `_team/reports/2026-11-29-proptx-status-display-rules.md` (Expired/Withdrawn/Suspended/Hold never public; leased = VOW-only; conditional price never shown).

2026-12-01: SimplyRETS (Cody) fixed the PropTx ActiveUnderContract mapping and refreshed the feed: conditional sales now arrive as status ActiveUnderContract with mls.statusText "Sold Conditional" / "Sold Conditional Escape" / "Leased Conditional", no close price; sync every 30 min or faster. NRG Agent market table now has a "Sold conditional" row (LIVE build 2026-12-01T13:48:13Z). The old rule "never print conditional counts (feed lacks them)" is RETIRED; still never show an agreed price. OIH gap: Home Evaluation subject history omits ActiveUnderContract (next OIH bundle).

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
