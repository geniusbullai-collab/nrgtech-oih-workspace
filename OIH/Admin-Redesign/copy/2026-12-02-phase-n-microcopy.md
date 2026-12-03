# OIH admin redesign phase N: microcopy (Goals & GCI)

_Content, 2026-12-02. DRAFT for phase N (approved by Roozbeh 2026-12-02; plan in `_team/reports/2026-12-02-oih-admin-remaining-plan.md` §3). Nothing here is live. Written in parallel with the UI/UX spec; where the spec decides layout, the strings still apply and the assumption is marked._

## How Tech maps this file

- **Every key starts with `gc.`** and is final as written. Copy key and text into a `GC_T` dictionary at the top of the phase N patch script, the same way `TX_T` works in phase L. No other prefix is used in this file, so nothing collides with `t.*` or `tx.*`.
- **Key shape:** `gc.<area>.<thing>`, plain words, lower case, underscores inside a word group. Areas: `nav`, `page`, `year`, `state`, `today`, `pace`, `goals`, `month`, `list`, `missing`, `proj`, `sheet`, `val`, `toast`.
- **Hidden twins:** every string that carries money has a twin with the **same key plus `_hidden`** (for example `gc.today.amount_line` and `gc.today.amount_line_hidden`). Code rule: `txHidden() && GC_T[key + '_hidden'] !== undefined ? key + '_hidden' : key`. §5 lists every pair so QA can tick them off. A key with no `_hidden` twin carries no money and shows in both modes.
- **Plurals:** `.one` / `.other` where a count changes the wording. Never add "s" in code.
- **Tokens** in `{braces}`, listed in §0. Money tokens are formatted by code with the phase L helpers (`tdMoney`, or `txCompact` for the big Today number). No dollar figure is typed into any string.
- **Rules:** sentence case, Canadian spelling, curly apostrophes (’), middle dot ` · ` as separator, no em dashes, no backticks, no `${`. Max = characters at a typical filled value; fits one line at 390 px.

## 0. Tokens

| Token | Meaning | Money? |
|---|---|---|
| `{ytd}` | GCI closed this year (closed AND closing date in the year shown) | yes |
| `{goal}` | The yearly goal | yes |
| `{left}` | Goal minus ytd, never below zero | yes |
| `{projected}` | ytd plus commission on firm deals closing later this year | yes |
| `{firm_total}` | Commission on firm deals closing later this year | yes |
| `{amount}` | One money value in a row or a bar | yes |
| `{q_goal}` / `{q_ytd}` | Quarter goal / quarter GCI | yes |
| `{max}` | The sanity cap for the goal (see §4.3) | yes |
| `{sum}` | What the four quarters add up to | yes |
| `{pct}` | Whole-number percent of goal, no decimals, may pass 100 | no |
| `{n}`, `{k}` | Counts (weeks, deals, months) | no |
| `{year}`, `{last_year}` | Four-digit year | no |
| `{month}` / `{month_short}` | January / Jan | no |
| `{Mon D}` | Short date, Ottawa time | no |
| `{client}`, `{address}` | As in phase L rows | no |
| `{q}` | Q1 to Q4 | no |

---

## 1. Sidebar, page, year, states

| Key | Where | Text | Max |
|---|---|---|---|
| `gc.nav.label` | Sidebar item under BUSINESS | Goals & GCI | 11 |
| `gc.nav.hint` | Sidebar tooltip / grey second line where the sidebar shows one (Narges’s wording) | The yearly income target and progress toward it | 48 |
| `gc.page.title` | Page title (H1) | Goals & GCI | 11 |
| `gc.page.intro` | Grey line under the title | Your gross commission this year, before the brokerage split. Only you see this page. | 85 |
| `gc.page.edit_goal` | Header pill → goal sheet (when a goal exists) | Edit goal | 9 |
| `gc.year.this` | Year switcher, current year chip | This year | 9 |
| `gc.year.label` | Year switcher, any other year | {year} | 4 |
| `gc.year.prev_sr` | aria-label, previous-year arrow | Show {year} | 9 |
| `gc.year.next_sr` | aria-label, next-year arrow | Show {year} | 9 |
| `gc.year.past_note` | Grey line under the title when a past year is shown | {year} is over. These are its final numbers. | 44 |
| `gc.state.loading` | While the page or card loads | Loading your numbers… | 21 |
| `gc.state.error` | Page or card failed | Your numbers couldn’t load. Check your connection and try again. | 66 |
| `gc.state.retry` | Button under the error | Try again | 9 |
| `gc.state.no_goal_title` | Empty state, no goal for the year shown | No goal for {year} yet. | 23 |
| `gc.state.no_goal_sub` | Under it, grey | Set one number for the year and you’ll see how close you are, here and on Today. | 82 |
| `gc.state.no_goal_btn` | Button → goal sheet | Set a goal | 10 |
| `gc.state.no_closed_title` | Closed list empty | Nothing closed in {year} yet. | 29 |
| `gc.state.no_closed_sub` | Under it, grey | Deals count here once they close in Transactions & Conditions. | 63 |
| `gc.state.no_firm` | Expected list empty | No firm deals closing later this year. | 39 |
| `gc.state.no_possible` | Possible list empty (hide the section if UI/UX prefers) | No conditional deals right now. | 31 |

