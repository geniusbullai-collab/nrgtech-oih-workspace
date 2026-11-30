# UX review: Narges's F3 (Forms & Offers), R2 (Deals Pipeline) and F4 (dashboard mockups)

_UI/UX, 2026-11-24, for Rome (chat 5, admin specs review). Review only: no code, no build, no deploy. Inputs are listed in this folder's README; Narges's own words from `_team/briefs/2026-11-23-narges-feedback/` pages 6–7._

## 0. Outcome first

1. **Where each spec belongs.** None of the three fits the NRGTech admin. That panel is NRGTech's own back office (Inquiries, NRG AI, Customers, Waitlist, Subscribers, Google Ads, Draw, Blog, Account). It is not where a realtor works.
   - **R2 Deals** belongs in the **NRG Agent app**. Its Deals segment, deal page and Fill-in-the-rest page went live on 2026-11-23.
   - **F3**: the agent-side flow (intake, review, approve, send, track) also belongs in **NRG Agent**. The admin-side screens (form library, template builder, form mapper) are mostly unnecessary once OREA forms go through SkySlope. The clause library is the one piece worth keeping.
   - **F4** belongs in the **OIH admin**, as a new "Today" home. Its website, marketing and inbox widgets have data there. Its deal widgets would read from NRG Agent.
2. **The finding that most affects the decision.** All three specs are drawn for a 1440 px desktop: a 248 px sidebar, a 6-card KPI row, a 520 px Kanban column, a 760 px table. Narges works from her phone.
   - **F4 at narrow width.** I rendered the mockups in headless Chrome at 500 px, the narrowest width headless Chrome allows. The solo view stacks the whole sidebar above the content, so there are about 970 px of navigation before "Good morning". The page is 4,097 px tall. In the Team view the agent table is clipped: only 4 of its 7 columns are visible (Appointments, Under contract and GCI vs goal are cut off).
   - **R2 on a phone.** A 520 px column cannot fit on a 390 px screen. Dragging across columns also fights the page's own scroll on touch.
   - **Rule for all three:** design the phone version first and treat the desktop as the wider layout of the same screens.
3. **The second finding that affects the decision.** A large share of what the specs show needs data that does not exist anywhere today:
   - GCI and goals
   - numeric commission and splits
   - speed-to-lead (could be derived, but not reliably)
   - showings and showing feedback
   - email-open signals
   - team members, routing rules and approvals
   - a brokerage-admin role

   OIH is one agent. Building the Team view, the Me/Team toggle, permissions tiers or multi-office roll-ups now would mean designing screens that stay empty.
4. **F3's central screen cannot be built as written.** The spec's centrepiece is a review screen showing "each form filled and editable", and that cannot exist for OREA forms inside our UI. OREA licenses the forms, will not license third-party prefill, and has a hold on new licences. The honest version is what NRG Agent already half-has:
   - the deal record and missing-facts checklist
   - the deal sheet PDF
   - a hand-off to SkySlope, prefilled by API once partner credentials arrive, where she reviews and sends the real forms through DigiSign
   - the status coming back to the deal

   A real fill-and-review page is possible only for her own non-OREA PDFs (Phase 2A, already in build).

## 1. What I looked at and how (honest scope)

| Checked | How | Width |
|---|---|---|
| F4 solo + team mockups | Headless Chrome render of the `.dc.html` files (copies in my scratchpad with an overflow probe), screenshots read | 500 px (headless minimum) and 1440 px. **Not 390 px**: the browser pane cannot open `file://`, and I could not copy the mockups into a served folder without writing outside my report file. |
| OIH admin today | Browser pane, `admin-mobile-preview` (`_checks/preview/admin.html`, the real `renderAdminDashboardPage` with mock data), `visibilityState` = visible | 390 px: 0 overflow (scrollWidth 390); bottom tabs Inbox / HAIPA / Chat / Calendar / More; 15 sidebar items; HAIPA → Today tab renders Meetings / Needs Attention / Pending Drafts / New Subscribers |
| OIH admin code | `worker.js` 32159–32640 (sidebar, `ADMIN_INBOX_CATEGORIES`, panels), 27830–27880 (HAIPA agenda), 2112–2160 (`DOC_LIBRARY`) | read |
| NRG Agent | `b0_agent_client.js` (tabs Chat / Today / Clients / More; Today; Deals segment, deal page, fill page), `b0_deals.js` (statuses, fact groups) | code read only; **not clicked in a browser this time** (Phase 1 was QA'd by QA on 2026-11-23) |
| NRGTech admin | `nrg-ai/src/worker.js` admin shell nav + `a5_admin.js` | code read only |
| Not opened | Narges's original Claude artifacts (I used Rome's text extracts); FUB's Deals screenshots (not reproduced in the extract); SkySlope's UI | — |

