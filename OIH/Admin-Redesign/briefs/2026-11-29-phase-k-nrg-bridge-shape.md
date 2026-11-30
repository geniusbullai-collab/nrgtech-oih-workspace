# Phase K: NRG Agent "all documents" bridge shape (from chat 3 via Rome, 2026-11-29)

Source: `nrg-ai/src/b0_docs.js`, offline 71/71, **not live yet**.

## Request
`GET https://app.nrgtech.ca/api/leads/documents?all=1&limit=50&before=<id>`
- Header: `Authorization: Bearer NRG_AGENT_LEAD_KEY` (existing OIH secret).
- Same tenant scope and logging as today's bridge.
- Rate limit: **60 list calls per 10 min per key**.
- `limit` defaults to 50, maximum 100.
- `before` is an id cursor; omit it on the first page.
- `all=1` wins over `email` and `address`.

## Response
`{ ok: true, documents: [...], next_before: <id> | null }`
- Sorted by id descending; includes every kind and every user. `next_before` is null on the last page.
- Each document carries:
  - `id`, `title`
  - `kind`: one of cma, report, letter, guide, presentation, checklist, proposal, newsletter, listing, deal or other
  - `clientEmail`, `clientName`: string or null
  - `address`: string or null (the CMA subject only)
  - `oihInquiryId`: always null; OIH does the matching
  - `createdAt`: epoch ms
  - `contentType`, `bytes`, `version`
  - `parent_id`: CMA revisions point to their parent; v1 has `parent_id` null
- Files are served by the existing route `/api/leads/documents/<id>/file[?download=1]`.

## Probe and degrade
- HTTP 400 `{ok:false, error:"Give email or address…"}` for `?all=1` means **not live yet**. Fall back to the b5b owner path, plus the quiet line "Documents saved to a client in NRG Agent appear here once the connection is updated."
- 200 with `documents: []` means live but empty.
- 401 means a bad key: show an admin-only error and never retry in a loop.

## Rules for the OIH side
- Cache the list server-side for 60 s, as B5 does. The badge count comes from the same cached call, so a page load is never a second call. Stay well inside 60 calls per 10 min.
- Group CMA versions with the newest first, labelled e.g. "v2 of 251 Tofino CMA".
- Matching to an OIH inquiry or contact is done on the OIH side by `clientEmail` first, then by `address`, read-only.
- The last-viewed time for the badge is stored in D1 `app_state`, never KV.
