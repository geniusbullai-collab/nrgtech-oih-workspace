# QA: cma_revise, CMA comparable links, docs bridge all=1 (2026-11-29)

Independent review, read-only. Nothing deployed, no live calls. Product code untouched.

## Verdict: fix first

The engine is solid: 71/71 harness checks pass, all 18 mutants are killed, and the five existing suites pass against a build that
includes the new `b0_docs.js`. Tenant and user isolation holds. The existing bridge modes are byte-identical to live. No javascript: or
HTML-injection path to a link was found. Three defects should be fixed before this goes into the bundle: an edit_text loophole, add_comp
not checking the property type, and duplicate versions on a double tap. H1 also needs a new anchor.

## Findings, ranked by user impact

### Blocker

**B1. edit_text can put the agent's own price into the computed summary, unlabelled.**
- Where: `agCmaRewrite` / `agCmaForeignNumbers`, `b0_docs.js` ~987-1001. The number guard's allowed sources include `agent_words`.
- Scenario: the agent says "edit the summary: say the market supports $900,000". The rewrite "Recent sales support a list price of
  $900,000." is ACCEPTED and becomes the "At a glance" paragraph, directly under the computed range (e.g. $695k-$735k), with no
  "agent's opinion" label. This gets round the set_price_range rule: labelled, next to the range, never instead of it.
- Evidence (pure-function probe against the harness build):
  `"say the market supports $900,000" -> "Recent sales support a list price of $900,000." ACCEPTED`;
  `"say the market supports $900K" -> "...$900K." ACCEPTED`.
- Fix (for Tech): for target `summary`, take the allowed numbers from `current` + `figures` only, not from `agent_words`. A price the
  agent wants must go through set_price_range. In the same check, refuse `/apprai/i` (see S4).

### Should-fix

**S1. add_comp does not check property type, and its in-window rule bypasses the months window.**
- Where: `agCmaRevise` add_comp branch, ~1079-1098.
- Scenario: in the local probe, adding X8800119 (a 4-bed Detached house) to the 251 Tofino Private townhouse CMA was ACCEPTED. The
  computed figures moved to median $610,000 and range $600,000-$650,000, still headed "Suggested list price range" (computed).
  `l.in_window = true` is also set for an added sale up to 24 months old, while the Method note still says "sold in the last 6 months".
- Fix: refuse a comp when `agCmaGroup(p) !== sel.subject.group` (or keep it out of the figures and label it). Set `in_window` from the
  current window, or reword the Method note when added sales fall outside it.

**S2. Concurrent revises make duplicate versions; idempotency holds only when calls run one after another.**
- Where: version = 1 + max(lineage), and the duplicate check runs before the INSERT, with no lock and no unique constraint (~1138-1155).
- Evidence (local server, two parallel POSTs to /revise):
  `P1 parallel identical: 200 2 1297 false | 200 2 1296 false` (a double tap gives two v2 rows);
  `P2 parallel different: 3 1299 | 3 1298` (two different v3 rows).
- Fix: claim the version with a conditional insert, e.g. a unique index on `(parent root, version)` with a retry, or `INSERT ... WHERE NOT EXISTS`
  on the sig. Rate-limit revise per document for a few seconds.

**S3. Convert breaks the version chain.**
- Where: `agDocConvert` copies `spec._cma` into a new row with `version`/`parent_id` NULL.
- Evidence: converting v2 to docx gives row 1300 `version:null`. Revising that copy answers "Version 1 ...". Converting v1 (`root:null`)
  and revising the copy starts a second chain, so the same home gets a second "version 2" (row 1302, parent 1301). The bridge's all=1
  mode reports the converted copy as `version: 1`.
- Fix: on convert, copy `version`/`parent_id`, and set `_cma.root` when it is null.

**S4. "Appraisal" wording, other neighbourhoods and spelled-out numbers are guarded only by the prompt.**
- Evidence: `"This appraisal confirms the home's market value." ACCEPTED`; `"...around nine hundred thousand dollars." ACCEPTED`;
  `"...track closely with Westboro and the Glebe." ACCEPTED`. Small integers that happen to be in the figures also pass
  (`"With 7 bedrooms..."` ACCEPTED because n=7).
- Fix: deterministic refusal of `/apprai/i` and of spelled-out amounts (hundred/thousand/million) in the rewrite.

