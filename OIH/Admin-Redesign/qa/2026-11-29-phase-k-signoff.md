# Phase K (NRG Agent tab in the OIH admin): QA sign-off, 2026-11-29

**Verdict: PASS WITH NOTES. Safe to ship.**
- The three routes are admin-only and make no upstream call, D1 read or KV write before the session check.
- Every upstream field is escaped.
- Upstream call rates stay under NRG Agent's limit, even in the no-cache worst case.
- The degrade states work.
- B5's code is untouched.
- One matching note: the address match ignores the city. It's worth a small follow-up, but it doesn't block.

## Signed-off sha
- **Release order: `_checks/build/worker.hygiene-a-k.js` = `6b67c34d1b5314524a2926a7f43b40d200021bd2aecb1a23d586c4262f831572`**: hygiene-a `a3ea2217…` + `_checks/patch_admin_redesign_k_nrg_tab.py` `a31ea2ae…`.
- Also confirmed: `worker.phase-k.js` (live root c8e1979e + K) = `777bb182f5ae79f27bee802e1045163f2e9df1aa2756f1dffd9539b1f5e264c2`.
- QA rebuilt both from the scripts, and both match Tech's files byte for byte. hygiene-a also rebuilds identically from root.

## Findings
1. **Medium-low, matching: the address match ignores the city.**
   - The key is `propertyAddressKey`: lower-cased alphanumerics of the street part, plus the unit. Cities in different municipalities collide.
   - Harness: a CMA for "1150 Main Street, Ottawa" links to the inquiry for "1150 Main Street, Manotick, ON". "200 Main Street, Kemptville" links to "200 Main Street, Ottawa".
   - It only applies when the email doesn't match. It shows a link and changes nothing. But Narges could open or act on the wrong client's inquiry.
   - Fix: when both addresses carry a city or postal code, require it to agree, or skip the address link when they differ.
2. **Info: the address match is tight elsewhere and errs toward no link.**
   - Units are respected: a CMA for #1203 doesn't link to #504 or to the building row; a no-unit CMA links only to a no-unit inquiry.
   - "Rd" vs "Road" doesn't link, and B5's "12, Maple Street" comma form does.
   - The D1 read is narrowed with `LIKE '%token%'` and capped at 200 rows, so very old inquiries can be missed (a miss, never a wrong link).
   - Email matching is case-insensitive, prefers a non-test, non-archived inquiry, and falls back to a subscriber contact.
3. **Info: wrong-method requests fall through to the site's generic page.** `POST /api/admin/nrg-agent/documents` and `/badge` return the HTML page (200); `GET /seen` gets a JSON 404. No K data and no upstream call either way; this is existing routing.
4. **Info, rate in the worst case.** Not-live mode with no cache at all reaches 52 upstream calls per 10 min in my two-device stress model (limit 60). With a shared isolate it's 22. Once NRG Agent's `?all=1` is live, the owner fallback call disappears and the worst case drops to 26.

## Checks
1. **Security.**
   - Signed out, client VOW session, forged admin token, malformed cookie: `GET /documents`, `GET /documents?before=`, `GET /badge`, `POST /seen` and the B5 file proxy all answer 401, with zero upstream calls, zero D1 writes and zero KV writes.
   - Only the admin session lookup reads D1, and that happens before anything else.
   - `before` is validated (`../x`, `1;2`, 101 chars, `%00`, SQL text all give 400 with no upstream call).
   - Upstream ids containing path or query characters are dropped, and a bad `parent_id` is ignored.
   - **File proxy (B5, unchanged by K):** validates `id` against `^[A-Za-z0-9_-]{1,100}$`; `../../x`, `5/../../6` and the encoded forms give 404 with no upstream call. The only upstream path is `/api/leads/documents/<id>/file` with OIH's lead key. Cross-tenant and cross-user scoping is NRG Agent's job, keyed by that lead key; K adds no new file path.
   - **Escaping, verified in a real browser** with my mock mode `?mode=xss`: hostile title, address, clientName, match name, address and category, and a contact email. Zero `img`/`svg`/`script`/`b` elements were created, `window.__xss` stayed 0, and everything rendered as literal text.
   - The client script has no backtick, backslash or `${`.
   - **No KV writes anywhere**; `seen` is one D1 app_state write per admin.