## 2. Which panel fits each spec

| Spec | OIH admin (ottawaidealhomes.ca/admin) | NRG Agent (app.nrgtech.ca, PWA) | NRGTech admin (nrgtech.ca/admin) | Best fit and why |
|---|---|---|---|---|
| F4 dashboard | Mockup is literally this panel (H mark, Ask HAIPA, Blog / Market Update / Video, Google Business). Has the website-lead, marketing, occasions and inbox data. | Has deals, key dates, Outlook calendar, to-dos and approvals on its own Today screen. | No | **OIH admin**, as a "Today" landing page. Deal rows on it come from NRG Agent (read-only, tap opens the deal in the app). |
| R2 deals | Has no deal record; admin is a website back office. | Deal record live (`ag_deals`: buy / sell / lease; draft → offer → conditional → firm → closed / dead), Deals list, deal page, key dates mirrored into Today. | No | **NRG Agent**. Grow the Deals segment. Do not build a second deal store in the OIH admin. |
| F3 forms (agent flow) | Has a 21-document library, but it holds client checklists and guides for email attachments, not transaction forms. | Intake by chat (`save_deal` asks in groups of 2–3), Fill-in-the-rest page, deal sheet PDF, registrant facts on profile; Phase 2A/2B in build. | No | **NRG Agent**. |
| F3 forms (brokerage admin screens) | No brokerage role. | No brokerage role yet; Team $258 / Brokerage $648 plans are priced but unbuilt. | Wrong audience (NRGTech staff, not a brokerage). | **Defer.** When a brokerage customer exists, it is a desktop "Brokerage" console inside NRG Agent (tenant admin), not the NRGTech admin. |

## 3. F3: AI Forms & Offer Module