**S5. Hook H1's anchor exists only after the market/archive patch.**
- Today's `b0_agent_app.js` already contains the market patch (it reverse-applies cleanly). With the patch reversed, which matches live
  module text, the H1 find text `const AG_DESC_MARKET = "MLS® feed only: market statistics` occurs **0** times. That line is added by
  `release_market_archive/b0_agent_app.patch` hunk `@@ -2435,11 +2544,13 @@`. If cma_revise ships before or without that release, or
  the market wording changes, H1 fails. No other hook overlaps a patch hunk.
- Fix: anchor H1 on a line present in live (above `AG_TOOLS`), or declare that cma_revise is stacked after market/archive.
  `release_market_archive.py` ships LIVE `b0_docs.js`, so the bundle must stack the two deliberately.

**S6. A revision says "as of today" but reuses the original pull.**
- If a revision doesn't re-pick (remove/add/price/text/sqft/notes), it keeps v1's comparables and actives, yet the Method note says
  "Data ... as of <revision date>". A revision made weeks later can list actives that have since sold.
- Fix: keep the original data date in `_cma` and print it, or re-pull the actives.

### Nits

- N1. LLM and feed spend happen before the daily cap and on the "already exists" path. Revising v1 again with v2's radius re-picks
  (up to 20 feed calls), regenerates the narrative (Sonnet), then answers "Version 2 already has these changes" without counting
  toward the cap. Move `agDocCapOk` up; check the sig before regenerating.
- N2. A prior summary edit is re-run on every re-pick. If the writer is down, a plain remove_comp fails with "the summary wasn't
  reworded and nothing was changed" (confusing). Reworded notes are never re-run, so the "Agent's notes" paragraph can go stale
  against a newer notes fact.
- N3. `agCmaEnsureCols` runs ALTER TABLE from the read-only bridge GET and from revise. Two cold isolates at once means the second
  ALTER fails ("duplicate column") and returns a 500. Same pattern as agEnsureTables; better added there.
- N4. `meta.listing_url` accepts any https host (staff-set, so low risk). The library fallback trusts the tenant-entered library URL
  origin. "Tenant's own site" is not enforced.
- N5. DOCX/PPTX CMAs get no links and no "Revised" footer, and the address cell's `\n` becomes a space. Revisions keep the source format.
- N6. `agCmaLineage` LIMIT 100: past 100 rows the max version is under-counted.
- N7. H7 (revise journey step) is inside `if LOCAL:`, so the live deploy gate never exercises /revise. Only H8 runs live.
- N8. `agDocPublic` now adds `version`/`parent_id` to the in-app /api/documents shape (additive; journey pins only the bridge, which is unchanged).

## Checks verified, not defects

- Revise is scoped by tenant_id AND user_id (find by id and by address). The file route is user-scoped. all=1 is tenant-scoped. Signed out gives 401.
- add_comp refuses Active, Pending/under contract, lease, the subject itself, more than 24 months old, more than 10 km away, and
  numbers not in the tenant's feed (harness, plus mutants killed).
- All figures come from `agCmaFigures` on the stored set; the harness's independent recomputation matches.
- Links: the template must match `^https://host/path` and contain `{mlsId}`. mlsId must be digits. PDF/HTML re-check `agDocLinkOk`
  (http/https, printable ASCII, no `()\<>"`). `javascript:`, `http:` and quote-injection templates all return null. HTML output is
  escaped and the file is served with `default-src 'none'`.
- all=1 cursor: `id < before`, `limit+1` look-ahead, so pages neither overlap nor skip (mutant killed). Calls share the list rate
  limit (60/10 min) and are logged.
- The existing bridge modes are byte-identical to live: the diff of live `worker.live.js`'s b0_docs region against the working tree
  shows only an insertion (`902a1224,1237`) in agDocsBridge.

## Harness checks that would pass even if the behaviour were broken

- "idempotent: ..." (3 checks): sequential only; the in-memory D1 is serial, so the double-tap duplicate (S2) passes.
- "add_comp by MLS® ... in the figures": no property-type case, so S1 passes.
- "edit_text: a rewrite that invents a number ($999,000) is refused": only tests a number absent from agent_words; B1 and S4 pass.
- "hooks H1-H8 apply: every find text occurs exactly once": runs on today's tree (market patch already in), so S5 passes.
- "Documents list: newest version first" and "OIH documents bridge lists the newest version first": true by `ORDER BY id DESC`
  even with no versioning at all.

