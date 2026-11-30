# Tech review: F3 (AI Forms & Offer), R2 (Deals Pipeline), F4 (admin dashboard) against the code today

_Tech, 2026-11-24. Read-only: no edits outside this file, no builds, no fetch_worker, no deploys. Code read: `nrg-ai/src/*.js` as on disk (module files last written 2026-11-23 13:59; forms Phase 1 is live but uncommitted), OIH `worker.js` (61,536 lines, 2026-11-20 on disk, with ~1,050 uncommitted lines from other OIH chats). Line numbers are from those working copies._

## Outcome

1. **F3 mostly duplicates or collides with the forms program.** About half of F3 (deal fields, intake questions, AcroForm field reading, AI mapping with confidence, words for amounts, the approval gate, DocuSign send and track) is already live (Phase 1) or specified and in build (2A/2B). The F3 core, an **OREA** buyer-offer package (APS, Schedule A, Confirmation of Co-operation, Amendment, Waiver), can only be filled through SkySlope's Forms Partnership API. That is blocked until partner credentials arrive. The "brokerage templates" in Narges's screenshots (for example "Transaction Forms – RES Urban – RLP Team (17 forms)") look like SkySlope **Broker Templates**. The SkySlope API already lists and applies those (`GET /templates?type=BrokerTemplate`, `POST /files/{id}/templates`), so our own OREA form library is superseded, not just delayed. The parts we can build ourselves: packages and rules for the brokerage's own non-OREA forms, a clause library, a package-level review page with warnings, and a package approve-and-send step. **Size: Phase 1 MVP 30–45 developer-days. 10–15 of those days wait on SkySlope credentials, and the OREA APS cannot be filled at all without them.**
2. **R2 fits NRG Agent's live `ag_deals` with a migration, not a rebuild.** `ag_deals` already has kind (buy/sell/lease ≈ pipeline), status (draft → offer → conditional → firm → closed/dead ≈ stage), price, completion date, condition deadlines, parties and auto-created deadline tasks. Missing: configurable pipelines and stages, numeric commission and splits, actual close, stage history, lead source on the deal, and any team, office or brokerage visibility. **Size: P1 14–21 days, P2 11–19, P3 14–23.** The multi-office roll-up depends on a role model that does not exist anywhere yet.
3. **F4 splits cleanly.** A "Today" page built only from OIH data that exists today (inquiries + statuses, HAIPA drafts, occasions, Calendly, blog/market-update status, ad spend, inquiries by category) is **7–10 days**. The full mockup is **40–55 days on top of R2 P1**: GCI and goals, the conditional/firm/closed strip, closing in 30 days, the Team view with routing and assignment, the agent table and the sidebar merges. That is because OIH has no deals, no commissions, no goals, no tasks, no user roles and no lead assignment.
4. **Where each spec naturally lives:**
   - F3 → NRG Agent: the forms program and `ag_deals` are there, and the brokerage-admin screens become owner-only screens in NRG Agent.
   - R2 → NRG Agent: one deal record shared with the forms program.
   - F4 solo "Today" → OIH admin, which is where Narges works, plus a small read bridge to NRG Agent deals.
   - F4 Team view → NRG Agent, the only place with tenants, seats and invites.
   - The NRGTech admin (`a5_admin.js`: waitlist, customers, proposals, Google Ads) is NRGTech's own sales back office. None of the three specs belongs there.

---

## A. F3 — AI Forms & Offer Module, feature by feature

Legend: **Exists** = live code; **Partly** = some of it live or specified in forms 2A/2B; **New**. "SkySlope-only" = OREA forms, which by the decided constraint are never rendered, hosted or prefilled by our code. Sizes are increments on top of live Phase 1 plus 2A/2B as specified. One developer-day = one focused Tech day including offline tests, journey step and one QA-fix round (calibration: forms Phase 1 was estimated at ~5 and took ~4 calendar days including QA).