| Feature | Exists today (where, how) | New | Conflicts | Notes / recommendation |
|---|---|---|---|---|
| Form library (upload blank PDFs, 3 levels: form / template / category) | OIH admin `DOC_LIBRARY` (21 KV files, email attachment picker in the composer, no nav item). NRG Agent Library (uploads + website bridge + OneDrive). | Template/category structure | **Legal**: OREA forms may not be hosted or prefilled by us. **Note for Research:** `DOC_LIBRARY` itself holds a blank "Rental Application — OREA Form 410" PDF; check whether keeping it there is fine. | OREA templates such as "Transaction Forms – RES Urban – RLP Team" already live in SkySlope (very likely the platform in Narges's screenshots). Our UI should list SkySlope templates by name, not store copies. Her own non-OREA PDFs go through NRG Agent Library (Phase 2A). |
| Template builder (required / optional / only-if rules, versions, duplicate) | No | Yes | Duplicates SkySlope templates | Drop for OREA. "Only if" logic (condo → status certificate) moves into the AI's checklist, not an admin rules editor. |
| Form mapper (PDF beside fields, AI match + confidence, accept/skip) | No | Yes | Desktop-only by nature; needs a brokerage-admin role | For OREA, SkySlope prefill maps by `dataRef`; Tech maps our deal facts to those references once, in code, so no screen is needed. For her own PDFs, Phase 2A's AI map + review page covers it per agent. **Defer the mapper screen.** |
| Standard deal fields (Parties, Property, Brokerages, Money, Dates, Terms, Conditions, Commission) | **Yes, nearly 1:1**: `AG_DEAL_GROUPS` Parties / Property / Money / Dates / Conditions / Inclusions / Brokerage; registrant facts on More → profile | Commission for buy deals (today only sell deals carry it, as free text); HST treatment; requisition date | — | Extend the existing fact list, not a new model. Commission never reaches a client-facing document (OIH rule). |
| Auto-calculated values (amounts in words, banking-day deadlines, initials blocks) | Validation only (irrevocable already past, deposit above price) | Yes | Initials and signature blocks are signature-adjacent: the deal guard says NRG Agent never places signatures or initials | Show computed dates and words on the deal page for checking. In SkySlope the form computes its own. Leave initials to the e-sign provider. |
| Pre-fill from MLS® / client / profile | **Yes** (MLS facts, client record, brokerage profile) | — | — | Keep. |
| AI asks only what's missing, ≤ 8 questions | **Yes**, in groups of 2–3 (spec 2026-11-20 §Screen 4) | — | F3 says "one short question at a time" | Keep groups of 2–3: one at a time means more turns on a phone. Acceptance "≤ 8 questions" still holds. Ask Narges if she minds. |
| AI picks the template | No | Yes | Depends on SkySlope access | "Condo + buyer → RES Condo": one line on the deal page, "Package: RES Condo (RLP Team)", with Change. |
| Clause library (approved clauses with blanks; AI suggests only from it; custom flagged) | No | Yes | Who approves? No brokerage role exists | **Keep, smaller:** "My clauses" under NRG Agent More (agent-owned, 10–15 seeded by Narges), each clause with blanks, and a "Custom: not from your library" pill. Brokerage-approved clauses come later. Wording from Narges / Content, not AI. |
| Package generation (all forms filled; conditional forms in/out) | Deal sheet PDF (our own summary document, not an OREA form) | Yes | **Cannot be done in our UI for OREA forms** | Through the SkySlope API (field prefill + add forms by id) once partner credentials exist; until then, the deal sheet plus "Open SkySlope" is the hand-off. |
| **Review screen: checklist of forms, key-terms summary, each form filled and editable in place, warnings** | Partly: Facts table with "— missing" lines (amber), Next step card, validation | Package checklist, key-terms card | **"Each form filled and editable on the page" is not deliverable for OREA forms** | The nearest honest version is in §3.1. The real filled-form review page exists only for her own PDFs (Phase 2A, Screen 5 of the 2026-11-20 spec). |
| Approve (nothing goes out without it) | **Yes**: guard line on every deal surface; approvals under Today "Waiting for you" | — | — | Keep the guard copy as is. |
| Send (combined PDF, email with attachment, DigiSign, fallback download/upload) | Email attachments via Outlook (documents engine); deal sheet download | DigiSign via SkySlope; DocuSign kind (Phase 2B) | DocuSign API caps (10 sends/user/month on realtor plans) | Send = in SkySlope (DigiSign) or DocuSign envelope; our side shows status. |
| Track (status updates the pipeline) | "Waiting on signatures" filter on the Deals list; form status pills | Webhook status back (2B) | — | Signed state moves the deal stage only with a one-tap confirm ("Offer signed by all. Mark Conditional?"), never silently. |
| Counter-offers, amendments, waivers, notices of fulfilment | Deal facts can be updated by chat | Yes | Same OREA constraint (these are OREA forms too) | Chat updates the deal ("seller countered at 765, closing April 1"), the deal page shows what changed, and the hand-off opens the amendment in SkySlope. Condition deadlines already become key dates on Today. |
| Version history / audit trail | Partial (timestamps; stage changes not logged as history) | Stage history table | — | Add a "History" section at the bottom of the deal page (who, what, when). |
| Listings (seller packages) | Sell kind exists (Listing Agreement facts) | — | Same constraint | Same flow as buy. |
| Transactions screen | **Yes**: Deals segment of Clients | — | — | Don't add a second "Transactions" screen. Narges's "Transactions & Conditions" name maps to Deals. |
| Permissions (brokerage admin / team lead / agent) | No roles in either product (OIH admin: flat admin list; NRG Agent: per-user) | Yes | No customer needs it yet | **Defer** to the Team/Brokerage plan build. |
| NRG Agent chat start/update/send | **Yes** for start/update; send = approval | — | — | Exists. |
| NexOne | No | Yes | Unknown API | Research question; fallback is upload by hand. |

### 3.1 The nearest honest review flow (phone-first, NRG Agent deal page)

Same screen as today's deal page. Only the cards marked "new" change.

1. **Key terms card** (new, top): price, deposit and when due, irrevocable, completion, conditions with day counts and computed dates. Each line opens the fill page focused on that fact (pattern already built).
2. **Warnings** (new, inside the card, amber text with icon, not colour alone): closing before a condition deadline, deposit missing, irrevocable already passed, "custom clause: not from your library".
3. **Package checklist** (new): "RES Condo (RLP Team) · 17 forms". Before SkySlope this is the template name plus "Facts ready: 14 of 16". After SkySlope it is the form list with status (Prefilled / Needs you in SkySlope).
4. **Primary action** (Next step card): "Open in SkySlope to review and send". Before credentials, the secondary action is "Download deal sheet" and the copy says to type the facts into SkySlope from it. Before tapping out: "You review and sign in SkySlope. NRG Agent never signs."
5. **Status back** (2B): pill on the deal and a Today item: "Sent for signature", "Signed by all", "Declined", "Expired".

The F3 acceptance criterion "generated PDF matches the original form layout exactly" becomes SkySlope's job for OREA forms and Phase 2A's for her own PDFs.

## 4. R2: Deals Pipeline Module

| Feature | Exists today (NRG Agent unless noted) | New | Conflicts | Notes / recommendation |
|---|---|---|---|---|
| Pipelines Buyers / Sellers / Rentals as tabs | **Yes as kinds**: buy / sell / lease on every deal | Kind switch on the list | — | On phone, a chip row: Buy · Sell · Lease · All. |
| Stages per pipeline (FUB: Buyer Contract → Offer → Pending → Closed) | **Yes**: draft → offer → conditional → firm → closed, plus dead | Per-kind stage labels; "Listed" for sell, lease stages | FUB's "Pending" is a US term. **Narges's own F4 mockup uses Ontario's Conditional / Firm**, which our model already has. | Keep conditional + firm. Proposed labels (Content to confirm): Buy = Buyer agreement · Offer · Conditional · Firm · Closed; Sell = Listed · Offer · Conditional · Firm · Closed; Lease = Searching/Listed · Application · Lease signed · Closed. "Dead" shows as "Lost" (R2's addition, good). |
| Column header with count + $ total | Deals list shows a count only (segment label "Deals · n") | Count + $ per stage | — | Stage chips carry both: "Conditional 2 · $1.4M". |
| Kanban board, drag and drop, fixed 520 px columns, horizontal scroll | No | Yes | **Not viable at 390 px** (0.75 of a column visible; drag-to-scroll conflict; drag is not accessible to keyboard or switch users) | Phone: §4.1. Desktop ≥ 1024 px: an optional board view with columns of 280–320 px, a "Move to…" menu on every card, and drag only as an extra. |
| Deal card: name, price (green), commission, projected close (red when past), avatars | Row shows title, kind · parties, next date with overdue "hot" style, status pill | Price on the row, commission, avatars | Green / red colour alone fails contrast and colour-blind checks | Row: address; "Priya · Buy · $815K"; "Closes 15 Jan" (red text + "overdue" word when past). Commission on the deal page, not the list row, because she shows her phone to clients. Avatars add nothing for a solo agent; drop them until teams exist. |
| Full record (contacts, agents, lead source, notes, tasks, documents, timestamps) | **Mostly yes**: parties (buyer, seller, lawyer, lender, other agent), notes, key dates as tasks, documents, forms | Lead source (inherit from client), agent split %, actual close date, stage timestamps | — | Extend `ag_deals`, not a new table set. |
| Move to Closed asks for close date + final price + commission | Status select changes immediately | Confirm sheet on Closed | — | Bottom sheet with the three pre-filled fields; this is also where GCI data starts to exist. |
| Add deal (+ per column, short form) | Chat ("offer on 18 Elm for Priya at 815") or from a client | A form path | — | Add a "+ Deal" button on the Deals list that opens the fill page with kind and stage pre-set. Chat stays the fast path. |
| Live totals | n/a | Yes | — | Re-render on change (the app already re-renders after a status change). |
| Archive / Lost | `dead` status | Archived filter | — | Filter chips: Active · Waiting on signatures · Closed · Lost (today: Active / Waiting / Closed / All). |
| Toolbar filters: timeframe, agent, search, settings | Active / Waiting / Closed / All chips | Timeframe on Closed; search | Agent / team / office filter has no users to filter | Timeframe only on the Closed chip ("This month / quarter / year"). Search = Clients search, extended to deals. |
| Deal reporting (value by stage, commission forecast, GCI, leaderboard, velocity, overdue, lead-source ROI, export) | No | Yes | Leaderboard and office roll-ups have one agent | Phase 2, desktop-first, read-only. Show only the solo reports: pipeline $ by stage, closings by month, closed GCI (once commission is numeric), overdue. CSV export: yes. |
| Admin settings (pipelines, stages, probabilities, custom fields, required fields per stage, automations, visibility) | No | Yes | Automations that send texts or emails conflict with "nothing client-facing leaves without a human" | Defer. Required-fields-per-stage is the one worth doing early, as a soft check: "Firm needs the firm date. Add it?" |
| Lead-source auto-outreach banner (FUB copy) | OIH website leads already land in the inbox + FUB with per-category statuses; HAIPA drafts replies; NRG Agent drafts first replies (autopilot off) | Yes | **Auto outreach conflicts with drafts-only**; dismissible global banners are hostile on phone | Replace with a Today item: "3 new web leads have no reply drafted" → Review drafts. |
| Permissions table (agent / team lead / office admin / brokerage admin) | No | Yes | No second user | Defer. |
| FUB import / sync | FUB contacts read live in the OIH admin; 526 imported into NRG Agent | Deals sync | **Double entry**: Narges pays for FUB, whose Deals board R2 copies | **Decision for Roozbeh and Narges**: one place she updates deals. My recommendation is NRG Agent as the deal record (phone, forms, key dates, AI). If she wants to keep FUB's desktop board, push stage, price and close date one way to FUB Deals; Tech or Research should confirm FUB's deals API. Never edit both. |

