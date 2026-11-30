# VOW hygiene package: microcopy

_Content, 2026-11-29. DRAFT for `_checks/patch_vow_hygiene.py` (dictionaries `COPY`, `MAIL`, `HAI_UNVERIFIED`) and the spec `OIH/Admin-Redesign/ux/2026-11-29-vow-hygiene-spec.md`. Nothing here is live and nothing has been sent._

## Rules for Tech

- Keys match the spec’s `v.*` slots. The script’s dictionary key is in brackets, e.g. (`gate_title`). Keys marked **NEW** have no slot in the script yet. Each one says what wiring it needs.
- Placeholders are written in `{braces}`. Counts have separate `.one` / `.other` keys; never add an "s" in code.
- Apostrophes are curly (’). No em dashes, backticks or `${` in any string.
- Reason lines say **"real estate board rules"**, never "Ontario law" or "Ontario rules". The rule is the board’s (PropTx VOW Policy), and this matches the VOW Terms review pack.
- Facts these strings rely on, all from the spec and script:
  - the generic link works once and lasts 48 hours;
  - the Home Evaluation link lasts 48 hours and can be re-opened;
  - resend has a 60-second wait and a limit of 5 a day;
  - the email can be changed only before it is confirmed;
  - opening the link signs the visitor in on that device.
- Max length is the number of characters with placeholders filled at a typical value.

---

## 1. UI strings

### 1.1 Confirm-email card on sold paths (V3)

| Key | Where | Text | Max |
|---|---|---|---|
| `v.gate.eyebrow` (`gate_eyebrow`) | Small caps above the title | ONE MORE STEP | 14 |
| `v.gate.title` (`gate_title`) | Card title | Confirm your email to see sold prices | 40 |
| `v.gate.body` (`gate_body`) | One or two lines under the title | Real estate board rules ask us to confirm your email once before showing sold prices. We’ll send a link to {maskedEmail}. | 125 |
| `v.gate.send` (`gate_send`) | Primary pill. Also used on the Client Portal banner | Send the link | 14 |
| `v.gate.change` (`gate_change`) | Text button → change-email sheet | Not your email? Change it | 26 |

### 1.2 "Check your inbox" state (V2)

| Key | Where | Text | Max |
|---|---|---|---|
| `v.inbox.title` (`inbox_title`) | Title | Check your inbox | 17 |
| `v.inbox.body` (`inbox_body`) | Under the title | We sent a link to {maskedEmail}. Open it on any device to unlock sold prices. It works once, within 48 hours. | 115 |
| `v.inbox.junk` (`inbox_junk`) | Grey line | Not there after a few minutes? Check your junk or spam folder. | 62 |
| `v.inbox.resend` (`inbox_resend`) | Secondary button | Send it again | 14 |
| `v.inbox.resend_wait` (`inbox_resend_wait`) | Same button, disabled during the 60 s wait | Send again in {s}s | 20 |
| `v.inbox.resend_wait_sr` **NEW** | `aria-label` on the disabled button, updated every 10 s rather than every second | You can send another link in {s} seconds | 42 |
| `v.inbox.sent_again` (`inbox_sent_again`) | Inline confirmation, 4 s | Sent. It can take a minute to arrive. | 38 |
| `v.inbox.change` (`inbox_change`) | Text button → change-email sheet | Wrong email? Change it | 23 |
| `v.inbox.continue` (`inbox_continue`) | Text link to the redirect target or /search | Continue browsing | 18 |
| `v.inbox.failed` (`inbox_failed`) | When the email could not be sent | We couldn’t send the email just now. Tap Send it again in a minute. | 68 |
| `v.inbox.limited.min_one` (`inbox_limited`) | When a send limit is hit and less than 60 minutes remain. **NEW** split: the script has one string with `{minutes}`; please pick the key by count | You’ve asked for several links. Try again in 1 minute. | 56 |
| `v.inbox.limited.min_other` | Same | You’ve asked for several links. Try again in {n} minutes. | 58 |
| `v.inbox.limited.hours_one` **NEW** | Same, 60 minutes or more remaining (the 5-a-day cap), rounded up | You’ve asked for several links. Try again in 1 hour. | 54 |
| `v.inbox.limited.hours_other` **NEW** | Same | You’ve asked for several links. Try again in {n} hours. | 56 |
| `v.inbox.done` (`inbox_done`) | When polling sees the email confirmed | Email confirmed. Sold prices are unlocked. | 44 |