---

## 2. Today card

Dark card, as in Narges’s mockup. Line 1 title, line 2 big number, line 3 goal and pace. The big number uses `txCompact` (so "$1.2M" style above a million).

### 2.1 Lines

| Key | Where | Text | Max |
|---|---|---|---|
| `gc.today.title` | Card title | GCI this year | 13 |
| `gc.today.amount` | Big number | {ytd} | 9 |
| `gc.today.amount_hidden` | Big number while Hide amounts is on, goal set | {pct}% | 4 |
| `gc.today.amount_hidden_nogoal` | Big number while hidden, no goal | {n} closed | 9 |
| `gc.today.goal_line` | Line 3, goal set (pace word from §2.2 appended by code after " · ") | {pct}% of {goal} goal | 22 |
| `gc.today.goal_line_hidden` | Line 3 while hidden (the big number is already the percent) | of your goal | 12 |
| `gc.today.goal_reached` | Line 3 once ytd ≥ goal (replaces goal line and pace) | Goal reached · {pct}% of {goal} | 30 |
| `gc.today.goal_reached_hidden` | Same, hidden | Goal reached | 12 |
| `gc.today.nogoal_line.one` | Line 3, no goal | 1 deal closed · no goal set | 27 |
| `gc.today.nogoal_line.other` | Same | {n} deals closed · no goal set | 30 |
| `gc.today.nogoal_btn` | Small text button on the card | Set a goal | 10 |
| `gc.today.missing.one` | Extra grey line when deals have no commission entered | 1 deal without commission | 25 |
| `gc.today.missing.other` | Same | {k} deals without commission | 28 |
| `gc.today.rollover` | Extra line, Jan 1 to Jan 14, when last year had a goal | {last_year} ended at {pct}% of goal | 28 |
| `gc.today.rollover_nogoal` | Same, last year had no goal | {last_year} ended at {amount} | 24 |
| `gc.today.rollover_nogoal_hidden` | Same, hidden | {last_year} is closed. New year, new count. | 40 |
| `gc.today.newyear_btn` | Button on the card, January, no goal for the new year | Set your {year} goal | 19 |
| `gc.today.sr` | Screen-reader label for the whole card | Gross commission this year: {ytd}. {pct}% of your {goal} goal, {pace}. | 80 |
| `gc.today.sr_hidden` | Same, hidden | Gross commission this year: amount hidden. {pct}% of your goal, {pace}. | 75 |
| `gc.today.sr_nogoal` | Same, no goal | Gross commission this year: {ytd}. No goal set. | 50 |
| `gc.today.sr_nogoal_hidden` | Same, hidden, no goal | Gross commission this year: amount hidden. {n} deals closed. No goal set. | 75 |

`gc.today.goal_line` with real values: "62% of $180,000 goal · on pace" (30). Narges’s mockup exactly, with the goal formatted by code.

`gc.today.amount_hidden` makes the percent the big number while amounts are hidden: the card still tells her where she stands, and nothing on it is a dollar figure. `{n} closed` covers the no-goal case.

### 2.2 Pace words

**Pick: weeks, not a percent.** Why:
1. The card already shows one percent ("62% of goal"). A second one ("8% behind") reads as either 8% of the goal or 8% of where she should be, and those differ.
2. Weeks are how she plans: "about 3 weeks behind" says how much selling time she has to make up.
3. Weeks carry no money, so the same words work with Hide amounts on.

