# F3 (AI Forms & Offer) and R2 (Deals Pipeline): legal and vendor frame

Prepared by Research for Rome, 2026-11-24. Question: what the law, OREA's licence and the vendors allow for Narges's F3 and R2 specs, so the decision memo can say what to build, what to route through a vendor, and what to ask a lawyer. Builds on `_team/reports/2026-11-20-forms-esign-research.md` ([P1]), `2026-11-23-skyslope-followup.md` ([P2]) and the 2026-11-23 vendor replies in memory ([P3]); those are not repeated. Web facts checked 2026-11-24 unless dated otherwise. UNVERIFIED = could not confirm from a primary source. This is research, not legal advice.

## Answer first

F3 as written cannot ship for OREA forms. Its licensing guardrail (§7: "the brokerage uploads its own licensed templates; NRGTech does not supply the forms") does not cure the problem, because OREA's terms attach the licence requirement to the *platform that applies functionality* to the forms, not to who uploads them, and OREA told us on 2026-11-23 that third-party tools must go through a licensee's backend and that new licences are on hold. So the OREA half of F3 (APS, amendments, waivers, notices, BRA, listing agreement, and OREA's standard clauses) has to be filled inside SkySlope through its Partnership API, which now documents field-level prefill and DigiSign signing links. The non-OREA half of the package (Team Realty's own FINTRAC ID forms, PEP and receipt-of-funds records, deposit receipt, brokerage disclosures and schedules, the deal sheet) can be filled by NRG Agent itself with the broker of record's written permission. RECO's new AI guidance (2026-10-22) adds two gates F3 lacks: explicit written client consent before personal details or contract terms go into an AI tool, and Broker of Record approval of the tool. Royal LePage Team Realty uses NexOne for deal submission and compliance (several sources), and very likely SkySlope Forms + DigiSign for forms (PropTx bundle; the spec names DigiSign), but which product holds the "RLP Team" templates is not public: one question to Narges settles it. For R2, Follow Up Boss already has pipelines, stages, commission with agent/team splits, deal custom fields and a deal report, and its API has full read/write on deals and pipelines plus deal webhooks, so for OIH the right move is to sync FUB deals into NRG Agent's existing deal record rather than rebuild a second board.

## A. Legal frame for F3

### A1. OREA Standard Forms licence

Answer: no. A member's right to use OREA forms does not extend to loading them into NRGTech's tool for field mapping and filling.

