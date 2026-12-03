# QA sign-off: VOW terms + privacy add-on (2026-11-30)

**Verdict: FIX FIRST.** One release blocker (F1): marker comments render as visible text in every branded email footer and in two Privacy Policy bullets. It is a one-line fix in the patch script. Everything else holds: activity log, admin route, consent gating on both Home Evaluation copies, dormant re-accept (no I/O), Privacy Policy wording, inline-script parsing, and both add-on orders. After the F1 fix, re-run steps 1 and 7 below (the shas will change).

## Shas

| Item | sha256 |
|---|---|
| live root `worker.js` | 0ba0115db9aadea2d75caff5db0dc12eef31339b3e0ebd03765c03e4806533e9 |
| `_checks/patch_vow_terms_privacy.py` | eba487d2a0eb9d15c0f30f463060a34cbe810ba2e94df18732ad4a86c45eaa80 |
| `_checks/smoke_vow_terms_privacy.cjs` | a02bd864010ea95e0d2531ccec11ec0875a615688175f15294ba1c9704545b51 |
| `_checks/patch_vow_q1_inbound.py` | fb570ee9e0950b26236538b0cfcbe28e777da3fd0b33da20a4156e29efe3510b |
| live + terms (= `_checks/build/worker.live-terms.js`) | 8a23c8051bab48a363638b9d6aba8ae1fde4aeb16ac2f07a2f352347095a6ef1 (reproduced) |
| live + Q1 (= `_checks/build/worker.live-q1.js`) | de5a10acb373e52afa0db16a3eea9bdaf09de4bfc537eba0d1625a2320d43115 |
| live + Q1 + terms, either order | 775b836035e1fd779b4153848584eb933e6cc94ca1e97910af46d7f890b866fe (identical both orders) |

## Mechanical checks (all pass)
- Apply to live gives 8a23c805. A second apply makes no change (same sha). `--check` exits 0 when applied and 1 when absent. `--remove` gives back 0ba0115d byte for byte.
- Q1 then terms gives 775b8360, and terms then Q1 gives 775b8360. Removing Q1 from the combined file gives 8a23c805. Removing terms from it gives de5a10ac.
- `node _checks/smoke.cjs` on live+terms: **281 passed, 0 failed**. On the combined file: **294 passed, 0 failed**. VOW terms T1–T10 PASS in both runs.
- Every inline script on the rendered /privacy-policy, /vow-access, /home-evaluation, /search, /hai and the email shell parses with `new Function()`: 0 failures across the live, terms and combined builds. The client scripts VOW_TERMS_PANEL_JS and VOW_TERMS_CLIENT_JS parse. Neither contains `</script`. The page-script hunks add no backslashes, backticks or `${` beyond the intended server-side interpolations.

## Findings (ranked by user impact)

### F1. HIGH, release blocker (confirmed). Marker text visible in every branded email and on /privacy-policy
- **Where:** patch script line 715 runs every `PRIVACY` block, `email-footer` included, as `"js"`. As a result `// VOW-TERMS-PRIVACY:BEGIN …` / `END …` lines are written into HTML template text. In the built file: `worker.js` (terms build) lines 2737/2739 (brandedEmailShell footer), 45260/45262 (pp-vow-bullet) and 45283/45285 (pp-records).
- **Repro:** render `brandedEmailShell({...})` and `renderPrivacyPolicyPage(chrome)` from 8a23c805, then look at the text.
- **Actual:** the email footer reads "// VOW-TERMS-PRIVACY:BEGIN email-footer Serving Ottawa, including Kanata, Nepean, Barrhaven and Orléans. // VOW-TERMS-PRIVACY:END email-footer You're receiving this…". That footer goes on every email built with the shell (4 call sites: confirm links, Home Evaluation link, resets, guides). The Privacy Policy shows 4 stray lines in sections 2 and 3.
- **Expected:** no marker text. `pp-formsubmit` already does this correctly with `<!-- -->`.
- **Evidence:** `2026-11-30-terms-shots/email-shell-390-MARKER-LEAK.jpg`, `privacy-policy-390-MARKER-LEAK.jpg`. A DOM text-node walk found 4 hits on the privacy page, and the footer's `innerText` contains the marker text.
- **Fix (for Tech):** give `pp-vow-bullet`, `pp-records` and `email-footer` the `"html"` style (`<!-- -->`). `pp-7-title`, `pp-7-body`, `pp-retention` and `pp-updated` sit on object-literal JS lines and are correct as `//`. Add a smoke assertion that the rendered privacy page and the email shell contain no `VOW-TERMS-PRIVACY` outside `<!-- -->`. The smoke passed 281/0 with this leak, which is a coverage gap.

