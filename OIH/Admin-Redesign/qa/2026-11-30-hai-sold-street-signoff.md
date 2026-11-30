# QA sign-off: HAI sold search by street (2026-11-30)

> **Current verdict, after the re-check: PASS with notes.** The stage shas are e40ab111 (street), dcb5cd72 (street-a) and 1859c544 (street-a-k). F1 to F8 are fixed. Three new Low items are listed: two are inherited from the VOW-CONTRACT-DATE cap code and one is a parser edge. See "Re-check 2026-11-30" at the end. The first review below is kept as it was written.

**Verdict: PASS with notes.** Every compliance rule holds on the street path: the VOW gate, the hygiene gate, the 3-call and 100-result cap, no agreed prices and the Closed-only request. An area-only search with no `months` gives the same result as the hygiene build, byte for byte. Every stage rebuilds to the reported sha. No finding is a compliance defect. F1 is a small honesty fix and is worth doing before release; the rest can ship as notes.

Reviewer: QA (independent). The review was offline only: no deploy, no Cloudflare, no secrets, no feed or network calls, no sign-ups.

## Shas reproduced (sha256, rebuilt in the scratchpad from the scripts)

| File | Expected | Reproduced |
|---|---|---|
| `_checks/patch_hai_sold_street.py` | 0c5a4720… | 0c5a4720536e61f3ff8573a6e85a555a8c2724708c5e6162e0694ebdfc7dc233 |
| `_checks/smoke_hai_sold_street.cjs` | bd3043c6… | bd3043c6536b33f65d8e7b985e864f7c4026d63c6ea4f48c237527da2d00e2f2 |
| root `worker.js` (live, untouched) | c8e1979e… | c8e1979ec461e261832ee46776e51d00f433c7dd487db84d00d613063118f8f7 |
| `worker.hygiene.js` (= live + `patch_vow_hygiene.py`, rebuilt) | d56ee698… | d56ee698d611e94b683a6a25724d0c9153605b9c78bb18848a89b219a5212167 |
| `worker.hygiene-street.js` | 99b7a0f9… | 99b7a0f944d3f766187cc79d81f16b755a7df552bcd607787c0927f714e3e1f6 |
| `worker.hygiene-street-a.js` (+ phase A) | f24392c6… | f24392c6d2bea2363b02ffd28498e7b76627459668c7993ed27b36691b2ce8d4 |
| `worker.hygiene-street-a-k.js` (+ phase K) | b492ce8c… | b492ce8cc6a30f63e1cb08ecee776ffe419b75e9654bfd928b68e32f68f4feaf |

The patch order does not matter. Applying the street patch to `worker.hygiene-a-k.js` (534f0b46…) also gives b492ce8c….

## Patch script mechanics

- **Idempotent.** A second run in place says "no change (applied)" and the sha stays 99b7a0f9. Running in→out on an applied file reports "applied, unchanged".
- **`--remove` is byte-exact.** street → `cmp` equal to hygiene d56ee698. street-a-k → equal to `worker.hygiene-a-k.js` 534f0b46. On an unpatched file it is a no-op.
- **`--check`.** It exits 1 on hygiene, 0 on all three stages, 1 after `--remove`, and 2 on a partial file (prompt line dropped, or the scope block dropped). Re-applying a partial file restores 99b7a0f9 exactly. `--check` with two paths exits 64 with usage.
- **Refuses, writes nothing.** Tested cases: `let soldListings` anchor missing, helpers anchor duplicated, ask anchor duplicated, `VOW-HYGIENE hai-sold` missing, `VOW-CONTRACT-DATE:END hai-sold-cap` duplicated, `baths:` duplicated inside the tool schema, result line missing, result line duplicated, prompt anchor missing, and a BEGIN marker with no END.
- See F5 and F6 for two tooling edge cases.

## Smoke counts (`node _checks/smoke.cjs <copy>`, exit 0 each)

| Build | Result |
|---|---|
| hygiene (baseline) | 210 passed, 0 failed (street suite SKIP) |
| hygiene-street | 220 passed, 0 failed |
| hygiene-street-a | 232 passed, 0 failed |
| hygiene-street-a-k | 245 passed, 0 failed |

"page renders + inline scripts parse" passes for every page on every stage. Against a copy, the smoke writes `_checks/SMOKE_OK.other`, never `SMOKE_OK`. The shas of `_checks/SMOKE_OK`, `_checks/preview/*.html` and `worker.js` were the same before and after, checked with diff.

