# QA sign-off: OIH admin phase G, HAI chat counter and first-email-reply median (2026-11-30)

**Verdict: FIX FIRST (one medium, G1).** The reply median would be wrong from day one: automatic guide emails count as replies. G2 (the counter can be inflated) is low on its own; it rides on an existing gap, /api/chat has no rate limit.

## Shas (reproduced by QA)
| File | sha256 (prefix) |
|---|---|
| Live root `worker.js` (J) | c94b90dda8db5b0a |
| `_checks/patch_admin_redesign_g_counters.py` | 0de5df94103fb263 |
| `_checks/build/worker.g-counters.js` | a1d6d8cb3d525677 |

```
apply on a copy of c94b90dd -> a1d6d8cb3d525677 (matches); apply again -> "no change (applied)"
G --remove -> byte-identical to c94b90dd
B, C, D, E, F, J --remove on the G build -> each refuses (exit 3, unchanged); every LATER_PHASES list names ADMIN-REDESIGN-G
smoke on the G build: 346 passed, 0 failed; admin inline scripts 3/0; G_ADMIN_JS: 0 backslashes, 0 backticks, 0 "${";
0 ADMIN-REDESIGN markers inside quoted strings; node --check ok
```

## Findings (ranked)

**G1. MEDIUM. Automatic guide emails count as Narges's "first email reply".** `gReplyStats` takes the earliest of a logged reply or **any outbound `mailbox_messages` email to the same address** after the inquiry arrived. Two flows send automatically through Narges's own mailbox (`sendContactEmail` → Graph `sendMail` with `saveToSentItems: true`) right after `recordInquiry`:
- `handleOttawaGuideApi`: "Your Ultimate Ottawa Guide…" (build ~line 28770)
- `handleBuyersGuideApi`: "Your Ottawa First-Time Buyer Guide…" (~line 29484)

Once the mailbox sync files those Sent Items as outbound, every Ottawa Guide and Ideal Buyer Program inquiry shows a reply time of a few seconds to minutes. Those are high-volume categories, so the median ends up showing the robot, not Narges. Fix, either:
- (a) exclude those two automatic sends by message (log their Graph ids, or match the two fixed subjects); or
- (b) count only `inquiry_activity` human reply types plus outbound mail that is not one of the known automatic subjects.

Add a smoke case: an ottawa_guide row with an automatic outbound 30 s later must not count. Related, as a note: outbound mail to the same address counts even when it is unrelated to the inquiry, for example an occasion greeting or a reply on another thread. That is acceptable as "first email".

**G2. Low (abuse; inherits an existing gap). The HAI counter can be inflated at will, one D1 write per request.**
- The hook runs in `handleChatApi` after input validation but **before** the Claude call. Any `POST /api/chat` whose messages contain exactly one user turn counts: `{"messages":[{"role":"user","content":"x"}]}` repeated by a script, a client retry after an error, or a page reload.
- `/api/chat` has no rate limit at all; that predates G. The Claude cost of each such request is the bigger risk, and G does not change it.
- Writes are bounded only by the request rate: one upsert on a single hot key per Ottawa day (`hai_sessions:YYYY-MM-DD`), no KV, failures swallowed. At D1 limits that is a nuisance, not an outage. But the number shown to Narges can be pushed to anything.
- Suggested fixes: count after a successful reply; add a per-IP or per-session daily limit (an IP-hash set in the same row, or a short in-isolate set); and put a Cloudflare rate-limiting rule on `/api/chat`, which is the real fix for the existing gap (Ops).

**G3. Low (presentation).**
- (a) At 1280, with seven number cards in one row, each card is 129 px wide and "First email reply · median *" wraps onto three lines. There is no clipping or overflow, but the row is tight.
- (b) The HAI line always shows this month, whatever the 7d/30d/year toggle says. That follows the spec ("this month, like the bars"). But counting starts at deploy, so December 2026 opens with "HAI chats started · 0" for a full chat history. Consider "since Dec 1" wording for the first month (Content).
- (c) The `LIMIT 10000` reads on outbound mail and inquiry_activity have no `ORDER BY`, so at that volume rows would drop arbitrarily. OIH volume is far below that.

## Correctness checks that passed (node, pure function `gReplyStats`; `now` = 2026-11-30 09:00 Ottawa)
- Reply 3 h after arrival via inquiry_activity counts as 3 h.
- Outbound mail 1 h after arrival counts as 1 h. Email case and spaces are normalised (`B@X.ca ` matches `b@x.ca`).
- **Multiple replies:** the earliest wins (30 m, not 5 h).
- **No reply yet:** left out. **Reply only before the inquiry:** left out (`t >= at`).
- **Same person, second inquiry:** a reply to the first inquiry before the second arrived does not count for the second.
- **VOW sign-ups** are excluded.
- **FUB rows** have no D1 inquiry, so they are not in the median. The footnote says "Email replies only", which fits.
- Result: n=3, median 1 h, the same for 7d, 30d and the year.
- **Fewer than 3:** two replies gives `medianMs: null`. The browser showed "–" with "Not enough replies yet"; zero replies gives "No replies in this period"; 5 replies gives "30 min".
- **Time zones:** all times are epoch ms; HAI day keys use Ottawa days (04:30Z on Dec 1 is "2026-11-30", 05:30Z is "2026-12-01").
- **No goal line:** no "goal" text in `G_ADMIN_JS` or on the rendered Today page. The preview mock still sends `goalMin: 5` and the page ignores it.
- **Admin-only:** counts and medians are read only inside `/api/admin/today`, which still returns 401 first. The only public touchpoint is the counter write in /api/chat, and it never returns anything to the caller.
- **New-session rule:** `[user]` counts; `[user, assistant, user]` does not; `[assistant greeting, user]` counts once. `MAX_HISTORY_MESSAGES = 40`, so trimming a long chat cannot make it look new.

