# VOW contract-date follow-up: QA findings on eff8cb87 (before final sign-off)

**Status: FIX FIRST against Research's PropTx/RECO rules. This is not a sign-off yet.**
- Rome's original asks pass on `worker.contract-date.js` eff8cb87:
  - the public sale-field strip
  - the HAI status lock
  - the finding-1 popup
  - the round trips
- Research's rules, added mid-pass, expose three high items: two in the gate (findings 1 and 2) and one in VOW sign-up hygiene (finding 3).
- The final sign-off waits for Tech's next candidate. The script on disk has already moved to `d4b77064…` (16:31), after this build.

## Builds (rebuilt by QA from the scripts on live a16295bb; all match Tech's)

| Build | sha256 | From script |
|---|---|---|
| worker.contract-date.js (candidate reviewed) | `eff8cb87076fedfa23f524ed8618f92dc614c09e1576d1cc5c466492d965a560` | contract-date `d8fa4866…` |
| worker.phase-a-cd.js | `7a12f4c714fb688bae4dc3d75d2327d19176aaaa60db67ac8b26365d4d39e5af` | + phase A `c7d4dcf1…` |
| worker.phase-a.js | `552bcf01c82a9ab0a7393927e8d62a75554498f45453d1ec9d0a6c6fcb8ef2eb` | phase A |

Round trips:
- Phase A then contract-date equals contract-date then phase A (`7a12f4c7…` both ways).
- `--remove` is byte-exact in every direction.
- Applying twice is identical.
- The gate script makes no change on live.

## Findings (ranked)

1. **High (Research rule 1): Expired / Withdrawn / Hold / Terminated / Cancelled / Delete are fully public by ID.**
   - `/search/api/listing?mlsId=` and `/listing-photos` return 200 with the full record and photos, signed out.
   - The popup renders such a record as **For Sale** with Schedule a Showing and the mortgage calculator.
   - Evidence: `_checks/qa/vow_status_rules.mjs`, rows 1–6 → `200 200`; preview state `expired_public` → `For Sale`, CTA shown.
   - Lists can't surface them: every list query is Active-only (below).
   - Not verified: whether the live feed actually delivers such records. No real Expired, Withdrawn or Hold mlsId is reachable without feed credentials, and Research's probe suggests SimplyRETS ignored `status=Expired`.
   - The script leaves these exactly as live, per Rome's earlier order (variants 30–32 equal the baseline).
2. **High (RECO rule 3): the agreed price of a conditional deal reaches signed-in VOW and admin users.**
   - `/search/api/listing` returns closePrice and closeDate for Pending / Sold Conditional (row 21: 640000) and Leased Conditional (row 25: 2450).
   - The popup shows **"Sold $640,000 · Closes Jan 15, 2027"** (state `pend_price_vow`).
   - The live leak-shaped Active rental shows **"Leased $3,550/mo · Lease starts Dec 1, 2026"** to a VOW user (state `leak_vow`). Whether that lease is firm or conditional is unknown.
   - HAI `get_home_history` treats any record with closePrice as sold (`closed = !!l.closePrice`, `buildListingEpisodes`). A Pending record with a price would reach a VOW user as a sale price (code read, not run).
   - Research says the feed holds only 2 Pending rows, but X14192698 is live today.
3. **High, pre-existing (VOW hygiene a): no email verification before sold data.**
   - `handleVowRegister` (`:1222`) creates the VOW session in the same response, with `passwordSetAt: now`.
   - Any fresh sign-up, including the Home Evaluation path, sees sold data immediately. Policy para 7(a) requires a verified email first.
4. **Medium, pre-existing (VOW hygiene b): the sold search is not capped at 100.**
   - Stub feed with full pages: `transactionType=sold → HTTP 200, listings returned: 1000, feed calls: 10`. Para 28 caps it at 100.
5. **Medium (VOW hygiene d): the Terms of Use page is still a draft.**
   - Live `/vow-access` (read-only GET today) still shows **"DRAFT — PENDING BROKERAGE REVIEW"**, and registrations record `termsVersion: "draft-2026-08-17"`.
