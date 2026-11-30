# Phase A (CMA comparable links) + contract-date: QA sign-off, 2026-11-29

**Verdict: PASS WITH NOTES.**
- Comp links are correct on every surface: admin, PDF, client report and the Documents card.
- The new admin route is admin-only.
- Nothing new reaches a signed-out visitor.
- The contract-date add-on closes my earlier finding 4 without gating any live-shaped Active listing.
- One medium defect is new in the contract-date popup logic (finding 1). It is not a compliance hole. I recommend fixing it before deploy because the fix is small.
- Separately, a **pre-existing** leak in the public search results needs its own fix (finding 2). Phase A doesn't touch it.

## Signed-off shas
Base: root `worker.js` = `a16295bbff2208ce7326e588fd1ab8ea177c185f4e497c05ef6667758353fc97` (live).

I rebuilt every file from the scripts, and each matches Tech's file byte for byte.

| Build | sha256 | Smoke |
|---|---|---|
| **worker.phase-a-cd.js (release candidate)** | `0588a331b03d8575ccd101605228031e4031703ab6a33313800d2190fe896cab` | 193/0 |
| worker.contract-date.js (alone) | `a7710c7dc170a81a09170e7f75705bab57763c33667f5f0ce58b9ff43f179401` | 181/0 |
| worker.phase-a.js (alone) | `22bd919dd845ac98060dfdca9dbdb82f075a5e98dc975a25b2f52ad7e0188da0` | 189/0 |
| worker.phase-a-nodocs.js | `5bf30588edaa48f71900ae4733d9048688214766fc0e3ee7c2caf0a146a46e30` | 188/0 |

Scripts:
- `patch_admin_redesign_a_cma_links.py` `ec5fec0f…`
- `patch_vow_contract_date.py` `d4f18e41…`
- `patch_vow_listing_api_gate.py` `dbac7603…` (no change when re-applied on the live base)

## Findings (ranked)
Line numbers refer to the release candidate build.

1. **Medium (new, contract-date popup).** A signed-in VOW visitor, or Narges via her admin session, who opens a Pending / Sold Conditional record sees "Sign in to see this sale".
   - The record also shows a green **Active** badge beside **Sold**.
   - Why: the server correctly returns 200 for them. But `lmApplySoldState` (`:22939`) takes the else-branch for any closed record without closePrice and calls `lmShowGate('sign_in')`. `getListingBadges` (`:22537`) falls through to "Active".
   - Repro: preview `_checks/preview/vow-gate-states-qa-cd1129.html?state=pending_vow`, built from the release candidate. It shows `{"status":"Sold","price":"Sold","badges":"Active","gateState":"sign_in","title":"Sign in to see this sale"}`.
   - Before contract-date, the same record showed as "For Sale", so the old behaviour was wrong too, in the leaking direction.
   - Fix: show the sign-in card only when `l.soldHidden`. Otherwise show the sold header with the contract date, e.g. "Sold conditionally {date}" (Content to word it), and make `getListingBadges` treat status Pending / Sold / Conditional as not Active.
2. **High, pre-existing, outside phase A.** The public, signed-out rental search shows lease prices and dates.
   - Where: `/search/api/results?transactionType=rent`, handled by `handleSearchResults` `:20702`.
   - It returns closePrice, closeDate and contractDate for Active rentals that already have a lease agreed. Live, read-only, today:
     - X14192698 (mlsId 249713961): closePrice 3550, closeDate 2026-12-01, contractDate 2026-11-18
     - X14094766 (mlsId 248755565): closeDate and contractDate
   - The single-listing endpoint gates both (live signed-out GET → 401), so the two endpoints disagree.
   - The search card treats `closePrice > 0` as sold (`:21662`), so the first one should render "Sold $3,550 · Dec 2026" publicly. I confirmed this from the JSON and the code, not by viewing the live page.
   - Fix (Tech): when `sold` is false, null out sale fields in the search results, or apply `listingIsClosedRecord` there.
