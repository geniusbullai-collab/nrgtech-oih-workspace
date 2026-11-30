# Decision memo — Narges's admin specs: AI Forms & Offer (F3), Deals Pipeline (R2), dashboard redesign (F4)

_Rome, chat 5 of Narges's feedback of 2026-11-23. Written 2026-11-24. Review only: no code changed, no vendor contacted. **Status: all six recommendations in §6 accepted by Roozbeh on 2026-11-24.**_

**Inputs:**
- Narges's three artifacts, extracted to `_team/reports/2026-11-23-admin-specs-review/`.
- Five specialist reports in that folder: `uiux-report.md`, `research-report.md`, `tech-report.md` (read-only), `ai-model-report.md`, `design-report.md`.
- Design's preview of the recommended Today page: `F4-recommended-preview.html`, with screenshots at 1280 px and 390 px.

## 1. The answer

Narges's specs describe the right product, but most of it belongs in **NRG Agent**, not in an admin panel. A large part already exists there: the deal record, intake questions and a fill page, live since 23 Nov.

**"The AI fills the OREA forms" is not deliverable today.**
- OREA owns the forms. On 2026-11-23 it told us that third-party tools must go through a licensed provider's back end, and that new licences are on hold.
- Narges's safeguard is "the brokerage uploads its own forms". That does not fix it, because OREA's terms bind the platform that fills the forms, not the person who uploads them.
- The nearest legal path is described in §2.

**Recommendation in one line per spec:**

| Spec | Recommendation | Why |
|---|---|---|
| **F3** AI Forms & Offer | **Merge into the forms and e-signature program.** The OREA half goes through SkySlope and waits for its credentials. The non-OREA half joins Phase 2A, which is already in build. Drop the form uploader, field mapper and "AI on flat scans" for OREA forms. | About half of F3 is live or already specified. The rest is OREA work, which only SkySlope may do. |
| **R2** Deals Pipeline | **Build in NRG Agent as a phone-first list with stage chips, after forms 2A and 2B land.** Defer the drag-and-drop board, settings, reports, automations and multi-office features. First decide whether Narges keeps Follow Up Boss Deals. | The deal record is already live. A second deal store in an admin panel would create two sources of truth. 520 px drag columns do not work on her phone. |
| **F4** Dashboard | **Build a phone-first "Today" home in the OIH admin, using only data we have.** This is design's preview. Defer GCI, goals, closing-in-30-days and the Team view. | Real numbers can be shown now. The rest has no data anywhere yet, and OIH has one agent. |

**Which panel each spec targets** is still Roozbeh's open question. The specs say "NRGTech Admin Panel" while the mockups show the OIH admin. Every specialist independently reached the same answer:
- **F3 and R2:** NRG Agent.
- **F4 solo Today page:** OIH admin, with links into NRG Agent deals.
- **F4 Team view:** NRG Agent's Team plan, later.
- **NRGTech admin:** none of the three. It is NRGTech's own sales back office (waitlist, customers, proposals).

This memo assumes that answer.

## 2. The OREA constraint and the nearest legal path

**What we may not do.** Our code may not do any of the following to OREA forms:
- host, upload or show them
- detect fields, map them or fill them
- overlay text on them

This covers the purchase agreement (APS), schedules, amendment, waiver, notice of fulfilment, buyer representation agreement and listing agreement. OREA's standard clause wording is covered by the same terms. A dated source for each point is in `research-report.md` §A1.

**What gets Narges almost all of the way there:**

1. **She talks to NRG Agent once.** The agent asks the missing facts two or three at a time, as `prefill_form` already does. The answers go into the live deal record.
2. **OREA forms are filled inside SkySlope, through SkySlope's partner API.** SkySlope's form library is bundled with her board membership. The API now documents:
   - creating a file
   - applying the brokerage's template, by ID
   - importing MLS® data
   - filling fields one by one
   - opening a DigiSign signing link
   Narges then opens SkySlope, checks the forms and presses Send. The API does not document sending to signers, so that last tap stays hers.
   - **Blocker:** partner credentials. The follow-up to SkySlope Partnerships is drafted in `2026-11-23-skyslope-followup.md`.
3. **Non-OREA documents are filled by NRG Agent itself** (Phase 2A), with the broker of record's written permission. This covers the brokerage's own FINTRAC ID records, politically exposed person and receipt-of-funds records, deposit receipt, brokerage schedules and the deal sheet. Research found that about half of a Royal LePage Team Realty package is non-OREA, from the brokerage's own 2023 required-documents sheet.
4. **Until SkySlope credentials arrive:**
   - NRG Agent produces the deal sheet: key terms, conditions with dates, and amounts in words.
   - Narges types those into SkySlope herself. That still saves most of the re-typing she describes.
   - The DocuSign route (Phase 2B) sends and tracks any PDF she exports.
