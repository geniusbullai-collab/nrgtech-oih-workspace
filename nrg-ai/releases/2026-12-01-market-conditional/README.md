# Frozen release: NRG Agent market counts with sold conditional (2026-12-01), on top of the WhatsApp release

- **Why.** SimplyRETS (reply to decision item 5) fixed the PropTx "Active Under Contract" mapping and refreshed our feed. Conditional sales now arrive as `ActiveUnderContract` with `mls.statusText` "Sold Conditional", "Sold Conditional Escape" or "Leased Conditional". Status changes sync at least every 30 min.
  - Read-only live probe, chat 3, 2026-12-01: 37 conditional sales in the last 24 h and 169 in 7 days region-wide (95 "Sold Conditional" and 2 "Escape" among 97 sampled). 1 "Leased Conditional" in 7 days. None carry a close price.
- **What changes** (only `frozen/src/b0_agent_app.js`, B0 block):
  - market_summary gets a 4th row, "Sold conditional": went conditional in the window, by the listing's last change, plus the escape-clause count.
  - New listings now include those that already went conditional (`already_conditional`).
  - The footnote now says only price changes are missing.
  - search_listings status=pending shows its card and count like other statuses, with an honest note.
  - agListingSimple drops sold_price, sold_date and close_date on any conditional record (list price only, PropTx/RECO).
  - Rentals and leased conditional stay out of the houses-and-condos table.
- **Not changed:** the seller weekly report (b0_showings) keeps its hard rule of no conditional wording, and CMAs use firm sales only.
- **QA** (independent): SIGN-OFF, no blockers. Its should-fixes 1–3 are applied:
  1. New is marked "at least" when the sold or conditional read fails or is partial.
  2. The counts rule no longer says conditional listings drop out.
  3. The fixture gains an escape row that carries sale fields, plus a leased conditional row: `frozen/evals/accuracy-2026-11-23/mock_feed_fixture.mjs`.
- **Tests** (local, isolated DB):
  - test_market_archive_local 46/46
  - test_accuracy_local ALL PASSED (4 assertions updated). B5 "docs_bridge events" fails only on back-to-back runs in one server process (in-memory 10-minute dedupe); it is not this change, and it passes on a fresh load and on the live build.
  - test_showings_local 272/272
  - test_docs_local ALL PASSED
  - journey_test --local-agent 5/5
  - The live journey steps are unchanged.
- **Build:** run `zsh build.sh <NEW_DIR>`. It fetches FRESH LIVE (it must be build 2026-11-30T15:58:27Z), runs patch_b0_agent and syntax-checks the result.
  - Expected sha256, excluding the AG_BUILD line, from two builds: `a8e03d5a56f126ca395f1bfbd84cee6441c8bbd227497553c7243a6a8509ddeb`.
  - `frozen/src/b0_agent_app.js` sha256 starts with `e2245837`.
- **Deploy** (Rome, under the lock):
  1. Copy `NEW_DIR/src/worker.js` and `NEW_DIR/scripts/journey_test.py` into `nrg-ai/`.
  2. Run `deploy_worker.sh`.
- **After deploy:** copy `frozen/src/b0_agent_app.js` into `nrg-ai/src/`. The shared src copy is still the live WhatsApp version. Also copy the two test files into `nrg-ai/scripts/` and the fixture into `nrg-ai/evals/accuracy-2026-11-23/`.
- **Live check:** `GET /api/admin/agent/tenants/1/feed/test?summary=1` should show 4 rows, with "Sold conditional" in the dozens for 24 h.
