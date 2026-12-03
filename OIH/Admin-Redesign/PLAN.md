# OIH admin redesign: plan

_Lead: OIH admin redesign task chat, under Rome. Written 2026-11-29. Status: **plan, offline build only. Nothing deploys until Rome's explicit go-ahead**, which comes after the Narges 2026-11-23 feedback pack is fully deployed. Roozbeh runs every OIH deploy himself with `_checks/deploy.sh`._

## Progress log

- **2026-12-01: PROJECT CLOSED by Roozbeh.** Phases A, K, B, C, D, E, F, J and G are all live (G at da0f528e). Follow-up HAI rate limit at f304ab92. Not built by decision: phase H extras, J multi-select, the Team view (moved to NRG Agent), "past clients 90 days" and closing $ volume.
- **2026-12-02: ROUND 2 OPENED by Roozbeh.** The 2026-11-24 memo is overridden for the OIH admin: Transactions & Conditions (phase L), Goals & GCI (phase N) and Listings & Showings (phase M) are built here, as temporary stores exportable to NRG Agent Deals later. Decisions: amounts shown with a "Hide amounts" switch; listings move from `MY_LISTINGS` into the admin (phase M); no phase H extras yet. Plan and gap list: `_team/reports/2026-12-02-oih-admin-remaining-plan.md`. Phase L started 2026-12-02 (uiux spec + content copy → tech → qa). Roozbeh 2026-12-02: commission = her gross side, before the brokerage split (phase N sums it as GCI). **Phase L LIVE 2026-12-02 f95f91f9** (QA BLOCK → fixed → SHIP WITH NITS; smoke 405/0): spec `ux/2026-12-02-phase-l-transactions-spec.md`, copy `copy/2026-12-02-phase-l-*.md`, QA `qa/2026-12-02-phase-l-qa.md`. Decisions: zero conditions = Firm; legacy conditional rows never promoted silently; one closed-this-year rule. Open nits: "Closed {next year}" above "Closed this year"; roving tabindex on side chips; Linked inquiry in focus order. **Phase N LIVE 2026-12-02** (shipped unplanned inside the tag-filter window at 6ffe5881, QA KEEP LIVE + FAST FIX `qa/2026-12-02-phase-n-qa.md`, fix live 9dfc4e09, smoke 421/0): spec `ux/2026-12-02-phase-n-goals-gci-spec.md`, copy `copy/2026-12-02-phase-n-microcopy.md`; one yearly goal in D1 app_state `oih_gci_goal:{YYYY}`, pace ±5 points + weeks, Possible never counted. Open: ~30 Tech-written strings need Content sign-off; pace wrap on phone card. Next: phase M Listings & Showings.

- 2026-11-29: Found while planning phase A and shipped ahead of it:
  - **VOW listing gate, LIVE** (release a16295bb; scripts b5b → `patch_vow_listing_api_gate.py` → cleanup_2026_11_28; QA PASS WITH NOTES; Rome verified live). `/search/api/listing` and `/listing-photos` no longer return sold prices, dates or galleries to signed-out visitors. Narges's own sales stay public. The popup never shows a sold home as For Sale.
  - Follow-up queued: `patch_vow_contract_date.py` (records with only a contract date).
- Release order decided by Roozbeh 2026-11-29:
  1. **Contract-date follow-up** (`patch_vow_contract_date.py`): rental-search leak, PropTx status rules, HAI history, 100-result cap.
  2. **VOW hygiene**: email verification before sold data, no password reuse, admin may run the sold search. Spec: `ux/2026-11-29-vow-hygiene-spec.md`.
  3. **Phase A**: CMA comp links.
  4. **Phase K**: NRG Agent tab.
  
  The VOW Terms review pack for the broker is drafted by Content (`_team/reports/2026-11-29-vow-terms-review-pack/`, draft only).