## Commands run and output

```
$ CMA_BUILD_DIR=$S/build node scripts/test_cma_revise_local.mjs
... 71 x PASS ...
ALL PASSED, 71 passed (71 checks)

$ CMA_BUILD_DIR=$S/buildm node scripts/test_cma_revise_local.mjs --mutants
KILLED remove_ignored / add_status_unchecked / add_distance_unchecked / radius_ignored / window_widened / range_unlabelled /
       range_replaces_computed / facts_unlabelled / text_guard_off / owner_unchecked / old_version_overwritten / not_idempotent /
       figures_stale / link_uses_listing_id / link_guessed / pdf_links_dropped / bridge_all_unscoped / bridge_all_cursor_overlap
mutants: 18, killed: 18, survived: 0

# existing suites against $S/worker.qa.js = src/worker.js with its b0_docs region (== live, verified) replaced by working-tree b0_docs.js,
# served by a copy of a2_local_server.mjs on :8791 (SRC repointed; same local sqlite the suites use)
docs exit=0 pass=36 fail=0
accuracy exit=0 pass=57 fail=0
deals exit=0 pass=79 fail=0
library exit=0 pass=36 fail=0
health exit=0 pass=11 fail=0

# hooks: anchors counted in today's files (market patch present) and with the patch reverse-applied
WITH patches:    H1 1, H2 1, H3 1, H4 1, H5 1, H6 1/1/1, H7 1, H8 1
WITHOUT patches: H1 0, H2 1, H3 1, H4 1, H5 1, H6 1/1/1, H7 1, H8 1
H1 anchor is a + line of release_market_archive/b0_agent_app.patch @@ -2435,11 +2544,13 @@

# local probes ($S/probe_local.mjs, $S/probe_add.mjs)
P1 parallel identical: 200 2 1297 false | 200 2 1296 false
P2 parallel different: 3 1299 | 3 1298
P3 convert v2 -> docx row: [{"id":1300,"version":null,"parent_id":null,"format":"docx"}]
P3 revise converted copy: {"unchanged":true,"version":1,"doc":1300,"message":"Nothing changed: that price opinion is already set."}
P3b revise docx copy of v1 (radius 3): {"ok":true,"version":2,"parent":1301}
P4 edit_text on local mock: 400 {"ok":false,"error":"The reworded summary came back unusable, so nothing was changed. ..."}
P6 non-existent id: 400 · signed out: 401
add detached X8800119 to townhouse CMA #1295: {"ok":true,"version":4,"n":10,"median":610000,"range":[600000,650000],
  "comps_used_last":["3 Steeple Chase Drive (0.4 km) added by the agent"]}

# pure-function probes ($S/probe_pure.mjs, probe_pure2.mjs against the harness build)
agent words "$900,000" -> summary "Recent sales support a list price of $900,000."  ACCEPTED
"This appraisal confirms the home's market value."                                 ACCEPTED
"Buyers here are paying around nine hundred thousand dollars."                     ACCEPTED
"Prices here track closely with Westboro and the Glebe."                           ACCEPTED
"A price of $999,000 is achievable." (control)                                     REFUSED 999000
listing_url https://evil.example/listing?id={mlsId} -> accepted; http://..., javascript:..., quote-injection -> null
```

`$S` = `/private/tmp/claude-501/-Users-roozbeh-NRGTech-Website-Code-Claude/8be6abe4-22de-47d1-a808-26c599cfbdd2/scratchpad/qa-cma`

## Not checked, and why

- Browser click-through of the H6 card (phone/desktop, light/dark): the hooks aren't applied to the app, so there is no page to open. Card
  markup reviewed only: `h()` sets text as text nodes; the href is server-built https.
- Real D1 concurrency (multiple isolates): reproduced on the single-process local stand-in only. A real D1 race is no less likely.
- The live journey (`journey_test.py` against production) and `check_live_page.py`: no deploy, no live calls.
- A real Sonnet rewrite: the local and harness writers are mocks. The guard was probed as a pure function.

## Cleanup (local sqlite `$TMPDIR/nrg-agent-local.sqlite` only; nothing live)

