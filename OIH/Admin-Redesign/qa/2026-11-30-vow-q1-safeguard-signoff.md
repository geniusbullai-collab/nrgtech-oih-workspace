# QA sign-off: VOW Q1 "any email counts" with safeguards (2026-11-30, round 2)

**Verdict: SHIP ced6406b, with one deploy-gate fix strongly advised first (F1, a smoke-file change only) and one product call for Roozbeh (F2).**

The three safeguards work as specified against every attack I re-ran:
- The portal stays shut to a sold-only account.
- The owner's click locks the intruder out on all three paths: link, Home Evaluation link and emailed reset.
- Pre-Q1 records keep the portal.

No private field reached an intruder in any probe. The remaining findings are:
- F1: a deploy-gate gap that only bites if someone re-runs the hygiene script after Q1.
- F2: safeguard 3 (matched = 1) is weaker than it reads, but it only ever grants sold data.
- F3–F5: copy and UX.

## Shas (sha-256)
| File | sha | Result |
|---|---|---|
| root `worker.js` (live) | 0ba0115db9aa… | smoke 263/0 (scratch copy) |
| `_checks/patch_vow_q1_inbound.py` | 81537c207bbd… | |
| `_checks/smoke_vow_q1_inbound.cjs` | 41042519c1f8… | |
| `_checks/build/worker.live-q1.js` | ced6406b95df04bd214dec72b86d22fa15434aac66f0adb6f6ca30fc8e71e041 | reproduced byte-exact from root; smoke **276/0** |

Mechanics, all confirmed:
- A second apply prints "no change", same sha.
- `--check` gives exit 0 on the build and exit 1 on root.
- `--remove` is byte-exact (`cmp` equal to 0ba0115d).
- Diff = 157 changed lines across 31 hunks.
- Hygiene re-run on the Q1 build → `--check` exit 2 with the right hint. Re-applying Q1 gives ced6406b again.

## Findings (ranked)

### F1 MEDIUM (confirmed): a "partial" build passes the smoke and breaks the portal routes
- **Where:** `_checks/smoke_vow_q1_inbound.cjs:8-10`. The SKIP keys only on `VOW-Q1:BEGIN q1-switch`. `_checks/deploy.sh:8` gates only on SMOKE_OK.
- **Repro:** copy ced6406b → `python3 _checks/patch_vow_hygiene.py copy` → `node _checks/smoke.cjs copy`.
- **Expected:** a smoke failure.
- **Actual:**
  - 263 passed, 0 failed, with "SKIP VOW Q1 any-email-counts: not applied".
  - The build still contains 3 calls to `vowPortalVerified`, which is now undefined.
  - Harness: `GET /api/client/favourites`, `POST /api/client/favourites` and `GET /api/client/saved-searches` each throw "vowPortalVerified is not defined".
  - The heart script calls the favourites GET on every page for every signed-in visitor.
- **Fix (for Tech):** in the Q1 smoke, FAIL when any `VOW-Q1:BEGIN` marker is present but `q1-switch` is absent. Or call `patch_vow_q1_inbound.py --check` and fail on exit 2.
- ced6406b itself is fine. This only matters if the hygiene script is re-run later, which the stamp warns about but nothing enforces.

### F2 MEDIUM (confirmed by code + offline proof; live behaviour not tested): the sign-up itself makes `matched = 1` reachable
Where:
- `worker.live-q1.js` 1826: register records a `vow_registration` inquiry.
- 61372: `loadKnownContactEmails` includes every `inquiries.email`.
- 61432: the rematch pass. Hourly on the cron, every time on "Sync now". It sets `matched = 1` on the 50 newest unmatched inbound rows whose sender is now known.

Chain:
1. Any address with unmatched Inbox mail exists. Live D1 has 137 such messages from 29 addresses (aggregate counts only, read-only). Or someone sends a spoofed From that lands in the Inbox.
2. Someone registers with that address.
3. Within about an hour that mail becomes `matched = 1`.
4. The next session check writes the sold-only record.

Offline proof: known-contact status before sign-up = false; after = true; the inquiry category is `vow_registration`.

So safeguard 3 blocks unknown senders only until the sign-up. It does not block spoofs (the old F3).