### 4.1 Phone-first pipeline (NRG Agent, Clients → Deals)

```
[Clients · 12] [Deals · 5]                      ← segment (exists)
[Buy] [Sell] [Lease] [All]                      ← kind chips (new)
[Offer 1 · $815K] [Conditional 2 · $1.4M] [Firm 1 · $640K] [Closed 2026 · 3]   ← stage chips, horizontal scroll inside the row, counts + $ (new)
Pipeline $2.85M · 4 open · 1 overdue             ← one summary line (new)
─────────────────────────────────────────────
18 Elm St                               ›        ← row (exists)
Priya · Buy · $815K
Financing waiver due tomorrow 5:00 pm            ← next key date (exists, "hot" style)
[Move ▾]                                         ← opens stage sheet (new)
─────────────────────────────────────────────
[+ Deal]                                         ← sticky bottom-right, above the tab bar (new)
```

- **Stage picker sheet:** a full list of stages with the current one checked. Choosing Closed opens the three-field confirm. Choosing Firm with conditions still open asks "Waive all conditions?". Touch targets are 44 px or more.
- **Empty state per stage:** "No deals in Conditional." plus "+ Add one".
- **Deal page:** unchanged from Phase 1 plus Key terms, Warnings, Package checklist and History (§3.1).
- **Fix first:** QA's deferred nit, filter chips clipping "All" at 375 px, must be fixed before adding the second chip row.