3. **Low.** "30 Lookup Lane" (MLS X14100002, no mlsId in the snapshot) is linked in the PDF but plain on the client web report.
   - Why: `compLinkFillMlsIds` runs for the PDF and admin only. The client summary (`engineSummaryForClient` `:18825`) never fills it.
4. **Low (copy).** A card Narges unticks reads "Not used · used by HAI · 41% of estimate" (`:28825`), and a pinned rejected comp still reads "below match threshold".
5. **Low (tooling).** `render_cma_links.cjs` has no `OIH_PREVIEW_SUFFIX` and always overwrites Tech's two previews and the sample PDF. I ran a copy with redirected outputs.
6. **Low (process).** Re-applying the gate script on a contract-date build silently removes the contract-date fix; `--check` then says "absent". This is documented in the script. Also, `--check` on the no-docs build reports "partial" (exit 2).
7. **Low (performance, not measured).** The fill query uses `upper(listing_id) IN (…)` (`:15596`), which cannot use the learning_sales primary key. Each versions open, PDF and Documents expand scans the table. Feed ids are already upper-case, so `listing_id IN (…)` with upper-cased binds would work.
8. **Info.**
   - The Summary Analysis table (PDF p16, `:41836`) and the two charts (p7–8) carry no links. Charts are correct per spec A5. The Summary table isn't in A5's list, but the map-page table now links, which is inconsistent. The map table also has no note line.
   - In the grid, row 2's arrow wraps onto its own line.
   - A matchMedia listener is added each time the editor opens (`:28529`). A token guards it, but the listeners accumulate.
   - The Documents label reads "Show comparables" until the first open.

## Item-by-item
1. **Diff review.**
   - Security:
     - `/api/admin/valuations/comps` checks the admin session before any D1 read. My harness tried signed out, a VOW session, forged, empty and malformed cookies: all 401, with zero valuations or learning_sales reads.
     - Admin answers 200 with the 3 used comps (the rejected one left out). Bad id → 400; missing → 404; an older snapshot → `stored:false`; POST is not served.
     - Client pages add only mlsId and MLS® number. No new sold fields reach the client.
   - Links: numeric mlsId only (`^\d{3,15}$`); the MLS® number is displayed and validated (`^[A-Za-z]\d{4,12}$`). Injection, negative, missing and 16-digit values are rejected. PDF URLs are absolute and escaped.
   - The fill: one SELECT, at most 90 binds (300 comps in → 90 binds), no writes. A D1 failure leaves comps unlinked. Nothing to fill → no read.
   - Template literals: the only backslashes are in server-side helpers, plus the old `·`. Every page script parses.
   - The Documents card hunk only appends the disclosure markup. The card's fetch and endpoint are unchanged.
2. **Round trips.**
   - `--without-docs` → full is identical, and full → `--without-docs` is identical.
   - `--remove` is byte-exact for: phase A alone, no-docs, contract-date alone, and either script removed from the combined build.
   - Applying either script twice is identical.
   - Phase A then contract-date equals contract-date then phase A (`0588a331…` both ways).
3. **Smoke and render.**
   - Smoke: 193/0, 181/0, 189/0, 188/0 on the four builds. Root worker.js: 177/0, which rewrote `_checks/SMOKE_OK` (root passes).
   - Inline-script parse is clean on the popup pages, vow-access and the admin/report previews, and on `render_pages` (suffix `-qa-phasea1129`).
   - My PDF render from the release candidate is byte-identical HTML to Tech's regenerated sample.
4. **PDF.** 16 pages, 33 link annotations. Every one is `https://ottawaidealhomes.ca/search?mlsId=N&mls=X…` with the right mlsId for its address. Agent-supplied rows have no link, show "Added by Narges", and the agent note appears.
   - The MLS® number is printed beside each linked address on the grid, Also Considered, Comparable Properties, map and card pages. Pages 7, 8 and 16 are unlinked (finding 8).
   - Grid (p4): all 15 columns visible including Weight; "107d" with no "null km"; no "null", "undefined" or "NaN" anywhere.
