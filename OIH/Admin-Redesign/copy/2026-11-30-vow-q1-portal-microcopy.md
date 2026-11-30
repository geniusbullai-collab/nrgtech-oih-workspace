# VOW Q1: "sold-only" Client Portal microcopy

_Content, 2026-11-30. DRAFT for the Q1 follow-up to `_checks/patch_vow_hygiene.py` (dictionary `COPY` and `VOW_VERIFIED_VIA_TEXT`). Nothing here is live and nothing has been sent._

**The state these strings cover.** Roozbeh, 2026-11-30: an account whose address has emailed Narges (an inbound mailbox message matched to an inquiry) sees sold prices without the confirmation link. Its Client Portal stays locked until the link is opened: reports, Home Evaluation results, messages with Narges, favourites and saved searches. Below, this is called **sold-only**.

Same rules as `2026-11-29-vow-hygiene-microcopy.md`:
- Curly apostrophes.
- No em dashes, backticks or `${`.
- `{braces}` are placeholders.
- Max length = characters with placeholders filled at a typical value (`{maskedEmail}` = `j•••@gmail.com`, 14 characters).

---

## 1. Portal confirm card, sold-only state

| Key | Where | Text | Max |
|---|---|---|---|
| `v.portal.so.title` | Card title | Confirm your email to open your reports | 39 |
| `v.portal.so.body` | One or two lines under the title. Keeps `{maskedEmail}` | Sold prices are already unlocked. To keep your reports and messages private, we’ll send a link to {maskedEmail}. Open it to unlock them. | 137 |
| `v.portal.so.send` | Primary pill | Send the link (reuse `v.gate.send`) | 14 |

**Title:** Tech’s placeholder, kept as is. It is accurate, short, and "reports" is what clients come to the portal for.

**Body:** Tech’s placeholder was "Sold prices are already unlocked for you. To keep your reports and your messages with Narges private, we'll send a link to {maskedEmail}. Tap it once to open them here." (169). Three changes:
- **"Tap it once" became "Open it".** Since the QA fixes, the link no longer confirms on open: the verify page asks for one more tap (`v.verify.confirm_btn`). "Tap it once" would be wrong. "Once" also reads as "you can only use it once", which is a different point.
- **"here" was dropped.** The link signs people in on whichever device opens it, which may not be this one. The live inbox line already says "Open it on any device".
- **"with Narges" was dropped.** Only an address that has emailed Narges ever sees this card. If someone signed up with another person’s address, which is the case this lock exists for, "your messages with Narges" tells them that person is in touch with her. "Your messages" says the same thing to the real client and tells a stranger nothing. It also makes the line 32 characters shorter.

Shorter fallback if the card is tight at 360 px (115): "Sold prices are already unlocked. To open your reports and messages, confirm the link we’ll send to {maskedEmail}."

## 2. "Check your inbox" line, sold-only state

| Key | Where | Text | Max |
|---|---|---|---|
| `v.inbox.body_portal` | In place of `v.inbox.body` after Send, sold-only state only | We sent a link to {maskedEmail}. Open it on any device to unlock your reports and messages. It works once, within 48 hours. | 124 |
| `v.inbox.done_portal` | In place of `v.inbox.done` when polling sees the email confirmed | Email confirmed. Your reports are open. | 39 |

The rest of the inbox state (junk-folder hint, resend, wait timer, limits, "Wrong email? Change it" (see section 4), "Continue browsing") works unchanged in this state.

## 3. Admin activity-log lines (inquiry timeline, Narges reads these)

These follow the live format in `vowMarkVerified`. The actor is "Website" and each line is one sentence or two.

| Key | When | Text | Max |
|---|---|---|---|
| `v.log.sold_only` (replaces `VOW_VERIFIED_VIA_TEXT.inbound_email`) | **(a)** Address matched to an inbound email: sold prices only | Sold prices unlocked, because this client has emailed Narges from this address. Their Client Portal opens after they tap the confirmation link. | 143 |
| `v.log.portal_open.link` | **(b)** Portal confirmed later with the generic confirmation link | Client Portal opened. The client confirmed this address with the confirmation link. | 83 |
| `v.log.portal_open.home_eval_link` | **(b)** Portal confirmed with the Home Evaluation link | Client Portal opened. The client confirmed this address with the Home Evaluation link. | 86 |
| `v.log.portal_open.password_reset` | **(b)** Portal confirmed with an emailed password reset | Client Portal opened. The client confirmed this address by resetting their password from an emailed link. | 105 |