5. **Status comes back to the deal.** Signed and conditions-waived updates arrive by webhook from DocuSign now, and from SkySlope later.

**New gates from RECO.** RECO published guidance on registrants using AI on 2026-10-22.
- **Client consent:** the client must give written consent before their confidential details go into an AI tool. I read this on RECO's page.
- **Broker approval:** RECO recommends checking that the tool "aligns with company policy and has Broker of Record approval". Rome verified this on 2026-11-24 on RECO's bulletin page (reco.on.ca/agents-and-brokerages/reco-bulletins/reco-guidance-use-of-artificial-intelligence/); it is one of five recommended checks, while the client's written consent is phrased as a must.
- **Effect on NRG Agent:** both gates are needed before forms go to real clients. Nothing in the guidance prohibits AI drafting, and the agent remains accountable for the result. That matches F3's "agent approves everything" rule.
- **Decision (Roozbeh, 2026-11-24): client AI consent is required before a client's data goes into the forms work. Clients already in NRG Agent (about 1,754 imported from Follow Up Boss and Mailchimp) are not asked for consent now. The lawyer is asked to confirm this (lawyer brief, question (c) 3).**

**Clauses.**
- **What the AI may do:** pick clauses from a library the brokerage has approved, and fill their blanks with facts the agent gave.
- **What it may not do:** write or reword clause text.
- **Custom clauses:** a custom clause is the agent's own words, labelled as such.
- **Why:** the Law Society Act exemption for drafting covers the registrant, not NRGTech.
- **Lawyer check:** three questions for one short lawyer engagement are in §6.

## 3. F3 — AI Forms & Offer Module, feature by feature

Sizes are developer-days on top of what is live and already planned. They come from `tech-report.md` §A.

| Feature | Recommendation | Reason | Size | Depends on |
|---|---|---|---|---|
| Intake: prefill, then ask only what's missing (her 8 questions) | **Merge into the forms program** | Live today as `prefill_form`. Four gaps: an irrevocable default, deposit timing (only 3 choices today), condition day counts, and changes to chattels | 2–4 | Forms chat; after 2A |
| Standard deal fields | **Exists** | The live deal record matches her field list almost 1:1. The MLS® feed has a PIN but no legal description, so the agent supplies that | 0 | — |
| Auto-calculated values (amounts in words, banking-day deadlines, HST wording) | **Merge (2A)**, calculated by code, never by the model | Her "100% correct" test can only be met by code. Banking days need an Ontario holiday table | 1.5–2.5 | 2A |
| Form library: upload, versioning | **Non-OREA only, merge (2A).** **OREA: not deliverable as written** | OREA licence. SkySlope already holds the OREA library and the brokerage templates. Needs a guard that refuses OREA blanks at upload | 2–3 + guard | 2A |
| Templates/packages with required, optional and "only if" rules | **OREA: superseded by SkySlope broker templates.** Non-OREA packages: **defer** | Her "RLP Team" packages very likely already exist in SkySlope (one question to Narges, §7) | 4–6 later | SkySlope; Narges's answer |
| Field detection on flat scans; AI field mapping with an admin confirm screen | **Not deliverable as written** for OREA. Non-OREA AcroForm mapping is **in 2A**. Flat scans: **drop** ("export the fillable version") | SkySlope gives every field an ID, so no detection is needed. Vision mapping is imprecise | 0 (2A) | — |
| Initials blocks auto-filled | **Not deliverable** | Conflicts with the live rule that NRG Agent never places initials or signatures. Only e-sign tab placement is allowed | — | — |
| Clause library with schedule insertion | **Defer** until SkySlope is live, then build as "My clauses", brokerage-approved wording only | Licensing and the law-practice line (§2). "Depending on space" cannot be measured in SkySlope's rendering | 3–5 later | SkySlope; lawyer answer; Narges's clause list |
| Review screen | **Merge into the deal page:** key-terms card, conflict warnings, package checklist, then hand off to SkySlope | Showing each OREA form filled and editable in our UI is the one thing we may not do. A real fill-and-review page exists only for her own PDFs (2A) | 3–5 | 2A |
| Approve gate | **Exists** | One-tap approval is live. 2B adds an approval step before anything goes for e-signature | 1 | 2B |
| Send: PDF, email attachment, DigiSign, DocuSign, NexOne | PDF and email **exist**. DocuSign = **2B**. DigiSign = **SkySlope** (blocked). NexOne = **not deliverable** (no API; manual upload) | Email attachments are capped at 3 MB today. Larger packages need an upload step to stay "attached, not a link" | 1–2 for large attachments | 2B; SkySlope |
| Counter-offers, amendments, waivers, notices | **Defer, SkySlope only** | All OREA forms. The AI can work out what changed; SkySlope fills the form | 4–6 (blocked) | SkySlope |
| Listing packages | **Defer, SkySlope only** for OREA forms | Same reason | 2–3 (blocked) | SkySlope |
| Brokerage admin, team lead and agent permissions | **Defer.** Design one role model for F3, R2 and F4 together | NRG Agent has owner and member roles only. About 120 queries are scoped per user. A wrong role design leaks client data | 8–12 once | Team plan demand |
| Client AI consent step (RECO) | **Build with 2B**, before real clients | New RECO gate. The written consent is stored on the deal | 1–2 | Wording reviewed by content |
| Broker of record approval (RECO) | **Roozbeh or Narges to obtain**, one letter | New RECO gate. It also unlocks filling the brokerage's own non-OREA forms | — | Narges's broker |