2. **Rate safety.**
   - The list and badge share one cached upstream call (60 s, in-flight promise shared).
   - Load more is one call per page.
   - **401:** 40 list and badge calls within a minute make 1 upstream call; then one probe per minute, not a loop. The UI shows no retry button for it.
   - **429:** with retry-after 300, about 58 requests over 290 s make 1 call; one more after the hold. A huge retry-after is held at most 600 s; a junk retry-after is held 600 s.
   - **10-minute model** (two devices, tab reopened every 61 s, badge on load / at 5 min / at 10 min, seen posts):
     - one isolate: **11** calls live, **22** not live;
     - no cache at all: 26 live, 52 not live;
     - all under 60.
3. **Degrade.** Not live (400): owner path, mode `owner`, quiet note line, and an owner-mode Load more returns an empty page. Other cases:

   | Upstream | Tab shows |
   |---|---|
   | 401 | `unauthorized`, admin-only text, no retry |
   | 429 | `busy` |
   | 500 | `unavailable`, Try again |
   | No lead key | `not_configured`, no call |
   | Empty | the empty state |

4. **Matching:** see findings 1 and 2. It's read-only: no D1 writes outside app_state, and the answer carries only the matched rows.
5. **Phone and desktop** (`admin-nrg-tab-qa1129.html`, rendered from the release build):
   - **390 px:** the Inbox chip is 44 px tall and full width, reads "2 new" (aria-label "NRG Agent documents, 2 new") with nav badge 2.
   - Tapping the chip opens the tab and posts seen once; both badges clear.
   - 8 card groups, Load more 44 px, nothing under 44 px, 0 overflow.
   - **360 px and 1280 px:** the all, owner, error and empty modes behave as listed in check 3, with 0 overflow and no target under 44 px at either width.
6. **Round trips and B5.**
   - `--remove` is byte-exact on both builds (back to hygiene-a and to root); applying twice is identical.
   - The diff is insert-only (0 lines removed).
   - B5's `admin-js` block is byte-identical. B5's endpoints and fetches are unchanged; the only new reference is K's own `nrgkFileUrl` to B5's file proxy.

## Results

```
K harness (_checks/qa/phase_k_harness.mjs): hygiene-a-k 72/0 | phase-k 72/0
smoke  hygiene-a-k 233/0 | phase-k 198/0
release-order build: gate 200/0 (with baseline) | sweep 109/0 | status rules: all hold | variants: all hold | sold cap: holds
  HAI history ok | CMA links 50/0 | hygiene 134/1 (the known D1-down lead-token edge)
preview admin-nrg-tab-qa1129.html: inline scripts parse; my mock_nrg_tab_qa1129.js adds ?mode=xss
```

## Not verified
- NRG Agent's live `?all=1` and its tenant scoping of `/api/leads/documents/<id>/file`: not live yet, and on the NRG side.
- Real Workers isolate reuse (modelled both ways).
- Real D1 at production volume for the `LIKE` narrowing.

## Files and cleanup
No records were created, nothing was sent, nothing was deployed.

New QA files:
- `_checks/qa/phase_k_harness.mjs`
- `_checks/preview/admin-nrg-tab-qa1129.html`
- `_checks/preview/mock_nrg_tab_qa1129.js`

---

## Re-sign (2026-11-29): matcher fix for finding 1. **PASS WITH NOTES, signed off**

**Signed-off sha (release order):** `_checks/build/worker.hygiene-a-k.js` = **`05b3ebb573d44996e2f5caf3ae0f73f133398226e4ee4e6628af8584b0925be1`** (replaces 6b67c34d).
- Also confirmed: `worker.phase-k.js` = `77002a2effc95a5cc9566fbb5beaffbdd27005a8f573d1112d73cc772a4382d5`.
- Script `patch_admin_redesign_k_nrg_tab.py` = `ef1b70ea…`.
- QA rebuilt both from the script, and both match.
- `--remove` is byte-exact (back to hygiene-a and to root); applying twice is identical.

**The diff is confined to the matcher.** Against the 6b67c34d build, the change is:
- the new `nrgkPlacesAgree` block (constants, `nrgkNormPlace`, `nrgkPlaceInfo`, `nrgkTownClass`, `nrgkPlacesAgree`);
- one changed line: the address-to-inquiry filter now also requires `nrgkPlacesAgree(d.address, inquiryAddress)`.

Nothing else changed: email matching, routes, client JS, cache and B5 are all untouched.

**Tech's harness edit doesn't weaken anything.** It turns the finding-1 NOTE into two no-link assertions (Ottawa↔Manotick, Kemptville↔Ottawa). The positive address links (no-unit row, B5 comma form) are still asserted.

**My own pairs (new section 8, end to end through the tab route):**