### 1.3 Change-email sheet (V6)

| Key | Where | Text | Max |
|---|---|---|---|
| `v.change.question` (`change_question`) | Sheet title | Is {email} right? | 50 |
| `v.change.label` (`change_label`) | Field label | Correct email address | 22 |
| `v.change.btn` (`change_btn`) | Primary pill | Send the link to this address | 30 |
| `v.change.cancel` (`change_cancel`) | Secondary | Cancel | 7 |
| `v.change.err_invalid` (`change_err_invalid`) | Inline error | Check the email address and try again. | 40 |
| `v.change.err_taken` (`change_err_taken`) | Inline error | That email already has an account. Sign in with it instead. | 60 |
| `v.change.err_taken_link` **NEW** | Link text after `err_taken` → /vow-access?tab=signin | Sign in | 8 |
| `v.change.err_same` **NEW** | Inline error if the new address equals the current one (optional; today the server would answer "taken" or resend) | That’s the address we already have. Fix the typo, or tap Cancel. | 66 |
| `v.change.err_verified` (`change_err_verified`) | Inline error | Your email is already confirmed. To change it, contact Narges. | 64 |
| `v.change.err_limited` (`change_err_limited`) | Inline error, 3 changes in 24 h | You’ve changed your email several times today. Try again tomorrow. | 68 |
| `v.change.admin_note` (spec slot, inquiry activity line Narges sees) | Admin inquiry timeline | Email corrected by the client from {old} to {new}. Follow Up Boss still has the old address; update it there by hand. | 120 |

### 1.4 Verify page, /vow-access/verify (V5)

| Key | Where | Text | Max |
|---|---|---|---|
| `v.verify.working` (`verify_working`) | While the page posts the token | Confirming your email… | 24 |
| `v.verify.ok_title` (`verify_ok_title`) | Success title | Email confirmed | 16 |
| `v.verify.ok_body` (`verify_ok_body`) | Success line; continues after 1.4 s | You’re signed in and sold prices are unlocked. Taking you back… | 64 |
| `v.verify.continue` (`verify_continue`) | Fallback link | Continue | 9 |
| `v.verify.already` (`verify_already`) | Already confirmed (any token) | Your email is already confirmed. | 34 |
| `v.verify.expired_title` (`verify_expired_title`) | Expired | This link has expired | 22 |
| `v.verify.expired_body` (`verify_expired_body`) | Expired, under the title | Links work for 48 hours. We can send you a new one. | 52 |
| `v.verify.expired_btn` (`verify_expired_btn`) | Primary pill (expired and invalid) | Send a new link | 16 |
| `v.verify.signin_first` **NEW** | Grey line under the button when there’s no session (the button goes to sign-in first) | You’ll sign in first, then we’ll send it. | 42 |
| `v.verify.invalid_title` (`verify_invalid_title`) | Used or unknown token | This link doesn’t work anymore | 31 |
| `v.verify.invalid_body` **NEW** | Under the invalid title. Says nothing about whether an account exists | Each link works only once. We can send you a new one. | 55 |
| `v.verify.error` (`verify_error`) | Server error; token not used | We couldn’t confirm your email just now. Open the link again in a minute. | 74 |

### 1.5 Home Evaluation (V4)

| Key | Where | Text | Max |
|---|---|---|---|
| `v.he.pending_title` | Pending screen title. **Keep the live wording** | Check your email to see your estimate | 38 |
| `v.he.pending_body` | Pending screen body. Live today: "We've sent a confirmation link to {email}. Click it to reveal your home's estimated value." **Proposed** (adds the 48 h fact; works on phones; curly apostrophe): | We’ve sent a link to {email}. Tap it to see your home’s estimated value. It works for 48 hours. | 100 |
| `v.he.email_failed` (`he_email_failed`) | When the confirm email couldn’t be sent (Q2 mode "no_estimate") | We couldn’t email your link. Narges has your request and will follow up. You can also send the link again. | 110 |
| `v.he.resend` (`he_resend`) | Secondary button | Send the link again | 20 |
| `v.he.change` (`he_change`) | Text button | Wrong email? Change it | 23 |

