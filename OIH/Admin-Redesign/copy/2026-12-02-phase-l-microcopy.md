# OIH admin redesign round 2: microcopy, phase L (Transactions & Conditions)

_Content, 2026-12-02. DRAFT for phase L (approved by Roozbeh 2026-12-02; plan in `_team/reports/2026-12-02-oih-admin-remaining-plan.md` §3). Nothing here is live. Tech copies these strings into the dictionary at the top of the phase L patch script; keys match one-to-one. Written before the UI/UX spec existed; assumptions are marked._

## How to use this file

Same conventions as `2026-11-29-microcopy.md`:

- **Placeholders** in `{braces}`. Where a count changes the wording, both forms are given (`.one` / `.other`). Never build a plural by adding "s" in code.
- **Curly apostrophes (’)** in every string, on purpose (keeps quotes out of single-quoted strings inside worker.js page scripts). Copy as-is.
- **No em dashes.** Separators are the middle dot ` · `. Narges’s mockup row used " — " between the deadline and the client; it is rendered here as " · " to match every other Today row. If she wants the dash back it is one character in one key (`t.needs.cond.title`).
- **No backticks, no `${`** in any string.
- **Dates:** Ottawa time. Short date `{Mon D}` = "Nov 27"; `{Weekday, Mon D}` only on the sheet hint.
- **Money:** `{volume}`, `{price}`, `{commission}` are formatted by code as "$" + thousands separators, no cents, CAD assumed (no "CAD" on screen). No dollar figure is written into any string.
- **Max** = characters at a typical filled value; the line still fits one row at 390 px in the planned component. Longer data truncates with "…", never wraps a button.
- **Tone words** stay the three Narges chose: Urgent (red) / Today (amber) / When you can (grey). Colour is never the only cue.
- **Condition types** `{type}` are the chip words from §2.3 (Financing, Inspection, Status certificate, Sale of buyer’s home, Insurance, Lawyer review, or the short text typed for Other…). They are reused unchanged in deadline lines, so "Financing due in 2 days" is `t.due.days` with `{type}` = Financing.

**Assumptions (for UI/UX and Tech, not for Narges):**

- A deal’s stage is derived, not picked: **Conditional** while any condition is Open; **Firm** when every condition is Waived or Fulfilled (or there are none) and the closing date is ahead; **Closed** after Mark closed (or the closing date has passed and nobody said otherwise); **Fell through** after that button. So the phase D "Status" chip row (`t.closing.st.*`) goes away and the conditions block replaces it. If UI/UX keeps a manual status, the old chip strings still exist in the phase D dictionary.
- The phase D sheet becomes the deal sheet (same bottom sheet, more fields). Keys that only change value are listed in §2.6 so nothing is renamed in code.
- "Hide amounts" is one switch, remembered per device, that masks every money string on Today **and** on the Transactions page.

---

## 1. Sidebar and page

