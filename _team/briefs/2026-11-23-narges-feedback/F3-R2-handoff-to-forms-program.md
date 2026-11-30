# Hand-off to the forms and e-signature program: Narges's F3 (AI Forms & Offer) and R2 (Deals Pipeline)

_From chat 5 (admin specs review), 2026-11-24. **Decided by Roozbeh on 2026-11-24: "Accept all six".** For the forms and e-signature chat to read when it resumes. This adds work to your program; it does not replace your Phase 2A/2B plan._

**Read first:**
- `_team/reports/2026-11-24-admin-specs-decision-memo.md` §2–§4 (the decision).
- In `_team/reports/2026-11-23-admin-specs-review/`:
  - `ai-model-report.md` §A and eval plan §E
  - `tech-report.md` §A–B and §D, the two-writers row
  - `uiux-report.md` §3.1 and §4.1
  - `research-report.md` §A2–A3
- Narges's original specs, extracted: `F3-ai-forms-offer-module-spec.md` and `R2-deals-pipeline-module-spec.md` in the same folder.

## 0. Fixed constraints (do not relitigate)

- **OREA forms are never shown, hosted, uploaded, mapped, filled or overlaid by our code.** This covers the APS, Agreement to Lease, listing agreement, BRA, Confirmation of Co-operation, amendments, waivers, notices of fulfilment and OREA standard clauses.
  - They go through SkySlope's Forms Partnership API: apply the brokerage template, prefill by `dataRef`, open a DigiSign link.
  - That path is blocked on partner credentials. The agent taps Send in SkySlope.
- **In-Worker fill (2A) is for non-OREA documents only.**
  - A page that carries OREA's copyright footer is OREA's.
  - The upload path must refuse OREA blanks. Detect OREA's footer or form numbers and explain why.
- **No auto-filled initials or signatures.** `AG_DEAL_RULE` stands. "Initials blocks" in F3 becomes e-sign tab placement in 2B only.
- **Computed values are code, not model.** Amounts in words, banking-day deadlines, HST wording, warnings and ranking are all computed in code; the model only phrases the result. Narges's "100% correct" acceptance test can only be met that way.
- **No flat-scan field detection.** For a flat PDF the answer is "export the fillable version".

## 1. What F3 adds to Phase 2A

1. **Four intake gaps in `prefill_form` / `save_deal`** (ai-model report §A, row 1):
   - **Irrevocable default.** Offer "11:59 pm the next day" as a suggestion, and do not save it until the agent says yes.
   - **Deposit timing.** Today it is limited to `herewith` / `upon acceptance` / `as described`. Add "within N hours / banking days of acceptance".
   - **Condition day counts.** Store the count and the basis (for example "5 banking days after acceptance") as well as the computed deadline. Compute the deadline with an Ontario statutory holiday table.
   - **Chattels and fixtures changes.** Prefill from the listing (remarks give suggestions only, labelled), then ask "anything to add or remove?".
2. **Server-side grounding check** (ai-model report §A, row 9).
   - These values must appear, normalised, in the agent's own words, the client record or a tool result: legal names, price, deposit, PIN, legal description.
   - Any value that does not appear is saved as *unconfirmed* and blocks review approval.
   - PIN from the feed (`tax.id`) is shown as "from MLS®, confirm against the parcel register".
   - The feed has no legal description; ask the agent.
3. **Non-OREA brokerage documents**, filled with the 2A engine. Source: research report §A2, Team Realty's own required-documents list.
   - Team Realty FINTRAC ID form and Corporate ID form, PEP determination, Receipt of Funds, Beneficial Ownership Record.
   - Deposit in Trust receipt; Property Appointment Instructions and Entry/Access Acknowledgement (check each footer).
   - Privacy consent and the deal sheet.
   - **Gate:** the broker of record's written permission. The letter is drafted in `_team/reports/2026-11-24-broker-of-record-approval-letter.md`, and Roozbeh or Narges sends it.
   - **Data protection:** ID numbers and images need field-level encryption (the `ag_connections` AES-GCM pattern) before any FINTRAC record is stored. Hand completed records to NexOne; do not become the system of record.
4. **Deal page additions** (uiux report §3.1):
   - Key terms card, Warnings, Package checklist and History.
   - Warnings come from a code rules engine:
     - closing before a condition deadline
     - irrevocable already passed
     - deposit missing
     - HST unanswered
     - requisition date after completion
     - a party with no legal name
     - price conflicting with the feed
   - Until SkySlope is live, the deal sheet is what Narges types from into SkySlope.
5. **Evals.** Add cases 12–26 from the ai-model report §E to `nrg-ai/evals/forms-2026-11/`. A full replay costs about $5 and needs `ANTHROPIC_API_KEY` locally.

## 2. What F3 adds to Phase 2B

1. **Client AI-consent step (RECO guidance of 2026-10-22).**
   - The client gives written consent before their confidential details or contract terms go into an AI tool.
   - Store it on the deal: who, when, the wording, and how it was given, such as an e-sign or a reply email.
   - It is required before 2B is used with real clients.
   - Content drafts the consent wording; Roozbeh approves.
   - **Decision (Roozbeh, 2026-11-24): client AI consent is required before a client's data goes into the forms work. Clients already in NRG Agent (about 1,754 imported from Follow Up Boss and Mailchimp) are not asked for consent now. The lawyer is asked to confirm this (lawyer brief, question (c) 3).** So the consent check gates the forms flow per client (deal); it is not a migration over existing clients.
