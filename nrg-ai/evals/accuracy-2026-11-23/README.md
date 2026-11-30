# NRG Agent accuracy evals — Narges feedback 2026-11-23 (B1, B2, B3)

Cases and expected results: `cases.json`. Synthetic data only (`mock_feed_fixture.mjs`, MLS® numbers X88…/X99…).

| File | What it does | Runs where | Cost |
|---|---|---|---|
| `cma_rank_reference.mjs` | B1 comp-selection rules as pure functions + 16 self-checks | `node cma_rank_reference.mjs` (offline) | 0 |
| `b1_before_after.mjs` | today's agCmaCreate selection vs the new rules, two runs each | `node b1_before_after.mjs` (offline) | 0 |
| `b3_writer_live.py` | live Sonnet writer, arms A (no facts) / B (facts.listings) / C (B + new rule), documents deleted after | `python3 -I b3_writer_live.py 2` (journey-test@nrgtech.ca) | ~US$0.09 |
| `b1_b2_feed_probe.py` | tenant-1 read-only probe: counts by status/window, sale-date fields, subject lookup, CMA selection twice | `python3 -I b1_b2_feed_probe.py` (after tech's deploy) | 0 |
| `mock_feed_fixture.mjs` | `buildFixture(today)` → SUBJECT_ROWS, SOLD_ROWS, MARKET_ROWS, COMPARE_ROWS (raw SimplyRETS shape) | imported by the above and by the local server | — |

## Local server (:8791) changes the evals need (tech, `scripts/a2_local_server.mjs` mockFeed)
1. `import { buildFixture } from "../evals/accuracy-2026-11-23/mock_feed_fixture.mjs"` and serve `FEED.concat(buildFixture().ALL)`; drop the synthetic `sales` mapping on line 83 (its close dates depend on the filtered row index, so the same sale gets a different date per query and no CMA can be stable).
2. Status: honour repeated `status` params against `row.mls.status` (default Active). Today every mock row is Active and Closed is faked.
3. `q`: match `address.full`, `listingId` and `mls.area` case-insensitively (the real feed matches the district text: `q=Bridlewood` returns 25 rows, all `9004 - Kanata - Bridlewood`).
4. Repeated `type` params (lookup asks RES, CND, RNT), `sort` (`-modified`, `-closedate`, `listprice`), and `limit` up to 500.
5. Rows without `geo` are dropped by a `points` search (as now), so keep `geo` on every fixture row.

## Recorded results
- `b3_results.json` + `b3_doc_*.txt`: live writer run 2026-11-24.
- `b1_b2_probe_2026-11-24_before-deploy.txt`: live probe before tech's deploy (status ignored; lookup/cma absent).