- 2026-11-29, end of day:
  - **Contract-date follow-up LIVE** (c8e1979e).
  - **Built and QA-signed, queued in this order** (each is one script on the then-live root):
    1. VOW hygiene: `patch_vow_hygiene.py`, giving d56ee698, 210/0.
    2. Phase A: `patch_admin_redesign_a_cma_links.py`, giving 1cbdac72, 222/0 (label "Agent-supplied sale", per Narges).
    3. Phase K: `patch_admin_redesign_k_nrg_tab.py`, giving 534f0b46, 235/0.
  - QA reports are in `qa/`. Wording is in `copy/`.
  - **2026-11-30, HAI sold search by street** (Narges's Palsen St test found every street question returned 0): `_checks/patch_hai_sold_street.py` (47c8ba6b), QA PASS WITH NOTES after one round of fixes (`qa/2026-11-30-hai-sold-street-signoff.md`). It **ships in the same release as phase A**, so the queue becomes:
    1. Hygiene: d56ee698, 210/0.
    2. Street + phase A: e40ab111 after street, then dcb5cd72, 238/0.
    3. Phase K: 1859c544, 251/0.

    The earlier A and K shas (1cbdac72, 534f0b46) apply only if street is dropped.
  - **2026-11-30: VOW hygiene LIVE** (d56ee698, deployed by Roozbeh, verified by Rome). It shipped with Q1 off.
    - Roozbeh then decided: Q1 "any email counts", so an email the client sent to Narges's mailbox confirms the address; he accepted the risk that someone who knows a client's address could sign up with it. Q2 = no estimate if the confirmation email fails. Q3 = new Home Evaluation email wording.
    - The Q1 switch (`patch_vow_hygiene.py` 859deea6) rides with step 2. On live d56ee698 the step-2 recipe is hygiene (refresh) → 51b2ad75, street → 1a8bf9e4, A → **2c4e9303, 238/0**.
    - Phase K then gives **ba4e6a45, 251/0**.
    - These supersede the dcb5cd72 and 1859c544 shas above. Low follow-ups R1/R2 are in the existing sold-cap retry code: a partial outage can cost up to 5 feed calls, and a pass that is never fetched is not flagged as incomplete.
  - **2026-11-30, end of day: all LIVE and verified by Rome.**
    - Step 2 (HAI street + phase A): dcb5cd72.
    - Phase K: 1859c544.
    - /fa: 0ba0115d.
    - Q1 "any email counts" with safeguards (`patch_vow_q1_inbound.py`): de5a10ac.
    - (a+) known-before (`patch_vow_q1_known_before.py`): ef421b19.
    - Terms/privacy/footer package (`patch_vow_terms_privacy.py`): b0161dc2.
    - QA sign-offs are in `qa/2026-11-30-*`.
  - **2026-11-30, admin redesign (approved by Roozbeh phase by phase, QA-signed):**
    - Live: B Today 134ad892, C Active buyers 279bdc84, D Closing soon a79918aa, E landing + F sidebar cd86a344, J inbox quick actions c94b90dd.
    - G counters (da0f528e) has gone to Rome to deploy.
    - Not built: J "select several at once".
    - Ops follow-up: rate limit on `/api/chat`.
  - **Next OIH release (queued, not built):** DONE in phase B.
  - **Still open with Roozbeh:**
    - who sees the VOW activity log;
    - the 2-year retention;
    - the final terms version (re-accept is dormant);
    - Gatineau on other site pages.
  - **Follow-ups:**
    - sold-cap retry R1/R2;
    - HAI_REACCEPT AI Model review before re-accept is switched on.
  - Open with Roozbeh:
    - the Home Evaluation email change;
    - Q1 and Q2;
    - the Terms-pack site items (a)–(c) and the privacy-policy patch;
    - the Gatineau footer.
  - Follow-ups:
    - an HAI inline confirm card;
    - a lead token for compare-two-homes;
    - Narges's /listings pages for expired listings;
    - the B5 card's kind labels.
- Meeting mockups for 2026-12-02 delivered: `_checks/preview/admin-today-mockup.html` and `nrg-agent-team-mockup.html`.

## 0. Sources, in priority order

1. **Accepted decisions** (they win where the mockups differ):
   - `_team/reports/2026-11-24-admin-specs-decision-memo.md`, accepted by Roozbeh 2026-11-24: the Today page (F4) lives in the OIH admin. Forms & Offers (F3) and Deals (R2) go to NRG Agent. The Team view goes to NRG Agent later. Nothing goes into the NRGTech admin.
   - Narges put Forms & Offers and Deals **on hold**. She approved the phone Today page (`F4-today-phone-for-narges.png`) and asked for the **Active buyers** and **Closing soon** panels (`2026-11-25-narges-today-page-active-buyers-closing-soon.png`), re-confirmed 2026-11-27. Closing soon needs a simple close date while Deals is on hold.
2. **Roozbeh, 2026-11-28:** every CMA comparable links to that property's page on ottawaidealhomes.ca, in the admin, the PDF, the client-facing report/email and the Documents card. Narges's request: `_team/reports/2026-11-25-narges-test-results.md` ("Feature request from item 12"), screenshot `2026-11-25-narges-cma-comps-hyperlink-request.webp`.
3. **Narges's mockups**, artifact "OIH Admin Redesign" (https://claude.ai/artifact/2Z2Eo9TJu7TsfmA17NF4ZN, read 2026-11-29) and the canvas (https://claude.ai/artifact/7AUEWv9hz1v1HdizrGrBXC). Both screens are extracted in `_team/reports/2026-11-23-admin-specs-review/` (`F4-Main-today-solo.dc.html`, `F4-Team-view.dc.html`); the live artifact matches them: the same two screens.
4. **The 2026-11-23 specialist reports** in that folder (uiux, design, tech, research, ai-model): this plan reuses their widget-to-data map and does not redo it.

## 1. Scope

### In (OIH admin, ottawaidealhomes.ca/admin, root `worker.js`)

| # | Item | From |
|---|---|---|
| A | CMA comparable links: admin Edit & Regenerate table, CMA PDF, client report page and email, Documents card | Roozbeh 2026-11-28 |
| B | **Today** page, phone-first, built only from data we have | Memo §5, Narges's phone preview |
| C | Active buyers panel | Narges 2026-11-25/27 |
| D | Closing soon panel with a simple close date (no deal pipeline) | Narges 2026-11-25/27 |
| E | Today becomes the landing page; phone tab Today replaces Calendar | Memo §5, design report §5 |
| F | Sidebar group headings Clients, Business, Marketing; Subscribers renamed "Contacts & Occasions" | Narges's mockup, memo §5 |
| G | Website lead engine counters (HAI chat sessions) and "first email reply" time | Memo §5 |
| H | Optional: Content Studio and Ads tab groupings; Settings & Integrations merge; global search; "+ New" | Narges's mockup, uiux §6.1 |

### Out, and where it goes instead

| Mockup item | Decision | Goes to |
|---|---|---|
| GCI this year vs goal, Goals & GCI | Not built: no commission or goal data anywhere | NRG Agent Deals P2 (on hold) |
| Pipeline strip stages Conditional, Firm, Closed; "Transactions & Conditions" | Not built in OIH | NRG Agent Deals (on hold) |
| Team view, Me/Team toggle, Invite agent, agent table, lead routing, commission splits, Needs the team lead | Not built in OIH | NRG Agent Team plan (queued after the Narges pack) |
| Forms & Offers | Not built in OIH | NRG Agent forms program (on hold) |
| "Seller lead opened your email twice" | Not deliverable: no open tracking | dropped |
| "HAIPA drafted weekly showing reports" | Not in OIH | NRG Agent seller automations (live in shadow, chat 3) |
| Tasks & Calendar (tasks), Listings & Showings (showings) | No tasks or showings data in OIH | NRG Agent Today / ShowingTime work |
| Mortgage calculator lead count | Calculator has no server round-trip by design | dropped (or a privacy-safe click counter later, Roozbeh's call) |

## 2. Screen map: every section and field, with its data source

Sources: **D1** = OIH D1 (`inquiries`, `inquiry_activity`, `mailbox_messages`, `haipa_drafts`, `agent_sold_listings`, `app_state`, `learning_sales`); **FUB** = Follow Up Boss API (people, stages, occasions, lastActivity); **MC** = Mailchimp; **CAL** = Calendly; **SR** = SimplyRETS feed; **ADS** = Google/Meta Ads report tabs; **BLOG** = blog posts; **NA** = NRG Agent bridge (keyed by `NRG_AGENT_LEAD_KEY`); **new** = new table or counter this plan adds; **none** = no data, not shown.

### 2.1 Shell (desktop sidebar, phone top bar, drawer, bottom tabs)

| Element | Mockup | OIH plan | Source |
|---|---|---|---|
| Brand block | Dark sidebar, white "H" tile | Keep the live admin's dark #1D1D1F sidebar (it already matches the mockup's dark sidebar); mockup zinc greys and teal become OIH tokens, no teal | exists |
| Ask HAIPA | Pill with ⌘J | Keep the existing top-bar HAIPA button; 980 px pill, #1D1D1F | exists |
| Today | First item | New panel, default after phase E | new panel |
| CLIENTS: Pipeline | Contact funnel | Becomes the "Inquiries by stage" strip on Today; no separate page | D1 inquiry statuses |
| CLIENTS: Contacts | Everyone | Rename of Subscribers → "Contacts & Occasions" (phase F) | FUB + MC (exists) |
| CLIENTS: Inbox & Live Chat | Merged | Two items under one heading (different jobs on a phone) | exists |
| CLIENTS: NRG Agent | — | **Keep** (Roozbeh, 2026-11-30: "I need the NRG Agent tab in the new OIH admin panel redesign"). Live since phase K; under CLIENTS right after Inbox, with its new-documents badge; on phone in the drawer and the Inbox filter strip | `/api/admin/nrg-agent/*` (live) |
| CLIENTS: Tasks & Calendar | — | Stays "Calendar" until tasks exist | CAL (exists) |
| BUSINESS: Listings & Showings | — | "Sold Listings" stays; no showings data | D1 `agent_sold_listings`, `MY_LISTINGS` |
| BUSINESS: Transactions & Conditions, Goals & GCI | — | Not shown (NRG Agent, on hold) | none |
| MARKETING | Content Studio, Ads, Google Business, Analytics | Same items; tab groupings optional (H) | exists |
| Team, Settings & Integrations | Bottom | Team hidden (one agent). Integrations + Account stay; merge optional (H) | exists |
| Profile "Narges · Solo · Pro plan" | Bottom | "Narges · Sign out" (no plan label in OIH) | admin session |
| Phone bottom tabs | — | Today · Inbox · Chat · Calendar → Today · Inbox · Chat · More per design report §5 (HAIPA stays in top bar) | exists |

### 2.2 Today page, top bar

| Element | Plan | Source |
|---|---|---|
| "Good morning, Narges" + date + "N things need you" | Build | count of Needs-you rows |
| Search clients, listings, addresses (⌘K) | Phase H, optional. Phone: search icon | D1 inquiries + FUB people + SR by address |
| Me / Team toggle | Hidden until a second admin user exists | none |
| Date filter | One period control: 7 days / 30 days / this year; affects number cards only | — |
| + New | Phase H, optional: Contact (exists: manual Add Subscriber), Inquiry (exists: manual add 2026-09-24), Blog post | exists |

### 2.3 Number cards (phone: 2×2 grid; desktop: one row, only cards with data)

| Card | Plan | Source |
|---|---|---|
| GCI this year | Not shown | none (NA Deals P2) |
| New leads · N not contacted yet | Build | D1 `inquiries` (status `new`, not archived/test) |
| Speed to lead | Build as **"First email reply · median"**, footnote "email only; calls and texts aren't seen" (phase G) | D1 `inquiries.created_at` → first `inquiry_activity` draft_sent / outbound `mailbox_messages` |
| Waiting on you | Build (from Narges's approved phone preview) | D1 needs-action badge logic (exists) |
| Birthdays & anniversaries · next 7 days | Build (approved phone preview) | FUB occasions (exists, 7 am digest) |
| Active buyers · N added this month | Build with phase C | Rule in §4.3 (no FUB tag/stage, Narges 2026-11-29) |
| Active listings · N on market 30+ days | Build | `MY_LISTINGS` + SR days on market |
| Closing in 30 days · next date | Build with phase D. The sub-line is "Next: {date}". The "$ volume" from the mockup needs an optional sale price on the Closing soon sheet (decision 7) | new `oih_closings` (decision 2) |

### 2.4 Today page sections, in phone order

| # | Section | Rows / fields | Source | State |
|---|---|---|---|---|
| 1 | **Needs you today** (ranked by code, one button per row; red/amber/grey dot **plus a word**) | New inquiries not replied (oldest age, categories) → Open Inbox · Client replied to your email → Reply · Report ready to send (Home Evaluation / comparison) → Review report · HAIPA draft or Video Studio script waiting → Review · Close date in ≤ 3 days → Open · **N new NRG Agent documents → Open NRG Agent** (Roozbeh 2026-11-30; same cached count as the tab badge, from `/api/admin/nrg-agent/badge`, no extra bridge call) | D1 inquiries + statuses, `mailbox_messages` inbound, `haipa_drafts`, Video Studio queue, `oih_closings` | exists except closings |
| 2 | **Today's schedule** | time, title, client, address/MLS® | CAL; "Full day in NRG Agent ›" link | exists (Calendly only) |
| 3 | **Inquiries by stage** strip | New · Replied · Meeting booked · Waiting on client · Closed this year; caption "Conditional and Firm aren't tracked here yet." (content's wording, because Deals is on hold; the approved preview said "arrive with the Deals module") | D1 inquiry statuses | exists |
| 4 | **Active buyers** (phase C) | client name; one status word: Showing today · {time} / Meeting today / Pre-approved · area / **No touch N days** (amber) / Needs pre-approval; "All" → the full list | D1 buyer-type inquiries + pre-approval inquiries, Calendly, ShowingTime emails in the synced mailbox, manual toggle (§4.3) | new read |
| 5 | **My listings** | address, MLS® number (listingId), days on market, "price review" flag at 30+ days, Coming soon | `MY_LISTINGS` + SR | exists |
| 6 | **Closing soon** (phase D) | date · client; status word (Firm / Conditional / Lawyer docs sent / Inspection pending, free text from a short list); "Add" and edit | new `oih_closings` | new |
| 7 | **Where leads came from** (her "Website lead engine") | bars by inquiry category this month; HAI chats count (phase G); top source line | D1 inquiries by category; new D1 `app_state` counter for HAI sessions | partly new |
| 8 | **Marketing this week** | Blog posts N of goal · Market Update status · Video Studio waiting · Ads Google + Meta 7-day spend · leads | BLOG, Market Update tab, Video Studio, ADS | exists; weekly blog goal = new setting |
| 9 | **Stay in touch** | Birthdays this week · Home anniversaries this month · Past clients not contacted in 90 days ("later" until FUB rule agreed) · Draft check-ins with HAIPA | FUB occasions + lastActivity; HAIPA | mostly exists |

Every list row is a tap target ≥ 44 px; amber/red is never the only cue; no horizontal scroll at 360/375/390 px.

### 2.5 Team view (Screen 2)

Not built in OIH. Every field (team GCI, unassigned leads, team speed to lead, deals closing in 30 days, agent performance table, routing rules, missing documents, conditions in 48 h, listings over 30 days without price review, commission splits) is mapped in `tech-report.md` §C and moves to the NRG Agent Team plan.

### 2.6 CMA comparable links (phase A), every surface

| Surface | Today | After |
|---|---|---|
| Admin inquiry → Edit & Regenerate → Comparable Sales table (used and rejected rows) | Plain address text | Address is a link to the listing page (new tab), MLS® number (listingId) under it; agent-supplied rows with no MLS® record stay plain text with "agent-supplied" |
| Admin report versions / View Report | PDF opens | PDF comps are clickable (below) |
| CMA PDF sent to the client | Plain addresses | Each comp address is an absolute link `https://ottawaidealhomes.ca/<listing page>`; MLS® number printed beside it; one line under the table explains the link |
| Client-facing Home Evaluation report page and the comparison report | Plain addresses | Same links |
| Client email (admin Reply with CMA attached, B6) | Attachment only | Unchanged body (Narges writes it); the attached PDF carries the links. Optional: HAIPA's draft lists the top comps with links (Roozbeh's call, §6 decision 5) |
| Admin Documents card (B5) | Lists the CMA PDF | Each OIH CMA entry gets "N comparables" that expands to the linked list; NRG Agent-made CMAs follow the NRG Agent side (out of this Worker) |

**Which page a comp links to.** OIH already has a public per-listing deep link: `/search?mlsId=<SimplyRETS numeric mlsId>` opens the listing modal (backed by `/search/api/listing`); the admin's "View Listing on Our Site" button uses it. Comps carry both ids (`learning_sales` stores `listingId` and `mlsId`). Rule from `project_mls_number_display`: **show listingId, link by mlsId**. Narges's own sold listings link to `/listings/<slug>` or `/listings/sold/<id>` when one exists.

**Sold comparables and the VOW rule.** Every comparable is a Closed listing. Sold price and sold date may only be shown to a signed-in VOW account holder.
- Client **signed in** (every Home Evaluation client has a VOW account, the Home Eval gate since 2026-09-02): the page opens with the sold price and date.
- Client **not signed in** on that device: the page asks them to sign in or create a free account, then returns to the same listing. Tech decides in phase A whether non-sold facts and photos show above the sign-in card or the whole record waits behind it; the recommendation is the whole record behind sign-in (decision 1).
- **Narges in the admin:** her admin session counts as signed-in for this page; she has no VOW account under narges@.
- **Listing no longer in the feed:** a short "no longer available in the MLS® feed" message with a search link, never a blank modal.
- **Found while planning, to verify in phase A:** `handleGetListing` (`/search/api/listing`) returns `simplifyListing()` for any mlsId with no session check, and that output includes `closePrice`. If a Closed record comes back with its price, sold prices are already readable without sign-in through that API. Phase A checks this and closes it.

## 3. What already exists, reused rather than rebuilt

| Existing piece | Memory | Reused for |
|---|---|---|
| Admin shell, 15 panels, Inbox, CRM, Calendar (Calendly), blog editor, bulk email, Resend | `project_admin_crm_panel` | Today page shell and links |
| Phone layer: top bar, drawer, bottom tabs, tables as cards, 0 overflow at 390/360 | `project_admin_mobile` | Today on phone; tab change in phase E |
| Per-category inquiry statuses, waiting-on-Narges badge, Closed/Test tabs | `project_inbox_status_folders` | New leads, Waiting on you, Inquiries by stage, Needs you today |
| FUB Occasions, CSV import, favourites, recurring searches, Sold filter, occasion digest | `project_oih_crm_features_2026_10`, `project_oih_occasion_digest` | Stay in touch, Birthdays card, Active buyers (FUB read) |
| HAIPA Today / This Week agenda, drafts | `project_haipa_admin_assistant` | Needs you today ranking input |
| `/search?mlsId=` deep link, listing modal, `/listings` | `project_mls_number_display`, `project_narges_listings` | Comp link target |
| Edit & Regenerate, CMA PDF, B5 Documents card, B6 PDF attachments | `project_cma_report`, `project_home_valuation_compare_roi`, chat 4 closeout | Phase A surfaces |
| VOW session (`vow_session` cookie, `getVowSessionUser`) | `project_client_portal_home_eval_gate` | Sold-comp gate |
| D1 `app_state` counters (never KV) | `project_kv_write_limit_incident` | HAI chat counter, Today cache |

## 4. Phases (each ships on its own, preview first, one design change at a time)

| Phase | What ships | Visible change | Effort (developer-days) | Depends on |
|---|---|---|---|---|
| **A. CMA comparable links** | §2.6 on all four surfaces + sold-comp gate on the listing page + `/search/api/listing` sold-price check | Links in the comps table, PDF, report page, Documents card | **2–3** | Item-13 Documents-bridge chat (coordinate the B5 card via Rome) |
| **B. Today page v1** (new panel, not yet the landing page) | §2.2–2.4 sections 1–3, 5, 7 (without HAI counter), 8, 9; number cards that have data; the "N new NRG Agent documents" Needs-you row (Roozbeh 2026-11-30, +0.25 day) | New "Today" item at the top of the sidebar | **5–7** | — |
| **C. Active buyers** | Panel + card from the §4.3 rule (inquiries + bookings + ShowingTime emails + manual toggle) | One new panel on Today | **3–4.5** (rule + toggle 2–3; ShowingTime "Showing today" 1–1.5) | Narges's answers 2026-11-29 |
| **D. Closing soon** | `oih_closings` table (client, address, close date, status word, optional inquiry link), add/edit sheet on phone, panel + "Closing in 30 days" card + Needs-you row | One new panel on Today | **2–3** | Decision 2 |
| **E. Today as landing + phone tabs** | `/admin` opens Today; bottom tabs Today · Inbox · Chat · Calendar · More (HAIPA stays in top bar) | Landing page and tab bar | **0.5–1** | B approved |
| **F. Sidebar headings + rename** | Clients / Business / Marketing headings; Subscribers → Contacts & Occasions; the live NRG Agent tab stays under Clients right after Inbox, badge kept (Roozbeh 2026-11-30) | Sidebar labels only | **1** | E |
| **G. Lead engine + reply time** | HAI chat session counter (D1 `app_state`, write-light); first-email-reply median card | Two numbers on Today | **2–3** | B |
| **H. Optional** | Content Studio and Ads tabs; Settings & Integrations merge; search; + New | Each its own change | **4–7** | Roozbeh picks which |
| **K. "NRG Agent" tab** (Roozbeh, 2026-11-29: "make a new tab in OIH admin for NRG Agent, where inquiries from NRG Agent appear there"; **replaces item I**; built right after phase A) | See §4.2 | New sidebar item / Inbox tab "NRG Agent" with a count badge | **2.5–3.5** OIH side; the NRG-side "all documents" bridge mode is chat 3's (`b0_docs.js`) | Phase A; b5b owner path (live); NRG bridge mode for client-attached docs (degrades cleanly until live) |
| ~~I. Optional: "From NRG Agent" panel~~ (superseded by K) |  (Rome, 2026-11-29; for Roozbeh's approval, not built) | A Today panel listing Narges's latest NRG Agent documents (CMAs, letters) with open/download links. **I1:** her unattached documents only, reusing the item-13 owner-docs bridge (`_checks/patch_b5b_owner_docs.py`), with no NRG Agent change. **I2:** client-attached documents too, which needs an "all documents" mode in NRG Agent's `b0_docs.js`. That is an NRG-side change deployed through `deploy_worker.sh` and kept as its own task. | One panel on Today | **I1: 1–1.5; I2: +1–1.5 on the NRG side** | B shipped; item 13 live; I2 needs an NRG Agent deploy |

| **J. Inbox quick actions** (Narges's 2026-11-29 list, items 11 and 12; every source incl. Follow Up Boss) | See §4.1 | Buttons on each Inbox card, Undo toast | **2.5–4** (+1 for the optional Outlook move) | None; can run right after A |

**Total, A–G: about 14–20 developer-days; with H: 18–27; J adds 1.5–2.5.**

### 4.2 Phase K: "NRG Agent" tab in the OIH admin

**Why.** On 2026-11-29 Roozbeh made a CMA in NRG Agent and expected it as a new item at the top of the Inbox. NRG Agent documents don't create inquiries: they attach by address, so he found it only inside the old 15 Oct 251 Tofino inquiry (in Test). After the b5b release, the Documents card does show them (4 reports after a reload), but only per inquiry.

**What ships:**
1. **Navigation.**
   - A sidebar item "NRG Agent" under CLIENTS, below Inbox. On phone it sits in the drawer and in the Inbox filter strip.
   - A count badge shows documents created since Narges last opened the tab. The last-viewed time is stored in D1 `app_state`, never KV.
2. **The list, newest first, one card per document:**
   - type (CMA, report, guide, letter, other), title, property address;
   - created date in Ottawa time;
   - **Open** and **Download**, reusing the b5b file routes;
   - the matched OIH inquiry or contact, linked, when the address or client matches one; otherwise a "Not linked to a client" label.
3. **Phone-first.** Cards at 390 px with 44 px targets, the "Load more" pattern already used in Inbox, and an empty state. No horizontal scroll.
4. **Sources:**
   - Narges's unattached documents come through the live b5b owner path.
   - Client-attached documents need NRG Agent's "all documents" bridge mode (old item I2). Rome has asked chat 3 to add it in `b0_docs.js`; it ships with `deploy_worker.sh`.
   - Until it is live, the tab shows what the owner path returns, with one quiet line: "Documents saved to a client in NRG Agent appear here once the connection is updated." No error states and no broken counts.
   - The OIH side probes for the new mode and switches on its own.
5. **Matching.** Inquiry or contact matching reuses the existing address/email matcher from the B5 card, read-only. A wrong match costs one tap, so the matched link is labelled with its address.
6. **Not in K:**
   - Editing NRG Agent CMAs. That is Narges's item-13 request, and it belongs in NRG Agent.
   - Creating inquiries from NRG Agent documents.

**Bridge shape** (chat 3, not live yet): `briefs/2026-11-29-phase-k-nrg-bridge-shape.md`. It covers `?all=1` paging, the probe (HTTP 400 means not live), the 60-calls-per-10-min limit with a 60 s server cache, and CMA versions grouped.

**Effort:** OIH side 2.5–3.5 developer-days: route and matching 1, tab and cards 1–1.5, badge and probe 0.5, smoke, previews and QA 0.5–1. The NRG side is sized by chat 3.

### 4.3 Phase C: the Active buyers rule (Narges's answers, 2026-11-29)

Narges does not mark buyers in Follow Up Boss ("no need to do that"), so the panel must not depend on a FUB stage or tag. Her showings are booked in ShowingTime. Each request emails "request submitted" and then "confirmed" to narges@ottawaidealhomes.ca, the M365 mailbox the admin already syncs.

**Rule.** A person is an active buyer when ANY of these holds, de-duplicated by email:
1. **Manual toggle on.** An "Active buyer" switch on the inquiry or contact detail sheet, stored in D1 (`oih_active_buyers`: email, on/off, set_at, optional note). On wins, and off hides the person even when the signals below say yes. That gives her the final say with one tap.
2. **A recent buyer-type inquiry**, within the last 60 days, and not Closed or Archived. Buyer types: listing or showing request, pre-approval, Ideal Buyer Program, buyer guide download, HAI report with buy intent. Home Evaluation (seller) does not count.
3. **A Calendly booking** in the last 30 days or upcoming.
4. **A ShowingTime "confirmed" email** in the synced mailbox for a showing in the last 30 days or upcoming. The buyer is matched by the name or email in the email. If no match is found, the showing still appears under Today's schedule, with no buyer row.

Leave: a person drops off after 60 days with no new signal, unless the toggle is on. Closed or Archived inquiries don't count.

**Status word** (first match wins):
1. Showing today · {time} (ShowingTime)
2. Meeting today (Calendly)
3. No touch N days, in amber, when N ≥ 10 (last outbound email or inquiry activity)
4. Needs pre-approval, when there is no pre-approval inquiry
5. Pre-approved · {area}
6. New this week
7. Last contact {age} ago

**ShowingTime parsing.** Port the email formats chat 3 already handles in NRG Agent (R03–R07: request submitted, confirmed, rescheduled, cancelled) as a small read-only parser over `mailbox_messages`. It reads the sender domain plus the subject pattern, and never acts on the email. The parsed showings also feed "Showing today" in Today's schedule. This is an option Narges can switch off if the parsing proves noisy.

**Effort:**
- rule + toggle + panel: 2–3 developer-days;
- ShowingTime parser + "Showing today": 1–1.5 developer-days;
- **phase C total: 3–4.5 developer-days** (was 1.5–2).

**Phase J update (Narges, 2026-11-29):** "Remove" means filing, never deleting. One tap marks an inquiry Archived, Closed or Test, including when she has answered from her other mailbox. This matches §4.1 as planned.

**Urgency words (Today, Needs you):** "Urgent / Today / When you can" (Narges, 2026-11-29).

### 4.1 Phase J: archive, close or remove from the Inbox list without opening

**What exists today** (worker.js as on disk, 2026-11-29):
- Every Inbox card already has an **Archive** / **Restore** button and a status menu ("Closed" is a status), both outside the card's open area (`data-stop`, ~line 27216–27217).
- Bulk moves go through `POST /api/admin/inquiries/folder` (`handleAdminInquiryFolder` ~line 6284).
- The Archived filter tab exists (~line 34123).
- So Narges is either not finding these on her phone, or she means something they don't cover.

**Confirmed 2026-11-29** (uiux, checked by the lead in the code; spec `ux/2026-11-29-phase-a-c-d-spec.md` §J):
- (a) The phone CSS hides Archive/Restore, Move to Test and View Full Details on Inbox cards (~line 33954–33957). On her phone the status dropdown is the only way to finish an item without opening it.
- (b) Nothing marks an item read: "unread" = status New, "read" = Viewed, set only by the dropdown or by a note on a New item.
- (c) Emails from unknown senders sit behind a small "Unmatched emails (N)" pill (~line 34117). They offer Attach or Ignore, with small buttons and no Undo.
- Side bug: Restore always sets New (~line 28437), so a Replied item that is archived and restored counts in the badge again. Phase J restores the previous status.
- Build = spec §J1–J6: a visible row (Archive · Close · More ⋯, no swipe), 8 s Undo, select mode, Remove = Test, unmatched "Ignore" → "Archive" with Undo, and a bulk endpoint that returns each item's previous state.

**Every inquiry source gets the controls** (Rome, from Narges's test 2026-11-29; screenshot `_team/reports/2026-11-29-narges-admin-inbox-no-archive-fub.webp`):
- **Website forms, Home Evaluation, HAI, VOW sign-ups and M365-matched emails** are D1 `inquiries` rows. They already have Archive / status / Test on desktop; phase J adds the phone row. No extra work.
- **Unmatched M365 emails:** "Ignore" becomes "Archive" with Undo (§J above).
- **Follow Up Boss inquiries are the gap.** They are read live from FUB's events feed (`fetchFubInquiries`, ~line 6060) with `readonly: true`, because there is no local row to hold a status. So Charaf's card has no controls.
  - **Fix:** a small D1 table `inquiry_fub_state` (fub_event_id PRIMARY KEY, status, folder, updated_at).
  - Filing a FUB card (Archived / Closed / Test / Replied, plus Undo) writes that row.
  - The inbox query applies the stored state, so filed FUB items leave Active and appear under their tab (Archived / Closed / Test). An unfiled FUB item stays as today.
  - Keyed by event id, not email, so a NEW message from the same person still shows.
  - Writes nothing to FUB (write-back stays off). D1 only, never KV.
- **Effort:** phase J goes from 1.5–2.5 to **2.5–4 developer-days** (+1–1.5 for the FUB state table, the query merge and its tabs).

Original questions, now answered above, by uiux on her phone layout:
- (a) Are the buttons visible on the phone cards, or hidden below the fold or in the drawer?
- (b) Does tapping a card, or any button, mark an unread inquiry as read? Item 12 says unread items can't be archived without opening them.
- (c) Is "email" in her words a mailbox message from Outlook that isn't filed under an inquiry, which would need its own list?

**Build:**
1. **One-tap actions on the phone card:** a compact row with Archive · Close · More (Move to Test, Remove), or a swipe-left on the card. Nothing on this row marks the item read.
2. **Undo** toast for 8 seconds after each action, using the existing status/folder endpoint to restore the previous status.
3. **Select mode** for several at once, reusing the bulk folder endpoint.
4. **"Remove"** means move to Test or Archived, never a hard delete: a real lead is never destroyed from the list (lesson of the 2026-10-01 lost-lead incident). A real delete stays in Account → data tools, if Roozbeh wants one.
5. **Outlook mailbox (M365).** Archiving in the admin changes only the admin's record today. Moving the message in Outlook too, as NRG Agent does, needs the Entra app "OIH Admin Panel Mail" to have **Mail.ReadWrite**; it has Mail.Read + Mail.Send today, per memory `project_m365_mailbox_sync`.
   - That is a console step for Roozbeh (add permission + admin consent).
   - Recommendation: **admin-only archive now**; the Outlook move is an opt-in follow-up (+1 dd) once he grants the permission. That is decision 10. Calibration: one developer-day = one focused tech day including offline tests, smoke step, previews and one QA-fix round.

## 5. Build rules for this pack

- **No deploy** until Rome's explicit go-ahead. Then one phase per deploy, Rome hands Roozbeh one `_checks/deploy.sh` command and a live check list; after "success": `check_live_page.py`, inline scripts parse, admin API 401 signed out, signed-in phone click-through.
- **Own patch scripts**, one per phase: `_checks/patch_admin_redesign_a_cma_links.py`, `..._b_today.py`, and so on. Each is idempotent, anchors on unique strings, refuses to apply if an anchor is missing or duplicated, and applies on top of the current live build (other chats' patches rebase the same way). Root `worker.js` is not edited by hand.
- **worker.js template literals:** no regex backslash escapes, backticks or `${` inside page scripts; every inline script rendered and parsed (`_checks/preview/render_pages.cjs`); `node _checks/smoke.cjs` green with new checks for each phase (new steps probe first and skip on 404, deploy-lock rule 5).
- **Previews** in `_checks/preview/` (`admin-today.html`, `cma-comps-links.html`, …) at 1280, 390, 375 and 360 px.
- **Data:** no new KV writes (free-plan 1,000/day); Today aggregates in one D1 batch with a short D1 `app_state` cache; FUB/Mailchimp reads reuse the existing caches.
- **Brand:** OIH kit only (white, #1D1D1F, #6E6E73, #F5F5F7, Inter, 980 px pills). The mockup's dark sidebar, zinc greys and teal become OIH tokens; urgency colours carry a word.
- **Test data:** @nrgtech.ca only, listed for cleanup. No real lead forms or emails.
- **Coordination:** other chats are working on the /services line, kitchen contingency, the soft-404 page and the NRG Agent ↔ OIH Documents bridge (item 13). Phase A's Documents-card change waits for Rome's word on item 13.

## 6. Decisions for Roozbeh

1. **Sold comparables for a client who isn't signed in.** Recommended: the whole listing waits behind the free sign-in, then opens on the same listing. Alternative: show photos and facts without the sold price. (A Home Evaluation client always has an account, so this only affects a different device or a forwarded PDF.)
2. **Where the Closing soon date lives while Deals is on hold.** Recommended: a small OIH table (client, address, close date, one status word), entered by Narges on the phone, retired into NRG Agent Deals when that ships. Alternative: wait for NRG Agent Deals, and show no Closing soon panel until then.
3. **What counts as an "active buyer".** ANSWERED (Narges, 2026-11-29): she does not mark buyers in FUB and doesn't want to. The rule is now §4.3: built from data we have, plus a manual toggle.
4. **Order after phase A.** Recommended: B → C → D → E → F → G, each previewed and approved alone. Phase H only on request.
5. **Comp links in the email body.** Recommended: no; the attached PDF carries the links and Narges writes the email. Alternative: HAIPA's draft lists the top three comps with links.
6. **NRG Agent CMAs.** Roozbeh's rule says "wherever a CMA lists comparables". NRG Agent's `cma_report` (NRGTech Worker) also lists comps. Recommended: a separate small task on the NRG Agent side, linking to the tenant's own site (ottawaidealhomes.ca for tenant 1). Not in this pack, which only touches the OIH Worker.
7. **Sale price on Closing soon.** Recommended: leave it out. The card shows the next close date instead of a dollar volume, and no deal price sits on a screen Narges may show a client. Alternative: an optional sale price field, which brings back "$ volume".
8. **Wording calls** (from content, `copy/2026-11-29-microcopy.md` §open questions):
   - For Narges, via Lux:
     - the urgency words: ANSWERED "Urgent / Today / When you can" (Narges, 2026-11-29);
     - the client-facing label for agent-supplied sales: ANSWERED "Agent-supplied sale" (Narges, 2026-11-29). Swapped into phase A on 2026-11-29 (Rome approved, QA re-signed);
     - whether Closing soon keeps a free-text "Other…" status.
   - For Roozbeh:
     - keep or drop the "Full day in NRG Agent" link;
     - outside this pack, align /vow-access's "Ontario real estate rules" with "board rules".
9. **Workers Paid for OIH.** The OIH Worker is about 2.41 of 3 MB compressed. Phases A–G fit; a PDF library or the full mockup would not. No decision needed until then.
10. **Archive in Outlook too (phase J).** Recommended: archive in the admin only for now. Moving the message in Outlook needs Mail.ReadWrite added to the Entra app "OIH Admin Panel Mail" (a console step for Roozbeh) plus about 1 developer-day.

## 7. Risks

| Risk | Mitigation |
|---|---|
| Sold prices exposed through the public listing API (to verify) | Phase A checks `/search/api/listing` for Closed records and gates sold fields by VOW or admin session; smoke check pins it |
| Patch collisions with other chats' OIH patches | Own scripts, unique anchors, re-apply on live at deploy time; Rome orders the deploys |
| Worker size near 3 MB | Measure the compressed size in every phase report; stop and flag at 2.8 MB |
| CPU-limit errors (2026-11-24 incident) | Today does one D1 batch + cached external reads; no FUB fan-out per row |
| KV write limit | D1 `app_state` only |
| PDF links not clickable in some viewers | Test in Apple Preview, iOS Mail/Files, Gmail web, Outlook; print the MLS® number beside the address as the fallback |
| A comp is gone from the feed | Friendly "no longer available" state; the PDF keeps the address and MLS® number |
| Second deal store (Closing soon) drifts from NRG Agent Deals | One small table, clearly temporary; migration step written into the Deals plan |
| Misleading "speed to lead" | Labelled "first email reply"; calls and texts named as not seen |

## 8. Test plan

- **Offline, every phase:** patch script applies cleanly twice (idempotent); `node _checks/smoke.cjs` green with the phase's new checks; `render_pages.cjs` renders and parses every inline script; previews at 1280/390/375/360 px with 0 horizontal overflow; ESLint-style syntax check of the built worker; compressed size reported.
- **Phase A specifics:** used, rejected and agent-supplied comps render correctly; link uses mlsId and shows listingId; PDF links open the right listing (click-tested in two viewers); listing page states: signed out → sign-in → back to the same listing; signed in → sold price; admin session → sold price; unknown mlsId → no-longer-available; `/search/api/listing` for a Closed mlsId returns no closePrice signed out.
- **Phase B–G:** each section with real-shaped fixture data and with empty data (empty states written by content); ranking order of Needs you today; dates in Ottawa time; tap targets ≥ 44 px; screen reader labels on cards.
- **QA:** an independent review of each phase's diff and a browser click-through of the previews before Rome sees it; after a deploy, a live signed-out check by QA and a signed-in phone check by Roozbeh or Narges.
- **Cleanup:** every test record listed in the phase report.

## 9. Team and briefs

| Specialist | Job in this pack |
|---|---|
| tech | Builds each phase as a patch script, smoke checks, previews; phase A first |
| uiux | Phone-first flows: comp links and the sold-comp sign-in round trip; Today section order; Closing soon add/edit sheet; Active buyers rules |
| design | OIH-kit translation of the mockup; updated Today preview with Active buyers and Closing soon; link styling in the PDF and tables |
| content | Microcopy: link captions, PDF note, sign-in card, empty states, Today labels and footnotes |
| qa | Independent review and click-through of each phase before Rome; release check list |

Briefs are in `OIH/Admin-Redesign/briefs/`. Reports come back to this task chat, which reports to Rome.