### 1.6 Client Portal, admin pill, password, sign-up limit

| Key | Where | Text | Max |
|---|---|---|---|
| `v.portal.banner` (`portal_banner`) | Banner at the top of the dashboard, with the `v.gate.send` pill | Confirm your email to unlock sold prices and open your reports. | 64 |
| `v.portal.report_locked` (`portal_report_locked`) | Grey line on a locked report row | Opens after you confirm your email | 36 |
| `v.admin.pill` (`admin_pill`) | Small grey pill on sold results and in the popup | Signed in as admin | 19 |
| `v.admin.pill_title` **NEW** | Tooltip on the pill (desktop) | You see sold data through your admin sign-in. Clients see it only after they sign in and confirm their email. | 110 |
| `v.pw.err_same` (`pw_err_same`) | Inline under the new-password field | Choose a new password. It can’t be the same as your current one. | 66 |
| `v.reg.limited` (`reg_limited`) | Sign-up refused by the per-connection limit | Too many sign-ups from this connection right now. Please try again in an hour. | 80 |

---

## 2. The verification email (`v.mail.*`, script dictionary `MAIL`)

Sent from FROM_NARGES through `sendBrandedEmail`. The shell already adds:
- the heading;
- the line "or just reply to this email… it goes straight to Narges" under the button;
- Narges’s signature;
- the footer "You’re receiving this because you submitted this request on ottawaidealhomes.ca".

The email is transactional with no promotional content, so it needs no unsubscribe link. The shell’s footer still lists Gatineau as a service area, which claims hygiene dropped elsewhere; see the calls section.

| Key | Where | Text | Max |
|---|---|---|---|
| `v.mail.subject` (`subject`) | Subject line | Confirm your email to see sold prices | 40 |
| `v.mail.preheader` **NEW** | Inbox preview text. Code change: the script passes `M.expiry` as the preheader today; please pass this key | One tap and sold prices on ottawaidealhomes.ca are unlocked. | 62 |
| `v.mail.heading` (`heading`) | Heading in the email | Confirm your email | 19 |
| `v.mail.greeting` (built in code) | First line. The code already does this | Hi {firstName}, (or "Hi," with no name) | 20 |
| `v.mail.body` (`body`) | Body paragraph | Thanks for creating your account. Tap the button below to confirm this is your email address. Sold prices on ottawaidealhomes.ca unlock as soon as you do. | 160 |
| `v.mail.cta` (`cta`) | Button | Confirm my email | 17 |
| `v.mail.expiry` (`expiry`) | Line under the body | This link works once and expires in 48 hours. | 46 |
| `v.mail.ignore` (`ignore`) | Same line, after the expiry | Didn’t create an account? You can ignore this email. Nothing changes unless you tap the button. | 96 |
| `v.mail.fallback` (in code today) | Small grey line above the raw link | If the button doesn’t work, copy this link into your browser: | 62 |

Plain-text preview of the result:

> **Confirm your email**
> Hi {firstName},
> Thanks for creating your account. Tap the button below to confirm this is your email address. Sold prices on ottawaidealhomes.ca unlock as soon as you do.
> This link works once and expires in 48 hours. Didn’t create an account? You can ignore this email. Nothing changes unless you tap the button.
> [Confirm my email]
> If the button doesn’t work, copy this link into your browser: {link}

---

## 3. Home Evaluation "Confirm & see my home’s value" email

**Does it need a line?** Yes. Clicking it now does two things: it shows the estimate, and it confirms the address for sold prices across the site. The visitor should know the second part, or the site later asks "confirm your email" again, which looks like a bug. The live email already asks them to "confirm your email address", so the change is one added sentence plus small tidy-ups.

Source: `vowSendHomeEvalEmail` in the script (a copy of the live text in `handleHomeEvaluation`, ~line 19615 of `worker.js`).

