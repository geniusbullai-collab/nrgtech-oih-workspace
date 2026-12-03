# QA sign-off: OIH admin phase J, Inbox quick actions (2026-11-30)

**Verdict: FIX FIRST.** Two medium findings, both small to fix: J1, internal marker text visible to Narges, and J2, Archive/Close from the Test tab does nothing lasting. The rest is low.

## Shas (reproduced by QA)
| File | sha256 (prefix) |
|---|---|
| Live root `worker.js` (F) | cd86a344683b02f0 |
| `_checks/patch_admin_redesign_j_inbox.py` | e26bc4be534b2679 |
| `_checks/build/worker.j-inbox.js` | 07cf7f055d60e992 |
| B–F scripts, guard lists updated | B d40ca8dd, C abffbdc7, D 28fb0b8e, E 94a016e5, F 6e86f101 |

```
apply on a copy of cd86a344 -> 07cf7f055d60e992 (matches); apply again -> "no change (applied)"
J --remove -> byte-identical to cd86a344
Full unwind J,F,E,D,C,B -> b0161dc2 (the pre-B live); re-apply B..F -> byte-identical to cd86a344
Guards on the J build: B, C, D, E, F --remove each refuse (exit 3, file unchanged), naming the phases on top
smoke on the J build: 339 passed, 0 failed; admin inline scripts 3/0; JX_ADMIN_JS: 0 backslashes, 0 backticks, 0 "${"
```

## Findings (ranked)

**J1. MEDIUM. Internal marker text is visible in the Unmatched emails dialog.** The `mail-archive-note` inline swap wraps its text in `/* ... */` markers, but the text sits inside an HTML string literal (build line 31424). Narges sees: "Messages received in the mailbox from senders with no inquiry on file. /* ADMIN-REDESIGN-J:BEGIN mail-archive-note */Attach one to an existing inquiry by its email address, or archive it./* ADMIN-REDESIGN-J:END mail-archive-note */". Reproduced in the browser at 1280 (Inbox › Unmatched emails), and confirmed with a text-node scan: 1 visible marker node. The same mistake in `card-row` (build line 31302) puts the marker inside the HAIPA button tag. The parser then adds junk attributes `*`, `admin-redesign-j:begin` and `card-row` to every card's HAIPA button. `data-haipa-inquiry-id` survives (checked: 9201 and fub-88123), so this one is cosmetic. Fix: anchor both swaps outside the string literals, or use a line-block insert. Add a smoke check, like VOW T20, that no `ADMIN-REDESIGN` text is visible and no marker appears inside a quoted string. My scan of the whole build found only these two.

**J2. MEDIUM. Archive and Close from the Test tab do not leave the Test tab.** `jxTarget('archived'|'closed')` keeps `folder: it.folder`. In the Test tab the only request sent is `inquiries/status {"id":9201,"status":"archived"}`, with no folder move (captured in the browser). The server's tab filters are: Test = `folder = 'test'` whatever the status; Archived/Closed = that status AND not in Test. So the card disappears with a "Archived · Client 21" toast, then comes back in the Test tab on the next load and never shows under Archived. The same applies to FUB cards (`status:"archived", folder:"test"`). Fix: from the Test tab, Archive and Close should also set the folder back to inbox. Undo already restores both status and folder.

**J3. Low (spec drift). "Back to Inbox" from Archived or Closed always sets Viewed (`read`).** UX spec §J2, line 422, says Restore puts back the previous status, taken from the last `status_change` in the activity log, falling back to New. With J, an archived "Client replied" or "Report ready" inquiry comes back as Viewed and drops out of Today's rank 2 and rank 4 rows. The 8-second Undo is exact. Only the long-term restore differs. Rome or UIUX should decide whether Viewed is the intended rule.

**J4. Low (races).**
- (a) Two quick actions: only the last one can be undone. The first toast is replaced without notice (Archive 9202, then Move to Test 9203; Undo undid only 9203).
- (b) Undo writes back the status the Inbox list had when it loaded. If an automatic status change (for example client_replied) happened between load and tap, Undo restores the older status.
- (c) The unmatched-email "Archive" `.then` does not check `r.ok`, so it shows "Email archived" with Undo even when the ignore call failed.

Double-tapping the same button is guarded: one POST, because the second tap finds no cached item.

## Checks that passed
- **Admin-only:** `POST /api/admin/inquiries/fub-state` and `POST /api/admin/mail-sync/unignore` call `getAdminSessionUser` first and return 401, and the routes accept POST only. The cookie is SameSite=Lax, so a non-admin cannot file or unfile anything.
- **Event-id spoofing:** the id must be 1–20 digits after the `fub-` prefix is stripped; status must come from a 5-word list; folder must be test or inbox; everything is bound. An admin can store state for any numeric id, but that only hides or files that FUB card in OIH's own list. There is no FUB write-back and no KV. Keying by event id means a new FUB message, which is a new event, still shows. The Inbox read uses chunks of 90 ids, which stays under D1's limit of 100.
- **Unignore** flips only `matched = -1` back to 0.
- **Undo** (browser, mocked API), with these exact payloads:
  - Archive → `status archived`, then Undo → `status new`
  - FUB Close → `{status:"closed", folder:"inbox"}`, then Undo → `{clear:true}`
  - Move to Test → `folder test`, then Undo → `folder inbox`
  - The toast has role=status, the timer runs 8 s, and the hidden toast cannot be clicked.