**F3 in total:** about half is live or already in 2A/2B. The rest is about 10–15 days, blocked on SkySlope, plus the deferred items above. Tech's full F3 phases are 30–45, 13–19 and 12–18 days. Those overstate what is left once the superseded items are removed.

**Narges's own open questions, answered:**
1. **Which platform?** SkySlope, the one in her board bundle, through its partner API. No manual PDF upload for OREA forms.
2. **Fill fields or overlay text?** We do neither on OREA forms; SkySlope fills them. Her own forms are filled by field (2A).
3. **DigiSign and NexOne?** DigiSign is reachable through SkySlope once we have credentials. NexOne has no API, so uploading there stays manual.
4. **Where is client data stored?** In Cloudflare D1, which the platform encrypts at rest. Filled PDFs are in R2. Deal columns are not separately encrypted by our app. Research recommends field-level encryption for ID numbers before FINTRAC records go in.
5. **Phase 1 time?** The non-OREA and deal-page parts ride on 2A and 2B, already in build. The OREA part starts on the day SkySlope credentials arrive, and is about two to three weeks of work after that.

## 4. R2 — Deals Pipeline Module, feature by feature

Sizes come from `tech-report.md` §B. The phone design is in `uiux-report.md` §4.1.

| Feature | Recommendation | Reason | Size | Depends on |
|---|---|---|---|---|
| Home of deals | **NRG Agent's live deal record, extended.** Not a new store in any admin | Deal kind, status, price, close date, conditions and parties already exist and feed forms 1, 2A and 2B | — | — |
| Pipelines by kind (Buyers, Sellers, Rentals) | **Build (P1)** | Already the deal's kind. Rentals kept separate so rents don't inflate sales totals, as she says | in P1 | — |
| Stages | **Build (P1)** with Ontario stages: Draft, Offer, Conditional, Firm, Closed, Lost | R2 copies Follow Up Boss's "Pending". Her own F4 mockup and the live code use Conditional and Firm | in P1 | Narges agrees (§7) |
| Phone view: kind chips, stage chips with count and $ total, list, "Move to…" sheet | **Build (P1)** | Works at 390 px. Uses Narges's column totals idea | in P1 | — |
| Numeric commission (amount or %), actual close date and final price, stage history, overdue in red | **Build (P1)** | Needed for every total and forecast. Commission today is free text for the form | in P1 | — |
| R2 P1 total | **Build after forms 2A/2B are deployed** | The forms chats edit the same deal files. Two writers would collide | ≈10–15 (tech's 14–21 minus the drag board) | Forms chat done |
| Drag-and-drop board with 520 px columns | **Defer**; an optional desktop view later | Does not work on a phone. No drag code exists anywhere | 5–8 later | — |
| Follow Up Boss Deals | **Decide first (§7).** If she uses FUB Deals, import them read-only into NRG Agent | FUB already has pipelines, commission and splits, and its API reads and writes deals. Roozbeh's 2026-11-24 rule makes FUB the contact record. Narges's key may not be the account owner's, which webhooks need (unverified) | 3–5 | Narges's answer; key check |
| Pipeline settings, custom fields, required fields per stage | **Defer (P2)** | A one-agent business needs fixed defaults first | 5–8 | P1 |
| Reports: value by stage, forecast, closed volume and GCI, velocity, overdue, lead-source ROI, CSV/xlsx | **Defer (P2)** | Needs P1's numeric commission and stage history first | 5–8 + 1–3 | P1 |
| Stage automations | **Defer (P2/P3), drafts only** | Entering a stage may create a task or an approval draft, never a send | 3–5 | P1 |
| Lead-source auto-outreach banner | **Defer** | Useful, but it is a lead feature, not a deals feature. Belongs with chat 2's lead routing work | 2–4 | Chat 2 |
| Agent, team and office filters; brokerage roll-ups across "10 connected offices" | **Not deliverable as written.** The role model is deferred (§3) | No team, office or brokerage objects exist, and there is no brokerage CRM product | 8–12 (shared) | Team plan |
| NexOne creates or updates deals | **Not deliverable** | No API | — | — |

**Narges's R2 questions:**
- **Weighted forecast?** A setting, not AI. Default to raw totals, weighting optional (P2).
- **Import from FUB at launch?** Yes, if she uses FUB Deals (3–5 days).
- **NexOne data?** Not possible; there is no API.

## 5. F4 — dashboard redesign, widget by widget

The recommended version is design's preview: `F4-recommended-preview.html`, screenshots `F4-recommended-preview-1280.png` and `-390.png`. It uses the OIH admin kit: off-black accent, slate and fog, Inter, no teal. It keeps her sidebar groups.

| Widget or idea | Recommendation | Reason | Size |
|---|---|---|---|
| "Good morning, Narges · N things need you" | **Build** | The count comes from inbox items waiting on her plus pending approvals | in page |
| New leads and not contacted | **Build** | Data exists (inquiry statuses) | in page |
| First reply median (her "speed to lead") | **Build, labelled "email replies"** | Phone calls and texts are invisible to us, so the full metric would mislead | 1–2 |
| Needs you today, ranked, one button per row | **Build**; ranking by code | The inbox badge, HAIPA drafts and occasions exist | in page |
| Today's schedule | **Build** (Calendly today) | Outlook calendar is not read by the OIH admin | in page |
| Inquiry stages strip | **Build** with the five inquiry stages that exist | Her 7-stage strip mixes contacts and deals. Conditional and Firm arrive with R2 | in page |
| My listings with MLS® number, days on market | **Build** | Listings and the feed exist. Showings are not recorded anywhere | in page |
| Where leads came from | **Build**; drop the mortgage calculator | The calculator never reaches the server, so it records no leads. HAI chat counts need a small counter (D1, never KV) | 1–2 |
| Marketing this week; Stay in touch | **Build** | Blog, Market Update, ad spend and occasions exist | in page |
| **Today page total**, sidebar regroup and phone tabs | **Build next in the OIH admin**, preview first, one change at a time | Real value now. Fits the phone layer (checked at 390 and 375 px) | **7–10 + 1–2** |
| Phone bottom tabs Today, Inbox, Chat, Calendar, More | **Build with the page** | Ask HAIPA already sits in the top bar on every screen. UX proposed keeping a HAIPA tab instead of Calendar; I chose design's version because nothing is lost | in page |
| "Subscribers" renamed "Contacts & Occasions" | **Build** | Also helps her question about Clients vs Subscribers | in page |
| GCI vs goal, active buyers, closing in 30 days, Conditional/Firm/Closed | **Defer** until R2 P1 plus a small read link from OIH to NRG Agent deals | No commission or goal data exists anywhere yet | 2–3 bridge + 1–2 |
| "Seller lead opened your email twice" | **Not deliverable** | No open tracking. Apple Mail preloads tracking pixels, and tracking needs a privacy disclosure | — |
| "HAIPA drafted both" weekly showing reports | **Not deliverable now** | No showings data, so HAIPA would invent counts. This is chat 3's weekly seller report, once showings data exists | — |
| Team view, Me/Team toggle, Invite agent, lead routing, commission splits, approvals | **Defer to NRG Agent's Team plan** and the shared role model | OIH has one agent. Chat 2 found the team features are not ready for a second agent yet | 13–20 later |
| Full mockup as drawn | **Not as drawn** | Drawn for 1440 px only. At narrow width, 970 px of sidebar comes before the greeting, and the team table loses 3 of 7 columns | 40–55 (not recommended) |

**Constraint for the OIH build.**
- **Size:** the OIH Worker is about 2.4 MB compressed, against the free plan's 3 MB upload limit. I measured this.
- **Today page:** fits as is.
- **Full mockup or any PDF library:** would not fit. Workers Paid has to be decided before then.
- **Order:** about 1,400 lines of undeployed OIH changes from other chats must be deployed or parked first. This follows the deploy lock rules.

## 6. Decisions for Roozbeh — DECIDED 2026-11-24

**Roozbeh accepted all six on 2026-11-24 ("Accept all six").** The panel answer is now settled:
- Forms & Offers (F3) and Deals (R2) live in NRG Agent.
- The Today page (F4) lives in the OIH admin.
- The Team view goes in NRG Agent later.
- Nothing goes in the NRGTech admin.

Follow-through drafts, nothing sent:
- Forms-program hand-off: `_team/briefs/2026-11-23-narges-feedback/F3-R2-handoff-to-forms-program.md`
- Broker-of-record letter: `_team/reports/2026-11-24-broker-of-record-approval-letter.md`
- Lawyer brief: `_team/reports/2026-11-24-lawyer-questions.md`
- Note for Narges: `_team/reports/2026-11-24-note-for-narges-admin-specs.md`

The OIH Today page build waits until the OIH backlog is deployed; Rome will open it as its own task.

The six decisions as recommended and accepted:

1. **Where each spec lives.** Deals and forms in NRG Agent, the Today page in the OIH admin, the Team view in NRG Agent later, nothing in the NRGTech admin. This is the open question from this chat; every specialist recommends this answer.
2. **F3 path.** Merge into the forms program as in §2 and §3. Say plainly to Narges that the OREA half waits on SkySlope, and send the drafted SkySlope Partnerships follow-up if not yet sent.
3. **RECO gates.** Ask Royal LePage Team Realty's broker of record for written approval of NRG Agent. Content and research will draft the letter on request. Also approve the client AI-consent step in 2B.
4. **Lawyer, one short engagement:**
   - (a) Does NRGTech supplying clause text or filling forms for registrants fall outside the Law Society Act exemption?
   - (b) Is sending an OREA form completed in SkySlope through DocuSign "applying functionality" under OREA's terms?
   - (c) What should the data-processing terms between NRGTech and a brokerage say?
   - Add (d): may the OIH admin keep attaching the blank OREA Form 410 it holds in its document library?
5. **Order of work.**
   - First, forms 2A and 2B finish.
   - Then R2 phase 1, in the forms chat or right after it.
   - The OIH Today page can run in parallel, once the OIH backlog is deployed.
6. **Workers Paid for OIH** before any large admin build. Not needed for the Today page.

## 7. Decisions and questions for Narges

Five short questions, in plain words. Ask them in Lux or in person:

1. When you open "Transaction Forms – RES Urban – RLP Team", which website are you in: SkySlope (where the DigiSign button is), NexOne, or something else? A screenshot is enough.
2. Do you use the Deals page in Follow Up Boss today? Should NRG Agent copy your FUB deals, or replace them?
3. Can the deal stages be named Offer, Conditional, Firm and Closed (the Ontario words) instead of FUB's "Pending"?
4. Here is your Today page redone for your phone (preview attached). Is this the right first version?
5. Your clause library: please list the 10 to 15 clauses you use most, in your brokerage's approved wording.

## 8. Follow-ups found during the review (outside this chat)

- **Public site wording (NRGTech).** The live NRG Agent page on nrgtech.ca shows the chat line "The Hendersons opened your listing email twice", from `nrg-ai/src/a2_site.js` line 174. Nothing in the product does this. I confirmed it on the live page. Needs content and tech, deployed through `deploy_worker.sh`.
- **Deal facts label (NRG Agent, forms chat).** The fill page labels MLS® number and property type as "from the MLS®" whenever a number exists, even when the agent typed them (`b0_deals.js` lines 134 and 137). I confirmed this.
- **Team sharing gap (chat 2).** Clients are stored per user although the team card says they are shared. This must be fixed before the Team view or any team feature.
- **Housekeeping:**
  - The OIH project brief lists a "Draw" tab in the OIH admin; it is the NRGTech admin's.
  - The Tech charter says 9 NRGTech bindings; there are 25.
  - The `claude-api` skill shows a stale Sonnet cache-read price, per ai-model's report.

## 9. What was verified, and what was not

**Verified by Rome:**
- Read all three artifacts in full.
- Checked all five reports exist on disk and spot-checked one or two claims in each:
  - Conditional and Firm stages in the live deal code.
  - Form 410 in the OIH library.
  - The live "opened your email twice" line.
  - The deal-facts labels.
  - OIH Worker size: 2,412,526 bytes compressed.
  - About 1,400 uncommitted OIH lines.
  - RECO's written-consent line on its page.
- Looked at both preview screenshots.

**Not verified:**
- Whether Narges's Follow Up Boss key can read FUB deals.
- Whether the RLP templates are in SkySlope or NexOne.
- SkySlope's handling of Schedule A clause fields.
- Model costs: estimates from a measured 2026-11-03 benchmark, not new runs. About US$0.12 per buyer offer package, about US$1.20 per agent per month at 10 deals.
- Nothing was tested on Narges's real phone.