2. **Broker of record approval** of NRG Agent as a tool, a second RECO gate. This is an owner step, not code. Record the approval date in the tenant settings once it is received.
3. **Package-level approval** in `ag_approvals` (kind `esign`, about 1 day). It replaces per-form approvals when several forms go together.
4. **Attachments over 3 MB** (`AG_ATTACH_MAX`). Narges's spec says "PDF attached, not just a link". Add a Graph upload session for large packages, 1–2 days.
5. **SkySlope provider slot** stays as planned. When credentials arrive:
   - Build a static `dataRef → deal key` map per OREA form version.
   - Apply the brokerage template by id. Narges confirms whether the "RLP Team" packages live in SkySlope.
   - Counter-offers, amendments and waivers are filled as a diff applied with `PATCH`.
   - Tech sizes this at about 10–15 dev-days once credentials arrive.

## 3. Bug to fix now: wrong source labels on deal facts

`nrg-ai/src/b0_deals.js` lines 134 and 137 (`agDealFacts`) label **MLS® number** and **property type** `source: "mls"` whenever `deal.property_mls` is set, even when the agent typed the number. Fix it in one of two ways:
- record the real source at save time (feed lookup or agent typed), or
- label typed values `"you"` and only feed-matched values `"mls"`.

Add a journey or harness assertion. Rome confirmed the lines on 2026-11-24; the numbers may have moved since.

## 4. R2 Deals Pipeline: phase 1 scope, to start after 2A and 2B are deployed

**Where:** NRG Agent's live deal record, extended. There is no second deal store and nothing in any admin panel.

**Start condition:** 2A and 2B are deployed and verified, because R2 touches the same files (`b0_deals.js`, `b0_agent_app.js`, `b0_agent_client.js`). Do it in this chat or right after it, and follow `_team/DEPLOY-LOCK.md`.

**Size:** about 10–15 developer-days. This is tech's 14–21 days minus the drag-and-drop board.

**In scope:**
1. **Schema.**
   - Add `stage_id` and keep `status` derived from the stage's type, because Phase 1/2A/2B read `status`.
   - Add numeric `commission_amount` and `commission_pct`. The `commission` TEXT field stays for the form.
   - Add `actual_close_date`, `final_price`, and an `outcome` / `archived_at` pair for lost and archived deals.
   - Add `price_period` for rents.
   - New table `ag_deal_stage_history (deal_id, from, to, user_id, changed_at)`.
   - Indexes on `(tenant_id, stage_id)` and `(deal_id, changed_at)`.
2. **Stages.** Use the fixed Ontario stages Draft, Offer, Conditional, Firm, Closed and Lost; Narges is being asked to confirm. Pipelines by kind: Buy, Sell, Lease, with leases kept out of sales totals.
3. **Phone UI** (uiux report §4.1):
   - kind chips
   - stage chips with count and $ total, scrolling horizontally
   - one summary line
   - a "Move ▾" stage sheet
   - Closing a deal asks for actual date, final price and commission. Moving to Firm with open conditions asks "Waive all conditions?".
   - Overdue close dates show in red.
   - A sticky "+ Deal" button.
   - **First fix QA's nit:** the filter chips clip "All" at 375 px.
4. **Totals.** One `GROUP BY stage_id` query. This also fixes the N+1 `/api/deals` QA nit.
5. **Follow Up Boss.** Narges is being asked whether she keeps FUB Deals.
   - If she does, add a read-only import of FUB deals into `ag_deals`, in the `agFubSync` cursor pattern. That is 3–5 days.
   - First check that her key can read deals. Webhooks need the account owner's key and a system header we do not send today.

**Out of phase 1:** drag-and-drop board, pipeline settings, custom fields, reports and CSV, stage automations, the lead-source banner (belongs to chat 2) and the team/office role model. Stage automations, when they come, create tasks or approval drafts, never sends.

## 5. Order of work

1. Fix the deal-facts label bug (§3). It is small and can ride with the next 2A deploy.
2. Finish 2A, including §1 items 1, 2, 4 and 5. Item 3 waits on the broker of record's written permission; build the engine path, but do not load Team Realty documents until permission arrives.
3. Finish 2B, including §2. The client consent step must be live before any real client's data goes into a 2B flow.
4. Run R2 phase 1 (§4).
5. Do the SkySlope OREA path (§2 item 5) on the day credentials arrive. Roozbeh still has to send the Partnerships follow-up.

**Not yours:** the OIH admin Today page (F4). Rome opens that as its own task once the OIH backlog is deployed.

**Report back to Rome** with each deploy: what shipped, journey count, QA result, and the test records to clean.

## Added by Rome 2026-11-25 (Roozbeh: "hold")
The broker-of-record approval letter (`_team/reports/2026-11-24-broker-of-record-approval-letter.md`) is HELD until four gaps are closed as part of this program: (1) written breach-notification policy, (2) data-processing agreement with the brokerage, (3) nrgtech.ca privacy-policy update naming outside-Canada processing (Cloudflare D1/R2, Anthropic), (4) confirmed data regions. The lawyer questions (`_team/reports/2026-11-24-lawyer-questions.md`) go in the same step. Narges signs and sends the letter herself once these are done; it must be sent before any real client's data goes into the forms flow.