| Key | Where | Text | Max |
|---|---|---|---|
| `s.nav.transactions` | Sidebar item under BUSINESS (replaces nothing; Closing soon stays a Today panel) | Transactions & Conditions | 25 |
| `tx.title` | Page title (H1) | Transactions & Conditions | 25 |
| `tx.sub` | Grey line under the title | Your deals, their conditions and closing dates. Only you see this page. | 72 |
| `tx.add` | Header pill → add sheet | Add a deal | 10 |
| `tx.group.conditional` | Group header | Conditional | 11 |
| `tx.group.firm` | Group header | Firm | 4 |
| `tx.group.closed` | Group header | Closed this year | 16 |
| `tx.group.fell` | Group header (hidden when empty) | Fell through | 12 |
| `tx.group.count.one` | Count beside a group header | 1 deal | 6 |
| `tx.group.count.other` | Same | {n} deals | 9 |
| `tx.group.sr` | Screen-reader label on a group header | {group}: {n} deals | 30 |
| `tx.row.title` | Deal row, first line | {client} · {address} | 50 |
| `tx.row.title_noaddr` | Deal row, first line, no address yet | {client} | 24 |
| `tx.row.sub` | Deal row, second line (the deadline word from §3, then the side) | {deadline} · {side} | 40 |
| `tx.row.sr` | Screen-reader label on a row | {client}, {address}, {deadline}, {side}. Opens the deal. | 90 |
| `tx.side.buyer` | Side word in rows and sheet chip | Buyer | 5 |
| `tx.side.seller` | Same | Seller | 6 |
| `tx.side.both` | Same | Both sides | 10 |
| `tx.more` | Link under a capped group | Show {n} more | 14 |
| `tx.empty.title` | Whole page empty (no deals at all) | No deals yet. | 14 |
| `tx.empty.sub` | Under it, grey | Add a deal when an offer is accepted. Its conditions and closing date will show here and on Today. | 100 |
| `tx.empty.btn` | Empty state button → add sheet | Add a deal | 10 |
| `tx.empty.conditional` | Conditional group empty, other groups not | No open conditions. | 20 |
| `tx.empty.firm` | Firm group empty | Nothing firm right now. | 24 |
| `tx.empty.closed` | Closed group empty | Nothing closed this year. | 26 |
| `tx.loading` | While the page loads | Loading your deals… | 20 |
| `tx.error` | Whole page failed | Transactions couldn’t load. Check your connection and try again. | 68 |
| `tx.retry` | Button under `tx.error` and group errors | Try again | 10 |
| `tx.section_error` | One group failed, others fine | This part couldn’t load. | 26 |
| `tx.updated` | Small grey line at the bottom | Updated {time} | 16 |
| `tx.migrated_note` | One-time grey line, only on first visit after phase L ships, dismissable | Your Closing soon entries are here. Open one to add its conditions. | 70 |
| `tx.migrated_dismiss` | Its dismiss button | Got it | 7 |

---

## 2. Deal sheet

Phone bottom sheet, one field per row, required fields marked with " *" by code as in phase D.

### 2.1 Titles and fields

| Key | Where | Text | Max |
|---|---|---|---|
| `tx.sheet.title.add` | Sheet title | Add a deal | 10 |
| `tx.sheet.title.edit` | Sheet title | Edit deal | 9 |
| `tx.sheet.client` | Field label | Client | 7 |
| `tx.sheet.client_ph` | Placeholder | First name or initials | 24 |
| `tx.sheet.client_hint` | Hint under the field | Shows on your phone and on Today, so a first name is enough. | 62 |
| `tx.sheet.contact` | Field label, picker over inquiries and contacts | Linked contact (optional) | 26 |
| `tx.sheet.contact_none` | First option | None | 5 |
| `tx.sheet.contact_opt` | Each option | {name} · {category} · {Mon D} | 50 |
| `tx.sheet.address` | Field label | Property address | 17 |
| `tx.sheet.address_ph` | Placeholder | 123 Example St, Kanata | 24 |
| `tx.sheet.side` | Field label, three chips (`tx.side.*`) | You represent | 14 |
| `tx.sheet.accepted` | Field label (date) | Offer accepted | 15 |
| `tx.sheet.accepted_hint` | Hint under it | The day both sides signed. Condition dates count from here. | 60 |
| `tx.sheet.closing` | Field label (date) | Closing date | 13 |
| `tx.sheet.closing_hint` | Hint under it, live as the date changes | {Weekday, Mon D} · in {n} days | 32 |
| `tx.sheet.closing_hint_today` | Same, date is today | {Weekday, Mon D} · today | 28 |
| `tx.sheet.closing_hint_past` | Same, date has passed | {Weekday, Mon D} · {n} days ago | 32 |
| `tx.sheet.firm` | Field label (date, optional) | Firm date (optional) | 21 |
| `tx.sheet.firm_hint` | Hint under it | Fills in when the last condition is cleared. Change it if the paperwork says another day. | 90 |
| `tx.sheet.price` | Field label (optional) | Sale price (optional) | 22 |
| `tx.sheet.price_ph` | Placeholder | Dollars, no cents | 18 |
| `tx.sheet.price_hint` | Hint under it | Only you see this. It feeds the volume and GCI numbers on Today. | 66 |
| `tx.sheet.commission` | Field label (optional) | Your commission (optional) | 27 |
| `tx.sheet.commission_pct` | Toggle option | Percent | 7 |
| `tx.sheet.commission_amt` | Toggle option | Amount | 6 |
| `tx.sheet.commission_pct_ph` | Placeholder when Percent is chosen | Percent of the sale price | 26 |
| `tx.sheet.commission_amt_ph` | Placeholder when Amount is chosen | Dollars, no cents | 18 |
| `tx.sheet.commission_hint` | Hint under it | Before splits and tax, the way you track it. A typed amount wins over the percent. | 85 |
| `tx.sheet.commission_calc` | Grey line showing the result when Percent is chosen and a price exists | About {commission} on this price | 32 |
| `tx.sheet.notes` | Field label (optional) | Notes (optional) | 17 |
| `tx.sheet.notes_ph` | Placeholder | Anything you want to remember about this deal | 46 |
| `tx.sheet.note` | Small grey line at the bottom of the sheet | Only you see this. Nothing here is sent to anyone. | 52 |

