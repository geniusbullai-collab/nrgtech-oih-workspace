# OIH admin redesign, round 2: UX spec for phase L, Transactions & Conditions

_UI/UX, 2026-12-02. Source of truth above this file: `OIH/Admin-Redesign/PLAN.md` (round-2 entry, 2026-12-02) and `_team/reports/2026-12-02-oih-admin-remaining-plan.md` §3. Seed: phase D in `ux/2026-11-29-phase-a-c-d-spec.md` (D1–D6) and the live phase D code (`worker.js` ADMIN-REDESIGN-D markers, ~9066–9464). Brand: OIH kit only (white, #1D1D1F, #6E6E73, #F5F5F7, hairlines #D2D2D7 / #EBEBED, Inter, 980 px pills). Phone first: 390, 375, 360 px. Every visible string is a **copy slot**; keys are listed in §9 for Content. Where I quote words they are placeholders, not final copy._

Wireframes: `OIH/Admin-Redesign/ux/2026-12-02-phase-l-wireframes.html` (views `#phone-list`, `#phone-sheet`, `#today`, `#desktop`; no hash = all four, annotated). Screenshots next to it: `phase-l-phone-list-390.png`, `phase-l-phone-sheet-390.png`, `phase-l-today-390.png`, `phase-l-desktop-1280.png`. Structure only; Design owns the final look.

---

## 0. What I looked at (honest scope)

| Checked | How | Result |
|---|---|---|
| Live phase D code | Code read, `worker.js` ~9066–9464 (`CL_STATUSES`, `clBuildPanel`, `CL_ADMIN_JS`, `clSheetHtml`), CSS ~39489–39535 | **Live `status` has 4 keys** (`conditional`, `inspection`, `firm`, `lawyer`), not the 6 in my D1 spec (`financing` and `other` were never built). The sheet has no price field; the All-closings sheet exists (`cl-all`); outcomes and soft delete work as specified. |
| Today page code | `tdNeedsHtml`, `tdStagesHtml`, `tdCardsHtml`, the header (`td-head-r`), ranks in the server builder (~7887–7923, 8322, 8730, 9111) | Needs-you ranks in use: 1 new, 2 replied, 3 closing 0–3 days, 4 report ready, 5 MLS PDFs, 6 other waiting, 7 HAIPA / Video / NRG Agent docs, 8 quiet buyers. Strip = 5 `li` tiles, `grid-template-columns:repeat(5,…)`, caption "Conditional and Firm aren't tracked here yet." |
| Sidebar and phone drawer | `GROUPS` in the F nav script (~39640), `.m-tabbar` (~39611) | The phone drawer **is** the sidebar (`body.m-drawer-open .admin-sidebar`), so a Business-group item appears on phone with no extra work. Bottom tabs: Today · Inbox · Chat · Calendar · More. |
| Phase D visuals | `previews/phase-d-closings-390.png`, `-edit-390.png` | Sheet pattern (sticky header, 44 px ✕, uppercase labels, chips, sticky Save/Cancel) is what this spec extends. |
| Narges's mockup | `F4-Main-today-solo.dc.html` | Strip: New lead · Contacted · Appointment set · Active client · Conditional · Firm · Closed 2026 (7 tiles). Needs-you: "Financing condition due tomorrow — Client 3 / Check with lender, send waiver or amendment / Open deal". Card: "Closing in 30 days · $[VOLUME] volume". Sidebar: Business → Listings & Showings, **Transactions & Conditions**, Sold Listings, Goals & GCI. |
| Not done | — | No live admin session (no sign-ins). The wireframes are static HTML with sample data, shot with headless Chrome at 390 and 1280; the sheet with the keyboard open and 360 px are QA's to click-test on the build. |

---

## 1. Data model (Tech owns the schema; the UI needs exactly this)

### 1.1 `oih_closings` grows in place: new nullable columns, no row rewrite

Every existing row keeps working with **no migration step**: all new columns are nullable, and the stage is **derived at read time** (§1.4). `ALTER TABLE … ADD COLUMN` inside `ensureClTable`, guarded like the inquiries folder column.

| Column | Type | Rule |
|---|---|---|
| `side` | TEXT null | `buyer` / `seller` / `both`. Required in the sheet for every save (one chip tap; legacy rows ask on first edit). Drives the what-to-do wording (§4.2). |
| `accepted_date` | TEXT null | `YYYY-MM-DD`, Ottawa calendar date. Pre-filled with today on Add; optional. |
| `conditions_json` | TEXT null | JSON array of condition objects (§1.2). Recommended over a child table: one deal = one row, one UPDATE per save, Undo restores one previous blob, and the record exports to NRG Agent Deals as one object. ≤ 10 conditions per deal. Tech may choose a child table if it prefers; the API shape below stays the same. |
| `firm_date` | TEXT null | Set automatically when the last open condition is cleared (§1.3); editable. |
| `firm_date_manual` | INTEGER 0/1 | 1 once Narges typed or changed the firm date; the automatic rule then never overwrites it. |
| `lawyer_sent` | INTEGER 0/1 | "Documents sent to the lawyer" checkbox in the Closing section. Legacy `status = 'lawyer'` reads as 1. |
| `sale_price` | INTEGER null | Whole dollars, ≤ 99,999,999. Optional. |
| `commission_pct` | REAL null | 0–10, two decimals. Exactly one of `commission_pct` / `commission_amount` may be set; the server nulls the other on save. |
| `commission_amount` | INTEGER null | Whole dollars. |
| `notes` | TEXT null | ≤ 280 characters, plain text. |
| `fub_person_id` | TEXT null | Reserved. Phase D links a client to an **inquiry** only (`inquiry_id`), and this phase keeps that; the column is here so phase N / the NRG Agent export don't need another ALTER. No UI in L. |

Existing columns stay: `client_name`, `address`, `close_date`, `status`, `inquiry_id`, `outcome`, `removed_at`, audit columns. **`status` keeps being written** on every save with the derived stage key (`conditional` or `firm`) so nothing that reads it breaks; the UI never shows the raw value again.

### 1.2 A condition

```
{ id: "c_7f3a",            // short random id, stable for Undo and deep links
  type: "financing",       // see list
  label: null,             // ≤ 24 chars, only for type "other"
  due: "2026-12-03" | null,// Ottawa calendar date; may be empty (then it never alerts)
  state: "open" | "fulfilled" | "waived",
  state_at: 1764690000000 | null }
```

Condition **types** (Ontario short list, in this order in the picker): `financing`, `inspection`, `status_certificate` (condo), `sale_of_property` (sale of the buyer's home), `insurance`, `lawyer_review`, `other…`. Labels are copy slots `tx.cond.{type}`. The same list is used on seller-side deals (she is waiting for the buyer's waiver), see question N2.

### 1.3 Firm date rule

- When a save or a quick action leaves **zero open conditions** and there is at least one condition, and `firm_date_manual = 0`, the server sets `firm_date` = today (Ottawa). If `firm_date` was already set automatically and a condition is reopened (Undo, or the sheet), it goes back to `null`.
- "**Firm offer, no conditions**" switch in the sheet: sets `firm_date` = `accepted_date` (or today when none) and hides the conditions list. Turning it off clears an automatic firm date.
- Narges can type any firm date; that sets `firm_date_manual = 1`.

### 1.4 Stage is derived, never stored as a new column

```
stage(row) =
  row.outcome                     → "closed" | "fell_through"
  else open conditions > 0        → "conditional"
  else conditions.length > 0      → "firm"
  else row.firm_date              → "firm"
  else legacy(row.status)         → conditional|inspection → "conditional"; firm|lawyer → "firm"
```

**How the four live `status` words read in the new model** (no surprises for her existing rows):

| Legacy `status` | Group on the page | Right-hand word on the row (until she edits) | What the sheet shows on first open |
|---|---|---|---|
| `conditional` | Conditional | "Conditional · no due dates" (slate, no alert) | Conditions list empty, hint "Add each condition and its due date." |
| `inspection` | Conditional | "Inspection pending" (amber, as today) | One **unsaved** Inspection condition pre-added, due date empty with the hint "Add the due date". Save makes it real. |
| `firm` | Firm | "Firm" | Firm date empty, hint "When did it go firm?"; "Firm offer, no conditions" switch **off** (we don't know), conditions empty. |
| `lawyer` | Firm | "Lawyer docs sent" (as today) | As `firm`, plus the "Documents sent to the lawyer" checkbox ticked. |

Legacy rows keep their phase D Needs-you behaviour (closing in 0–3 days, red when the status is `conditional`/`inspection`) because `stage` resolves to conditional for those.

### 1.5 API (extends `/api/admin/closings`; same admin-only guard, same Today-cache clear)

| Call | Body / answer |
|---|---|
| `GET /api/admin/closings` | `{ rows }` every deal not removed, **now including** `side, acceptedDate, conditions[], firmDate, firmDateManual, lawyerSent, salePrice, commissionPct, commissionAmount, notes, stage, nextDue` (`nextDue` = the earliest open dated condition `{id, type, label, due, days}` or null). Add `?year=2025` for the "Show earlier years" link (closed/fell-through only). |
| `GET …?q=` | unchanged (inquiry type-ahead) |
| `POST {action:"save", …}` | all fields of §1.1 plus `conditions` array; server validates (§3.5), applies §1.3, writes `status`. Answer `{ok, id, row}`. |
| `POST {action:"condition", id, conditionId, state}` | the one-tap quick action from the list; answer `{ok, row, prev: {conditions, firmDate, firmDateManual}}` so Undo can send `{action:"restore", id, prev}`. |
| `POST {action:"outcome", id, outcome}` | unchanged, **answer now also returns `prev`** for the list quick action "Closed" with Undo. |
| `POST {action:"restore", id, prev}` | puts back the exact previous `conditions`, `firm_date`, `firm_date_manual`, `outcome`. Rejected after 60 s (the toast lives 8 s). |
| `POST {action:"remove", id}` | unchanged, soft delete |

Today's payload (`clLoad`) adds: `stageCounts {conditional, firm}` for the strip, `volume30` (sum of `sale_price` over the 30-day set, with `priced` count), and `conditionNeeds[]` (§4.1). Hide amounts is client-side only; the server always returns the numbers (admin session, same as today's data).

---

## 2. The Transactions & Conditions page

### 2.1 Where it lives

- Sidebar: **Business** group, first item, above Sold Listings: `['s.head.business', ['transactions', 'soldListings']]`. Label `tx.nav` ("Transactions & Conditions"). Panel id `transactions`, `data-panel="transactions"`. Desktop panel header: title + one-line sub (`tx.page.sub`).
- Phone: the drawer is the sidebar, so it appears under BUSINESS automatically. Top-bar title uses `tx.nav_short` ("Transactions") if the full label doesn't fit at 360 px beside the menu and HAIPA buttons; Tech measures, Content provides both.
- **Bottom tabs: no change.** Today · Inbox · Chat · Calendar · More stay. The page is reached from More → drawer, and from Today in three places: every condition row's "Open deal", the Conditional / Firm strip tiles, and the Closing soon panel's "All" link. Reason: deals are a few taps a week; the tab bar is for daily inboxes.

### 2.2 Page header

```
Transactions & Conditions                         [ + Add deal ]   ← td-pill, 44 px on phone
Accepted offers from conditional to closing.                       ← tx.page.sub, slate
[ Amounts hidden  (○——) ]                                          ← §5, same component as Today
```

Phone (≤ 860): title 24 px, "+ Add deal" full-width pill under the sub-line, then the switch row (44 px tall, label left, `bx-switch` right). Desktop: title left, pill and switch right on one line.

### 2.3 Groups, in this order

| Group (`<section>` with `<h2>`) | Who is in it | Sort | Default |
|---|---|---|---|
| **Conditional** `tx.group.conditional` "Conditional ({n})" | `stage = conditional` | `nextDue.due` ascending; undated conditions last; then `close_date` | open |
| **Firm** `tx.group.firm` | `stage = firm` | `close_date` ascending | open |
| **Closed this year** `tx.group.closed` | `outcome = closed` and `close_date` in the current Ottawa year | `close_date` descending | open; at the bottom a text button `tx.group.earlier` "Show earlier years" that fetches `?year=` and appends a "Closed {year}" section |
| **Fell through** `tx.group.fell` "Fell through ({n})" | `outcome = fell_through` | `updated_at` descending | **collapsed**: the heading is a 44 px button with a chevron, `aria-expanded="false"`; expanding is not remembered |

A group with zero rows is **hidden** except Conditional and Firm, which show a one-line empty text (`tx.group.empty.conditional` / `.firm`) so the page shape is stable. If there are no deals at all, the whole-page empty state (§6) replaces the groups.

Groups are `td-card`s (white, 14 px radius) stacked with 12 px gap on phone, 16 px on desktop, inside the 980 px column.

### 2.4 A deal row (phone, ≤ 860 px)

Reuses `.cl-row` (a full-width `<button>`, ≥ 48 px, hairline between rows) with a second and optional third line: class `tx-row`.

```
┌──────────────────────────────────────────────────────┐
│ Client 3                       Financing due tomorrow │  line 1: client 15 px semibold · deadline word right
│ 14 Sample Lane, Barrhaven · Closes Jan 15 · Buyer     │  line 2: 13 px slate, wraps to 2 lines, never truncates
│ $649,900 · 2.5% ≈ $16,248                             │  line 3: 12.5 px slate, ONLY when amounts are shown
├──────────────────────────────────────────────────────┤
│ [ ✓ Fulfilled ]                  [ Waived ]           │  quick-action strip, Conditional rows only (§2.6)
└──────────────────────────────────────────────────────┘
```

**Deadline word** (right of line 1; the word carries the meaning, colour supports it; `white-space:nowrap`, so it is short):

| Case | Word (copy slot) | Tone |
|---|---|---|
| Next open condition overdue | `tx.due.overdue` "{Type} overdue" | red #B3261E, semibold, plus a small clock icon |
| Due today | `tx.due.today` "{Type} due today" | red, icon |
| Due tomorrow | `tx.due.tomorrow` "{Type} due tomorrow" | amber #8A6100, semibold |
| Due in 2–3 days | `tx.due.days` "{Type} due in {n} days" | amber |
| Due in 4+ days | `tx.due.days` | slate, regular |
| Open conditions, none dated | `tx.due.nodate` "No due dates" | slate |
| Legacy `inspection` row | `t.closing.st.inspection` "Inspection pending" | amber (as today) |
| Firm | `tx.firm.closes` "Closes in {n} days" / "Closes today" / "Closes tomorrow" | ink; amber when 0–1 days |
| Firm, lawyer docs sent | same word; line 2 appends " · Lawyer docs sent" | — |
| Closed | `tx.closed.on` "Closed {Mon D}" | slate; whole row slate (as `cl-row-past`) |
| Fell through | `cl.fell_through` "Fell through" | slate |

Type names in the word are short forms (`tx.cond.short.*`: Financing, Inspection, Status cert., Home sale, Insurance, Lawyer review, or the custom label cut to 14 chars). Line 1 is a flex row; the name ellipsizes, the word doesn't (`cl-left` / `cl-word` rules). At 360 px with "Status cert. due tomorrow" the name still gets ≥ 40 % of the width; QA measures.

**Line 2** = `{address} · Closes {Mon D[, YYYY]} · {Side}`; parts that are missing are dropped (no stray dots). "Closes" becomes "Closed" in the Closed group.

**Line 3** (amounts shown only) = `{$price}` · `{pct}% ≈ {$calc}` or `{$amount}`; omitted entirely when neither exists; "≈" only when the amount is computed from a percent. Formatting: `$649,900`, never cents. Not rendered in the DOM when amounts are hidden (§5).

Tap anywhere on the row (not the strip) → the edit sheet. The row has a pressed state (`:active` fog) and no chevron.

### 2.5 The row on desktop (≥ 861 px)

Same markup, CSS grid instead of stacked lines: `minmax(0,1.3fr) | 110px | 190px | 215px | actions` = client + address (two lines) | closing date | deadline word | amount (right-aligned, tabular; 215 px keeps "$1,120,000 · 2.5% ≈ $28,000" on one line) | quick actions. Quick actions become small quiet pills at the far right of the row (the phase J desktop style, `.jx-btn` at 32 px), not a strip. Still a list, not a `<table>`, so phone and desktop share one renderer.

### 2.6 One-tap waive / fulfil with Undo (the phase J pattern)

- **Where:** under every **Conditional** row, for its **next due condition only** (`nextDue`; if none is dated, the first open one). Two outline buttons, 44 px tall, equal width: `tx.qa.fulfilled` "✓ Fulfilled" and `tx.qa.waived` "Waived". The condition is **not** repeated in the label: it is already the deadline word right above ("Financing due tomorrow"), and in the 390 px shot "Status cert. fulfilled" truncated. The type lives in the `aria-label`. Firm rows whose `close_date` is today or past get one button `tx.qa.closed` "✓ Closed" instead (that is closing day; it sets `outcome = closed`). Closed and fell-through rows have no strip.
- **On tap:** optimistic. The row re-renders at once (the deadline word moves to the next condition, or the row slides to the Firm group when it was the last one; 200 ms, none under reduced motion). The request `{action:"condition"}` goes immediately. The **toast** (reuse `.jx-toast` / `.jx-undo`: dark pill above the tab bar, `role="status"`, 8 s, pauses on hover/focus/touch) reads `tx.toast.fulfilled` "Financing fulfilled · Client 3" / `tx.toast.waived` / `tx.toast.closed`, with **Undo** (44 × 44 min, keyboard reachable, ⌘/Ctrl+Z on desktop while visible). Undo sends `{action:"restore"}` with the `prev` the server returned and the row goes back, toast `tx.toast.undone` "Put back." 2 s.
- **Failure:** the row reverts, toast `tx.toast.fail` "Couldn't save that. Try again." with no Undo.
- Buttons carry `aria-label` with the deal: "Mark financing condition fulfilled for Client 3". The strip's buttons stop the row's tap (no sheet opens).
- Trade-off said plainly: the strip adds ~56 px per Conditional row. Narges has a handful of conditional deals at a time, and the one-tap was the ask; the Firm group stays compact.

### 2.7 Quick actions the row does *not* have

No swipe (same reasons as J1: undiscoverable, fights scrolling, no keyboard path). No "Fell through" one-tap on the list: it is rare and consequential, so it stays a text button in the sheet (existing `cl.fell_through`). No hard delete anywhere; "Remove from list" stays in the sheet with its confirm (soft delete, as D).

---

## 3. The add / edit sheet (one sheet, sections)

Full-screen on phone (existing `.cl-sheet` / `.cl-sheet-in` / `.cl-head` / `.cl-body` / `.cl-foot`), a centred modal on desktop widened to **560 px** (it has more fields now). Sticky header with the title and a 44 px ✕; sticky footer `Save` + `Cancel`. Sections are separated by a 12 px uppercase slate eyebrow (`.cl-l` style) with a hairline above; **no accordion** except the money section (§3.4).

### 3.1 Layout at 390 px

```
┌ Add a deal                                       ✕ ┐  tx.sheet.title.add / .edit
│                                                    │
│ DEAL                                               │
│ Client *            [ Sar|                      ]  │  type-ahead as D (inquiries, last 12 months)
│                     first name is enough (hint)    │
│ Side *              (Buyer) (Seller) (Both)        │  single-select chips, 44 px, role=radiogroup
│ Property address    [ 14 Sample Lane, Barrhaven ]  │
│ Accepted on         [ 2026-11-27            📅 ]   │  native date, pre-filled today on Add
│                                                    │
│ CONDITIONS                                         │
│ [ Firm offer, no conditions              (○——) ]   │  bx-switch row; ON hides the list below
│ ┌ Financing ─────────────────────────────── ✕ ┐    │  one card per condition (tx-cond)
│ │ Due [ 2026-12-03 📅 ]   Thursday · tomorrow │    │  live helper under the date (cl-hint)
│ │ (Open) (Fulfilled) (Waived)                 │    │  3 chips, role=radiogroup, 44 px
│ └─────────────────────────────────────────────┘    │
│ ┌ Inspection ──────────────────────────────── ✕ ┐  │
│ │ Due [ 2026-12-01 📅 ]   Fulfilled Dec 1     │    │  state_at shown when not open
│ │ (Open) (Fulfilled) (Waived)                 │    │
│ └─────────────────────────────────────────────┘    │
│ [ + Add a condition ]                              │  44 px ghost pill → type picker (§3.3)
│                                                    │
│ CLOSING                                            │
│ Firm date           [            📅 ]              │  hint: "Set itself when the last condition clears"
│ Closing date *      [ 2027-01-15 📅 ]  Fri · in 44 days
│ [✓] Documents sent to the lawyer                   │  44 px checkbox row
│                                                    │
│ PRICE & COMMISSION (optional)             Show ▾   │  disclosure; collapsed when amounts are hidden
│ Sale price          [ $ 649,900 ]                  │  inputmode=numeric, thousands added on blur
│ Your commission     [ % | $ ]  [ 2.5 ]  ≈ $16,248  │  segmented control picks one; the other clears
│                     before brokerage split (hint)  │
│                                                    │
│ NOTES               [ 2 rows, 280 max           ]  │
│ Linked inquiry      [ None                    ▾ ]  │  as D, only when matches exist
│ Only you see this list. It isn't sent to anyone.   │  t.sheet.note
│ ── edit only ──                                    │
│ Mark as closed · Fell through · Remove from list   │  existing cl-text buttons, 44 px (D.1 wording)
├────────────────────────────────────────────────────┤
│ (        Save        )   Cancel                    │  sticky, safe-area inset
└────────────────────────────────────────────────────┘
```

### 3.2 Field rules

1. **Client** (required): unchanged from D (type-ahead after 2 characters from inquiries; "Use '{typed}'" always last; max 40).
2. **Side** (required): three chips. Error `tx.sheet.err.side` "Choose buyer or seller." Legacy rows open with none selected.
3. **Address** (optional, max 80): pre-filled from the linked inquiry when empty (D rule).
4. **Accepted on** (optional): native date; Add pre-fills today. Helper under it only when in the future ("That's in the future" — Content).
5. **Firm offer, no conditions** switch (`bx-switch`, `role="switch"`): ON hides the condition cards and the "+ Add a condition" pill and sets firm date = accepted date (editable). Turning it ON when conditions exist asks nothing; the conditions are kept in state but not saved… **no**: simpler and honest, the switch is **disabled with a hint** `tx.sheet.firm_switch_hint` "Remove the conditions first" while conditions exist. Default OFF on Add.
6. **Condition card**: type as the card title (custom label for "other", editable inline); **Due** date (optional; hint `tx.cond.due_hint` "Add the due date" while empty, else the live weekday/"in N days"/"N days ago" helper from D's `clWhen`); **state** chips Open / Fulfilled / Waived (`role="radiogroup"`, one line at 360 px: three chips of ≤ 10 characters each); **✕** removes the card from the form (44 × 44, `aria-label` "Remove financing condition"; nothing is saved until Save, so no confirm). When state ≠ open, the helper shows `tx.cond.state_at` "{State} {Mon D}".
7. **+ Add a condition**: opens an inline picker (§3.3). Max 10 conditions; the pill disappears at 10.
8. **Firm date** (optional): native date. Hint when empty and conditions exist: `tx.sheet.firm_auto` "Sets itself when the last condition clears." When set by the rule: `tx.sheet.firm_auto_set` "Set automatically on {Mon D}" with a text button "Change" that focuses the input (typing sets `firmDateManual`).
9. **Closing date** (required): as D (`clWhen` helper; a past date is allowed with "This will show as Closed.").
10. **Documents sent to the lawyer**: 44 px checkbox row (`<input type="checkbox">` + label). Shown in every stage.
11. **Price & commission** disclosure: see §3.4.
12. **Notes**: `<textarea rows="2" maxlength="280">`, counter appears at 240+.
13. **Linked inquiry**: as D.
14. **Validation** on Save only: client, side, closing date, each condition's date must be a real date, price ≤ 99,999,999, pct 0–10, amount ≤ price when both exist (`tx.sheet.err.commission` "Commission can't be more than the price."). Inline errors (`cl-err`), focus to the first.
15. **Save / Cancel / dirty check / toasts**: as D (D3 rules 8–9). New toast `tx.sheet.saved` "Deal saved." (replaces "Closing saved.").
16. **Edit-only actions**: unchanged (`cl.mark_closed`, `cl.fell_through` with `cl.fell_through_sr`, `cl.undo_outcome`, `t.sheet.remove` + confirm). They post immediately, as today.
17. **Condition states inside the sheet save with Save**, not immediately (one Save for the whole form; the sticky footer is always in view). The list strip (§2.6) is the immediate path.
18. **Deep link from Today** (`tx-edit:{id}:{conditionId}`): the sheet opens scrolled to that condition card, with a 1.2 s fog highlight and focus on its first state chip (no highlight under reduced motion, focus only).

### 3.3 Add-a-condition picker

Inline, under the pill (not a second modal): a wrap of single-select chips in the §1.2 order, 44 px tall, plus "Other…" which reveals a 24-char text input with its own "Add" button. Choosing a chip appends a card with `state: open`, `due: null`, focuses its date input, and closes the picker. A type may repeat (two "other" conditions are fine; a second "financing" is allowed too, no rule needed).

### 3.4 Price & commission disclosure

- Header row: eyebrow "PRICE & COMMISSION (optional)" + a 44 px text button `tx.sheet.money_show` "Show" / `tx.sheet.money_hide` "Hide" (`aria-expanded`).
- **Default:** expanded when Hide amounts is **off**; collapsed when it is **on** (so a client looking over her shoulder sees no numbers unless she opens it). While collapsed with values present, the header shows a grey "Filled in" (`tx.sheet.money_filled`) so she knows there is something there, never the number.
- Sale price: `inputmode="numeric"`, digits only, formatted with thousands on blur, `$` prefix in the field.
- Commission: a two-segment control `[ % | $ ]` (`role="radiogroup"`) then one input. Switching the segment keeps the typed number only if it makes sense (`2.5` → `%`; `16248` → `$`); otherwise clears it. Under it, the live computed line when % and price both exist: `tx.sheet.commission_calc` "≈ ${calc}". Hint `tx.sheet.commission_hint` "Your side, before the brokerage split." (question R1).

### 3.5 Server validation (mirror of §3.2 #14)

Client ≤ 40, side ∈ {buyer, seller, both}, dates real (`clRealDate`), conditions ≤ 10 with `type` in the list and `state` in the three, label ≤ 24 only for `other`, price integer 0–99,999,999, pct 0–10 with ≤ 2 decimals **or** amount integer (never both), notes ≤ 280. Unknown `conditionId` on a quick action → 404; `restore` older than 60 s → 409 (toast "Too late to undo. Open the deal to change it.", Content).

---

## 4. Today integration

### 4.1 Needs-you rows for conditions

One row per open, **dated** condition that is overdue or due in 0–3 days (`CL_NEEDS_DAYS` reused, so the window matches closings). Undated conditions never alert. Max 3 condition rows per deal (soonest first); a 4th folds into the 3rd's sub-line ("+1 more").

| Rank (sort key) | When | Tone | Title | Sub | Button |
|---|---|---|---|---|---|
| **2.5** | overdue, or due today | **red** | `tx.needs.title.overdue` "{Type} condition overdue — {client}" / `tx.needs.title.today` "{Type} condition due today — {client}" | `{address} · {todo}` (`tx.needs.sub`); overdue adds "was due {Mon D}" | `tx.needs.btn` "Open deal" → `tx-edit:{id}:{condId}` |
| 3 (existing) | closing in 0–3 days | as D | unchanged | unchanged | "Open" (unchanged) |
| **3.5** | due tomorrow, or in 2–3 days | amber | `tx.needs.title.tomorrow` "{Type} condition due tomorrow — {client}" / `tx.needs.title.days` "{Type} condition due in {n} days — {client}" | same | same |

Why these slots: Narges's mockup puts the financing row right after new leads. A condition on its day is a contractual deadline with the deal at stake, so it sits above a closing that is three days out (rank 3, the lawyer has that one) but below ranks 1–2, where the speed-to-lead rule she asked for lives. Fractional keys mean **no existing rank changes** (the builder already sorts on `rank`). Tie-break inside 2.5 and 3.5: soonest due, then client name.

**Overdue** rows stay red until the condition is waived or fulfilled, or the deal is marked fell through or closed. No auto-expiry: an overdue condition is exactly the thing she must not lose. A deal with an overdue condition is also pulled to the top of the Conditional group.

Tone words: `t.tone.red` "Urgent" / `t.tone.amber` "Today" (existing). The "Today" word on a row due tomorrow reads as "deal with it today", which is right.

### 4.2 The "what to do" sub-line

`{todo}` is a copy slot per type **and side** (buyer-side she acts; seller-side she chases the buyer's agent). `both` uses the buyer wording. Keys `tx.todo.{type}.{buyer|seller}`; placeholders from the mockup:

| Type | Buyer side | Seller side |
|---|---|---|
| financing | Check with the lender, send the waiver or an amendment | Ask the buyer's agent for the financing waiver |
| inspection | Confirm the inspection happened; send the waiver or an amendment | Ask for the inspection waiver or their requests |
| status_certificate | Has the lawyer reviewed the status certificate? Send the waiver | Ask if the buyer's lawyer has reviewed the certificate |
| sale_of_property | Any firm sale on their home? Waiver, extension or walk away | Ask the buyer's agent whether their home sold |
| insurance | Insurance confirmed? Send the waiver | Ask for the insurance waiver |
| lawyer_review | Lawyer's review back? Send the waiver | Ask for the lawyer-review waiver |
| other | {label}: waive, fulfil or extend | {label}: ask for the waiver |

Side unknown (legacy row never edited): the buyer wording.

### 4.3 Pipeline strip: 7 tiles

Order: New · Replied · Meeting booked · Waiting on client · **Conditional** · **Firm** · Closed this year. Conditional and Firm count **deals** (`stageCounts`), the rest count inquiries as today.

- **Desktop:** one row of 7 (`grid-template-columns:repeat(7, minmax(0,1fr))`); 980 px / 7 ≈ 130 px per tile, labels fit on one line at 12.5 px.
- **Phone:** two rows, **4 + 3**, on a 12-column grid: the first four tiles `grid-column: span 3`, the last three `span 4`. Row one is the inquiry funnel, row two the deal funnel, which is also the story the strip tells. No horizontal scroll, no tile narrower than ~80 px at 360 px, labels stay 11 px / 2 lines max. (A single 7-across row would give 48 px tiles at 390 px and break "Waiting on client".)
- All 7 tiles become `<button>`s: the first five → Inbox (what the header link does today), Conditional and Firm → the Transactions page, Closed this year → Inbox filter Closed (as today's link). `aria-label` as today's `t.stage.sr`, with "deals" instead of "inquiries" for the two new tiles (`tx.stage.sr`).
- Caption `t.stage.caption` changes to `tx.stage.caption` ("Conditional and Firm count your deals in Transactions.").
- The first tile's dark style (`li:first-child`) stays on New.

### 4.4 "Closing in 30 days" card

- Value: unchanged (count of upcoming closings in 30 days; now `stage ≠ fell_through`, outcome null).
- Sub-line: **amounts shown and ≥ 1 of those deals has a price** → `tx.card.closing.volume` "${volume} volume" (compact: `$412,000` below $1M, `$1.19M` at or above; if some deals lack a price, append `tx.card.closing.unpriced` " · {n} without a price" only on desktop). **Otherwise** the existing `t.card.closing.sub` "Next: {Mon D}" / `t.card.closing.sub.zero`.

### 4.5 Closing soon panel (phase D) on Today

Keeps its place and name. Changes: the right-hand word uses the §2.4 deadline rules (so a conditional deal shows "Financing due tomorrow" instead of the bare stage); the header gains an **"All"** link (`tx.closing.all`) → Transactions page; `t.closing.more` "{n} more closings" also opens the Transactions page. The **All-closings sheet (`cl-all`) is retired**; its code goes. "+ Add" stays and opens the new sheet.

---

## 5. Hide amounts switch

- **Component:** the existing `.bx-switch` (52 × 32 px knob switch, `role="switch"`, `aria-checked`) with a visible label to its left: `tx.hide.on` "Amounts hidden" when hidden, `tx.hide.off` "Amounts shown" when shown, plus an eye / eye-off icon (`aria-hidden`). The whole label + switch row is one 44 px tap target.
- **Where:** (1) Today header, `td-head-r`, after the period control; on phone the header stacks, so it is its own full-width row under the period control. (2) The Transactions page header (§2.2). Same state in both; flipping one updates the other on the next render (same `localStorage` key, `storage` event for other tabs).
- **Memory:** `localStorage['oih_admin_hide_amounts']`, values `'1'` / `'0'`. **Safe default = hidden**: a missing key, a private window, a blocked store, or a thrown read all resolve to hidden. Per device, never synced; the server knows nothing about it.
- **What it masks** when hidden: sale price, commission (typed or computed), the 30-day **volume** sub-line, row line 3 on the Transactions page and in the Closing soon panel, the `tx.card.closing.unpriced` note, and (phase N) GCI. Masked = **not rendered** (the nodes are not in the DOM, not just hidden with CSS), so nothing shows while a client scrolls or looks at a screenshot.
- **What does not change:** counts, ordering, deadline words, Needs-you rows, the strip, the sheet's non-money fields. The sheet still lets her enter money (§3.4) behind the collapsed disclosure.
- **Not a security control** (an admin session already sees the numbers via the API); it is a screen-sharing courtesy. The spec says so in one hint under the switch on the Transactions page: `tx.hide.hint` "Hides prices and commission on this device. Nothing is deleted."

---

## 6. States

| Where | State | Shows |
|---|---|---|
| Page | Loading | A `td-loading` card ("Loading…", existing `t.loading`) then the groups; no skeleton rows needed (one fetch, small) |
| Page | Empty (0 deals, nothing removed either) | `tx.empty.title` "No deals yet." / `tx.empty.sub` "Add an accepted offer and its conditions; deadlines show up on Today." / pill `tx.empty.btn` "Add a deal" |
| Page | Error | `t.section_error` + "Try again"; "+ Add deal" still works |
| Group Conditional / Firm | Zero rows | one slate line (`tx.group.empty.conditional` "Nothing conditional right now." / `tx.group.empty.firm` "No firm deals waiting to close.") |
| Group Fell through | collapsed / expanded | heading button with count and chevron; expanded rows in slate |
| Row | Conditional, 0 dated conditions | word "No due dates" (slate), strip offers Fulfilled / Waived for the first open condition |
| Row | Deal with 0 conditions (firm offer) | in Firm; word "Closes in {n} days" |
| Row | Closed | slate, "Closed {Mon D}", no strip; amounts line when shown |
| Row | Amounts hidden | lines 1–2 only; the row is shorter, nothing else moves |
| Sheet | Add | Accepted = today, Side none, Firm switch off, no conditions, money section per §3.4 |
| Sheet | Edit legacy row | per §1.4 table |
| Sheet | Saving / failed | as D (spinner label `cl.saving`, inline `t.sheet.err.save`) |
| Sheet | Deep link to a condition | scrolled + highlighted card (§3.2 #18) |
| Today card | no prices or amounts hidden | "Next: {Mon D}" |
| Today strip | Conditional/Firm = 0 | tiles show 0 (not hidden); the strip's existing empty line only when **all seven** are 0 |
| Toast | success / undo / fail | §2.6 |

---

## 7. Accessibility

- **Page:** `<h1>` = `tx.nav`; each group a `<section aria-labelledby>`; the Fell-through heading is a `<button aria-expanded aria-controls>`. Row = `<button class="cl-row tx-row">` whose accessible name is its visible text in reading order ("Client 3, Financing due tomorrow, 14 Sample Lane, Barrhaven, closes Jan 15, buyer"); the amount line is included only when rendered.
- **Quick actions:** unique `aria-label`s (§2.6); the strip sits after its row in DOM order, so tab order is row → fulfilled → waived → next row. The toast never steals focus; Undo is focusable; ⌘/Ctrl+Z on desktop while the toast is visible (J6 rule).
- **Switch:** `role="switch"`, `aria-checked`, visible label changes with state (icon is decorative). Announced as "Amounts hidden, switch, on".
- **Sheet:** `role="dialog" aria-modal aria-labelledby`; focus moves to the title on open and back to the opener on close; Escape closes (confirm when dirty); the condition picker chips and state chips are `radiogroup`/`radio` with `aria-checked`; the money segment likewise; the lawyer checkbox is a real `<input type="checkbox">`. Focus order: ✕ → Client → Side → Address → Accepted → Firm switch → each condition (date → Open → Fulfilled → Waived → ✕) → + Add a condition → Firm date → Closing date → Lawyer checkbox → money disclosure button → (price → segment → amount) → Notes → Linked inquiry → edit actions → Save → Cancel.
- **Deadlines:** amber/red always sit next to a word ("due tomorrow", "overdue") and, for red, a clock icon; Needs-you keeps dot + tone word. Contrast: #8A6100 on white 5.9:1, #B3261E 5.6:1, slate 5.1:1.
- **Touch:** every target ≥ 44 px (rows 48+, chips 44, switch row 44, ✕ 44, strip buttons 44, Undo 44). Inputs 16 px (no iOS zoom). No horizontal overflow at 360 / 375 / 390 (QA measures `scrollWidth`).
- **Motion:** row slide/collapse 200 ms, highlight pulse 1.2 s, both off under `prefers-reduced-motion`.

---

## 8. Effort (matches the plan's 3–4 developer-days)

| Piece | Days |
|---|---|
| Schema columns, validation, stage/firm rules, `condition` / `restore` actions, Today payload (`stageCounts`, `volume30`, `conditionNeeds`) | 0.75 |
| Sheet rebuild (sections, conditions cards + picker, money disclosure, deep link) | 1.0 |
| Transactions page (groups, rows phone + desktop, strip + Undo toast reuse, earlier years) | 0.75 |
| Today: condition rows, 7-tile strip, card volume, Closing soon word + All link, retire `cl-all`, Hide amounts switch (both places) | 0.75 |
| Patch script in the A–K style with remove-order guard, smoke checks, QA fixes | 0.5 |
| **Total** | **3.75** |

---

## 9. Copy slots for Content (new keys; existing `t.*` / `cl.*` keys unchanged unless named)

Nav and page: `tx.nav`, `tx.nav_short`, `tx.page.sub`, `tx.add` ("+ Add deal"), `tx.group.conditional`, `tx.group.firm`, `tx.group.closed`, `tx.group.fell`, `tx.group.earlier`, `tx.group.empty.conditional`, `tx.group.empty.firm`, `tx.empty.title`, `tx.empty.sub`, `tx.empty.btn`.
Row words: `tx.due.overdue`, `tx.due.today`, `tx.due.tomorrow`, `tx.due.days`, `tx.due.nodate`, `tx.firm.closes` (today / tomorrow / {n} days variants), `tx.closed.on`, `tx.row.side.buyer|seller|both`, `tx.row.lawyer` ("Lawyer docs sent").
Conditions: `tx.cond.financing|inspection|status_certificate|sale_of_property|insurance|lawyer_review|other`, `tx.cond.short.*` (≤ 14 chars), `tx.cond.state.open|fulfilled|waived`, `tx.cond.state_at`, `tx.cond.due_hint`, `tx.cond.add` ("+ Add a condition"), `tx.cond.other_ph`, `tx.cond.remove_sr`.
Quick actions and toasts: `tx.qa.fulfilled`, `tx.qa.waived`, `tx.qa.closed`, `tx.qa.sr.*`, `tx.toast.fulfilled|waived|closed|undone|fail|late`, `tx.undo` ("Undo").
Sheet: `tx.sheet.title.add|edit`, `tx.sheet.sec.deal|conditions|closing|money|notes`, `tx.sheet.side`, `tx.sheet.accepted`, `tx.sheet.firm_switch`, `tx.sheet.firm_switch_hint`, `tx.sheet.firm_date`, `tx.sheet.firm_auto`, `tx.sheet.firm_auto_set`, `tx.sheet.firm_change`, `tx.sheet.closing_date` (rename of `t.sheet.date`), `tx.sheet.lawyer`, `tx.sheet.price`, `tx.sheet.commission`, `tx.sheet.commission_pct|amount`, `tx.sheet.commission_calc`, `tx.sheet.commission_hint`, `tx.sheet.money_show|hide|filled`, `tx.sheet.notes`, `tx.sheet.notes_ph`, `tx.sheet.err.side|price|pct|commission|cond_date`, `tx.sheet.saved`.
Today: `tx.needs.title.overdue|today|tomorrow|days`, `tx.needs.sub`, `tx.needs.btn` ("Open deal"), `tx.needs.more_cond` ("+{n} more"), `tx.todo.{type}.{buyer|seller}` (14 slots), `tx.stage.conditional`, `tx.stage.firm`, `tx.stage.sr`, `tx.stage.caption` (replaces `t.stage.caption`), `tx.card.closing.volume`, `tx.card.closing.unpriced`, `tx.closing.all`.
Hide amounts: `tx.hide.on`, `tx.hide.off`, `tx.hide.hint`, `tx.hide.sr`.

Max lengths that matter at 360 px: deadline word ≤ 24 characters (it never wraps); state chips ≤ 10 each (three on one line); strip tile label ≤ 2 lines at 11 px; quick-action button ≤ 12 characters (two share one 390 px row).

---

## 10. Decisions I made (each reversible, one rule or constant)

1. **Stage is derived, not stored**; the four legacy status words map at read time (§1.4) and `status` keeps being written with the derived key, so nothing migrates and nothing old breaks.
2. **Conditions live on the deal row** (`conditions_json`, recommended; Tech may use a child table), 7 Ontario types, due date optional; an undated condition never alerts.
3. **"Firm offer, no conditions" is an explicit switch**; the firm date sets itself when the last condition clears and is editable (`firm_date_manual`).
4. **"Lawyer docs sent" stops being a stage** and becomes a checkbox in the Closing section; legacy `lawyer` rows read as Firm + ticked.
5. **Side is required** (one chip) because it decides the what-to-do wording on Today.
6. **Quick actions are a strip under Conditional rows** (next due condition: Fulfilled / Waived) and a single "Closed" on Firm rows on or after closing day, each with the 8 s Undo toast reused from phase J; inside the sheet, condition states save with Save.
7. **Condition rows sit at ranks 2.5 (overdue / due today, red) and 3.5 (1–3 days, amber)**; closings keep rank 3; overdue rows stay until resolved.
8. **Strip = 7 tiles, 4 + 3 on phone**, one row on desktop; all tiles tappable.
9. **Hide amounts defaults to hidden**, lives in `localStorage`, and hidden means not rendered; the sheet keeps a collapsed money disclosure.
10. **No bottom-tab change**; the page sits first under Business. The phase D All-closings sheet is retired in favour of the page.

## 11. Questions only Narges or Roozbeh can answer (via Rome)

- **N1 (Narges).** The condition list: financing, inspection, status certificate, sale of your buyer's home, insurance, lawyer review, other. Anything you use often that is missing (appraisal, well/septic for rural, a lender's "firm commitment")? And do you track a condition by its date only, or by the time of day too (6 pm vs 11:59 pm)? The spec assumes **date only**.
- **N2 (Narges).** On your **seller-side** deals, do you want the buyer's conditions tracked the same way (you are waiting for their waiver), with the sub-line telling you to chase the buyer's agent? The spec assumes yes.
- **R1 (Roozbeh).** The commission field: is it her gross side (e.g. 2.5 % of the price) **before** the brokerage split, or her net? Phase N adds these up as "GCI", so the label and the hint depend on it. The spec labels it "Your commission · before the brokerage split". Related, same decision: should the strip's "Closed this year" tile switch from inquiries filed Closed to **deals closed this year** once L is live (my recommendation: yes; the strip now ends in deals).

## 12. For other disciplines (via Rome)

- **Content:** the §9 keys; the 14 what-to-do lines; the "Firm offer" switch wording; the overdue title; the hide-amounts hint; whether "Transactions" alone is acceptable as the phone top-bar title.
- **Design:** the condition card inside the sheet; the 4 + 3 strip at 360 / 390; the red clock icon next to "due today"; the switch + label treatment in the Today header (it must not look like a period button).
- **Tech:** everything in §1.5 and §3.5; `CL_NEEDS_DAYS` reused for conditions; fractional ranks 2.5 / 3.5; `localStorage` key `oih_admin_hide_amounts` with the hidden default; retire `cl-all`; remove-order guard in the patch script (L refuses to come off while N or M are applied, and D refuses while L is applied).
- **QA:** 0 overflow at 360 / 375 / 390 with amounts shown and hidden; the sheet with the keyboard open on iOS; legacy rows of all four status words opening and saving without a changed stage; Undo within 8 s and the 60 s server cut-off; the deep link highlighting the right condition; `localStorage` blocked → hidden.
