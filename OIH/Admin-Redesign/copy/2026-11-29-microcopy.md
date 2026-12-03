# OIH admin redesign: microcopy, phase A and the Today page

_Content, 2026-11-29. DRAFT for the OIH admin redesign pack (PLAN.md). Nothing here is live. Tech copies these strings into the dictionary at the top of each phase's patch script; keys below match one-to-one._

## How to use this file

- **Placeholders** are in `{braces}`. Where a count changes the wording, both forms are given (`.one` / `.other`). Never build a plural by adding "s" in code.
- **Apostrophes are curly (’)** in every string on purpose. The live admin already does this ("client’s"), and it keeps quotes out of the single-quoted strings inside worker.js page scripts (template-literal gotcha). Tech: copy them as-is, do not "fix" them to straight quotes.
- **No em dashes.** Separators are the middle dot ` · `, as in the live admin. No backticks, no `${` anywhere.
- **Marks:** MLS® always with ®. REALTOR® with ® where used.
- **Dates and times:** Ottawa time. Long date `Monday, November 24`; short date `Nov 27`; time `10:00` / `1:30` (12-hour, no am/pm on the Today schedule, as in the approved preview; desktop may add `am`/`pm`).
- **Ages** (`{age}`): `just now` (under 1 min), `{n} min`, `{n} h`, `1 day`, `{n} days`, `{n} weeks` (14 days and up). Example: "Oldest 2 days".
- **Max length** is characters including placeholders filled at a typical value. It is the limit at which the string still fits one line at 360 px in the planned component; longer data truncates with "…", never wraps the button.
- **Tone colours** (red / amber / grey dots, amber text) are Design's. Every coloured item already carries a word, so colour is never the only cue.

VOW wording follows what is live on /vow-access and the /search sign-in prompt: "free account", "Sign in or create an account", "Sold prices are available to clients with a free account", "Sold prices need a password set within the last 90 days".

---

## Part 1. Phase A: CMA comparable links

### 1.1 Admin: Edit & Regenerate, Comparable Sales table (used and rejected rows)

| Key | Where | Text | Max |
|---|---|---|---|
| `a.admin.comp_link_title` | Tooltip (`title`) on the address link, desktop | Open this listing on ottawaidealhomes.ca | 45 |
| `a.admin.comp_link_sr` | Visually hidden text after the address, for screen readers | (opens the listing in a new tab) | 35 |
| `a.admin.comp_mls` | Small grey line under the address | MLS® {listingId} | 20 |
| `a.admin.agent_supplied` | Badge beside an agent-supplied address (plain text, no link). Keeps the live lowercase label. | agent-supplied | 15 |
| `a.admin.agent_supplied_title` | Tooltip on that badge | You added this sale. It has no MLS® listing to link to. | 60 |
| `a.admin.no_link` | Small grey line under an address whose listing can’t be found (older record with no mlsId, lookup failed) | No listing page found | 22 |
| `a.admin.table_hint_add` | Appended to the live hint above the table ("Ticked sales are used in the estimate. …") | Tap an address to open its listing. | 40 |

### 1.2 CMA PDF, client report page, comparison report

| Key | Where | Text | Max |
|---|---|---|---|
| `a.report.comp_mls` | Beside or under each comp address (print fallback when a viewer ignores links) | MLS® {listingId} | 20 |
| `a.report.table_note` | One line under the comps table: PDF, report page, comparison report | Each address opens that home on ottawaidealhomes.ca. Sold prices show once you’re signed in to your free account. | 115 |
| `a.report.table_note_short` | Same note where the page is narrow (phone report page) | Tap an address to see that home. Sold prices need your free account. | 75 |
| `a.report.agent_supplied` | Label beside an agent-supplied sale in client-facing tables | Added by Narges | 16 |
| `a.report.agent_supplied_note` | Appended to `a.report.table_note` only when the table has an agent-supplied sale | Sales marked “Added by Narges” come from her own records and have no listing page. | 85 |
| `a.report.link_sr` | Screen-reader suffix on report-page links (HTML only, not PDF) | (opens on ottawaidealhomes.ca) | 32 |

### 1.3 Listing page for a sold (Closed) listing, signed out

Shown in the `/search?mlsId=` listing view in place of the record (recommended reading of decision 1: the whole record waits behind sign-in). Both buttons go to /vow-access with `redirect` set to this same listing.

