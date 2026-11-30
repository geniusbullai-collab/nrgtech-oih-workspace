# Broker letter: fact sheet (RECO AI guidance vs NRG Agent)

Research, 2026-11-24. For Content to draft a letter from Narges (or Roozbeh) asking the broker of record to approve NRG Agent in writing. Read-only; no one was contacted.

## 1. Who to address

**Jason Matthew Ralph, Broker of Record, Team Realty Inc. (trade name Royal LePage Team Realty), 1723 Carling Avenue, Ottawa, ON K2A 1C8.** RECO brokerage registration 4713646. Settled from the RECO public register on 2026-11-24 [1]:
- Narges is listed as Salesperson, registration 5023780. Her brokerage is "TEAM REALTY INC.", trade name "ROYAL LEPAGE TEAM REALTY", at 1723 Carling Ave.
- The register lists Team Realty Inc. (4713646) at that address with Broker of Record "Jason Matthew Ralph".
- The brokerage's own site agrees: Jason Ralph, "BROKER OF RECORD", on the management team [2].

Two things to avoid:
- **Brent McElheran is not her broker of record.** He is shown as "Broker of Record" at the Carling office [2], but on the register he is the broker of record of a *separate* brokerage at the same address: McElheran and Associates Inc. (trade name "Royal LePage Team Realty McElheran and Associates", registration 5003879) [1].
- **Branch managers are not the broker of record.** Michael Lewicki, Jennifer Reynolds, Ian Fortugno, Kent Browne and others run branches [1].

Salutation: "Dear Mr. Ralph". If unsure, use "Attention: Broker of Record, Royal LePage Team Realty".

Context: memory (`project_nrgtech_show_followups.md`) records that "Jason, RLP Team Realty owner" met NRGTech at the 2026-10-22 show, and a meeting-request email was drafted. The letter should **disclose that Narges co-founded OIH with Roozbeh, who owns NRGTech**. RECO asks for vendor transparency, and the broker is also a sales prospect.

## 2. What RECO says to check

All quotes are exact, from the guidance page [3], read in-browser on 2026-11-24. That page shows no date. The news page [4] dates the guidance **2026-10-22**.

The news page has the consent line and a "Vet the tools" line. It does **not** mention Broker of Record approval or the five checks [4]. Both are on the guidance page [3]. That page is the guidance document: no separate PDF is linked.

The guidance page introduces the checks with "Before using any AI platform, it is recommended that you check these five essential factors". The checks are recommended, not mandatory. The rows marked † come under "must do the following".

| RECO item | Exact wording [3] |
|---|---|
| Data storage and training | "Find out where data is stored, if it trains the AI, and how to opt out." |
| Encryption, access, breach | "Confirm the tool uses encryption, limits data access, and has a breach notification policy." |
| Real-estate fit | "Use tools built specifically for real estate, as general AI carries higher risks." |
| Vendor accountability | "Ensure the company is transparent about its sources and stands behind its accuracy." |
| Broker of Record approval | "Check that the tool aligns with company policy and has Broker of Record approval." |
| Client written consent † | "Obtain explicit, written consent from clients before entering any personal details or contract terms into AI platforms." News page [4] wording: "obtain the client's written consent before entering confidential information into any AI tool." |
| No public AI tools | "Do not enter personal, financial, or confidential client/transaction data into public AI platforms." |
| Verify output | "independently verify all content before relying on or sharing it." |
| Accountability | "The use of AI does not transfer professional responsibility to a technology provider". The page also says brokerages should keep "an approved tool list". |

Cited law [3]: TRESA ss. 26, 34, 35, 37; Code of Ethics (O. Reg. 365/22) ss. 5, 8, 12.

## 3. NRG Agent against each check

Each fact below is backed by repository code or a vendor document.

**Data location**
- Data sits in Cloudflare D1 (database `DB`) and R2 (file bucket `FILES`). These are the only storage bindings in `nrg-ai/src/bindings.live.json`.
- Documents and brand files are written to R2 (`nrg-ai/src/b0_docs.js:500-502`).
- D1 offers no Canadian jurisdiction or location hint (EU, FedRAMP and US jurisdictions only; North America hints) [6].
- Anthropic processes AI requests. Its processing region is UNVERIFIED.
- **Say plainly:** data is processed and stored outside Canada.
- The live D1 region for this account is UNVERIFIED (Ops can read it in the Cloudflare dashboard).

**Training**
- Anthropic's Claude API runs the AI. The live chat model is Haiku 5.5, and Sonnet 5.5 handles harder requests (`b0_agent_app.js:10-18`).
- Anthropic's Commercial Terms (effective 2025-06-17) say: "Anthropic may not train models on Customer Content from Services." Data is processed under Anthropic's Data Processing Addendum [7].
- Anthropic deletes API inputs and outputs "within 30 days" by default [8].
- The nrgtech.ca privacy policy (updated 2026-11-05) says "We do not use your data to train AI models either." [9]
- No opt-out is needed, because no training happens.

**Encryption**
- D1 and R2 encrypt data at rest with AES-256 (GCM) and in transit with TLS [10][11].
- Connection credentials (mailbox, CRM, MLS) are also sealed with AES-GCM under an application secret (`b0_agent_app.js:319-345`).
- Client records themselves rely on platform encryption only. This includes legal name, address and date of birth on the client row (`b0_agent_app.js:2572-2583`). They are not field-encrypted.

