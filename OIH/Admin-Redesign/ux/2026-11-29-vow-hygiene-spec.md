# OIH VOW hygiene package: UX spec (email verification, existing accounts, Home Evaluation, password change, admin sold search)

_UI/UX, 2026-11-29. Ships after the contract-date release and before phase A (Roozbeh, 2026-11-29). Specs only; no `worker.js` or patch-script edits. OIH brand only. Phone first (390/375/360 px). Every visible string is a keyed **text slot** (`v.*`) for Content; quoted words are placeholders. Wireframes: `OIH/Admin-Redesign/ux/2026-11-29-vow-hygiene-wireframes.html`._

Sources: PropTx VOW Policy paras 1, 6, 7(a)(b) via `_team/reports/2026-11-29-proptx-status-display-rules.md`; QA `OIH/Admin-Redesign/qa/2026-11-29-contract-date-signoff.md` findings 3, 8, 9; memory `project_client_portal_home_eval_gate`, `project_oih_vow_password_reset`, `project_home_eval_lost_lead_incident`.

---

## 0. Outcome and what I checked

**Outcome.**
- **The gate.** Sold data needs all three: signed in, email verified, password inside 90 days. Every sold path checks them in that order and shows one matching card.
- **One verification link per journey.** On `/vow-access` it is a new "Confirm your email" message. Inside Home Evaluation, the existing "Confirm & see my home's value" email (already sent to fresh sign-ups) becomes the verification link. Nobody gets two emails.
- **Lead capture.** Unchanged and still first.
- **Existing accounts.** Two signals that prove email ownership are backfilled as verified. Everyone else sees a one-time "Confirm your email" card with a Send-link button the next time they reach sold data. Nobody is emailed unprompted.

**Code read (not run).**
- `handleVowRegister` (~1222) writes `vow:user:<email>` and returns a session cookie in the same response. The record has no verified field.
- `getVowSessionUser` (~1182) returns name, email, phone, createdAt and passwordSetAt.
- Home Evaluation (~19601):
  - The pending-verification branch is chosen by `isFreshSignup`, meaning the account was created **less than 15 minutes ago**.
  - That branch stores the finished estimate, comps and **soldComps** in `home_eval_pending:<token>` for 48 h and emails "Confirm & see my home's value".
  - **If the email can't be set up, it falls through to the direct reveal**, which shows sold comps to an unverified person.
  - An account more than 15 minutes old gets the direct reveal, verified or not. The code comment's assumption that "a returning visitor already proved their email at sign-up" is not true for anyone who signed up on `/vow-access`.
- `handleHomeEvaluationConfirm` (~19711) returns the pending payload to anyone holding the token. The payload carries no email and nothing records that the link was clicked.
- `handleVowResetWithToken` (~1527) claims a single-use D1 token, sets the password, logs `vow_password_reset` in `inquiry_activity` and **signs the visitor in on that device**. That is the precedent for a link that signs you in.
- `handleVowResetPassword` (~1321), the voluntary or expired change, never compares the new password with the old one (finding 8).
- `/search/api/results` with `transactionType=sold` (~20604) accepts only a VOW session; an admin session gets 401 (finding 9).

**Seen in the browser earlier today.** Live `/vow-access` at 390 px opens on Create Free Account, and its register success panel auto-redirects after 1.4 s. **Not done:** no sign-up, no email sent, no account created (rules).

---

## 1. Rules (the gate)

| Order | Check | Fails → what every sold path shows | API answer (Tech) |
|---|---|---|---|
| 1 | Signed in (VOW session) **or admin session** | Sign-in card (A7 state 2 in the phase A spec) | `401 sign_in_required` |
| 2 | `emailVerifiedAt` set (admin session skips) | **Confirm-email card** (V3) | `403 email_unverified` with `{maskedEmail}` |
| 3 | Password set ≤ 90 days ago (admin skips) | Refresh-password card | `401 password_refresh_required` (exists) |
| 4 | — | Sold data | 200 |