### 2.2 Conditions block

| Key | Where | Text | Max |
|---|---|---|---|
| `tx.cond.title` | Block label | Conditions | 11 |
| `tx.cond.none` | Grey line when the list is empty | No conditions. Leave it empty if the deal is firm. | 52 |
| `tx.cond.add` | Dashed row / text button → new condition row | Add a condition | 16 |
| `tx.cond.type` | Field label on a new condition row | Type | 5 |
| `tx.cond.due` | Field label (date) | Due date | 9 |
| `tx.cond.due_hint` | Hint, live as the date changes | {Weekday, Mon D} · in {n} days | 32 |
| `tx.cond.other_ph` | Placeholder when Other… is chosen (max 24 characters typed) | A short word or two | 20 |
| `tx.cond.row` | Saved condition row, state Open | {type} · due {Mon D} | 34 |
| `tx.cond.row_overdue` | Saved row, Open and past due | {type} · was due {Mon D} | 38 |
| `tx.cond.row_waived` | Saved row, Waived | {type} · waived {Mon D} | 36 |
| `tx.cond.row_fulfilled` | Saved row, Fulfilled | {type} · fulfilled {Mon D} | 40 |
| `tx.cond.row_sr` | Screen-reader label on a row | {type} condition, {state}, due {Mon D} | 50 |
| `tx.cond.waive` | One-tap button on an Open row | Waive | 5 |
| `tx.cond.fulfil` | One-tap button on an Open row | Fulfil | 6 |
| `tx.cond.reopen` | Text button on a Waived or Fulfilled row | Reopen | 6 |
| `tx.cond.remove` | Text button (swipe or overflow) | Remove | 6 |
| `tx.cond.remove_confirm` | Confirm line | Remove this condition? | 23 |
| `tx.cond.remove_yes` | Confirm button | Remove | 7 |
| `tx.cond.remove_no` | Cancel button | Keep it | 8 |
| `tx.cond.all_clear` | Green-dot line under the list when every condition is Waived or Fulfilled | All conditions cleared · Firm | 30 |
| `tx.cond.open_count.one` | Grey line under the list | 1 condition still open | 23 |
| `tx.cond.open_count.other` | Same | {n} conditions still open | 26 |

### 2.3 Condition type chips

| Key | Text | Max |
|---|---|---|
| `tx.cond.type.financing` | Financing | 9 |
| `tx.cond.type.inspection` | Inspection | 10 |
| `tx.cond.type.status_cert` | Status certificate | 18 |
| `tx.cond.type.sale_of_home` | Sale of buyer’s home | 20 |
| `tx.cond.type.insurance` | Insurance | 9 |
| `tx.cond.type.lawyer` | Lawyer review | 13 |
| `tx.cond.type.other` | Other… | 7 |

### 2.4 Condition state words

