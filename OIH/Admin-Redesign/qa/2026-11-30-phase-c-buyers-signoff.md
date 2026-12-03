# QA sign-off: OIH admin phase C, Active buyers (2026-11-30)

**Verdict: FIX FIRST (one medium finding, C1).** Everything else is low. Once C1 is fixed, or Roozbeh accepts the risk after the live count below, C can ship.

## Shas (reproduced by QA)

| File | sha256 (prefix) |
|---|---|
| Live root `worker.js` (B) | 134ad892fb85d8f8 |
| `_checks/patch_admin_redesign_c_buyers.py` | c5a6daa4e7e0b9e5 |
| `_checks/build/worker.c-buyers.js` | af36c5bc0e50ba5a |

```
apply on a copy of 134ad892 -> af36c5bc0e50ba5a (matches the build); apply again -> "no change (applied)", same sha
--remove on the C build      -> byte-identical to 134ad892 (cmp clean)
smoke on the C build         -> 322 passed, 0 failed; all 11 "Today (B)" checks still PASS (B intact)
admin inline scripts: 2 parsed, 0 failed; BX_ADMIN_JS: 0 backslashes, 0 backticks, 0 "${"
```

## Findings (ranked by user impact)

**C1. MEDIUM. Above about 98 active buyers, every buyer loses "last contact" and "pre-approved".** In `bxLoad` (patch lines ~229–234), `emails` is capped at 300. Those emails are bound into three `IN (...)` queries: pre-approval, outbound mail, and inquiry_activity (that one adds 2 more parameters). D1 accepts at most **100 bound parameters per query** (Cloudflare D1 limits page, confirmed today). Above 100 people, or 98 for the activity query, each query fails. Each failure is swallowed by `() => []`. As a result every buyer gets `lastTouch = null` and loses "Pre-approved", and most rows turn into amber "No contact in N days". The Needs row then counts nearly everyone. Nothing errors, so nobody notices. The smoke cannot see this because its D1 mock has no parameter limit. Fix: split each list into chunks of at most 90 (or 98 minus the extra parameters) and merge the results. Live check: count today's active buyers (see the bottom of this file).

**C2. Low. Look-alike sender domains count as ShowingTime.** The mailbox filter is `lower(counterpart_email) LIKE '%showingtime.com'`, which also matches `x@notshowingtime.com`. Anyone who mails Narges from a look-alike domain, with subject "SHOWING CONFIRMED | <address> Mon, 11/30 2:30 PM" and a known client's email in the body, adds that client as "Showing today" and puts the address on Today's schedule. This is admin-only display and all of it is escaped (see the XSS test below), so the impact is noise, not a leak. Fix: `LIKE '%@showingtime.com' OR LIKE '%.showingtime.com'`.

**C3. Low. "Last contact N days ago" is shown for someone who was never contacted.** When there is no `lastTouch`, `quietDays` is counted from the first signal. Example: a buyer first seen 8 days ago with no outbound email or activity shows "Last contact 8 days ago" (reproduced in node: `add8_noTouch -> {"key":"lastcontact","n":8}`). Suggest using the "New this week" style wording, or "No contact yet", when `lastTouch` is null. Related: showings, meetings and inbound replies do not count as contact. Only outbound mail and the `draft_sent` / `follow_up_email` activity types do. So a buyer Narges showed a house to yesterday can still read "No contact in 12 days". Confirm with UIUX that this is intended.

**C4. Low. Calendly call volume.** C adds a second `fetchCalendlyEvents` per Today rebuild, covering 30 days back to 30 days ahead. Each call is users/me + scheduled_events (count=50, no paging) + one `/invitees` call per event, in parallel. With B's call for today only, a cold rebuild costs about 4 + (events today) + (up to 50) Calendly requests. That happens about once a minute while the page is open, plus once after each switch change, which clears the cache. It stays well within Workers Paid's 1000 subrequests per request, but it is wasteful. Two side effects: (a) when more than 50 events fall in the 60-day window, the newest ones are dropped (the list is sorted by start ascending), and those are exactly today's and upcoming meetings; (b) B's schedule call and C's call fetch the same events twice. Fix: make one 60-day call, share it between B and C, and cache the invitee lookups.

**C5. Low. The parser accepts impossible dates and is slow on extreme whitespace.** "Mon, 13/45 99:99 PM" is accepted and becomes 2027-02-14. A 30,000-character subject made of tabs took 372 ms (other hostile inputs of 15k–39k characters took 0 ms). Real subjects are short, so this is only a note. Fix: reject a month above 12, a day above 31, an hour above 12 or minutes above 59, and cut the subject to 300 characters before parsing.

**C6. Low. `MAX(details_json)` picks the pre-approval area by string order, not by date.** Someone with two pre-approvals may show the older area.

Note: `GET /api/admin/active-buyers?email=` puts a client email in the URL (it ends up in Cloudflare request logs). It is admin-only, so this is a note.