Impact is sold data only: the portal stays shut, and the owner's click still locks the intruder out. Options for Roozbeh/Tech, pick one:
- (a) Count a row only if the address was known before this account existed. For example, require an inquiry other than `vow_registration`, or a FUB/subscriber record, created before `user.createdAt`.
- (b) Add `AND received_at < <Q1 deploy time>`. This blocks manufactured proof, but future genuine clients then need the link.
- (c) Accept it as "any email counts".

### F3 LOW-MEDIUM (product/copy): the owner is still told to ignore the email
- **Where:** `VOW_HYGIENE_MAIL.ignore`, sent unchanged in the sold-only variant (copy doc section 5 keeps it on purpose).
- **The problem:** "Nothing changes unless you tap the button" is not true for a sold-only address. Whoever made the account already has sold prices under the owner's address, and keeps them until the owner taps or resets.
- **Why it matters:** safeguard 2 only fires if the owner taps. Suggest a sold-only ignore line that asks them to tap anyway, or to tell Narges. This is for Content.

### F4 LOW (code read): heart script edge cases
- `lockedFav` is read once per page load (60387). A client who confirms in another tab or on another device keeps getting "Confirm your email to save homes" on an already-open page until it reloads.
- If the GET has not set `lockedFav` (race, or a page loaded before the lock), a 403 `portal_locked` is shown as "That did not save — please try again" (60317).

### F5 LOW / INFO
- **Address oracle (accepted by Content, call 2).** A sign-up shows whether an address has emailed Narges: `emailVerified:true` from `/api/vow/session` and the line "Sold prices are already unlocked". It is not silent: the owner gets an email. Limits are 5 sign-ups per IP per hour.
- **Intruder evaluations land in the owner's portal.** An intruder's own Home Evaluations (revealed immediately, by design) are recorded as inquiries under the owner's address. They appear in the owner's portal once it opens.
- **Extra D1 reads.** Every signed-in page view now runs a verification read through the favourites GET. That is 1 query when confirmed, and up to 3 when not, including the unindexed mailbox lookup. The table is small (242 rows live), so the cost is negligible today.
- **"Not your email? Change it" dead-ends.** On the sold-only card it leads to "This address can't be changed here…". That is Content call 1; it works as written.

## Attack re-run on ced6406b (rows `matched = 1`, folder `inbox`)
Harness: `/private/tmp/claude-501/-Users-roozbeh-NRGTech-Website-Code-Claude/a0e5e043-bfc2-44d1-9530-9b60efee1be4/scratchpad/q1s/q2_attack.mjs`. It uses the real fetch handler, SQLite D1, a Map for KV, and stubs every outbound call. Result: **37 passed, 0 failed**.

```
A  register 200; sign-up mail = "Confirm your email to open your reports", link has &p=1, ignore line still present
A  record {"via":"inbound_email","portal":false}; /api/vow/session emailVerified true, portalVerified false
A  sold search 200 (close price), listing 200, photos 200            (by design)
A  /api/client/dashboard -> {name,emailVerified:false,maskedEmail,soldUnlocked:true}, no private markers
A  favourites GET [] + portalLocked; POST 403; DELETE 403 (victim favourite intact)
A  saved-searches GET [] + portalLocked; POST/DELETE/PATCH/PUT 403 (victim row intact)
A  /api/client/{,reports,messages,activity,meetings,inquiries}, dashboard/ and Dashboard -> 404; dashboard?x=1 locked
A  /client-portal HTML: no private data
A  change-email -> 409 sold_only;  resend -> sent to owner only, stops at 429 after 5 mails
A  compare with a guessed group -> 404;  Home Evaluation -> estimate revealed, no owner data   (by design)
B1 scanner GET of the link + page scripts: no POST, record unchanged
B1 owner tap, other browser -> set_password; record upgraded {via:link,portal:true,firstVia:inbound_email}
B1 intruder session loggedIn:false; intruder password refused; intruder sold search closed
B1 owner set-password -> signed in; portal shows inquiries + favourites; 4 activity lines logged
B2 genuine client, same browser -> {state:ok, portal:true} + new cookie; portal open; old cookie ended
B3 Home Evaluation pending (pre-dates the sold-only record): GET -> confirmRequired only (no estimate);
   tap elsewhere -> report + setPasswordUrl; record {via:home_eval_link,portal:true}; first session ended; old password refused
C  emailed reset -> record {via:password_reset,portal:true,firstVia:inbound_email}; owner portal open; intruder 401/401
D  matched 0 / -1, junkemail, outbound (sentitems or inbox), folder "Inbox" -> not verified; mixed-case address -> sold only
E  change-email from an unconfirmed account into a mailed address -> 200, then sold only; second change -> 409 sold_only
F  pre-Q1 {via:link|home_eval_link|password_reset|unknown} -> portal open; corrupt record -> portal open;
   {via:inbound_email} without a portal field -> locked
G  new sign-up, no mail: favourites POST 403, saved-searches POST 403 (known change); same-browser tap -> ok, portal open
```