**Math (for Tech):** `expected = goal × (day of year ÷ days in year)`; `weeks = (ytd − expected) ÷ (goal ÷ 52)`, rounded to the nearest whole week. Within ±1 week = on pace. For a past year, pace is not shown (only `gc.today.goal_reached` or the plain goal line). Pace is not shown Jan 1 to Jan 14 (too early to mean anything; `gc.pace.early` shows instead).

| Key | Where | Text | Max |
|---|---|---|---|
| `gc.pace.on` | After the goal line | on pace | 7 |
| `gc.pace.ahead.one` | Same | about 1 week ahead | 18 |
| `gc.pace.ahead.other` | Same | about {n} weeks ahead | 20 |
| `gc.pace.behind.one` | Same | about 1 week behind | 19 |
| `gc.pace.behind.other` | Same | about {n} weeks behind | 21 |
| `gc.pace.early` | Same, Jan 1 to Jan 14 | year just started | 17 |

Colour cue (UI/UX): behind can use the amber dot; never red, since GCI comes in lumps and "behind" in spring is normal. The word always carries the meaning, colour never alone.

---

## 3. Goals page

### 3.1 Big numbers (top of the page)

| Key | Where | Text | Max |
|---|---|---|---|
| `gc.goals.closed_label` | Label over the first big number | Closed so far | 13 |
| `gc.goals.closed_value` | Big number | {ytd} | 9 |
| `gc.goals.goal_label` | Label | Goal | 4 |
| `gc.goals.goal_value` | Big number | {goal} | 9 |
| `gc.goals.left_label` | Label (hide once reached) | Still to go | 11 |
| `gc.goals.left_value` | Big number | {left} | 9 |
| `gc.goals.projected_label` | Label | Projected by year end | 21 |
| `gc.goals.projected_value` | Big number | {projected} | 9 |
| `gc.goals.pct_line` | Line under the progress bar, pace word appended after " · " | {pct}% of your goal | 19 |
| `gc.goals.bar_sr` | Text equivalent of the progress bar (role="img" or progressbar aria-valuetext) | {ytd} closed of a {goal} goal, {pct}%. {pace}. | 60 |
| `gc.goals.bar_sr_hidden` | Same, hidden | {pct}% of your goal closed. {pace}. | 40 |

### 3.2 Month bars

Assumption: one bar per month, January to December. While amounts are hidden the bars show deal counts instead of money, because bar heights would otherwise reveal relative amounts. UI/UX may instead hide the bars; the strings work either way.

| Key | Where | Text | Max |
|---|---|---|---|
| `gc.month.title` | Section heading | By month | 8 |
| `gc.month.title_hidden` | Same, hidden | Deals closed by month | 21 |
| `gc.month.label` | Under each bar | {month_short} | 3 |
| `gc.month.bar_sr` | aria-label on one bar | {month}: {amount} from {n} deals | 34 |
| `gc.month.bar_sr_hidden` | Same, hidden | {month}: {n} deals closed | 26 |
| `gc.month.bar_sr_zero` | A month with nothing closed (both modes) | {month}: nothing closed | 23 |
| `gc.month.summary` | Screen-reader summary before the bars (visually hidden) | Gross commission by month in {year}. Best month: {month}, {amount}. {k} months with closings. | 95 |
| `gc.month.summary_hidden` | Same, hidden | Deals closed by month in {year}. Busiest month: {month}, {n} deals. {k} months with closings. | 95 |
| `gc.month.summary_none` | Same, nothing closed yet | Nothing closed in {year} yet. | 29 |

Use `.one` forms if Tech prefers exact grammar for 1 deal: `gc.month.bar_sr.one` = "{month}: {amount} from 1 deal", `gc.month.bar_sr_hidden.one` = "{month}: 1 deal closed".

### 3.3 Lists

Three lists. **Closed** counts toward GCI. **Expected** (firm, closing later this year) feeds the projection. **Possible** (conditional) is shown for context only and is never added to any number. Rows reuse the phase L row shape: line 1 who and where, line 2 money and date.

