# QA sign-off: VOW Q1 "an email to Narges proves the address" (2026-11-30)

**Verdict: FIX FIRST (one small mitigation), then ship.** The patch is mechanically clean: the diff is exactly the switch and its comment, smoke and harness match the live build. But switching it on does more than "counts for sold data". It also:

- unlocks the full client portal, including the text of Narges's emails with that client;
- switches off the pre-hijack protection QA 1 added on 2026-11-29;

for every address that has ever emailed Narges and has no VOW account yet. Anyone who knows such an address can sign up with it and read that client's history right away. Mitigation 1 or 2 below closes this and keeps "any email counts".

## Builds reproduced (sha-256)

| File | sha | Q1 |
|---|---|---|
| root `worker.js` at start of review | d56ee698… | off |
| `_checks/build/worker.hygiene.js` | 51b2ad75… | **on** |
| `_checks/patch_vow_hygiene.py` | 859deea6… | on (line 183) |
| `_checks/smoke_vow_hygiene.cjs` | e907c962… (re-reviewed after the 592c0747 version) | n/a |
| `_checks/build/worker.step2.js` | dcb5cd72… | off |
| `_checks/build/worker.step3.js` | 1859c544… | off |
| root `worker.js` **at 09:39 during review** | **dcb5cd72… (= step 2)** | off |

Root `worker.js` changed under me at 09:39 from d56ee698 to dcb5cd72, the step-2 build. 51b2ad75 is cut from d56ee698 and is now 554 diff lines behind root. **Do not deploy 51b2ad75 once step 2 is live; it would roll step 2 back.** Re-cut Q1 on whatever root is current at that time.

## Results

- `diff worker.js(d56ee698) _checks/build/worker.hygiene.js`: exactly lines 1234–1235 (the comment and `false`→`true`). Nothing else.
- Smoke, current smoke file e907c962. Root was run from a scratch copy so it writes `SMOKE_OK.other`:
  - d56ee698: 210 passed, 0 failed
  - 51b2ad75: 210/0
  - step2 dcb5cd72: 238/0
  - step3 1859c544: 251/0
  - T18 passes on all four.
- Harness `_checks/qa/vow_hygiene_harness.mjs`: 134 passed, 1 failed on both 51b2ad75 and d56ee698.
  - The one failure is the same on both: the known over-cap Home Evaluation lead when D1 app_state is down.
  - The only other output difference is one timing note (0.08 vs 0.09 ms).
  - The harness never exercises Q1 at all. Section 7 still says "Q1 off".
- Attack scenario script (scratch, offline, stubbed I/O): results below, on 51b2ad75 against d56ee698.

## Findings

### F1 HIGH (confirmed): sign up with a client's address = their portal, sold data and email history
Where: `worker.hygiene.js` 1284–1299 (`vowVerifiedRecord`, query at 1295), 1875 (`/api/vow/session`), 9173 + 9218–9236 (`handleClientDashboard`).

Steps:
1. A client emailed Narges and has no VOW account.
2. The attacker registers with that address and any password.
3. The first page load (`/api/vow/session`) backfills `vow:verified:<email>` via `inbound_email`. No sold view is needed.

Expected (decision as worded): sold data only. Actual, on 51b2ad75:
- `emailVerified=true` immediately.
- Sold search returns 200 with the close price.
- `/api/client/dashboard` returns:
  - inquiries (category, message, status);
  - reports: the Home Evaluation `reportUrl` `/downloads/cma-*.pdf` and the estimate range;
  - Pre-Approval results;
  - activity: `inbound_reply` and `draft_sent` with the **full email subject and body** in both directions;
  - Calendly meetings for that address (±90 days);
  - favourites.
- CMA PDFs under `/downloads/` are public by URL (41714–41720), so the report link opens.
- Home Evaluation reveals directly (20165) for any address the attacker enters.
- Every unlock is logged as a lead under the client's name.

On d56ee698 (Q1 off), the same steps give `emailVerified=false`, sold 403, and the portal returns only name and masked email.

### F2 HIGH (confirmed): the real owner's confirmation click no longer stops the attacker
Where: `handleVowVerify` 1604–1614; Home Evaluation confirm 20304–20316.

- The sign-up still emails the owner a confirmation link (1778).
- By the time they tap it, the address is already "verified", so the answer is `{"state":"already"}` and `vowConfirmAddress` never runs.
- `sessionsValidAfter` and `passwordResetRequired` are not set.
- Results on 51b2ad75: attacker password login 200; the attacker's original session still sees the portal (200, 1 report).
- On d56ee698 the same click gives `set_password`, attacker login 401, old session 401.
- The email also tells the owner "Didn't create an account? You can ignore this email", so most owners will ignore it.
- The only recovery is Forgot password: reset-with-token sets `sessionsValidAfter` (2081). Confirmed: afterwards the attacker's session gets 401 and the old password gets 401. The owner has no reason to do this.

### F3 MEDIUM (suspicion, not testable offline without sending real mail): a spoofed From counts, and so do unknown senders
Where: sync 60049–60051 (`counterpart = msGraphAddress(m.from)`, the From header), insert 60077; query 1295.

- Every Inbox message is stored, matched (known contact) or not.
- The query has no `matched` or `folder` filter.
- So any message that lands in Narges's Inbox with `From: victim@…` creates the proof, even for an address with no history.
- Whether Exchange Online Protection sends such a spoof to Junk depends on the sender domain's DMARC policy and Narges's allow-lists. Not verified; that would need a real spoofed email.