- OREA's Terms of Use [1]: forms are "for use by OREA members and certain licensees only"; individual members may use them "in paper or electronic format" for an Ontario transaction; OREA requires a separate written licence when Members or Boards make the forms available in a platform that "applies functionality to them" beyond downloading or printing; forms may not be modified; access must be limited to members; use stops on OREA's written request. The terms are silent on "uploading to third-party software" and on "prefilling"; anything not permitted is prohibited without written consent.
- OREA's reply to us, 2026-11-23 [P3]: forms on orea.com are read-only; licensed providers program them fillable; a third-party tool must integrate through a licensee's backend; new licences are on hold.
- Against the spec: §2 (upload blank OREA PDFs into a Forms library), §3 (detect fields, and for flat scans "AI creates fields", then fill) and §5 (generate the package) are exactly "applying functionality"; creating fillable fields on a flat OREA PDF is the activity OREA licenses to vendors. The §7 sentence moves the upload to the brokerage but the functionality is still NRGTech's, so it does not help. OREA's "Standard Forms and Clauses" are both covered [1], so a clause library built from OREA's standard clause wording has the same problem.
- Lower-risk adjacent uses (UNVERIFIED, ask OREA or a lawyer): storing the agent's own completed and signed transaction PDFs on the deal record (a member's own transaction record), and sending a form already completed in a licensed platform for e-signature through DocuSign (WEBForms itself links to DocuSign [P1], and Team Realty accepts any e-sign tool's "Signature Summary of Evidence" [9]).

### A2. What in a Team Realty package is not an OREA form

Team Realty's own "NexOne – Required Documents" sheet (March 2023, pre-TRESA) [9] lists the package. Rule of thumb for the build: a page carrying OREA's copyright footer is OREA's; everything else belongs to the brokerage, CREA or RECO.

| Document (from [9]) | Owner | Can NRG Agent fill it itself? |
|---|---|---|
| APS, Agreement to Lease, Listing Agreement, BRA, Confirmation of Co-operation & Representation, Amendments, Waivers, Notices of Fulfilment, Forms 201 and 202 | OREA | No: through SkySlope (A1) |
| "Team Realty FINTRAC ID form", "Team Realty Corporate ID form", PEP determination, Receipt of Funds, Beneficial Ownership Record | Brokerage (or CREA's FINTRAC templates if the brokerage uses those) | Yes, with broker of record's written permission; CREA's own templates: UNVERIFIED, check CREA terms |
| Deposit in Trust receipt, Property Appointment Instructions, Entry/Access to Property Acknowledgement | Brokerage (UNVERIFIED for the last two; check the footer) | Yes, with permission |
| "Schedule A (Form 960)" | UNVERIFIED (not a known OREA number; may be an RLP schedule) | Check the footer |
| CREA Certificate & Consent of Purchaser (non-Canadians purchase ban) | CREA | UNVERIFIED |
| RECO Information Guide (replaced "Working With a Realtor" on 2023-12-01) | RECO | Deliver unchanged and track acknowledgement; RECO's own tool emails it [P1] |
| Registrant's Disclosure of Interest | Probably OREA (UNVERIFIED) | Treat as OREA |
| MLS® printout, Signature Summary of Evidence, privacy consent, deal sheet | Brokerage / platform output / ours | Yes |

FINTRAC records must be kept at least 5 years [13]; brokerages keep trade records at least 6 years (O. Reg. 579/05 s.19) [12]. Those are the brokerage's obligations; NRG Agent should hand completed records to NexOne, not become the system of record by accident.

### A3. TRESA and RECO when AI helps prepare an offer

Answer: confirmed, nothing found prohibits AI-assisted drafting; the registrant stays fully responsible, and RECO now expects consent and broker approval.

- RECO Guidance, Use of Artificial Intelligence, published 2026-10-22 [2][3]: AI "does not diminish or replace" a registrant's obligations; accountability does not shift to the technology provider; verify output before relying on or sharing it; "Obtain explicit, written consent from clients before entering any personal details or contract terms into AI platforms"; no confidential client or transaction data in public AI platforms; vet tools for data storage and training, encryption, limited access, breach notification, real-estate fit, and "Broker of Record approval". It cites TRESA ss.26, 34, 35, 37 and Code of Ethics ss.5, 8, 12. It says nothing specific about offers or agreements.
- Code of Ethics, O. Reg. 365/22 [4]: s.5 best efforts that representations are accurate; s.8 best interests; s.9 reasonable knowledge, skill and judgment; s.10 no services or advice to a self-represented party; s.11 advise a person to obtain services from another person when the registrant is "not authorized by law to provide the services" (the hook for "see your lawyer" on custom clauses); s.12 no disclosure of confidential client information without written consent.
- RECO has no bulletin on unregistered assistants preparing offers (searched; none found). Other regulators' analogues (e.g. California DRE) allow unlicensed staff to prepare documents only if the licensee reviews them before they reach a party [14]. F3's "agent reviews and approves before anything is sent" matches that line.
- Spec gaps: add a client AI-consent step (written, stored on the deal) before intake; get the broker of record's written approval of NRG Agent as a tool; the AI never sends anything to the other side or a self-represented party; the RECO Information Guide step comes before the first form.

### A4. Clause drafting and the unauthorised practice of law

- Law Society Act s.1(6) para 2(i): a person provides legal services if they select, draft, complete or revise, on behalf of a person, "a document that affects a person's interests in or rights to or in real or personal property" [5]. An APS clause is that.
- s.1(8) para 1 deems a person "acting in the normal course of carrying on a profession or occupation governed by another Act" not to be providing legal services [5]. That covers the registrant under TRESA. It does not cover NRGTech, which is not a registrant.
- So the safe line is: NRG Agent inserts only clauses the brokerage has approved (its own library, or OREA's clauses inside SkySlope), fills blanks with facts the agent gave, and flags anything else as "custom, agent to decide; consider the client's lawyer" (Code s.11). Generating new legal wording for a client on NRGTech's initiative is where a lawyer should be asked, because the exemption is the agent's, not ours.

### A5. E-signature on an APS in Ontario

Electronic signatures on agreements of purchase and sale and leases are valid since 2015-07-01 (Electronic Commerce Act, 2000, s.31(1)4 repealed); parties must consent; the signature must reliably identify the signer [P1]. DigiSign (SkySlope) signs inside the licensed SkySlope file, so it covers OREA forms cleanly; DocuSign signs any PDF and produces a certificate of completion, but cannot supply or fill OREA forms. Team Realty requires the e-sign tool's "Signature Summary of Evidence" in the file [9], so whichever tool is used must export that audit page.

### A6. PIPEDA for legal names, IDs and deal terms

PIPEDA applies to both the realtor and NRGTech (commercial activity in Ontario). For F3/R2: consent for the stated purpose (plus RECO's written AI consent, A3); safeguards proportional to sensitivity (ID numbers and images are high: encrypt at rest field-level, as the `ag_connections` AES-GCM pattern does, and limit access to agent, team lead and broker of record as the spec says); collect ID data only if the agent asks NRG Agent to prepare the FINTRAC record, and delete on tenant exit; keep a record of every breach for 24 months and report those with a real risk of significant harm [11]; say in the privacy notice that processing happens outside Canada (Cloudflare, Anthropic). A lawyer should draft the data-processing terms between NRGTech and the brokerage.

## B. Royal LePage Team Realty (Ottawa): which platform

| Evidence | Points to |
|---|---|
| Team Realty "NexOne – Required Documents", March 2023, names Team Realty's own FINTRAC forms [9] | NexOne for deal submission |
| Team Realty job posts: Westboro 2018 ("Nexone/Faltour, WebForms & Matrix"), Westboro 2019 and Kanata North (undated, live) ("QOC Software, NexOne and Matrix") [7][8] | NexOne (back office); WEBForms historically |
| OREB on PropTx since 2024-11-25; PropTx bundles SkySlope Forms + DigiSign [P1] | SkySlope Forms for authoring |
| teamrealty.ca mentions DocuSign; Royal LePage national lists SkySlope and DocuSign as e-sign integrations [10] | Either |
| Spec names DigiSign for signing and NexOne for "brokerage records" | SkySlope (forms) + NexOne (records) |

Reading: NexOne is the brokerage's compliance and deal-submission system (high confidence). Forms are most likely authored in SkySlope Forms with DigiSign (medium confidence). The template names ("Transaction Forms – RES Urban – RLP Team", "Listing Forms – RES or Condo", "Res. POTL") are brokerage-made names, not any vendor's defaults; both SkySlope (Brokerage Templates, made by a Template Manager, copyable by agents [15]) and NexOne (Brokerage Forms tab, brokerage custom forms [16]) support them, so public sources do not settle it. If they are SkySlope Brokerage Templates, the Partnership API can list and apply them directly (`GET /templates?type=BrokerTemplate`, `POST /files/{id}/templates`) [P2].

Question for Narges, in plain words: "When you open 'Transaction Forms – RES Urban – RLP Team', which website are you in: SkySlope (where the DigiSign button is), NexOne, or something else? A screenshot of the top of that page is enough."

## C. Follow Up Boss Deals

What FUB already gives Narges: two default pipelines (Buyers, Sellers), custom pipelines and stages (account owner only), drag-and-drop board with stage value totals, price, commission value with agent and team splits in $ or % (2022), deal custom fields, automations from deal custom date fields, a real-time Deal report (commission, agent/team commission, lead source; filter by pipeline, status, source, user) and a Goal report fed by agent splits [17][18][19]. "Deal tracking" is listed on all three plans (Grow US$69/user/mo, Pro US$499/mo for 10 users, Platform US$1,000/mo for 30) [20]; plan limits on Deals specifically: none found (the plan-breakdown help page was unreadable, 403).

API, from FUB's docs (updated 2026-11-10) [6]:
- Deals: `GET /v1/deals` (filters pipelineId, userId, personId, status Active/Archived/Deleted; response metadata includes `totalByStageId`), `POST`, `GET/PUT/DELETE /v1/deals/{id}`; fields name, stageId, description, price, commissionValue, agentCommission, teamCommission, projectedCloseDate, US-style dates (mutualAcceptance, earnestMoneyDue, dueDiligence, finalWalkThrough, possession), peopleIds, userIds, customFieldN. Deal attachments and deal custom fields have full CRUD; pipelines (with their stages) have full CRUD.
- Webhooks: dealsCreated/Updated/Deleted, pipeline*, pipelineStage*, dealCustomFields*; payloads are notifications (ids + uri, then GET); HMAC `FUB-Signature`; registration is account-owner only and requires the `X-System` header.
- Access: an API key carries its user's rights (agent key = own deals only; admin = all but no webhooks); systems serving FUB customers must register (free); rate limit 250 requests per 10 s; OAuth now offered alongside keys.

Gaps vs R2: no "Lost" status (Active/Archived/Deleted only), no Rentals pipeline by default (custom pipeline covers it), no Ontario fields (firm date, condition deadlines: use deal custom fields), red overdue date UNVERIFIED. Our integration today uses Narges's key without `X-System` [21]; whether her key is the account owner's for royallepage436 is UNVERIFIED and decides whether webhooks are possible (otherwise poll).

## D. DigiSign and NexOne: reachable this quarter?

- DigiSign is SkySlope's e-signature inside SkySlope Forms, free for PropTx members [P1]. Reachable only through the SkySlope Forms Partnership API: create envelope, then a DigiSign "Sign Now" or in-person URL the agent opens; sending to signers by API is not documented [P2]. Blocked on partner credentials (follow-up drafted 2026-11-23, no answer yet).
- NexOne is the brokerage back office (trade records, compliance review, trust accounting) with its own OREA-licensed forms; no public API, no SkySlope integration found, partner route is a contact form [P1][16]. Not reachable this quarter; "send the package to NexOne" stays a manual upload.
- Reachable now without any vendor: NRG Agent's own non-OREA documents (A2), DocuSign send/track for completed PDFs (subject to A1's open question), and FUB deals sync (C).

## Recommendation, trade-offs, risks

F3: split it. (1) OREA forms only through SkySlope (prefill by `dataRef`, apply the brokerage template, DigiSign link); until credentials arrive, NRG Agent produces the deal summary and the agent fills in SkySlope. (2) Non-OREA brokerage documents filled by NRG Agent (Phase 2A engine), after the broker of record's written permission. (3) Clause library = brokerage-approved wording only; custom = flagged. (4) Add the RECO written-consent step and broker approval. Trade-off: the "under 5 minutes, one package" promise depends on SkySlope's partner programme, which we do not control. Drop the "flat scan → AI creates fields" feature for OREA forms entirely.

R2: for OIH, sync FUB deals into NRG Agent's existing deal record (read first, write stage moves second) instead of a second board Narges must keep in step; keep NRG Agent's own board for tenants without FUB. Trade-off: FUB's model is US-shaped, so Ontario dates live in custom fields. Risk: without the owner key, sync is polling.

Ask a lawyer (one short engagement): (a) does NRGTech supplying clause text or filling forms for registrants fall outside s.1(8) para 1 of the Law Society Act; (b) is sending an OREA form completed in SkySlope through DocuSign "applying functionality" under OREA's terms; (c) the NRGTech–brokerage data-processing terms (PIPEDA, FINTRAC/TRESA retention).

## Sources

Prior team research (reused, not re-checked): [P1] `_team/reports/2026-11-20-forms-esign-research.md` (2026-11-20); [P2] `_team/reports/2026-11-23-skyslope-followup.md` (2026-11-23); [P3] memory `project_nrg_agent_forms_esign.md`, vendor replies of 2026-11-23.

1. OREA Standard Forms Terms of Use, https://orea.com/standard-forms-clauses/Terms-of-Use (accessed 2026-11-24)
2. RECO Guidance – Use of Artificial Intelligence, https://www.reco.on.ca/agents-and-brokerages/reco-bulletins/reco-guidance-use-of-artificial-intelligence/ (accessed 2026-11-24)
3. RECO news item, same title, dated 2026-10-22, https://www.reco.on.ca/news/reco-guidance-use-of-artificial-intelligence/ (accessed 2026-11-24); press coverage CP24 2026-11-17, https://www.cp24.com/local/toronto/2026/11/17/experts-say-ai-is-becoming-more-common-in-real-estate-photos-now-the-industrys-regulatory-body-is-taking-action/
4. O. Reg. 365/22 Code of Ethics (consolidated Word text, last saved 2023-12-13), https://www.ontario.ca/laws/regulation/220365 (accessed 2026-11-24)
5. Law Society Act, R.S.O. 1990, c. L.8, ss.1(5), 1(6), 1(8) (consolidated Word text, last saved 2024-12-27), https://www.ontario.ca/laws/statute/90l08 (accessed 2026-11-24)
6. Follow Up Boss API docs: index https://docs.followupboss.com/llms.txt ; deals https://docs.followupboss.com/reference/deals-get.md , deals-post, deals-id-put ; pipelines https://docs.followupboss.com/reference/pipelines-get.md ; webhooks https://docs.followupboss.com/reference/webhooks-guide ; authentication and rate limiting https://docs.followupboss.com/reference/authentication.md , https://docs.followupboss.com/reference/rate-limiting.md (accessed 2026-11-24)
7. Royal LePage Team Realty job posting, Kanata North, https://royallepage.talentnest.com/en/posting/45827 (accessed 2026-11-24, posting date not shown)
8. Royal LePage Team Realty job postings, Westboro, closing 2018-10-31 and 2019-08-31, https://royallepage.talentnest.com/fr/posting/39863 , https://royallepage.talentnest.com/fr/posting/49907 (accessed 2026-11-24)
9. "NexOne – Required Documents, March 2023" (Team Realty internal sheet, publicly reachable PDF), https://teamdashboard.ca/wp-content/uploads/NEXONE-REQUIRED-DOCS.pdf (accessed 2026-11-24; site otherwise login-only)
10. Team Realty blog "The Role of Technology in Real Estate", https://teamrealty.ca/blog/the-role-of-technology-in-real-estate/ ; Royal LePage technology page, https://www.royallepage.ca/en/join-us/technology-leads/ (search snippets, 2026-11-24; UNVERIFIED in full)
11. OPC, mandatory reporting of breaches, https://www.priv.gc.ca/en/privacy-topics/privacy-breaches/respond-to-a-privacy-breach-at-your-business/gd_pb_201810/ ; Breach of Security Safeguards Regulations SOR/2018-64 s.6 (search results 2026-11-24)
12. O. Reg. 579/05 s.19 records, https://www.ontario.ca/laws/regulation/050579 ; RECO "Ask the Registrar" 2018-04-26 (search results 2026-11-24)
13. FINTRAC record keeping, 5-year retention (CREA FINTRAC FAQs 2021, https://member.crea.ca/wp-content/uploads/2022/07/FINTRAC-FAQs-2021-ENG-final.pdf ; search results 2026-11-24; current FINTRAC page not opened)
14. California DRE, guide to unlicensed assistants, https://www.dre.ca.gov/files/pdf/faqs/guide_unlic_asst.pdf (search snippet 2026-11-24; analogy only)
15. SkySlope help centre, Brokerage Templates (Template Manager role; agents copy), https://skyslope.zendesk.com/hc/en-us/articles/4404365843099 (search snippets 2026-11-24, US articles)
16. NexOne knowledge base, Custom Forms and Brokerage Forms tab, https://knowledge.nexone.ca/en-ca/custom-forms ; NexOne Office page, https://nexone.ca/office/ (accessed 2026-11-24)
17. Follow Up Boss Deals feature page, https://www.followupboss.com/features/deals (accessed 2026-11-24)
18. FUB product update 2022-04-28, commissions, splits, deal custom fields, https://updates.followupboss.com/en/level-up-your-deal-organization-and-workflow-track-commissions-splits-automation-more (accessed 2026-11-24)
19. FUB help, Deal reports and Goal report, https://help.followupboss.com/hc/en-us/articles/360047800793 (search snippets 2026-11-24; page behind a bot check)
20. FUB pricing, https://www.followupboss.com/pricing (accessed 2026-11-24)
21. OIH `worker.js` FUB calls (Basic auth, no X-System) and memory `project_admin_crm_panel.md` (account royallepage436), read 2026-11-24
