# NRG Agent: transaction forms + e-signature — plan for Roozbeh

_Rome, 2026-11-20. Built from two specialist reports: `2026-11-20-forms-esign-research.md` (Research, 50 sources) and `2026-11-20-forms-esign-tech-assessment.md` (Tech, read-only code audit). Rome independently verified the two load-bearing facts: SkySlope's partner API docs exist (OAuth 2.0 auth-code, sections Files / Templates / Contacts / Documents / Envelopes / Webhooks / Forms / Libraries / Buyer Agreements) and proptx.ca lists SkySlope Forms + SkySlope Offers as services with OREB as a member board._

## The answer in one paragraph

There is no "OREB API" for forms. Boards do not run forms systems; they bundle a licensed vendor. OREB moved to PropTx (TRREB's MLS company) on 2024-11-25, and PropTx bundles **SkySlope Forms + Offers (with DigiSign e-signature)** for every member, so Narges and every Ottawa agent already pay for SkySlope in their dues. The forms themselves belong to **OREA**, which licenses only eight vendors (SkySlope, NexOne, CREA WEBForms, Dotloop, DocEM, myAbode, Papered, MaxHQ); DocuSign is not one of them, it only signs PDFs. So the way to "connect NRG Agent to OREB" is to connect it to **SkySlope's partner API**, where the forms stay licensed and signing is included. DocuSign is the fallback for send + track only.

## What each tool is (the names you used)

| Name | What it actually is | API? |
|---|---|---|
| OREB | The board. Runs on PropTx MLS since Nov 2024. Bundles SkySlope Forms/Offers. No forms API of its own. | No (MLS data we already get via SimplyRETS) |
| SkySlope Forms ("SkuSlope") | OREA-licensed forms library + DigiSign e-sign, included for PropTx boards | Yes, partner API (OAuth 2.0 + webhooks), credentials by partnership only |
| DocuSign | Generic e-signature. Not an OREA licensee; cannot supply the forms | Yes, fully public, free sandbox, CA$66/mo Starter (40 envelopes) |
| NexOne | Canadian transaction platform, OREA licensee, links to WEBForms/DocuSign | No public API; "become a partner" contact form |
| CREA WEBForms | Still alive (not retired), powered by Lone Wolf TransactionDesk | Only via Lone Wolf's partner API (no signing documented) |
| Lone Wolf Authentisign / Inkless | Lone Wolf e-sign; Inkless = usage-priced API (US$0.75/envelope), Canada availability unverified | Yes |

## Legal lines we cannot cross

1. **We may not host, render or prefill blank OREA forms ourselves** without our own OREA licence ("applying functionality" to the forms). Fill has to happen inside a licensee (SkySlope) or on a PDF the agent exported herself.
2. **NRG Agent never signs and never sends an offer on its own.** The agent (a RECO registrant) reviews, presents and sends. This matches the existing drafts-only rule; "send for signature" goes behind the same one-tap approval gate as emails.
3. E-signatures on an Agreement of Purchase and Sale are valid in Ontario (since 2015-07-01); clients must consent to electronic documents.
4. TRESA: RECO Information Guide must be given before services; the agent is responsible.
5. Signed PDFs are client personal information (PIPEDA): store status + link by default, keep copies in R2 only when the agent asks, purge with the account.

## Recommended path (three phases)

**Phase 1 – the deal record (≈1 week, no vendor needed).** Today NRG Agent's clients table holds name, email, phone, consent; listings give address, MLS number, price, beds, baths. An APS or Buyer Representation Agreement also needs legal names of all buyers, co-buyer/spouse, lawyer, deposit, irrevocable date, chattels/exclusions, conditions, brokerage and RECO numbers. Tech proposes `ag_deals` + `ag_deal_parties` + `ag_forms` tables, `save_deal` / `find_deals` / `prefill_form` tools, a "missing fields" checklist in chat, and a deal-sheet PDF from the existing document engine. Useful alone, and required by every vendor path.

**Phase 2 – send and track (≈1 week after credentials).** Either SkySlope (preferred: create file, add contacts, import MLS data, apply template, create envelope, DigiSign session, signed-document webhook, download PDF) or DocuSign as fallback (agent exports the completed PDF from SkySlope/WEBForms, NRG Agent builds the envelope with tabs, Connect webhook, status on Today, push). New connection kinds plug into the existing encrypted `ag_connections` framework; webhooks copy the Stripe/Twilio verified-signature pattern. Two or three new Worker secrets.

**Phase 3 – vendor-side fill (1–2 weeks, after SkySlope confirms scopes).** `find_forms` against SkySlope's catalogue, field-level prefill from the deal record if SkySlope exposes it (not documented today; contacts + MLS import + templates are).

**Long term:** NRGTech's own OREA Standard Forms licence (StandardForms@orea.com), which is what "fill the APS from chat" with no vendor in the middle requires. Precedents: DealTap 2014, dotloop 2020, SkySlope 2021. Fee unknown.

**Other provinces:** same abstraction, different provider (BC/Alberta → Lone Wolf TransactionDesk + Authentisign; Quebec needs OACIQ-accredited e-sign, out of scope).

## What is blocked and on whom

| Blocker | Who | What to ask |
|---|---|---|
| SkySlope partner credentials, cost, write scopes, prefill endpoint, whether PropTx-provisioned member accounts can authorise a third-party app | Roozbeh emails SkySlope partnerships | draft in `2026-11-20-forms-esign-vendor-emails.md` |
| Whether prefilling via a licensee's API needs our own OREA licence; direct licence terms | Roozbeh emails OREA Standard Forms | draft in the same file |
| Confirm SkySlope + DigiSign in OREB dues; third-party app policy | Roozbeh emails OREB/PropTx | draft in the same file |
| Does Royal LePage mandate a forms/e-sign tool for Narges | Narges | one question |
| DocuSign: embedded signing on Starter, Canadian data centre | only if the fallback is chosen | DocuSign sales |

## Decision for Roozbeh

1. **Go SkySlope-first** (recommended) and send the two emails now, while Tech builds Phase 1, which needs no vendor. Or
2. **Go DocuSign-first**: faster to start (free sandbox today), but the agent still fills the form in SkySlope by hand and NRG Agent only sends and tracks.

Either way Phase 1 (deal record) is the same and can start on your word.

## Cost picture (what is known)
- SkySlope: included in OREB dues for the agent; partner API price unpublished.
- DocuSign: CA$66/month Starter per agent account (40 envelopes), billed to the agent's own account if they connect it.
- Lone Wolf Inkless: US$0.75 per completed envelope, no commitment (Canada unverified).
- Our side: Sonnet prefill mapping ≈ US$0.02–0.05 per form; status checks negligible.