### F2. MEDIUM, dormant (confirmed in code). Open redirect in the re-accept "accept" on /vow-access
- **Where:** VOW_TERMS_CLIENT_JS `T.onAccessPage` (patch script line 280). The check is `to.charAt(0)==='/' && to.charAt(1)!=='/' && no '<' && no ':'`.
- **Repro (node, same check + WHATWG URL):** `?redirect=/%5Cevil.com` gives `"/\evil.com"`. It passes the check and resolves to `https://evil.com/`. `?redirect=/%09/evil.com` decodes to a tab, passes, and also resolves to `https://evil.com/`.
- **Impact:** live only once `VOW_TERMS_FINAL_VERSION` is set, and only after the user accepts.
- **Fix:** `var u = new URL(to, location.href); if (u.origin === location.origin) location.href = u.pathname + u.search + u.hash;`. Alternatively, mirror the server's `vowSafeRedirect` character allow-list.

### F3. MEDIUM, existing bug (confirmed live-equivalent). /search wipes the 401 sign-in card and the 403 confirm card
- **Where:** live `worker.js` 0ba0115d, `runSearchFetch`. The 403 branch (line 23006) and the 401 branch (line 23015) render their card and then `throw`. The final `.catch` at line 23042 runs `list-pane.innerHTML = ''`.
- **Repro (browser pane, stubbed fetch, page `_checks/preview/search-live-stub-qa-terms1130.html`):** go to `?stub=401`, pick "See what sold", then Residential, Any Type, Ottawa, Next, Review Search, Search Listings. A MutationObserver on `#list-pane` recorded `["Loading matching listings…", "<div class=\"listings-status\" …>Sold prices are available to clients with a free account.…", ""]`. With 403: `["Loading…", "<div id=\"oih-sold-verify\" …></div>", ""]`. The signed-out visitor ends on "Your Search Is Ready… not showing automatically yet" with no sign-in prompt (`search-live-sold-401-wiped.jpg`).
- **This add-on:** does not change it. Its new `search-reaccept` branch returns a never-settling promise and so avoids the catch. The 401 and 403 branches are untouched.
- **Fix:** in both branches, `return new Promise(function () {})` after rendering instead of `throw`. Alternatively, have the catch skip clearing for `e.message` `'sign in'` / `'verify'`.

### F4. LOW (confirmed, 390x844). On a phone the "open the terms first" error lands off-screen
- On the Home Evaluation step, with the box near the bottom of the screen, a tap on it opens the panel (up to 240 px tall). `openPanel` scrolls the `<details>` only to "nearest", so the box and the error move below the fold. Measured: box top 851 and error top 930 in an 844 px viewport. The visitor sees the panel open but not why. Suggest scrolling the error or checkbox into view instead. `he-page-390-tick-before-open-panel-opens.jpg`.

### F5. LOW (confirmed). The Privacy Policy activity paragraph omits the hashed IP
- The paragraph lists "your account email address, what you searched for or opened, and the date and time", but every row also stores `ip_hash` (HMAC of the IP, 16 hex). Add "and a scrambled (hashed) form of your IP address", or drop the column. Content/Rome call.

### F6. LOW (decision, not a defect). Section 7 confirmation methods once Q1 ships
- Q1 (fb570ee9) sets `VOW_INBOUND_EMAIL_PROVES_ADDRESS = true`, so an email to Narges also confirms the address. Section 7 names only the emailed link and the reset. That matches Rome's 4.1 SHORT pick and nothing in it is false, but the list is not exhaustive once Q1 is live.