## QA harness (new): `_checks/qa/hai_sold_street_harness.mjs`

Run it as `node _checks/qa/hai_sold_street_harness.mjs <street build> [<baseline>]`. It uses mocks only. It covers:

- **Gate.** 5 sessions × 4 street inputs: signed out, unverified, stale, a session with no user record, and an unknown session.
- **Cap.** Full 100-row pages; townhouse and any (2 passes); a feed 502 with retries.
- **q= safety.** `&`, `%`, quotes, `?x=1&status=Active`, a 5,000-character string, HTML, RTL override and emoji.
- **Matching.** Precision (Palsenview, Palsen Avenue) and tolerance (feed "St", upper case, "5 - 101", "#5").
- **Inputs.** House-number ranges as strings, open-ended, or junk; 12 `months` edge cases; 22 hostile inputs to Ask, Note and Filter.
- **Leaks.** No price in the note.
- **Non-street words.** 11 inputs that are not streets.
- **Status rules.** An adversarial feed that ignores status.
- **Parity.** 14 area-only inputs against the baseline: same feed URLs, listings, order and tool result.
- **Prompt.** `SYSTEM_PROMPT` is the baseline plus exactly one line.

| Build vs baseline | Result |
|---|---|
| street vs hygiene | 80 PASS, 0 FAIL, 14 INFO |
| street-a vs hygiene-a | 80 PASS, 0 FAIL |
| street-a-k vs hygiene-a-k | 80 PASS, 0 FAIL |
| hygiene (negative control) | FAIL "street patch present", exit 1 |

## Code review: the compliance points

- **Gate.** The `ask` hunk sits in the final `else` of the existing gate chain: signed in, then `vowEmailVerified`, then `vowPasswordStaleForSoldData`. That is after VOW-HYGIENE hai-sold. There is one `fetchSimplyRetsListings(` between the gate and the slice, and the capped fetch line is byte-unchanged. A street cannot reach the feed before the gate: the harness counted 0 feed calls for all 20 gated cases.
- **Cap.** `vowCap: true` is set on the same line. Pages per source = 1 and total = `VOW_SOLD_MAX_FEED_CALLS` (3), with retries counted. The street path makes 2 calls (RES + CND), or 1 for condo or detached. The post-filter runs before the existing `closePrice != null` filter and `slice(0, VOW_SOLD_MAX_RESULTS)`.
- **q=.** Built from `URLSearchParams.set`, so it is encoded. `status` stays the single value `Closed`. The name is capped at 60 characters. No regex can backtrack badly.
- **Scope shadow.** `const block = { input }` inside the `try` (worker.hygiene-street.js:41571) shadows the loop's `block` only inside the try. `tool_use_id: block.id` (:41605) is outside the try and reads the real block, so there is no TDZ. A maintainability note: any later edit inside that try that reads `block.id` gets `undefined`.
- **Never throws.** `haiSoldStreetAsk` is outside the try (:41567) but wraps its body in its own try. `haiSoldStreetNote` (also outside the try) only touches fields that Ask always sets. Neither threw on 22 hostile inputs, including throwing getters.
- **No price in the note.** The note and the `street`, `months` and `houseNumbers` fields come only from the model's input and the months count. They never come from feed data.
- **Template literal.** The prompt line has no backslash, backtick or `${`; this is asserted in the script and the smoke. It sits inside `SYSTEM_PROMPT` (line 114 of the build).

## Findings (by user impact)

### F1. Medium (honesty, not compliance): a feed outage on a street search tells the client "no sales on that street"
- **Where:** `worker.hygiene-street.js:41582` (`catch (e) { soldListings = []; }`) together with `haiSoldStreetNote` at :41255 (`_checks/patch_hai_sold_street.py:197`).
- **Repro:** harness check "feed outage on a street search". The feed returns 502 for every attempt, and the input is `{street:'Palsen St'}` from a verified session.
- **Expected:** the model learns the sold search is temporarily unavailable.
- **Actual:** the tool result is `{authenticated:true, matchCount:0, shown:[], street:'Palsen Street', months:12, note:'No closed sales were found on Palsen Street in the past 12 months in the MLS feed. Say exactly that, ...'}`. On the 2-pass path, `fetchSimplyRetsListings` does not even throw: non-first pages return null, so the result is an empty list.
- **Before the patch:** an outage gave a bare 0 with no instruction to assert it.
- **Fix idea:** set a flag in the catch, or when every page fails, and give a "temporarily unavailable, try again shortly" note instead.