- **One helper** decides this for every path, e.g. `vowSoldAccess(request, env)` returning `{ok, reason, user, admin}`. Today the check is spread over 5 call sites (QA finding 8 lists them); every one of them switches to the helper.
- **Verified sticks.** Once verified, an account stays verified, even through password changes. It goes back to unverified only if the email address changes (V6).
- **What stays open without verification:** signing in, the Client Portal (the client's own inquiries, meetings, pre-approval results), active listings, saving favourites and saved searches, and the Home Evaluation **lead capture**.

---

## 2. Flows

### V1. Sign-up on `/vow-access`

```
Create account form ─▶ POST /api/vow/register
   ├─ account saved (unverified), vow_registration inquiry saved   ← unchanged, first
   ├─ session cookie set (they stay signed in: portal and active listings work)
   ├─ verification email sent (Resend, FROM_NARGES)  ── failure never blocks the above
   └─▶ "Check your inbox" panel (V2), replacing the 1.4 s auto-redirect
```

- The register response adds `{verified:false, verificationEmail:"sent"|"failed"|"rate_limited"}`.
- **No auto-redirect after sign-up.** The panel stays put so they read it. It offers a "Continue to {where you were going}" link (slot `v.inbox.continue`) to the `redirect` target. If that target is a sold page, they'll meet the confirm card there, which is consistent.
- **Sign-in of an unverified account:**
  - If `redirect` is a sold path (`/search?mlsId=…`, `/search?…transactionType=sold`, `/home-evaluation/confirm…`), the success panel becomes the V3 confirm card with its Send-link button.
  - Otherwise, the redirect continues as today and the gate appears where they hit sold data.

### V2. "Check your inbox" state (after sign-up, or after any Send link)

Lives in the same panel area (`/vow-access`), inside the listing popup and on the `/search` sold results, wherever the send happened.

| Slot | Content (placeholder) |
|---|---|
| `v.inbox.title` | "Check your inbox" |
| `v.inbox.body` | "We sent a link to {maskedEmail}. Open it on any device to unlock sold prices." |
| `v.inbox.junk` | "Not there after a few minutes? Check junk or spam." |
| `v.inbox.resend` | "Send it again" (button; becomes `v.inbox.resend_wait` "Send again in {s}s" during the cooldown) |
| `v.inbox.sent_again` | "Sent. It can take a minute." (toast or inline, 4 s) |
| `v.inbox.change` | "Wrong email? Change it" (text button → V6) |
| `v.inbox.continue` | "Continue browsing" (link to `redirect` or `/search`) |
| `v.inbox.failed` | "We couldn't send the email just now. Try Send it again." (when `verificationEmail:"failed"`) |
| `v.inbox.limited` | "You've asked for several links. Try again in {minutes} minutes." |
| `v.inbox.done` | "Email confirmed. Sold prices are unlocked." (shown when polling sees verified) |

- **Masked email:** `r•••@nrgtech.ca`, first letter plus domain. The full address is shown in V6 so a typo can be spotted: **"Is {email} right?"** (slot `v.change.question`). The full address is fine there because it's their own session.
- **Auto-advance.** While the panel is visible, the page re-checks `/api/vow/session` (which now returns `emailVerified`) on `visibilitychange → visible` and every 10 s, stopping after 15 min. When the account is verified it shows `v.inbox.done` and continues to `redirect` after 1.4 s. This covers the common phone path: tap the link in Mail, come back to the Safari tab, and it has already moved on.
- Buttons are 48 px pills; text buttons are 44 px tall.

### V3. Confirm-email card on sold paths (signed in, unverified)

The same card component everywhere, with the slots `v.gate.*`:

| Slot | Placeholder |
|---|---|
| `v.gate.eyebrow` | "ONE MORE STEP" |
| `v.gate.title` | "Confirm your email to see sold prices" |
| `v.gate.body` | "Ontario's sold-data rules ask us to confirm your email once. We'll send a link to {maskedEmail}." |
| `v.gate.send` | "Send the link" (primary pill) |
| `v.gate.change` | "Not your email? Change it" (text button → V6) |

After a tap on Send, the card turns into the V2 state in place.

| Path | Where the card appears | Details |
|---|---|---|
| `/search` "See what sold" | In place of the results grid, under the filters | Filters stay usable; the card re-runs the search when verified |
| Listing popup, sold or leased record | The popup body (same shell as the phase A sign-in card) | No photo, address or facts, matching decision 1 |
| HAI chat, sold questions | HAI's reply text plus a small inline card with the same button | Tool result `email_unverified` → instruction slot `v.hai.unverified` (for ai-model): "The visitor is signed in but hasn't confirmed their email. Do not give or estimate any sold price. Say one short sentence that sold prices unlock after they confirm their email, and that a link can be sent from the card below." |
| Client Portal | A banner at the top of the dashboard, persistent until verified | `v.portal.banner` "Confirm your email to unlock sold prices and open your reports." with a Send-the-link pill. **Report links that contain sold comps** (Home Evaluation CMA PDFs, comparison reports) show as locked rows: `v.portal.report_locked` "Opens after you confirm your email". Pre-approval results and activity stay open. |
| Home Evaluation | Not a card: the V4 flow | — |

Copy note for Content: the reason line must not claim more than the policy says. "Board rules" is accurate; "Ontario law" is not. This is the wording question Content already raised.

### V4. Home Evaluation (lead capture unchanged)

**Rule:** the branch keys on **verified**, not on account age. The lead is saved exactly as now: validation → `recordInquiry` and `sendHomeEvalLead` → engine.

```
Step 6 sign-up/sign-in ─▶ runEvaluation ─▶ POST /api/home-evaluation
   ├─ lead captured FIRST (unchanged; smoke check 36 still pins it)
   ├─ engine runs WITH sold comps (computation, not display; Narges's CMA needs them)
   ├─ verified?  yes ─▶ direct reveal + portal (today's returning-user path)
   │             no  ─▶ store pending payload (now incl. email) 48 h
   │                    ─▶ send "Confirm & see my home's value" (THIS is the verification link)
   │                    ─▶ {pendingVerification:true, emailSent:true|false}
   └─ UI: "Check your inbox" (existing pending screen + V2 resend / change email)
Click link ─▶ /home-evaluation/confirm?token=T
   ├─ marks vow:user:<email> verified (emailVerifiedVia:"home_eval_link") if not already
   ├─ signs them in on that device (same as the reset link does today)
   └─ shows the estimate + comps (existing confirm page)
```

Decisions:
1. **The emailed report link verifies them. Yes.** It goes only to the address on the account, so clicking it proves ownership exactly like a dedicated link. Tech adds `email` to the `home_eval_pending` payload, and the confirm handler sets `emailVerifiedAt` once. Re-opening the link later (it stays readable for 48 h by design) doesn't re-verify or change anything.
2. **Inside Home Evaluation, register does not send the generic verification email.** The client passes `context:"home_evaluation"`, and the Home Evaluation response sends the combined one, so there's one email, not two. **Fallback:** if the evaluation request fails (502, timeout), the page calls `POST /api/vow/verify/send` so the visitor still gets a plain verification link. The failure message keeps today's honest wording plus their answers on screen.
3. **No more fall-through reveal.** If the confirm email can't be sent, the response is still `pendingVerification` with `emailSent:false`. The screen shows `v.he.email_failed` ("We couldn't email your link. Your request reached Narges and she'll follow up. You can also send the link again.") with the Send button. The estimate and sold comps are never shown to an unverified visitor, whatever fails.
4. The 15-minute `isFreshSignup` rule goes. A verified account gets the direct reveal whatever its age; an unverified one is always held.
5. **Change email from the Home Evaluation pending screen** (V6) re-sends the **Home Evaluation** link (not a generic one) and updates the lead's email (V6.3).
6. The HAI-chat-embedded Home Evaluation widget (`HOME_EVAL_WIDGET_JS`) is a separate copy of this logic. It gets the identical change. The smoke check must cover both.

Text slots for Home Evaluation: `v.he.pending_title` (existing screen title, keep the live wording unless Content changes it), `v.he.pending_body`, `v.he.email_failed`, `v.he.resend`, `v.he.change`, plus the V2 slots reused.

### V5. The verification link itself

| Item | Rule |
|---|---|
| Link | `https://ottawaidealhomes.ca/vow-access/verify?token=<64 hex>`. The token is random; only its SHA-256 is stored, in D1 `app_state` key `vow:verify:<hash>` → `{email, redirect, createdAt, usedAt}`. No KV for tokens. |
| Expiry | **48 hours**, the same as the Home Evaluation link, so both emails say one thing |
| Use | **Single use.** Several unexpired links can coexist (any recent email works); using one doesn't kill the others, but once the account is verified the rest just answer "already confirmed". |
| On success | Set `emailVerifiedAt`, `emailVerifiedVia:"link"`; log `vow_email_verified` in `inquiry_activity` (Narges sees it on the client's timeline); **sign in on that device** (same strength and precedent as the reset link); show `v.verify.ok_title` / `v.verify.ok_body` and continue to the stored `redirect` after 1.4 s (`v.verify.continue` link as fallback). `history.replaceState` drops the token from the address bar. |
| Already verified (any token, valid or used) | `v.verify.already` "Your email is already confirmed." + Continue |
| Expired | `v.verify.expired_title` "This link has expired" + `v.verify.expired_body` + **one** button `v.verify.expired_btn` "Send a new link". If a session exists it sends straight away (V2 state); if not, it goes to `/vow-access?tab=signin&redirect=…` first. |
| Used / unknown | `v.verify.invalid_title` "This link doesn't work anymore" + the same button. Don't say whether an account exists. |
| Server error | `v.verify.error` "We couldn't confirm your email just now. Open the link again in a minute." Nothing consumed: claim the token only after the KV write succeeds, the same pattern as the reset handler. |
| Email | Subject `v.mail.subject` "Confirm your email for sold prices"; heading `v.mail.heading`; one sentence `v.mail.body`; button `v.mail.cta` "Confirm my email"; `v.mail.expiry` "This link works for 48 hours."; `v.mail.ignore` "Didn't sign up? You can ignore this email." Branded template `sendBrandedEmail`, from FROM_NARGES. |

### V6. Change a mistyped address (only while unverified)

Entry: `v.inbox.change` / `v.gate.change` / the Home Evaluation pending screen.

1. **Sheet:** `v.change.question` "Is {email} right?", then a field `v.change.label` "Correct email", type `email`, 16 px, prefilled with the current address (selected), then `v.change.btn` "Send the link to this address", then `v.change.cancel`.
2. **Server:** `POST /api/vow/change-email {newEmail}`. Session required; account unverified; new address not taken.
   - Moves `vow:user:<old>` to `vow:user:<new>` and re-points the session.
   - Invalidates outstanding tokens for the old address.
   - Sends a new link: the Home Evaluation one if a pending evaluation exists, otherwise the generic one.
   - Answers `{ok, maskedEmail}`.
   - Errors: `v.change.err_taken` "That email already has an account. Sign in with it instead." (with a sign-in link); `v.change.err_invalid` "Check the email address."; `v.change.err_verified` (a verified account can't change its email here: "Your email is already confirmed. Ask Narges to update it.").
3. **The lead follows the correction.** The `vow_registration` inquiry and any `home_evaluation` inquiry created by this account in the last 24 h get the new email. Log `inquiry_activity` "Email corrected by the client from {old} to {new}" so Narges sees why. FUB write-back is OFF, so FUB keeps the old address. The activity line says so, and Narges fixes FUB by hand (slot `v.change.admin_note`).
4. **Rate limits:** V7.

### V7. Rate limits (D1 atomic counters, the same mechanism as `vow:forgot:*`; fail closed)

| Action | Limit | Over the limit |
|---|---|---|
| Send / resend verification (per account) | **60 s cooldown** (UI countdown) and **5 per 24 h** | `v.inbox.limited` |
| Sends to one email address, all sources (register, resend, change, Home Evaluation confirm) | **5 per hour** | Silent no-send plus `v.inbox.limited` (avoids mail-bombing someone else's inbox) |
| Per IP: verification sends | **20 per hour** | `v.inbox.limited` |
| Per IP: new accounts | **5 per hour** | `v.reg.limited` "Too many sign-ups from this connection. Try again later." (the account isn't created; nothing else changes) |
| Change email (per account) | **3 per 24 h** | `v.change.err_limited` |
| Verify link attempts per IP (bad tokens) | **30 per hour** | Answer as invalid; log |

The Home Evaluation **lead capture is exempt from every limit**. A rate-limited email never stops `recordInquiry`.

---

## 3. Existing accounts (all unverified today)

Scale: memory shows 13 `vow_registration` rows in D1 as of 2026-11-23; there are probably a few more now. QA or Ops should count `vow:user:*` before the deploy.

**Signals that already prove email ownership, and whether they count:**

| Signal | Recorded today? | Counts as verified? |
|---|---|---|
| Completed a password reset through the emailed link (since 2026-11-24) | **Yes**: `inquiry_activity` type `vow_password_reset` | **Yes.** The token went only to that address. Backfill `emailVerifiedVia:"password_reset"`. |
| Clicked the Home Evaluation confirm link (since 2026-09-02) | **No.** The confirm handler reads KV and logs nothing; pending records expire in 48 h | Can't be proven after the fact. From now on it counts (V4). |
| Sent an email from that address that Narges's mailbox received (`mailbox_messages` inbound, M365 sync) | **Yes** | **Recommended yes** (`emailVerifiedVia:"inbound_email"`). A reply from the address shows its owner reads it. The residual risk is a spoofed sender that got past Microsoft's filtering, which is low. This is Roozbeh's call (Q1). |
| Narges replied and the client opened it | No open tracking | No |
| Account older than N days / has logged in | — | No. That proves nothing about the inbox. |

**Recommendation (least friction):**
1. A one-time backfill script (Tech, run with the deploy) sets `emailVerifiedAt` for the signals above and logs one `inquiry_activity` line per account. It reports counts only (no addresses) in the release note.
2. Everyone else meets the **V3 card on their next sold view**: one tap sends the link, and sold data waits until they click it. Their portal, inquiries and active listings keep working.
3. **No bulk email** to existing accounts. It isn't needed, and an unrequested email to everyone just to re-confirm invites spam flags.
4. Narges gets a short heads-up (Lux or the release note) that a client may say "it asked me to confirm my email". The answer is "tap Send the link and open it".
5. Accounts already holding a pending Home Evaluation (rare) verify through V4 when they click.

---

## 4. Password change: reject the same password (finding 8)

- Applies to `handleVowResetPassword` (voluntary and 90-day expired change) **and** `handleVowResetWithToken` (forgot password). In both, if the new password verifies against the current hash → `400 {error:"same_password"}`. Nothing is changed and no token is consumed. The reset-with-token path must check this before claiming the token.
- Slot `v.pw.err_same`: "Choose a new password. It can't be the same as your current one." It shows inline under the new-password field, focus returns to that field, and the field is cleared.
- Out of scope, noted: no "last N passwords" history; same only.

---

## 5. Admin session can run the sold search (finding 9)

- `/search/api/results?transactionType=sold`, `/search/api/listing` (sold records) and `/listing-photos` for sold records accept an **admin session** as fully allowed. It skips steps 2 and 3, because Narges's own MLS access isn't governed by the consumer VOW rules. That is the same reasoning the code already uses for HAIPA (`computeHomeValueEstimate` comment ~19670).
- **Visible cue:** when the sold data was allowed by the admin session (and there is no VOW session), the results header shows a small grey pill `v.admin.pill` "Signed in as admin", and the popup shows it under the MLS® line. Narges knows why she sees sold prices, and she knows a client on another device won't see them the same way.
- **Not** extended to public HAI chat for an admin. She has HAIPA in the admin with full access. Keep the public assistant's behaviour tied to a VOW account, which avoids confusing tests.
- The 100-result cap (QA finding 4, para 28) applies to admin sold searches too; it's a Tech item outside this spec.

---

## 6. Risks to lead capture, and the guard for each

| Risk | Guard |
|---|---|
| Register or Home Evaluation fails because Resend failed | Email sending is always after the account and the inquiry are saved, and its failure is reported, not thrown. Smoke check: a stubbed Resend failure still yields an `inquiries` row and `pendingVerification`. |
| Verification is put in front of lead capture by mistake | Smoke check 36 stays, and a new check asserts `recordInquiry` runs before any verification branch in `handleHomeEvaluation`, in both the page and the HAI widget code paths. |
| Rate limit blocks a real lead | Lead capture is exempt from every limit (V7). |
| Mistyped email → lead with a dead address | V6 corrects it, and the lead's inquiries follow. The phone number is still on the lead, and Narges sees the correction in the activity log. |
| Fewer clients see their estimate (they never click) | Narges still has the lead, which is what matters commercially. Today's fresh sign-ups already wait on this link. Measure: count of `pendingVerification` vs confirmed in 30 days (D1 query, no new storage). |
| Hotmail/Outlook.com delivery delay (memory: hours, Microsoft → Hotmail) | Junk-folder line, resend, and auto-advance when it arrives. Narges's follow-up isn't affected. |
| Unverified visitor sees sold comps through a side door | One helper (§1) for every path. The fall-through reveal is removed (V4.3). `/api/home-evaluation/confirm` only works with the emailed token. |
| The CMA PDF URL holds sold comps | Out of this package, flagged: Tech should confirm the PDF URL is unguessable and not linked anywhere public. A portal link to it is now locked until verified (V3). |
| KV writes | One KV write per verification and per email change (the user record). Tokens and counters live in D1. Fine on Workers Paid. |

---

## 7. Test cases (offline harness first; @nrgtech.ca only)

Offline: Tech's local harness with a stubbed Resend that captures the link. Live after the deploy: QA only, with addresses like `qa+vow1@nrgtech.ca`, if plus-addressing reaches the nrgtech.ca mailbox. If it doesn't, use separate @nrgtech.ca aliases Roozbeh names. **Every test account, inquiry, FUB person and Mailchimp contact is listed for cleanup.** `recordInquiry` creates a FUB "Registration" lead, so live tests create FUB people.

| # | Case | Expected |
|---|---|---|
| T1 | Register on `/vow-access` | Account `emailVerifiedAt=null`; `vow_registration` inquiry saved; session set; one email captured; V2 panel; no auto-redirect |
| T2 | T1, then `/search` sold | 403 `email_unverified`; V3 card; Send → V2; captured link → verified; results load |
| T3 | Unverified → popup for a sold mlsId | V3 card in the popup; no price, date, address or photos in the API response |
| T4 | Unverified → HAI asks for sold prices | Tool returns `email_unverified`; HAI gives no figure; card shown |
| T5 | Unverified → Client Portal | Banner; CMA report rows locked; pre-approval and activity open |
| T6 | Verification link: valid / used / expired (clock +49 h) / unknown / server error | Signed in, verified, redirect / "already confirmed" / expired + Send new / invalid + Send new / error with token not consumed |
| T7 | Link opened on a second "device" (no cookie) | Verifies and signs in there; the original tab auto-advances within 10 s of becoming visible |
| T8 | Resend cooldown and limits | 2nd send within 60 s refused with countdown; 6th in 24 h refused; 6th to one address in 1 h refused even from different accounts; per-IP caps |
| T9 | Change email (unverified) | Key moves; old tokens dead; new link sent; inquiries from the last 24 h updated; activity line written; taken address → error; verified account → refused |
| T10 | Home Evaluation, new account | Inquiry saved **before** the engine; engine runs; pending payload has the email; ONE email (combined); clicking it verifies and shows the estimate |
| T11 | Home Evaluation, unverified account older than 15 min | Held (pending), not revealed (regression of the age rule) |
| T12 | Home Evaluation, verified account | Direct reveal, portal URL (unchanged) |
| T13 | Home Evaluation with Resend stubbed to fail | Inquiry saved; `pendingVerification` + `emailSent:false`; **no estimate or soldComps in the response**; V4.3 message |
| T14 | Home Evaluation with the engine failing (502) | Inquiry saved; the page calls `/api/vow/verify/send`; plain link captured |
| T15 | HAI-widget Home Evaluation | T10, T11 and T13 repeated on the widget path |
| T16 | Same-password change: voluntary, expired, reset-with-token | 400 `same_password`; nothing changed; reset token not consumed; `v.pw.err_same` shown |
| T17 | Admin session only (no VOW): `/search` sold, popup sold record | 200 with data; "Signed in as admin" pill. Admin + VOW unverified → still allowed (admin wins) |
| T18 | Backfill script, offline fixture | An account with `vow_password_reset` → verified via password_reset; with an inbound `mailbox_messages` row → verified via inbound_email (if Q1 yes); others untouched; counts printed, no addresses |
| T19 | Phone layout | V2, V3, V5 pages and the V6 sheet at 360/375/390: 0 overflow; 44 px targets; 16 px inputs; works with the keyboard open |
| T20 | Rate-limit fail-closed | D1 counter error → no email sent, the lead is still saved, the friendly limited message is shown |

---

## 8. Decisions I made

1. The gate order is signed in → verified → password fresh, behind one helper; an admin session passes all three for Narges (§1, §5).
2. Inside Home Evaluation, the existing confirm email **is** the verification link; no second email (V4).
3. The 15-minute fresh-signup rule and the fall-through reveal are removed; the branch keys on verified (V4).
4. Sold comps are still computed for an unverified Home Evaluation and are only displayed after the click. Estimate quality and lead capture are unchanged (V4).
5. The verification link signs the user in on that device, like the reset link already does (V5).
6. Links last 48 h, are single use, and several may be live at once (V5).
7. Email change only while unverified; the lead's inquiries follow the change (V6).
8. Existing accounts: backfill from completed password resets (and from inbound emails, if Roozbeh agrees); everyone else gets the one-tap card; no bulk email (§3).
9. Same-password rejection on both change paths (§4).
10. "Signed in as admin" pill wherever admin-only access unlocks sold data (§5).

## 9. Questions for Roozbeh

- **Q1.** Can an email the client sent to Narges's mailbox count as proof they own that address, so those accounts skip the confirm step? (Recommended: yes.)
- **Q2.** If the "Confirm & see my home's value" email fails to send, is it right that the visitor sees no estimate at all (only "Narges has your request"), rather than a number without the sold comparables? (Recommended: yes, show nothing until verified.)

## 10. For other disciplines (via Rome)

- **Content:** every `v.*` slot above; the verification email (subject, heading, body, CTA, expiry, ignore line); alignment of "board rules" wording.
- **ai-model:** `v.hai.unverified` tool-result instruction and the `email_unverified` reason in `search_sold_listings` and `get_home_history`.
- **Tech:**
  - `emailVerifiedAt` / `emailVerifiedVia` on `vow:user`.
  - `/api/vow/session` returns `emailVerified`.
  - New endpoints: `verify/send`, `change-email`, `GET /vow-access/verify`.
  - D1 tokens and counters.
  - The helper.
  - `email` in `home_eval_pending`, and verify-on-confirm.
  - Same-password checks.
  - Admin access on the three sold endpoints.
  - The backfill script.
  - Smoke checks for T1–T20 (probe first, skip on 404).
- **QA:** T1–T20, live subset after the deploy, cleanup list.
- **Ops:** count `vow:user:*` before and after; run the backfill with the deploy; heads-up note for Narges via Lux.