## Browser (fresh render of the G build with SAMPLE DATA via mock_counters.js; preview auto-click disabled; visibility "visible")
| Width | Overflow | Targets < 44 px | Card |
|---|---|---|---|
| 390 | none | none | "First email reply · median * · 1 h 40 m" between Waiting on you and Birthdays (PLAN 2.3); 30d 1 h 24 m, year 2 h 12 m; footnote under the cards |
| 360 | none | none | card 166×106, no clipping |
| 1280 | none | n/a | 7 cards × 129 px in one row (G3a) |

HAI line under the source bars: "HAI chats started · 48 / Every chat on the site counts, not only the ones that became inquiries." No page console errors. The `previews/phase-g-today-*.png` files still show the old goal line, as Rome said; I ignored them.

## Live-only checks (after deploy)
1. Open one HAI chat on the site with 2 messages: the counter goes up by 1, not 2. The read-only D1 check is `app_state` key `hai_sessions:<today>`.
2. After G1 is fixed, an Ottawa Guide test request (@nrgtech.ca) adds no reply time.
3. On Narges's phone, the reply card fits at 390.

## Cleanup
No test records. The temporary `_checks/preview/qa-g.html` has been deleted. The smoke run rewrote `_checks/SMOKE_OK.other`, as designed.

## Re-check (2026-11-30, after Tech's fixes)

**Verdict now: SHIP.** G1 and G3a are fixed. G2 (counter abuse, /api/chat has no rate limit) and G3b/c are unchanged lows, still open for Ops and Content.

| File | sha256 (prefix) |
|---|---|
| `_checks/patch_admin_redesign_g_counters.py` | da0958633f00c1eb |
| `_checks/build/worker.g-counters.js` | da0f528e8842c013 (reproduced from live c94b90dd; re-apply: "no change") |

```
G --remove -> byte-identical to c94b90dd; J --remove on the G build -> refused, exit 3
smoke on the G build: 347 passed, 0 failed; admin inline scripts 3/0
G1 repro (pure gReplyStats + gOutboundByEmail; 2 ottawa_guide + 1 ideal_buyer_program rows, auto-email 20-45 s after each):
   auto sends only            -> {"n":0,"medianMs":null}          (was: 3 replies of under a minute)
   + "RE: Your Ultimate Ottawa Guide ...", "Quick question", a null subject 2-4 h later
                              -> {"n":3,"medianMs":10800000} = 3 h  (human replies still count, including on the guide thread)
   case and spacing are normalised ("  your ultimate ottawa guide —  Ottawa Ideal Homes " is excluded)
   -> FIXED
```
- **G1 scope claim checked.** This worker has four callers of `sendContactEmail`, which is the only path to Graph `sendMail`: the admin Reply (`handleAdminSendInquiryReply`), an approved HAIPA draft (`handleHaipaDraftSend`), and the two guide flows. Their subjects match `G_AUTO_SUBJECTS` exactly, em dash included. The admin Reply and HAIPA drafts are sends Narges chooses, so they rightly count. Home Evaluation and the digests go through Resend (`sendBrandedEmail`), not her mailbox.
- **Caveat.** An automatic send from her Outlook by **another** system would also count, for example NRG Agent seller automations, which are currently auto-send locked. If that lock is ever lifted, add those subjects or mark those sends.
- **Smaller note.** The outbound read is now ordered newest first. With more than 10,000 outbound mails since the window start, the oldest would drop and could miss the first reply on old inquiries. That is still far above OIH volume.
- **G3a.** At 1280 the seven number cards sit in two rows, 4 + 3, and "First email reply · median *" fits on one line. I re-rendered `OIH/Admin-Redesign/previews/phase-g-today.html` from this build (mock.js, mock_today, mock_buyers, mock_closings, mock_counters), sha 26365e7c. I then shot **`previews/phase-g-today-1280.png`** with `previews/_source/shoot.py`, sha 9f3d240c: 1280×2159 CSS px at 2×, scrollWidth 1280 (no overflow), Inter loaded. There is no goal line or "Goal" text on the page; the only "goal" strings left are in script code (the blog goal and the mock's ignored `goalMin`). FIXED.
- **Not re-shot:** `phase-g-today-390.png` and `-360.png` still show the old goal line. Re-shoot them with `shoot.py phase-g-today.html 390 360` if the preview set should match.

**Files written by QA at Rome's request:** `OIH/Admin-Redesign/previews/phase-g-today.html` and `phase-g-today-1280.png`. The previous 1280 PNG was kept in QA's scratchpad. No test records.