| Key | Text | Max | Suggested tone |
|---|---|---|---|
| `tx.cond.st.open` | Open | 4 | amber |
| `tx.cond.st.waived` | Waived | 6 | plain |
| `tx.cond.st.fulfilled` | Fulfilled | 9 | plain |

### 2.5 Buttons, confirms, validation, toasts

| Key | Where | Text | Max |
|---|---|---|---|
| `tx.sheet.save` | Primary pill | Save | 5 |
| `tx.sheet.cancel` | Secondary pill and the × close | Cancel | 7 |
| `tx.sheet.mark_closed` | Text button (edit only, Firm or past closing date) | Mark closed | 12 |
| `tx.sheet.fell` | Text button (edit only) | Fell through | 12 |
| `tx.sheet.fell_sr` | Its screen-reader label | Mark this deal as fell through | 32 |
| `tx.sheet.fell_confirm` | Confirm line | Mark this deal as fell through? It leaves Today and its conditions stop counting. | 85 |
| `tx.sheet.fell_yes` | Confirm button | Fell through | 12 |
| `tx.sheet.fell_no` | Cancel button | Keep it | 8 |
| `tx.sheet.reopen` | Text button on a Closed or Fell-through deal | Move back to open | 18 |
| `tx.sheet.remove` | Text button at the bottom (edit only) | Remove this deal | 17 |
| `tx.sheet.remove_confirm` | Confirm line | Remove this deal and its conditions? This can’t be undone. | 62 |
| `tx.sheet.remove_yes` | Confirm button | Remove | 7 |
| `tx.sheet.remove_no` | Cancel button | Keep it | 8 |
| `tx.err.client` | Inline error | Add the client’s name. | 24 |
| `tx.err.closing` | Inline error | Pick a closing date. | 22 |
| `tx.err.date_impossible` | Inline error, any date field that does not exist (e.g. Feb 30) | That date doesn’t exist. Check the day and month. | 50 |
| `tx.err.before_accepted` | Inline error, closing, firm or due date earlier than the accepted date | This is before the offer was accepted ({Mon D}). | 48 |
| `tx.err.accepted_future` | Inline error, accepted date is ahead of today | The offer can’t be accepted in the future. | 44 |
| `tx.err.due_after_closing` | Inline error, condition due date after the closing date | This is after the closing date ({Mon D}). | 42 |
| `tx.err.cond_type` | Inline error, condition row without a type | Choose a condition type. | 25 |
| `tx.err.cond_other` | Inline error, Other… chosen, nothing typed | Name the condition. | 20 |
| `tx.err.cond_due` | Inline error, condition row without a date | Pick a due date. | 17 |
| `tx.err.price` | Inline error | Enter the price as a number, no letters or symbols. | 54 |
| `tx.err.commission_amt` | Inline error | Enter the commission as a number, no letters or symbols. | 58 |
| `tx.err.commission_pct` | Inline error | Enter a percent between 0 and 10. | 34 |
| `tx.err.save` | Save failed | Couldn’t save. Check your connection and try again. | 55 |
| `tx.toast.saved` | Toast | Deal saved. | 12 |
| `tx.toast.waived` | Toast with Undo | {type} waived. | 20 |
| `tx.toast.fulfilled` | Toast with Undo | {type} fulfilled. | 24 |
| `tx.toast.firm` | Toast when the last condition is cleared (replaces the waive/fulfil toast for that tap) | {type} {state}. All conditions cleared · Firm. | 50 |
| `tx.toast.reopened` | Toast | {type} reopened. | 22 |
| `tx.toast.cond_removed` | Toast with Undo | Condition removed. | 19 |
| `tx.toast.removed` | Toast with Undo | Deal removed. | 14 |
| `tx.toast.closed` | Toast | Marked closed. | 15 |
| `tx.toast.fell` | Toast | Moved to Fell through. | 23 |
| `tx.toast.back_open` | Toast | Moved back to open. | 20 |
| `tx.toast.undo` | Button inside the toast | Undo | 5 |
| `tx.toast.undone` | Toast after Undo | Put back. | 10 |
| `tx.toast.undo_failed` | Toast if Undo fails | Couldn’t undo. Open the deal to put it back. | 48 |