- User `qa.cma.probe@nrgtech.ca` (ag_users id 236, tenant 174), its ag_tenants / ag_connections (mock feed) / ag_sessions rows,
  nrg_customers (`cs_test_local_qa`) and nrg_agent_waitlist rows.
- ag_documents 1295-1303 (user 236) and their local FILES objects in the local server's temp dir.
- Rows the five existing suites create for their own accounts (they delete them on their next run).
- Scratch files under `$S` (worker.qa.js, server.qa.mjs, build dirs, probes).

---

# Re-verification (2026-11-29, after Tech's fixes)

## Verdict: fix first (one blocker left)

Tech's claims check out as numbers: 102/102 checks, 25/25 mutants killed, the 5 suites green, and H1-H9 apply once each. Six of the
eight round-1 items are fixed and I re-checked them myself. Not fixed: B1 is still open through a two-step path, and the hooks
doc's "the order is safe either way" is wrong.

## Status of the round-1 items

| Item | Status | Evidence |
|---|---|---|
| B1 agent price via edit_text | **Still open (two steps)** | A direct edit_text with a price is refused. But `set_subject_facts {notes: "Seller is confident the market supports $900,000"}` is ACCEPTED (made v5 locally). The notes then become a "fact" source for both later rewrites and the regenerated narrative. |
| S1 add_comp type and window | Fixed | Detached X8800119 into the townhouse CMA: "is a detached home, and this CMA compares townhouse homes." The window check uses the pull date (harness mutant killed). |
| S2 double tap | Fixed | Parallel identical: `200 2 1406 true \| 200 2 1406 false`, one row. Parallel different: one gets v3, the other a plain "saved at the same moment, ask again" error. Unique index `(root_id, version, format)` confirmed in sqlite_master. |
| S3 convert chain | Fixed | The v2-to-docx copy is `version 2, parent 1405`. Revising the docx copy of v1 gives `version 4` in the same chain (root_id 1405 on every row). |
| S4 appraisal / spelled-out / places | Mostly fixed | Refused: "appraised", "not an appraisal, but the appraised value", "nine-fifty", "a million", "$0.9M", "12 grand". Accepted (residual nits): "seven figures", neighbourhoods missing from the hard-coded list (Bayswater, Riverview Park). |
| S5 H1 anchor | Fixed | H1 now anchors on `AG_DESC_CMA`, present in both live and the patched tree. |
| S6 data date | Fixed | v2+ shows "Comparables as of <pull date>" and the Method note uses `data_label`; a re-pick resets it. |
| N1 spend before cap | Fixed | `agDocCapOk` runs first; the sig check runs before any narrative or rewrite call. |
| N2 old edit blocks a re-pick | Fixed | Falls back to the standard wording and says so. |
| N3 ALTER on a GET | Fixed | The bridge reads `PRAGMA` only (H9 moves the ALTERs to agEnsureTables). |

## Remaining findings

### Blocker

**R1 (B1 residual). An agent price reaches the unlabelled summary through subject notes.**
- `agCmaChangesClean` applies `agCmaHasPrice` to edit_text only, not to `set_subject_facts.notes`.
- `agCmaRewrite` passes `figures.subject.notes` in the facts source.
- `agCmaNarrativeGuard` checks against the whole narrative payload, which includes `subject.notes`.
- Probe against Tech's build (`agCmaTextProblems`):
  `A  edit_text rewrite after notes hold $900,000: "Recent sales support a list price of $900,000."  ACCEPTED`
  `A' same text, no price in notes (control)                                                       REFUSED ["$900,000"]`
  `B  narrative guard, payload incl. subject.notes                                                 ACCEPTED`
- Scenario: the agent says "note the seller is confident it supports $900,000", then "reword the summary" (or the notes change alone
  regenerates the Sonnet narrative). "$900,000" can then appear as the analysis' own conclusion, unlabelled.
- Fix: leave `subject.notes` out of every facts source (the rewrite's `figures.subject` and the guard's payload), or refuse prices in
  `set_subject_facts.notes` with the same `agCmaHasPrice` + `AG_CMA_PRICE_ASK`. Doing both is safest. Add a mutant for it.

### Should-fix

