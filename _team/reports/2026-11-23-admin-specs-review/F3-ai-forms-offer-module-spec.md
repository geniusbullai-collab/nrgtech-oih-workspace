# F3 — AI Forms & Offer Module – Feature Spec for NRGTech Admin Panel

_Text extract made by Rome on 2026-11-23 from Narges's Claude Doc (dated 2026-11-19, author shown as "NRGTech"): https://claude.ai/artifact/MqppBoifw4kcxopGXhS5NJ . Faithful to the content; formatting flattened. This is Narges's proposal, not a decision._

## 1. Overview

**Goal:** Let AI do the admin work of filling in transaction forms. The agent answers a few questions about the deal, and the system fills every form in the right package and prepares the offer, ready for the agent to review and send for signature.

**Today's problem:** For every offer or listing, agents re-type the same details (names, address, price, deposit, dates, clauses) into 15–25 forms. It's slow, repetitive and easy to get wrong.

**Who uses it**
- Brokerage admin / broker of record: uploads and maintains the forms and templates, and the approved clause library.
- Agents: start a transaction, answer the AI's questions, review the package and send it.
- NRG Agent (chat): the agent can start or update a package by chatting, e.g. "Prepare an offer on 123 Main St for my client Ali, $750K, closing March 15."

**What success looks like**
- An offer package is ready to review in under 5 minutes from the first question.
- Agents type each piece of information once, and it carries into every form.
- Nothing is sent without the agent reviewing and approving it.
- Works for the main deal types in the brokerage templates: residential buy and sell, condo, rural, POTL, multi-unit, commercial sale and lease, rentals.

## 2. Form library

A new Forms section in the admin panel that holds every form, organized the same way as our brokerage templates.

**Structure (3 levels)**
1. Form – a single blank PDF (e.g. Agreement of Purchase and Sale, Confirmation of Co-operation, Amendment, Waiver).
2. Template (package) – a named set of forms for one deal type, e.g. _Transaction Forms – RES Urban – RLP Team_ (17 forms).
3. Category – groups templates by side and property type.

**Main categories (from the current brokerage templates)**

| Side | Templates |
|---|---|
| Buyer | RES Urban, RES Rural, RES Condo, Res. POTL, Residential Owners Association, Residential Multi-unit, Commercial Sale |
| Seller | Listing Forms – RES or Condo, Commercial Listing Forms |
| Tenant | Representing Tenant, Commercial Lease |
| Landlord | Listing Forms – Rental |

**What the admin can do**
- Upload one or many blank PDF forms (drag and drop, or bulk upload a folder).
- Create a template, pick its side and property type, and add forms to it in order.
- Mark each form in a template as required, optional or only if (e.g. Condo forms only if property type is condo; schedules only if there are extra clauses).
- Replace a form with a newer version. Old versions stay archived so past deals can still be opened.
- Duplicate a template to make a variation (e.g. a team version).
- See per template: number of forms, last updated, who updated it, and how many deals have used it.

## 3. Field mapping

The key to "type once, fill everywhere" is linking every blank on every form to one shared set of deal fields.

**How it works**
1. Detect fields. When a PDF is uploaded, the system reads its fillable fields. If the PDF has no fillable fields (a flat scan), AI finds the blank lines and boxes and creates fields for them.
2. AI suggests a match. Each field is matched to a standard deal field (e.g. the blank next to "Purchase Price" → `price`). Matches show a confidence score.
3. Admin confirms. A side-by-side screen shows the form with highlighted fields and the suggested match. The admin accepts, changes or marks a field as "leave blank" (e.g. signature and initial boxes, or fields the agent fills by hand).
4. Save once, reuse. Mappings are saved per form version, so each form only needs to be mapped once for the whole brokerage.

**Standard deal fields (starting set)**