Live D1 (read-only aggregates):
- Inbound Inbox `matched = 1`: 42 messages from 8 addresses. These are the addresses Q1 can unlock today.
- Unmatched: 137 messages from 29 addresses.
- `vow:verified` rows: 1, `{via:link}` with no `portal` field, so it keeps the portal.

## Page scripts
- **Hazards:** the hunks contain no backslashes, backticks or `${`. The script asserts this for every copy string.
- **Parsing:** 154 inline scripts on 24 page renders parsed with `new Function`, **0 errors**. Pages: `/`, `/client-portal`, `/vow-access` (±verify), `/vow-access/verify` (`token` and `set`), `/search`, `/home-evaluation`, `/hai`, `/listings`, a community page and `/faq`, each anonymous and signed in. `VOW_VERIFY_CLIENT_JS`, `VOW_VERIFY_PAGE_JS` and `FAVOURITES_SCRIPT_HTML` also parse on their own.
- **Browser (built-in pane, 375 px, local harness server on 127.0.0.1, all I/O stubbed):**
  - `/client-portal` for a sold-only account shows the Q1 card ("Confirm your email to open your reports" / "Sold prices are already unlocked…").
  - All six lists show "Shows here once you confirm your email."
  - The request form is hidden.
  - `scrollWidth` 375, no horizontal scroll. `visibilityState` visible.
  - Change-email shows the sold-only error.
  - `/vow-access/verify?…&p=1` shows "One more tap to confirm your email and open your reports."
  - No JS errors; only environment noise (Cloudflare RUM CORS, expected 409/429).
- Not checked: desktop width, dark mode, and the heart toast on a live listing card (the stub feed has no active cards). The heart path was checked by code read only.

## Behaviour changes for genuine new sign-ups
1. Until they confirm, they cannot save hearts or recurring searches (403; the heart shows the locked toast). Already known.
2. The client portal now waits for `portalVerified`. A client who has emailed Narges sees sold prices at once but must still tap the link for the portal.
3. Their email subject and preheader change to "Confirm your email to open your reports" when they already have sold access.
4. A sold-only account cannot change its email ("This address can't be changed here…").
5. A same-browser tap ends the session the client is in and issues a new one (unchanged from hygiene). They stay signed in.

## Only checkable live
- Real Graph sync values (folder id `inbox`, matched at sync), and the hourly rematch timing behind F2.
- Exchange Online handling of spoofed From headers.
- The real confirmation email rendering in Outlook and Gmail.
- The portal on a real phone.

## Commands run
- `shasum -a 256` on all files. Patch apply ×2, `--check`, `--remove` + `cmp` on scratch copies.
- `node _checks/smoke.cjs <scratch copy>`: ced6406b 276/0; live 263/0; partial (hygiene re-run) 263/0 with Q1 SKIP. Root `SMOKE_OK` was untouched; only `SMOKE_OK.other` was written.
- Scratch scripts in `/private/tmp/claude-501/-Users-roozbeh-NRGTech-Website-Code-Claude/a0e5e043-bfc2-44d1-9530-9b60efee1be4/scratchpad/q1s/`:
  - `q2_attack.mjs`
  - `parse_pages.mjs`
  - `partial.mjs`
  - `known.mjs`
  - `serve.mjs` (local server, stopped)
- `zsh _checks/d1_select.sh` ×2. Aggregate SELECTs only; no addresses read.