### F4 LOW (confirmed by code): deleted or junked mail still counts once synced
Where: 60043 (`@removed` is skipped, never deleted), 59771–59774.

- Only `inbox` (inbound) and `sentitems` (outbound) are synced. Junk, Deleted Items and Inbox subfolders are never stored.
- But a message that sat in the Inbox when the cron ran stays in D1 forever, even if Narges later deletes it or marks it junk.
- "Import older mail" reaches back up to 180 days (60187).
- The query ignores `folder`, so a junk row would count if one were ever stored (tested: true).

### F5 LOW (confirmed): change-email reaches the same result
Where: `handleVowChangeEmail` 1627+.

An unconfirmed account can move to a mailed address and is confirmed on the next check (tested: 200, then verified=true). This adds 3 tries per account per day beside the 5 sign-ups per IP per hour. It gives no new capability beyond F1.

### F6 INFO: matching is correct
- `lower(counterpart_email) = ?` with the bound value trimmed and lower-cased: exact and case-insensitive.
- Tested:
  - mixed-case stored row matched;
  - `qa-q1-pre@` did not match `aqa-q1-pre@`;
  - `_` is not a wildcard;
  - `+x` plus-addressing did not match the base address;
  - an outbound-only row did not count.
- There is no index on `counterpart_email`. Each check by an unconfirmed account (every `/api/vow/session` call) scans `mailbox_messages`. That is a small cost now and grows with the table.

### F7 LOW: smoke T18 (e907c962)
- Good: it now passes whichever state the build has. It asserts exactly one of the two literal constant lines, and it tests the off context before the on one, so the cached `vow:verified` row does not mask the off result.
- Gaps:
  - Smoke no longer says which state a build ships with. Step 2 and the Q1 step need a grep at hand-off (`grep -n 'const VOW_INBOUND_EMAIL_PROVES_ADDRESS'`).
  - "Exactly one" is checked as present/absent, not by count.
  - The D1 stub answers any query that starts `FROM mailbox_messages WHERE direction = 'inbound'` with an exact-value match. It cannot see an outbound, case or prefix regression in the SQL.
  - The harness has no Q1 section, so F1 and F2 are not covered anywhere.

## What an attacker gets, in plain words
If someone knows the email address of a person who has ever emailed Narges, and that person has never made an account on the site, they can make an account with that address and any password. Within a second they can see:

- sold prices;
- that person's inquiries and their Home Evaluation estimate and CMA PDF;
- the full text of the emails between Narges and that person;
- their booked meetings and saved favourites.

The real person gets a "confirm your email" message that tells them to ignore it if they didn't sign up. Clicking it does not lock the intruder out. Only a password reset does.

## Cheap mitigations that keep "any email counts" (suggestions, none applied)
1. **Portal stays behind the link.** In `handleClientDashboard` (9173), treat `via === "inbound_email"` as unconfirmed for the portal: inquiries, reports, activity, meetings and favourites wait for a link or reset. Sold data and the Home Evaluation estimate still use the email. This removes the private-data part of F1. One condition.
2. **Backfill older accounts only.** Apply the inbound check only when `user.createdAt` is before the Q1 deploy time. That matches T18's own wording ("older accounts are confirmed on their next sold view"). A new sign-up uses the link as today. This closes F1, F2, F3 and F5 for new sign-ups. It needs the account record passed in, or a fixed cutoff constant.
3. **On the owner's click, still lock.** In `handleVowVerify` and the Home Evaluation confirm, when the stored `via` is `inbound_email` and the link is valid, run `vowConfirmAddress` (end other sessions, set-password step) instead of answering `already`. This restores the QA 1 protection (F2).
4. **Narrow the rows.** Add `AND folder = 'inbox'`, and `AND matched = 1` (the sender was a known contact when the message arrived). Optionally add `AND received_at < <Q1 deploy time>`, which blocks manufactured spoofs (F3).
5. Optional: change the confirmation email's "ignore" line when an account already exists for an emailed client. Or note the backfill in Narges's inbox so she sees "confirmed by email" sign-ups.

Recommended minimum: 1 + 3, or 2 alone.

## Widths / browsers
Not applicable: server-only change. No page or UI changed. No browser run.

## Out of reach
- Real Exchange Online Protection behaviour for spoofed From headers (F3): it would need a real external email.
- Live D1 row counts: not queried; not needed for the verdict.

## Commands run (outputs abridged in the report)
- `shasum -a 256` on all builds.
- `diff worker.js _checks/build/worker.hygiene.js`
- `node _checks/smoke.cjs <file>` on four builds. Root was run from a scratch copy, so `SMOKE_OK` was not touched by QA.
- `node _checks/qa/vow_hygiene_harness.mjs <file>` on two builds.
- Scratch attack script on two builds: `/private/tmp/claude-501/-Users-roozbeh-NRGTech-Website-Code-Claude/a0e5e043-bfc2-44d1-9530-9b60efee1be4/scratchpad/q1_attack.mjs`

## Cleanup
None. All test records were in in-memory SQLite and Maps (`qa-q1-*@nrgtech.ca`). No live calls, no emails, no D1 writes. No product files edited.