| Group | Fields |
|---|---|
| Parties | Buyer(s), seller(s), landlord, tenant – full legal names, addresses, contact |
| Property | Address, unit, legal description, PIN, MLS® number, property type, lot size |
| Brokerages & agents | Listing and co-op brokerage, agent names, registration numbers, contact |
| Money | Price (in numbers and words), deposit, deposit due (e.g. upon acceptance / within 24 hours), deposit holder |
| Dates | Offer date, irrevocable date and time, closing date, condition deadlines, requisition date |
| Terms | Chattels included, fixtures excluded, rental items, HST treatment |
| Conditions & clauses | Selected clauses from the clause library (Section 4) |
| Commission | Commission / co-operation amount (from the listing or the agent's default) |

**Auto-calculated values:** price and deposit in words, deadline dates from "X banking days after acceptance", HST wording, and buyer/seller initials blocks. Calculated values are always shown to the agent so they can check them.

## 4. AI intake: questions and clauses

**Pre-fill first, ask second.** Before asking anything, the AI fills what it already knows:
- From the MLS® listing: address, legal description, PIN, MLS® number, listing brokerage and agent, chattels and fixtures, rental items, property type.
- From the client record (CRM / Deals pipeline): client names, address, contact, ID record status.
- From the agent's profile: brokerage, agent name, registration number, default deposit holder.

**Then it asks only what's missing**, one short question at a time, in chat (NRG Agent) or as a simple form in the admin panel. Typical offer questions:
1. Which property and which client? (skipped if started from a listing or deal)
2. Offer price?
3. Deposit amount, and when is it due?
4. Closing date?
5. Irrevocable until when? (default suggestion: e.g. 11:59 pm the next day)
6. Any conditions? (financing, inspection, status certificate, sale of buyer's property, lawyer review) – and how many days for each?
7. Anything to add or remove from chattels and fixtures?
8. Any special clauses?

**The AI also picks the right template.** Based on property type and side (e.g. condo + buyer → _Transaction Forms – RES Condo_), and tells the agent which one it chose.

**Generic clause library**
- The admin keeps a library of approved standard clauses (e.g. financing condition, home inspection condition, status certificate review, lawyer review, sale of buyer's property, seller to remove all debris before closing).
- Each clause has blanks for days, amounts or names, which the AI fills from the answers.
- The AI can suggest clauses based on the deal (e.g. condo → status certificate), but only uses clauses from the approved library. If the agent asks for a custom clause, it's clearly flagged as "custom – not from library" for the agent's review.
- Clauses go into the APS or into a schedule automatically, depending on space.

## 5. Package generation and the offer flow

**Step by step**
1. Start – from a listing, a deal in the Deals pipeline, the Forms section, or by asking NRG Agent.
2. Pre-fill – MLS®, client and agent data fill in automatically (Section 4).
3. Questions – the AI asks only for what's missing.
4. Generate – every form in the template is filled; conditional forms are added or left out based on the answers.
5. Review screen – the agent sees: a checklist of every form in the package with a status (complete / needs attention); a summary of the key terms (price, deposit, dates, conditions); each form with filled values highlighted, editable directly on the page; warnings for anything missing or unusual (e.g. closing date before condition deadline, deposit missing, irrevocable already passed).
6. Approve – the agent confirms. Nothing goes out without this step.
7. Send – export as one combined PDF or separate PDFs, email it, or send it for e-signature through DigiSign, with signature and initial spots already placed. If the DigiSign / NexOne integration isn't built yet, the agent downloads the package and uploads it to DigiSign / DocuSign or NexOne.
8. Track – the package is saved to the deal, and its status updates the Deals pipeline (e.g. offer sent → offer accepted → conditions waived).

**After the offer**
- Counter-offers and amendments: the agent says what changed ("seller countered at $765K, closing April 1"), and the AI fills the right amendment or counter form, carrying everything else over.
- Waivers and notices of fulfillment: generated from the conditions already in the deal, with the right dates.
- Version history: every version of every form is kept, with who changed what and when.

**Listings work the same way:** for the Seller templates, the AI pulls from the client and property record, asks for list price, commission, dates and inclusions, and generates the listing package.

## 6. Admin panel screens and permissions

**Screens**

| Screen | What's on it |
|---|---|
| Forms – Templates | Cards like the brokerage templates: template name, side (Buyer / Seller / Tenant / Landlord), number of forms, + Create Template button. Filter by side and property type. |
| Template detail | Ordered list of forms, required / optional / conditional rules, version, drag to reorder, add or remove forms. |
| Form mapper | The PDF on one side, field list with AI-suggested matches on the other. Accept, change or skip. |
| Clause library | List of approved clauses with category, wording, blanks, and when the AI should suggest it. |
| Transactions | Every package in progress or sent, linked to its deal: client, property, template, status, last updated. |
| Package review | The review screen from Section 5. |

**Permissions**

| Role | Can do |
|---|---|
| Brokerage admin / broker of record | Everything: upload forms, build templates, map fields, manage clause library, see all transactions |
| Team lead | Use templates, see their team's transactions, add team clauses (if allowed by admin) |
| Agent | Use templates, create and send their own packages, see only their own transactions |

Team members are assigned from the dashboard (same place as adding or editing a team member).

## 7. Data model, integrations and guardrails

**Main objects:** Form (id, name, PDF file, version, status active/archived); FormField (form version, field name, position, mapped deal field, type text/date/money/checkbox/signature); Template (name, side, property type, ordered list of forms with rules); Clause (category, wording with blanks, suggestion rules, approved by, version); Transaction (deal id, template, all deal field values, selected clauses, status); PackageVersion (generated PDFs, who created/approved, timestamp, what changed).

**Integrations**
- Deals pipeline: a transaction belongs to a deal; package status moves the deal through its stages.
- MLS® feed: pre-fill property and listing details.
- CRM / client records: client names, contact and ID record status.
- DigiSign: send for e-signature and get the signed copy back on the deal. Fallback if the API is complicated or costly: download and upload manually (also works for DocuSign).
- NexOne: send the finished package to the deal in NexOne for brokerage records. Same fallback: download and upload manually.
- NRG Agent chat: start, update and send packages by conversation.
- Email: send the package with the PDF attached (not just a link).

**Guardrails**
- Agent always reviews and approves before anything is sent or signed. The AI prepares; the agent is responsible.
- No made-up values. If the AI doesn't know a value, it asks or leaves it highlighted as missing. It never guesses legal names, PINs or amounts.
- Approved wording only. Standard forms are never re-worded; clauses come from the approved library unless flagged as custom.
- Audit trail on every change: who, what, when.
- Privacy: client personal information is stored securely, only visible to the agent, their team lead and the brokerage admin, and handled under Canadian privacy rules (PIPEDA).
- Form licensing: forms are uploaded by the brokerage from its own licensed templates; NRGTech does not supply or redistribute the forms.

## 8. Rollout, acceptance criteria and open questions

**Phase 1 – MVP: buyer offers:** form upload, templates and field mapping (admin); AI intake and package generation for the Buyer templates (RES Urban, RES Condo first); clause library with the 10–15 most-used clauses; review screen, PDF export and email with attachment.

**Phase 2 – Full transaction:** counter-offers, amendments, waivers and notices of fulfillment; DigiSign e-signature and Deals pipeline status sync; start and update packages from NRG Agent chat.

**Phase 3 – All templates:** seller listing packages, rentals (tenant and landlord), commercial sale and lease; multi-brokerage: each brokerage keeps its own forms and templates (for the brokerage CRM).

**Acceptance criteria for the MVP**
- [ ] Admin can upload a template's forms and map them; mapping is reused for every later deal.
- [ ] Starting from an MLS® listing, an agent gets a complete offer package after answering no more than 8 questions.
- [ ] Each value typed once appears correctly in every form that needs it.
- [ ] Price and deposit in words and all condition dates are correct in 100% of test cases.
- [ ] Missing or conflicting values are flagged on the review screen; nothing can be sent until the agent approves.
- [ ] Generated PDF matches the original form layout exactly (no shifted text, nothing cut off).
- [ ] Email goes out with the PDF attached.

**Open questions for Roozbeh (as written by Narges)**
1. Which forms platform will we pull templates from – manual PDF upload only, or an integration with the platform shown in the screenshots?
2. Can we fill the official forms' existing fillable fields, or do we need to overlay text on flat PDFs?
3. How do we connect to DigiSign and NexOne (API access, cost)? If it's complicated or costly, we skip the integration for now: agents download the package and upload it to DigiSign / DocuSign or NexOne themselves.
4. Where do we store client personal information, and is it encrypted?
5. Time estimate for Phase 1?
