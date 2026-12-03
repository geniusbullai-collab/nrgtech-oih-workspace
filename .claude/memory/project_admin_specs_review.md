---
name: project_admin_specs_review
description: "2026-11-24 decision memo on Narges's three admin specs (F3 AI Forms & Offer, R2 Deals Pipeline, F4 dashboard mockups); recommendations, RECO AI gates, open decisions"
metadata:
  node_type: memory
  type: project
  originSessionId: ce245b9d-454f-4054-97b5-68c9ed940ef1
  modified: 2026-11-24T12:23:24.582Z
---

**2026-11-24: decision memo written; review only, nothing built.** Memo: `_team/reports/2026-11-24-admin-specs-decision-memo.md`. Spec extracts, five specialist reports and design's preview are in `_team/reports/2026-11-23-admin-specs-review/`. Narges wrote the specs on 2026-11-19 as Claude artifacts, titled "for NRGTech Admin Panel", but the mockups show the OIH admin.

**Recommendations, all specialists agreeing:**
- **F3 (AI Forms & Offer):** merge into the forms program; see [[project_nrg_agent_forms_esign]].
  - "AI fills the OREA forms" is not deliverable. OREA's terms bind the platform that fills the forms, not the person who uploads them, so "the brokerage uploads its own forms" does not fix it.
  - OREA forms are filled through SkySlope's partner API (broker templates, prefill by field ID, DigiSign link), blocked on partner credentials. Narges presses Send in SkySlope herself.
  - The non-OREA half of a Royal LePage Team Realty package can be filled by NRG Agent in Phase 2A, with the broker of record's permission. That half covers the FINTRAC ID records, deposit receipt and brokerage schedules.
  - Dropped: initials auto-fill, conflicts with the never-sign rule. NexOne send, no API. AI field detection on flat scans.
- **R2 (Deals Pipeline):** extend NRG Agent's live deal record as a phone-first list.
  - The list has stage chips with count and $ total, and a "Move to…" sheet.
  - Ontario stages Conditional and Firm, not Follow Up Boss's "Pending".
  - About 10–15 developer-days, after forms 2A/2B land.
  - Deferred: the drag-and-drop board, settings, reports and multi-office roll-ups.
  - Ask Narges first whether she keeps Follow Up Boss Deals. If yes, a read-only import of 3–5 days; the FUB API reads and writes deals.
- **F4 (dashboard mockups):** build a phone-first "Today" page in the OIH admin from existing data only, 7–10 days.
  - Design's preview is `F4-recommended-preview.html`: OIH kit, no teal, phone tabs Today/Inbox/Chat/Calendar/More.
  - Deferred: GCI, goals, closing in 30 days, the Team view and lead routing.
  - Not deliverable: "opened your email twice" (no open tracking) and the mortgage calculator as a lead source (it never reaches the server).
- **Which panel:** F3 and R2 in NRG Agent; the F4 Today page in the OIH admin; the Team view in NRG Agent later; none in the NRGTech admin. Roozbeh has not yet confirmed this.

**RECO AI guidance (2026-10-22):**
- The client's written consent is required before confidential data goes into an AI tool. Rome verified this on RECO's page.
- Broker of Record approval of the tool is also required. Research cited this from the guidance document; Rome did not verify it.
- Both are needed before forms go to real clients.

**Open decisions:**
- **Roozbeh (memo §6):** the panel, the F3 path, the RECO gates, a lawyer engagement (4 questions, including the blank OREA Form 410 held in the OIH document library), the order of work, and Workers Paid for OIH. OIH is at 2.41 MB of the 3 MB free-plan script cap.
- **Narges (memo §7):**
  - Which website holds her "RLP Team" templates, SkySlope or NexOne.
  - Whether she keeps FUB Deals.
  - The stage names.
  - The Today preview.
  - Her 10–15 most-used clauses.

**Follow-ups found:**
- The live nrgtech.ca NRG Agent page claims "opened your listing email twice", at `a2_site.js:174`; the feature does not exist.
- `b0_deals.js:134/137` labels the MLS® number as from the MLS® even when the agent typed it.

Related: [[project_admin_mobile]], [[project_admin_crm_panel]], [[project_oih_nrg_agent_onboarding]].

**2026-11-24 later: Roozbeh ACCEPTED all six memo recommendations ("Accept all six").** Panel answer settled: F3 and R2 in NRG Agent, the F4 Today page in the OIH admin, the Team view in NRG Agent later, nothing in the NRGTech admin.

Follow-through drafts, nothing sent:
- Forms hand-off: `_team/briefs/2026-11-23-narges-feedback/F3-R2-handoff-to-forms-program.md`, covering the four intake gaps, the grounding check, the non-OREA Team Realty documents, the client AI-consent step in 2B, the `b0_deals.js:134/137` label bug, R2 phase 1 scope (about 10–15 days, after 2A/2B) and the order of work.
- Broker-of-record letter: `_team/reports/2026-11-24-broker-of-record-approval-letter.md`, from Narges to **Jason Matthew Ralph, Broker of Record, Team Realty Inc. (RECO brokerage 4713646)**. Not Brent McElheran, who heads a separate brokerage at the same address. Facts in `2026-11-24-broker-letter-facts.md`.
- Lawyer brief: `2026-11-24-lawyer-questions.md`.
- Note for Narges: `2026-11-24-note-for-narges-admin-specs.md`, with the phone-only preview `2026-11-23-admin-specs-review/F4-today-phone-for-narges.png`.

RECO's guidance page (reco-bulletins URL) verified by Rome:
- "Broker of Record approval" is one of five *recommended* checks.
- The client's "explicit, written consent" before personal details or contract terms go into AI is phrased as a must.

Gaps disclosed in the letter:
- no breach policy
- no data-processing agreement
- the privacy policy omits processing outside Canada and says KV where storage is R2
- D1 and Anthropic regions unconfirmed

Still open:
- Roozbeh to send the SkySlope Partnerships follow-up; no record says it was sent.
- Consent DECIDED 2026-11-24 (Roozbeh): written client AI consent before a client's data goes into the forms work; the ~1,754 clients already imported into NRG Agent are not asked now. Lawyer brief (c) question 3 asks counsel to confirm.

2026-12-01 (Narges, via Lux): Deals Pipeline R2 answers: Q1 deals fully in NRG Agent, NOT Follow Up Boss Deals ("I do not want to keep follow up Boss"; Lux checking whether she means leaving FUB entirely; a full FUB exit is a Roozbeh decision). Q2 stage names = her R2 spec defaults (Buyers: Buyer Contract > Offer > Pending > Closed; Sellers: Listed > Offer > Pending > Closed; Rentals: Listing/Searching > Application > Lease Signed > Closed), not Conditional/Firm. Still sequenced after the forms program.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: Cross-project._
