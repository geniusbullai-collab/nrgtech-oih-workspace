# QA sign-off: OIH admin phase D, Closing soon (2026-11-30)

**Verdict: SHIP, after C, with one rollback caveat (D1).** I found no defects in D's own code above low. The medium item is in the removal tooling, not the product.

## Shas (reproduced by QA)

| File | sha256 (prefix) |
|---|---|
| Base: C build | af36c5bc0e50ba5a |
| `_checks/patch_admin_redesign_d_closings.py` | 07a7eb8387b56e56 |
| `_checks/build/worker.d-closings.js` | 61fb529c5dc98f67 |

```
apply on the C build   -> 61fb529c5dc98f67 (matches); apply again -> "no change (applied)", same sha
D --remove             -> byte-identical to the C build; then C --remove -> byte-identical to live 134ad892
smoke on the D build   -> 328 passed, 0 failed; all 11 "Today (B)" checks PASS
admin inline scripts: 2 parsed, 0 failed; CL_ADMIN_JS: 0 backslashes, 0 backticks, 0 "${"; node --check ok
```

## Findings (ranked by user impact)

**D1. MEDIUM (tooling, rollback safety). The scripts do not enforce "D comes off before C"; neither does "C before B".** On the D build, `patch_admin_redesign_c_buyers.py --remove` succeeds and exits 0. It also removes D's two inline swaps, `layout` and `layout-tail`, because they sit inside C's layout text. That leaves D **partial**: `patch_admin_redesign_d_closings.py --check` exits 2. `node --check` still passes. Smoke on that file gives **317 passed, 2 failed**: "inline swap missing: layout" and "missing: >Closing soon</h2>". The same happens one level down: B `--remove` on the C build leaves C partial (exit 2). `deploy.sh` runs the smoke first, so a broken file would not deploy; the risk is a rushed manual rollback. Fix: in each script's `remove()`, refuse when a later phase's marker is present. That is "ADMIN-REDESIGN-D:BEGIN" for C, and "ADMIN-REDESIGN-C:BEGIN" for B. It mirrors the existing REQUIRES check on apply.

**D2. Low. The API accepts impossible dates.** `CL_DATE_RE` accepts `2026-02-31`. It is stored as typed, and `clDayNum` rolls it to 3 March. The sheet uses `<input type="date">`, so the UI cannot send one; only a direct API call can. Fix: round-trip the date through `Date.UTC` and compare.

**D3. Low. A long non-ASCII inquiry search can return a 500.** `GET /api/admin/closings?q=` builds `%q%` from up to 40 characters. D1 limits a LIKE pattern to **50 bytes**. A Persian or accented search longer than about 24 characters exceeds that, and the query is not wrapped in try/catch, so the request errors instead of returning an empty list. Typical names are short, so this is a note. Fix: cut `q` to 48 bytes, or catch the error and return `{inquiries: []}`.

**D4. Low, carried over from B L1, now mostly closed.** Every D write calls `appStateDelete(env, TODAY_CACHE_KEY)`, and so do C's switch writes. Inquiry replies and status changes still do not.

## Checks that passed
- **Admin-only:** `GET` and `POST /api/admin/closings` call `getAdminSessionUser` first and return 401 before `ensureClTable` or any query. The route is GET/POST only. The cookie is SameSite=Lax. All values are bound. The `q` search strips `%` and `_` and returns only id, name, category, date and address.
- **Validation:** client is required and cut to 40 characters; address is cut to 80; the date must match YYYY-MM-DD; status must be one of the 4 words; inquiryId is parsed as a positive integer. An update of an unknown or removed id returns 404.
- **XSS as rendered** (browser, 390): client and address `<img onerror>` / `<svg onload>` were saved through the sheet (the POST body was exact), and hostile `client` and `address` values were injected into the Today answer for the panel row, the Needs row and the edit-sheet inputs. Everything showed as text: `window.__xss` stayed 0 and no `<img>` was created.
- **Soft delete and outcomes:** "Remove from list" sets `removed_at`; the row stays in D1 and the copy says it can't be undone. "Mark as closed" and "Fell through" set `outcome`. "Move back to upcoming" sends `outcome: null`, which is the undo. Fell-through rows leave Today and stay in All closings.
- **No price anywhere:** there is no price column in `oih_closings`, no price field in the sheet, and none in the panel or card. The sheet text has no "price" and no "$".
- **0–3 day Needs row (rank 3):** one row per open closing due within 3 days. It is red when due today or tomorrow with Conditional or Inspection pending, and amber otherwise. Closings already marked closed are excluded. Browser: "Client 3 closes in 2 days · 14 Sample Lane, Barrhaven · Lawyer docs sent" shows amber between replies (rank 2) and report-ready (rank 4).
- **30-day card:** "Closing in 30 days · 3 · Next: Dec 2", counting upcoming closings only.

## Browser (preview :8765, fresh render of the D build with SAMPLE DATA)
| Width | Overflow | Targets < 44 px | Sheet |
|---|---|---|---|
| 390 | none | none (Today, add sheet, edit sheet) | full screen 390×844; Save/Cancel pinned at the bottom; 4 status chips; "Mark as closed · Fell through · Remove from list" only in edit |
| 360 | none | none | add sheet and All buyers sheet OK |
| 1280 | none | n/a | grid [Active buyers \| My listings] [Closing soon \| Where leads] [Marketing \| Stay in touch], as approved |

Sidebar moves to Inbox, NRG Agent, Calendar and back to Today all worked, with no page console errors.

## Live-only checks (after deploy)
1. Signed out, `GET` and `POST /api/admin/closings` both return 401.
2. Narges adds one closing on her phone, then edits it and removes it. Use a test name with an @nrgtech.ca note, and report the row id for cleanup; the row stays in D1 with `removed_at` set.
3. Today's "Closing in 30 days" card and the Needs row match the closing she added.

## Cleanup
No test records were created, because the browser POSTs went to the preview mock. The temporary `_checks/preview/qa-d-stack.html` has been deleted. The smoke runs rewrote `_checks/SMOKE_OK.other`, as designed.

## Re-check (2026-11-30, after Tech's fixes)

**Verdict now: SHIP (after C).** D1, D2 and D3 are fixed.

| File | sha256 (prefix) |
|---|---|
| `_checks/patch_admin_redesign_d_closings.py` | b3fa639ba91a7fb5 |
| `_checks/build/worker.d-closings.js` | a79918aa289c4101 (reproduced on C 279bdc84; re-apply: "no change") |

```
smoke on the D build: 330 passed, 0 failed
D1  C --remove with D applied  -> "refusing: ADMIN-REDESIGN-D is applied on top of this phase", exit 3, unchanged
    B --remove with C applied  -> "refusing: ADMIN-REDESIGN-C is applied", exit 3, unchanged
    ordered removal: D --remove = C build byte-exact; C --remove = 134ad892 byte-exact  -> FIXED
D2  save closeDate 2026-02-31 / 2026-02-29 / 2026-04-31 -> 400 {"errors":["date"]}; 2028-02-29 and 2026-12-01 -> 200 -> FIXED
D3  ?q= 40 Persian characters and 40 x "é" (D1 mock that throws on LIKE > 50 bytes): patterns cut to exactly 50 bytes,
    200 {"inquiries":[]}; query errors are now caught -> FIXED
    signed out GET -> 401 (unchanged)
```
The live-only checks above still stand.