5. **End to end against the gate.**
   - Another agent's comp link `/search?mlsId=249855138&mls=X14141344` serves the search page with the deep-link popup. Its lookup signed out is 401 `sign_in_required` (the sign-in card) and returns to the same listing.
   - With a fresh VOW or admin session it is 200 with the sale.
   - Narges's own comps (MY_LISTINGS, agent_sold_listings) are public 200 signed out.
6. **Date fix.** In the browser (zone America/Toronto), 2027-03-01T00:00Z formats as "Mar 2027" with the fix (`:21666`). The old code gave "Feb 2027".
7. **VOW harness.**
   - Phase A alone: 196/4. The 4 are variants 212/213, as expected.
   - Contract-date alone and the release candidate: **200/0**.
   - Active answers are byte-identical to live.

## Contract-date checks (Rome's 4)
1. Variants 212 and 213 (contract date only) are now 401 signed out, photos included.
2. No Active listing becomes gated:
   - The harness no-regression check passes, and the variant matrix is all public: Active New / Price Change / Extension, sales null or all-null, ActiveUnderContract, ComingSoon, RNT, statusText "Conditional" or "Sold Conditional".
   - Live check (read-only): buy 0/746, condo 0/227 and ≥ $1M 0/520 carry contractDate.
   - Rent: 2 of 500 Active rentals carry contractDate. Both also carry closeDate, so the live gate already 401s them; contract-date gates nothing new. They are the source of finding 2.
3. Order-independent and `--remove`-exact (above). Re-running the gate script drops the add-on (finding 6).
4. Status Pending / Sold / Conditional (any case) with no sales fields at all → 401 signed out; a fresh VOW session gets 200.
   - My view: conservative and defensible (Ontario treats conditional sales as sold data).
   - Ask Research to confirm the PropTx/VOW rule for conditional sales, and whether Expired / Withdrawn / Hold (still public) should be gated too.

## Browser (local previews built from the release candidate, :8765)
- **Admin at 1280:**
  - Table addresses are new-tab links (`target=_blank rel=noopener`) with a screen-reader suffix and the MLS® number under them.
  - Use boxes are 32×32, outside the link, with their own aria-label.
  - Agent-supplied rows are plain with a badge; "No listing page found" shows where there is no mlsId.
- **Admin at 390 and 360:** cards, 44×44 Use toggles, links 44 px tall with no overlap, 0 overflow. The line reads "Match 88 · Strong".
- **Ticks across the breakpoint:** I unticked one and pinned one at 1280; both survived 1280 → 390 → 360 → 1280.
- **Documents disclosure:**
  - 44 px button, aria-expanded toggles.
  - One fetch to `/api/admin/valuations/comps?valuationId=31`, no refetch on re-open.
  - Row reads "5607 Trudeau Avenue · sold $822,000 · Mar 2027"; agent row plain; then the "3 comparables" label.
- **Report page at 390:**
  - Sold-home links are `target=_blank`.
  - Tapping a card's address calls preventDefault and opens the popup in place (URL unchanged, "8 Listed Lane").
  - The note shows; 0 overflow.
- **Popup strings:** "Leased $2,400/mo", "Listed $2,500/mo · Lease starts Jan 1, 2027 · 1 day on market", "Closes Mar 1, 2027 · 22 days on market", and the error body "Check your connection, then try again."

## Not verified
- PDF link taps on a real phone (iOS Mail / Files / Gmail, Android Gmail).
- New-tab behaviour in a real browser. The built-in pane opened the link in the same tab, so I verified it by the anchor's attributes only.
- The live rental search card rendering (finding 2; JSON and code only).
- The real learning_sales size (finding 7).
- Real D1 and Browser Rendering.

## Test records and cleanup
No records were created and nothing was sent or deployed.

