# Brief for a lawyer: NRG Agent, Ontario real-estate forms and AI drafting

_Draft prepared by Rome for Roozbeh, 2026-11-24. Nothing has been sent. Roozbeh chooses the lawyer and sends this himself. This is background for legal advice; it is not legal advice._

**Who is asking:** NRGTech (Ottawa, owner Roozbeh Abbasi), which builds **NRG Agent**, an AI assistant for Ontario real-estate registrants at app.nrgtech.ca. Our first user is Narges Shahsavarani, a registrant at Royal LePage Team Realty (Ottawa).

**What NRG Agent does:**
- It drafts emails, documents and deal summaries.
- It keeps a record of each transaction: parties, price, deposit, dates, conditions.
- It asks the agent for missing facts.
- The agent reviews and approves everything before it goes out.
- NRG Agent never signs and never sends an offer on its own.

**What we want:** a short written opinion (about one hour) on the four questions below, so we can design the product safely. A paragraph each is enough.

## (a) Clause text and form filling, and the Law Society Act

**Background:**
- Registrants draft agreement clauses in the course of a trade. Our understanding is that the Law Society Act's exemption (s.1(8), para. 1) covers the registrant, not a software company.
- Narges asked for NRG Agent to help prepare offers: pick conditions (financing, inspection, status certificate), fill their blanks, and put them in the offer.
- Our planned design:
  - NRG Agent only selects clauses from a library the brokerage has approved, and fills the blanks with facts the agent gave.
  - It never writes or rewords clause text.
  - Anything else is the agent's own words, labelled "custom, agent to decide; consider the client's lawyer".
  - Forms themselves are filled with the agent's facts, and the agent reviews before anything is sent.

**Question:**
1. Does NRGTech, by supplying this tool, provide legal services or practise law?
2. Is the "approved library only, agent's own words otherwise" line sufficient?
3. Does anything change if NRG Agent suggests which approved clause fits the deal, for example "condo, so status certificate review"?

## (b) Sending a completed OREA form through DocuSign

**Background:**
- The Ontario Real Estate Association (OREA) owns the standard forms: purchase agreement, buyer representation agreement, amendments, waivers.
- Its terms require a licence for any platform that "applies functionality" to the forms.
- OREA told us on 2026-11-23 that third-party tools must integrate through a licensed provider's back end, and that it is not issuing new licences at present.
- Our plan:
  - OREA forms are filled only inside SkySlope (a licensed provider, bundled through the Ottawa board), using SkySlope's partner API.
  - Until we have SkySlope access, the agent completes the form in SkySlope herself and exports the PDF.
  - NRG Agent would then send that finished PDF for signature through DocuSign, which is not an OREA licensee. It would also track the signing status. Our code does not edit the form.

**Question:**
1. Is sending an OREA form already completed in a licensed platform through DocuSign "applying functionality" under OREA's terms?
2. Separately, is storing the agent's own completed and signed OREA forms on her deal record a concern?

## (c) Data-processing terms between NRGTech and a brokerage

**Background:**
- NRG Agent stores client personal information for the registrant's business: names, contact details, deal terms, and later identity-verification (FINTRAC) records.
- Storage is on Cloudflare (D1 database and R2 files, encrypted at rest by the platform). AI processing is by Anthropic's Claude API. Both run outside Canada.
- Connection credentials are encrypted by our application. Access is limited to the agent's own account.
- The brokerage, not the agent or NRGTech, holds FINTRAC (5-year) and trade-record (6-year) obligations.
- RECO's AI guidance (2026-10-22) says:
  - registrants need clients' written consent before confidential information goes into an AI tool
  - registrants should vet tools for storage, training use, encryption, access and breach notification

**Question:**
1. What should a short data-processing agreement between NRGTech and a brokerage (and its agents) contain under PIPEDA?
   - Purposes, safeguards, sub-processors outside Canada, breach notice, retention and deletion on exit.
   - Who is the controller of FINTRAC and trade records.
2. Is a client consent line in the agent's own onboarding enough, or does it need to appear in each deal?
3. Our current decision: we ask for written consent before a client's details go into the forms work, but we are not asking clients whose contact records were already imported into NRG Agent (about 1,754, from the agent's CRM and newsletter list) for consent now. Is that acceptable under RECO's guidance and PIPEDA, or do existing records need consent (or a notice) too?

## (d) A blank OREA form kept in Ottawa Ideal Homes' document library

**Background:**
- Narges's own website admin (ottawaidealhomes.ca) keeps a library of 21 documents she can attach to one-to-one client emails. One of them is a blank **OREA Form 410, Rental Application – Residential**.
- She supplied the PDF in September 2026. It is stored unchanged and has fillable fields.
- Our code does not fill it.
- NRG Agent can also find and attach documents from this library through a private connection.
- Clients receive it blank and fill it themselves.

**Question:**
1. May a registrant keep a blank OREA form in her own website's private document library and email it to clients this way?
2. Does it matter where her copy came from, for example exported from a licensed platform versus downloaded read-only from orea.com?
3. Should NRG Agent be prevented from attaching OREA forms from such a library?

**Documents we can provide on request:**
- OREA's 2026-11-23 reply
- the RECO guidance link
- a one-page description of NRG Agent's data flow
- the SkySlope partner API outline
- the list of documents in the library

Contact: Roozbeh, info@nrgtech.ca.