### 2.6 Phase D keys that change value in phase L

Same keys, new words, so the Closing soon panel on Today talks about deals. Tech changes the value only.

| Key | Old | New |
|---|---|---|
| `t.sheet.title.add` | Add a closing | Add a deal |
| `t.sheet.title.edit` | Edit closing | Edit deal |
| `t.closing.empty.sub` | Add a deal’s close date to keep it in view here. | Add a deal to keep its conditions and closing date in view. |
| `t.closing.empty.btn` | Add a closing | Add a deal |
| `t.sheet.remove` | Remove from list | Remove this deal |
| `t.sheet.remove_confirm` | Remove this closing from the list? This can’t be undone. | Remove this deal and its conditions? This can’t be undone. |
| `t.sheet.saved` | Closing saved. | Deal saved. |
| `t.sheet.removed` | Closing removed. | Deal removed. |

`t.closing.title` ("Closing soon") is unchanged; the panel gains a link, below.

| New key | Where | Text | Max |
|---|---|---|---|
| `t.closing.link` | Section link on the Closing soon panel → Transactions page | All deals | 9 |
| `t.closing.row_sub` | Row second line now that conditions exist (the §3 deadline word) | {deadline} | 30 |

---

## 3. Deadline words (rows, Closing soon, Today)

`{type}` is the condition chip word. `{n}` is whole days, Ottawa time. One word per deal: the nearest Open condition wins; with none open, the firm line; after the closing date, the closed line.

| Key | When | Text | Max |
|---|---|---|---|
| `t.due.days` | Open condition, 2 or more days away | {type} due in {n} days | 30 |
| `t.due.tomorrow` | Open condition, tomorrow | {type} due tomorrow | 28 |
| `t.due.today` | Open condition, today | {type} due today | 26 |
| `t.due.overdue.one` | Open condition, 1 day past | {type} overdue 1 day | 28 |
| `t.due.overdue.other` | Open condition, 2 or more days past | {type} overdue {n} days | 30 |
| `t.due.two.other` | Two or more conditions due the same day (row only) | {n} conditions due {when} | 28 |
| `t.firm.cleared` | No open conditions, deal still to close | All conditions cleared · Firm | 30 |
| `t.firm.since` | Same, when a firm date is set and there is room (desktop) | Firm since {Mon D} | 20 |
| `t.closes.days` | Right side / second word: closing 2 or more days away | Closes in {n} days | 18 |
| `t.closes.tomorrow` | Same | Closes tomorrow | 15 |
| `t.closes.today` | Same | Closes today | 12 |
| `t.closes.passed` | Closing date has passed, not yet marked closed | Closing date passed · mark it closed | 36 |
| `t.closed.date` | Closed deals | Closed {Mon D} | 14 |
| `t.fell.date` | Fell-through deals | Fell through {Mon D} | 20 |
| `t.when.today` | `{when}` piece | today | 5 |
| `t.when.tomorrow` | `{when}` piece | tomorrow | 8 |
| `t.when.days` | `{when}` piece | in {n} days | 11 |
| `t.when.overdue.one` | `{when}` piece | overdue 1 day | 13 |
| `t.when.overdue.other` | `{when}` piece | overdue {n} days | 16 |

Row shape, phone (two lines): line 1 `tx.row.title`; line 2 the condition word, then ` · `, then the closes word when both fit ("Financing due in 2 days · Closes in 12 days", 44). When they do not fit, the condition word alone; the closes word moves to the right edge on desktop.

---

## 4. Today

### 4.1 Needs you today: condition rows

One row per condition that is Open and due within 3 days or overdue. Several on the same day for the same client stay separate rows (she acts on each). Tone, suggested: overdue or due today → Urgent (red); due tomorrow → Today (amber); in 2 or 3 days → When you can (grey). Plan said red ≤24 h, amber ≤72 h; this is the same cut in whole days. UI/UX decides.

