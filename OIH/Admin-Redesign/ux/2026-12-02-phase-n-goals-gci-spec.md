# OIH admin redesign, round 2: UX spec for phase N, Goals & GCI

_UI/UX, 2026-12-02. Approved by Roozbeh 2026-12-02 as phase N of round 2. Source of truth above this file: `OIH/Admin-Redesign/PLAN.md` (round-2 entry) and `_team/reports/2026-12-02-oih-admin-remaining-plan.md` §3 Phase N. Builds on phase L (live f95f91f9): `ux/2026-12-02-phase-l-transactions-spec.md`, `qa/2026-12-02-phase-l-qa.md`, `_checks/patch_admin_redesign_l_transactions.py`. Brand: OIH kit only (white, #1D1D1F, #6E6E73, #F5F5F7, hairlines #D2D2D7 / #EBEBED, Inter, 980 px pills). Phone first: 390 / 375 / 360 px, then 1280. Every visible string is a **copy slot** (keys in §9); quoted words are placeholders for Content._

Wireframes: `OIH/Admin-Redesign/ux/2026-12-02-phase-n-wireframes.html` (views `#today`, `#card-states`, `#page-phone`, `#sheet` at 390; `#today-desk`, `#page-desk` at 1280; no hash = all six, annotated). PNGs next to it: `phase-n-today-390.png`, `phase-n-card-states-390.png`, `phase-n-page-390.png`, `phase-n-sheet-390.png`, `phase-n-today-1280.png`, `phase-n-page-1280.png`. Structure only; Design owns the final look.

**Decided before this spec (not reopened):** commission = Narges's gross side before the brokerage split; a typed amount wins over percent × price (L's `txCalc`); GCI counts only deals that meet L's one closed-this-year rule (outcome `closed` AND `close_date` in the calendar year, Ottawa); Hide amounts masks every money figure (not rendered); no Team view.

---

## 0. What I looked at (honest scope)