| Expected | Pair | Result |
|---|---|---|
| Link | Google long form "251, Tofino Private, Kanata, Ottawa, Ontario, K2M 0B1, Canada" ↔ "251 Tofino Private, Ottawa, ON K2M 0B1" | ✓ |
| Link | "Orléans" ↔ "Ottawa" | ✓ |
| Link | "Orléans" ↔ "Orleans" (accent stripped) | ✓ |
| Link | Kanata ↔ Stittsville (both urban Ottawa) | ✓ |
| Link | Manotick with full rural postal ↔ Manotick | ✓ |
| Link | Street-only CMA ↔ inquiry with a town | ✓ |
| Link | Carp "K0A" (FSA only) ↔ Carp | ✓ |
| No link | Urban, different FSA (K1S vs K2P) | ✓ |
| No link | Rural K0A with different full codes (Richmond vs Kars) | ✓ |
| No link | K0A FSA-only with different villages (Carp vs Kinburn) | ✓ |
| No link | Manotick ↔ Ottawa | ✓ |
| No link | Smiths Falls ↔ Perth | ✓ |
| No link | Google long form Kemptville (K0G) ↔ Ottawa (K1S) | ✓ |
| No link | Gatineau, QC ↔ Ottawa | ✓ |
| No link | "Manotick, Ottawa" ↔ "Ottawa" | ✓ |
| No link | Different units in the street part (#1203 vs #504) | ✓ |
| No link | Ottawa dash form (1203-90 vs 504-90) | ✓ |
| No link | Unit as its own comma segment (", Unit 1203," vs ", Unit 504,") | **✗ LINKS**, see below |

**Note (low-medium, pre-existing in K's matcher, not introduced by this fix): a unit written as its own comma segment is ignored.**
- `propertyAddressKey` reads the unit from the street part only. So "88 Riverside Dr, Unit 1203, Ottawa" and "88 Riverside Dr, Unit 504, Ottawa" get the same key and **link to the wrong unit's inquiry**.
- NRG Agent writes units this way (e.g. "…Boulevard North, Unit 1207, Orléans").
- It's the same class as finding 1 (a link only, no data changes) and doesn't block.
- Fix: in K's `nrgkAddressKey`, take a "Unit/Apt/Suite/#" segment from anywhere in the address into the key, or skip the address link when either side names a unit the key didn't capture.

```
phase_k_harness (with Tech's assertions + my section 8): hygiene-a-k 91/0 | phase-k 91/0   (1 NOTE = the unit-segment case)
smoke  hygiene-a-k 234/0 | phase-k 199/0
```

---

## Re-sign (2026-11-29): unit-segment fix. **PASS, signed off**

**Signed-off sha (release order):** `_checks/build/worker.hygiene-a-k.js` = **`5feed8a2c16d52eb3e0c7a6eb0738eab3573246848f08165290f86adafcd683a`** (replaces 05b3ebb5).
- Also confirmed: `worker.phase-k.js` = `9198a3e441b6b64a62626ffd8f6faa919411f7498dd89b73eb663951c7aee854`.
- Script `patch_admin_redesign_k_nrg_tab.py` = `61e54e6a…`.
- QA rebuilt both, and both match.
- `--remove` is byte-exact (back to hygiene-a and to root); applying twice is identical.

**The diff is confined to K's own helpers.** Against the 05b3ebb5 build (38 changed lines):
- New `NRGK_UNIT_WORD_RE`, `NRGK_UNIT_SEG_RE`, `nrgkUnitNorm` and `nrgkIsUnitSegment`.
- A rewritten `nrgkAddressKey`.
- Two lines in `nrgkPlaceInfo`: unit segments are no longer town names, and "Eastern Ontario" stays generic.

The shared `propertyAddressKey` is unchanged.

**Tech's harness edit is stricter, not weaker.** The "unit written as its own segment" pair was a NOTE that reported LINKED; it is now asserted as no link, like the other pairs.

**My own unit pairs** (new section 9, each pair run alone with a fresh module so the 60 s cache and other rows can't interfere):

| Expected | Pair | Result |
|---|---|---|
| Link | ", Unit 1203," ↔ "#1203" | ✓ |
| Link | "1203-88 Riverside Dr" ↔ ", Unit 1203," | ✓ |
| Link | Google long form "1203-88 Riverside Dr, Ottawa, ON K1S 1A1, Canada" ↔ "88 Riverside Dr, Unit 1203, Ottawa, ON K1S 1A1" | ✓ |
| Link | "Dr PH3" ↔ ", PH 3," | ✓ |
| Link | "PH3-88" ↔ ", Unit PH3," | ✓ |
| Link | ", Apt 4B," ↔ "#4B" | ✓ |
| Link | "4B-12 Elm St" ↔ ", Apt 4B," | ✓ |
| Link | ", Suite 200," ↔ "#200" | ✓ |
| Link | "10 Phillip St" ↔ itself (a street name containing "ph" is not read as a penthouse) | ✓ |
| Link | "Carp, Eastern Ontario" ↔ "Carp, ON" | ✓ |
| No link | PH 3 ↔ Unit 3 | ✓ |
| No link | Apt 4B ↔ Apt 4A | ✓ |
| No link | Unit on one side only | ✓ |
| No link | Unreadable "Unit A" on both sides | ✓ |
| No link | Two different units named | ✓ |
| No link | "88-90 Riverside Dr" ↔ "90 Riverside Dr" (read as unit 88 at 90: a missed link, never a wrong one, as Tech stated) | ✓ |
| No link | Google long form with the same unit, Manotick ↔ Ottawa | ✓ |

When the pairs first ran together in one table, a few documents linked to another pair's inquiry for the *same* unit (e.g. "1203-88 Riverside Dr" ↔ "88 Riverside Dr #1203"). That is correct behaviour, and it confirms that equivalent spellings share a key. No run produced a wrong-unit link.

```
phase_k_harness (Tech's assertions + my sections 8 and 9): hygiene-a-k 109/0 | phase-k 109/0
smoke  hygiene-a-k 235/0 | phase-k 200/0
```

No records were created, nothing was sent, nothing was deployed. The only file I changed this round is `_checks/qa/phase_k_harness.mjs` (section 9 added).

---

## Re-check (2026-11-29, late): label "Agent-supplied sale" (Narges). **PASS, signed off**

**Signed-off shas:**
- **Phase A on hygiene: `worker.hygiene-a.js` = `1cbdac72df563ff047a4db11ad4875fb935555efed0b816f52affe809bf733f0`** (hygiene d56ee698 + A).
- **Release order with K: `worker.hygiene-a-k.js` = `534f0b466ace395ddc18991a3511560420484200d9a3e767dcdb369dcb125790`** (K script 61e54e6a, unchanged).
- Also confirmed: `worker.phase-a.js` (root + A) = `cceccdcfb8ce70f5f9ef2ab2feb239b98bc091d46ffc686de34691b2d8e67757`.
- Phase A script = `3f2c9936…`.
- QA rebuilt all three from the scripts and all match.
- Removing K, then A, from hygiene-a-k is byte-exact back to hygiene `d56ee698`; applying A twice is identical.

**The diff against the old A build (a3ea2217) is these strings only: 2 lines.**
- The PDF copy dictionary: `agent` "Added by Narges" becomes "Agent-supplied sale", and `agentNote` becomes "Sales marked “Agent-supplied sale” come from Narges’s own records and have no listing page."
- The admin copy dictionary: the same two keys (`report_agent`, `report_agent_note`).
- The only "Added by Narges" left in the build is an older code comment in root worker.js (live line 6827, about manually added CRM contacts). It is not in phase A and never shown to clients.

**Renders** (`TZ=UTC OIH_WORKER=_checks/build/worker.hygiene-a.js OIH_PREVIEW_SUFFIX=-qa-label node _checks/preview/render_cma_links.cjs`):
- **PDF** (`OIH/Admin-Redesign/previews/cma-comps-links-sample-qa-label.pdf`):
  - 16 pages. "Agent-supplied sale" appears 4 times: grid p4, comparable properties p6, map table p10, the comp's card p15.
  - The full note appears under the grid (p4) and the comparable properties table (p6).
  - **"Added by Narges": 0.** Still 33 link annotations.
- **Grid p4 (rendered to image):** "Agent-supplied sale" sits on one line under "4. 22 Private Sale Road (sample)"; all 15 columns including Weight are visible; the two-line note wraps cleanly. (The row-2 arrow wrap is the earlier cosmetic item, unchanged.)
- **Client report** (`cma-comps-links-report-qa-label.html`, rendered at 390 and 360 px):
  - **"Added by Narges": 0**, overflow 0.
  - The agent-supplied row stays plain ("22 Private Sale Road (sample)"); the web report has never shown this label, by design.
  - The short note "Tap an address to see that home. Sold prices need your free account." is present.
- **Admin preview:** "Added by Narges": 0.

**Harness edit by the lead** (`_checks/qa/cma_links_harness.mjs` lines 104–105): only the expected label strings changed, with the same assertions, so nothing is weakened.

```
cma_links_harness: hygiene-a 50/0 | phase-a 50/0 | hygiene-a-k 50/0
phase_k_harness (hygiene-a-k): 109/0
smoke  hygiene-a 222/0 | phase-a 199/0 | hygiene-a-k 235/0
```

