# Forms + e-signature for NRG Agent: research brief

Prepared by Research for Rome, 2026-11-20. Question: which forms/e-signature platforms can NRG Agent integrate with (by API) to find, prefill, send and track Ontario real-estate forms, and what legal/licensing limits apply. Decision served: which vendor to approach first.

All web facts below were checked on 2026-11-20 unless a date says otherwise. UNVERIFIED marks anything found only in secondary sources or not found at all.

## Executive summary

1. OREA owns Ontario's standard forms. Its terms allow use by members and "certain licensees" only; any platform that applies functionality to the forms needs a separate written licence from OREA. Blank forms cannot legally be hosted or prefilled by an unlicensed third-party app.
2. OREA's forms page lists eight licensed providers today: Dotloop, NexOne, CREA WEBForms, DocEM (BACC Solution), SkySlope Forms, myAbode, Papered Inc. and MaxHQ. DocuSign is not one of them; it is only an e-sign link inside WEBForms/NexOne.
3. OREB moved to PropTx (TRREB's MLS subsidiary) on 2024-11-25. PropTx bundles "SkySlope Forms and Offers including DigiSign" for members, and OREB's member dashboard (read today) announces SkySlope Forms file sharing. Narges already has SkySlope Forms + DigiSign in her dues.
4. SkySlope publishes a partner REST API for Forms (OAuth 2.0 + PKCE, 44 documented operations: create file, add contacts, import MLS data, apply template, create envelope, start signing session, signed-document webhook, download PDFs). Credentials are partner-gated (no self-serve), no price published, and no endpoint for arbitrary field values is documented.
5. DocuSign has the most open API (free sandbox; Canadian Starter plan CA$66/month, 40 envelopes/month) but cannot supply OREA forms; it only signs a PDF we or the agent provide.
6. Lone Wolf (CREA WEBForms engine) has a TransactionDesk Partner API (forms on a transaction, no signing documented), an Authentisign API, and a new usage-priced e-sign API "Inkless" (US$0.75 per completed envelope, instant sandbox; Canada availability UNVERIFIED).
7. NexOne (OREA licensee, Canadian) shows no public API; partner route is a contact form. Dotloop (OREA licensee) has a public API with loops, documents, participants and webhooks but no e-sign endpoints and an approval-gated application.
8. Legal: e-signatures on agreements of purchase and sale are valid in Ontario since 2015-07-01 (ECA 2000 s.31(1)4 repealed); parties must consent. TRESA requires the RECO Information Guide before services; only registrants trade, so the AI must draft and the agent must review, present and send.
9. Recommendation: SkySlope Forms Partner API first (forms stay licensed inside SkySlope, DigiSign is included for PropTx members, REST + webhooks suit a Worker). Fallback: DocuSign eSignature API for send/track only, with the agent completing the form in SkySlope or WEBForms. Long term: an OREA licence of our own if we want "fill the APS from chat" without a vendor in the middle.
10. Biggest unknowns need two emails: SkySlope partnerships (credentials, cost, write scopes, prefill endpoint) and OREA Standard Forms (whether prefilling via a licensee's API needs its own licence).

## 1. Ontario forms supply chain

| Layer | Who | What they control | Evidence |
|---|---|---|---|
| Form owner (Ontario) | OREA | Copyright on all Standard Forms and Clauses; annual updates; licenses platforms | OREA Terms of Use [S1]; forms page [S2] |
| Form owner (national) | CREA | Owns the WEBForms brand/product (powered by Lone Wolf TransactionDesk); no national forms for Ontario residential | CREA WEBForms page [S3] |
| Licensed delivery platforms | Dotloop, NexOne, CREA WEBForms, DocEM (BACC Solution Inc.), SkySlope Forms, myAbode, Papered Inc., MaxHQ | Render, fill, store OREA forms under licence | OREA forms page "Licensed Third Party Providers" [S2] |
| Board bundle (Ottawa) | OREB via PropTx | Matrix or REALM front end; SkySlope Forms + Offers incl. DigiSign; HoodQ; Fintracker; ListTrac; BrokerBay, GeoWarehouse, SentriLock continue | proptx.ca [S4]; OREB launch release [S5]; OREB members dashboard [S6] |
| Board bundle (Toronto) | TRREB | SkySlope Forms free to members since Jan 2023; Authentisign-in-WEBForms benefit ended 2023-06-30, WEBForms access continued | TRREB/SkySlope release [S7]; Brampton board notice [S8] |
| E-signature | DigiSign (SkySlope), Authentisign (Lone Wolf), DocuSign (linked from WEBForms/NexOne), eZmax | Sign the rendered PDF | [S3], [S4] |
| Brokerage layer | Royal LePage | rlpSPHERE = kvCORE/BoldTrail (Inside Real Estate), free to agents since 2020; DocuSign was named preferred provider in 2014 via The Realty Alliance. No evidence of a mandated forms tool: UNVERIFIED, ask Narges | [S9], [S10] |

Status checks requested in the brief:
- CREA WEBForms is not retired. CREA's page still presents it as "powered by TransactionDesk", login at webforms.realtorlink.ca, linking to DocuSign, Authentisign, TransactionDesk, NexOne and eZmax, with MLS auto-population [S3]. The product Lone Wolf is retiring is US zipForm (Transact replaces it; C.A.R. says likely 2027) [S11]. A Canadian WEBForms successor: none found, UNVERIFIED.
- OREB is on PropTx since 2024-11-25 (confirmed by OREB's own release dated 2025-02-21) [S5].
- Formsimplicity: a Florida Realtors product; no Canadian presence found; not researched further.
- Authentisign/Instanet: Instanet Solutions is part of Lone Wolf; Instanet Forms now serve Quebec via Centris [S12].

## 2. Platform comparison (API view)

| Platform | Public API? | What the API allows (documented) | Cost / access | Ontario forms coverage | Fit for a Cloudflare Worker |
|---|---|---|---|---|---|
| SkySlope Forms Partner API | Yes, docs public at forms.skyslope.com/partner/api/docs [S13] | OAuth 2.0 auth-code + PKCE (accounts.skyslope.com); prod/staging/integration hosts; 44 operations: create listing/transaction file, get/update file, add contacts (single/bulk), get templates, apply template to file, get forms, form tags, libraries + form versions, add/upload documents, download documents as PDF, import MLS data into file, create envelope in file, get envelope signers, start signing session, start in-person session, correct envelope, get signed documents, subscribe to signed-documents webhook, buyer agreements by market, file shares, users/groups. Visible scopes are read-only plus forms.mls.import; write scopes not shown. No endpoint for setting arbitrary form field values. Docs note "endpoints marked with an asterisk will be available to partners in the near future" (none visibly marked). Offers API: GET offers [S14]. | Credentials partner-gated ("obtaining OAuth client credentials requires working with SkySlope") [S15]; no price published. Precedents: Cloze (2026-05-21) creates prefilled SkySlope Forms from a voice/text command [S16]; OneKey MLS (2026-01-28) embeds Forms in Matrix [S17]. | OREA forms under licence since 2021 [S18]; included free for PropTx members (OREB, TRREB, LSTAR, Niagara, Central Lakes, KAREA) [S4] | Good: REST + JSON + OAuth + webhook, no SDK needed. Risk: gated credentials, undocumented write scopes, field-level prefill UNVERIFIED |
| SkySlope Transaction Management API | Yes (user-level keys under My Account > Integrations) [S15] | Transactions/checklists in the brokerage TM product, not Forms | Needs a SkySlope TM account (brokerage product; OREB members may not have it) UNVERIFIED | n/a | Only if the brokerage runs SkySlope TM |
| DocuSign eSignature REST API | Yes, fully public, free sandbox (demo envelopes not legally valid) [S19] | Templates, tabs (fields), envelopes, embedded sending, Connect webhooks, download signed PDFs. Embedded signing is listed as Enhanced-only on the Canadian plan page; a DocuSign community moderator says API embedded signing works on all plans: CONFLICT, UNVERIFIED [S20]. Rooms API: "contact sales". | Canada developer plans (annual billing): Starter CA$66/mo (CA$792/yr) 40 envelopes/mo starting allowance; Intermediate CA$399/mo 100/mo; Advanced CA$638/mo 100/mo; Enhanced custom, 5-user minimum [S19]. CREA-negotiated member pricing exists for agents' own accounts [S21]. | None. DocuSign is not an OREA licensee; it signs whatever PDF is supplied | Excellent technically; legally it only covers "send + track", not "find + fill" |
| Lone Wolf TransactionDesk Partner API (engine behind CREA WEBForms) | Yes, docs public (v2.0, updated 2026-08-03) [S22] | Transactions, details, documents, contacts, types, statuses, SSO links, users, form libraries, add/remove forms on a transaction; OAuth auth-code or client-credentials with On-Behalf-Of; only a pre-production host listed; no signing or webhooks documented | Request access via lwolf.com/api-portal form [S23]; no fees shown; partner approval presumably needed for CREA WEBForms tenants: UNVERIFIED | OREA forms via CREA WEBForms (licensee) | Workable; weaker docs than SkySlope; signing needs the separate Authentisign API |
| Lone Wolf Authentisign API | Yes (v3, updated 2025-10-28) [S24] | API token + sandbox; create signing (multipart), participants, send, history, per-signing CallbackUrl (event catalogue and payload not published) [S25] | Via API portal; pricing not published | Signs rendered PDFs | OK; polling may be needed because callback events are undocumented |
| Lone Wolf Inkless (standalone e-sign API, launched 2025-08-25) | Yes, instant sandbox, no sales call [S26] | REST, templating, webhooks, white-label; billed only on completed signings | US$0.75/envelope no commitment; US$0.50 at 1,000/mo; US$0.40 at 10,000/mo; US$0.30 at 100,000/mo [S27]. Canada availability and data residency UNVERIFIED | None (signing only) | Cheapest per-envelope path; needs the Canada question answered |
| NexOne / NexOne Agent | No public docs found. GetApp lists "API" as a feature: UNVERIFIED [S28] | Integrations with CREA WEBForms, DocuSign, Instanet Forms, GeoWarehouse (property data into forms), Lone Wolf back office, EnviroMint; "Become a partner" = contact form [S29] | Unknown; contact NexOne | OREA and AREA licensee | Unknown until they answer |
| Dotloop (Zillow) | Yes, Public API v2 docs public [S30] | OAuth2 (web-server apps only), loops, Loop-It (create loop with property + participants + template), loop templates (read), documents upload, participants, contacts, webhooks (on request), 100 req/min/user; no e-sign endpoints | Apply at dotloop.com/developers; dotloop approves; licence forbids replicating its UX or forms [S31]. Zillow dropped its own Premier Agent dotloop integration 2024-12-06 | OREA licensee since 2020-02-27 [S32]; Canadian docs silent: UNVERIFIED | Workable but strategically weak (Zillow-owned, no signing API, few Ottawa users known) |
| CREA WEBForms itself | No API | Linked e-sign apps only | Member benefit | OREA forms | Only through Lone Wolf's APIs above |
| DocuSign Rooms for Real Estate | Rooms API, contact sales [S19] | Transaction rooms; not retired as of today (no EOL notice found) [S33] | Enterprise | Not an OREA licensee | Not recommended |

## 3. Legal and licensing constraints (plain list)

1. OREA copyright and licence. Forms are "for use by OREA members and certain licensees only"; a separate written licence agreement is required to make them available "in any software/technology platform that applies functionality to them"; forms may not be modified; OREA's disclaimer and copyright notice must stay; access must be limited to OREA members; use must stop on OREA's written request. The terms do not address prefilling. Contact: StandardForms@orea.com [S1], [S2].
2. Blank PDFs. A member may download forms for her own transactions, but NRG Agent hosting, rendering or prefilling the blanks for tenants is "applying functionality" and needs an OREA licence. Precedents show OREA grants such licences to software companies (DealTap 2014, dotloop 2020, SkySlope 2021) [S32], [S18]. Fees and eligibility: not public, UNVERIFIED. BCREA runs an equivalent "Technology Providers' Licensing Application" (page exists; terms not retrievable today, 403) [S34].
3. Prefilling through a licensee's API. SkySlope's partner API lets a third party create files, add parties and import MLS data; Cloze does exactly this [S16]. Whether that third party also needs its own OREA licence is not stated anywhere: UNVERIFIED, ask OREA and SkySlope.
4. TRESA / RECO. Agents must give and explain the RECO Information Guide to a prospective client or self-represented party before services; an acknowledgement is not legislated but brokerages may require it; RECO's online tool emails a confirmation (links expire after 7 days; RECO keeps no copies); the onus is on the agent if there is a complaint [S35]. Self-represented parties also receive the Information and Disclosure to Self-represented Party form [S36]. Any workflow we build should capture the guide step before the first form.
5. Who may prepare and present forms. Only registrants trade in real estate; an agent may help a self-represented party with the mechanics of an APS but not advise them [S37]. RECO has no published rule on AI-drafted forms; the safe posture is "AI drafts, registrant reviews, presents and sends" (consistent with NRG Agent's existing drafts-only rule). UNVERIFIED; ask RECO.
6. E-signature validity. Electronic Commerce Act, 2000: the exclusion for documents creating or transferring interests in land (s.31(1)4) was repealed effective 2015-07-01, so agreements of purchase and sale and leases may be signed electronically; wills, codicils, powers of attorney and negotiable instruments remain excluded; nobody is obliged to accept electronic documents without consent (s.3); the signature must reliably identify the signer and link to the document (s.11(3)); registration still goes through Ontario's electronic land registry [S38], [S39]. I could not open the consolidated statute text (e-Laws and CanLII blocked the fetcher): wording taken from the Bill 28 explanatory note and a Bennett Jones analysis.
7. Quebec (if ever). OACIQ accredits e-signature systems ($2,170.73, or $5,770.60 with clause verification; 2-year term) and warns that out-of-province systems may not comply; the agency executive officer must authorise the system [S12].
8. Privacy and messaging. PIPEDA for client data, CASL for every outbound email (already NRG Agent rules). DocuSign developer-plan envelopes sent from demo accounts are not legally valid [S19].

## 4. Board / MLS data side

- PropTx exposes listing data through the RESO Web API under three online agreements: IDX (active listings), DLA (own listings), VOW (incl. two years of solds); the broker of record confirms; a member may name an "Affiliated VOW Partner". Contact dataagreements@proptx.ca, 416-443-8131 [S40]. This is an alternative to SimplyRETS for Ottawa tenants, not a forms API.
- No board-level forms API or SSO exists; boards bundle a vendor (PropTx: SkySlope; non-PropTx boards: CREA WEBForms). SkySlope's partner API has "Import MLS Data into File", so listing prefill happens inside SkySlope from the board feed, not from our feed.
- CREA DDF: already rejected for NRG Agent (per-client SimplyRETS feeds instead); unchanged.

## 5. Other provinces (one paragraph each)

British Columbia. BCREA owns and copyrights its Standard Forms and delivers them through CREA WEBForms (last release 2025-12-01); it operates a Technology Providers' licensing application for software vendors [S41], [S34]. SkySlope's Canada page mentions BC only for two-tier commission, not BCREA forms [S42]. For BC the forms vendor would be Lone Wolf/WEBForms, so the TransactionDesk Partner API is the BC path. UNVERIFIED whether SkySlope holds a BCREA licence.

Alberta. AREA creates and owns Alberta's forms; only REALTORS may use them [S43]. They are delivered through NexOne's repree system (AREA logo login) and CREA WEBForms [S44]. Alberta path: NexOne (no public API) or Lone Wolf/WEBForms.

Quebec. OACIQ's 62 electronic forms (30 mandatory) are distributed by Centris on InstanetForms by annual subscription; Authentisign received provincial approval in 2016; any e-sign system must meet OACIQ specs or be accredited [S12]. NexOne integrates Instanet Forms [S29]. Quebec is a separate build (French, OACIQ accreditation).

Architecture consequence: a "forms provider" abstraction per tenant (SkySlope for PropTx boards, Lone Wolf/WEBForms for BC/AB/non-PropTx Ontario boards, Centris for QC) over one e-sign/tracking layer. The SkySlope path alone covers OREB, TRREB, LSTAR, Niagara, Central Lakes and KAREA.

## 6. Competitive scan: AI that fills forms

| Product | What it does | Status / evidence |
|---|---|---|
| Cloze + SkySlope Forms (Maia) | Voice or text command creates a prefilled SkySlope form (buyer agreement, listing agreement, purchase offer) from a contact/property record; logs the agent into SkySlope in the background | Live 2026-05-21; region not stated [S16] |
| Sidekick + Lone Wolf | AI picks the right TransactionDesk/zipForm by transaction type and jurisdiction and fills it | Vendor blog 2026-03, single source, UNVERIFIED [S45] |
| SkySlope native automation | Auto-generates buyer agreements and the signature flow | Vendor marketing [S46] |
| Lone Wolf forms editor / Transact | Auto-populates from parties, listings and offers; suggests entries from past deals | Vendor pages, US-focused [S47] |
| DocuSign Iris | AI form prep (shows only relevant fields, Jan 2026); AI-assisted Web Forms (May 2026) | Generic, not real estate [S48] |
| AiOffers / OfferCopilot (Cambridge, Ontario) | "A complete Ontario offer in minutes", assistant "Alfred" checks documents before signing | Site live; forms access, licence, pricing and launch status not stated [S49] |
| Papered Inc., myAbode, MaxHQ, DocEM | Ontario OREA licensees; likely small transaction/forms tools | Not researched beyond the OREA list [S2] |
| instafill.ai, pdfguru, pdfliner "fill OREA Form 100" | Generic PDF fillers hosting OREA 100 | No licence visible; avoid as a model [S50] |

Takeaway: nobody has shipped "fill the APS from a chat" for Ontario end-to-end; the Cloze/SkySlope integration is the closest and proves the SkySlope partner API supports it.

## 7. Recommended integration path

First: SkySlope Forms Partner API (DigiSign included).
- Why: Narges and every PropTx-board agent already have SkySlope Forms + DigiSign in their dues; the OREA licence stays with SkySlope; the API already covers the four steps Roozbeh named: find (Get Forms / Libraries / Templates), fill (Create File + Add Contacts + Import MLS Data + Apply Template), send (Create Envelope + Start Signing Session), track (Get Envelope Signers, Get Signed Documents, signed-documents webhook, Download PDF). OAuth PKCE per agent means each tenant user authorises her own SkySlope account from the NRG Agent PWA; no shared credentials.
- Worker fit: plain HTTPS/JSON; tokens per user in D1 (encrypted); webhook receiver route; refresh via offline_access.
- Trade-offs: credentials are gated by SkySlope partnerships (timeline unknown); field-level prefill beyond contacts/MLS/templates is not documented, so clause text or price terms may still need the agent in SkySlope's editor; write scopes unpublished; no price known.

Fallback: DocuSign eSignature REST API for send + track only.
- Agent completes the form in SkySlope or WEBForms as a member, exports the PDF, attaches it in NRG Agent; we create the envelope with tabs, send, track via Connect, store the signed PDF in the tenant library. Starts at CA$66/month on Starter (40 envelopes/month); confirm embedded signing availability. Legally clean because we never touch OREA blanks. If Lone Wolf confirms Inkless in Canada, it is the cheaper per-envelope alternative for the same role.

Long term: our own OREA licence (StandardForms@orea.com) so NRG Agent can render and prefill forms in-app for tenants on any board; required for the full "fill the APS from chat" vision without a vendor in the loop. Expect a negotiation and an annual fee (amount unknown).

For BC/Alberta tenants later: Lone Wolf TransactionDesk Partner API + Authentisign API (same abstraction, different provider).

## 8. Unknowns that need a call or email (Rome to route; drafts on request)

1. SkySlope partnerships (skyslope.com/about-us/contact-us, request-demo form): how to obtain partner OAuth client credentials; cost or revenue share; which write scopes exist (files, contacts, templates, envelopes, mls.import); is there an endpoint to set individual form field values; which endpoints are still "coming soon"; whether PropTx-provisioned member accounts can authorise third-party apps; Canadian data residency.
2. OREA Standard Forms (StandardForms@orea.com): does a third-party app that prefills OREA forms through a licensee's API need its own OREA licence; terms, fee and eligibility of a direct licence for NRG Agent.
3. OREB / PropTx (proptx@oreb.ca, membership@oreb.ca): confirm SkySlope Forms + DigiSign are included in dues for all members; whether WEBForms is still available to OREB members; policy on third-party apps connecting to member SkySlope accounts.
4. RECO (registration@reco.on.ca): position on AI-drafted forms and on software preparing documents for a registrant's review.
5. DocuSign Canada sales: embedded signing on Starter/Intermediate via API; Canadian data centre; envelope overage pricing.
6. Lone Wolf (lwolf.com/api-portal request form): TransactionDesk partner access for CREA WEBForms tenants; Inkless availability and data residency in Canada.
7. Narges / Royal LePage office: whether the brokerage mandates or bundles any forms or e-sign tool (rlpSPHERE, DocuSign).
8. NexOne (nexone.ca/contact-us): whether an API or partner integration exists.

## 9. Sources (all accessed 2026-11-20)

- S1 OREA Standard Forms Terms of Use: https://orea.com/standard-forms-clauses/Terms-of-Use
- S2 OREA forms page, "Licensed Third Party Providers": https://www.orea.com/forms
- S3 CREA WEBForms: https://www.crea.ca/realtor-members/crea-webforms/
- S4 PropTx (tools, member boards): https://proptx.ca/
- S5 OREB launches PropTx MLS (release 2025-02-21, transition 2024-11-25): https://www.oreb.ca/newsroom/ottawa-real-estate-board-launches-new-proptx-mls-system/
- S6 OREB members dashboard (SkySlope Forms file sharing live): https://members.oreb.ca/feed/
- S7 TRREB + SkySlope release (2022-11-29): https://www.newswire.ca/news-releases/canada-s-largest-real-estate-board-trreb-partners-with-skyslope-to-bring-digital-forms-library-to-over-70-000-members-810824717.html
- S8 Brampton board: Authentisign sunsetting 2023-06-30: https://bramptonrealestateboard.blog/2023/05/31/authentisign-is-sunsetting-on-june-30/
- S9 rlpSPHERE launch (2020): https://www.insiderealestate.com/news/canadas-largest-real-estate-company-royal-lepage-partners-with-inside-real-estate-to-deliver-powerful-new-tech-ecosystem-rlpsphere
- S10 Royal LePage selects DocuSign (2014-06-10): https://businesswire.com/news/home/20140610005262/en/Royal-LePage-Selects-DocuSign-to-Streamline-Real-Estate-Deals-in-Canada
- S11 C.A.R. FAQ on Transact replacing zipForm: https://student.car.org/-/media/CAR/Documents/Transaction-Center/PDF/zipForm-Guides-2024/FAQs.pdf
- S12 OACIQ electronic forms, signatures and accreditation fees: https://oaciq.com/en/broker/licence-certification/subscription-service-to-electronic-forms ; https://www.oaciq.com/en/broker/electronic-signatures/ ; https://oaciq.com/en/pages/certification-applications
- S13 SkySlope Forms Partner API docs: https://forms.skyslope.com/partner/api/docs
- S14 SkySlope Offers API (mirror): https://apis.io/apis/skyslope/skyslope-offers-api/
- S15 SkySlope API access notes: https://support.skyslope.com/support/solutions/articles/156000366279-skyslope-transaction-management-apis ; https://apis.io/providers/skyslope/
- S16 SkySlope + Cloze integration (2026-05-21): https://www.rismedia.com/2026/05/21/skyslope-cloze-expand-integration/
- S17 SkySlope + OneKey MLS (2026-01-28): https://www.rismedia.com/2026/01/28/skyslope-and-onekey-mls-partner-to-integrate-skyslope-forms/
- S18 SkySlope launches Forms in Ontario under OREA licence (2021-07-29): https://newswire.ca/news-releases/skyslope-launches-forms-product-in-ontario-to-upgrade-the-agent-experience-808727415.html
- S19 DocuSign developer plans, Canada: https://ecom.docusign.com/en-CA/plans/developer
- S20 DocuSign community thread on Starter plan embedded signing: https://community.docusign.com/developer-tools-175/does-the-starter-api-plan-support-embedded-signing-clientuserid-envelopeviews-createrecipient-27610
- S21 DocuSign CREA member offer: https://www.docusign.com/offer/crea
- S22 Lone Wolf TransactionDesk Partner API: https://apidocs.lwolf.com/doc/transactiondesk-api
- S23 Lone Wolf API portal: https://lwolf.com/api-portal
- S24 Lone Wolf Authentisign API (v3): https://apidocs.lwolf.com/doc/authentisign-api
- S25 Authentisign webhooks (mirror): https://apis.io/asyncapis/lone-wolf/lone-wolf-authentisign-webhooks/
- S26 Inkless launch (2025-08-25): https://lwolf.com/press-releases/lone-wolf-launches-inkless-disrupting-legacy-e-signature-market-with-transparency-and-api-first-approach
- S27 Inkless pricing: https://signinkless.com/pricing
- S28 NexOne on GetApp: https://www.getapp.ca/software/2080798/nexone
- S29 NexOne partners and integrations: https://nexone.ca/?p=555
- S30 dotloop Public API v2: https://dotloop.github.io/public-api
- S31 dotloop API licence agreement: https://dotloop.com/api-license-agreement
- S32 dotloop + OREA (2020-02-27): https://www.newswire.ca/news-releases/dotloop-now-with-ontario-real-estate-forms-802679253.html
- S33 DocuSign Rooms for Real Estate (Canada page): https://www.docusign.com/en-ca/products/rooms-for-real-estate
- S34 BCREA technology providers licensing application: https://www.bcrea.bc.ca/about-bcrea/technology-providers-licensing-application-for-bcrea-standard-forms-and-clauses/
- S35 RECO Bulletin 2.1, RECO Information Guide: https://www.reco.on.ca/agents-and-brokerages/reco-bulletins/reco-bulletin-2-1-reco-information-guide
- S36 RECO Bulletin 2.4, self-represented party: https://www.reco.on.ca/agents-and-brokerages/reco-bulletins/reco-bulletin-2-4-dealing-with-a-self-represented-party
- S37 TRREB TRESA tip card: https://trreb.ca/hlfiles/pdf/2023-TRESA-Tip-Card.pdf
- S38 Bill 28, Electronic Commerce Amendment Act, 2013 (explanatory note): https://www.ola.org/en/legislative-business/bills/parliament-40/session-2/bill-28
- S39 Bennett Jones, E-signatures and Ontario real estate deals (2015): https://www.bennettjones.com/Insights/Updates/2015/07/Esignatures-Do-They-Change-Ontario-Real-Estate-Deals
- S40 PropTx online data agreements (IDX/VOW): https://webapp.proptx.ca/oas/common/IDX_Data_Feed.jsp ; https://webapp.proptx.ca/oas/common/VOW_Data_Feed.jsp
- S41 BCREA standard forms updates via WEBForms: https://www.bcrea.bc.ca/standard-forms/new-and-revised-standard-forms-now-available-on-webforms/
- S42 SkySlope Canada: https://skyslope.com/canada/
- S43 AREA, who can use AREA forms: https://albertarealtor.ca/practically-speaking/who-can-use-area-real-estate-forms
- S44 AREA forms in repree (NexOne): https://nexone.ca/?p=1041 ; https://nexone.atlassian.net/wiki/spaces/RKB/pages/19562531/How+to+Gain+Forms+access
- S45 Sidekick + Lone Wolf (vendor blog): https://www.pulse.bot/proptech/blogs/sidekick-lone-wolf-unifying-brokerage-workflows-nationwide-79d4bebb-1758-43eb-9aee-714f6da39174/
- S46 SkySlope AI pages: https://skyslope.com/product/ai-in-real-estate-is-here-and-your-transaction-management-should-prove-it/
- S47 Lone Wolf forms editor: https://lwolf.com/node/4259 ; https://lwolf.com/operate/transactions/forms
- S48 DocuSign January 2026 release (Iris): https://www.docusign.com/en-ca/releases/january-2026
- S49 AiOffers / OfferCopilot: https://aioffers.ca/
- S50 Generic OREA 100 fillers (example): https://instafill.ai/category/orea-forms