| Key | Where | Live text | Proposed | Max |
|---|---|---|---|---|
| `v.mail.he.subject` | Subject | Confirm your email to see your home's value — Ottawa Ideal Homes | Confirm your email to see your home’s value | 45 |
| `v.mail.he.heading` | Heading | Your estimate is ready | Your estimate is ready (no change) | 23 |
| `v.mail.he.preheader` | Preview | Confirm your email to see the estimated value of {address}. | No change | 90 |
| `v.mail.he.body` | Paragraph 1 | We've prepared an estimated value for **{address}**. To protect your privacy and keep this estimate just for you, please confirm your email address to view it. | We’ve prepared an estimated value for **{address}**. To keep it private, please confirm your email address to view it. | 140 |
| `v.mail.he.unlocks` **NEW** | Paragraph 2, new | (none) | Confirming also unlocks sold prices across ottawaidealhomes.ca for your account. | 82 |
| `v.mail.he.expiry` | Last line | This link is valid for 48 hours. | This link works for 48 hours. | 30 |
| `v.mail.he.cta` | Button | Confirm & See My Home's Value | Confirm and see my home’s value | 32 |

Why each change:
- **Subject:** removes the em dash and the brand suffix; the sender name already shows Narges’s brand.
- **Body:** shorter, with the same meaning.
- **New line:** tells the visitor about the new effect of clicking.
- **Expiry:** matches the generic email, without saying "works once", because this link can be re-opened for 48 hours by design.
- **CTA:** sentence case, matching the site’s buttons.

This is a client email change, so it goes out only with the hygiene release.

---

## 4. HAI instruction for an unconfirmed visitor (`v.hai.unverified`, script `HAI_UNVERIFIED`)

This is written as an instruction to the model. ai-model owns the final wording; this is Content’s draft.

> The visitor is signed in, but they haven’t confirmed their email address yet, and real estate board rules require that before sold data can be shown. Do not give, hint at, estimate or round any sold or leased price, and do not say whether a specific home has sold. Reply warmly and briefly: one or two sentences saying that sold prices unlock as soon as they confirm their email, and that they can get the confirmation link at /vow-access?verify=1 (it takes a minute). If the chat shows the confirm card below your reply, you may say they can also tap Send the link there. Then offer to help with something you can show now, such as active listings in the same area. Never ask for their email address in the chat; the link goes to the address already on their account.

---

## 5. Set password (`v.setpw.*`)

Shown when someone opens the confirmation link in a different browser from the one that signed up. They must choose a new password before the account works. This stops a person who signed up with someone else’s address from using the account. The tone is neutral: nothing suggests anyone did anything wrong.

| Key | Where | Text | Max |
|---|---|---|---|
| `v.setpw.title` | Title on the verify page, in place of the success state | Choose a password to finish | 28 |
| `v.setpw.why` | One line under the title | For your security, choose a new password to finish confirming your email on this device. | 92 |
| `v.setpw.label` | Field label | New password | 13 |
| `v.setpw.hint` | Hint under the field (same rule as sign-up) | At least 8 characters. | 23 |
| `v.setpw.show` | Show/hide toggle, if Tech adds one | Show | 5 |
| `v.setpw.hide` | Same toggle | Hide | 5 |
| `v.setpw.btn` | Primary pill | Save and continue | 18 |
| `v.setpw.working` | Button while saving | Saving… | 8 |
| `v.setpw.err_short` | Inline error | Use at least 8 characters. | 27 |
| `v.setpw.err_same` | Inline error if the server refuses the same password (reuses the `v.pw.err_same` rule) | Choose a new password. It can’t be the same as your current one. | 66 |
| `v.setpw.err_save` | Server error | We couldn’t save your password just now. Try again in a minute. | 64 |
| `v.setpw.ok` | Success line, then continue after 1.4 s | Password saved. Your email is confirmed and sold prices are unlocked. | 70 |
| `v.setpw.signed_out` | On any other device that was signed out by the change (sign-in tab, above the form) | Your password was changed, so you’ve been signed out here. Sign in with your new password. | 92 |

Note: if the change signs out every other session, the browser that signed up sees `v.setpw.signed_out` too. That is expected, because the email’s owner has now chosen the password. If the person who signed up didn’t own the address, this is exactly the lockout we want, and the line stays neutral.

## 6. Final placeholders

Context read in `_checks/patch_vow_hygiene.py` (QA 2026-11-29 fixes 1–3). The script key is in brackets.