**Access limits**
- Sign-in uses a one-time 6-digit emailed code. Only a hash of the code is stored, the code expires, and it allows 5 tries (`b0_agent_app.js:233-256`).
- The session cookie is HttpOnly, Secure and SameSite (`:274`).
- Data queries are scoped to the user, or to the team for a tenant owner (`b0_team.js` `agTeamScope`). The tenant owner can see teammates' clients.
- Production access is limited to "NRGTech staff who need it" [9].

**Breach notification**
- **No written breach-notification policy or procedure exists** for NRG Agent: none in the repo, and the privacy policy does not mention it [9].
- What exists is operational alerting only: chat-error and cost alerts emailed to NRGTech (`b0_agent_app.js:2823`, `:2175`).

**Real-estate fit**
- NRG Agent is built for realtors: CRM, MLS® feed, Canadian calculators, deal records.
- It keeps a CASL consent record per contact and will not text a contact whose consent is "none" (`b0_agent_app.js:1215`).

**Drafts and approval**
- Messages are drafts. The agent sends them with a tap, and the model is told "you never send" (`b0_agent_app.js:2421`, `:2745`).
- **One exception, off by default:** an owner-enabled after-hours autopilot. Between 9 pm and 8 am it sends only the first reply to a new website lead (`b0_agent_app.js:990-1003`, `:1066`). The letter should state this, or say it stays off.

**Signing and offers**
- The rule line reads: "NRG Agent never signs or sends an offer by itself. It prepares; you review and tap Send." (`b0_deals.js:16`).
- The prompt rule forbids signatures, initials and sending agreements, "with no exception for autopilot" (`:18`).
- E-signature is not built (`b0_deals.js:8`).

**OREA forms**
- NRG Agent does not host, show or fill OREA forms.
- `prefill_form` returns a list of facts and NRGTech's own deal-sheet PDF, and "nothing is filled into a real form" (`b0_deals.js:566`).
- The sheet says it is "not a form, not an offer and not legal advice" (`:500`).
- OREA forms stay in the brokerage's licensed software (SkySlope).

**Retention and deletion**
- When an account is deleted, its data is deleted (`b0_agent_app.js:2277-2310`).
- Accounts are purged 30 days after the trial or subscription ends (`:2209`, `:2312`).
- A deletion or export request is handled within 30 days [9].

**Verifying output**
- The agent reviews every draft.
- Deal facts come only from what the agent dictates. The tool never says a form was filled, sent or signed unless a tool result shows it (`b0_deals.js:18`).

## 4. Gaps to fix or disclose before sending

1. **No client written AI-consent step.** The `consent_type` field records CASL consent, not RECO AI consent. RECO's † item falls on Narges. A short consent clause or form is needed, plus a place in NRG Agent to record it.
2. **No written breach-notification policy.** It should commit NRGTech to notify the brokerage, and to PIPEDA's 24-month breach record [5].
3. **No data-processing agreement between NRGTech and the brokerage.** The lawyer question list already covers it (`_team/reports/2026-11-24-lawyer-questions.md`).
4. **The privacy policy does not say data is processed outside Canada.**
5. **The privacy policy names "D1 and KV", but live storage is D1 and R2.** The policy needs a fix.
6. **Data region is unconfirmed:** the D1 primary region and Anthropic's processing region.
7. **Client personal data has no field-level encryption.**
8. **Conflict of interest:** Narges is related to the vendor through OIH and Roozbeh. Disclose it in the letter.

## Sources (all accessed 2026-11-24)
1. RECO public register, brokerage-name search "Royal LePage Team Realty" and salesperson search "Shahsavarani", https://registrantsearch.reco.on.ca/
2. Royal LePage Team Realty, About page and agent pages (Jason Ralph, Brent McElheran), https://teamrealty.ca/about/ , /agent/jason-ralph/ , /agent/brent-mcelheran/
3. RECO Guidance – Use of Artificial Intelligence, https://www.reco.on.ca/agents-and-brokerages/reco-bulletins/reco-guidance-use-of-artificial-intelligence/
4. RECO news item, same title, dated 2026-10-22, https://www.reco.on.ca/news/reco-guidance-use-of-artificial-intelligence/
5. Earlier report §A6 (PIPEDA), `_team/reports/2026-11-23-admin-specs-review/research-report.md`
6. Cloudflare D1 data location, https://developers.cloudflare.com/d1/configuration/data-location/
7. Anthropic Commercial Terms of Service (effective 2025-06-17), https://www.anthropic.com/legal/commercial-terms
8. Anthropic Privacy Center, "How long do you store my organization's data?" (dated 2026-07-01), https://privacy.claude.com/en/articles/7996866
9. NRGTech privacy policy (last updated 2026-11-05), https://nrgtech.ca/privacy
10. Cloudflare D1 data security (modified 2026-04-21), https://developers.cloudflare.com/d1/reference/data-security/
11. Cloudflare R2 data security (modified 2026-04-21), https://developers.cloudflare.com/r2/reference/data-security/