| Checked | How | Result |
|---|---|---|
| Phase L code | `worker.js`: `txBuildToday` (~9542), `txLoad`, `txCalc` / `txMoneyLine` / `txCompact` (~9964), `txHidden` / `txHideHtml` (~9901), `txOpenSheet(row, condId)` (~10394), `TX_HIDE_KEY` / `TX_HIDE_DEFAULT` (~9881) | Everything N needs exists: per-deal commission (`txCalc` returns null when neither amount nor pct × price), the derived `stage`, the hide switch and its default, the sheet with its money disclosure. |
| Today layout | `tdPageHtml` (~8509), `tdCardsHtml` (~8375), CSS `.td-kpis` (~40512, phone 2 columns at ~40579) | Order: header → `.td-kpis` (up to 7 tiles; desktop one row of `--td-n`, phone 2 columns) → Needs you + Schedule → strip → panels. |
| app_state | `CREATE TABLE IF NOT EXISTS app_state (key, value, expires_at, updated_at)` (~2558), used everywhere for D1 settings | Goal storage fits here; no new table needed. |
| Narges's mockup | `F4-Main-today-solo.dc.html`, `F4-today-phone-for-narges.png` (the phone Today she approved) | Desktop KPI row starts with a dark "GCI this year · $[YTD] · bar · 62% of $[GOAL] goal · on pace" tile; teal bar `#5EEAD4` is not OIH kit (I use white on #1D1D1F). Her approved phone Today has no GCI card; 2 × 2 tiles first. Sidebar Business: Listings & Showings, Transactions & Conditions, Sold Listings, **Goals & GCI**. |
| Wireframes | Built in HTML, opened in the browser pane (`document.visibilityState` "visible") at 390 × 844, 360 × 780 and 1280 × 900; PNGs from headless Chrome | `scrollWidth` = viewport at 390 and 360 on all four phone views; 0 elements past the right edge; no new button under 44 px (the only short one is the top bar's "Ask HAIPA" copy of the live chrome). Nothing wraps that must not (pace word, deadline words, month values). |
| Not done | — | No live admin session; no real data (L's live table was empty at QA time). Real-phone check and dark mode: n/a (the admin has no dark theme). |

---

## 1. Data and storage

### 1.1 The goal

- **One number per calendar year**: Narges's yearly GCI goal in whole dollars, gross before the split (same basis as the commission field).
- **Storage: D1 `app_state`**, key `oih_gci_goal:{YYYY}`, value JSON `{"amount":180000,"updatedAt":1764690000000}`, `expires_at` NULL. Never KV. One row per year; no new table (a goal is a setting, not a record, and there will be one row a year).
- Write: `INSERT … ON CONFLICT(key) DO UPDATE` (the existing pattern). Clear: `DELETE` the key. Every write clears the Today D1 cache (as L's writes do).
- Validation (server and sheet): integer 1,000–9,999,999; year 2020 to current year + 1.

### 1.2 Which years can be set or edited

| Year | Goal | Numbers |
|---|---|---|
| Current year | set / edit / remove | live |
| Past years | **editable** (a past goal can be set or fixed, e.g. to compare); the page says "Final" instead of a pace word | derived, read-only (they come from the deals; change a deal to change them) |
| Next year | settable **from December 1** (Ottawa) only, so she can plan before New Year | firm deals already closing next year show as Expected |
| Further years | no | — |

Reason past years stay editable: the goal never changes a deal or a past number; blocking edits would only stop her from correcting a typo. There is nothing to protect.

### 1.3 Quarter split: not built (recommendation)

No per-quarter goals. Reasons: (1) commissions arrive in lumps by closing date, so quarterly targets are noise for a solo agent with ~10 deals a year; (2) the pace rule (§2.3) already answers "am I where I should be by now"; (3) it would add four fields and a validation rule (quarters must sum to the year) to a 1.5–2 day phase. If wanted later, the value JSON can take a `quarters:[…]` field without a migration.

### 1.4 What counts (per year Y, all Ottawa calendar dates)

Using phase L rows (`removed_at IS NULL`) and `gci(row) = txCalc(row)` (typed amount, else pct × price, else null):

| Bucket | Rule | Used for |
|---|---|---|
| **Closed** (= GCI) | `outcome = 'closed'` AND `close_date` year = Y | the big number, % of goal, month bars (solid), closed list |
| **Expected** | stage `firm`, `outcome` null, `close_date` year = Y (including a closing date already past but not marked closed) | "Expected by Dec 31" = Closed + Expected; month bars (hatched); firm list |
| **Possible** | stage `conditional`, `outcome` null, `close_date` year = Y | shown **separately** as "+$X possible"; never added to Expected |
| Excluded | `fell_through`, removed rows, other years | — |

**Conditional deals do not count in the projection** (recommendation): they can still fall through, and a projection that includes them would read as money she has. They are shown beside it, labelled "Possible", so she still sees them.

`side = both`: the commission field is already her whole gross for the deal; no doubling.

### 1.5 Deals with no commission (the number is never silently low)

A deal in any bucket with `gci(row) = null` is **missing**. Two reasons, two words:
- `missing = 'commission'`: no amount and no percent → word "No commission".
- `missing = 'price'`: a percent but no sale price → word "Needs the sale price".

Missing deals count in the deal counts but add $0. Wherever a total shows, its missing count shows next to it:
- Today card: a line "{k} closed deal(s) has/have no commission yet" (icon + words) when k ≥ 1 for **Closed**.
- Page: an amber note at the top (k closed missing) with one button (§4.4), the row word in each list, and on the Expected stat "· {k} without commission" when k ≥ 1 there.

### 1.6 API (admin only, same guard as L: 401 before any D1 read; D1 only)

| Call | Answer / body |
|---|---|
| `GET /api/admin/gci?year=YYYY` (default current) | `{ ok, year, today, current: bool, past: bool, goal: number|null, goalUpdatedAt, prevYear: {year, closed} \| null, yearShare: 0–1, closed: {total, count, missing}, expected: {total, count, missing}, possible: {total, count, missing}, months: [{m:1..12, closed, closedCount, expected, expectedCount}], deals: {closed:[row], expected:[row], possible:[row]}, years: [min..max] }`. `row` = L's row shape plus `gci` (number or null) and `missing` (`'commission'`, `'price'` or null). `years` = every year that has a goal or a closed deal, plus the current year, plus next year from Dec 1. |
| `POST /api/admin/gci {action:"goal", year, amount}` | sets or replaces; `amount: null` removes. Answer `{ok, goal}`. 400 on bad year / amount. |
| Today payload (`txLoad` → `txBuildToday`) | adds `gci: { year, goal, closed, closedCount, missingClosed, yearShare, pace, prevYear }` (one extra `SELECT value FROM app_state WHERE key IN (?, ?)` for this year and last year). |

Like L, the server always returns the numbers (admin session); Hide amounts is client-side.

---

## 2. Numbers and rules

### 2.1 GCI to date
`closed.total` = Σ `gci` over Closed. Formatted `$148,250` (whole dollars, `tdMoney`), never compact on the card or page hero.

### 2.2 Percent of goal
`pct = round(closed.total / goal × 100)`. Can exceed 100 ("112% of goal"); the bar fill caps at 100 %. No goal → no percent, no bar.

### 2.3 Pace rule
- `yearShare` = Ottawa day-of-year ÷ days in the year (Dec 2, 2026 = 336/365 = 92 %). Past years = 1. Next year = 0.
- `diff = pct − yearShare × 100` in **percentage points of the goal**.
- Band **±5 points** (`GCI_PACE_BAND_PTS = 5`, one constant):

| diff | Word (copy slot) | Icon | Tone on white | Tone on the dark card |
|---|---|---|---|---|
| ≥ +5 | `gci.pace.ahead` "Ahead of pace" | arrow up | ink #1D1D1F | white |
| −5 … +5 | `gci.pace.on` "On pace" | arrow right | ink | white |
| ≤ −5 | `gci.pace.behind` "Behind pace" | arrow down | amber #8A6100, semibold | white (no amber on dark: it fails contrast, and the word carries it) |

Why points, not a ratio: a ratio swings wildly in January (one $15k deal against a 2 % expected share reads "800 % of pace"); points stay calm early and fair late (5 points of a $180k goal = $9k, about half a deal). Never red: being behind is not an emergency to act on today.

- **No pace word** when: no goal; 0 closed deals recorded for the year (state D; "Behind pace" would blame her for data she hasn't entered); past year (replaced by `gci.final` "Final: {pct}% of goal" / `gci.final.reached` "Goal reached"); next year.
- Page only, amounts shown: the gap in dollars, `gci.pace.gap_behind` "${gap} behind where {share}% of the year puts you" / `gci.pace.gap_ahead` "${gap} ahead …", `gap = |closed.total − goal × yearShare|`, rounded to the dollar. Hidden: no gap line.

### 2.4 Projected year-end
`Expected by Dec 31` = `closed.total + expected.total`, with `pct` of goal, and sub-line "with {n} firm deal(s)". `Possible` = `+possible.total`, "{n} conditional deal(s)". Page only (the Today card stays three lines, as in the mockup). Past year: neither shows.

### 2.5 Month bars
Per closing month of year Y: `closed` (solid ink) and `expected` (hatched, outlined) side by side in one track. Bars scale to the largest month total (`closed + expected`). Value at the right = closed + expected, with " expected" in screen-reader text when the month has only expected, "{closed} closed, {expected} expected" when both. A zero month shows "–" in light slate. The current month's label is bold. Hidden amounts: values become deal counts ("2 deals") and bars scale by **count**, so relative dollar sizes do not leak.

---

## 3. Today: the GCI card

### 3.1 Where
- **Phone and desktop: first thing under the header, full width, before `.td-kpis`** — its own `<section class="gc-card">`, not a tile in the KPI grid.
- Phone (≤ 860): stacked card, ≈ 150 px tall at 390. The live 2-column tiles stay exactly as Narges approved them, just below.
- Desktop: the same markup laid out as a 3-area banner (number left · bar and words middle · link right), ≈ 92 px tall, across the 980 px column. Reason it is not an 8th tile like the mockup: with 7 live tiles, an extra span-2 tile shrinks every tile to ~100 px and wraps their labels; the banner keeps the tile row byte-for-byte and still puts GCI first and dark, which is what the mockup asks for.
- Rendered by a new `gcCardHtml(d)` called at the top of `tdCardsHtml` output (one marker block, `ADMIN-REDESIGN-N`). Dropped (no card) when `d.gci` is missing or `ok:false` (PLAN 2.3 "only cards with data").

### 3.2 Anatomy
```
┌──────────────────────────────────────────────┐  bg #1D1D1F, white text, 14 px radius
│ GCI this year                  Goals & GCI ↗ │  h2 13 px 78 % white · td-link style, white, 44 px
│ $148,250                                     │  28 px semibold tabular (26 px ≤ 380 px)
│ ████████████████████████████░░░░|░░          │  8 px bar: fill white, track #3A3A3C, tick = year share
│ 82% of $180,000 goal · ↓ Behind pace         │  13 px; pace word white semibold + icon
│ ⓘ 1 closed deal has no commission yet        │  only when k ≥ 1
└──────────────────────────────────────────────┘
```
The card is **not** one big button: "Goals & GCI" (`gci.card.link`) is the way in, like every other Today card link, and the card can contain its own CTA (state C) without nesting buttons.

### 3.3 States

| State | Number | Bar | Sub-line | Extra |
|---|---|---|---|---|
| **A · Goal set, amounts shown** | `$148,250` | yes + tick | `gci.card.of_goal` "{pct}% of ${goal} goal" · pace word | missing line if k ≥ 1 |
| **B · Amounts hidden** (default on a new device) | `gci.card.pct_big` "82%" + small "of goal" | yes + tick | `gci.card.deals` "{n} deals closed" · pace word | missing line (no money in it) |
| B′ · Hidden, no goal | `gci.card.deals_big` "8 deals closed" | no | — | CTA as C |
| **C · No goal this year** (first run) | `$148,250` (hidden: "8 deals closed") | no | `gci.card.deals_year` "{n} deals closed in {year}" | white pill `gci.card.set` "Set a yearly goal" (44 px) → goal sheet. No "Not now": the pill never pops up or nags, it is just there until a goal exists. |
| **D · Goal set, 0 closed deals** | `$0` (hidden: "0%") | empty track + tick | `gci.card.none` "No closed deals in {year} yet" | link `gci.card.add_deal` "Add a closed deal in Transactions" → Transactions page. No pace word (§2.3). |
| **E · January rollover** (Jan 1–31) | new year's numbers (usually `$0`) | if goal | as C or D | quiet line `gci.card.last_year` "{prev} finished at ${total} · {pct}% of goal" (hidden: "{prev} finished at {pct}% of goal"; no goal last year: "{prev}: {n} deals closed"); CTA `gci.card.set_year` "Set your {year} goal" when no goal. From Feb 1 the quiet line goes. A deal entered late with a Dec closing date still counts in the old year (closing date decides). |
| Loading | the whole Today page has one loading state (`td-loading`); no separate skeleton | | | |
| Error / no D1 | card not rendered | | | |

### 3.4 Hide amounts on Today
Uses `txHidden()` (L). Hidden = no `$` node in the card (no goal amount, no total, no gap). Non-money stays: percent, deal counts, pace word, missing count. Reason for percent rather than a deal count when a goal exists: it is the one figure that answers "how am I doing" without saying how much she earns; a client seeing "82% of goal" learns nothing about money. Flipping the switch re-renders the card (L's `txSetHidden` already calls the re-render).

---

## 4. The Goals & GCI page

### 4.1 Where
- Sidebar **Business** group, after Transactions and Sold Listings: `['s.head.business', ['transactions', 'soldListings', 'goals']]` (Listings & Showings is added before them by phase M). Panel id `goals`, label `gci.nav` "Goals & GCI", phone top-bar title the same (fits at 360 beside menu and HAIPA; measured in the wireframe).
- No bottom-tab change. Reached from the drawer, the Today card link, and the goal sheet's Save (stays where it was opened).

### 4.2 Header (phone, top to bottom; desktop one row, title left, controls right)
1. `<h1>` "Goals & GCI" + sub `gci.page.sub` "Your yearly income target and how close you are."
2. **Year switcher** `gc-yr`: `‹` (44 × 44, `aria-label` "Previous year, 2025") · `<output aria-live="polite">2026</output>` · `›`. Buttons disabled (not hidden) at the ends of `years`. Changing year refetches `?year=`; the URL/panel state keeps `gciYear` for the session only.
3. **Edit goal** ghost pill (44 px) `gci.page.edit` / `gci.page.set` "Set goal" when none → goal sheet for the shown year. Next to the switcher on one row at 390 (`grid-template-columns:1fr auto`).
4. **Hide amounts** row: L's switch component, same key, unchanged.

### 4.3 Hero card (`td-card gc-hero`)
- Eyebrow `gci.page.eyebrow` "GCI closed in {year}".
- Big number 34 px (44 px desktop); hidden → "{pct}%" with "of goal" or, no goal, "{n} deals closed".
- Bar 10 px, fill ink, track #EBEBED, tick at `yearShare` (current year only).
- Line: "{pct}% of ${goal} goal" (hidden: "{pct}% of goal"); no goal: text button `gci.page.no_goal` "No goal for {year} · Set one".
- Line: pace word (§2.3) + slate gap words (amounts shown only). Past year: `gci.final…`.
- Two stats (fog tiles, 2 columns on phone and desktop): **Expected by Dec 31** `${total}` · "{pct}% · with {n} firm deals" (+ " · {k} without commission"); **Possible** `+${total}` · "{n} conditional deal(s)". Hidden: the stats show counts only ("2 firm deals", "1 conditional deal") with the percent for Expected. Current and next year only.

### 4.4 Missing-commission note (`gc-note`, `role="note"`)
Shown when Closed has k ≥ 1 missing. Fog-amber box (#FFF8E6, border #F2DFB0, icon #8A6100), text `gci.missing.note` "**{k} closed deal(s) has/have no commission**, so your GCI is lower than it should be." Button:
- k = 1: `gci.missing.one` "Add commission · {client}" → opens that deal's L sheet **at the money section** (§4.7).
- k ≥ 2: `gci.missing.many` "Show them" → scrolls to the first flagged row in the Closed list and focuses its "Add commission" button.
Placement: phone after the hero (the number first, then why it's low); desktop above the hero row (full width, one line). Shown for past years too (past numbers should be right as well).

### 4.5 By closing month (`td-card`, `ul.gc-months`)
12 rows `Jan … Dec`: label (34 px) · track (flex) · value (right, tabular). Phone and desktop the same single column (no sideways scroll, nothing to swipe). Legend under it: ■ Closed · ▨ Expected (firm). Rows are not interactive. Past years: closed only, no legend item for expected.

### 4.6 Deal lists (reuse L rows: `<button class="cl-row tx-row">`, tap → `txOpenSheet(row)`)
| Section | Rows | Right word (line 1) | Line 2 | Line 3 (amounts shown) | Footer |
|---|---|---|---|---|---|
| **Closed in {year} · n** | Closed bucket, `close_date` desc | "Closed {Mon D}" (slate); missing → amber icon + "No commission" / "Needs the sale price" | address · Side (missing rows add "Closed {Mon D}") | L's `txMoneyLine`-style commission only: `$22,152` or `2.5% ≈ $22,500` (no sale price here: this page is about her side) | "Total ${closed.total}" (hidden: no footer) |
| **Firm, closing in {year} · n** | Expected bucket, `close_date` asc | "Closes {Mon D}" (L's `tx.firm.closes` words; amber when ≤ 1 day; past date → "Closing date passed") | address · Side | commission | "Expected ${expected.total}" |
| **Possible: conditional · n** | Possible bucket | L's deadline word (`txWord`, e.g. amber "Financing due Dec 8") | address · Closes {Mon D} · Side | commission | slate line `gci.possible.note` "Not counted in Expected until it goes firm." |

- Missing rows on phone get a 44 px full-width ghost button under the row, `gci.missing.add` "Add commission" / `gci.missing.add_price` "Add sale price" (`aria-label` "Add commission for Client 6"), → §4.7. On desktop the commission cell reads "No commission · Add" as a text button.
- Desktop Closed list: 4 columns `client+address | closed | side | commission` (L's grid approach, `gc-colhead` header row, still a list not a table, shares the phone renderer). Shows the first 6, then `td-more` "Show {n} more" (no cap on phone; a solo agent has ~10).
- Empty sections are hidden, except Closed, which shows its empty line (§5).
- After saving a deal from this page, the page refetches (the sheet's save already returns the row; one GET is simpler and correct for the totals).

### 4.7 Opening the deal sheet at the money section (the one L change)
`txOpenSheet(row, condId, opts)` gains `opts.focus = 'money'`: the Price & commission disclosure opens **even when amounts are hidden** (she asked for it by tapping), the sheet scrolls to that section, focus goes to the commission input (or the sale-price input when `missing = 'price'`), with L's 1.2 s fog highlight (none under reduced motion). Everything else in the sheet is unchanged.

### 4.8 Desktop (≥ 861 px)
Header in one row; missing note full width; a two-column row `hero (1.55fr) | month bars (1fr)`; Closed list full width; `Firm | Possible` side by side (`td-grid2`). 980 px column as everywhere.

---

## 5. States

| Where | State | Shows |
|---|---|---|
| Page | Loading | `td-loading` card "Loading…" (`t.loading`) under the header; header controls usable. |
| Page | Error | `t.section_error` + "Try again" in place of the cards; Edit goal still works (the sheet posts on its own). |
| Page | No deals at all in L's table | Hero with `$0` / goal line, then `gci.empty.title` "No deals recorded yet." / `gci.empty.sub` "GCI adds up the commission on deals you mark closed in Transactions." / pill `gci.empty.btn` "Open Transactions". Month bars and lists hidden. |
| Page | Year has goal, 0 closed | hero `$0`, no pace word, Closed section empty line `gci.closed.empty` "No closed deals in {year}." |
| Page | No goal | hero without bar; "No goal for {year} · Set one" |
| Page | Amounts hidden | every `$` node absent (hero %, counts in stats and month rows, no line 3, no totals/footers, no gap line); missing note and words stay. |
| Page | Past year | "Final" words, no tick, no Expected/Possible, no hatched bars; goal editable via Edit goal; deal rows still open the sheet (editing a deal is L's job and is allowed). |
| Page | Next year (from Dec 1) | hero `$0` with goal or Set goal; Firm list = deals already closing next year; no pace word. |
| Today card | A–E, hidden, error | §3.3 |
| Goal sheet | Add / edit / saving / failed / remove | §6 |

---

## 6. The goal sheet

L's `.cl-sheet` pattern (full-screen on phone, centred 480 px modal on desktop), id `gc-sheet`.

```
┌ 2026 GCI goal                                ✕ ┐  gci.sheet.title "{year} GCI goal"
│ YEARLY GOAL                                    │
│ [ $  180,000                               ]   │  inputmode=numeric, 20 px semibold, thousands on blur
│ Gross commission, before the brokerage split:  │  gci.sheet.hint
│ the same number you enter on each deal.        │
│ ┌ About $15,000 a month. You've closed       ┐ │  gci.sheet.help (live, aria-live polite)
│ └ $148,250 so far in 2026.                   ┘ │
│ ( Use last year's GCI: $162,400 )              │  only if prev year closed > 0 AND amounts shown
│ Only you see this. It isn't sent to anyone.    │  t.sheet.note (existing)
│ Remove the 2026 goal                           │  edit only, slate text button, confirm
├────────────────────────────────────────────────┤
│ (     Save     )  ( Cancel )                   │  sticky
└────────────────────────────────────────────────┘
```

Rules: one field, required to Save (empty Save = `gci.sheet.err.empty` "Enter a goal, or use Remove."); digits only, 1,000–9,999,999 (`gci.sheet.err.range`); help line recomputes on input (`goal / 12`, rounded to $100; "closed so far" only for the current year). **The goal is shown in the field even when amounts are hidden**: opening the sheet is a deliberate act, and a masked input she cannot read would be worse. Remove asks `gci.sheet.remove_confirm` "Remove your {year} goal? Your deals stay as they are." Save → toast `gci.sheet.saved` "Goal saved." (L's toast), card and page re-render. Dirty-check on close as L. Focus: title on open, back to the opener on close; Escape closes.

---

## 7. Accessibility

- **Bars:** the progress bar is `role="img"` with `aria-label` "{pct}% of your ${goal} goal. {share}% of the year has gone by." (hidden: "{pct}% of your goal. …"). The same facts are visible as text right under it, so the label is a summary, not the only source. (Not `role="progressbar"`: this is not a task in progress, and screen readers announce progressbars as loading.)
- **Pace:** always a word plus an arrow icon (`aria-hidden`); amber on white only beside the word "Behind pace"; contrast #8A6100 on white 5.9:1; white 78 % on #1D1D1F ≥ 9:1.
- **Month bars:** a `<ul>`; each `<li>` reads "Mar $16,248" from visible text; tracks `aria-hidden`; "expected" added as visually hidden text where a value is expected rather than closed. The card heading names it ("By closing month").
- **Year switcher:** `role="group" aria-label="Year"`, buttons with full labels, `<output aria-live="polite">` announces the new year; disabled ends use `disabled`.
- **Lists:** L's row semantics (button with its visible text as name); the missing-commission button after its row in DOM order; unique `aria-label`s.
- **Note:** `role="note"`; its button is a real `<button>`.
- **Headings:** page `<h1>`, each card `<h2>`; the Today card `<section aria-labelledby>`.
- **Touch:** every control ≥ 44 px (switcher arrows 44, pills 44, add buttons 44, card link 44 tall). Inputs 16 px+ (goal input 20 px). 0 horizontal overflow at 360/375/390 (wireframe measured at 360 and 390).
- **Motion:** none new beyond L's highlight; bar fills do not animate (`prefers-reduced-motion` moot).

---

## 8. Effort (plan: 1.5–2 developer-days)

| Piece | Days |
|---|---|
| Server: goal in `app_state`, `GET/POST /api/admin/gci`, buckets + months + missing, Today `gci` block, cache clear | 0.5 |
| Today card (`gcCardHtml`, states A–E, hidden, desktop banner CSS) | 0.25 |
| Goals page (header + switcher, hero, note, month bars, three lists, desktop grid) + sidebar item | 0.6 |
| Goal sheet + `txOpenSheet(…, {focus:'money'})` | 0.25 |
| Patch script `_checks/patch_admin_redesign_n_goals.py` (A–L style, `ADMIN-REDESIGN-N` markers, L's `LATER_PHASES` already names N so L refuses removal), smoke checks, QA fixes | 0.4 |
| **Total** | **2.0** |

---

## 9. Copy slots for Content (new `gci.*` keys; L's `tx.*` / `t.*` reused where named)

Nav/page: `gci.nav`, `gci.page.sub`, `gci.page.edit`, `gci.page.set`, `gci.page.eyebrow`, `gci.page.no_goal`, `gci.year.prev_sr`, `gci.year.next_sr`, `gci.year.group_sr`.
Card: `gci.card.title` ("GCI this year"), `gci.card.link`, `gci.card.of_goal`, `gci.card.pct_big`, `gci.card.of_goal_small` ("of goal"), `gci.card.deals`, `gci.card.deals_big`, `gci.card.deals_year`, `gci.card.none`, `gci.card.add_deal`, `gci.card.set`, `gci.card.set_year`, `gci.card.last_year` (3 variants), `gci.card.missing` (one / other), `gci.bar.sr` (shown / hidden).
Pace: `gci.pace.ahead`, `gci.pace.on`, `gci.pace.behind`, `gci.pace.gap_behind`, `gci.pace.gap_ahead`, `gci.final`, `gci.final.reached`.
Stats: `gci.stat.expected`, `gci.stat.expected_sub` (+ `…_missing`), `gci.stat.possible`, `gci.stat.possible_sub`.
Missing: `gci.missing.note` (one / other), `gci.missing.one`, `gci.missing.many`, `gci.missing.add`, `gci.missing.add_price`, `gci.missing.add_sr`, `gci.row.no_commission`, `gci.row.needs_price`.
Months: `gci.months.title`, `gci.months.closed`, `gci.months.expected`, `gci.months.expected_sr`, `gci.months.deals` (hidden mode, one / other).
Lists: `gci.closed.title`, `gci.closed.empty`, `gci.closed.total`, `gci.firm.title`, `gci.firm.total`, `gci.firm.passed` ("Closing date passed"), `gci.possible.title`, `gci.possible.note`, `gci.more` ("Show {n} more").
Empty: `gci.empty.title`, `gci.empty.sub`, `gci.empty.btn`.
Sheet: `gci.sheet.title`, `gci.sheet.label`, `gci.sheet.hint`, `gci.sheet.help` (current / other year), `gci.sheet.use_last`, `gci.sheet.remove`, `gci.sheet.remove_confirm`, `gci.sheet.err.empty`, `gci.sheet.err.range`, `gci.sheet.saved`, `gci.sheet.removed`.

Lengths that matter at 360 px: pace word ≤ 14 characters (never wraps beside "82% of $180,000 goal"); card title ≤ 18; card link ≤ 14; "Add commission · {client}" button wraps to 2 lines if the name is long, which is fine; month label 3 letters.

---

## 10. Decisions I made (each reversible, one rule or constant)

1. **Goal = one number per calendar year in D1 `app_state`** (`oih_gci_goal:{YYYY}`), no new table, no per-quarter split.
2. **Past-year goals stay editable**; past numbers are derived and read "Final"; next year opens for goal setting on Dec 1.
3. **Pace in percentage points of the goal, ±5 band** (`GCI_PACE_BAND_PTS`), words Ahead / On / Behind pace with arrows; never red; no pace word with no goal, with 0 recorded deals, or for past/next years.
4. **Projection = closed + firm closing this year; conditional shown separately as "Possible"**, never added.
5. **Missing commission is always counted and named** ("No commission" / "Needs the sale price"), on the card, the page note, and each row, with a one-tap path into L's sheet opened at the money section.
6. **Today card is a full-width section before the KPI tiles on both widths** (stacked on phone, banner on desktop), not an 8th tile: the approved phone 2 × 2 and the desktop tile row stay untouched.
7. **Hidden amounts show percent of goal** (or deal count when there is no goal); month bars switch to counts and scale by count so dollar proportions don't leak; the goal sheet still shows the goal she is typing.
8. **No dismiss on the first-run prompt**: it is a quiet pill inside the card, never a pop-up.
9. **Month bars are 12 vertical rows** on every width; no chart library, no sideways scroll.
10. **L's sheet gets one option** (`focus:'money'`); nothing else in L changes.

## 11. Questions only Narges or Roozbeh can answer (via Rome)

- **Q1 (Narges).** Today is Dec 2 and the deals table was empty when L shipped, so 2026 GCI will read low until her 2026 closings are entered. Will she back-enter this year's closed deals (client, closing date, commission) in Transactions, or should 2026 start blank and the card only matter from 2027? (Spec handles both: with a goal and 0 deals it shows "No closed deals in 2026 yet" and no "Behind pace".)
- **Q2 (Narges).** Is her yearly target a **gross** number (before the brokerage split, what this adds up) or what she takes home? If she thinks in take-home, the goal she types will be too low against gross GCI; we'd either relabel the hint more loudly or add her split as one setting (small, not in this estimate).
- **Q3 (Narges).** With amounts hidden, Today still shows "82% of goal · Behind pace". Is that fine in front of a client, or should Hide amounts hide the GCI card completely?

## 12. For other disciplines (via Rome)

- **Content:** the §9 keys; the three pace words; the missing-commission note; the January "finished at" line; the sheet hint (gross, before the split).
- **Design:** the dark card on phone and its desktop banner layout; the hatched "expected" fill; the tick marker on the bar (must read as "where the year is", not a second value); the amber note box.
- **Tech:** §1.6 API and buckets; reuse `txCalc`, `txHidden`, `txOpenSheet`, `.cl-row.tx-row`, `.td-card`, `.td-more`, `.bx-switch`/`tx-hide`, `tdMoney`; Ottawa dates via L's `clTodayYmd`/zone helpers; `ADMIN-REDESIGN-N` markers; no KV; template-literal rules (no backslashes, backticks or `${` in page scripts).
- **QA:** pace boundaries (diff exactly ±5), Jan 1 / Dec 31 / Dec 1 next-year switch in Ottawa time across UTC midnight, a deal with pct but no price, a `both`-side deal, hidden mode has 0 `$` nodes on Today and the page (month rows included), 0 overflow at 360/375/390, the money-focus deep link with amounts hidden.
