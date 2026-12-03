# QA sign-off: OIH admin phase B, Today page (2026-11-30)

**Verdict: SHIP.** No blocking or high defects. Three low findings and one stale preview file below; none needs to hold the deploy. The live-only checks at the end are still open.

## Shas (reproduced by QA)

| File | sha256 |
|---|---|
| Live root `worker.js` | b0161dc22a1ae2193709a0364a2616652e060db08f5d0a8bab2b60435546267f |
| `_checks/patch_admin_redesign_b_today.py` | 0301f5a2ad3e362ccf7a786322290669ecd09c40a093fd5c96d08a46e67364f1 |
| `_checks/build/worker.b-today.js` | 134ad892fb85d8f8fc5f6e22de416bb40e486d9723eb22c858d92b8354653aa1 |

```
apply on a copy of b0161dc2       -> 134ad892fb85d8f8   (matches build)
apply again                       -> "no change (applied)", 134ad892fb85d8f8   (idempotent)
--check                           -> exit 0
--remove                          -> b0161dc22a1ae219, cmp vs worker.js: identical (byte-exact); --check -> exit 1
node --check patched copy         -> ok
node _checks/smoke.cjs _checks/build/worker.b-today.js -> 313 passed, 0 failed (all 11 "Today (B)" checks PASS)
admin page inline scripts: 2 parsed, 0 failed; privacy page: 1 parsed, 0 failed
TODAY_ADMIN_JS: 0 backslashes, 0 backticks, 0 "${"
```

## Security and the 60 s cache

- `GET /api/admin/today` calls `getAdminSessionUser` first and returns 401 before any cache read, D1 query or fetch. That helper reads only the `admin_session` cookie and the `admin:session:*` KV key, so a VOW `vow_session` cookie cannot get in. The route is GET only.
- The cache is **one shared key** (`admin_today:v1`), not one per admin. Only `admin.firstName` is set per request, after the cache read. That is acceptable because the OIH admin has no per-admin data scoping: every admin already sees every inquiry in the Inbox. No non-admin route reads `app_state` by a caller-supplied key: every other reader puts its own prefix in front (`vow:verify:`, and so on), so `admin_today:v1` cannot be reached by a client.
- The cached blob holds up to 20 full inquiry rows (`SELECT *`: phone, message, details_json) for the row buttons. See L3.

## Findings (ranked by user impact)

**L1. After Narges acts, Today can show the old picture for up to about 60 s (low, UX).** Repro (code): reply to a "Client replied" row in the Inbox, then reopen Today within 60 s. `todayOnOpen` (patch line 745) re-renders the in-page data while it is under 60 s old, and the server cache (line 321) is never cleared by a status change or a reply. The row she just handled is still listed. Expected: the handled row is gone. Suggested fix: have the inquiry status, reply and archive handlers call `appStateDelete(env, "admin_today:v1")`, and drop the in-page copy when the Inbox changes something. Or accept it and say so in the guide for Narges.

**L2. In January the "New inquiries · 7 days / 30 days" card leaves out last December's closed or archived inquiries (low, numbers).** Patch line 185 fetches `status NOT IN ('closed','archived') OR created_at >= yearStart`. The 7-day and 30-day windows (line 96) reach back into the previous year, so closed or archived rows from last December are never read. Each date from 1 to 30 January undercounts. Suggested fix: bind `min(yearStart, now - 30 days)` in place of `yearStart`.

**L3. Possible count drift against the Inbox badge at high volume; inquiry details copied into `app_state` (low, suspicion, needs a live check).** The badge reads up to 500 open rows. Today reads up to 1500 rows of "open OR created this year", newest first. That includes the auto-archived VOW registrations from this year. If this year's rows ever pass 1500, old open inquiries fall off and "Waiting on you" ends up lower than the badge. Separately, the 60 s cache row stays in D1 after it expires and is only overwritten by the next build. That keeps a second copy of up to 20 inquiries' contact details, and of the `details_json` of comparison inquiries, at rest. Suggested fix: count the open rows in their own query, as the badge does, and store only `id`s in the cache, fetching the rows when a button is tapped.

**L4. The committed preview is one string behind the build (cosmetic).** `OIH/Admin-Redesign/previews/phase-b-today.html` has `t.needs.nrg.sub` = "New since you last opened this tab". The build, and a fresh render, have "New since you last opened the NRG Agent tab", which matches the microcopy section "NRG Agent row (2026-11-30)". Re-run `node _checks/preview/render_admin_today.cjs` before showing it again.

Not defects, noted: there is no Home Evaluation "report ready" status in `INQUIRY_STATUS_FLOWS`, so rank 4 only ever shows comparisons; the `t.needs.report.*.eval` keys are unused. Rank 2 uses the existing `client_replied` status rather than comparing inbound and outbound mail itself, which is the same rule the Inbox uses.

