# F4 design review: Narges's admin dashboard mockups (Today + Team view)

Design, for Rome, 2026-11-24. Target: OIH admin (ottawaidealhomes.ca/admin). Preview only: nothing built, nothing deployed, no live file touched.

## Outcome

Narges's "Today" page is the right idea and should become the admin's landing page, ahead of Inbox. Three changes make it buildable and keep it on-brand:

1. **The admin's own palette replaces hers.** Her mockup uses zinc greys and a teal accent. The admin is off-black #1D1D1F, slate, fog and hairline, and its red and amber status colours are already live. No teal anywhere.
2. **Show only numbers the admin has today.** Six KPI cards become four. GCI, active buyers, active listings and closing in 30 days wait for the Deals module (R2 spec) and a Goals setting. They are not shown as `$[YTD]` placeholders. The seven-stage pipeline becomes the five inquiry stages that exist now.
3. **The Team view is not used for a one-agent brokerage.** The Me / Team toggle, Invite agent, lead routing and commission splits all come out. Her sidebar headings stay (Clients / Business / Marketing / Settings); the Team group is hidden until a second agent has a login.

On the phone, the page drops into the existing phone layer unchanged: dark top bar, drawer, cards and 44 px buttons. The one new call is that **Today replaces the HAIPA bottom tab**, because Ask HAIPA is already in the top bar on every screen.

- Preview: `/Users/roozbeh/NRGTech Website-Code-Claude/_team/reports/2026-11-23-admin-specs-review/F4-recommended-preview.html`
- Screenshots: `.../F4-recommended-preview-1280.png` (desktop page) and `.../F4-recommended-preview-390.png` (full page at a 390 px viewport, 2x)
- Source: `.../_source/build_f4_preview.py`. It writes the app markup once and puts it in both frames. CSS container queries switch the phone frame at 860 px, the same breakpoint as the live mobile layer.

## 1. Palette and type audit

| Role | Narges's mockup | Live admin today | Recommended token |
|---|---|---|---|
| Ink / buttons / sidebar | #18181B (zinc 900) | #1d1d1f | **#1D1D1F** |
| Secondary text | #52525B, #3F3F46, #A1A1AA | #6e6e73, #8a8a8f | **#6E6E73** (text), #8A8A8F only for inactive tab labels |
| Page background | #F4F4F2 / #F0F0EE (warm grey) | #f5f5f7 | **#F5F5F7** |
| Card surface | #FFFFFF | #ffffff | **#FFFFFF** |
| Card border | #E4E4E7 | #ebebed | **#EBEBED** |
| Input / pill outline | #D4D4D8 | #d2d2d7 | **#D2D2D7** |
| Accent | teal #0F766E, #0F5F59, #5EEAD4, #E6F2F0 | none (off-black is the accent) | **remove teal entirely**; accent = #1D1D1F |
| Overdue / client replied | #DC2626, #B91C1C | #b3261e on #ffe9e5; badge #e5484d | **#B3261E** text, **#E5484D** count badges |
| Due soon | #D97706, #B45309 | #8a6100 on #fff3cd; dot #c9820a | **#8A6100** text on **#FFF3CD**, #C9820A dot |
| Routine | teal | slate | **#6E6E73** / #D2D2D7 dot |
| HAIPA | not distinct | #5b3ec9 on the phone's Ask HAIPA button | keep **#5B3EC9** on the phone top-bar button only (already live). On desktop, Ask HAIPA is a white pill on the dark sidebar |

Type: Inter in both, so no change. Sizes follow the kit and today's admin. Greeting H1 30 px/600 on desktop and 24 px on the phone. Card titles 17 px/600. Body 14.5 px. Captions 12.5–13 px slate. KPI numbers 28 px (22 on phone) with tabular figures. Eyebrow-style group headings 11 px/600 uppercase in the sidebar. Radii are 14 px cards, 10 px tiles and 980 px pills, all as live. No emoji in either mockup or in the preview.

## 2. Layout audit

**Desktop (mockup 1440 wide).**
- The 248 px dark sidebar with grouped headings is kept at the live 240 px.
- The 6-card KPI row would squeeze to about 150 px each once the sidebar is in, and half of it is placeholders. It becomes 4 cards.
- "Needs you today" + schedule in two columns is kept at 1.6 : 1.
- The pipeline strip is kept with 5 cells.
- The three 3-column rows (9 cards) become one 2×2 grid. Everything sits in a **980 px column**, the kit's Apple-style width, so lines stay readable on wide screens.

