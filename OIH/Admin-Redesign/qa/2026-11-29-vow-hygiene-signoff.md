# VOW hygiene package: QA sign-off, 2026-11-29

**Verdict: PASS WITH NOTES. Safe to ship, with no regression on any path tested.**

What passes:
- Every sold path requires a confirmed email.
- The verify link cannot be replayed, forged or prefetched.
- Leads survive Resend, D1 and rate-limit failures.
- All earlier harnesses stay green.

What I recommend:
- Close the two **pre-existing** privacy holes (findings 1 and 2) in this package if Tech can do it the same day, otherwise in the very next build. This package is the first one that can prove address ownership, so it's the natural place to fix them.
- Fix finding 3 (Home Evaluation sign-ups limited to 5/h per IP) before the next open house or show.

## Signed-off sha
- **`_checks/build/worker.hygiene.js` = `ac7146a23f325846e8f9865e40389a096c7a6488605ebbf2621248ff409831a2`**, built from root worker.js (live `c8e1979e…`) + `_checks/patch_vow_hygiene.py` `bbcf79f9…`.
- Also confirmed: `worker.hygiene-a.js` (+ phase A) = `26bed8369db671742f236db739138f3142855e4262fa67ea3a95ffe64b18cbe2`, the same whichever script runs first.
- QA rebuilt both from the scripts, and both match Tech's files byte for byte.

Round trips:
- `--remove` is byte-exact: hygiene alone gives root back; hygiene removed from hygiene-a gives phase A; phase A removed gives hygiene.
- Applying either twice is identical.
- Re-applying the contract-date script on top is a no-op.

## Findings (ranked)

1. **Medium-High, privacy (pre-existing class, narrowed by this package): account pre-hijack.**
   - Steps:
     1. An attacker registers an address that has no account yet (or changes their unconfirmed account to it).
     2. The real owner gets "Confirm your email" and clicks it.
     3. The attacker's password and their earlier session now belong to a **confirmed** account for that address.
   - Effect: the portal unlocks the owner's Home Evaluation report (`/downloads/cma-*.pdf` link and estimate), and the attacker's pre-click session gets sold data.
   - Harness section 11: `the attacker's password still signs in (HTTP 200) and the portal UNLOCKS the victim's Home Evaluation report link … the attacker's pre-click session now gets sold data: HTTP 200`.
   - Before this package, the same attacker saw everything immediately with no click.
   - Fix: when a link confirms an address (generic or Home Evaluation link):
     - end every other session for that address;
     - make the confirming device set a new password, or mark the account so password sign-in needs an emailed reset first.
2. **High, privacy (pre-existing, not addressed): the unconfirmed portal still shows the address owner's data.**
   - `/api/client/dashboard` for an unconfirmed account returns the inquiries' **message text**, **pre-approval estimate results** (max price, income), the evaluated home **address**, the activity timeline and meetings. Only the HE and comparison report rows are locked (`portal-lock`, `:9051`).
   - Anyone can register any unclaimed address (harness section 10: `EXPOSES pre-approval result (max price / income), inquiry message text, evaluated home address`).
   - Fix: until confirmed, answer `{ name, emailVerified:false, maskedEmail }` and nothing else. The banner already explains why.
3. **Medium: Home Evaluation sign-ups are limited to 5 per IP per hour.**
   - `reg-limit` (`:1527`) ignores `context: "home_evaluation"`.
   - The 6th visitor in an hour on one connection (open-house tablet, show booth, office) gets 429 and no account. They are recorded only as a `vow_registration` lead with their contact details; the evaluation and its address are never captured.
   - Harness section 12: `6th Home Evaluation sign-up … HTTP 429 rate_limited; account NOT created; leads recorded: ["vow_registration"]`.
   - This falls short of "Home Evaluation lead capture exempt from every limit".
   - Fix: exempt `context: "home_evaluation"` from the account limit, or raise it substantially for that context.
4. **Low-Medium: a D1 app_state failure blocks every sign-up.**
   - The counters fail closed by design, so a sign-up during an app_state outage gets 429: no account, no link.
   - The lead is recorded but labelled "the sign-ups-per-connection limit was reached", which misdescribes an outage.