## 5. F4: dashboard mockups

### 5.1 Widget → data

| Widget (mockup) | Data exists today? | Where | Notes |
|---|---|---|---|
| Greeting + "4 things need you today" | Derivable | Count of "Needs you today" | — |
| Search ⌘K | No global search | Inbox has its own search | On phone: a search icon in the top bar. |
| Me / Team toggle | No | — | Hide until a second admin user exists. |
| Date filter, + New | Partial | Add Subscriber exists; tasks, showings and deals do not exist in the admin | "+ New" on phone: Contact · Deal (opens NRG Agent) · Blog post. |
| **GCI this year vs goal** | **No** | — | Needs numeric commission + closed deals + a goal setting. Phase 2 of R2. |
| New leads + "not contacted yet" | **Yes** | D1 `inquiries`, per-category statuses, needs-action badge | Strongest card; make it first. |
| **Speed to lead** | Derivable, not computed | `inquiries.created_at` vs first reply in `inquiry_activity` / `mailbox_messages` | **Misleading**: calls and texts from her own phone are invisible, so the number would show 24 h when she called in 5 min. Leave it out, or label it "first email reply". |
| Active buyers / Active listings | Partial | NRG Agent clients + deals; `MY_LISTINGS` is a code constant; the feed has no agent object | Comes from NRG Agent once deals and stages exist. |
| Closing in 30 days + volume | In NRG Agent only | `ag_deals.completion_date`, price | Read-only bridge to the admin. |
| Needs you today: uncontacted leads | **Yes** | Inbox statuses | — |
| Needs you today: condition due tomorrow | In NRG Agent | Key dates mirrored to `ag_tasks` | — |
| Needs you today: "seller opened your email twice" | **No** | No open tracking (Graph sends do not track) | Drop. |
| Needs you today: weekly showing report drafted | **No** | F2 is chat 3's spec; no ShowingTime integration | Later. |
| Today's schedule | Partial | Admin has Calendly consultations only; her Outlook calendar is on NRG Agent's Today | Show Calendly; the full day lives in NRG Agent. |
| Pipeline funnel (New lead → Contacted → Appointment → Active client → Conditional → Firm → Closed) | Split across systems | Inbox statuses (first two), Calendly (appointment), NRG Agent deals (last three) | **Uses "Pipeline" for a lead funnel**, while R2 uses it for deals. Name it "Leads → Deals" or split it into two cards. |
| Active buyers list, Active listings list (days, showings) | Partial | DOM from feed for her listings (partial); showings: none | — |
| Closing soon | In NRG Agent | Deals | — |
| Website lead engine (HAI chats, home evaluations, mortgage calc, top source) | Partial | Inquiry categories (home evaluation, pre-approval, IBP, guides…) yes; HAI chat count unverified; **mortgage calculator has no server round-trip** | Mortgage calculator count would need an analytics event. "Top source" from categories: yes. Good card, keep the name. |
| Marketing this week (blog posts vs goal, market update, ad spend vs leads) | Partial | Blog (WordPress posts), Market Update status, Google/Meta Ads panels | Weekly goal is new; lead attribution per ad is partial. |
| Stay in touch (anniversaries, birthdays, not touched 90 days) | **Mostly yes** | FUB occasions + 7 am digest; FUB `lastActivity` exists | "Past client" needs a FUB stage or tag rule. Keep Narges's name. |
| Team view: team GCI, unassigned leads, team speed, agent table, routing, missing documents, splits | **No** | — | OIH is one agent. Defer the whole screen. Her Q1/Q2 ("add a team member", "assign a lead") are answered in chat 2. |