6. **Medium (Research rule 3, over-gating, not a compliance risk).**
   - Conditional records are gated whole for signed-out visitors: Pending, ActiveUnderContract with a contract date, and the Active rental with sale fields. Research says the listing, list price and DOM may stay public and only the contract date is VOW-only. Product call.
7. **Low (popup labels).**
   - ActiveUnderContract + "Sold Conditional" shows an **Active** badge under a "Sold" header (state `auc_vow`).
   - The Active rental with sale fields shows "Price Change · Active" badges with a "Leased" header.
   - The conditional header word is "Sold". Research suggests "Sold Conditional" as the label.
8. **Low (VOW hygiene c).**
   - The 90-day rule is enforced at every sold-data site (`:20657`, `:20700`, `:40466`, `:40529`, Home Eval `:19315`).
   - The voluntary password change (`handleVowResetPassword`) accepts the same password again, so the 90-day "refresh" can be a no-op.
9. **Info.**
   - The `/search` sold filter refuses an admin-only session (401). Narges has no VOW account, so she can't run the sold search. Older behaviour.
   - Smoke on disk is now the next revision's: on eff8cb87 it gives 180 passed / 5 failed, and all 5 failures are the not-yet-built checks: "VOW classes", 404 for never-public statuses, the `VOW_OWN_SALES_PUBLIC` switch, popup classes, and list price public. Tech's 183/0 can't be reproduced with the current smoke file.

## Rome's asks: results on eff8cb87

1. **Sale-field sweep.** `_checks/qa/vow_sale_field_sweep.mjs` gives **109/0** on contract-date alone and on phase-a-cd.
   - Every public list route, signed out, carries no closePrice / closeDate / contractDate. Routes covered:
     - buy, rent and condo rent; a bare query; Sold/SOLD/lease spellings
     - crafted `status=Closed` / `status=Expired` URL parameters (ignored)
     - commercial lease, sale and default
   - The fixture matches the live leak: Active rental, closePrice 3550, closeDate 2026-12-01, contractDate 2026-11-18.
   - The HAI `search_listings` and `search_commercial_listings` client payloads and the model-facing tool_result summaries carry no sale values either.
   - The live baseline (a16295bb) leaks on the same fixtures (rent and synthetic buy).
   - The VOW sold search is 401 signed out or stale, and 200 with closePrice and closeDate for fresh VOW.
   - Other bulk paths:
     - saved searches use a fixed shape with no sale fields
     - favourites suggestions are admin-only
     - market analytics has no input and is Active-only
     - community and city pages call `/search/api/results`
   - Live (read-only, 2026-11-29T21:31Z): rent search, 500 results, **the 2 leaking records are still there** (X14192698 closePrice 3550 / closeDate / contractDate; X14094766 closeDate / contractDate). Buy 738, condo 220, commercial lease 100, sale 100: all Active, 0 sale-field records. The post-deploy check is meaningful.
2. **HAI tool input.** 14 crafted inputs × 2 tools, all with feed status Active, and no sold record reaches the client or the model. The inputs:
   - status `Closed`, `Sold`, `cLoSeD`, an array, `Closed&status=Expired`, `Expired`, `Withdrawn`, `Hold`, `Pending`, an object
   - `transactionType: sold`
   - `addressQuery` / `area` with `&status=Closed`
   - `search_sold_listings`: signed out and stale give nothing; fresh VOW gets data (gate intact).
   - `get_market_analytics` takes no input. `get_home_history` signed out gives no sold price.
   - Values are URL-encoded via URLSearchParams, so they can't be smuggled into the query.
3. **Finding-1 popup.**
   - Signed in on Pending: Conditional badge, "Listed $849,900 · Conditional sale · Nov 20, 2026 · 9 days on market", no sign-in card, no Active badge.
   - Signed out: sign-in card.
   - Active: unchanged (For Sale, buttons, mortgage).
   - The agreed price on a conditional deal is finding 2; badges are finding 7.