| Key | Where | Text | Max |
|---|---|---|---|
| `t.needs.cond.title` | Row title (Narges’s wording, dash replaced by the middle dot) | {type} condition due {when} · {client} | 44 |
| `t.needs.cond.title_overdue` | Row title, past due | {type} condition {when} · {client} | 42 |
| `t.needs.cond.sub.financing` | Sub-line | Check with the lender, send the waiver or amendment | 52 |
| `t.needs.cond.sub.inspection` | Sub-line | Confirm the inspector, send the waiver | 40 |
| `t.needs.cond.sub.status_cert` | Sub-line | Chase the condo corporation, then the lawyer’s review | 54 |
| `t.needs.cond.sub.sale_of_home` | Sub-line | Check the buyer’s listing status | 32 |
| `t.needs.cond.sub.insurance` | Sub-line | Confirm the insurer’s binder | 28 |
| `t.needs.cond.sub.lawyer` | Sub-line | Chase the lawyer | 16 |
| `t.needs.cond.sub.other` | Sub-line (Other… type) | Open the deal to see what’s due | 32 |
| `t.needs.cond.sub_overdue_prefix` | Prepended to the sub-line when overdue, joined with " · " | Was due {Mon D} | 15 |
| `t.needs.cond.btn` | Button → that deal’s sheet | Open deal | 9 |
| `t.needs.cond.sr` | Screen-reader label for the row | {type} condition for {client} due {when}. {sub}. Opens the deal. | 100 |
| `t.needs.cond.group.title` | Grouped row when more than 4 condition rows would show (the first 3 stay single, the rest collapse) | {n} more conditions due this week | 34 |
| `t.needs.cond.group.sub` | Its sub-line; clients joined by ", " (max 3, then "+{k} more") | {clients} | 50 |
| `t.needs.cond.group.btn` | Button → Transactions page, Conditional group | Open Transactions | 18 |
| `t.needs.closes_passed.title` | Row: closing date passed, deal not marked closed (grey) | {client}’s closing date has passed | 36 |
| `t.needs.closes_passed.sub` | Sub-line | Closed {Mon D}? Mark it closed or move the date. | 50 |
| `t.needs.closes_passed.btn` | Button → deal sheet | Open deal | 9 |

The phase D rows `t.needs.closing.title.today / .tomorrow / .days` stay for the closing date itself. `t.needs.closing.sub` changes value from `{address} · {status}` to `{address} · {deadline}` using the §3 word (status chips no longer exist).

### 4.2 Pipeline strip (Inquiries by stage)

| Key | Where | Text | Max |
|---|---|---|---|
| `t.stage.conditional` | New tile | Conditional | 11 |
| `t.stage.firm` | New tile | Firm | 4 |
| `t.stage.caption` | Caption under the strip. **Value change**: replaces "Conditional and Firm aren’t tracked here yet." | Conditional and Firm come from your Transactions. | 50 |
| `t.stage.caption_link` | Optional trailing link in the caption → Transactions page | Open Transactions | 18 |
| `t.stage.deal_sr` | Screen-reader label for the two deal tiles | {n} deals {stage} | 30 |

`t.stage.caption_alt` ("… arrive with the Deals module.") is retired; delete it.

### 4.3 Closing in 30 days card

`{volume}` = sum of sale prices on deals closing in the next 30 days, formatted by code. `{k}` = deals in that window with no price.

| Key | Where | Text | Max |
|---|---|---|---|
| `t.card.closing.title` | Card label (unchanged) | Closing in 30 days | 20 |
| `t.card.closing.sub.volume` | Sub-line when every deal in the window has a price | {volume} volume | 20 |
| `t.card.closing.sub.volume_partial` | Sub-line when some have no price | {volume} volume · {k} unpriced | 30 |
| `t.card.closing.sub.noprices` | Sub-line when none has a price (falls back to the phase D line) | Next: {Mon D} | 14 |
| `t.card.closing.sub.hidden` | Sub-line while Hide amounts is on (any deals in the window) | Amounts hidden | 14 |
| `t.card.closing.sub.zero` | Sub-line when nothing closes in 30 days (unchanged) | None booked | 12 |
| `t.card.closing.sr` | Screen-reader label for the card | {n} deals closing in the next 30 days. {sub} | 60 |