5. **Low: login CSRF on the new sign-in points.**
   - `POST /api/vow/verify` parses any body (no Content-Type or Origin check), so a cross-site `text/plain` form can sign a visitor's browser into the attacker's own fresh account.
   - `GET /api/home-evaluation/confirm` signs in on first open, so a top-level link does the same.
   - The impact is limited to the attacker's own account. The same class already exists on `/api/vow/login`.
   - Fix: require `application/json` plus same-origin (`Sec-Fetch-Site`/`Origin`) on the POST, and move the HE first-open sign-in behind a POST like the generic link.
6. **Low: the per-IP bad-token lockout blocks valid tokens too.** After 30 bad tokens from one IP in an hour, a valid token from that IP is also refused, with "This link doesn't work anymore". The token isn't spent, and it still works from another IP (verified). This affects shared NAT.
7. **Low: JS-running mail scanners can use up the Home Evaluation link's sign-in.**
   - The HE link confirms through a GET that the page's script calls. A scanner that executes JavaScript (e.g. link detonation) would use up the first-open sign-in.
   - The client still sees the report but is not signed in on that device.
8. **Info: the two gaps Tech left don't block.**
   - **T14** (engine failure): the lead is saved and no figure is shown; the link can still be sent from the gate, the portal banner or /vow-access.
   - **HAI inline card:** HAI gives no figure and points to /vow-access (verified: tool result `email_unverified`).
9. **Info: sold comps and the CMA PDF are still built for unconfirmed visitors.** `soldDataActive` in Home Evaluation (`!vowPasswordStaleForSoldData`) doesn't check confirmation. They are held behind the pending screen and the admin inbox and never reach the visitor until the emailed link proves the address. Some Browser Rendering cost.

## Tech's judgment calls
1. **The client acknowledgement is retired; Narges is still notified.** On every sign-up: FormSubmit "New VOW (sold-data) registration", a `vow_registration` row in the admin inbox, and a FUB call. No "VOW access request received" email goes to the client. (Harness section 1.)
2. **A rate-limited sign-up creates no account but still records the lead.** Confirmed, including plus-addressed sign-ups from one IP (section 8). See finding 3 for the Home Evaluation consequence.
3. **The HE link signs in on first open only.** First open confirms the address, signs in, shows the estimate and never echoes the email. A second open shows the report with no new session. See finding 7.
4. **The email-change limit follows the account.** The 4th change in 24 h is refused even though each change moved the address (keyed on `originalEmail`).
5. **Fixture changes in my harnesses and Tech's smokes.**
   - Reviewed every dated comment: `vow_gate_harness`, `vow_sale_field_sweep`, `vow_contract_date_variants`, `vow_status_rules`, `vow_sold_cap`, `hai_history_scrub`, `cma_links_harness`, `smoke_vow_gate.cjs`, `smoke_vow_contract_date.cjs`.
   - Each one only adds a D1 stub answering `vow:verified:<email>` as confirmed. No assertion was changed or removed.
   - Check counts are unchanged (gate 200, sweep 109, CMA links 50), and stale, missing and forged sessions still fail before or regardless of the flag.
   - Unconfirmed accounts are covered by the new `_checks/qa/vow_hygiene_harness.mjs`.

## Attempts to break it (`_checks/qa/vow_hygiene_harness.mjs`, real SQLite D1: 86/0 on both builds)
- **Token:**
  - A GET or HEAD prefetch of `/vow-access/verify?token=` neither verifies nor sets a cookie. The page is noindex, no-store, no-referrer and removes the token from the address bar.
  - POST confirms once. Reuse returns "already" with **no** new session.
  - Rejected with 400 and no cookie: forged 64-hex, short, upper-case, trailing junk, empty, object. An array-wrapped token is the same token (`String([t])`), so it isn't a bypass.
  - Expired (exp in the past) gives 410, not verified. The lifetime is exactly 48 h.
  - Only the SHA-256 is in D1; the raw token is in neither D1 nor KV.
  - Carol's token opened in Dave's browser verifies Carol only; Dave stays unconfirmed.
- **Timing:** unknown vs near-miss token, 0.08 vs 0.07 ms (offline). The lookup is by hash key with no secret comparison.
- **Unconfirmed user, every sold path:**
  - Sold search: 403 `email_unverified`.
  - By-ID popup: 403 with the masked email.
  - Photos of a Closed record: refused.
  - All refusals are no-store.
  - HAI `search_sold_listings`: refused with `email_unverified`, no figure to the client or the model.
  - HAI `get_home_history`: no sold price.
  - Portal: HE and comparison rows locked, no `/downloads/cma-*.pdf` anywhere (but see finding 2).
  - Home Evaluation: pending screen, no estimate.
