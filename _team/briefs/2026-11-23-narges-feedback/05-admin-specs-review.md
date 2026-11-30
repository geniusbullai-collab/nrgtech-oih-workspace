# Chat 5 — OIH admin product specs review: Forms & Offers module, Deals Pipeline module, Dashboard redesign

_Rome brief, 2026-11-23. Read `00-coordination.md` first. Projects: OIH admin (`_team/projects/oih.md`) and NRG Agent (`_team/projects/nrg-agent.md`). Memory: `project_nrg_agent_forms_esign` (CRITICAL: OREA licenses the forms; NRG Agent may not host/prefill blank OREA forms; SkySlope-first; DocuSign API caps; `ag_deals` deal record in build in another chat), `project_admin_crm_panel`, `project_admin_mobile`, `project_haipa_admin_assistant`, `project_email_document_library` (21 forms already in KV doclib)._

## Items (Narges's artifacts; read with the Artifact tool, action `read`)
- **F3 AI Forms & Offer Module – Feature Spec:** https://claude.ai/artifact/MqppBoifw4kcxopGXhS5NJ — a Forms & Offers section organised by category (Buyer/Seller/Tenant/Landlord; Residential/Condo/Commercial/Rental), brokerage templates uploaded, the AI asks for the main fields (closing date, price, generic clauses) and generates the full package.
- **R2 Deals Pipeline Module – Feature Spec:** https://claude.ai/artifact/QEAW4wyXTHDV6QDvWiTMxH
- **F4 Dashboard redesign mockups:** https://claude.ai/artifact/7AUEWv9hz1v1HdizrGrBXC and https://claude.ai/artifact/2Z2Eo9TJu7TsfmA17NF4ZN
First question to settle with Roozbeh in this chat: the artifacts say "NRGTech Admin Panel" but the mockups are the OIH admin; which panel is each spec for (OIH admin at ottawaidealhomes.ca/admin, the NRG Agent app, or NRGTech's admin)?

## Team and output
- **uiux** — reads the three artifacts against today's admin and app; flow-by-flow assessment: what exists, what is new, what conflicts with the phone-first layer; a recommended information architecture.
- **research** — the legal frame for F3 (OREA licence hold, what a licensee's backend allows, TRESA/RECO on AI-prepared offers, e-sign validity) in one page, reusing the 2026-11-20/23 reports in `_team/reports/`; which brokerage templates Royal LePage Team Realty actually uses.
- **tech (read-only)** — feasibility and size per spec item on the current code (OIH `worker.js` admin, NRG Agent `ag_deals`, document engine, doclib), with the overlap against the forms/e-sign program already in build; no edits.
- **ai-model** — what the AI must and must not do in each spec (ask-the-agent flows, clause drafting, deal stage inference), model/cost per deal package.
- **design** — the dashboard mockups against the OIH admin kit and the phone-first layer; what to keep, what to simplify; one annotated preview, no build.
Rome in this chat writes `_team/reports/2026-11-2x-admin-specs-decision-memo.md`: per spec, recommendation (build / merge into the forms program / defer), the one-line reason, size, and the decisions Roozbeh and Narges must make; then a §5 report. Nothing is built in this chat.

## Rules
Read-only on all code. No vendor contact. Honest about the OREA constraint: an "AI fills the OREA forms" promise is not deliverable today. Questions for Roozbeh in this chat, one at a time.