**R2. Bundle order: "safe either way" is false; only market-first works, and the hooks step isn't scripted.**
- Market-first works:
  - `module_drift.py --no-fetch --extract` plus the three patches is byte-identical to today's b0_agent_app, b0_agent_client and b0_team.
  - H1-H9 then apply once each; the client passes `node --check`; journey_test.py parses.
  - `release_market_archive.py --live src/worker.live.js --modules-from <live modules + our b0_docs.js> --out <scratch>` gives RELEASE OK
    (b0_docs is flagged "CHANGED (NOT EXPECTED)" but allowed with `--modules-from`).
- Hooks-first fails: with H1-H9 on live modules, the market patch hunk `@@ -2437,11 +2546,13 @@` is REJECTED, because H1's insertion sits
  in that hunk's context. The release script exits 1 on a missed hunk, so this fails loudly, not silently.
- Gap: no script applies H1-H9 on top of the release's modules and re-splices. That step would be by hand.
- Fix: correct the hooks doc, and give the release a hook step (or a `--hooks` file) so the bundle is reproducible.

**R3. A pricing recommendation can still come from facts.** `"Recent sales support a list price of $768,000."` (the top sale, a fact)
is ACCEPTED in the summary. The words "say it should list at the top sale's price" pass `agCmaHasPrice`. Low risk, but the summary
then recommends a price other than the computed range.

### Nits
- "10% above the median" passes when 10 happens to be a count in the facts. "seven figures" passes.
- The place allowlist is hard-coded and incomplete.
- `agDocColsSeen` is cached per isolate. A bridge isolate that read the columns before H9 ran keeps answering `version 1 / parent null`
  until it recycles.

## Commands and output (round 2)

```
$ CMA_BUILD_DIR=$S/build2 node scripts/test_cma_revise_local.mjs        -> ALL PASSED, 102 passed (102 checks)
$ CMA_BUILD_DIR=$S/build2m node scripts/test_cma_revise_local.mjs --mutants
  ... 25 x KILLED (incl. price_ask_allowed, agent_words_as_facts, add_type_unchecked, add_window_unchecked, double_tap_unclaimed,
  convert_breaks_chain, data_date_today) ... mutants: 25, killed: 25, survived: 0
# existing suites on $S/worker.qa2.js (live worker.js + round-2 b0_docs.js) via the scratch server on :8791
docs 36/0 · accuracy 57/0 · deals 79/0 · library 36/0 · health 11/0 (pass/fail)
# local probes ($S/probe_local2.mjs)
P1 parallel identical: 200 2 1406 true | 200 2 1406 false
P2 parallel different: 3 1408 | (error: saved at the same moment)
P3 convert v2 -> docx row: {"id":1410,"version":2,"parent_id":1405,"format":"docx"}
P3b revise docx copy of v1: {"ok":true,"version":4,"parent":1411}
R2 add detached X8800119: "MLS® X8800119 is a detached home, and this CMA compares townhouse homes."
R2 edit_text price ask: "To show your own price, set your price range; it appears labelled as your opinion."
R2 set_subject_facts notes with a price: {"ok":true,... "version":5 ...}
R2 index: CREATE UNIQUE INDEX ag_documents_version ON ag_documents (root_id, version, format)
# hooks ($S/apply_hooks.py, cumulative) on live+patches and on plain live: every find count = 1 (H1..H9); client node --check ok
# reverse order (hooks, then market patch): "1 out of 19 hunks failed" (b0_agent_app, @@ -2437,11 +2546,13 @@)
# release_market_archive.py --modules-from (live + our b0_docs): RELEASE OK; src/worker.js untouched (mtime Nov 29 11:07)
```

## Cleanup added in round 2 (local sqlite only)
- User `qa.cma.probe2@nrgtech.ca` (ag_users 249, tenant 185) and its tenant, connection, session, nrg_customers (`cs_test_local_qa2`)
  and waitlist rows; ag_documents 1405, 1406, 1408, 1410-1413.
- Scratch: `$S/relout`, `$S/live`, `$S/mods`, `$S/hb_*`, `$S/hooked_*`, `$S/worker.qa2.js`, `$S/build2*`.

---

# Re-verification 2 (2026-11-29, R1 and the bundle script)

## Verdict: ready for the bundle (R1 closed)