### F2. Low: a street the parser rejects falls back to a citywide sold list with no street note
- **Where:** `haiSoldStreetAsk`, `if (!street) return ask;` (build :41200, script :142). The raw input, `street` key included, goes to the fetch unchanged.
- **Repro:** `{street:'123'}`, `{street:'#5'}` or `{street:'unit 5'}` with no area. The feed is called with no q= and no area, and every closed sale it returns comes back (harness INFO lines). There is no `street` or `note` field, so HAI may present citywide sales as sales "on that street".
- **Expected:** a street that was asked for but cannot be parsed gives a 0 with a note, or a clarifying answer, and no citywide list. When area is also given, area-only behaviour is fine, and parity was verified.
- **Likelihood:** low, because the prompt tells the model to pass a street name.

### F3. Low: street names that start with "Unit", "Apt" or "Suite" are mangled by the shared `stripUnitFromStreetPart`
- **Where:** `haiSoldParseStreet`, `return stripUnitFromStreetPart(kept.join(" "))` (build :41161, script :103). The helper is at build :14198: `/\b(unit|apt|apartment|suite)\.?\s*\d*\w*/i`.
- **Real case:** the local feed snapshot has "114 Unity Place". "Unity Place" parses to `{name:'Place', key:'place'}` and is sent as `q=Place`.
- **Hypothetical cases:** "Aptos Street" becomes `q=Street`, and "Suiteview Drive" becomes `q=Drive`.
- **Result:** the 100 newest "Place" sales come back, and Unity Place sales are almost certainly not among them, so the answer is "No closed sales were found on Place".
- **Fix idea:** in the street parser, only strip a unit word when it stands alone or is followed by a digit (the token loop already does that). Do not call the regex helper on the street name.

### F4. Low: a few real address shapes miss the street match
- **Hyphenated number ranges:** the feed snapshot has "183-185 Belmont Avenue", "24-26 CONCORD Street N" and "2026-2028 Carling Avenue" (7 of 4,228 snapshot addresses). These parse to `name:'183-185 Belmont'` and `key:'183185belmont'`, so they drop out of a "Belmont Avenue" street search.
- **Leading direction:** "0000 S Scrivens Drive S" gets `key 'sscrivens'`.
- **Where:** build :41169, where only `^[0-9]+[a-z]?$` counts as a house number.
- **Impact:** a duplex or triplex sale is missing from a street answer. There is no compliance effect.

### F5. Low (tooling): `--check` crashes on a BEGIN without END and exits 1 ("absent") instead of 2 ("partial")
- **Where:** `_checks/patch_hai_sold_street.py:328`. `status()` calls `find_block`, whose assert at :249 is not caught under `--check`.
- **Repro:** delete `// HAI-SOLD-STREET:END post-filter` from an applied copy, then run `--check`. You get a Python traceback and exit 1.
- **Note:** apply and remove refuse correctly on the same file.

### F6. Low (tooling): an adjacent duplicate prompt line is not detected
- **Where:** `_checks/patch_hai_sold_street.py:254`. `s.count("\n" + PROMPT_LINE + "\n")` does not count overlapping matches, so two consecutive copies count as 1.
- **Effect on such a file:** `--check` says applied, apply says "unchanged" and keeps both lines, and `--remove` leaves one copy.
- **Likelihood:** only a hand edit produces this.

### F7. Note: the `months` schema text says "Default 12", but an area search without months has no window
- **Where:** build :41278 (script :59).
- **Why it matters:** the default applies only to street searches; that behaviour is deliberate (area parity). The prompt line and the schema both invite the model to pass `months`. Once it does on an area search, the window and newest-first sort apply. That is intended, but area answers will change in practice even though the no-`months` path is unchanged.
- **Fix idea:** "Default 12 for a street search" would be accurate.

### F8. Note (pre-existing, not introduced): the HAI sold branch trusts the feed's `status=Closed`
- **What happens:** with an adversarial mock that ignores `status`, Pending, Expired and Withdrawn records with a closePrice reach the client with that price. This is the same on the hygiene baseline area path (harness INFO lines): baseline gives `["XPEND","XEXP","XWD","XCLOSED"]`.
- **Why:** this branch calls neither `vowListingClass` nor `vowNoAgreedPrices`, unlike the history path (:41478).
- **This patch:** it keeps the request at `status=Closed` (asserted), so it neither adds nor fixes the exposure.
- **Fix idea, a cheap hardening for Tech:** add `.filter((l) => vowListingClass(l) === "closed")` beside the closePrice filter.