- **Today cache:** the status and folder endpoints both go through `logInquiryActivity`, which since E clears `admin_today:v1`. FUB filing and unignore do not feed Today.
- **E2:** the "Ask HAIPA" hit test 6 px above and below the button now hits it. **F1:** no visible "subscriber" text is left. **F2:** four `role="group"` blocks labelled Clients (5), Business (1), Marketing (7), Settings (2).

## Browser (fresh render of the J build with SAMPLE DATA; the preview auto-click was disabled)
| Width | Overflow | J buttons |
|---|---|---|
| 390 | none | 107×44 on each of 4 cards, including the FUB card |
| 360 | none | 98×44 |
| 1280 | none | small grey pills 70×32, 12.5 px, #6E6E73 on white, 980 px radius, as Roozbeh asked; the status menu stays |

The Inbox, Archived and Test tabs show the right three buttons each. No page console errors. Not J regressions: existing Inbox controls under 44 px at 360 (Sync now 26 px, filter tabs 35 px, Clean up 23 px).

## Live-only checks (after deploy)
1. On Narges's phone, file a real FUB card to Archived, see it under Archived, then Undo.
2. Archive one test inquiry from the Test tab. After the J2 fix it should show under Archived.
3. Inbox › Unmatched emails shows no marker text.

## Cleanup
No test records were created; all POSTs went to the preview mock. The temporary `_checks/preview/qa-j-stack.html` has been deleted. The smoke run rewrote `_checks/SMOKE_OK.other`, as designed.

## Re-check (2026-11-30, after Tech's fixes)

**Verdict now: SHIP.** J1, J2, J3 and J4a–c are all fixed and re-tested against the original repros.

| File | sha256 (prefix) |
|---|---|
| `_checks/patch_admin_redesign_j_inbox.py` | 8ada7a9587776fc6 |
| `_checks/build/worker.j-inbox.js` | c94b90dda8db5b0a (reproduced from live cd86a344; re-apply: "no change") |

```
J --remove -> byte-identical to cd86a344; F --remove on the J build -> refused, exit 3
smoke on the J build: 341 passed, 0 failed; admin inline scripts 3/0; JX_ADMIN_JS: 0 backslashes, 0 backticks, 0 "${"
whole-build scan: 0 ADMIN-REDESIGN markers inside quoted strings (was 2)
J1  Unmatched emails dialog: "...no inquiry on file. Attach one to an existing inquiry by its email address, or archive it."
    0 visible marker text nodes; the HAIPA card button attributes are now exactly type, class, data-stop,
    data-haipa-inquiry-id (no junk attributes)                                                    -> FIXED
J2  Test tab, Archive on 9203 -> inquiries/file {"id":9203,"status":"archived","folder":"inbox"}  -> FIXED (leaves Test)
J3  Archived tab, Back to Inbox -> {"status":"restore","folder":"inbox"}; the server picks the newest non-archived/closed
    status from the status_change log (fallback Viewed); FUB cards keep prev_status in inquiry_fub_state -> FIXED
J4a three quick actions -> three stacked toasts (role=status, each with Undo); Undo on the OLDEST (Archived · Client 21)
    sent its own reverse while the other two kept their Undo                                      -> FIXED
J4b Undo sends the state the SERVER read just before the action (the response's prev), not the cached list:
    Undo -> {"id":9201,"status":"client_replied","folder":"inbox"} from the server's prev      -> FIXED
J4c unmatched "Archive" shows the Undo toast only when the response is ok, otherwise the error toast -> FIXED
```

**New endpoint `POST /api/admin/inquiries/file`.** It is admin-only: signed out → 401, and a `vow_session` or forged `admin_session` cookie → 401. The only D1 reads before the 401 are the existing session lookup. The router matches POST only, so a GET falls through to the JSON 404. Status and folder are written through the existing `handleAdminInquiryStatus` and `handleAdminInquiryFolder`, with the caller's cookie forwarded, so the same validation runs. Each change is logged through `logInquiryActivity` and clears the Today cache.

Two small notes, not defects:
- If the status step succeeds and the folder step fails, the answer is a 500 with the status already changed. The page then shows the error and reloads the list, so the real state is shown.
- `inquiry_fub_state` gains `prev_status` only in `CREATE TABLE IF NOT EXISTS`. This is safe because J was never live, so the table does not exist yet. A later column change would need an `ALTER`.

**Browser.** At 390, the phone card row matches the approved `previews/phase-j-inbox-390.png`: Reply by Email · Call, then the status menu, then HAIPA, a divider, and Archive · Close · Move to Test at 107×44. There is no overflow. At 1280 the pills match `phase-j-inbox-1280.png`: 70×32, 12.5 px, #6E6E73 on white, 980 px radius, right-aligned under the card's controls, with no overflow. No page console errors.

**Cleanup.** No test records; the browser POSTs went to the preview mock. The temporary `_checks/preview/qa-j2.html` has been deleted.