| Key | Where | Text | Max |
|---|---|---|---|
| `gc.list.closed_title` | Heading | Closed | 6 |
| `gc.list.expected_title` | Heading | Expected | 8 |
| `gc.list.expected_sub` | Grey line under the heading | Firm deals closing later this year | 34 |
| `gc.list.possible_title` | Heading | Possible | 8 |
| `gc.list.possible_sub` | Grey line under the heading | Still conditional. Not counted in any number above. | 51 |
| `gc.list.count.one` | Count beside a heading | 1 deal | 6 |
| `gc.list.count.other` | Same | {n} deals | 9 |
| `gc.list.total` | Total beside the count | {amount} | 9 |
| `gc.list.row_title` | Row line 1 | {client} · {address} | 50 |
| `gc.list.row_title_noaddr` | Row line 1, no address | {client} | 24 |
| `gc.list.closed_sub` | Closed row line 2 | {amount} · closed {Mon D} | 26 |
| `gc.list.closed_sub_hidden` | Same, hidden | Closed {Mon D} | 14 |
| `gc.list.expected_sub_row` | Expected row line 2 | {amount} · closes {Mon D} | 26 |
| `gc.list.expected_sub_row_hidden` | Same, hidden | Closes {Mon D} | 14 |
| `gc.list.possible_sub_row` | Possible row line 2 | {amount} if it goes firm · closes {Mon D} | 42 |
| `gc.list.possible_sub_row_hidden` | Same, hidden | Conditional · closes {Mon D} | 28 |
| `gc.list.from_pct` | Tag after `{amount}` when the amount came from percent × price (no typed amount) | (from %) | 8 |
| `gc.list.row_sr` | Screen-reader label on any row | {client}, {address}, {sub}. Opens the deal. | 80 |
| `gc.list.more` | Link under a capped list | Show {n} more | 14 |

`gc.list.from_pct` is optional. It tells her which figures are estimates from a percent; if UI/UX finds it noisy, drop it.

### 3.4 Missing commission

A deal with no typed amount and no percent (or a percent but no price) is still listed, counted and named. Its row line 2 is replaced by the missing line, and the block below sits above the lists.

| Key | Where | Text | Max |
|---|---|---|---|
| `gc.missing.title.one` | Grey box title | 1 deal has no commission yet | 28 |
| `gc.missing.title.other` | Same | {k} deals have no commission yet | 32 |
| `gc.missing.sub` | Under it | They’re listed below but not in your totals. Add it so the numbers are complete. | 82 |
| `gc.missing.row_sub` | Row line 2 for such a deal (both modes) | No commission · closed {Mon D} | 30 |
| `gc.missing.row_sub_firm` | Same, expected list | No commission · closes {Mon D} | 30 |
| `gc.missing.btn` | Button on the row → opens the deal sheet at the commission field | Add commission | 14 |
| `gc.missing.btn_sr` | aria-label | Add commission for {client} | 40 |
| `gc.missing.price_only` | Row line 2 when a percent exists but no price | No sale price · closed {Mon D} | 30 |
| `gc.missing.price_btn` | Button for that row | Add price | 9 |

The missing box carries no money, so it shows unchanged when amounts are hidden. The Add commission sheet follows phase L (money fields read-only while hidden, with `t.hide.sheet_note`).

### 3.5 Projection sentence

Under the big numbers. One sentence, picked by state.

| Key | When | Text | Max |
|---|---|---|---|
| `gc.proj.goal` | Goal set, firm deals exist | If your firm deals close on time, you’ll end {year} at {projected}, {pct}% of your goal. | 88 |
| `gc.proj.goal_hidden` | Same, hidden | If your firm deals close on time, you’ll end {year} at {pct}% of your goal. | 74 |
| `gc.proj.nogoal` | No goal, firm deals exist | If your firm deals close on time, you’ll end {year} at {projected}. | 66 |
| `gc.proj.nogoal_hidden.one` | Same, hidden | 1 more firm deal closes this year. | 34 |
| `gc.proj.nogoal_hidden.other` | Same | {n} more firm deals close this year. | 36 |
| `gc.proj.none` | No firm deals ahead (both modes) | No firm deals closing later this year, so the projection is what you’ve closed. | 80 |
| `gc.proj.missing` | Add-on sentence when some firm deals have no commission (both modes) | {k} firm deals have no commission yet and aren’t included. | 58 |
| `gc.proj.missing.one` | Same, one | 1 firm deal has no commission yet and isn’t included. | 52 |

### 3.6 Quarters (only if UI/UX keeps the split)