### F9. Note: non-street words sent as `street`
- "Kanata" returns only Kanata Avenue sales, with no note. A model that misuses `street` for a neighbourhood would present those as "Kanata" sales.
- "St", "Street", "Ottawa", "Westboro" and "K2C 1A1" each cost 2 capped calls and give a clean "No closed sales were found on …" note.
- Both street and area: area and near are dropped, and no geocoding happens (asserted).
- The prompt line ("leave area empty, since area is for neighbourhoods") is the mitigation.

## Prompt line review
The line reads clearly. It sits directly under the "Sold (closed) prices" paragraph and adds to it without contradicting it:
- It repeats "never guess or estimate a price".
- It does not repeat the sign-in rule, but it follows directly from it.
- It does not ask the model to re-list prices, so it is consistent with "don't re-list every price/address".

Minor points:
- It has no blank line before it, while the other topics in the prompt do. This is cosmetic.
- "offer to check the surrounding neighbourhood instead" matches the note's "search_sold_listings with area".

## Only checkable live, after deploy
1. That SimplyRETS `q=` with `status=Closed` returns closed sales only, and how broadly it matches. For example: does `q=Palsen Street` also return Palsenview? The post-filter removes those, but they use up the 100-row page. Does `q=Bank Street` fill the page with other "Bank" matches, so a long street under-reports?
2. That `q=` matches regardless of case ("GOTH Avenue" in the feed vs `q=Goth Avenue`). The local snapshot shows suffixes spelled out (3,459 full, 0 abbreviated), so spelling out the suffix in q= is right.
3. A real HAI turn from a verified VOW test account (@nrgtech.ca), asking "sold houses on Palsen St, Ottawa for the past 12 months". Check that the model fills `street` and `months` and leaves `area` empty, and that the cards show the D1-known sales (e.g. X13735610, X13785162).
4. A signed-out and an unverified session asking the same question: no cards and the sign-in message.
5. Optionally, a long-street question ("sold on Carling Avenue") to see the page-crowding effect from point 1.

## Cleanup
- `_checks/SMOKE_OK.other`: written by the smoke runs against build copies. It is new in this session, and the smoke creates it by design.
- `_checks/qa/hai_sold_street_harness.mjs`: the new QA harness. Keep it.
- Scratchpad: `/private/tmp/claude-501/-Users-roozbeh-NRGTech-Website-Code-Claude/a0e5e043-bfc2-44d1-9530-9b60efee1be4/scratchpad/qa/` holds the rebuilt stages, the mutated copies, smoke logs and `parse.mjs`.
- No external test records were created: no accounts, emails, leads or feed calls.

## Re-check 2026-11-30 (after Tech's F1 to F8 fixes; F9 left as is on purpose)

**Verdict: PASS with notes.** F1 to F8 are fixed and verified. Nothing found in the re-check is a compliance defect:
- The gate holds: 0 feed calls in all 20 gated cases.
- No conditional or agreed price reaches the visitor, now on the area path too.
- The 100-result cap holds.

Three new Low items, R1 to R3, are listed below. R1 and R2 come from the existing cap and retry code, not from new logic. They are worth a small follow-up, but they do not block this patch.

### Shas reproduced (rebuilt in the scratchpad from the scripts)