| # | Feature | State today (file:line) | Legal route | Overlap with forms program | Size (dd) | Dependencies |
|---|---|---|---|---|---|---|
| 1 | Form library: upload, bulk upload, versioning, archive | **Partly.** `ag_library` tenant uploads to R2 (`b0_agent_app.js:83`, `b0_library.js`). `ag_form_templates` keyed by `(tenant_id, inventory_hash)` (`:93-94`), so a new PDF version gets a new template row automatically. No Forms admin section, no archive or "used by N deals" stats, no folder upload | Non-OREA: ours. OREA: **SkySlope-only** (`GET /forms`, `/libraries/{id}/form-versions`); a brokerage must not upload OREA blanks into our library | Reuses 2A `find_forms`/`inspect_form`. **Superseded for OREA** by SkySlope libraries | 3–5 | R2 bucket `FILES` (exists). Needs an OREA-upload guard (title/footer check + refusal) so admins can't put OREA blanks in by accident: +1–2 |
| 2 | Templates (packages) with required / optional / only-if rules, duplicate, reorder | **New.** `ag_forms.form_type` is one form per row (`:90`); no package object | OREA packages: **SkySlope Broker Templates** (`GET /templates`, `POST /files/{id}/templates`). Our own packages hold only non-OREA forms | Superseded for OREA; new for non-OREA | 4–6 | Rules evaluated in code on deal fields (property_type, kind, conditions) |
| 3 | Field detection; flat scans | **Partly.** AcroForm reading = 2A `inspect_form` (pdf-lib, AI spec §1.2), not in source yet; pdf-lib 1.17.1 is now installed in `nrg-ai/tools/node_modules` (Nov 23). Flat PDFs are explicitly *not fillable* in 2A (eval case 7). Nothing for flat scans | OREA: SkySlope exposes `dataRef` per field (`GET /documents/{id}`), so no detection needed | 2A covers AcroForm | AcroForm 0. Flat scans **6–10** (browser field-placement editor with pdf.js + pdf-lib text overlay) | The Worker cannot rasterise a PDF. Claude's PDF vision gives approximate coordinates only, so "no shifted text" can't be guaranteed without a human placement step |
| 4 | AI field mapping + admin confirm screen | **Partly.** 2A `map_fields`: nested Sonnet job, confidence bands, deterministic binding, cached per template (AI spec §1.3, §2.4-2.5). Its review page is per fill (UX spec Screen 5), not a template-level side-by-side mapper | OREA: a one-time static `dataRef → deal key` table per OREA form version, done by us once SkySlope access exists | Reuse 2A. Admin mapper screen is new | Mapper screen 4–6. SkySlope dataRef table 2–4 (blocked) | Sonnet with `thinking` between tools (never disabled). pdf.js in the browser for the highlighted-field view |
| 5 | Standard deal fields | **Exists, mostly.** `ag_deals` (`:86`): address, city, MLS, legal description, PIN, ARN, type, price, deposit amount/when/holder, HST, irrevocable at/by, completion, requisition, possession, chattels/exclusions/rentals, conditions_json, commission (TEXT), term, holdover. `ag_deal_parties` (`:88`): roles buyer/co_buyer/seller/co_seller/lawyer/lender/other_agent (`b0_deals.js:12`). Registrant RECO + brokerage on `ag_users` (`:117`). **Missing:** unit, lot size, co-op brokerage + registration numbers as structured fields, numeric commission | n/a | Phase 1 owns this table | 1–2 | **Same table as R2.** Sequence it after 2A/2B |
| 6 | Auto-calculated values | **Partly.** Amounts in words specified in code for 2A (AI spec §2.5, "never by the model"). Not in source yet. **New:** "X banking days after acceptance" (needs an Ontario holiday calendar); HST wording enum | n/a | 2A | 1.5–2.5 | Holiday table maintained yearly |
| 6b | "Buyer/seller initials blocks" | **Conflicts** with the live rule `AG_DEAL_RULE` (`b0_deals.js:18`): never place, draw or type initials or signatures for anyone | Only e-sign *tab placement* (2B, AI spec §7.2) is allowed | 2B | 0 (as signer tabs) | Not deliverable as "auto-filled initials" |
| 7 | AI intake: pre-fill, then ask only what's missing (≤ 8 questions) | **Exists.** `prefill_form` asks the next 2–3 grouped facts (`b0_deals.js:165`, `:504`). Fill-in-the-rest page in the PWA (`b0_agent_client.js:913-967`). MLS pre-fill is thin: `agListingSimple` has no legal description, PIN or chattels (feed gap per MLS coverage audit) | For OREA, SkySlope's `importMls` fills PropTx MLS values inside the file | Phase 1 | 1–2 (eval to prove ≤ 8 questions) | SkySlope MLS import fills the feed gaps |
| 8 | AI picks the template (side + property type) | **New** (small) | SkySlope template id for OREA | — | 1 | Needs #2 |
| 9 | Clause library + schedule insertion | **New.** No clause table | Brokerage-authored clauses: ours. **OREA's own standard-clause wording may be licensed content** (Research to confirm). Writing into OREA Schedule A = SkySlope `PATCH /documents/{id}`, assuming Schedule A exposes a multiline dataRef (UNVERIFIED). "Depending on space": we can't measure SkySlope's rendering, only estimate characters per field | — | Library + suggestion rules + blanks + "custom" flag 4–6. Schedule insertion 2–3 | Admin role (#18) to approve clauses |
| 10 | Package generation | **Partly.** One form at a time via 2A `fill_form`. Combined PDF = pdf-lib `copyPages` (new) | OREA: SkySlope create file → add forms by `formIds` / apply template → MLS import → PATCH values (blocked). Non-OREA: pdf-lib in the Worker | Extends 2A | Non-OREA 3–4. SkySlope 5–8 (blocked) | NRGTech Worker is on Workers Paid (30 s CPU default, 128 MB): 17 forms × ~100–300 ms fill is fine. pdf-lib adds 206 KB gzipped (measured: 525 KB min / 206 KB gz) to a Worker at 888 KB gz |
| 11 | Review screen: checklist, key terms, warnings, edit on the page | **Partly.** Deal page + per-form review page (UX spec Screens 5, 89-123). **New:** package checklist, conflict warnings (closing before a condition deadline, irrevocable already passed, missing deposit) | Edits to OREA fields happen in SkySlope or via PATCH | Extends 2A review page | Field-list edit + warnings 3–5. **Editing directly on the rendered PDF: +5–8** | pdf.js in the PWA (bundle and CSP check) |
| 12 | Approve gate | **Exists.** `ag_approvals` (`:76`) + `agApprovalSend` (`:990`). `form_row_id` column already added for esign (`:114`) | — | 2B adds kind `esign` | 1 (package-level approval) | 2B |
| 13 | Send: combined PDF, email attachment, DigiSign, DocuSign, NexOne | PDF export **exists** (documents engine, R2, `/api/documents/<id>/file`). Email attachment **exists** but `AG_ATTACH_MAX` = 3 MB (`:1473`); bigger files go as a link, while F3 requires "PDF attached, not just a link". DocuSign = 2B. DigiSign = SkySlope envelope + Sign Now URL; the API does not document sending to signers, so the agent taps Send in DigiSign. **NexOne: no API** | DigiSign is inside SkySlope | 2B (DocuSign); SkySlope slot reserved in 2B | Package attach > 3 MB (Graph upload session) 1–2. SkySlope envelope 3–4 (blocked). NexOne: manual download only | SkySlope credentials. DocuSign secrets (3, not yet set) |
| 14 | Track → deal stages | **Partly.** 2B webhook updates `ag_forms.esign_status` | SkySlope signed-documents webhook | 2B | 1–2 | 2B + R2 stages |
| 15 | Counter-offers, amendments, waivers, notices of fulfillment | **New.** These are OREA forms (APS sign-back, Amendment, Waiver, Notice of Fulfillment) | **SkySlope-only** | — | 4–6 (blocked) | SkySlope; deal versioning (#16) |
| 16 | Version history (every form version, who changed what) | **Partly.** `ag_forms` rows + R2 `filled_key`/`signed_key` (`:90`); `ag_events` free-text log via `agLog` | — | — | 3–4 (shared with #19) | — |
| 17 | Listing packages (seller) | **Partly.** `AG_FORM_TYPES` already has bra/listing (`b0_deals.js:13`); `kind: sell` | OREA Listing (200) / BRA (300) via SkySlope | — | 2–3 | SkySlope for OREA |
| 18 | Permissions: brokerage admin / team lead / agent | **New.** NRG Agent roles are only `owner`/`member` (`b0_agent_app.js:719`, `:805`). Every data query is scoped `user_id = ?` (97 in `b0_agent_app.js`, 13 in `b0_deals.js`, 10 in `b0_docs.js`). No team or office objects | — | Cross-cutting with R2 + F4 | **8–12, once for all three specs** | PIPEDA review of who-sees-what |
| 19 | Audit trail (who, what, when) | **Partly.** `ag_events` (`:67`) with free-text detail, e.g. `deal_status` (`b0_deals.js:625`) | — | — | in #16 | — |
| 20 | PackageVersion storage | **Partly.** R2 `FILES` + `ag_forms` keys; no package table | — | — | 1–2 | — |

**F3 by phase:**
- **P1 MVP (buyer offers, RES Urban + Condo): 30–45 dd.** 10–15 of those days are blocked on SkySlope credentials.
- **P2 (counter-offers, waivers, e-sign, pipeline sync, start from chat): 13–19 dd.** The DocuSign half is already counted in forms 2B and not repeated here.
- **P3 (listings, rentals, commercial, multi-brokerage): 12–18 dd**, or 18–28 with the flat-scan editor. The role model (8–12) is counted once, in R2 P3.

Narges's open questions, answered from the code:
1. **Which platform?** SkySlope (PropTx), through its partner API.
2. **Fill existing fields or overlay?** OREA: neither by us; SkySlope fills by dataRef. Her own forms: AcroForm fill with pdf-lib. Overlay on flat PDFs only with a placement editor.
3. **DigiSign / NexOne?** DigiSign via SkySlope, pending credentials. NexOne has no API, so manual only.
4. **Where is client data stored, and is it encrypted?** Client and deal data is in Cloudflare D1 (encrypted at rest by the platform; deal and party columns are not encrypted by our app). Connection credentials are additionally AES-GCM sealed (`:295-327`). Filled PDFs are in R2.
5. **Time for Phase 1?** See P1 above.

One specific trap: OIH's `DOC_LIBRARY` holds OREA Form 410 with 123 AcroForm fields, byte-identical (`project_email_document_library`). It is technically fillable by pdf-lib, but under the decided constraint it must **not** be filled by our code. It may still be attached as a blank, as today.

## B. R2 — Deals Pipeline Module

### Schema: spec vs live `ag_deals` (`b0_agent_app.js:86`, migrations `:111-112`)

| Spec field / table | Live today | Gap |
|---|---|---|
| pipelines (buyer / seller / rental / custom) | `ag_deals.kind` buy/sell/lease (`b0_deals.js:10`) | New `ag_pipelines` table; kind maps to a default pipeline |
| stages (name, colour, order, win %, is_closed, required fields) | `ag_deals.status` draft/offer/conditional/firm/closed/dead (`b0_deals.js:11`), fixed list | New `ag_stages`. **`status` must stay**, because Phase 1/2A/2B logic reads it (`agDealSyncTasks` `:183`, filters `:602-606`, pills `:31`). Add `stage_id` and keep `status` derived from the stage's type |
| deal name | derived from address (`agDealTitle` `:28`) | Optional column |
| address, mls_no | `property_address`, `property_city`, `property_mls` | — |
| price | `price` INTEGER | Rent per month needs a `price_period` |
| commission amount / % | `commission` **TEXT** (free text, for the form) | New numeric `commission_amount`, `commission_pct` |
| agent / brokerage split | none | New `ag_deal_agents (deal_id, user_id, split_pct)` |
| projected close | `completion_date` (≈ projected) | Reuse |
| actual close, final price | none | New columns; Close dialog |
| firm date / condition deadlines | `conditions_json [{type, deadline}]`; deadlines already become tasks (`agDealDates` `:172`) | Exists |
| contacts (buyers, sellers, lawyer, lender) | `ag_deal_parties` + `client_id` | Exists |
| agents (one or more) | `user_id` (single owner) | `ag_deal_agents` |
| lead source | `ag_clients.source` (`:125`), `ag_approvals.lead_source` (`:76`) | Copy onto the deal at create |
| status open/won/lost/archived | `dead` ≈ lost | `outcome` + `archived_at` |
| office_id, brokerage_id | `tenant_id` only; **no office or team object** | New (role model) |
| custom_fields JSON | `property_json` exists for other use | `custom_json` |
| deal_stage_history | `ag_events` row `deal_status "#id status"` (`b0_deals.js:625`): no from-stage, not queryable for velocity | New `ag_deal_stage_history` |
| notes, tasks, documents | `ag_notes` via the client, `ag_tasks` with `source = deal:<id>`, `ag_forms`/`ag_documents` | Exists |

### Features

| Feature | NRG Agent (recommended) | OIH admin (alternative) | Size (dd) |
|---|---|---|---|
| Board with columns, counts, $ totals | Today a list with filter chips (`b0_agent_client.js:852-862`), and the server builds counts in JS after an N+1 forms query (`b0_deals.js:600-603`, a known QA nit). Totals = one `GROUP BY stage_id` D1 query | No deals at all in OIH; new D1 tables + admin panel | API + aggregates 1–2 |
| Drag and drop | **No drag code exists** in either client (only a lightbox swipe at `worker.js:24894`). The PWA is a phone-first single column. Needs pointer-event drag with long-press, auto-scroll and a keyboard/"Move to…" fallback for accessibility; on a phone a stage chip on each card is the realistic main path | Same work, desktop-first, plus the phone layer (`worker.js` mobile CSS from `:32348`, bottom tabs `:32890`) | 5–8 |
| Add / edit / close deal, red overdue date | Deal page + `save_deal` exist; add Close dialog (actual date, final price, commission) | All new | 2–3 |
| Agent filter (Everyone / mine / agent / team / office) | Solo: trivial. Team: needs role model | OIH admin users are KV `admin:user:<email>` with no role (`getAdminSessionUser` `worker.js:1943`); inquiries have no assignee | 0.5 solo; team in P3 |
| Pipeline settings (pipelines, stages, win %, default commission %, custom fields, required fields per stage, visibility) | New owner-only screen | New | 5–8 |
| Reporting: value by stage, forecast by month (weighted), closed volume/GCI net of splits, leaderboard, conversion/velocity, overdue, lead-source ROI | D1 aggregates; velocity needs the history table from P1 | Same | 5–8 |
| CSV / .xlsx export | CSV trivial; .xlsx is feasible without a library (`b0_docs.js` already writes OOXML zips for Word/PowerPoint) | CSV pattern exists (`/admin/waitlist/export` in NRGTech admin) | 0.5–1 (+1–2 xlsx) |
| Stage automations (task, email/text template, DigiSign envelope) | Tasks: precedent `agDealSyncTasks`. Email/text: must create an `ag_approvals` draft, **never auto-send** (autopilot is lead-reply only, `agLeadProcess` `:922`). Envelope = 2B/SkySlope | Tasks/automation framework absent | 3–5 (+1–2 envelope, blocked) |
| Lead-source auto-outreach banner | Sources = website lead key categories, SMS, FUB `source`; "covered" = autopilot/approval drafting on for that source | Inquiry categories (`INQUIRY_STATUS_FLOWS` `worker.js:5512`); no auto-responder model | 2–4 |
| Multi-office / brokerage roll-ups | No office, team or brokerage objects; pricing has segments solo/team/brokerage with `maxAgents` only (`offer_2027.json`). The "brokerage CRM with 10 offices" does not exist as a product | n/a | 8–12 (role model, shared) |
| NexOne creates/updates deals | No API | No API | Not deliverable |

### Follow Up Boss

- **OIH Worker** reads FUB `events` (`worker.js:1319`, `:5389`), `people` with all fields (`:6444`), `customFields` (`:6223`), `identity` (`:5465`), and edits/deletes people from Subscribers (`:11258-11267`).
- **NRG Agent** imports FUB people read-only into `ag_clients` (`agFubSync` `:1382`, tenant-scoped `fub` connection).
- **Neither touches FUB deals or pipelines.** FUB's public API documents deal and pipeline resources; I did not call them (no external calls in this review), so access with the `royallepage436` key is UNVERIFIED.
- Options:
  - **(a)** Keep FUB as the deal system and show FUB deals read-only: a cursor import into `ag_deals` in the `agFubSync` pattern, **3–5 dd**. This also answers Narges's "import from FUB at launch" question.
  - **(b)** Two-way sync: 6–10 dd, with conflict risk.
  - **(c)** Build R2 and stop using FUB Deals.
- (a) is cheaper than R2 P1 only if Narges keeps working in FUB. It cannot carry forms status, conditions or commission splits we add.

**R2 by phase:**
- **P1: 14–21 dd.** Schema + migration + status/stage bridge 3–5, API 1–2, board 5–8, forms 2–3, solo filter 0.5, journey + harness + QA 2–3.
- **P2: 11–19 dd.**
- **P3: 14–23 dd**, including the role model 8–12 that F3 and F4 share. Plus the optional FUB import (3–5).

## C. F4 — dashboard redesign, widget by widget

Data sources: **OIH** = `worker.js` D1 `inquiries` (category, name, email, phone, message, details_json, status, created_at, folder; insert `:1539`, folder `:5556`), `inquiry_activity` (`:7173`; types status_change, draft_sent, inbound_reply, …; since 2026-08-31), `mailbox_messages` with outbound from `sentitems` (`:56824`, `:56884`), `haipa_drafts` (`:8334`), `agent_sold_listings` (`:24203`), `MY_LISTINGS` code constant (`:24097`), Calendly (`handleAdminCalendar` `:8220`), Cloudflare traffic analytics (`:8306`), Google/Meta Ads report tabs, FUB occasions. **NA** = NRG Agent `ag_*` + `agTodayData` (`b0_agent_app.js:2760`).

| Widget | Where the data is | State | Size (dd) |
|---|---|---|---|
| GCI this year vs goal | Nowhere. `agent_sold_listings` has close price but no commission; `ag_deals.commission` is TEXT | **New** (needs R2 numeric commission + a goals table) | 1–2 after R2 |
| New leads + not contacted | OIH inquiries (status `new`, not archived) | **Exists** | 0.5 |
| Speed to lead | OIH: median of inquiry `created_at` → first `draft_sent` / status `replied` / outbound `mailbox_messages` to that email. NA: `ag_approvals.created_at → sent_at` for lead replies. Calls and phone texts are invisible; history only from 2026-08-31 | **Partly** (computed, approximate) | 1–2 |
| Active buyers | FUB person stage (people with all fields) or NA `ag_clients.kind/stage`; OIH itself has no "active client" concept | **Partly** | 1 |
| Active listings, 30+ days | `MY_LISTINGS` + live SimplyRETS (DOM). Showings: only `showing_booked` status on listing inquiries; no showing records or feedback | **Partly** | 1 |
| Closing in 30 days + volume | NA `ag_deals.completion_date` + price; nothing in OIH | **Needs bridge** OIH → NA (read endpoint keyed by the existing `NRG_AGENT_LEAD_KEY`, the library bridge in reverse) | 2–3 bridge |
| Needs you today (ranked) | OIH: inbox waiting-on-Narges badge, pending `haipa_drafts`, occasions in 7 days. NA: `agTodayData` is exactly this (overdue/today tasks, stale clients, approvals, mail, texts) | **Partly**; ranking new | 2–3 |
| "Seller lead opened your email twice" | No open tracking on Outlook/M365 sends; Resend is wired for inbound only (`:7083`) | **Not available** without tracking pixels (privacy/CASL review) or Mailchimp campaign activity | — |
| Today's schedule | OIH: Calendly only. The OIH Graph app reads mail, not calendars. NA reads Outlook + Google calendars | **Partly** (OIH) / **Exists** (NA) | 0.5 |
| Pipeline strip (New lead → Contacted → Appointment → Active client → Conditional → Firm → Closed) | First three from inquiry statuses (new / replied / meeting_booked); Active client from FUB/NA; last three from deals | **Partly**; mixes three sources. **Note:** this "pipeline" is a contact funnel, not R2's deal pipeline; the two need one definition | 1–2 (+ bridge) |
| Website lead engine (HAI chats, home evaluations, mortgage calc) | Inquiries by category (home_evaluation, hai_report, live_chat). **HAI chat sessions are not logged anywhere.** **Mortgage calculator has no server round-trip by design** (no leads, no counts) | **Partly**; two counters need instrumentation (D1 `app_state`, never KV) | 1–2 |
| Marketing this week | Blog posts API (count), Market Update draft status, Google/Meta spend from the existing tabs. Weekly blog goal: new setting | **Mostly exists** | 1–2 |
| Stay in touch | Occasions (FUB birthdays/anniversaries + 7-day digest) exist; "past clients not touched 90 days" from FUB stage/last activity (partly); HAIPA check-in drafts exist | **Mostly exists** | 1 |
| Team: unassigned leads, routing rules, no-reply reassign | No assignee on inquiries, no roles on admin users (KV), no rules table; a reassign check would be a cron, which must write D1 only | **New** | 6–9 |
| Team: agent performance table | Needs per-agent attribution of leads, replies, appointments, deals | **New** | 3–5 |
| Team: approvals (missing documents, conditions in 48 h, listings > 30 days without price review, commission splits) | Conditions = NA `conditions_json`; missing documents need a per-deal checklist (F3); splits = R2 P2; price review = new event | **New** | 4–6 after R2/F3 |

**Sidebar renames vs today** (`renderAdminDashboardPage` `worker.js:32174`, nav `:32521-32535`; the 15 panels are HAIPA, Inbox, Live Chat, Subscribers, Sold Listings, Market Update, Blog, Calendar, Analytics, Google Ads, Meta Ads, Video Studio, Google Business, Integrations, Account):

| Mockup item | What it means in code |
|---|---|
| Content Studio, Ads | Pure regroups of existing panels |
| Contacts | Subscribers + inquiry people. There is no unified contacts table; Subscribers aggregates FUB/Mailchimp live |
| Inbox & Live Chat, Settings & Integrations | Merges of two panels each |
| Tasks & Calendar | OIH has **no tasks table**; new |
| Listings & Showings | New; listings live in a code constant today |
| Pipeline, Transactions & Conditions, Goals & GCI | New; need deals |
| Team | Invite exists (`handleAdminInvite` `:1906`); roles are new |
| HAIPA | No longer a panel; "Ask HAIPA ⌘J" overlay. Its drafts queue needs a new home |

The phone bottom tabs (Inbox / HAIPA / Chat / Calendar / More, `:32890`) must be re-mapped too. "Solo · Pro plan" is an NRG Agent concept; OIH admin has no plans.

**F4 sizes:**
- **Existing-data Today page in OIH: 7–10 dd** (desktop + phone layer, smoke checks, render + `new Function()` of every inline script).
- **Sidebar regroup and rename only: 1–2 dd.** Real merges plus Tasks plus a D1-backed Listings & Showings manager: 8–12 dd.
- **Full mockup: 40–55 dd**, on top of R2 P1 (deals) and the shared role model.

## D. Cross-cutting

| Topic | Fact | Consequence |
|---|---|---|
| NRGTech Worker size | `nrg-ai/src/worker.js` 2.43 MB raw / **888 KB gzipped**; Workers Paid (10 MB limit) | pdf-lib (+206 KB gz measured) fits easily |
| OIH Worker size | `worker.js` 7.2 MB raw / **2.41 MB gzipped**; OIH is on the Free plan (Workers Paid decision still open in `_team/STATUS.md`). Cloudflare's published Free limits: 3 MB compressed script, 10 ms CPU per request | **80% of the size cap is used.** A big admin rewrite (F4 full) or any PDF library in OIH could hit the cap and fail the upload. Do not put pdf-lib in OIH. Decide Workers Paid ($5/mo) before F4 full |
| KV writes (OIH) | Free plan, 1,000 writes/day; admin sessions and users already live in KV | Goals, routing rules, counters, assignment and deals go to D1 (`app_state` exists at `:1157`); crons and pollers write D1 only; `guardKvQuota` stays |
| D1 | Aggregates for column totals and reports are cheap at realtor scale | Index `ag_deals (tenant_id, stage_id)` and history `(deal_id, changed_at)` |
| CPU (NRGTech) | 30 s default on Paid; 8-round tool loop, 60 k-char tool result clip (`worker.js` runClaudeToolLoop) | Package fill split per form or per request; "prepare offer" chat = 2 turns |
| Template-literal gotcha | OIH admin page is one backtick template (`:32174`) | Every new OIH page script: no backslash regex escapes, no backticks, no `${`, no `\u`; render with `_checks/preview/render_pages.cjs` and add a smoke check per new block/route |
| Attachments | `AG_ATTACH_MAX` 3 MB (`:1473`) | Multi-form packages need a Graph upload session to stay "attached, not a link" |
| Bindings | NRGTech `bindings.live.json` = **25** (23 secrets + D1 + R2), not 9 as in the Tech charter; 2B adds 3 DocuSign secrets → 28 | Update the charter/deploy expectation |
| Two writers | Forms 2A/2B will edit `b0_deals.js`, `b0_agent_app.js` (`agEnsureTables` `:55`, `AG_TOOLS` `:2298`, `agApprovalSend` `:990`, `agTodayData` `:2760`) and `b0_agent_client.js` (deal page, Today) | **Wait for the forms chats to finish (or fold the work into that chat):** all of F3; R2 P1 schema/status bridge and deal page; F4 items that change NA Today or `ag_deals`. **Can start in parallel:** F4 existing-data Today in OIH `worker.js` (under DEPLOY-LOCK and after the ~1,050 uncommitted OIH lines from other chats are deployed or parked), SkySlope dataRef mapping design (paper only), role-model design (paper only) |

## Risks

1. **SkySlope gate and supersession.** F3's value is OREA offers, and that path is blocked on partner credentials with unknown terms and price. Two traps: building our own OREA library or packages that SkySlope Broker Templates already provide, and a brokerage admin uploading OREA blanks into "our" library (OREA said third-party tools must integrate through a licensee's backend). Build an upload guard and keep F3 P1 for non-OREA forms until credentials arrive.
2. **No role, team or office model.** Team view, agent filters, brokerage roll-ups and F3 permissions all need it. It cuts across ~120 `user_id`-scoped queries. Visibility added wrongly is a PIPEDA leak. Design it once (tenant → office → team → user, roles owner/office_admin/team_lead/agent), QA it independently, and build it before any team-visible feature.
3. **Platform split and limits.** The specs say "NRGTech Admin Panel", the mockups are the OIH admin, and deals live in NRG Agent. Building deals in OIH creates two sources of truth next to the forms program. Building the dashboard in OIH needs a cross-account read bridge, and OIH is at 80% of the Free-plan script cap with a 1,000/day KV write limit. Recommended: deals in NRG Agent only, OIH reads summaries.

Smaller risks:
- Narges's mockups are desktop-only, but she uses the admin on her phone.
- The two "pipeline" definitions (F4 contact funnel vs R2 deal stages) conflict.
- Speed-to-lead will look worse than reality, because phone replies are invisible.
- Clause-library wording may be licensed content (Research).

## Not deliverable as written

1. Uploading, mapping, filling or overlaying **OREA** forms by our code (F3 §2–3, Phase 1 MVP for OREA templates). This works only through SkySlope.
2. "Buyer/seller initials blocks" auto-calculated: conflicts with the live never-sign/initial rule. Only e-sign tab placement is possible.
3. "Send through DigiSign with signature spots placed", fully by API: SkySlope documents envelope creation and Sign Now, not sending to signers. The agent taps Send.
4. NexOne send and NexOne-driven deal updates: no API. Manual download only.
5. "Generated PDF matches the original layout exactly" for **flat scans**: not guaranteed without a human field-placement editor.
6. R2 "brokerage CRM across 10 connected offices": no such product or data model exists.
7. F4 "Seller lead opened your email twice" without open tracking. "Mortgage calc" as a lead source: the calculator never reaches the server.
8. "Email with the full package attached" above 3 MB, until the upload-session work is done.

No test records were created. Nothing was deployed or edited except this file.