For Tech:
- **(a) replaces the inbound-email line.** Today the line would read "Email confirmed for sold-price access earlier, by emailing Narges from this address." That reads as fully confirmed, which is no longer true.
- **(b) is logged instead of the usual "Email confirmed for sold-price access with…" line, not in addition to it.** Narges should see one line per event.
- **Template form, if Tech prefers it:** "Client Portal opened. The client confirmed this address " + one of:
  - "with the confirmation link"
  - "with the Home Evaluation link"
  - "by resetting their password from an emailed link"

## 4. "Not your email? Change it" on the sold-only card

**Today’s answer isn’t fine here.** "Your email is already confirmed. To change it, contact Narges." sits directly under a card asking them to confirm their email, so the two contradict each other.

**Recommended:** keep the link, and when the account is sold-only, answer with a new key instead of `v.change.err_verified`:

| Key | Where | Text | Max |
|---|---|---|---|
| `v.change.err_sold_only` | Inline answer on the change sheet (or in place of opening it), sold-only state | This address can’t be changed here. If it isn’t your email, please contact Narges. | 82 |

Why this wording:
- **It doesn’t say why the address is locked.** "Because you’ve emailed Narges" would confirm the client relationship to someone using another person’s address.
- **It still gives the real owner and a stranger the same right next step.** Both are told to contact Narges, and she can sort it out by hand.
- **It doesn’t say "already confirmed",** which is the contradiction in today’s answer.

**Other options for Roozbeh or UX:**
- **Hide the link in this state.** This is simplest. The address has really emailed Narges, so a typo is very unlikely.
- **Allow the change.** The new address starts unconfirmed and loses sold-only access. In security terms, this moves a stranger off the real client’s address, which is the cleanest result. It is a logic decision, not a copy one. If chosen, the normal change sheet strings work as they are.

## 5. Also affected (optional, only if Tech can tell the state)

When a sold-only client presses Send, these strings would otherwise say "sold prices", which they already have:

| Key | Live/sold wording | Sold-only variant | Max |
|---|---|---|---|
| `v.mail.subject_portal` | Confirm your email to see sold prices | Confirm your email to open your reports | 39 |
| `v.mail.preheader_portal` | One tap and sold prices on ottawaidealhomes.ca are unlocked. | Confirm once and your reports on ottawaidealhomes.ca are ready. | 63 |
| `v.mail.body_portal` | Thanks for creating your account. Tap the button below… Sold prices on ottawaidealhomes.ca unlock as soon as you do. | Tap the button below to confirm this is your email address. Your reports and messages on ottawaidealhomes.ca open as soon as you do. | 132 |
| `v.verify.confirm_lead_portal` | One more tap to confirm your email and unlock sold prices. | One more tap to confirm your email and open your reports. | 57 |
| `v.verify.ok_body_portal` | You’re signed in and sold prices are unlocked. Taking you back… | You’re signed in and your reports are open. Taking you back… | 60 |

Notes on the email:
- **The body drops "Thanks for creating your account".** Many sold-only clients will have had their account for a while.
- **The rest of the email is unchanged:** heading, button, expiry, the ignore line ("Didn’t create an account? You can ignore this email…") and the fallback link. The ignore line matters most here: it is what the real owner reads if a stranger used their address.
- **No unsubscribe link is needed.** The email is still transactional.

If Tech can’t tell the state on these paths, the live wording is acceptable. It is slightly off, but not wrong enough to block.

`v.portal.locked_section` ("Shows here once you confirm your email.") works unchanged in this state.

---

## Calls for Roozbeh

1. **Section 4:** keep the "Change it" link with the new line (recommended), hide it, or allow the change (a logic decision).
2. **Disclosure, for awareness:** the sold-only card exists only for addresses that have emailed Narges, so a stranger using that address can tell it is "known" from the line "Sold prices are already unlocked". The copy avoids saying why. Removing even that signal would mean showing the normal card and still granting sold prices, which would confuse real clients. I recommend accepting it.