## R1: agent notes never become text a model writes
- Code: the `subject` object passed to the narrative (`agCmaCreate` ~919, `agCmaRevise` ~1179) has no `notes`.
  - The summary rewrite gets only `{target, agent_words, current, figures}`, and its facts source is `current` + `figures`.
  - `edit_text` with target `notes` now stores the agent's text as written: no model call ("shown as written").
  - Prices are refused (`agCmaHasPrice`) in `set_subject_facts.notes`, `edit_text` (both targets) and `cma_report`'s notes. The
    cma_report check runs before any feed call.
- Harness: 115/115 checks, 28/28 mutants killed. Four of the mutants are R1-specific: `notes_price_allowed`, `notes_in_facts`,
  `create_notes_price_allowed`, `facts_unlabelled`.
  - The two-step checks plant a price in an older version's notes (as a version made before this fix could hold).
  - They then assert that neither the rewrite request nor the narrative request carries the notes, and that the writer's
    "$900,000" is refused or dropped.
  - The planted note appears exactly once, verbatim, in the "Agent's notes" block, in both PDF and HTML.
- My fresh variants against Tech's build:

```
notes: $900,000 / nine hundred thousand / seven figures / 7-figure / just under a million        REFUSED
edit_text notes: 900 grand · edit_text summary: seven figures                                    REFUSED
writer output '$950K' (price split: 950 in notes + "the seller's number" in the request)         REFUSED ["$950K"]
writer output 'nine-fifty' · plain '950' that only the notes hold                                REFUSED
notes: nine-fifty / 950 / 0.9 mil / a mil / high nines                                           ACCEPTED (stays verbatim in the labelled notes block only)
edit_text summary words: nine-fifty / "use the seller's number"                                  ACCEPTED as words; any number the writer produces from them is refused (rows above)
writer output 'seven figures' / 'high nines'                                                     ACCEPTED (vague, no figure; the writer can't see the notes)
```

- Residual nits, not blockers:
  - Slang amounts ("nine-fifty", "0.9 mil", "a mil", a bare "950") pass the notes check. They can only appear in the agent-labelled
    notes block, never in model text.
  - The writer may still say "seven figures" or "high nines" unprompted.

## release_cma_bundle.py
- Order confirmed in code and in the run:
  1. market/archive release (`release_market_archive.py --live src/worker.live.js`)
  2. H1-H9 in order
  3. our `b0_docs.js`
  4. `b0_showings.js` + showings H17/H17b
  5. then splice, `node --check`, /app.js and /sw.js parse, the hooked journey parses, and the code outside B0 is the same as live.
- Run into scratch: `BUNDLE OK`. `src/worker.js` and `src/worker.live.js` were not touched (mtimes 11:07 and 11:12).
- It stops on bad input, and nothing is written on failure:
  - (a) plain live modules: `FAILED: this is not the market/archive release (marker occurs 0 times)`, exit 1.
  - (b) H3 anchor broken: `FAILED: H3 pair 1: find text occurs 0 times`, exit 1, no `src/` written.
  - (c) hooks already in: `FAILED: H1 pair 1: already applied`.
  - (d) `--out` inside src: refused.
- Manifest from my run: `mods/b0_docs.js 2af915d2…` (= sha256 of `src/b0_docs.js`), `mods/b0_agent_app.js b437dfe3…`,
  `mods/b0_agent_client.js 5fae00d2…`, `mods/b0_showings.js 956d1387…`, `scripts/journey_test.py 258f6989…`.
  - `src/worker.js` (`c110bc5f…`) has a build-time stamp in it, so its hash differs on every run. Only the module and journey hashes
    can match Tech's.
- The 5 existing suites against the bundle's `src/worker.js` (scratch server :8791): docs 36/0, accuracy 57/0, deals 79/0,
  library 36/0, health 11/0.
- Scope note for Rome: the bundle also ships chat 3's `b0_showings.js` with H17/H17b, the seller automations. `release_market_archive.py`
  deliberately did not ship that module. That is outside this review; it needs its own sign-off.

## Not checked
- A real Sonnet run (the writers were mocks), live D1, and the live journey: no deploy, no live calls.

## Cleanup added
- Local sqlite only: the 5 suites' own accounts (they clean themselves up on the next run).
- Scratch: `$S/bundle`, `$S/bneg_*`, `$S/mods_b`, `$S/build3*`.