### 4.4 Transactions page header totals (optional; UI/UX may drop)

| Key | Where | Text | Max |
|---|---|---|---|
| `tx.totals.open.one` | Chip under the title | 1 open deal | 11 |
| `tx.totals.open.other` | Same | {n} open deals | 14 |
| `tx.totals.volume` | Chip | {volume} closing in 30 days | 30 |
| `tx.totals.volume_hidden` | Same, Hide amounts on | Amounts hidden | 14 |

---

## 5. Hide amounts switch

Lives on Today (top right of the number cards, or in the page’s More menu; UI/UX decides) and is mirrored on the Transactions page. Remembered per device.

| Key | Where | Text | Max |
|---|---|---|---|
| `t.hide.label` | Switch label | Hide amounts | 12 |
| `t.hide.help_on` | Helper line while on | Prices and commission are hidden on this device, in case a client is looking at your screen. | 95 |
| `t.hide.help_off` | Helper line while off | Prices and commission show on this device. Turn this on before a client looks at your screen. | 95 |
| `t.hide.aria` | aria-label on the switch (role switch, aria-checked by code) | Hide sale prices and commission on this device | 48 |
| `t.hide.mask` | Replaces any single money value while on (price field display, row amounts, GCI later) | Hidden | 6 |
| `t.hide.mask_sr` | Screen-reader text for a masked value | Amount hidden | 13 |
| `t.hide.toast_on` | Toast | Amounts hidden on this device. | 31 |
| `t.hide.toast_off` | Toast | Amounts showing again. | 23 |
| `t.hide.sheet_note` | Grey line under the price field in the deal sheet while on | Hidden on this device. Turn off Hide amounts on Today to see or edit it. | 75 |

While on, the price and commission inputs in the sheet are read-only and show `t.hide.mask`; typing a new price while hidden would be confusing. Everything else in the sheet stays editable.

---

## 6. For Narges (plain note, for Lux to pass on later)

Transactions & Conditions is where your accepted deals live. Add one when an offer is accepted: the client, the address, and each condition with its due date. Today will remind you a few days before each condition is due and tell you what to do next, and one tap marks it waived or fulfilled. When the last condition clears, the deal turns Firm by itself, and the closing date keeps counting down on Today. Sale price and your commission are optional and only you see them; the Hide amounts switch blanks them out when a client is looking at your phone.

---

## Open questions for Narges (up to 3)

1. **Condition names.** Are "Status certificate", "Sale of buyer’s home" and "Lawyer review" the words you use, and is anything missing from the list (for example appraisal, or well and septic for rural homes)? Anything missing can still be typed under Other…
2. **Commission.** Do you track it as a percent of the sale price or as a dollar amount, and is it the gross figure before brokerage splits? We check that a percent is between 0 and 10; tell us if that range is wrong.
3. **The reminder lines.** For financing we say "Check with the lender, send the waiver or amendment"; for a status certificate "Chase the condo corporation, then the lawyer’s review". Are these the right next steps, or do you work them differently?

## Notes for UI/UX and Tech

- Narges’s mockup separator " — " became " · " to match every other Today row (file rule: no em dashes). Confirm with her or flip the one key.
- Stage derived from conditions (see assumptions). If UI/UX keeps a manual Status, `t.closing.st.*` stays and `tx.cond.all_clear` becomes informational only.
- `{type}` reuse: the chip words double as deadline nouns ("Insurance due tomorrow"). Other… types use the typed text, capped at 24 characters, so `t.due.*` stays under its max.
- Hide amounts masks `{volume}`, `{price}`, `{commission}` and the §4.4 chips; it never masks counts, dates or client names.
- Nothing in this file exists on the public site; no MLS® or client-sensitive wording involved.