| File | Expected | Reproduced |
|---|---|---|
| `_checks/patch_hai_sold_street.py` | 47c8ba6b… | 47c8ba6be4619797… |
| `_checks/smoke_hai_sold_street.cjs` | 30dbc037… | 30dbc037915a8daf… |
| `_checks/qa/hai_sold_street_harness.mjs` (with Tech's edits) | 7d3f4946… | 7d3f49464500f475… |
| input `worker.hygiene.js` | d56ee698… | d56ee698… (unchanged) |
| root `worker.js` | c8e1979e… | c8e1979e… (untouched) |
| street | e40ab111… | e40ab1116b32842b… |
| street-a | dcb5cd72… | dcb5cd7221a60a0b… |
| street-a-k | 1859c544… | 1859c544466bbfdb… |

The patch order still does not matter: applying the street patch to `worker.hygiene-a-k.js` also gives 1859c544.

### Script mechanics
- **Idempotent.** A second run reports "no change (applied)", sha e40ab111.
- **`--remove` is byte-exact.** street gives back hygiene, and street-a-k gives back hygiene-a-k (checked with `cmp`).
- **`--check`.** It exits 1 on hygiene, 0 on all three stages and 1 after `--remove`.
- **F5 fixed.** A BEGIN with no END now gives exit 2 with no traceback, including the new `feed-health` hunk with both END markers dropped.
- **F6 fixed.** Two adjacent copies of the prompt line now give `--check` exit 2, and apply refuses ("prompt line found 2 times").
- **Refusals unchanged.** It still refuses, writing nothing, on: missing ask anchor, missing VOW-HYGIENE prerequisite, duplicated `baths:` in the schema, missing result line, missing prompt anchor.

### Smoke (`node _checks/smoke.cjs <copy>`, exit 0)

| Build | Result |
|---|---|
| street | 226 passed, 0 failed |
| street-a | 238 passed, 0 failed |
| street-a-k | 251 passed, 0 failed |

These match Tech's counts. The shas of `_checks/SMOKE_OK`, `_checks/preview/*.html` and `worker.js` were the same before and after.

### QA harness, with Tech's edits (7d3f4946)
86 PASS, 0 FAIL, 13 INFO on each stage against its matching baseline (street vs hygiene, street-a vs hygiene-a, street-a-k vs hygiene-a-k).

### Tech's 4 harness edits: all four are fixes, none weakens a check
I read the whole file against my version. Sections 1 to 8 and 10 are unchanged apart from the marked lines and one new comment in section 10. The marked edits:

| Line | Edit | Judgement |
|---|---|---|
| 116-117 (F1) | My line documented the defect: it passed when the outage note said "No closed sales were found". It now requires `unavailable: true`, "temporarily unavailable", and the absence of "No closed sales were found". | Fix of an expectation that encoded the bug. Stricter. |
| 188 (F2, added) | For "123", "#5", "unit 5" and "Ottawa" with no area, it requires 0 feed calls, `street: null`, the "No street name could be read" note and no listings. The INFO line is kept. | New assertion. Stricter. |
| 204 (F8) | My INFO "would leak `["XPEND","XEXP","XWD"]`" is now an assertion: the street path returns exactly `["XCLOSED"]`. | Stricter. |
| 206 (F8, added) | The area path must also return exactly `["XCLOSED"]`. | New. Stricter. The baseline INFO line is kept for contrast. |

The section 10 comment says parity stays exact because every fixture there is Closed. That is true: the F8 filter is the only intended difference from hygiene, and the parity fixtures don't exercise it. Section 9 does, and so does `hai_sold_street_recheck.mjs` §2 below.

### Diff review of the new hunks (build line numbers in worker.hygiene-street.js e40ab111)

**feed-health** (:21048-21050, inside `fetchFeedPage`, after the retry loop): `if (criteria.feedHealth) criteria.feedHealth.failed++`.
- It fires only when a page gave up after retries or on a 4xx. `criteria.feedHealth` is set only by `haiSoldStreetAsk` on the street path, so area searches, `/search` and Home Evaluation behave as before.
- Parity confirms this: all 14 area inputs give byte-identical feed URLs and results. `feedHealth` holds an object reference, not a URL parameter, so it never reaches q=.
- No other code reads that key.

**scope** (:41627-41628).
- `block` is now `Object.assign({}, haiSoldBlock, {input})`, so `block.id` inside the try is the real id. That fixes the maintainability note.
- `invalidStreet` throws inside the try, so the catch empties the list, `fetched` stays false, and the note returns the "No street name could be read" text before any outage logic. No feed call is made, as measured.

**post-filter** (:41634-41638).
- `fetched = true` is set only after the capped fetch returns.
- The F8 filter `vowListingClass(l) === "closed"` sits before the `closePrice` filter and the 100 slice.
- `simplifyListing` carries `status` and `statusText`, so the class is computed on real fields.

**note** (:41301): unavailable on 0 results, incomplete when some results came back, otherwise the honest "no closed sales" text.

**parser.**
- `stripUnitFromStreetPart` is no longer used on street names. A unit word is dropped only when a unit value follows it.
- New: number ranges ("183-185" becomes 183 to 185; "5-91" with a gap over 20 becomes unit 5 at no. 91), a dropped leading direction letter, and city or province words on their own being rejected.

### New probes: `_checks/qa/hai_sold_street_recheck.mjs` (8e7428fc…, mocks only)
Run it as `node _checks/qa/hai_sold_street_recheck.mjs <street build> <baseline>`. Result: 24 PASS, 2 FAIL on each stage. Both FAILs are R1 and R2 below.

| Probe | Result |
|---|---|
| RES answers, CND down | The RES sale shows with `incomplete: true` and "may be incomplete". F1 holds. |
| Condo street search, first page throws | `unavailable`. |
| 4xx on every pass | `unavailable`. |
| Feed healthy but empty | The honest "No closed sales were found". |
| F8 vs baseline on Closed rows | statusText Sold, statusText null, status "Sold" and Closed + "Sold Conditional" are all kept. Closed + statusText "Terminated" is now dropped, which is intended and conservative (`vowListingClass` puts it in never_public). |
| Parser | "Unity Place" gives key `unity` + Place (F3 fixed). "Aptos Street" gives aptos, "Suiteview Drive" gives suiteview, "Suite Road" gives suite. "183-185 Belmont Avenue" gives belmont with numbers 183-185 (F4 fixed). "5-91 Palsen Street" gives palsen at no. 91. "S Scrivens Drive S" gives scrivens (F4 fixed). "Ste-Anne Avenue", "St. Laurent Blvd", "Ottawa Street", "91 Palsen St Apt B", "Ph 3 570 Laurier Ave W" are all correct. |
| Number filter on ranges | House number 184 matches only the 183-185 duplex. 91 matches "5-91 Belmont". All three Belmont sales match the bare street. |

### New findings

**R1. Low, inherited from the VOW-CONTRACT-DATE cap: one sold search can make up to 5 SimplyRETS requests during a partial outage.**
- **Where:** `fetchFeedPage` counts `budget.spent++` (:21036) on every retry but never checks it against `maxTotal`. Only `fetchFeedSources` checks the budget, before each source (:21061-21062).
- **Repro:**
  - RES answers and CND returns 502: 4 requests `["RES","CND","CND","CND"]`.
  - RES returns 502 once then answers, and CND keeps returning 502: 5 requests `["RES","RES","CND","CND","CND"]`.
  - The hygiene baseline area path gives the same counts, 4 and 5.
- **Compliance:** at most one data page per pass comes back (at most 2 pages), and the result is still sliced to 100, so the PropTx 100-per-search rule holds. Only the internal "at most 3 feed calls" ceiling is exceeded, and only by failed retries.
- **Fix idea:** in `fetchFeedPage`, stop retrying once `budget.spent >= maxTotal`; this needs `maxTotal` passed in. That change touches the sold-cap code, not this patch.

**R2. Low (what is left of F1): a pass skipped because the budget ran out is not flagged as incomplete.**
- **Repro:** street search, RES returns 502, 502, then 200 (3 requests, budget spent). The CND pass never runs. The result shows the RES sales with no `incomplete` flag, so condo sales on that street are missing without any sign.
- **Why:** `feedHealth.failed` counts only pages that gave up (:21049). A source that `fetchFeedSources` never visits is not counted.
- **Fix idea:** after the loop in `fetchFeedSources`, count sources that are still live but had no page fetched, when `criteria.feedHealth` is set.
- **Impact:** an incomplete list during a feed hiccup. No price is exposed.

**R3. Info: a single direction letter before a suffix is dropped.**
- "E Street" parses to `{name:'Street', key:'street', suffix:null}`, so the result is `q=Street` and 0 results with the usual note.
- This only affects a street literally named with one letter. I know of none in Ottawa. No action needed.

**F9 (unchanged, accepted):** "Kanata" passed as `street` still returns only Kanata Avenue sales with no note. "Ottawa" on its own is now rejected under F2.

### Still to check live after deploy
Same list as in the first review:
- q= breadth and case on `status=Closed`;
- a real HAI turn from a verified @nrgtech.ca VOW test account for Palsen St;
- the same question signed out and unverified.

New for this round:
- On a real HAI turn, after an outage, that the model relays the "temporarily unavailable" note and does not say "no sales". This can only be observed with a real feed failure, or with a model turn against a staged mock.

### Cleanup (re-check)
- New file `_checks/qa/hai_sold_street_recheck.mjs`. Keep it.
- `_checks/SMOKE_OK.other` was rewritten by the smoke runs against copies.
- Scratchpad: `/private/tmp/claude-501/-Users-roozbeh-NRGTech-Website-Code-Claude/a0e5e043-bfc2-44d1-9530-9b60efee1be4/scratchpad/qa2/` (rebuilt stages, mutated copies, logs, `worst.mjs`).
- No external test records were created.
