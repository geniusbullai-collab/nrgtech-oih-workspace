# OIH admin: what is left from Narges's mockup, and the plan — Rome, 2026-12-02

Source mockup: artifact "OIH Admin Redesign" (https://claude.ai/artifact/2Z2Eo9TJu7TsfmA17NF4ZN), two screens (Today solo view, Team view). Build log: `OIH/Admin-Redesign/PLAN.md`. Live admin as of a56d4c59 (2026-12-02).

## 1. Mockup vs live, item by item

### Sidebar
| Mockup | Live today | Gap |
|---|---|---|
| Ask HAIPA | top-bar button + sidebar | none |
| Today | landing page | none |
| CLIENTS: Pipeline | "Inquiries by stage" strip on Today (New · Replied · Meeting · Waiting · Closed) | no Conditional/Firm stages, no page |
| CLIENTS: Contacts | Contacts & Occasions | none |
| CLIENTS: Inbox & Live Chat | Inbox, Live Chat (two items) | cosmetic |
| CLIENTS: Tasks & Calendar | Calendar (Calendly) | **no tasks** |
| BUSINESS: Listings & Showings | nothing (her listings are a code list `MY_LISTINGS`; showings parsed from ShowingTime emails feed Today only) | **missing page** |
| BUSINESS: Transactions & Conditions | "Closing soon" panel on Today: client, address, close date, one status word (`oih_closings`) | **missing: conditions, dates, firm/conditional, a page** |
| BUSINESS: Sold Listings | Sold Listings | none |
| BUSINESS: Goals & GCI | nothing | **missing** |
| MARKETING: Content Studio (Blog · Market Update · Video) | Blog, Market Update, Video Studio as three items | grouping only (phase H) |
| MARKETING: Ads (Google · Meta) | Google Ads, Meta Ads | grouping only (phase H) |
| MARKETING: Google Business, Analytics | both exist | none |
| Team | not in OIH (NRG Agent Team plan) | by decision 2026-11-24 |
| Settings & Integrations | separate items | merge only (phase H) |

### Today page
| Mockup | Live today | Gap |
|---|---|---|
| Search ⌘K, "+ New", date filter, Me/Team toggle | none | phase H extras (search, + New); Me/Team = Team plan |
| GCI this year vs goal | none | **needs Goals & GCI** |
| New leads · not contacted | yes | none |
| Speed to lead | "First email reply · median" | none (calls/texts not visible) |
| Active buyers · added this month | yes (rule §4.3 + FUB tag since 12-02) | none |
| Active listings · 30+ days | yes (My listings) | none |
| Closing in 30 days · $ volume | yes, "Next: date" | $ volume needs sale price (Transactions) |
| Needs you today | yes: new inquiries, client replies, reports, MLS PDFs, HAIPA/Video, close in ≤3 days, NRG Agent docs, buyers | **no condition deadlines** (Transactions); "email opened twice" dropped (no tracking); weekly showing reports = NRG Agent |
| Today's schedule | Calendly + ShowingTime showings | none |
| Pipeline strip | 5 stages | **Conditional, Firm** (Transactions) |
| Active buyers / Active listings / Closing soon panels | all three | listings panel shows days, not showings count (**Listings & Showings**) |
| Website lead engine | "Where leads came from" + HAI chats | mortgage calculator count dropped (no server call by design) |
| Marketing this week | blog (30-day count), Market Update, Video, Ads | weekly blog goal setting not built (optional) |
| Stay in touch | birthdays, anniversaries | "past clients 90 days" shows Later (FUB rule not agreed) |

## 2. Why the Business items are missing
The 2026-11-24 admin-specs memo (accepted by Roozbeh) put Transactions/Deals, GCI and the Team view in NRG Agent, not the OIH admin, and Narges put Forms & Offers and Deals on hold on 2026-11-25, asking only for Closing soon as a simple date. Roozbeh's 2026-12-02 ask reopens this: build them in the OIH admin. Nothing of the sort is being built on the NRG Agent side yet (Deals phase 1 = deal record only, forms 2A in build), so there is no duplication risk today; the OIH tables are designed to export into NRG Agent Deals later.

## 3. Plan: three phases, each previewed and approved alone, deployed by Roozbeh

### Phase L — Transactions & Conditions (3–4 developer-days)
- Grows `oih_closings` into a deal record: client (linked to the inquiry/contact), address, side (buyer/seller), accepted date, conditions (financing, inspection, status certificate, sale of buyer's home, other; each with a due date and open/waived/fulfilled), firm date, closing date, optional sale price, optional commission (% or amount; used by phase N), notes. Nothing deleted: existing Closing soon rows migrate as-is.
- New page under BUSINESS "Transactions & Conditions": list by closing date, phone sheet to add/edit, one-tap waive/fulfil.
- Today: Needs-you rows "Financing condition due tomorrow — Client" (red ≤24 h, amber ≤72 h) with Open deal; pipeline strip gains Conditional and Firm; "Closing in 30 days" shows $ volume when prices are entered.
- Money on screen: a "Hide amounts" switch on Today, remembered per device, because Narges shows the page to clients.

### Phase N — Goals & GCI (1.5–2 developer-days, after L)
- Setting: yearly GCI goal (optional per-quarter split), editable on the phone.
- GCI = sum of commission on deals closed this year (from L; typed amount wins over % × price). Card "GCI this year · N% of goal · on pace / behind" (pace = goal × day-of-year share). Page "Goals & GCI": the closed deals list, month bars, projected year-end from firm deals. Falls under the same Hide amounts switch.

### Phase M — Listings & Showings (3–4 developer-days)
- Listings move from the code list into D1 so Narges adds and edits them herself (address, MLS® number, status Active / Coming soon / Sold / Expired, her photos already in KV, seller contact). Public /listings keeps reading the same data.
- Showings: the ShowingTime parser from phase C (requested / confirmed / rescheduled / cancelled) stored per listing; a feedback note per showing (typed by Narges; parsed from ShowingTime feedback emails if they arrive in her mailbox). Page "Listings & Showings": each listing with days on market, showings this week / total, last feedback, price-review flag at 30+ days. Today's listing panel reads "12 days · 9 showings".

### Optional, on request (phase H leftovers)
Search ⌘K (1 day), "+ New" (0.5), Content Studio / Ads sidebar grouping (0.5), Settings & Integrations merge (0.5), a simple Tasks list under Tasks & Calendar (1.5), weekly blog goal setting (0.5), past-clients-90-days once the FUB rule is agreed (0.5).

### Stays out
Team view and Me/Team toggle (NRG Agent Team plan), "email opened twice" (no open tracking), mortgage calculator count (no server call by design), weekly showing reports (NRG Agent seller automations, live in shadow).

## 4. Order and totals
L → N → M: about 8–10 developer-days of build plus QA, three deploys by Roozbeh, each phase on its own patch script like A–K. L first because it feeds Today the most (condition deadlines, Conditional/Firm) and N depends on it.

## 5. Decisions for Roozbeh
1. Confirm the memo override: Transactions, GCI and Listings & Showings are built in the OIH admin now (temporary store, exportable to NRG Agent Deals later).
2. Amounts on screen: sale price and GCI shown, with a Hide amounts switch (recommended), or amounts never shown (then no GCI card).
3. Listings: move the curated list into the admin so Narges manages it herself (recommended), or keep it code-managed and build only the showings view.
4. Any of the optional phase H items in the same run (recommended: none until L–M are live).
5. Narges: tell her via Lux that Transactions is coming back as a simple OIH version, since she put Deals on hold. Her status words and condition list get checked with her before phase L is built.