Files I created:
- `_checks/qa/cma_links_harness.mjs`
- `_checks/qa/vow_contract_date_variants.mjs`
- preview files:
  - `_checks/preview/cma-comps-links-admin-qa1129.html`
  - `_checks/preview/cma-comps-links-report-qa1129.html`
  - `_checks/preview/vow-gate-states-qa-cd1129.html`
  - `_checks/preview/hai-qa-phasea1129.html`, `home-qa-phasea1129.html`, `notfound-qa-phasea1129.html`
- scratch builds and PDFs in the session scratchpad

Also: `_checks/SMOKE_OK` was rewritten by the root smoke run (root passed), and `_checks/SMOKE_OK.other` was rewritten.

---

## Re-check (2026-11-29, late): label "Agent-supplied sale" (Narges). **PASS, signed off**

**Signed-off shas:**
- **Phase A on hygiene: `worker.hygiene-a.js` = `1cbdac72df563ff047a4db11ad4875fb935555efed0b816f52affe809bf733f0`** (hygiene d56ee698 + A).
- **Release order with K: `worker.hygiene-a-k.js` = `534f0b466ace395ddc18991a3511560420484200d9a3e767dcdb369dcb125790`** (K script 61e54e6a, unchanged).
- Also confirmed: `worker.phase-a.js` (root + A) = `cceccdcfb8ce70f5f9ef2ab2feb239b98bc091d46ffc686de34691b2d8e67757`.
- Phase A script = `3f2c9936…`.
- QA rebuilt all three from the scripts and all match.
- Removing K, then A, from hygiene-a-k is byte-exact back to hygiene `d56ee698`; applying A twice is identical.

**The diff against the old A build (a3ea2217) is these strings only: 2 lines.**
- The PDF copy dictionary: `agent` "Added by Narges" becomes "Agent-supplied sale", and `agentNote` becomes "Sales marked “Agent-supplied sale” come from Narges’s own records and have no listing page."
- The admin copy dictionary: the same two keys (`report_agent`, `report_agent_note`).
- The only "Added by Narges" left in the build is an older code comment in root worker.js (live line 6827, about manually added CRM contacts). It is not in phase A and never shown to clients.

**Renders** (`TZ=UTC OIH_WORKER=_checks/build/worker.hygiene-a.js OIH_PREVIEW_SUFFIX=-qa-label node _checks/preview/render_cma_links.cjs`):
- **PDF** (`OIH/Admin-Redesign/previews/cma-comps-links-sample-qa-label.pdf`):
  - 16 pages. "Agent-supplied sale" appears 4 times: grid p4, comparable properties p6, map table p10, the comp's card p15.
  - The full note appears under the grid (p4) and the comparable properties table (p6).
  - **"Added by Narges": 0.** Still 33 link annotations.
- **Grid p4 (rendered to image):** "Agent-supplied sale" sits on one line under "4. 22 Private Sale Road (sample)"; all 15 columns including Weight are visible; the two-line note wraps cleanly. (The row-2 arrow wrap is the earlier cosmetic item, unchanged.)
- **Client report** (`cma-comps-links-report-qa-label.html`, rendered at 390 and 360 px):
  - **"Added by Narges": 0**, overflow 0.
  - The agent-supplied row stays plain ("22 Private Sale Road (sample)"); the web report has never shown this label, by design.
  - The short note "Tap an address to see that home. Sold prices need your free account." is present.
- **Admin preview:** "Added by Narges": 0.

**Harness edit by the lead** (`_checks/qa/cma_links_harness.mjs` lines 104–105): only the expected label strings changed, with the same assertions, so nothing is weakened.

```
cma_links_harness: hygiene-a 50/0 | phase-a 50/0 | hygiene-a-k 50/0
phase_k_harness (hygiene-a-k): 109/0
smoke  hygiene-a 222/0 | phase-a 199/0 | hygiene-a-k 235/0
```

