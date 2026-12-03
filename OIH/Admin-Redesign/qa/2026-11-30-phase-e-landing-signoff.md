# QA sign-off: OIH admin phase E, Today as the landing page (2026-11-30)

**Verdict: SHIP.** No blocking or medium defects. Four low findings follow.

## Shas (reproduced by QA)
| File | sha256 (prefix) |
|---|---|
| Live root `worker.js` (D) | a79918aa289c4101 |
| `_checks/patch_admin_redesign_e_landing.py` | 9e623cd0ca4ebf00 |
| `_checks/build/worker.e-landing.js` | 223805d07522623c |

```
apply on a copy of a79918aa -> 223805d07522623c (matches); apply again -> "no change (applied)"
E --remove (F absent)       -> byte-identical to a79918aa
E --remove with F applied   -> "refusing: ADMIN-REDESIGN-F is applied on top of this phase", file unchanged
smoke on the E build        -> 333 passed, 0 failed; admin inline scripts 2/0; node --check ok
```

## Findings (ranked)
**E1. Low (tooling). The remove guards do not cover E and F all the way down.** `LATER_PHASES` is set to:

| Script | `LATER_PHASES` |
|---|---|
| B | [C, D, E, F] (good) |
| C | [D] only |
| D | [] |
| E | [F] |

Yet E's `REQUIRES` names D. Repro: on the E build (or F), `d_closings --remove` succeeds (D's guard is empty), and `e_landing --check` still says "applied". Then `c_buyers --remove` also succeeds on that file. The result is an E/F stack with no C or D, which E's own apply would refuse. Smoke on it passes 318/0, so nothing breaks at runtime: E does not call D's code. The only harm is a stack order that cannot be rebuilt. Fix: C → [D, E, F], D → [E, F].

**E2. Low (UX/a11y). "Ask HAIPA" in the top bar is now HAIPA's only phone entry besides the drawer, and its tap target is 97×32.** It has no extended hit area: elementFromPoint 6 px above it and 5 px below it misses the button. The HAIPA waiting-count badge also left the tab bar (its sync is null-guarded, no error), so on phone the count now shows only in the drawer and in Today's "HAIPA drafts" row. Suggest a 44 px hit area, through padding or `::after { inset:-6px }`, as on the C switch.

**E3. Low (race). A Today rebuild that is already running can re-cache data from before an action.** `logInquiryActivity` deletes `admin_today:v1`. A rebuild that started before the action finishes after the delete and writes its older snapshot back, stale for up to 60 s. This is rare (two admins, or a cron during a rebuild). Optional fix: store `at` and skip the write when a delete is newer, or use a version counter in app_state.

**E4. Low (D1 writes).** L1 adds one `DELETE FROM app_state` to every `logInquiryActivity` call, including cron paths such as the inbound-mail sync and the saved-search tick. Deleting a missing row writes 0 rows, so the real cost is at most one row written per action after each rebuild. That is negligible against D1's write allowance. No KV is used.

## Checks that passed
- **/admin opens on Today.** Phone at 390: active panel `today`, phone title "Today", Today tab active. In the product only one `/api/admin/today` request is made on first open, from `activatePanel('today')` at startup (stack captured). The second request seen in the preview comes from `mock_today.js`'s own 200 ms auto-click, not from product code. Other first-open calls happen once each: needs-action, livechat list, NRG badge, video list.
- **Phone tabs:** Today · Inbox · Chat · Calendar · More, each 72×54 at 360. "Ask HAIPA" in the top bar opens the HAIPA panel, and HAIPA is in the sidebar/drawer.
- **Deep link `#subscribers/occasions`** (the only `/admin#` link in the worker; it is the morning digest's): it lands on Contacts & Occasions with the Occasions sub-tab active, the "More" tab highlighted, and **no** Today request.
- **L1:** `logInquiryActivity` now clears the cache. Every inquiry status, folder and details writer I traced logs through it: applyAutoInquiryStatus, folder move, status change, the HAIPA status tool (single and bulk), saved-search status, comparison finalize/sent/publish, and regenerate. Opening Today always re-reads, painting the last copy first, so a handled row is gone on the next open. Not covered: `syncSavedHomesInquiry` and the new-lead insert. Those only add rows, so a new lead can appear up to 60 s late (acceptable).
- **L2:** the read is bound to `Math.min(z.yearStart, now - 30 days)` (build line 7940), so in January last December's closed and archived rows count in the 7- and 30-day cards.

## Browser (fresh renders of the E and F builds with SAMPLE DATA, :8765)
390 and 360: no overflow, all tabs 54 px tall. Visibility was "visible" throughout. No page console errors.

## Live-only checks (after deploy)
1. Signed in on Narges's phone, /admin opens on Today and makes one `/api/admin/today` call (check the network tab).
2. The 7 am digest's Occasions link lands on Contacts & Occasions › Occasions.
3. Reply to a "Client replied" row, then reopen Today: the row is gone at once.

## Cleanup
No test records. The temporary preview files `_checks/preview/qa-e-stack.html`, `qa-f-stack.html` and `qa-f-noclick.html` have been deleted. The smoke runs rewrote `_checks/SMOKE_OK.other`, as designed.