## Security
- `GET` and `POST /api/admin/active-buyers` call `getAdminSessionUser` first and return 401 before any D1 access. The `admin_session` cookie is `HttpOnly; Secure; SameSite=Lax`, so a cross-site POST carries no cookie. **A non-admin cannot flip the switch.** The email must match `BX_EMAIL_RE`; `on` accepts only true, false or null; name is cut to 120 characters; all values are bound. A change clears `admin_today:v1`.
- The parser only reads `mailbox_messages`; it writes nothing. Its output (the address, plus a client name from OIH's own inquiries) reaches only the admin Today answer. Hostile text in the browser: buyer names, the schedule address and client, and the Needs row were all injected with `<img onerror>`. Everything rendered as text: `window.__xss` stayed 0 and no `<img>` elements appeared.

## Rules checked
- 14-day bands (node): first signal under 7 days gives "New this week"; 7–13 days gives "Last contact"; 14 or more without a pre-approval gives "Needs pre-approval". 10 or more quiet days gives amber "No contact in N days", which comes before "Pre-approved". This is first-match order, as in PLAN 4.3. The Needs row (rank 8, grey) carries n = quiet buyers and names the longest-quiet one. Its copy is "{n} buyers not contacted in 10+ days" / "Longest: {name} · {n} days".
- Switch "off" wins over every signal; "on" adds the person; null means automatic. Nothing is deleted.

## Browser (preview :8765, fresh render of the D build, which carries C, with SAMPLE DATA)
| Width | Overflow | Targets < 44 px |
|---|---|---|
| 390 | none (scrollWidth 390) | none. The switch is 52×32 drawn, with a 44 px hit area through `::after { inset:-6px }`, checked with elementFromPoint |
| 360 | none, including the All sheet | none |
| 1280 | none | n/a; layout is [Active buyers \| My listings] |

- Phone order: Needs, Schedule, Stages, Active buyers, My listings, Closing soon, Where leads, Marketing, Stay in touch (PLAN 2.4).
- The All sheet was full screen at 390, and a switch flipped from true to false. Sidebar moves to Inbox, NRG Agent, Calendar and back to Today all worked, with no console errors from the page.

## Live-only checks (after deploy)
1. Read-only: the count of distinct active-buyer emails, from buyer-type inquiries in the last 60 days plus Calendly invitees plus switches. **If it is near 100, fix C1 before deploying.**
2. Signed out, `GET` and `POST /api/admin/active-buyers` both return 401.
3. On Narges's phone, the Active buyers list and its words look right for real clients.

## Cleanup
No test records. The temporary `_checks/preview/qa-d-stack.html` has been deleted. The smoke run rewrote `_checks/SMOKE_OK.other`, as designed.

## Re-check (2026-11-30, after Tech's fixes)

**Verdict now: SHIP.** C1 is fixed. All the lows are fixed except C6, which remains low and is acceptable.

| File | sha256 (prefix) |
|---|---|
| `_checks/patch_admin_redesign_c_buyers.py` | b3f65b0343354779 |
| `_checks/build/worker.c-buyers.js` | 279bdc84ca9f38d3 (reproduced from live 134ad892; re-apply: "no change") |
| `_checks/patch_admin_redesign_b_today.py` | 3e7f5af54647dd35 (B remove then re-apply on live: byte-identical to 134ad892) |

```
smoke on the C build: 323 passed, 0 failed
C1  bxLoad, 250 buyers, D1 mock that throws above 100 binds: maxBinds 92, failures 0, people 250;
    words split correctly (125 notouch, 125 needs_preapproval; touched buyers keep their lastTouch)  -> FIXED (chunks of 90)
C2  bxIsShowingSender: a@showingtime.com true, a@mail.showingtime.net true, a@notshowingtime.com false,
    a@showingtime.com.evil.io false, a@x-showingtime.com false; the SQL uses '%@' / '%.' patterns + a JS re-check -> FIXED
C3  never-contacted buyer added 8 days ago -> {"key":"added","n":8} "Added 8 days ago"; touched -> "Last contact" -> FIXED
C4  Calendly: a full page (50) now splits the window in half and re-reads it (depth <= 5, down to 2 days), so upcoming
    bookings are no longer dropped -> FIXED for completeness. Note: each re-read fetches invitees again, so a busy
    window costs more calls; B's today call is still separate. Fine at OIH volume.
C5  13/45 99:99 PM, 2/30, 9:99 PM, 0:30 PM -> start null (never counts); 11/30 2:30 PM -> valid;
    subject cut to 300 chars; 30k-tab hostile subject 0 ms (was 372 ms) -> FIXED
D1-guard  C --remove on the D build -> "refusing: ADMIN-REDESIGN-D is applied", exit 3, file unchanged -> FIXED
C6  pre-approval area still picked by MAX(details_json) (string order) -> NOT CHANGED, low, acceptable
```