- **Change email:**
  - To another account's address, in any case: 409 taken, nothing moved.
  - Signed out: 401. Invalid address: 400.
  - It moves the account to the lower-cased address, and this session follows.
  - The old address's link stops working, and the link goes to the new address.
  - Once confirmed: 409 verified.
  - Other accounts' sessions are untouched.
- **Rate limits:** a resend within 60 s gives 429; a case-variant sign-up gives 409. Plus-addressing can't get more than 5 links out of one IP in an hour.
- **Admin cookie:**
  - An admin session alone passes the sold search and popup.
  - Admin plus an unconfirmed VOW session passes on the admin session.
  - Forged, empty, malformed, orphaned or name-prefixed admin cookies, each combined with an unconfirmed VOW session: 403, no sold data.
  - HAI with only an admin cookie gets no sold data (by design).
- **Same password:** the voluntary or expired change returns 400 `same_password`. Reset-with-token refuses the same password and the token still works afterwards. A completed emailed reset confirms the address.
- **Backfill:** an old account with a completed emailed reset is confirmed lazily (200). One without proof gets 403. Q1 is off.
- **Lead capture:**
  - Resend down: lead saved, no estimate, `emailSent:false`.
  - Send limit hit: lead saved, `emailError:"rate_limited"`.
  - D1 app_state failing: lead saved, no estimate.
  - D1 fully down: Narges still gets it by FormSubmit (and FUB), and no estimate is shown.
  - A confirmed visitor gets the estimate directly.

## Results

```
smoke  hygiene 201/0 | hygiene-a 213/0 | root (live c8e1979e) 187/0
gate harness 200/0 (both) | sale-field sweep 109/0 (both) | variants: all hold (both) | status rules: all hold (both)
sold cap: holds (both) | HAI history: ok/ok (both) | CMA links (hygiene-a) 50/0 | hygiene harness 86/0 (both)
render_vow_hygiene (OIH_PREVIEW_SUFFIX=-qa1129) + render_pages (-qa-hyg1129): every inline script parses
Browser 375 px: verify page states ok / already / expired / invalid / error render, 0 overflow, no target under 44 px;
  popup unconfirmed -> "Confirm your email to see sold prices" card, Send -> "Check your inbox … Send again in 60s", no sold figure
```

## Not verified
- Real Resend delivery and real mail-scanner behaviour (finding 7).
- Real D1 contention on the counters.
- The live site. No sign-ups and no emails on live, per the rules.

## Files and cleanup
No records were created on live, no emails were sent, nothing was deployed.

Files I created:
- `_checks/qa/vow_hygiene_harness.mjs`
- previews: `_checks/preview/vow-hygiene-{access,verify,popup}-qa1129.html` and `{hai,home,notfound,narges}-qa-hyg1129.html`

The root smoke run rewrote `_checks/SMOKE_OK`; root worker.js passed, 187/0.

---

## Final (2026-11-29, late): **FIX FIRST: one small fix, then ship**

The build under review is `_checks/build/worker.hygiene.js` = `c51702514579171d7522c7f6e751fbda14fb06caf6eecad1dcb374a9c1626d0e`, from `_checks/patch_vow_hygiene.py` `a0ab5a62…` on live `c8e1979e`. `worker.hygiene-a.js` = `6fdfeccda685b8d46bd969ca3ce2121fe13e89c60cc04d428d9c08c59676de60` (+ phase A, the same whichever script runs first). QA rebuilt both from the scripts and both match Tech's files byte for byte. Round trips are byte-exact. PLACEHOLDER count: 0.

All of Tech's fixes 1–6 and the tap step work as described.