### F7. LOW (confirmed in code). No per-account cap on activity rows
- `/search/api/results?transactionType=sold` has no rate limit and writes one row per request. One confirmed account can script unlimited rows. The `detail` text comes from that user's own query parameters (≤80 chars per key, ≤300 total), and the visitor can only write rows under their own session email. The read is admin-only and the CSV is formula-guarded (`= + - @ \t \r` prefixed with `'`). Suggest de-duplicating identical (email, action, detail) within 60 s, or a daily cap per email.

### Informational
- **ip_hash key:** falls back to the public constant `"oih-vow-activity"` if both `UNSUBSCRIBE_SECRET` and `RESEND_API_KEY` are missing. That fallback would make IPv4 hashes brute-forceable. It is the same pattern as the existing unsubscribe tokens. No raw IP is stored.
- **Uneven coverage:** a Conditional listing whose contract/close dates are served to a VOW session writes no row (the answer has no `sold:true`). `hai_sold_search` writes a row even with 0 results. Re-opening an emailed Home Evaluation link writes a row under the lead's email whoever opens it (no admin skip on that path).
- **Existing /search bug:** the review step shows "Looking to: Rent" for a Sold search, and the alert field `alert-transactionType` is filled with "Rent" (live line 22817).

## Checks that held (beyond the smoke)
- **Consent, server side:** `handleVowRegister` returns 400 unless `agreedTerms === true`, so a direct POST without it is refused. The "panel opened" rule is necessarily browser-only, since the server cannot see it. Stored values: `termsVersion` = `termsAcceptedVersion` = `vowTermsCurrentVersion()` ("draft-2026-08-17" while the final version is ""), `termsAgreedAt` = `termsAcceptedAt` = now, plus a `vow_terms_accepted` activity line. `logInquiryActivity` swallows its own errors, so it cannot fail the sign-up.
- **Tick blocked before the panel is opened, in the browser:** /home-evaluation page copy at 390 (a real click on the box leaves it unchecked, opens the panel, shows the error; after opening, a click ticks it and hides the error). HAI widget copy at 390 (a click on the label text before opening is blocked the same way). Page copy at 1280 renders cleanly. No horizontal overflow at 390 or 1280.
- **/vow-access at 1280:** the P3 label, the Privacy note and the links render. `window.__oihTerms` is undefined, so the dormant client is not injected.
- **Re-accept OFF:** `vowTermsNeedReaccept` returns false before any I/O. Status returns `{required:false}` before session I/O. Accept returns 409. The client is injected only when the final version is set. The /search and /vow-access hooks check `window.__oihTerms` (undefined). In the ON path, read failures fail closed (`catch → true`), and the server still gates if the client check fails open.
- **Privacy Policy rendered diff (live to terms):** only the approved changes. Date → November 30, 2026. Section 2 VOW bullet. Section 3 PropTx records line. FormSubmit.co added. Section 7 title and body (PropTx owner, link-or-reset wording, no email-to-Narges claim) plus the activity paragraph. Retention sentence. Footer date. Plus the F1 marker leak.
- **Email footer:** the new line is correct apart from F1. No OIH email template still names Gatineau as a service area. Remaining Gatineau mentions are in website content (search areas, community hub, guide, FAQ), the HAI and HAIPA prompts, and the Ottawa Guide text (Gatineau described as across the river).

## Commands run (output abridged to the result lines)
```
shasum -a 256 worker.js <patch> <smoke> <q1> build/worker.live-terms.js build/worker.live-q1.js   -> shas above
python3 _checks/patch_vow_terms_privacy.py w.js            -> "36 blocks ... applied"; 8a23c805…
(re-apply)                                                -> "apply: no change (applied)"; 8a23c805…
--check -> 0 ; --remove -> 0ba0115d… ; --check -> 1
q1 then terms / terms then q1                              -> 775b8360… / 775b8360…
node _checks/smoke.cjs w.js                                -> 281 passed, 0 failed
node _checks/smoke.cjs a.js (combined)                     -> 294 passed, 0 failed
node qa_render.cjs (scratchpad) live/terms/combined        -> parseFail=0 everywhere; privacy-policy-terms visibleMarkerLines=4; email-shell-terms visibleMarkerLines=2
```

## Live-only checks (after deploy)
1. Send yourself one real branded email (for example a password reset to an @nrgtech.ca test account) and confirm the footer line has no marker text.
2. Open /privacy-policy live: no `VOW-TERMS-PRIVACY` text, and the date matches the deploy day (`PRIVACY_LAST_UPDATED` is hard-coded to November 30, 2026).
3. `GET /api/admin/vow-activity` signed out → 401 JSON. With admin → JSON; `&format=csv` downloads.
4. Run one sold search as a confirmed test VOW account, then read it back with `_checks/d1_select.sh "SELECT * FROM vow_activity_log ORDER BY id DESC LIMIT 5"`: one row, `ip_hash` 16 hex.
5. Confirm the `UNSUBSCRIBE_SECRET` secret exists on the OIH Worker (name only).
6. `check_live_page` equivalents: parse the inline scripts on /home-evaluation, /vow-access, /search and /hai.

## Out of reach
- Real D1/KV and secrets: offline stand-ins only.
- Dark mode: these OIH pages are light-only.
- The re-accept ON flow in a browser: the smoke T10 covers it server-side, and I code-reviewed the client.

## Cleanup
- No test records were created anywhere: offline only, no emails, no live calls.
- Preview files written: `_checks/preview/{search-live-stub,search-terms-stub,home-evaluation,vow-access,privacy-policy,hai,email-shell}-qa-terms1130.html` (search-terms-stub was written but not used).
- The smoke runs against a non-root file rewrote `_checks/SMOKE_OK.other`.
- Screenshots: `OIH/Admin-Redesign/qa/2026-11-30-terms-shots/` (9 files).

---

## Re-check (2026-11-30, after Tech's fixes; live is now de5a10ac with Q1)

**Verdict: SHIP.** F1–F5 and F7 are fixed and verified, and the F6 wording matches Q1 as it works on de5a10ac. Two low wording/behaviour nits remain (R1, R2); neither blocks.

**Shas:** live de5a10ac… · script e196a2d70b0f6b29b445510032ec403e6dd05c7dc63210609e04d50eae299290 · smoke 60042aa114cd528b945e72d12a02a180796457e7b90d50ab6021d621fd0f3967 · known-before af28d1139d79022d6045ca2ad60ecb989c1d26a89724637116f19810cc07810c.
- Live + terms reproduces **e1184eab2c233a7cc36e5c281097346bb0bb228edcc7aaeeb36bcbc1236ddd1e**. A second apply makes no change, and `--remove` gives back de5a10ac byte for byte.
- Live + known-before = ef421b19…. Live + known-before + terms = **71fd56ce0eef22c5e9493906d856febdf9775abdaa258c26f168cee3edadf367** in both orders. Removing terms from the combined file gives ef421b19, and removing known-before gives e1184eab.
- Smoke: live + terms **297 passed, 0 failed**. Live + known-before + terms **302 passed, 0 failed**. T11–T21 PASS.
- Inline scripts: 0 parse failures on /privacy-policy, /vow-access, /home-evaluation, /search, /hai and the email shell, for both the terms build and the combined build. The two client scripts parse.

**Each fix against the original repro**
- **F1: fixed.** The render script finds 0 visible marker lines on the privacy page and both email-shell variants, in the terms build and the combined build. In the browser, a text-node walk on /privacy-policy finds 0 hits. The email footer `innerText` is "Serving Ottawa, including Kanata, Nepean, Barrhaven and Orléans. You're receiving this…". Shots: `recheck-privacy-390-clean.jpg`, `recheck-email-shell-clean.jpg`.
- **F2: fixed.** The redirect now goes through `new URL(to, location.href)` and navigates only when the origin matches. `/\evil.com`, `/<TAB>/evil.com`, `//evil.com` and `https://evil.com` are all rejected; `/search?x=1` goes through. Smoke T18 covers it.
- **F3: fixed in the browser pane**, using stubbed fetch on the terms build, same wizard path as before.
  - 401: list-pane history is "Loading…" then the sign-in card, and the card stays ("Sold prices are available to clients with a free account. … Sign in or create an account"). Shot: `recheck-search-401-card-kept.jpg`.
  - 403: the confirm-card mount stays.
  - A real 500 still clears the pane ("Loading…" then "").