## Cleanup
None. Every test record (`qa-q2-*@nrgtech.ca`) lived in in-memory SQLite and Maps. There were no live calls except the two read-only D1 aggregates. No emails were sent and no product files were edited.

## (a+) review (follow-up to F2, 2026-11-30)
**Verdict: SHIP ef421b19.** F2 is closed. No way to back-date a contact was found.

**Shas**
- live `worker.js` = de5a10ac. This is byte-identical to ced6406b (Q1 is live).
- `_checks/patch_vow_q1_known_before.py` af28d113
- `_checks/smoke_vow_q1_known_before.cjs` f254fe8c
- `_checks/smoke_vow_hygiene.cjs` 69720784
- `_checks/build/worker.live-q1-known.js` = **ef421b19c5652ea7…**

**Mechanics**
- Reproduced byte-exact from live. A second apply changes nothing.
- `--remove` is byte-exact back to de5a10ac. `--check` exits 0, and the Q1 `--check` still exits 0.
- Smoke: 281/0 on ef421b19. With the edited hygiene smoke, live de5a10ac still gives 276/0.
- F1 is fixed: `smoke_vow_q1_inbound.cjs` (69017503) now fails a partial build instead of skipping it.

**Harness runs.** Scratch file `/private/tmp/claude-501/-Users-roozbeh-NRGTech-Website-Code-Claude/a0e5e043-bfc2-44d1-9530-9b60efee1be4/scratchpad/q1k/k_attack.mjs`, run against ef421b19:
```
1 F2: old unmatched mail, sign-up, rematch                         -> sold=false portal=false, no record
2 deliberate: old mail, public form, rematch, sign-up              -> sold=false
3 genuine prior client (inquiry -10d, mail -5d)                    -> sold=true portal=false
4 emailed first (-10d), inquiry -5d, rematch                       -> sold=false; 4b after their next email -> sold=true
5 subscriber row -10d, mail -5d                                    -> sold=true
6 public form NOW, then a NEW matched Inbox mail, then sign-up     -> sold=true   (residual, below)
7 only a vow_registration before                                   -> sold=false
8 account without createdAt                                        -> vowKnownBeforeEmail false (true once createdAt is set)
9 change-email into a formed+mailed address                        -> sold=false (createdAt moves with the account, older than the form)
```

**Can a contact be back-dated?** No. Each way in was checked:
- **Timestamps are set by the server.** Every `inquiries.created_at` comes from `recordInquiry`, using `Date.now()`. Every `subscribers.created_at` insert also uses `Date.now()`, and every upsert (`ON CONFLICT`) leaves `created_at` untouched. `received_at` is Graph's `receivedDateTime`. Live D1 stores all three as integer milliseconds (checked with read-only aggregates).
- **No visitor-controlled timestamp.** No public route accepts a timestamp.
- **Unsubscribe is token-gated.** `/unsubscribe` requires a valid token.
- **The one rewrite of an inquiry's email cannot help.** It is change-email (`vow_registration`/`home_evaluation` rows from the last 24 h). It keeps the account's `createdAt`, so the moved rows are never older than the account.

**Residual risk (LOW, inherent to (a+), sold data only):**
- Anyone can create a contact for any address with a public form, today. After that, any new matched Inbox mail from that address counts. That mail could be:
  - a spoofed From that Exchange delivers to the Inbox, or
  - a real later email from someone who writes to Narges often.
- The portal stays shut, and the owner still gets the confirmation email.
- Minor: the sync falls back to the sender-supplied `sentDateTime` only when `receivedDateTime` is missing. Graph always sets `receivedDateTime` on Inbox mail, so this should not happen.

**Behaviour changes**
- A client who emailed before their first inquiry counts only from their next email.
- An account created before the client's first inquiry or subscription never counts by email; it needs the link.
- Contacts known only from Follow Up Boss do not count.
- Records already written as `{via:"inbound_email"}` under live Q1 are not re-checked. Live has none right now (read-only check). Re-run that check just before the deploy.

**T18 stub edit: not weakened.**
- The original assertions are unchanged.
- The stub ignores the bound `created_at`, so T18 itself no longer exercises the ordering. The new smoke covers that with real SQL (node:sqlite).
- On live (no (a+)), the extra stub data goes unused and T18 passes as before.
