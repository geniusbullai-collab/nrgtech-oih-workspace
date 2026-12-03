---
name: project_oih_vow_listing_gate
description: "LIVE 2026-11-29/30 (a16295bb→b0161dc2): OIH /search/api/listing + listing-photos gate sold records behind VOW/admin session; Narges's own sales exempt; popup never shows sold as For Sale"
metadata:
  node_type: memory
  type: project
  originSessionId: a0e5e043-bfc2-44d1-9530-9b60efee1be4
  modified: 2026-11-29T21:28:22.964Z
---

On 2026-11-29 the OIH admin-redesign team, while planning the CMA comparable links, found that `GET /search/api/listing?mlsId=<Closed>` gave anyone closePrice, closeDate and contractDate with no sign-in. Only the sold *search* had been gated, since 2026-10-29. The popup also drew sold homes as "For Sale" with Schedule a Showing.

The fix is `_checks/patch_vow_listing_api_gate.py`, shipped in release a16295bb (b5b → gate → cleanup_2026_11_28). Roozbeh deployed it and Rome verified it live.
- A Closed record needs an admin session or a VOW session whose password is less than 90 days old. Otherwise the API returns 401 `sign_in_required` or `password_refresh_required`, and the popup shows a sign-in card whose redirect returns to the same listing (`/vow-access?tab=signin&redirect=/search?mlsId=N`).
- Narges's own sales stay public (`vowOwnListing`: NARGES_AGENT_ID, which is still "", MY_LISTINGS, or a D1 `agent_sold_listings` row).
- `VOW_CLOSED_LISTING_MODE` is the one-line switch to "facts without price".
- An upstream 429/5xx answer returns 502 "Try again". A 404/400 returns "No longer available in the MLS® feed".
- `getCookie` now treats a malformed escape as "no cookie".
- Smoke: `_checks/smoke_vow_gate.cjs`. QA harness: `_checks/qa/vow_gate_harness.mjs`.

**Decision, Roozbeh 2026-11-29:** keep Narges's own sold listings public with their price. She has written seller and buyer consent for each one (RECO Bulletin 5.4). A new sale of hers goes on the public list only once both consents are on file; this is an admin process step, not a code rule. PropTx/RECO status rules are in `_team/reports/2026-11-29-proptx-status-display-rules.md`:
- Expired, Terminated, Withdrawn, Suspended and Hold are never public.
- A leased (closed) rental is VOW-only.
- A conditional deal's contract date is VOW-only, and its price and condition expiry are never shown.

**Follow-up LIVE 2026-11-29 (c8e1979e, `_checks/patch_vow_contract_date.py`):**
- The rental-search leak (lease price and dates in public lists) is closed. Every public list strips the sale fields.
- HAI search is locked to Active.
- Expired, Withdrawn, Hold, Terminated, Suspended, Cancelled and Delete return 404 to everyone except the admin.
- Conditional listings are public, with the contract date for VOW users only and the agreed price never shown.
- HAI home history is scrubbed.
- The sold search is capped at 100 results.

**LIVE 2026-11-30 (Roozbeh deploys, Rome verified):**
- VOW hygiene: email verification before sold data (d56ee698).
- HAI sold search by street (dcb5cd72).
- Q1 "any email counts": an inbox email matched to an inquiry unlocks SOLD ONLY. The client portal, favourites and saved searches still need the link. The owner's tap or reset locks out others (de5a10ac).
- (a+): the email only counts if the address was a non-VOW inquiry or subscriber before both the account and the email (ef421b19).
- Terms/privacy/footer: VOW activity log in D1 (para 19, 2 years, admin export), Terms panel on Home Evaluation sign-up, terms version stored, re-accept dormant (`VOW_TERMS_FINAL_VERSION=""`), Privacy Policy now names PropTx, no Gatineau in email footers (b0161dc2).

Scripts are in `_checks/` and QA sign-offs in `OIH/Admin-Redesign/qa/`.

**Why:** board VOW rules allow sold data only for signed-in account holders, and the gap was readable with a single curl.
**How to apply:** any new endpoint or page that returns a listing by ID must go through the same gate. Show listingId, link by mlsId ([[project_mls_number_display]]). Related: [[project_simplyrets_compliance_upgrade]], [[project_client_portal_home_eval_gate]].

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
