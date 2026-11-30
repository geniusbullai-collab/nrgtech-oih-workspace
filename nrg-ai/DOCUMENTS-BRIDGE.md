# NRG Agent documents bridge (B5, 2026-11-24)

Read-only access for a tenant's own website admin (OIH admin = tenant 1) to the documents NRG Agent made for that tenant
(CMAs, comparisons, deal sheets, letters...). Agreed with chat 4 via Rome; code in `src/b0_docs.js` (`agDocsBridge`), route in
`src/b0_agent_app.js` (`routeNrgAgentApp`, before the session check). Local proof: `scripts/test_accuracy_local.mjs` (B5 block);
journey: step "NRG Agent accuracy" (live: the journey tenant's own fresh lead key).

## Auth
`Authorization: Bearer <NRG_AGENT_LEAD_KEY>`: the tenant's website lead key, the same one the site already uses for
`POST /api/leads/in` (lookup `agLeadKeyLookup`; case and surrounding spaces tolerated). Unknown key: `401 {ok:false, error}`.
Scope: every document of the key's tenant (all users of the tenant), never another tenant's.

## List
`GET https://app.nrgtech.ca/api/leads/documents?email=&address=&inquiryId=&limit=50`

- `email` (lowercased): documents whose client's email matches. When `email` is one of the tenant's own NRG Agent users
  (e.g. narges@ottawaidealhomes.ca), documents with no client are returned too.
- `address`: street number + street name, normalised (case, punctuation, unit/city/postal stripped, Private=Pvt, Street=St,
  Drive=Dr...). Matched against the CMA subject address (kind `cma`) and the title (other kinds).
- Several params = OR. No `email` and no `address` = `400`. `inquiryId` is accepted and ignored in v1.
- `limit` default 50, max 100. Newest first.

Response:
```json
{ "ok": true, "documents": [ { "id": 2, "title": "CMA – 251 Tofino Private, Ottawa, ON", "kind": "cma",
  "clientEmail": null, "clientName": null, "address": "251 Tofino Private, Ottawa, ON", "oihInquiryId": null,
  "createdAt": 1795409822208, "contentType": "application/pdf", "bytes": 241060 } ] }
```
`kind` is NRG Agent's own value: cma, report, letter, guide, presentation, checklist, proposal, newsletter, listing, deal, other
(treat anything else as other). `address` is the CMA subject for `cma`, else null. `oihInquiryId` is always null in v1.
`createdAt` epoch ms. `bytes` = stored size.

## File
`GET https://app.nrgtech.ca/api/leads/documents/<id>/file` (inline) or `...?download=1` (`Content-Disposition: attachment`).
`404` for a document of another tenant, a deleted one, or a missing file. `cache-control: private, no-store`.

## Limits and logging
60 list calls and 120 file calls per key per 10 minutes (`429` with `retry-after: 600`). Every call (and every refusal) is an
`ag_events` row of type `docs_bridge` with the tenant, connection id, document id or count, and never the email or address.
No PII beyond the document row above. Read-only: nothing is created, changed or deleted through the bridge.