### 5.2 Mobile viability as drawn

- **Solo view** (headless Chrome, 500 px): no sideways scroll, but the sidebar stacks above the content (≈ 970 px of navigation before the greeting), the 6 KPI cards become 3 rows of 2, and the page is 4,097 px tall. Nothing tells her what to do first above the fold.
- **Team view** (500 px): the agent table (`min-width: 760px`) is clipped inside its card; 3 of 7 columns are invisible with no scroll cue.
- **Brand** (for Design): the mockup uses a zinc/teal palette (#18181B, #52525B, #F4F4F2, teal #0F766E / #5EEAD4). The OIH kit is #1D1D1F / #6E6E73 / #F5F5F7 with no teal, and teal is NRGTech's accent. The red / orange / teal urgency colours need a second cue (a word or an icon).

### 5.3 Phone version of "Today" (OIH admin, 390 px)

Reuse the existing shell (top bar, drawer, bottom tabs, cards). Order by what she acts on:

1. Greeting line + "N things need you today".
2. **Needs you today**: ranked action rows, one button each (Reply / Open deal in NRG Agent / Review drafts). Built by promoting HAIPA → Today ("Needs Attention", "Pending Drafts", "Meetings") into its own panel; that agenda already exists.
3. **Numbers**: a horizontal strip of 2–3 tappable stat chips only: New leads (not contacted), Closing in 30 days, Website leads this week. Each opens its list.
4. **Today's schedule** (Calendly; "Full day in NRG Agent ›").
5. **Closing soon / conditions due** (read-only from NRG Agent, tap opens app.nrgtech.ca deal page).
6. **Stay in touch**.
7. **Website lead engine** and **Marketing this week**, collapsed by default on phone.

Desktop (≥ 1024 px): the same sections in Narges's two/three-column grid, with the KPI row limited to cards that have data.

## 6. Recommended information architecture

### 6.1 OIH admin (website, marketing, inbox back office)

Today, 15 flat items: HAIPA · Inbox · Live Chat · Subscribers · Sold Listings · Market Update · Blog · Calendar · Analytics · Google Ads · Meta Ads · Video Studio · Google Business · Integrations · Account.

Recommended sidebar. It keeps Narges's group headings and names, and drops what has no data:

```
[Ask HAIPA]                        (button, as in her mockup; HAIPA chat/history stay behind it)
Today                              NEW landing page (absorbs HAIPA Today / This Week / Analytics tabs)
CLIENTS
  Inbox                            (unchanged; website inquiries + mailbox)
  Live Chat                        (unchanged; her "Inbox & Live Chat" merge is good as a group, but on phone they are two different jobs)
  Contacts                         RENAME of Subscribers (All · Occasions · Follow Up Boss · Mailchimp · Website) — also the answer to her Q3 wording
  Calendar                         (rename to "Tasks & Calendar" only when tasks exist here)
  Deals ↗                          LINK to NRG Agent Deals (no second deal store)
BUSINESS
  Listings                         Sold Listings panel, later with an Active tab
MARKETING
  Content Studio                   Blog · Market Update · Video Studio as tabs (her grouping)
  Ads                              Google · Meta as tabs (her grouping)
  Google Business
  Analytics
Settings & Integrations            MERGE Integrations + Account (her name)
```

- **Dropped for now:** Goals & GCI (no data), Team (one agent), Transactions & Conditions (this is Deals, in NRG Agent), Pipeline (split into Leads on Today and Deals ↗).
- **Phone bottom tabs:** Today · Inbox · HAIPA · Chat · More. Today replaces Calendar, whose content moves to Today's schedule and the drawer. This is the one change visible on phone, so it ships alone, previewed first, per Roozbeh's one-change rule.
- **Ship order** (one at a time, each previewed): (1) Today page at 390 and 1280; (2) Content Studio and Ads groupings; (3) Settings & Integrations merge; (4) Subscribers → Contacts rename.

### 6.2 NRG Agent (where Narges works on deals and forms)

```
Chat | Today | Clients | More          (unchanged bottom tabs)
Today:   + "Deals" section: conditions due ≤ 48 h, closings ≤ 30 days, signature status (key dates already feed Today)
Clients: [Clients · n] [Deals · n]    (exists) → Deals gets kind chips, stage chips with $, Move sheet, + Deal (§4.1)
Deal page: Key terms · Warnings · Package checklist · Next step (Open in SkySlope) · Key dates · Facts · Documents · Notes · History
More:    Profile (registrant facts) · Library · Documents · My clauses (NEW) · Connections
```

- **Later, Team/Brokerage plans:** a desktop console at app.nrgtech.ca (Team, Lead routing, Brokerage templates/clauses, Reports). Not now.

### 6.3 NRGTech admin

No change for these specs. It stays NRGTech's own business back office. If brokerage customers arrive, NRGTech staff need only a plan and seat view per tenant under Customers; the brokerage's own settings live in NRG Agent.

## 7. Open questions (one decision each)

1. **Roozbeh:** confirm NRG Agent as the single home for deals and forms, with the OIH admin linking to it (rather than building R2 in the admin).
2. **Narges:** keep FUB Deals at all? If yes, one-way push from NRG Agent to FUB; if no, FUB stays contacts-only.
3. **Narges:** Ontario stage names (Conditional / Firm, as in her own F4 mockup) instead of FUB's "Pending"?
4. **Narges:** is it fine that the AI asks 2–3 related facts at a time rather than one?
5. **Roozbeh:** should the OIH admin read NRG Agent deals (a small read-only bridge, like the existing library bridge keyed by the lead key), or only link to them?

## 8. What other disciplines need to do

- **Research:**
  - whether a blank OREA Form 410 in the OIH `DOC_LIBRARY` is allowed
  - FUB deals API (pipelines, stages, write access)
  - NexOne integration
  - which template names RLP Team Realty uses in SkySlope
- **Tech:**
  - extending `ag_deals` (numeric commission %/$, lead source, actual close, stage history)
  - per-kind stage labels
  - a read-only deals bridge to the OIH admin
  - deriving speed-to-lead from `inquiry_activity`
  - fixing the 375 px chip clip
- **AI Model:**
  - clause suggestion limited to "My clauses"
  - flagging custom clauses
  - inferring a stage change only with confirmation
  - the counter-offer update flow
- **Content:**
  - stage labels
  - empty states
  - Today section names (keep Narges's "Needs you today", "Stay in touch", "Website lead engine")
  - hand-off copy to SkySlope
  - clause wording (from Narges)
- **Design:**
  - Today page in the OIH kit (no teal, #1D1D1F / #6E6E73 / #F5F5F7)
  - the urgency second cue
  - stat chip style
- **QA:** a 390 px and 360 px click-through of the Today preview and the Deals segment changes before anything goes live.