- **F4: fixed (390x844).** With the box 138 px from the bottom of the screen, a tap leaves the box unchecked and opens the panel. The error then scrolls into view at y 444–463 and the box at 364. Shot: `recheck-he-390-error-in-view.jpg`.
- **F5: fixed.** The activity paragraph now lists "…the date and time, and a scrambled (one-way hashed) form of your IP address."
- **F7: fixed.**
  - One indexed read before each insert. An identical (email, action, detail) row inside 10 minutes returns "duplicate". 500 rows per email in 24 h returns "capped". If the check fails, the row is written anyway.
  - Smoke T19 covers it.
- **F6: matches the code.**
  - The new §7 says: the link or a reset confirms and also opens the Client Portal. An email to Narges that is in her inbox and matched to an inquiry unlocks sold prices too. The portal still needs the link.
  - On de5a10ac, `vowRecordOpensPortal` is true for every proof except `via:"inbound_email"`, and inbound mail is recorded only when matched (worker.js 1308, 1319).

**Remaining (low, not blocking)**
- **R1 (wording):** §7's last sentence says the portal opens "only after you tap the confirmation link". The sentence before it says, correctly, that a password reset also opens it, and so does the Home Evaluation link. Suggest "…only after you open a confirmation link or reset your password."
- **R2 (decision):**
  - Once an account hits 500 rows in 24 h, its para 19 trail stops for the rest of that window. The heaviest user, the most likely scraper, becomes invisible exactly when the record matters.
  - Option: keep writing a single "capped" marker row per hour.
  - Side effect: the "daily cap reached" `console.error` fires on every attempt while the count sits at 500, not once.

**Cleanup:** no test records, emails or live calls. New preview files: `_checks/preview/{search-re-stub,home-evaluation-re,privacy-policy-re,email-shell-re}-qa-terms1130.html`. Four `recheck-*` screenshots added to `2026-11-30-terms-shots/`.