| Key | Where | Text | Max |
|---|---|---|---|
| `gc.goals.q_title` | Section heading | By quarter | 10 |
| `gc.goals.q_row` | One row | {q} · {q_ytd} of {q_goal} | 26 |
| `gc.goals.q_row_hidden` | Same, hidden | {q} · {pct}% | 8 |
| `gc.goals.q_row_nogoal` | Quarter with no amount of its own | {q} · {q_ytd} | 14 |
| `gc.goals.q_row_nogoal_hidden` | Same, hidden | {q} · {n} closed | 14 |
| `gc.goals.q_now` | Tag on the current quarter | Now | 3 |

---

## 4. Goal sheet

Phone bottom sheet, same component as the phase L deal sheet.

### 4.1 Fields

| Key | Where | Text | Max |
|---|---|---|---|
| `gc.sheet.title_set` | Sheet title, no goal yet | Set your {year} goal | 19 |
| `gc.sheet.title_edit` | Sheet title, goal exists | Edit your {year} goal | 20 |
| `gc.sheet.goal_label` | Field label | Yearly GCI goal | 15 |
| `gc.sheet.goal_ph` | Placeholder | Dollars, no cents | 17 |
| `gc.sheet.goal_hint` | Hint under the field | Your gross commission, before the brokerage split. Same figure you enter on each deal. | 87 |
| `gc.sheet.split_toggle` | Switch label (optional section) | Split by quarter | 16 |
| `gc.sheet.split_hint` | Hint under it | Off: the goal is spread evenly over the year. On: set your own amount for each quarter. | 88 |
| `gc.sheet.q1` | Field label | Q1 · Jan to Mar | 15 |
| `gc.sheet.q2` | Field label | Q2 · Apr to Jun | 15 |
| `gc.sheet.q3` | Field label | Q3 · Jul to Sep | 15 |
| `gc.sheet.q4` | Field label | Q4 · Oct to Dec | 15 |
| `gc.sheet.split_even` | Text button, fills four equal quarters | Split evenly | 12 |
| `gc.sheet.split_sum` | Live grey line under the quarters | Quarters add up to {sum} | 25 |
| `gc.sheet.save` | Primary button | Save | 4 |
| `gc.sheet.cancel` | Secondary button | Cancel | 6 |
| `gc.sheet.remove` | Text button, goal exists | Remove goal | 11 |
| `gc.sheet.remove_confirm` | Confirm line | Remove your {year} goal? Your closed deals stay. | 46 |
| `gc.sheet.remove_yes` | Confirm button | Remove | 6 |
| `gc.sheet.remove_no` | Cancel button | Keep it | 7 |
| `gc.sheet.note` | Grey line at the bottom | Only you see this. Nothing here is sent to anyone. | 50 |
| `gc.sheet.past_notice` | Amber note at the top when editing a past year | {year} is over. Changing its goal only changes how that year is measured. | 72 |
| `gc.sheet.hidden_note` | Grey line under the goal field while Hide amounts is on | Hidden on this device. Turn off Hide amounts on Today to see or edit it. | 72 |

Assumption: like phase L, the goal field is read-only and masked (`t.hide.mask`) while amounts are hidden. Because Hide amounts is on by default, **setting the first goal** needs one exception: when no goal exists the field is empty and editable even while hidden (there is nothing to reveal yet), and it is masked again after Save. UI/UX confirms. `gc.sheet.hidden_note` is the line for every other case.

### 4.2 Validation (inline, under the field)

| Key | When | Text | Max |
|---|---|---|---|
| `gc.val.empty` | Save with nothing typed | Type a yearly goal, or tap Cancel. | 34 |
| `gc.val.not_number` | Letters or symbols other than $ and commas | Use numbers only, like the amount on a cheque. | 46 |
| `gc.val.zero` | Zero or negative | The goal needs to be more than zero. | 36 |
| `gc.val.cents` | Has cents (or strip them silently; Tech’s call) | Whole dollars only, no cents. | 29 |
| `gc.val.too_large` | Above `{max}` (soft check: she can still save) | That’s more than {max}. Did you add an extra zero? | 51 |
| `gc.val.too_large_yes` | Button under that line, saves as typed | Yes, save it | 12 |
| `gc.val.too_large_fix` | Second button, back to the field | Fix it | 6 |
| `gc.val.split_mismatch` | Split on, quarters don’t add up to the goal | Your quarters add up to {sum}, not {goal}. | 42 |
| `gc.val.split_fix` | Button under that line, sets the goal to the quarters’ total | Use {sum} as the goal | 22 |
| `gc.val.split_mismatch_hidden` | Same, hidden (only reachable if UI/UX lets her edit while hidden) | Your quarters don’t add up to the goal. | 39 |