**390 px, with the live phone layer.**
- The sidebar becomes the existing drawer (no change). The top bar shows "Today" and the purple Ask HAIPA.
- KPIs stack 2×2. Two-column and three-column grids stack to one column.
- "Needs you today" rows put the button under the text, full width, 44 px tall.
- The pipeline stays as 5 equal cells with labels wrapped to two lines.
- Bars in "Where leads came from" keep a 118 px label column.
- Nothing needs a sheet on this page. Each row's button opens the existing panel or sheet (inquiry detail, report view, HAIPA).

**Must drop on phone:** the Team view's 760 px minimum-width table cannot live at 390 px. It would have to become cards through the live `table.admin-table` rule, and it is dropped anyway (see §4).

**Measured** in the built-in browser:
- At 390×844: document scrollWidth = 390, 0 elements past the right edge.
- At 375×812: scrollWidth = 375, 0 offenders.
- At 1280: scrollWidth = 1280, desktop frame scaled to 0.97 to fit the page gutter, KPI grid 4 × 231 px, phone frame in phone layout (sidebar hidden, tabs shown).

## 3. Content audit

| Item in mockup | Data today? | Call |
|---|---|---|
| "Good morning, Narges · 4 things need you" | Yes: count of needs-action inquiries (INQUIRY_STATUS_META `needsAction`) + Video Studio / Google Business approvals | Keep |
| GCI this year $[YTD], % of $[GOAL] | No: no commission or goal data anywhere | Drop until Deals + Goals |
| New leads 29 / 8 not contacted | Yes: inquiries by date + status `new` | Keep as "New inquiries · 7 days / N not replied yet" |
| Speed to lead 24 h, goal 5 min | Derivable: inquiry created time vs first reply activity; not computed today | Keep as "First reply · median" (needs Tech); her 5-min goal kept |
| Active buyers / Active listings / Closing in 30 days [#] | No (listings partly: MY_LISTINGS + feed) | Drop from KPIs; "My listings" card instead |
| Pipeline 7 stages | 5 of them map to live inquiry statuses | Simplify to New / Replied / Meeting booked / Waiting on client / Closed |
| Needs you today | Yes: needs-action statuses, client replies, report_ready, approvals | Keep (hero) |
| Today's schedule | Yes: Calendar panel | Keep |
| Website lead engine: HAI chats, home evaluations, mortgage calc | Yes for categories; **mortgage calculator never posts to the server, so it records no lead** | Keep as "Where leads came from", drop mortgage calc |
| Marketing this week: blog 2 of 4, market update, ads spend | Yes: Blog, Market Update, Google + Meta Ads panels. "Of 4" is a target to set | Keep |
| Stay in touch: anniversaries, birthdays | Yes: FUB Occasions | Keep |
| Past clients not touched 90 days | Needs FUB last-contact dates | Show greyed "later" |
| Me / Team toggle, Invite agent | One agent | Drop |
| Search ⌘K, + New, date filter | No global search; Today needs no date filter | Drop for v1 |
| "Ask HAIPA ⌘J" | Live shortcut is Option+H | Keep pill, show ⌥H |
| Listing rows | | MLS® number (listingId, e.g. X…) under every address, including the schedule's showing row |
| Wording | "home evaluation" in her lead-engine card | "Home Evaluation" everywhere |

Sample data in the preview is labelled ("Sample data" pill on the page plus a banner). It uses generic names (Client A–D) and placeholder addresses with MLS® X000000n, so nothing reads as a real client.

## 4. Keep / simplify / drop

| Widget or group | Call | Note |
|---|---|---|
| Today as the landing page | **Keep** | New default panel; Inbox stays one tap away |
| Sidebar group headings | **Keep** (Narges) | Clients / Business / Marketing / Settings |
| Ask HAIPA at top of sidebar | **Keep** (Narges) | White pill, ⌥H |
| Greeting + "N things need you" | **Keep** (Narges) | Count from live data |
| Header controls (search, Me/Team, date, + New) | **Drop for now** | Revisit global search later |
| KPI row | **Simplify** 6 → 4 | New inquiries, Waiting on you, First reply median, Birthdays & anniversaries |
| Needs you today | **Keep** | Live status colours, one off-black pill per row |
| Today's schedule | **Keep** | Calendar |
| Pipeline | **Simplify** 7 → 5 | Full pipeline with Deals module |
| Active buyers | **Drop for now** | Deals module |
| Active listings | **Simplify** → My listings | With MLS® numbers |
| Closing soon | **Drop for now** | Deals module (transactions / conditions) |
| Website lead engine | **Keep**, rename "Where leads came from" | No mortgage calculator |
| Marketing this week | **Keep** | |
| Stay in touch | **Keep** | 90-day line greyed until FUB last-contact |
| Team view: KPIs, agent table, lead routing, approvals | **Drop** for OIH today | Revisit when a second agent joins; then it is a separate panel, not a toggle on Today |
| Sidebar: Team group | **Hide** | Until a second login exists |
| Sidebar: Content Studio / Ads sub-groups | **Simplify** | Flat items under Marketing; one less tap on the phone drawer |
| Sidebar: Listings & Showings, Transactions & Conditions, Goals & GCI | **Later** | One greyed "Deals" placeholder under Business |
| Sidebar: Inbox & Live Chat merged | **Keep separate for now** | Different screens (inquiry cards vs real-time thread). Merging them is a UX/Tech question for uiux |
| Sidebar: Tasks & Calendar | **Simplify** → Calendar | No tasks module exists |

## 5. Proposed OIH admin sidebar

```
Today                      (new, default)
[ Ask HAIPA  ⌥H ]          (pill; opens the HAIPA panel)
CLIENTS
  Inbox                    badge
  Live Chat                badge
  Contacts & Occasions     (renamed Subscribers; Occasions badge)
  Calendar
BUSINESS
  Sold Listings
  Deals                    (greyed "later" until R2 ships)
MARKETING
  Blog
  Market Update
  Video Studio             badge
  Google Ads
  Meta Ads
  Google Business          badge
  Analytics
SETTINGS
  Integrations
  Account
— Narges · Sign out
```

Items in the brief's list that are **not OIH admin panels**:
- **Draw** is the NRGTech admin's tab (nrgtech.ca/draw), so it never goes in the OIH sidebar.
- The **Ideal Buyer Program** has no admin panel; its leads arrive in Inbox.
- The **document library** lives inside the email composer and HAIPA drafts. It gets a sidebar item only if it gets its own panel.

Phone bottom tabs: **Today / Inbox / Chat / Calendar / More** (HAIPA tab removed; Ask HAIPA stays in the top bar).

## 6. If the mockups are meant for the NRG Agent app instead

- Swap tokens: bg #f6f7f9, surfaces #fff / #f1f3f6, ink #13131a, secondary #3b3d48, muted #676a76. Teal #4fa7b8 fills, teal ink #1f7d90 for links and eyebrows, indigo #6b79d6 for the gradient end.
- Numbers and eyebrows in IBM Plex Mono 500/600. Cards 22 px+ radius with the soft teal shadow, pill buttons, mesh icon in the header.
- Sidebar goes light, not dark (the dark kit is retired outside /pitch, admin and portal). Per-tenant brand kits would recolour the tenant's own outputs, not the app chrome.
- The Team view becomes more relevant there, since NRG Agent is multi-tenant and teams like Andrade are early adopters. Keep it as its own screen and build the table as cards on the phone.
- Narges's teal accent is closer to the NRG Agent kit than to OIH's. That is a hint the mockup may have been made with NRG Agent in mind, but her page header and sidebar say "Ottawa Ideal Homes · Admin".

## 7. What I could not verify

- I did not open today's live admin. Comparison is against `worker.js` CSS and markup (read-only) and the phone-layer memory. I did not run `render_pages.cjs`.
- The built-in browser showed the preview as a static `data:` snapshot. The overflow checks above ran on that snapshot before I moved two callout badges. The final file was re-shot in headless Chrome at 1280 and inside a 390 px iframe. Badge-only change, same layout.
- First-reply time, the "of 4" blog target and the 90-day line are not computed anywhere today. They are design proposals, not verified data paths.
- I did not test the phone page on a real phone.

## 8. Needs Content / Tech

- **Content:** check the microcopy: "Waiting on you", "Where leads came from", "Draft check-ins with HAIPA", and the needs-row wording per inquiry status.
- **Tech** (only if Roozbeh approves):
  - a `today` panel in `renderAdminDashboardPage` that reads existing inquiry, calendar, occasion, Video Studio and Google Business endpoints;
  - the first-reply median;
  - Today as the default panel;
  - swap the HAIPA bottom tab for Today;
  - sidebar group headings and the Subscribers → "Contacts & Occasions" label.

  All of this is under the worker.js template-literal rules, and `_checks/deploy.sh` is run by Roozbeh.
- **UX:** whether Inbox and Live Chat should ever merge.
