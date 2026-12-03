# OIH admin redesign phase L: final strings for Tech’s placeholders

_Content, 2026-12-02. Companion to `2026-12-02-phase-l-microcopy.md`. Covers every key marked `// PLACEHOLDER` in `TX_T` inside `_checks/patch_admin_redesign_l_transactions.py`. Tech swaps the value only; no key is renamed. Same rules as the main file: sentence case, Canadian spelling, curly apostrophes (’), no em dashes, no backticks or `${`, every `{token}` kept exactly._

"keep" = Tech’s placeholder is final as written.

## 1. Page, groups, rows

| Key | Placeholder | Final |
|---|---|---|
| `tx.nav_short` | Transactions | keep |
| `tx.group.closed_year` | Closed {year} | keep |
| `tx.group.earlier` | Show earlier years | keep |
| `tx.row.closes` | Closes {Mon D} | keep |
| `tx.due.nodate` | No due dates | keep |
| `tx.due.legacy` | Conditional · no due dates | Conditional · no dates |

Why `tx.due.legacy` changes: it is a deadline word, and the spec caps those at 24 characters so they never wrap at 360 px. The placeholder is 26; the final is 22.

## 2. Short condition names (deadline words)

| Key | Placeholder | Final |
|---|---|---|
| `tx.cond.short.financing` | Financing | keep |
| `tx.cond.short.inspection` | Inspection | keep |
| `tx.cond.short.status_certificate` | Status cert. | keep |
| `tx.cond.short.sale_of_property` | Home sale | keep |
| `tx.cond.short.insurance` | Insurance | keep |
| `tx.cond.short.lawyer_review` | Lawyer review | keep |
| `tx.cond.short.other` | Other | keep |

Note for QA: "Lawyer review due tomorrow" (26) and "Status cert. due tomorrow" (25) run just over the 24-character guide. Both are the spec’s own short forms and nothing shorter reads naturally, so keep them; measure at 360 px. If either wraps, let the client name ellipsize first, as the spec allows.

## 3. Deal sheet

| Key | Placeholder | Final |
|---|---|---|
| `tx.sheet.sec.deal` | Deal | keep |
| `tx.sheet.sec.closing` | Closing | keep |
| `tx.sheet.sec.money` | Price & commission (optional) | keep |
| `tx.sheet.firm_auto_set` | Set automatically on {Mon D}. | keep |
| `tx.sheet.firm_change` | Change | keep |
| `tx.sheet.firm_legacy` | When did it go firm? | keep |
| `tx.sheet.firm_switch` | Firm offer, no conditions | keep |
| `tx.sheet.firm_switch_hint` | Remove the conditions first. | keep |
| `tx.sheet.lawyer` | Documents sent to the lawyer | keep |
| `tx.sheet.money_show` | Show | keep |
| `tx.sheet.money_hide` | Hide | keep |
| `tx.sheet.money_filled` | Filled in | keep |
| `tx.sheet.notes_count` | {n} of 280 | keep |
| `tx.sheet.discard` | Discard your changes? | keep |
| `tx.sheet.discard_yes` | Discard | keep |
| `tx.sheet.discard_no` | Keep editing | keep |
| `tx.cond.legacy_hint` | Add each condition and its due date. | keep |
| `tx.cond.due_hint_tomorrow` | {Weekday, Mon D} · tomorrow | keep |
| `tx.cond.due_hint_yesterday` | {Weekday, Mon D} · yesterday | keep |
| `tx.cond.due_empty` | Add the due date | keep |
| `tx.cond.other_add` | Add | keep |
| `tx.cond.remove_sr` | Remove {type} condition | keep |

## 4. Quick actions, errors

| Key | Placeholder | Final |
|---|---|---|
| `tx.qa.fulfil_sr` | Mark {type} condition fulfilled for {client} | keep |
| `tx.qa.waive_sr` | Mark {type} condition waived for {client} | keep |
| `tx.err.side` | Choose who you represent. | keep (better than the spec’s "Choose buyer or seller.", since there are three chips) |
| `tx.err.commission_over` | Commission can’t be more than the price. | keep |

## 5. Today