**What has to change before release:** the Home Evaluation link can still hand over the account.
1. The HE confirm page keeps `?token=` in the address bar (Tech's open item 1). Browser history, synced history and screenshots therefore hold a live link for up to 48 h.
2. Before the owner taps, anyone with that URL can tap it from their own browser. That confirms the address and offers set-password, and set-password signs them in.
3. After the owner taps from another device (account locked until a password is chosen), even a **plain cross-site GET** of `/api/home-evaluation/confirm?token=` (no tap, no same-origin check) issues a fresh `setPasswordUrl`. QA section 13: `while locked, a plain cross-site GET of the HE link API (no tap) returns a NEW setPasswordUrl … and that token sets the password from a third client: HTTP 200, signed in`.

The fix is small:
- (a) strip the token from the address bar on the HE confirm page, as the verify page already does (`history.replaceState` after reading it);
- (b) issue or re-issue a set-password token only on the POST tap (same-origin JSON), never on a GET.

After that, re-running `_checks/qa/vow_hygiene_harness.mjs` is enough to sign off.

### Results on c5170251 / 6fdfeccd

```
smoke  hygiene 210/0 | hygiene-a 222/0
hygiene harness (with QA sections 13-14 added): 126 passed, 1 failed on both builds
  (the 1 = over-cap lead token unreadable while D1 app_state is down; see low items)
gate 200/0 | sweep 109/0 | variants: all hold | status rules: all hold | sold cap: holds | HAI history ok (both builds)
CMA links (hygiene-a) 50/0
render_vow_hygiene -qa2-1129 + portal preview + render_pages -qa2-hyg1129: every inline script parses
```

### Review of Tech's edits to my harness
No assertion was weakened.
- **Three reversed expectations, each deliberate (fix 1 / fix 6) and stricter:**
  - The pre-verify session is now **ended** (401) by a confirmation, where before it was unlocked.
  - Carol's token in Dave's browser now gives `set_password` with no session for anyone, where before it signed Dave's browser in as Carol.
  - After 30 bad tokens from one IP, further bad tokens get 429 and a valid token from that IP is accepted.
- **Notes turned into assertions:**
  - Sections 10 and 11 (portal answer is only `{name, emailVerified, maskedEmail}`; the pre-hijack now fails for the attacker).
  - Section 12 (30/h Home Evaluation cap, then a lead token).
- **`call()`** only lets a test set its own content-type.
- **`scanPage()`** runs the page's scripts in a stub DOM and swallows script errors, so on its own it could pass vacuously. I confirmed the same thing in a real browser: on load, the verify and HE pages show only the "Confirm…" button with no estimate and nothing confirmed; the tap sends exactly one POST.

### Rome's checks
- **Pre-hijack (section 11):** the victim's tap gives `set_password` with no session. The attacker's password gets 401 `password_reset_required`, and the attacker's pre-click session is dead (portal 401, sold 401).
- **Scanner without a tap:** nothing is confirmed, no session, and the sign-up session stays alive.
- **Same-browser tap:** smooth flow, confirmed and signed in.
- **Cross-device:**
  - set-password token: 64-hex, 1 h, single use;
  - refused: forged, short or upper-case token (400), cross-origin (403), `text/plain` body (403), weak password (400), the old password (400); none of those spends the token;
  - second use: 400; expired: 410;
  - a locked owner can recover through Forgot password.
- **CSRF:** cross-site verify, login, register, set-password, resend, change-email and HE tap all get 403, with nothing changed.
- **Lead capture:**
  - Resend down, the send limit hit, and D1 app_state down all save the lead with no estimate shown. With D1 fully down, FormSubmit and FUB still reach Narges.
  - The over-cap lead token saves the full evaluation lead (also with Resend down).
  - The lead token unlocks nothing else (sold 401, portal refused), and a forged lead token gets 401.
  - A Home Evaluation sign-up goes ahead when the counter can't be read (deliberate: lead first).

### Tech's open items
1. **The HE confirm page keeps the token in the address bar: BLOCK**, together with the GET re-issue above.
2. **The error line after a failed HE tap reuses "Open the link again in a minute": no block.** It's cosmetic; "Tap the button again" would fit better.
3. **Compare-two-homes has no over-cap lead token: no block.** Over 30/h on one IP, a compare visitor leaves only contact details.
4. **A Forgot-password reset ends the account's other sessions: no block.** That's correct security behaviour.

### Low items (no block)
- The over-cap lead token lives in D1 app_state. If app_state fails when the evaluation is submitted, it gets 401 and only the contact lead survives, not the address (a double-fault edge).
- Portal at 375 px: the "Confirm your email" banner sits below Saved Homes and Recurring Searches, under the fold. Moving it to the top would help.
- HAI inline card and the T14 client fallback: unchanged, still no block.

### Browser, 375 px (local previews from c5170251)
- **Verify page:** "Confirm your email / One more tap… / Confirm my email", nothing confirmed on load, token stripped from the URL. Tap → "Email confirmed / You're signed in…". 0 overflow, no target under 44 px.
- **Set-password form:** "Choose a password to finish", labelled "New password" field, 48 px, `autocomplete="new-password"`, Show toggle, "Save and continue".
- **HE confirm page:** "Confirm and see my home's value" (48 px), no estimate before the tap. Tap → estimate shown. Other browser → choose-a-password offer. Failure → "couldn't confirm your email just now". **The URL still holds `?token=`.**
- **Portal while unconfirmed** (with the Worker's verify module injected, as the live response does): "ONE MORE STEP / Confirm your email to unlock sold prices and open your reports…", every private section reads "Shows here once you confirm your email.", 0 overflow.

### Files
New QA files:
- harness sections 13–14 in `_checks/qa/vow_hygiene_harness.mjs`
- `_checks/preview/vow-hygiene-*-qa2-1129.html` (access, verify, popup, he-confirm, portal)
- `{hai,home,notfound,narges}-qa2-hyg1129.html`

No records were created on live, no emails were sent, nothing was deployed.

---

## Final verdict (2026-11-29, re-sign): **PASS, signed off**

**Signed-off sha:** `_checks/build/worker.hygiene.js` = **`d56ee698d611e94b683a6a25724d0c9153605b9c78bb18848a89b219a5212167`**
- Built from live root `c8e1979e…` + `_checks/patch_vow_hygiene.py` `c5d2ce03…`.
- Also confirmed: `worker.hygiene-a.js` = `a3ea221702ba66f11bc123547782d03e16626bbca0f6ff687542df5bf428732c`, the same whichever script runs first.
- QA rebuilt both from the scripts and both match Tech's files byte for byte.
- `--remove` is byte-exact in every direction, applying twice is identical, re-applying the contract-date script is a no-op, and PLACEHOLDER count is 0.

The HE link blocker is fixed:
- (a) The HE confirm page now shows `/home-evaluation/confirm` with no token in the URL (browser, 375 px). The tap still POSTs the token held in memory and reveals the estimate.
- (b) No GET mints anything.
  - My section 13 now asserts it, instead of only noting it.
  - While locked, a cross-site GET, a same-origin GET and a GET carrying the old sign-up cookie all return no `setPasswordUrl`, no session and no 64-hex token.
  - Before any tap, a GET with or without the asking cookie returns exactly `{ confirmRequired: true }`.
  - A cross-site POST tap gets 403. `GET /vow-access/verify?token=` / `?set=` sets no cookie and contains no minted token.
- **Code sweep:** every site that mints a session or set-password token sits behind a POST route: `vowConfirmAddress`, `handleVowSetPassword`, register, login, reset-password, reset-with-token, `handleVowVerify`, and the HE confirm POST. The HE GET branch returns `{confirmRequired:true}` whenever the account is unconfirmed or locked, and never sets a cookie.

**The 194 vs 200 discrepancy is a harness invocation difference, not a regression.** `vow_gate_harness.mjs` runs its section-8 no-regression comparisons (6 checks, against the unpatched worker) only when a baseline path is passed as the second argument.
- Root c8e1979e: 200/0 with the baseline, 194/0 without.
- d56ee698: 200/0 with the baseline, 194/0 without.
- To compare like with like, run `node _checks/qa/vow_gate_harness.mjs <build> worker.js`.

### Results

```
smoke  hygiene 210/0 | hygiene-a 222/0
hygiene harness (my sections 13-14, section 13 tightened): 134 passed, 1 failed on both builds
  (the 1 = over-cap lead token unreadable while D1 app_state is down; known low edge, no block)
gate 200/0 (with baseline) | sweep 109/0 | variants: all hold | status rules: all hold | sold cap: holds | HAI history ok (both builds)
CMA links (hygiene-a) 50/0
render_vow_hygiene -qa3-1129 (+ portal) + render_pages -qa3-hyg1129: every inline script parses
Browser 375 px: HE token stripped, tap -> one POST with the in-memory token, estimate shown; portal banner at 345 px (above the 812 px fold)
```

Tech made no edits to my harness this round (still the same 16 dated comments). My only change was to tighten section 13.

### Still open (no block)
- The over-cap lead token lives in D1 app_state, so it fails when app_state is down at evaluation time; the contact lead survives.
- Compare-two-homes has no over-cap lead token.
- The HAI inline card and the T14 client fallback are still unwired.

No records were created on live, no emails were sent, nothing was deployed. New previews: `_checks/preview/vow-hygiene-*-qa3-1129.html`, `{hai,home,notfound,narges}-qa3-hyg1129.html`.