| Key | Where | Text | Max |
|---|---|---|---|
| `v.setpw.err_link` (`setpw_err_link`) | Verify page, set-password step, when the one-hour set-password link has expired or was already used. Shown under the title `v.setpw.title` | This link has expired or was already used. You can still choose a password: tap Forgot password on the sign-in page and we’ll email you a new link. | 150 |
| `v.setpw.err_link_btn` **NEW** | The pill under that line, → /vow-access?tab=signin&forgot=1. Today it reuses "Continue", which doesn’t say where it goes | Reset my password | 18 |
| `v.login.reset_required` (`login_reset_required`) | Error on password sign-in (/vow-access and the Home Evaluation sign-in step) when the account must choose a new password first | This account needs a new password before you can sign in. Tap Forgot password and we’ll email you a link to set one. | 118 |
| `v.he.set_password` (`he_set_password`) | Banner on the Home Evaluation report, opened in a browser other than the one that signed up | Your email is confirmed. Choose a password to finish setting up your account, so you can come back to this report anytime. | 125 |
| `v.he.set_password_btn` (`he_set_password_btn`) | Pill in that banner | Choose a password | 18 |
| `v.portal.locked_section` (`portal_locked_section`) | Placeholder line in each Client Portal section (saved homes, reports, activity, inquiries, meetings) until the email is confirmed | Shows here once you confirm your email. | 40 |
| `v.he.saved_no_account` (`he_saved_no_account`) | Home Evaluation pending screen when the account couldn’t be created (sign-up limit). The script shows `v.reg.limited` under it | Narges has your request and will follow up by email or phone. | 62 |
| `v.verify.confirm_lead` **NEW** | Verify page, before the tap (the link no longer confirms on open, so a mail scanner can’t confirm it). One line above the button | One more tap to confirm your email and unlock sold prices. | 60 |
| `v.verify.confirm_btn` **NEW** | Primary pill on the verify page | Confirm my email | 17 |
| `v.he.confirm_lead` **NEW, optional** | Home Evaluation confirm page, one line above its button, if Tech adds a lead line | One more tap to confirm your email and see your estimate. | 58 |
| `v.he.confirm_btn` **NEW** | Home Evaluation confirm page button. Matches the email’s button (section 3) | Confirm and see my home’s value | 32 |

Notes:
- **`login_reset_required`** points only to Forgot password, not to the confirm link. Once the email has been confirmed in another browser, that confirm link has already been used. Sending people back to it would end on "already confirmed" or an expired set-password step. Forgot password always works. If Tech’s flow does let the confirm link reopen the set-password step within the hour, this alternative works too: "This account needs a new password before you can sign in. Open the confirmation link we emailed you, or tap Forgot password." (124)
- **`he_set_password`**: "come back to this report anytime" relies on Home Evaluation reports being listed in the Client Portal, as the live sign-up step already says ("access it anytime from your Client Portal").
- **Section 3, email button:** to match the page button, the email’s button text becomes "Confirm and see my home’s value" (with "and", not "&"). The `&` in an email button is fine, but one wording in both places is simpler.

## Calls for Roozbeh

1. **Q2 from the spec, wording side.** `v.he.email_failed` assumes the recommended "no_estimate" mode: the visitor sees no number, and Narges has the request. If he picks "reveal", that line isn’t used and the estimate shows as before.
2. **Home Evaluation email change (section 3)** adds a sentence to a live client email. I recommend shipping it with the hygiene release; say if you’d rather keep the live email word for word.
3. **The branded email footer says "Serving Ottawa, Kanata, Nepean, Barrhaven, Orleans & Gatineau".** Claims hygiene removed Gatineau from the site copy, but the footer is still on every OIH email, this new one included. Small fix, outside this package; your call whether Tech folds it in.

## For Tech (code changes these strings assume)

- **`v.mail.preheader`:** pass it as the preheader. Today the script passes `M.expiry`.
- **`v.inbox.limited`:** split by unit and count (minutes or hours, one or other). Today it is one string with `{minutes}`, which would read "1440 minutes" for the daily cap.
- **New keys:** `v.inbox.resend_wait_sr`, `v.change.err_taken_link`, `v.verify.signin_first`, `v.verify.invalid_body`, `v.admin.pill_title`, `v.mail.he.unlocks`.
- **Optional:** `v.change.err_same`.
- **Shared email text:** the Home Evaluation email text lives in two places (`vowSendHomeEvalEmail` in the script and the live `handleHomeEvaluation` branch it replaces); both should take section 3. Per the spec, the HAI-widget Home Evaluation path shares the same sender.