| Key | Where | Text | Max |
|---|---|---|---|
| `a.gate.eyebrow` | Small caps line above the title | SOLD LISTING | 14 |
| `a.gate.title` | Card title | Sign in to see this sale | 28 |
| `a.gate.body` | One sentence, why | Sold prices are available to clients with a free account. It takes a minute and it is free. | 95 |
| `a.gate.btn_primary` | Primary pill (#1D1D1F) → /vow-access?redirect=… (sign-in tab) | Sign in | 10 |
| `a.gate.btn_secondary` | Secondary pill (outline) → /vow-access?redirect=… (create tab) | Create a free account | 22 |
| `a.gate.return_note` | Small grey line under the buttons | You’ll come right back to this home. | 40 |
| `a.gate.expired_title` | Signed in, but the 90-day password rule has lapsed | Refresh your password to see this sale | 40 |
| `a.gate.expired_body` | Same state, one sentence (live wording) | Sold prices need a password set within the last 90 days. | 60 |
| `a.gate.expired_btn` | Primary pill → /vow-access?expired=1&redirect=… | Refresh password | 18 |
| `a.gate.facts_only_price` | ONLY if decision 1 flips to "facts without price": the price slot on the record | Sold price: sign in to see it | 30 |
| `a.gate.facts_only_link` | Same alternative: link under the facts | Sign in or create an account | 30 |

Note for the signed-in and admin-session states: no new copy. The record shows as it does today, with the sold price and date.

### 1.4 Listing no longer in the MLS® feed

| Key | Where | Text | Max |
|---|---|---|---|
| `a.gone.title` | Listing view title, any visitor | No longer available in the MLS® feed | 40 |
| `a.gone.body` | One sentence under it | This listing has left the MLS® feed, so its details can’t be shown here anymore. | 85 |
| `a.gone.body_with_id` | Same, when the link carried the MLS® number | MLS® {listingId} has left the feed, so its details can’t be shown here anymore. | 85 |
| `a.gone.btn` | Pill → /search | Search homes for sale | 22 |
| `a.gone.admin_hint` | Extra grey line, admin session only | The PDF still lists its address and MLS® number. | 52 |

### 1.5 Admin Documents card (B5): OIH CMA entries

| Key | Where | Text | Max |
|---|---|---|---|
| `a.docs.count.one` | Collapsed toggle under a CMA entry | 1 comparable | 14 |
| `a.docs.count.other` | Same | {n} comparables | 16 |
| `a.docs.hide` | Toggle when expanded | Hide comparables | 18 |
| `a.docs.row` | Each expanded row (admin only, so the sold price may show) | {address} · sold {price} · {Mon YYYY} | 60 |
| `a.docs.row_mls` | Grey line under the row | MLS® {listingId} | 20 |
| `a.docs.row_agent` | Row that is agent-supplied (no link) | {address} · agent-supplied | 50 |
| `a.docs.older` | Entry from an older report that stored no comps | Comparables not stored for this older report. | 48 |

---

## Part 2. Today page (phases B to G)

### 2.1 Top of the page

| Key | Where | Text | Max |
|---|---|---|---|
| `t.greet.morning` | H1, 5:00–11:59 Ottawa time | Good morning, {firstName} | 28 |
| `t.greet.afternoon` | H1, 12:00–16:59 | Good afternoon, {firstName} | 28 |
| `t.greet.evening` | H1, 17:00–4:59 | Good evening, {firstName} | 28 |
| `t.greet.noname` | H1 if the admin name is missing | Good morning | 16 |
| `t.date` | Line under H1 | {Weekday, Month D} | 22 |
| `t.need.one` | After the date, bold | 1 thing needs you | 20 |
| `t.need.other` | Same | {n} things need you | 22 |
| `t.need.zero` | Same, nothing ranked | Nothing needs you right now | 30 |
| `t.period.label` | Visually hidden label on the period control | Period for the numbers | 25 |
| `t.period.7d` | Period option | 7 days | 8 |
| `t.period.30d` | Period option | 30 days | 8 |
| `t.period.year` | Period option | This year | 10 |
| `t.sample` | Tag, previews only (never in the live build) | SAMPLE DATA | 12 |
| `t.loading` | While the page loads | Loading your day… | 20 |
| `t.error` | Whole page failed | Today couldn’t load. Check your connection and try again. | 60 |
| `t.retry` | Button under `t.error` and section errors | Try again | 10 |
| `t.section_error` | Any one section failed, others fine | This part couldn’t load. | 26 |
| `t.updated` | Small grey line at the bottom | Updated {time} | 16 |

### 2.2 Number cards

`{period}` is `7 days`, `30 days` or `this year` (lowercase when it follows a dot).

| Key | Where | Text | Max |
|---|---|---|---|
| `t.card.new.title` | Card label | New inquiries · {period} | 26 |
| `t.card.new.sub.other` | Sub-line, red-dot tone | {n} not replied yet | 22 |
| `t.card.new.sub.zero` | Sub-line | All replied | 14 |
| `t.card.new.sr` | Screen-reader label for the whole card | New inquiries in the last {period}: {n}. {m} not replied yet. | 70 |
| `t.card.wait.title` | Card label | Waiting on you | 16 |
| `t.card.wait.sub` | Sub-line | Oldest {age} | 18 |
| `t.card.wait.sub.zero` | Sub-line when 0 | All clear | 12 |
| `t.card.reply.title` | Card label (phase G) | First email reply · median | 28 |
| `t.card.reply.value` | Big number | {h} h {m} m | 10 |
| `t.card.reply.value_min` | Big number under an hour | {m} min | 8 |
| `t.card.reply.sub` | Sub-line | Goal: under {goal} | 20 |
| `t.card.reply.sub.none` | Sub-line when no replies in the period (value shows "–") | No replies in this period | 26 |
| `t.card.reply.footnote` | Footnote under the card grid, marked by "*" on the card label | *Email replies only. Calls and texts from your phone aren’t counted. | 70 |
| `t.card.occ.title` | Card label | Birthdays & anniversaries | 26 |
| `t.card.occ.sub` | Sub-line | Next 7 days | 12 |
| `t.card.occ.sub.zero` | Sub-line when 0 | None in the next 7 days | 24 |
| `t.card.buyers.title` | Card label (phase C) | Active buyers | 14 |
| `t.card.buyers.sub.other` | Sub-line | {n} added this month | 22 |
| `t.card.buyers.sub.zero` | Sub-line | None added this month | 22 |
| `t.card.listings.title` | Card label | Active listings | 16 |
| `t.card.listings.sub` | Sub-line, amber tone | {n} on market 30+ days | 24 |
| `t.card.listings.sub.zero` | Sub-line | All under 30 days | 18 |
| `t.card.closing.title` | Card label (phase D) | Closing in 30 days | 20 |
| `t.card.closing.sub` | Sub-line (see open question 4 about $ volume) | Next: {Mon D} | 14 |
| `t.card.closing.sub.zero` | Sub-line | None booked | 12 |

### 2.3 Needs you today

Each row: tone dot + **tone word** (small caps, left of the title on desktop, above it on phone), title, grey sub-line, one full-width button.

| Key | Where | Text | Max |
|---|---|---|---|
| `t.needs.title` | Section title | Needs you today | 16 |
| `t.needs.link` | Section link → Inbox | All inquiries | 14 |
| `t.tone.red` | Word with the red dot | Urgent | 8 |
| `t.tone.amber` | Word with the amber dot | Today | 8 |
| `t.tone.grey` | Word with the grey dot | When you can | 14 |
| `t.needs.new.title.one` | Row: new inquiry not replied | 1 new inquiry not replied yet | 32 |
| `t.needs.new.title.other` | Same | {n} new inquiries not replied yet | 34 |
| `t.needs.new.sub` | Sub-line; categories joined by ", " (max 3, then "+{k} more") | Oldest {age} · {categories} | 60 |
| `t.needs.new.btn` | Button → Inbox filtered to New | Open Inbox | 12 |
| `t.needs.replied.title` | Row: one client replied by email | {name} replied to your email | 40 |
| `t.needs.replied.title.other` | Row: several clients replied (grouped) | {n} clients replied to your emails | 36 |
| `t.needs.replied.sub` | Sub-line (one) | {category} · {age} ago | 40 |
| `t.needs.replied.sub.other` | Sub-line (several) | Latest: {name} · {age} ago | 40 |
| `t.needs.replied.btn` | Button → that inquiry's reply box | Reply | 6 |
| `t.needs.replied.btn.other` | Button (several) → Inbox filtered to Client Replied | Open Inbox | 12 |
| `t.needs.report.title.eval` | Row: Home Evaluation report ready | Home Evaluation report ready to send | 38 |
| `t.needs.report.title.compare` | Row: comparison report ready | Comparison report ready to send | 34 |
| `t.needs.report.sub.eval` | Sub-line | {name} · {address} | 50 |
| `t.needs.report.sub.compare` | Sub-line | {name} · {n} homes | 40 |
| `t.needs.report.btn` | Button → report view | Review report | 14 |
| `t.needs.mlspdf.title` | Row: comparison waiting on MLS® PDFs (status "Needs MLS PDFs") | Comparison needs MLS® PDFs | 28 |
| `t.needs.mlspdf.sub` | Sub-line | {name} · {n} homes · waiting {age} | 44 |
| `t.needs.mlspdf.btn` | Button → that inquiry | Add PDFs | 9 |
| `t.needs.haipa.title.one` | Row: HAIPA draft waiting | HAIPA draft waiting for you | 28 |
| `t.needs.haipa.title.other` | Same | {n} HAIPA drafts waiting for you | 32 |
| `t.needs.haipa.sub` | Sub-line | {subject} · drafted {age} ago | 50 |
| `t.needs.haipa.btn` | Button → draft | Review | 7 |
| `t.needs.video.title` | Row: Video Studio script waiting | Video Studio script waiting for approval | 42 |
| `t.needs.video.sub` | Sub-line | {videoTitle} · HAIPA drafted it | 50 |
| `t.needs.video.btn` | Button → Video Studio | Review | 7 |
| `t.needs.closing.title.today` | Row: close date today (phase D) | {client} closes today | 32 |
| `t.needs.closing.title.tomorrow` | Same, tomorrow | {client} closes tomorrow | 34 |
| `t.needs.closing.title.days` | Same, in 2 or 3 days | {client} closes in {n} days | 36 |
| `t.needs.closing.sub` | Sub-line | {address} · {status} | 50 |
| `t.needs.closing.btn` | Button → edit sheet | Open | 5 |
| `t.needs.other.title` | Catch-all row for any other waiting status (Viewed, Showing Done…) | {n} more inquiries waiting on you | 36 |
| `t.needs.other.sub` | Sub-line: the status names, joined by ", " | {statuses} | 50 |
| `t.needs.other.btn` | Button → Inbox filtered to waiting | Open Inbox | 12 |
| `t.needs.more` | Link under the list when rows are capped | Show {n} more | 14 |
| `t.needs.empty.title` | Empty state | You’re all caught up. | 22 |
| `t.needs.empty.sub` | Empty state, grey | New inquiries and client replies will show up here. | 55 |

### 2.4 Today's schedule

| Key | Where | Text | Max |
|---|---|---|---|
| `t.sched.title` | Section title | Today’s schedule | 18 |
| `t.sched.link` | Section link → Calendar | Calendar | 9 |
| `t.sched.row` | Row title (time is its own column) | {eventType} · {client} | 40 |
| `t.sched.row_sub` | Row sub-line, when there is an address | {address} · MLS® {listingId} | 50 |
| `t.sched.source` | Grey caption under the list | From your Calendly bookings. | 30 |
| `t.sched.nrg` | Optional link at the bottom (see open question 6) | Full day in NRG Agent | 22 |
| `t.sched.empty.title` | Empty state | Nothing booked today. | 22 |
| `t.sched.empty.sub` | Empty state, grey | Bookings from your Calendly page show up here. | 50 |
| `t.sched.error` | Calendly not reachable | Calendly couldn’t be reached. Your calendar is unchanged. | 60 |

### 2.5 Inquiries by stage

| Key | Where | Text | Max |
|---|---|---|---|
| `t.stage.title` | Section title | Inquiries by stage | 20 |
| `t.stage.link` | Section link → Inbox | Open Inbox | 12 |
| `t.stage.new` | Tile label | New | 4 |
| `t.stage.replied` | Tile label | Replied | 8 |
| `t.stage.meeting` | Tile label (two lines on phone) | Meeting booked | 15 |
| `t.stage.waiting` | Tile label (two lines on phone) | Waiting on client | 18 |
| `t.stage.closed` | Tile label (two lines on phone) | Closed this year | 17 |
| `t.stage.caption` | Caption under the strip (recommended, see open question 5) | Conditional and Firm aren’t tracked here yet. | 48 |
| `t.stage.caption_alt` | Alternative caption, as in the approved phone preview | Conditional and Firm stages arrive with the Deals module. | 60 |
| `t.stage.sr` | Screen-reader label per tile | {n} inquiries {stage} | 40 |
| `t.stage.empty` | All tiles zero | No inquiries yet. New ones land in your Inbox. | 48 |

### 2.6 Active buyers (phase C)

| Key | Where | Text | Max |
|---|---|---|---|
| `t.buyers.title` | Section title | Active buyers | 14 |
| `t.buyers.link` | Section link → Contacts filtered to active buyers | All | 4 |
| `t.buyers.st.preapproved_area` | Status word | Pre-approved · {area} | 28 |
| `t.buyers.st.preapproved` | Status word, no area known | Pre-approved | 13 |
| `t.buyers.st.showing` | Status word | Showing today | 14 |
| `t.buyers.st.notouch` | Status word, amber | No touch {n} days | 18 |
| `t.buyers.st.needs_preapproval` | Status word | Needs pre-approval | 19 |
| `t.buyers.st.new` | Status word, added in the last 7 days and none of the above | New this week | 14 |
| `t.buyers.st.lastcontact` | Status word, fallback when nothing above applies | Last contact {age} ago | 24 |
| `t.buyers.more` | Link under the capped list | {n} more buyers | 16 |
| `t.buyers.empty.title` | Empty state | No active buyers right now. | 28 |
| `t.buyers.empty.sub` | Empty state, grey ({stage} = the FUB stage chosen in decision 3) | Buyers in your Follow Up Boss {stage} stage show up here. | 60 |
| `t.buyers.error` | FUB not reachable | Follow Up Boss couldn’t be reached. Try again in a minute. | 60 |

### 2.7 My listings

| Key | Where | Text | Max |
|---|---|---|---|
| `t.listings.title` | Section title | My listings | 12 |
| `t.listings.link` | Section link → Sold Listings | Sold Listings | 14 |
| `t.listings.mls` | Grey line under the address | MLS® {listingId} | 20 |
| `t.listings.dom.one` | Right column | 1 day | 6 |
| `t.listings.dom.other` | Right column | {n} days | 9 |
| `t.listings.review` | Right column at 30+ days, amber | {n} days · price review | 24 |
| `t.listings.coming` | Right column for Coming soon | Coming soon | 12 |
| `t.listings.empty.title` | Empty state | No active listings right now. | 30 |
| `t.listings.empty.sub` | Empty state, grey | Your listings on the site show up here. | 42 |
| `t.listings.feed_down` | Feed not reachable, shown under the title | Days on market are unavailable right now. | 44 |

### 2.8 Closing soon (phase D)

| Key | Where | Text | Max |
|---|---|---|---|
| `t.closing.title` | Section title | Closing soon | 13 |
| `t.closing.add` | Section link / small pill → add sheet | Add | 4 |
| `t.closing.row` | Row left side | {Mon D} · {client} | 30 |
| `t.closing.row_today` | Row left side, close date is today | Today · {client} | 30 |
| `t.closing.row_closed` | Row right side once the date has passed (stays N days, then leaves) | Closed | 7 |
| `t.closing.more` | Link under the capped list | {n} more closings | 18 |
| `t.closing.empty.title` | Empty state | No closings coming up. | 24 |
| `t.closing.empty.sub` | Empty state, grey | Add a deal’s close date to keep it in view here. | 50 |
| `t.closing.empty.btn` | Empty state button → add sheet | Add a closing | 14 |

**Status words** (one per closing, picked from this list in the sheet; tone is Design's call, suggestion only):

| Key | Text | Max | Suggested tone |
|---|---|---|---|
| `t.closing.st.conditional` | Conditional | 12 | amber |
| `t.closing.st.inspection` | Inspection pending | 19 | amber |
| `t.closing.st.financing` | Financing pending | 18 | amber |
| `t.closing.st.firm` | Firm | 5 | plain |
| `t.closing.st.lawyer` | Lawyer docs sent | 17 | plain |
| `t.closing.st.other` | Other… | 7 | plain; opens a short text field (max 24 characters) |

**Add / edit sheet** (phone bottom sheet, one field per row):

| Key | Where | Text | Max |
|---|---|---|---|
| `t.sheet.title.add` | Sheet title | Add a closing | 14 |
| `t.sheet.title.edit` | Sheet title | Edit closing | 13 |
| `t.sheet.client` | Field label | Client | 7 |
| `t.sheet.client_ph` | Placeholder | First name or initials | 24 |
| `t.sheet.client_hint` | Hint under the field | This list shows on your phone, so a first name is enough. | 60 |
| `t.sheet.address` | Field label | Property address | 17 |
| `t.sheet.address_ph` | Placeholder | 123 Example St, Kanata | 24 |
| `t.sheet.date` | Field label | Close date | 11 |
| `t.sheet.status` | Field label | Status | 7 |
| `t.sheet.status_other_ph` | Placeholder when "Other…" is chosen (max 24 characters typed) | A short word or two | 20 |
| `t.sheet.inquiry` | Field label | Linked inquiry (optional) | 26 |
| `t.sheet.inquiry_none` | First option | None | 5 |
| `t.sheet.inquiry_opt` | Each option | {name} · {category} · {Mon D} | 50 |
| `t.sheet.save` | Primary pill | Save | 5 |
| `t.sheet.cancel` | Secondary | Cancel | 7 |
| `t.sheet.remove` | Text button at the bottom (edit only) | Remove from list | 17 |
| `t.sheet.remove_confirm` | Confirm dialog text | Remove this closing from the list? This can’t be undone. | 58 |
| `t.sheet.remove_yes` | Confirm button | Remove | 7 |
| `t.sheet.remove_no` | Cancel button | Keep it | 8 |
| `t.sheet.err.client` | Inline error | Add the client’s name. | 24 |
| `t.sheet.err.date` | Inline error | Pick a close date. | 20 |
| `t.sheet.err.status` | Inline error | Choose a status. | 18 |
| `t.sheet.err.save` | Save failed | Couldn’t save. Check your connection and try again. | 55 |
| `t.sheet.saved` | Toast | Closing saved. | 15 |
| `t.sheet.removed` | Toast | Closing removed. | 17 |
| `t.sheet.note` | Small grey line at the bottom of the sheet | Only you see this list. It isn’t sent to anyone. | 50 |

### 2.9 Where leads came from

| Key | Where | Text | Max |
|---|---|---|---|
| `t.sources.title` | Section title | Where leads came from | 22 |
| `t.sources.period` | Right of the title | This month | 11 |
| `t.sources.cat.home_evaluation` | Bar label | Home Evaluation | 16 |
| `t.sources.cat.home_valuation_compare` | Bar label | Home Comparison | 16 |
| `t.sources.cat.live_chat` | Bar label | Live chat | 10 |
| `t.sources.cat.listing_inquiry` | Bar label | Listing inquiries | 18 |
| `t.sources.cat.listing_alert` | Bar label | Listing alerts | 15 |
| `t.sources.cat.pre_approval_estimate` | Bar label | Pre-approval estimate | 22 |
| `t.sources.cat.contact` | Bar label | Contact form | 13 |
| `t.sources.cat.hai_report` | Bar label | HAI report requests | 20 |
| `t.sources.cat.ideal_buyer_program` | Bar label | Ideal Buyer Program | 20 |
| `t.sources.cat.ottawa_guide` | Bar label | Ottawa Guide | 13 |
| `t.sources.cat.guide_download` | Bar label | Guide downloads | 16 |
| `t.sources.cat.saved_homes` | Bar label | Saved homes | 12 |
| `t.sources.hai` | Separate line under the bars (phase G), not a bar | HAI chats started · {n} | 26 |
| `t.sources.hai_note` | Grey caption under that line | Every chat on the site counts, not only the ones that became inquiries. | 75 |
| `t.sources.top` | Summary line at the bottom | Most inquiries came from {category} this month. | 55 |
| `t.sources.empty` | Empty state | No new inquiries this month yet. | 34 |

VOW Registration is left out of the bars on purpose: those records are auto-archived and are sign-ups, not inquiries.

### 2.10 Marketing this week

| Key | Where | Text | Max |
|---|---|---|---|
| `t.mkt.title` | Section title | Marketing this week | 20 |
| `t.mkt.link` | Section link → Analytics | Analytics | 10 |
| `t.mkt.blog` | Row label | Blog posts | 11 |
| `t.mkt.blog_val` | Value, weekly goal set | {n} of {goal} | 8 |
| `t.mkt.blog_val_nogoal` | Value, no goal set | {n} published | 13 |
| `t.mkt.mu` | Row label | {Month} Market Update | 22 |
| `t.mkt.mu.draft` | Value, amber | Draft | 6 |
| `t.mkt.mu.published` | Value | Published | 10 |
| `t.mkt.mu.none` | Value | Not started | 12 |
| `t.mkt.video` | Row label | Video Studio | 13 |
| `t.mkt.video_val` | Value | {n} waiting | 10 |
| `t.mkt.video_val_zero` | Value | Nothing waiting | 16 |
| `t.mkt.ads` | Row label | Ads · Google + Meta | 20 |
| `t.mkt.ads_sub` | Row sub-line | Last 7 days | 12 |
| `t.mkt.ads_val` | Value | {spend} · {n} leads | 20 |
| `t.mkt.ads_val_one` | Value, one lead | {spend} · 1 lead | 18 |
| `t.mkt.ads_off` | Value when no campaign ran | No ads running | 15 |
| `t.mkt.ads_err` | Value when a report can’t be read | Not available | 14 |

### 2.11 Stay in touch

| Key | Where | Text | Max |
|---|---|---|---|
| `t.touch.title` | Section title | Stay in touch | 14 |
| `t.touch.link` | Section link → Contacts & Occasions | Occasions | 10 |
| `t.touch.bday` | Row label | Birthdays this week | 20 |
| `t.touch.anniv` | Row label | Home anniversaries this month | 30 |
| `t.touch.past` | Row label | Past clients not contacted in 90 days | 38 |
| `t.touch.past_val` | Value until the FUB rule is agreed | Later | 6 |
| `t.touch.past_sub` | Grey sub-line for that row | Needs Follow Up Boss last-contact dates | 40 |
| `t.touch.btn` | Full-width pill → HAIPA with a check-in prompt | Draft check-ins with HAIPA | 27 |
| `t.touch.empty` | Both counts zero | No birthdays or home anniversaries coming up. | 46 |

### 2.12 Shell labels that change with Today (phases E and F)

| Key | Where | Text | Max |
|---|---|---|---|
| `s.tab.today` | Phone bottom tab | Today | 6 |
| `s.tab.inbox` | Phone bottom tab | Inbox | 6 |
| `s.tab.chat` | Phone bottom tab | Chat | 5 |
| `s.tab.calendar` | Phone bottom tab | Calendar | 9 |
| `s.tab.more` | Phone bottom tab | More | 5 |
| `s.nav.today` | Sidebar, first item | Today | 6 |
| `s.head.clients` | Sidebar heading | Clients | 8 |
| `s.head.business` | Sidebar heading | Business | 9 |
| `s.head.marketing` | Sidebar heading | Marketing | 10 |
| `s.nav.contacts` | Sidebar item, renamed from Subscribers | Contacts & Occasions | 21 |
| `s.profile` | Sidebar footer | {firstName} · Sign out | 22 |

---

## Built placeholders 2026-11-29

Wording for strings marked PLACEHOLDER in the two built scripts. The script's dictionary key is in brackets after each key. Where my wording needs a small code change (a plural branch, a separator), the "Where" column says so.

### Phase A: `_checks/patch_admin_redesign_a_cma_links.py`

`Sold` and `Match` sit on the admin comps **cards** in Edit & Regenerate (`valCompCardHtml`), not in the Documents disclosure. The disclosure rows use `a.docs.row`, which already has its wording.

| Key | Where | Text | Max |
|---|---|---|---|
| `a.docs.show` (`docs_show`) | Documents card: disclosure button label before the count is known; also shown after collapsing if the load failed | Show comparables | 18 |
| `a.docs.loading` (`docs_loading`) | Grey line inside the disclosure while comps load | Loading comparables… | 22 |
| `a.docs.error` (`docs_error`) | Grey line inside the disclosure when the load fails. Hiding and reopening retries, so the line doesn’t tell her to tap anything. | Couldn’t load the comparables right now. Try again in a minute. | 65 |
| `a.admin.card_sold` (`admin_sold`) | Admin comp card, first fact line, before the price: "Sold $1,200,000 · 7 mo ago · 0.2 km" | Sold | 5 |
| `a.admin.card_match` (`admin_match`) | Admin comp card, second line, before the score | Match | 6 |
| `a.admin.card_match_line` | Full pattern for that piece. Code change: today it joins with a space ("Match 80 Good match"); please use " · " between the score and the label. | Match {score} · {label} | 26 |
| `a.admin.card_match_line_nolabel` | Same piece when there is no match label | Match {score} | 9 |

### VOW listing gate popup: `_checks/patch_vow_listing_api_gate.py` (live since 2026-11-29)

Dates come from `lmDay` in the en-CA short format: "Mar 1, 2027". Pieces are joined with " · ", e.g. "Listed $849,900 · Closes Mar 1, 2027 · 22 days on market".

| Key | Where | Text | Max |
|---|---|---|---|
| `a.popup.loading` (`loading.title`) | Screen-reader-only title while the popup loads (skeleton on screen) | Loading this home… | 20 |
| `a.popup.error.title` (`error.title`) | Error card title (uiux A7.7, confirmed) | This home couldn’t load right now | 34 |
| `a.popup.error.body` (`error.body`) | Error card, one line under the title | Check your connection, then try again. | 40 |
| `a.popup.error.close` (`error.secondary`) | Secondary button on the error card, closes the popup | Close | 6 |
| `a.popup.listed` (`listed`) | Sold sub-line, first piece, when the list price differs from the sold price. Leases get "/mo" from code. | Listed {price} | 22 |
| `a.popup.sold_on` (`sold_on`) | Sold sub-line, close date in the past | Sold {date} | 18 |
| `a.popup.closes_on` (`closes_on`) | Sold sub-line, sale with a close date still in the future | Closes {date} | 20 |
| `a.popup.leased_on` (`leased_on`) | Sold sub-line for a lease, start date in the past | Leased {date} | 20 |
| `a.popup.lease_starts` | NEW. Lease with a date still in the future (today a future lease date reads "Leased Mar 1, 2027"). Code change: add the future-date branch for leases, as `closes_on` does for sales. | Lease starts {date} | 26 |
| `a.popup.dom.one` (`dom`) | Sold sub-line, last piece, 1 day. Code change: plural branch on `daysOnMarket === 1`. | 1 day on market | 16 |
| `a.popup.dom.other` (`dom`) | Same, any other count | {n} days on market | 20 |

## Phase K: the NRG Agent tab in the OIH admin

Script: `_checks/patch_admin_redesign_k_nrg_tab.py` (strings are inline in `NRGK_ADMIN_JS`, `NAV`, `CHIP` and `PANEL`; there is no dictionary yet). Preview: `_checks/preview/admin-nrg-tab.html`. The current text in the script is quoted where it differs. Narges reads this on her phone: plain and short.

### K.1 Panel, note and list states

| Key | Where | Text | Max |
|---|---|---|---|
| `k.nav` | Sidebar item and drawer | NRG Agent | 10 |
| `k.nav_badge_title` | Tooltip on the sidebar count | New since you last opened this tab | 36 |
| `k.title` | Panel title | NRG Agent | 10 |
| `k.sub` | Panel sub-line. Was "Documents made in NRG Agent (CMAs, reports, letters and guides), newest first." | Everything you make in NRG Agent, newest first: CMAs, reports, letters and more. | 82 |
| `k.note` | Quiet line while the full connection isn’t live (owner path: only documents not saved to a client) | For now this shows documents not saved to a client. Ones saved to a client in NRG Agent will appear here once the connection is updated. | 140 |
| `k.loading` | List and Load more while loading | Loading… | 9 |
| `k.more` | Button under the list | Load more | 10 |
| `k.more_error` | Same button after a failed page | Couldn’t load more. Tap to try again. | 38 |
| `k.empty` | No documents | No NRG Agent documents yet. CMAs, letters and reports you make in NRG Agent will show up here. | 96 |
| `k.err.unauthorized` | 401/403 from NRG Agent (no retry button) | NRG Agent didn’t accept this site’s connection, so nothing loaded. Roozbeh needs to check it. | 95 |
| `k.err.not_configured` | No connection key on the site | NRG Agent isn’t connected to this site yet. | 44 |
| `k.err.busy` | 429 (retry button) | NRG Agent is busy right now. Try again in a few minutes. | 56 |
| `k.err.unavailable` | Timeout or no answer (retry button) | NRG Agent didn’t answer just now. Try again in a minute. | 58 |
| `k.err.load` | Any other failure (retry button) | Couldn’t load NRG Agent documents. | 36 |
| `k.retry` | Retry button | Try again | 10 |
| `k.signed_out` | Admin session ended | You’ve been signed out. Sign in again to see your NRG Agent documents. | 72 |

### K.2 Document card

| Key | Where | Text | Max |
|---|---|---|---|
| `k.new` | Small pill on a card made since the last visit | New | 4 |
| `k.created` | Meta line | Created {date} | 32 |
| `k.version` | Meta line, after the date, for a document with 2+ versions | v{n} of {title} | 60 |
| `k.version_cma_title` | The `{title}` used for a CMA in `k.version` | {shortAddress} CMA | 40 |
| `k.open` | Primary pill | Open | 5 |
| `k.download` | Secondary pill | Download | 9 |
| `k.unlinked` | Grey line when no inquiry or contact matches | Not linked to a client | 23 |
| `k.match.inquiry` | Bold label on the link row to an inquiry | Inquiry | 8 |
| `k.match.contact` | Bold label on the link row to a contact | Contact | 8 |
| `k.match.test` | Added to an inquiry row in the Test folder. Was "in Test" | Test folder | 12 |
| `k.match.archived` | Added to an archived inquiry row | Archived | 9 |
| `k.match.closed` | Added to a closed inquiry row | Closed | 7 |
| `k.older.one` | Disclosure for older versions | Earlier version (1) | 20 |
| `k.older.other` | Same | Earlier versions ({n}) | 22 |
| `k.older_row` | Each older version row | v{n} · {date} | 32 |

### K.3 Phone chip in the Inbox filter strip

| Key | Where | Text | Max |
|---|---|---|---|
| `k.chip` | Chip label | NRG Agent documents | 20 |
| `k.chip_badge.one` | Count on the chip | 1 new | 6 |
| `k.chip_badge.other` | Same. Code change: today it is built as n + " new", which already reads well for every count; keep two keys so it never becomes "1 news" in a later edit | {n} new | 8 |
| `k.chip_badge.capped` | Same, over the counted limit | {n}+ new | 9 |
| `k.chip_sr` | `aria-label` on the chip | NRG Agent documents, {n} new | 32 |

### K.4 Document kind labels (`NRG_DOC_KIND_LABELS`, shared with the B5 Documents card)

| Key | NRG Agent kind | Text | Max |
|---|---|---|---|
| `k.kind.cma` | cma | CMA | 4 |
| `k.kind.report` | report | Report | 7 |
| `k.kind.letter` | letter | Letter | 7 |
| `k.kind.guide` | guide | Guide | 6 |
| `k.kind.presentation` | presentation | Presentation | 13 |
| `k.kind.checklist` | checklist | Checklist | 10 |
| `k.kind.proposal` | proposal | Proposal | 9 |
| `k.kind.newsletter` | newsletter | Newsletter | 11 |
| `k.kind.listing` | listing | Listing sheet | 14 |
| `k.kind.deal` | deal (the deal sheet from NRG Agent’s form prefill) | Deal sheet | 11 |
| `k.kind.other` | other, or any unknown kind | Document | 9 |

Notes for Tech:
- `listing` and `deal` change from "Listing" / "Deal" to "Listing sheet" / "Deal sheet". On its own, "Listing" on a card reads like an MLS® listing, and "Deal" like a pipeline entry, which OIH doesn’t have. The code comment in `nrg-ai/src/b0_docs.js` confirms deal = deal sheet. Listing sheet is my reading of the `listing` kind; confirm with chat 3 if it means something else.
- The labels are shared with the live B5 card, so changing them changes that card too. That is intended.

## NRG Agent row (2026-11-30)

A row in **Needs you today** (section 2.3), grey dot, rank 7 after HAIPA and Video Studio. Same count as the phase K badge. Script: `_checks/patch_admin_redesign_b_today.py`.

| Key | Where | Text | Max |
|---|---|---|---|
| `t.tone.grey` | Tone word (existing key) | When you can | 14 |
| `t.needs.nrg.title.one` | Row title, 1 new document | 1 new NRG Agent document | 26 |
| `t.needs.nrg.title.other` | Same, 2 or more | {n} new NRG Agent documents | 30 |
| `t.needs.nrg.title.plus` | Same, over the counted limit | {n}+ new NRG Agent documents | 31 |
| `t.needs.nrg.sub` | Sub-line. Draft was "New since you last opened this tab" | New since you last opened the NRG Agent tab | 44 |
| `t.needs.nrg.btn` | Button → the NRG Agent admin tab | Open NRG Agent | 14 |

Notes for Tech:
- Only the sub-line changes. On the Today page "this tab" reads as Today, so it now names the tab. It no longer reuses `k.nav_badge_title`; the sidebar tooltip keeps its own wording, where "this tab" is right.
- "Open NRG Agent" matches "Open Inbox" and the sidebar label `k.nav`. It opens the admin tab, not app.nrgtech.ca.

## Phases C/D strings (2026-11-30)

Final wording for the strings in `_checks/patch_admin_redesign_c_buyers.py` (`BX_T`) and `_checks/patch_admin_redesign_d_closings.py` (`CL_T`). Where a row here and a row in 2.6 or 2.8 differ, this section wins. Max is characters at a typical filled value, sized for a 360 px phone: status words sit in the right-hand column of a buyer row (about 25 characters before "…"), helpers sit beside the switch (about 33 characters per line), and the closing sheet's three text buttons share one line (they only just fit at 360 px, so nothing there may get longer).

### C.1 Status words (Active buyers rows and the All list)

One word per row, first match wins. Times use `tdClock` (12-hour, no am/pm), as on Today's schedule.

| Key | When | Text | Max |
|---|---|---|---|
| `t.buyers.st.showing` | ShowingTime showing confirmed for today (replaces 2.6’s plain "Showing today") | Showing today · {time} | 21 |
| `t.buyers.st.meeting` | Calendly booking today | Meeting today · {time} | 21 |
| `t.buyers.st.notouch` | Amber, with the clock icon, 10+ days quiet. **Changed** from "No touch {n} days" | No contact in {n} days | 23 |
| `t.buyers.st.preapproved_area` | Pre-approval inquiry with an area | Pre-approved · {area} | 28 (truncates) |
| `t.buyers.st.preapproved` | Same, no area | Pre-approved | 13 |
| `t.buyers.st.new` | No pre-approval, first signal under 7 days ago (rolling) | New this week | 14 |
| `t.buyers.st.lastcontact.today` | **New key.** No pre-approval, first signal 7 to 13 days ago, last contact today | Last contact today | 18 |
| `t.buyers.st.lastcontact.one` | **New key.** Same, last contact yesterday | Last contact yesterday | 22 |
| `t.buyers.st.lastcontact.other` | **New key.** Same, 2 to 9 days (10+ is "No contact") | Last contact {n} days ago | 24 |
| `t.buyers.st.needs_preapproval` | No pre-approval, first signal 14+ days ago | Needs pre-approval | 19 |

Notes for Tech:
- **"No contact in {n} days"** puts the status, the Needs-you row ("not contacted") and "Last contact" in one word family. "Touch" is CRM shorthand; this reads plainly on her phone. Same amber tone and icon.
- **Last contact** replaces `'Last contact {age} ago'`, which used `tdAge` and would print "Last contact just now ago" in the first minute. Use whole days with the three keys above; `{n}` is always 2 to 9 here.
- **The 14-day rule (as briefed): New this week, then Last contact, then Needs pre-approval.** Order after Meeting today: No contact (10+ days) → Pre-approved → no pre-approval and first signal under 7 days: New this week → under 14 days: Last contact → otherwise Needs pre-approval. In `bxBuildPanel` today, `else if (!p.preApproval)` followed by `else if (p.preApproval)` catches everyone, so "New this week" and "Last contact" can never show, and there is no 14-day window. "First signal" = `addedAt`.
- "New this week" means the last 7 days (rolling), the usual sense of the phrase. No calendar-week code needed.

### C.2 The Active buyer switch (inquiry detail sheet)

The helper wraps at 390 px in the approved preview ("On from a recent inquiry, booking or / showing."). These fit one line at 360 px.

| Key | Where | Text | Max |
|---|---|---|---|
| `bx.switch.label` | Bold label beside the switch | Active buyer | 12 |
| `bx.switch.auto_on` | Helper, on from the signals. **Changed** from "On from a recent inquiry, booking or showing." | On from their recent activity. | 31 |
| `bx.switch.auto_off` | Helper, off and no signals. **Changed** from "Not on your Active buyers list." (now says what the switch does) | Turn on to add them to your list. | 33 |
| `bx.switch.manual_on` | Helper, she turned it on. **Changed** from "Turned on by you." | You turned this on. | 19 |
| `bx.switch.manual_off` | Helper, she turned it off (hidden whatever the signals say). **Changed** from "Turned off by you. Hidden from Active buyers." | You turned this off. | 20 |
| `bx.loading` | Helper while the state loads | Loading… | 9 |
| `bx.switch.err` | Helper when the save fails. **Changed** (the long version wraps to three lines here) | Couldn’t save. Try again. | 25 |

### C.3 Needs you today: quiet buyers row (grey dot, rank 8)

| Key | Where | Text | Max |
|---|---|---|---|
| `bx.needs.title.one` | Row title. **Changed** from "1 active buyer not contacted in 10+ days" | 1 buyer not contacted in 10+ days | 33 |
| `bx.needs.title.other` | Same, 2 or more. **Changed** from "{n} active buyers not contacted in 10+ days" | {n} buyers not contacted in 10+ days | 36 |
| `bx.needs.sub` | **New key.** Grey sub-line, the quietest buyer (same shape as "Latest: {name} · {age} ago") | Longest: {name} · {n} days | 36 |
| `bx.needs.btn` | Button → the All list | See buyers | 11 |

Code change for `bx.needs.sub`: `needsRow` carries only `n`; add the first quiet row’s `name` and `quietDays` (the rows are already sorted quietest first) and fill the sub-line. "Active" was dropped from the title because the row already sits under Today and the button says "buyers"; it saves 7 characters on a two-line title.

### C.4 Active buyers empty state, error and list note (no Follow Up Boss)

| Key | Where | Text | Max |
|---|---|---|---|
| `t.buyers.empty.title` | Empty state (unchanged) | No active buyers right now. | 28 |
| `t.buyers.empty.sub` (`bx.empty.sub`) | Empty state, grey. **Replaces** 2.6’s Follow Up Boss line and Tech’s 118-character draft | Buyers from inquiries, bookings and showings show up here. | 58 |
| `t.buyers.error` | Section failed, followed by the usual "Try again" link. **Replaces** 2.6’s Follow Up Boss line. Optional: the generic `t.section_error` ("This part couldn’t load.") is also fine and is what the script uses today | Active buyers couldn’t load. | 28 |
| `bx.all.note` | Grey line at the top of the All list (unchanged) | Switch someone off to hide them from Active buyers. Nothing is deleted. | 72 |
| `bx.close` | All list close button (unchanged) | Close | 6 |

Also outside C, same Follow Up Boss problem, seen in the 360 px preview: `t.touch.past_sub` reads "Needs Follow Up Boss last-contact dates". Neutral replacement: **Not tracked here yet** (20), with `t.touch.past_val` "Later" unchanged.

### D.1 Closing sheet outcomes (edit sheet only)

| Key | Where | Text | Max |
|---|---|---|---|
| `cl.mark_closed` | Text button (unchanged) | Mark as closed | 14 |
| `cl.fell_through` | Text button, and the row’s right-hand word in All closings (unchanged) | Fell through | 12 |
| `cl.fell_through_sr` | **New key.** `aria-label` on the Fell through button, so a screen reader hears an action | Mark as fell through | 21 |
| `cl.undo_outcome` | **New key.** Replaces both outcome buttons when the closing already has an outcome (API accepts `outcome: null`) | Move back to upcoming | 21 |
| `cl.toast.closed` | **New key.** Toast after Mark as closed (today it reuses "Closing saved.") | Marked as closed. | 17 |
| `cl.toast.fell` | **New key.** Toast after Fell through | Moved to Fell through. | 22 |
| `cl.toast.undo` | **New key.** Toast after Move back to upcoming | Back on your upcoming list. | 27 |
| `t.sheet.remove` | Third text button (unchanged) | Remove from list | 17 |
| `cl.when.past_note` | Hint under a past close date (unchanged) | This will show as Closed. | 26 |

The two outcome labels stay as drafted: they read clearly, and the three buttons already fill the line at 360 px, so a longer label such as "Deal fell through" would wrap.

## Phase J strings (2026-11-30)

Final wording for `_checks/patch_admin_redesign_j_inbox.py` (`JX_T` and the inline F1 / unmatched-email replacements). Narges’s rule holds throughout: filing, never deleting, so no string says remove, delete or restore. Max is characters at a typical filled value ({name} about 14 characters, such as "Sarah Thompson"). Button labels are sized for the small desktop pills: keep them at or under 13. Toast text sits beside the Undo link on a 360 px phone; a long {name} truncates with "…", the verb never does.

### J.1 Card buttons (one row per card, three per tab)

Inbox tab: Archive · Close · Move to Test. Archived: Back to Inbox · Close · Move to Test. Closed: Back to Inbox · Archive · Move to Test. Test: Back to Inbox · Archive · Close.

| Key | Where | Text | Max |
|---|---|---|---|
| `jx.archived` | Button, files the card under Archived (unchanged) | Archive | 7 |
| `jx.closed` | Button, files it under Closed (unchanged; matches the tab name, the aria-label carries "inquiry") | Close | 5 |
| `jx.test` | Button, files it under Test (unchanged; same as the live desktop button) | Move to Test | 12 |
| `jx.inbox` | Button on the Archived, Closed and Test tabs (unchanged) | Back to Inbox | 13 |

### J.2 aria-labels (screen readers hear the action and the person)

| Key | Where | Text | Max |
|---|---|---|---|
| `jx.aria.archived` | Archive button (unchanged) | Archive inquiry from {name} | 40 |
| `jx.aria.closed` | Close button (unchanged) | Close inquiry from {name} | 38 |
| `jx.aria.test` | Move to Test button (unchanged) | Move inquiry from {name} to Test | 45 |
| `jx.aria.inbox` | Back to Inbox button (unchanged) | Move inquiry from {name} back to Inbox | 51 |
| `jx.unknown` | {name} when the inquiry has no name. **Changed** from "Unknown" | No name | 7 |

aria-labels are not shown, so their max is a guide only.

### J.3 Toasts (8 seconds, role=status, Undo link on the right)

| Key | Where | Text | Max |
|---|---|---|---|
| `jx.toast.archived` | After Archive (unchanged) | Archived · {name} | 30 (name truncates) |
| `jx.toast.closed` | After Close (unchanged) | Closed · {name} | 30 (name truncates) |
| `jx.toast.test` | After Move to Test (unchanged) | Moved to Test · {name} | 30 (name truncates) |
| `jx.toast.inbox` | After Back to Inbox (unchanged) | Back in Inbox · {name} | 30 (name truncates) |
| `jx.toast.mail` | After archiving an unmatched email (unchanged) | Email archived · {name} | 30 (name truncates) |
| `jx.toast.mail.noname` | **New key.** Same, when the email has no name or address label (today it prints "Email archived · " with a dangling dot) | Email archived | 14 |
| `jx.undo` | Link in the toast (unchanged) | Undo | 4 |
| `jx.restored` | Short toast after Undo works (2 seconds). **Changed** from "Restored", which suggests it had been deleted | Undone | 6 |

### J.4 Errors

| Key | Where | Text | Max |
|---|---|---|---|
| `jx.err` | Toast when a filing tap fails; the card comes back (unchanged, same as `bx.switch.err`) | Couldn’t save. Try again. | 25 |
| `jx.err.undo` | Toast when Undo fails on an inquiry. **Changed** from "Couldn’t undo. Find it in its tab." (which tab was unclear) | Couldn’t undo. It’s in the {tab} tab. | 39 |
| `jx.err.undo.mail` | **New key.** Same, for an unmatched email (it has no tab to point to) | Couldn’t undo. Nothing was deleted. | 35 |

`{tab}` is the tab the item was just filed into, as its tab label reads: Archived, Closed, Test or Inbox. If Tech would rather not pass `{tab}`, use the mail line ("Couldn’t undo. Nothing was deleted.") for both.

### J.5 Unmatched emails sheet (inline replacements, no keys)

| Patch entry | Where | Text | Max |
|---|---|---|---|
| `mail-archive-btn` | Button on each unmatched email. **Changed** from "Ignore" (unchanged from Tech’s draft) | Archive | 7 |
| `mail-archive-note` | Grey intro line, last sentence (unchanged from Tech’s draft) | Attach one to an existing inquiry by its email address, or archive it. | 71 |

### J.6 Contacts & Occasions (F1, inline replacements, no keys)

Button labels stay in title case like the rest of the admin ("Reply by Email", "View Full Details"); sheet headings are sentence case.

| Patch entry | Where | Text | Max |
|---|---|---|---|
| `contacts-add-btn` | Button at the top of the tab, was "+ Add Subscriber" (unchanged from draft) | + Add Contact | 13 |
| `contacts-add-h` | Add sheet heading, was "Add a subscriber" (unchanged from draft) | Add a contact | 13 |
| `contacts-import-h` | Import sheet heading, was "Import subscribers from a file" (unchanged from draft) | Import contacts from a file | 27 |
| `contacts-save-1` / `-2` / `-3` | Save button in the Add sheet, and its reset after saving (unchanged from draft) | Add Contact | 11 |

Notes for Tech:
- **`jx.unknown` → "No name"**, and prefer the email before it: `it.name || it.email || jxT('jx.unknown')`. "Archived · Unknown" reads like an error; an email address tells her which card went.
- **`jx.toast.mail.noname`**: in `jxMailArchived`, use it when `label` is empty instead of filling `{name}` with nothing.
- **`jx.err.undo`** needs `{tab}` from the action that was just undone (archived → Archived, closed → Closed, test → Test, inbox → Inbox). The mail Undo path uses `jx.err.undo.mail`.
- **"Undone"** replaces "Restored": the toast confirms the Undo tap, it does not suggest anything came back from deletion.
- Curly apostrophes (’) as everywhere in this file. The JX_T comment "No J keys in … microcopy.md yet" can go.

## Wording that needs a call

1. **Tone words for the Needs-you dots** (Narges): "Urgent / Today / When you can". Alternative: "Now / Today / Later". UIUX owns the ranking rule; these are only the words.
2. **Client-facing label for agent-supplied sales** (Narges): "Added by Narges" in the PDF and report, instead of the admin's "agent-supplied", which reads as jargon to a client. Alternative: "Agent-supplied sale". If the PDF already prints a label today, Tech should tell us and we keep one wording.
3. **"Real estate board rules" vs "Ontario real estate rules"** (Roozbeh): the sign-in card avoids the question by using the live /search wording ("Sold prices are available to clients with a free account."). The /vow-access page itself says "Ontario real estate rules require…", while HAI's prompts say "real estate board rules". VOW is a board rule, not provincial law; worth aligning /vow-access later. Not part of this pack.
4. **"Closing in 30 days · $ volume"** (Roozbeh): PLAN §2.3 asks for a dollar volume, but the Closing soon sheet (PLAN phase D) has no price field. I wrote the card's sub-line as "Next: {date}". If he wants the volume, the sheet needs an optional "Sale price" field, and that figure would sit on a screen Narges may show clients.
5. **Inquiries by stage caption** (Roozbeh): the approved preview says "Conditional and Firm stages arrive with the Deals module." Deals is on hold, so that reads as a promise. Recommended: "Conditional and Firm aren’t tracked here yet." Both are in the table.
6. **"Full day in NRG Agent" link** under Today's schedule (Roozbeh): only useful if Narges's NRG Agent account shows a fuller calendar than Calendly. Keep or drop.
7. **Active buyers empty state** needs the FUB stage name from decision 3 (Narges). RESOLVED 2026-11-30: no Follow Up Boss; neutral wording in "Phases C/D strings", C.4.
8. **Other… status** on Closing soon: free text means words like "Fell through" can appear. Fine for a private list; say if you'd rather keep the list closed to the five words.