## Source correctness against PLAN §2.2–2.4 and UX spec §N

- **Ranking:** new (grouped, up to 3 categories) > client replied (one per client, oldest reply first, grouped from 4 up) > report ready > MLS PDFs > other waiting (grouped, excluding ranks 1/2/4/5) > HAIPA (grouped, oldest first) > Video Studio > NRG Agent. This matches §N. The browser order matched it too.
- **Counts:** "Waiting on you" uses the same rule as `handleAdminInboxNeedsAction`, through `inquiryStatusNeedsAction` or the comparison stage `awaiting_mls`/`ready`. In the browser the sidebar Inbox badge showed 4 and the card showed 4. Small differences: Today does not run the one-time VOW auto-archive backfill (already done live), and it has different LIMITs (see L3).
- **NRG row:** reads `#nrgk-nav-badge` textContent, so "9+" is shown as "9+ new …". A MutationObserver re-renders the row when the badge changes. The server code has no NRG bridge call (the patch asserts this as well). In the browser the row appeared at sort position 7900 with a badge of 2. After the NRG Agent tab was opened the badge cleared, and the row and the headline count dropped from 6 to 5.
- **Degradation:** each source runs in `todaySafe` with an 8 s race, and a throw becomes `{ok:false}` for that section only. In the browser with `?state=fail`, every section showed its own "couldn't load / Try again" and the rest of the page rendered.

## Browser pass (preview server :8765, a fresh render of build 134ad892 with SAMPLE DATA)

| Width | Horizontal overflow | Tap targets < 44 px | Notes |
|---|---|---|---|
| 390 | none (scrollWidth 390) | none | 5 rows + "Show 1 more" (cap 5); the 6th is the NRG row |
| 360 | none (scrollWidth 360) | none | no clipped text |
| 1280 | none | header links are 28 px tall (desktop only, acceptable) | 4 number cards in one row |

- Navigation: the phone drawer was opened with a real tap on "Open menu"; Today is first in the list. Drawer → Inbox → drawer → Today both worked, and the drawer closed each time. The sidebar was also used to go Inbox → NRG Agent → Calendar → Today: each panel became active and rendered its content, with no overflow.
- "Reply" on a client-replied row opened the existing Inquiry Details sheet for that client.
- Empty state (`?state=empty`): every section showed its empty copy, and the header read "Nothing needs you right now".
- Console: no page errors. The only errors were cloudflareinsights CORS failures on localhost (environment, not the app).
- Not checked: dark mode (the admin has no dark theme); a real phone; animation (the page has none).

## Privacy Policy line

The rendered `/privacy-policy` now reads: "…a REALTOR® with Royal LePage Team Realty, Brokerage, serving Ottawa, including Kanata, Nepean, Barrhaven and Orléans. This…". It reads well and has 0 "Gatineau". The `<!-- ADMIN-REDESIGN-B … -->` marker is an HTML comment in the public page source. It is not visible on the page, which is the same practice the email footer already follows.

## `_checks/smoke_vow_terms_privacy.cjs` line 324

`if (marker absent) has('Orleans, and Gatineau.'); else has('serving Ottawa, including Kanata, Nepean, Barrhaven and Orl&eacute;ans.');`

**This does not weaken the check.** In both states it still asserts one exact intro string, and the "no Gatineau" rule on the privacy page is enforced by the smoke_admin_today Privacy check. The only small gap: the branch is keyed on the marker comment. If someone later edits the intro and keeps the marker, the old-text branch is never exercised again. That is acceptable.

## Live-only checks (after Roozbeh deploys)

1. Signed out: `curl -s -o /dev/null -w '%{http_code}' https://ottawaidealhomes.ca/api/admin/today` should return 401, and the same with only a `vow_session` cookie.
2. In the admin on her phone: the "Waiting on you" number equals the Inbox badge, and the page loads in under about 8 s on a cold cache.
3. Read-only D1: `SELECT COUNT(*) FROM inquiries WHERE created_at >= <Jan 1 2026 ms>` stays well under 1500 (L3), and `length(value)` of `app_state` key `admin_today:v1` is modest (well under D1's 2 MB value limit).
4. `/privacy-policy` shows the new intro line and the page's inline scripts parse.
5. The NRG row appears when the K badge is above 0 and disappears after the NRG Agent tab is opened.

## Cleanup

- QA created no test records: no D1, KV or network writes, nothing sent.
- The smoke run against the build rewrote `_checks/SMOKE_OK.other`, as it is designed to.
- The temporary `_checks/preview/qa-b-today.html` (a fresh render used for the browser pass) has been deleted.