**Suggested cap: `{max}` = 2,000,000 (two million).** Why: a yearly GCI goal for one agent sits well under that, so anything above it is almost always a slip (one extra zero turns 180,000 into 1,800,000, which still passes; two extra zeros, 18,000,000, gets caught). It is a soft check, not a block, so a bigger team goal can still be saved after one tap. Tech keeps the number in one constant; the string never types it.

### 4.3 Toasts

| Key | When | Text | Max |
|---|---|---|---|
| `gc.toast.saved` | Goal saved | Goal saved. | 11 |
| `gc.toast.removed` | Goal removed | Goal removed. | 13 |
| `gc.toast.error` | Save failed | Couldn’t save. Try again. | 25 |

Toasts carry no amount, on purpose (a client may see the screen).

---

## 5. Hidden-amounts twins (checklist)

Every money string and its twin. Rule: code picks `key + '_hidden'` while Hide amounts is on. Keys not in this list carry no money and show in both modes.

| Money key | Twin |
|---|---|
| `gc.today.amount` | `gc.today.amount_hidden` (goal set) or `gc.today.amount_hidden_nogoal` (no goal) |
| `gc.today.goal_line` | `gc.today.goal_line_hidden` |
| `gc.today.goal_reached` | `gc.today.goal_reached_hidden` |
| `gc.today.rollover_nogoal` | `gc.today.rollover_nogoal_hidden` |
| `gc.today.sr` | `gc.today.sr_hidden` |
| `gc.today.sr_nogoal` | `gc.today.sr_nogoal_hidden` |
| `gc.goals.closed_value`, `gc.goals.goal_value`, `gc.goals.left_value`, `gc.goals.projected_value` | `t.hide.mask` ("Hidden") with `t.hide.mask_sr` for screen readers (phase L keys, reused) |
| `gc.goals.bar_sr` | `gc.goals.bar_sr_hidden` |
| `gc.month.title` | `gc.month.title_hidden` |
| `gc.month.bar_sr` | `gc.month.bar_sr_hidden` |
| `gc.month.summary` | `gc.month.summary_hidden` |
| `gc.list.total` | not shown while hidden (the count stays) |
| `gc.list.closed_sub` | `gc.list.closed_sub_hidden` |
| `gc.list.expected_sub_row` | `gc.list.expected_sub_row_hidden` |
| `gc.list.possible_sub_row` | `gc.list.possible_sub_row_hidden` |
| `gc.list.from_pct` | not shown while hidden |
| `gc.proj.goal` | `gc.proj.goal_hidden` |
| `gc.proj.nogoal` | `gc.proj.nogoal_hidden.one` / `.other` |
| `gc.goals.q_row` | `gc.goals.q_row_hidden` |
| `gc.goals.q_row_nogoal` | `gc.goals.q_row_nogoal_hidden` |
| `gc.sheet.split_sum` | not shown while hidden |
| `gc.val.too_large` | none needed: only reachable while typing, and the field is editable only when amounts show (or on the first goal, where she is typing the number herself) |
| `gc.val.split_mismatch` | `gc.val.split_mismatch_hidden` |
| `gc.val.split_fix` | not shown while hidden |

Hide amounts never masks percents, counts, dates, months, client names or addresses. Percent of goal is safe to show: without the goal figure it reveals no dollar amount.

---

## 6. Note for Narges (for Lux)

Goals & GCI shows how much commission you’ve earned this year, before the brokerage split, against one yearly goal you set yourself.
It adds up every deal you marked closed this year in Transactions & Conditions, and shows whether you’re ahead, on pace or behind, counted in weeks.
Firm deals closing later this year show as Expected, so you can see where the year should end; any deal missing its commission is named with an Add commission button.
Amounts stay hidden until you turn off Hide amounts, so you can open it with a client nearby; the percent still shows.

---

## 7. Questions for Narges (up to 3)

1. **The word on the card.** Your mockup says "GCI this year". Keep "GCI", or would you rather read "Commission this year"? (The page is called Goals & GCI either way.)
2. **Pace in weeks.** Is "about 3 weeks behind" a useful way to see it, or would you rather see a percent, like "8% behind pace"?
3. **Goal by quarter.** Do you plan your year by quarter (for example a slower Q1), or is one yearly number enough? If one number is enough we leave the quarter split out.