4. **Expired, Withdrawn, Hold.** Unchanged by the script, as Rome ordered (see finding 1 for what that means under Research's rules).
5. **Round trips and render.**
   - Round trips as above.
   - `render_pages` (suffix `-qa-cd3-1129`) and all inline scripts parse.
   - My page-parse script's one "FAIL" is its own stale string check (popup-dom changed the line on purpose).
   - VOW harness 200/0 (contract-date alone and phase-a-cd); variants all hold; CMA links harness 50/0 on phase-a-cd; phase-a smoke 189/0.

## Research's added checks
- **Statuses our code queries.**
  - Residential lists: `Active` by default. `Closed` only from internal callers: the VOW sold search, Home Eval sold comps and engine boxes.
  - Commercial: `Active`. Analytics: `Active`. HAI: forced `Active`.
  - HAI history: `Active, Pending, Closed`, with Pending and sold hidden signed out.
  - Admin MLS lookup: `Active, ActiveUnderContract, Pending, Closed`.
  - Nothing queries Expired, Withdrawn or Hold. The by-ID route has no status filter (finding 1).
- **Leased (closed) is keyed on Closed and sale fields, not on the word "Sold".** A Closed record with no statusText is gated (row 11). Leased RNT is gated, and VOW gets the lease price. Lists never return Closed signed out.
- **Conditional rules:** findings 2, 6 and 7. The condition expiry date isn't in our feed fields (simplifyListing has none), so it can't show.
- **VOW hygiene:**
  - (a) no email verification: fails (finding 3)
  - (b) no 100 cap: fails (finding 4)
  - (c) 90-day rule enforced (finding 8 is a minor gap)
  - (d) Terms still a draft (finding 5)
- **Own-sale exemption:** untouched in eff8cb87.

## Not verified
- Whether the live feed delivers Expired / Withdrawn / Hold, or Pending rows with a price.
- Whether X14192698 is a firm or a conditional lease.
- Real D1/KV/SimplyRETS.
- HAI `get_home_history` with a priced Pending record (code read only).

## Files and cleanup
No records were created and nothing was sent or deployed. Read-only live GETs only.

New QA files:
- `_checks/qa/vow_sale_field_sweep.mjs`
- `_checks/qa/vow_status_rules.mjs`
- previews: `_checks/preview/vow-gate-states-qa-cd3-1129.html`, `hai-`/`home-`/`notfound-qa-cd3-1129.html`

---

## Final (2026-11-29, evening): **PASS, signed off**

**Signed-off sha:** `_checks/build/worker.contract-date.js` = **`c8e1979ec461e261832ee46776e51d00f433c7dd487db84d00d613063118f8f7`**
- Built from live root worker.js (`a16295bb…`) + `_checks/patch_vow_contract_date.py` `c72d6baa…`.
- QA rebuilt it from the scripts, and it matches Tech's file byte for byte.

Also confirmed, for the later phase A release:
- `worker.phase-a-cd.js` = `3df23840b5c710f29e09faabb432f1890270aa11749309b35e6395ee32986c54`. Phase A then contract-date and the reverse both give this.
- `worker.phase-a.js` = `552bcf01…`, unchanged.

Round trips:
- `--remove` is byte-exact in every direction: contract-date alone, either script removed from the combined build, both removed.
- Applying either script twice is identical.
- The gate script makes no change on live.

### Results

```
smoke  contract-date 187/0 | phase-a-cd 199/0 | phase-a 189/0
gate harness (vow_gate_harness)            contract-date 200/0 | phase-a-cd 200/0
variants (Tech-updated expectations)        contract-date: all expected outcomes hold | phase-a-cd: all hold
sale-field sweep (vow_sale_field_sweep)     contract-date 109/0 | phase-a-cd 109/0
status rules (vow_status_rules, extended)   contract-date: all Research rules hold (19 records) | phase-a-cd: all hold | live base: 14 mismatches
sold cap (vow_sold_cap)                     contract-date: cap holds everywhere | live base: 1000 listings / 10 feed calls
HAI history scrub (hai_history_scrub)       contract-date ok/ok | live base: conditional price 641234 reaches a VOW user
CMA links harness                           phase-a-cd 50/0
render_pages -qa-final-1129 + popup preview: every inline script parses (the page-parse "FAIL" is QA's own stale string check)
```

### Research's rules on c8e1979e
- **Never public:** listing and photos give 404 to signed-out and VOW, and 200 only with an admin session. Covers:
  - Expired, Withdrawn, Hold, Cancelled, Delete
  - Terminated or Suspended in statusText, including on a record whose status reads Active
  - The popup shows "No longer available in the MLS® feed".
- **Leased and closed:** VOW-only, keyed on status Closed or sale fields, never on the word "Sold".
  - Closed with no statusText, Closed Leased RNT, and status "Sold" with a price: all 401 signed out.
  - VOW gets the sale; admin gets 200.
- **Conditional** (Pending, ActiveUnderContract, CONDITIONAL, Sold Conditional Escape, Leased Conditional, an Active record carrying sale fields such as the live X14192698 shape):
  - The listing is public (200, photos 200) with list price and DOM.
  - Signed out: closePrice, closeDate and contractDate are all null.
  - VOW: the contract date is kept and **closePrice is null**. Admin: closePrice also null.
  - Popup: "Conditional" label and badge, the list price, "Conditional sale" signed out or "Conditional sale · {date}" for VOW. No agreed price, no sign-in card, no Active badge.
  - HAI `get_home_history` sends the conditional row as "Sold conditionally or pending" with no price, even to VOW.
- **Condition expiry:** no expiry-like key in any by-ID answer (signed out, VOW or admin), and simplifyListing carries no such field.

### Earlier findings
- 1 (never public), 2 (agreed price), 6 (conditional over-gated) and 7 (badges): **fixed**.
- 4 (sold cap): **fixed**.
  - `/search` sold: 100 results, at most 3 feed calls.
  - Crafted `vowCap=false`, `limit`, `offset`, `pages`, `maxTotal`, `status` and multi-area params change nothing.
  - HAI `search_sold_listings` with `{vowCap:false}`, `{limit:1000}`, multi-area, or rent/Active input: still at most 100 results and at most 3 calls.
  - `vowCap` is only ever set server-side.
- 3, 5, 8 and 9: not in this package (the VOW hygiene package), so still open:
  - 3: no email verification
  - 5: the Terms page still a draft
  - 8: the same password is accepted on refresh
  - 9: admin can't run the sold search

### Review of Tech's change to my variants harness
- The expectations encode Research's rules correctly:
  - conditional is "public-stripped": signed-out 200 with every VOW field null; VOW 200 with closePrice null and the contract date kept
  - Expired, Withdrawn and Hold are 404 for both signed-out and VOW
  - status "Sold" is gated
- Gaps: row 5 (Active + "Sold Conditional") is still unasserted ("public?"), and the harness doesn't test the admin exception. I covered both in `_checks/qa/vow_status_rules.mjs`, which asserts every class, including admin 200 on never-public and admin closePrice null on conditional.

### Notes (not blocking)
- `fetchListingPhotosGated` is now dead code (defined, never called).
- The conditional sub-line no longer shows days on market. DOM is allowed public by the rules, but nothing shows it here.
- The conditional popup keeps Schedule a Showing / Request Information, which suits live inventory. The mortgage calculator is hidden.
- Post-deploy check (live today): rent search still returns X14192698 (closePrice 3550, closeDate, contractDate) and X14094766 (closeDate, contractDate). After the deploy, all three fields should be null on both, and `/search/api/listing?mlsId=249713961` signed out should answer 200 with those fields null.

### Files
- QA harnesses:
  - `_checks/qa/vow_sold_cap.mjs` (new)
  - `_checks/qa/hai_history_scrub.mjs` (new)
  - `_checks/qa/vow_status_rules.mjs` (extended with assertions and admin)
- Previews:
  - `_checks/preview/vow-gate-states-qa-final-1129.html`
  - `hai-`, `home-`, `notfound-` and `narges-qa-final-1129.html`
- No records were created, nothing was sent, nothing deployed.