| Key | Placeholder | Final |
|---|---|---|
| `tx.needs.more_cond` | +{n} more | +{n} more due |
| `tx.todo.seller.financing` | Ask the buyer’s agent for the financing waiver | Ask the buyer’s agent for the waiver or an extension |
| `tx.todo.seller.inspection` | Ask the buyer’s agent for the inspection waiver or their requests | Ask the buyer’s agent for the waiver or any amendment |
| `tx.todo.seller.status_cert` | Ask if the buyer’s lawyer has reviewed the status certificate | Check the buyer has the certificate, then ask for the waiver |
| `tx.todo.seller.sale_of_home` | Ask the buyer’s agent whether their home sold | Ask the buyer’s agent if their home has sold |
| `tx.todo.seller.insurance` | Ask the buyer’s agent for the insurance waiver | Ask the buyer’s agent for the waiver |
| `tx.todo.seller.lawyer` | Ask the buyer’s agent for the lawyer-review waiver | Ask the buyer’s agent for the waiver |
| `tx.todo.seller.other` | {label}: ask the buyer’s agent for the waiver | {label}: check with the buyer’s agent |

Why `tx.needs.more_cond` changes: it sits at the end of a sub-line after the what-to-do words ("… · Ask the buyer’s agent for the waiver · +1 more"), where a bare "+1 more" reads like more waivers. "+1 more due" says what is more, and works for any {n} without a plural.

`t.needs.closing.sub.deadline` ({address} · {deadline}) is not marked PLACEHOLDER in the script; it is the value change from the main file §4.1. Keep.

### Why the seller-side lines read this way (Ontario listing agent)

On her listings the conditions belong to the buyer. Only the buyer can fulfil or waive them, and the buyer’s side delivers that in writing (OREA waiver or notice of fulfilment) before the deadline; if nothing arrives in time, a buyer’s condition usually makes the agreement void. So every line has Narges chasing the buyer’s agent, never the lender, inspector or lawyer herself. The row title already names the condition ("Financing condition due tomorrow · Client 3"), so the sub-lines drop the repeated type to stay short on a 390 px row after the address.

- **Financing:** the usual outcomes are a waiver or a request for more time, which comes as an amendment the seller decides on. Hence "waiver or an extension".
- **Inspection:** the usual outcomes are a waiver or a request for a price reduction or repairs, which arrives as an amendment. Hence "waiver or any amendment" instead of the vaguer "their requests".
- **Status certificate:** in Ottawa the listing side often orders the certificate and supplies it; the buyer’s review period may only start when they receive it. Her first job is to make sure they have it, then chase the waiver. The placeholder only asked about the lawyer’s review.
- **Sale of buyer’s home:** the placeholder was right; reworded to plain present perfect. (If the deal has an escape clause, that is her lever, but it is a judgement call, not a reminder line.)
- **Insurance, lawyer review:** chase the waiver. Right as Tech wrote them, minus the repeated type.
- **Other:** a custom condition may not be a buyer waiver at all, so the line asks her to check rather than assuming a waiver.
- **Both sides** uses the buyer wording (spec): correct, since on a double-ended deal she is the one doing the buyer’s tasks.

## 6. Tech’s deviations from the main file

| Deviation | Fine? | Replacement |
|---|---|---|
| One switch label "Hide amounts" (on = hidden), with the aria-label "Hide sale prices and commission on this device" and the eye icon | Yes | none. A labelled role="switch" with aria-checked is the standard pattern; one fixed label is clearer than a label that flips. |
| Quick-action buttons "Fulfil" / "Waive" | **No** | "Fulfilled" / "Waived" (`tx.cond.fulfil` → Fulfilled, `tx.cond.waive` → Waived). See below. |
| Toasts without the client name | Yes | none. The row she tapped is on screen; "{type} waived." is enough and keeps client names out of a toast a client might see. |
| Collapsed "Price & commission (optional)" reading "Filled in" while amounts are hidden | Yes | none |
| Closing card falls back to "Next: {date}" while hidden (instead of "Amounts hidden") | Yes | none. Says nothing about money at all, which is the point of the switch. `t.card.closing.sub.hidden` can be dropped. |

**Why not "Fulfil" / "Waive":** the button records what already happened; it does not perform it. On her listings, and on most buyer deals too, the waiver is a signed form the buyer delivers, so a "Waive" button reads as if tapping it waives the buyer’s condition. "Waived" and "Fulfilled" match the state chips in the sheet, the toasts and the spec (`tx.qa.fulfilled` / `tx.qa.waived`), and both fit the 12-character button limit.
