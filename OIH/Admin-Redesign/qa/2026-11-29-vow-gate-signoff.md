# VOW listing gate: QA sign-off, 2026-11-29

**Verdict: PASS WITH NOTES.** Nothing blocks the deploy. The security goal is met: a Closed record's sold price, dates and photos reach only an admin or fresh-VOW session, and Narges's own sales stay public. No bypass was found. Active listings are byte-identical to before.

Signed-off files (rebuilt by QA from the scripts; both shas match Tech's build copies):
- **Release:** `_checks/build/worker.release.js` sha256 `650ba0b183f81610bf5913731836092b9e5b443e023c7e886ac9c1e5673be9c4`. Order: working tree (`d145b45b…`) → `patch_b5b_owner_docs.py` → `patch_vow_listing_api_gate.py` → `patch_oih_cleanup_2026_11_28.py`.
- **Gate only:** `_checks/build/worker.vow.js` sha256 `1c9d9d2b58abe195c281694324ae201dbac4234ead88c16583d21b95a2ad33b0`.

Live today (read-only GET, signed out): `/search/api/listing?mlsId=249855138` still answers 200, Closed, with closePrice and contractDate. Nothing is deployed yet.

## Findings (ranked)

1. **Medium (UX; not a leak).** A SimplyRETS outage shows "No longer available in the MLS® feed" instead of the error state with Try again.
   - Where: `worker.release.js:20745`, where `handleGetListing` maps every non-OK upstream answer (503, 429, 500) to 404 `not_found`.
   - The 502 path only fires on a network throw or bad JSON. The mapping is old, but the new popup now shows it as the "gone" state.
   - Harness: SimplyRETS 503 → `404 {"error":"not_found"}`.
   - Fix: return 404 only for upstream 404 (or 400); any other non-OK should return 502 `upstream_error`.
2. **Low (copy).** A leased record's sub-line reads "Listed $2,500/mo · **Sold** Nov 1, 2026".
   - Where: `worker.release.js:22841`, which always uses `sold_on` / `closes_on`, even when the word is Leased.
   - Seen in the browser, `?state=leased`.
   - Fix: add a `leased_on` string and pick it when `lmSoldWord(l)` is Leased.
3. **Low (robustness; fails closed).** A cookie with a broken %-escape (`admin_session=%E0%A4%A`) on a Closed record gets 502 `upstream_error` instead of 401.
   - Why: `getCookie` (`:1161`) calls `decodeURIComponent` unguarded. Photos also return 502 with `photos: []`.
   - No data leaks, but that visitor sees "couldn't load, Try again" forever.
   - Fix: wrap the decode in try/catch and return null.
4. **Suspicion (low, not verifiable offline).** A record with only `sales.contractDate` set is not treated as closed, so it returns contractDate signed out. Examples: Pending / "Sold Conditional", or a non-standard status, with no closePrice and no closeDate.
   - Memory (`project_mls_field_coverage.md`) says sales fields are populated on Closed records only, so this is most likely theoretical.
   - Before adding `contractDate != null` to `listingIsClosedRecord` (server `:20671` and the client copy), confirm Active records never carry it, or Active listings would become gated.
5. **Info.** The popup × close button is 36×36 px, below 44 (`:22229`, older code).
6. **Info (design).** An `agent_sold_listings` row is written only by an admin (`handleAdminSoldListings` checks the session first). An admin who types another agent's MLS® number would make that sale public. This is expected behaviour.

## Exemption checks (vowOwnListing, `:20705`)
- Narges's own Closed listing, signed out: MY_LISTINGS 251 Tofino → 200 with closePrice and public photos. `agent_sold_listings` by mls_id → 200. By MLS® number with a lower-case feed id → 200.
- Another agent's Closed listing, signed out: 401.
- Empty `NARGES_AGENT_ID` never matches a missing or empty agent: both 401. With `NARGES_AGENT_ID` set in a test copy, only that agent's sale is public.
- MLS® number match is exact: a prefix either way, a leading space, or no number all stay 401, photos included.
- A D1 failure leaves D1-listed sales gated (401). MY_LISTINGS still works. A fresh VOW session still gets 200.
- Client-side tricks change nothing; all stay 401:
  - extra query params: `mls`, `agent`, `own`, `exempt`
  - a duplicate `mlsId` (first wins)
  - `Referer`, `X-Forwarded-For`, `CF-Connecting-IP`, other cookies

## Session checks (`/search/api/listing` and `/listing-photos`, mlsId 200 = Closed)
- 200 with sold data: fresh VOW, admin.
- 401 `password_refresh_required` (expired=1 link): stale VOW (100 days), VOW with no passwordSetAt.
- 401 `sign_in_required`:
  - signed out
  - VOW or admin session whose user record is gone
  - forged token, empty token, a cookie name with a prefix (`xadmin_session`), garbage header
- All Closed answers carry `cache-control: private, no-store` and `vary: Cookie`, with no KV writes.
- 401 bodies contain no price, dates, list price or address.
- returnTo is `/search?mlsId=200`; signInUrl is `/vow-access?tab=signin&redirect=%2Fsearch%3FmlsId%3D200`.
- Status spellings caught: "closed" / "SOLD", missing status with sale data, Leased (RNT), Closed with closePrice 0.

## Routes on the release stack (soft-404 and trailing slash)
- `/search?mlsId=200` → 200 search page with the popup gate.
- `/search/?mlsId=200` → 301 to `/search?mlsId=200` (query kept).
- `/search/api/listing/?mlsId=200` → 301 to `/search/api/listing?mlsId=200`, which is still gated.
- `/vow-access/?tab=signin` → 301 to `/vow-access?tab=signin`.
- `/vow-access` → Create account tab by default. `?tab=signin` → Sign In tab plus the listing context line.
- The redirect after sign-in and the Continue link are exactly `/search?mlsId=200`, so no 301 and no lost mlsId.
- `//evil` and `/\evil` redirects are dropped. The `tab` value is not reflected in the page.
- An unknown path → 404. The catch-all swallows no gate route.

## Commands and results
- Harness (mine, `_checks/qa/vow_gate_harness.mjs`, 200 checks):
  - release vs. b5b+cleanup baseline: 188 pass / 12 fail
  - gate-only vs. working tree: 188 pass / 12 fail
  - All 12 failures are findings 1, 3 and 4.
- No-regression: Active, ActiveUnderContract, photos, 404, 400 and 502 answers are byte-identical before and after.
- `node _checks/smoke.cjs _checks/build/worker.release.js` → 175 passed, 0 failed.
- `node _checks/smoke.cjs _checks/build/worker.vow.js` → 166 passed, 0 failed. Root `SMOKE_OK` untouched; these runs wrote `SMOKE_OK.other`.
- `_checks/qa/vow_gate_pages_parse.cjs` on both builds: every inline script parses on the 7 popup pages and 4 /vow-access variants. The served popup script carries the regex and the middle dot verbatim.
- Inserted page-script blocks contain 0 backslashes, 0 backticks and 0 `${`. The only `${` is the server-side vow-context interpolation.
- `OIH_WORKER=…release.js OIH_PREVIEW_SUFFIX=-qa-vow1129 render_pages.cjs` (8 pages): all inline scripts parse.
- Patch script, `--remove` and idempotency:
  - `--remove` restores the exact original bytes on all three stacks (working tree, b5b, full release).
  - Applying twice is identical.
  - `--check` exits 0 (applied) or 1 (absent). With no path argument it exits 64.

## Browser
Preview rendered from the release build: `_checks/preview/vow-gate-states-qa-vow1129.html` on :8765. Checked at 375, 360 and 1024 px, light theme, `visibilityState` visible.
- Every state at every width: horizontal overflow 0 (page and panel).
- Sign-in, refresh, gone and error cards:
  - every link and button is 44 px tall
  - focus lands on the card title
  - links point to /vow-access with tab=signin, tab=register or expired=1, plus the redirect
- Sold: "Sold $822,000" and "Listed $849,900 · Closes Mar 1, 2027 · 22 days on market". No For Sale, CTA row, WhatsApp, mortgage calculator or form.
- Active: unchanged.
- Close drops mlsId and mls from the URL and leaves other params: tested with ×, Escape, the backdrop, the "Search homes for sale" link, the error card's Close, and Close while loading. Try again re-fetches once.
- Console: the only errors are cross-origin errors from WordPress chrome assets on 127.0.0.1. None come from the gate.

## Not verified
- Real SimplyRETS answers for Pending / conditional records (finding 4).
- The real KV/D1 and the edge, so no Cloudflare caching layer was tested.
- Dark mode (OIH pages are light-only).
- A real phone.
- The live site after deploy: Ops should GET mlsId 249855138 signed out and expect 401.

## Test records and cleanup
- No test records were created and nothing was sent.
- Files created:
  - `_checks/qa/vow_gate_harness.mjs`
  - `_checks/qa/vow_gate_pages_parse.cjs`
  - `_checks/preview/*-qa-vow1129.html` (9 files)
  - `_checks/SMOKE_OK.other`
  - scratchpad copies
