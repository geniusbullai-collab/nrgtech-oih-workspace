# cma_revise + CMA listing links: hooks for files this task may not edit

Built 2026-11-29 (Tech, for Rome; Roozbeh decisions "Yes, revise by chat" option A, and "Yes, add links").
All engine code is in `src/b0_docs.js` (agCmaRevise, agCmaReviseToolResult, agCmaSiteTemplate, agCmaSpec, agCmaFigures).
`src/b0_agent_app.js` (Rome's Tech has uncommitted market-count work in it) and `src/b0_agent_client.js` (client screens being edited)
need the small hooks below. Each hook is an exact `find` text that occurs ONCE in the current file and its `replace` text.
`scripts/test_cma_revise_local.mjs` applies H1-H9 to in-memory copies of each file (it fails if any `find` is missing or not unique)
and runs the tool through `agRunTool`, so the hooks are tested as written. No hook is needed for the schema: `b0_docs.js` adds the
`version` and `parent_id` columns to `ag_documents` itself (agCmaEnsureCols, once per isolate, same PRAGMA/ALTER pattern as agEnsureTables).

Hook count: 9 (H1-H5 and H9 in b0_agent_app.js, H6 in b0_agent_client.js with 3 find/replace pairs, H7 and H8 in scripts/journey_test.py).

**Bundle order: Rome's market/archive release first (`scripts/release_market_archive.py`: LIVE modules + `release_market_archive/*.patch`),
then these hooks, then this task's `b0_docs.js`.** Verified 2026-11-29 on that patched tree (live modules extracted from `src/worker.live.js`
with `module_drift.py --no-fetch --extract`, then the three release patches applied with patch(1); the result is byte-identical to today's
working-tree b0_agent_app.js, b0_team.js and b0_agent_client.js): every `find` below occurs exactly once. Only market-first works (QA R2): applying these hooks first
makes the market patch reject hunk `@@ -2437,11 +2546,13 @@` (H1's insertion sits in its context). Do not apply them by hand: run
`python3 scripts/release_cma_bundle.py --modules-from <market release>/mods --out <dir>` (or `--live src/worker.live.js` to cut the market
release first). It applies H1-H9 in order, puts this task's `b0_docs.js` on top, adds `b0_showings.js` with showings H17 + H17b (H1-H16 are
already live; each is checked), stops on any anchor not found exactly once, and writes only to `--out` (never `nrg-ai/src`). Note `release_market_archive.py` ships LIVE `b0_docs.js`; this
task's `b0_docs.js` must be stacked on top of that release deliberately (it replaces only the b0_docs module).

Order matters only for H1: `AG_DESC_CMA_REVISE` must be declared before `AG_TOOLS` (module-level array, TDZ).

---

## H1. Tool description (b0_agent_app.js), just before AG_DESC_CMA (above AG_TOOLS)

File: `src/b0_agent_app.js`. Anchored on the AG_DESC_CMA line, which is in live AND in the market/archive release (QA S5: the old
AG_DESC_MARKET anchor only existed after that release).

```find
const AG_DESC_CMA = "MLS® feed only: build a branded comparative market analysis
```

```replace
const AG_DESC_CMA_REVISE = "MLS® feed only: make a NEW version of a CMA the agent already has, from the changes they ask for; the old version is kept. Use it for any change to an existing CMA, never cma_report again. Find it by document_id (from the CMA card) or, when they name the home, by address (the newest CMA for that address). changes is a list of operations: remove_comp {address or mls}; add_comp {mls} (MLS® number only; the server checks it exists, is sold and is within 10 km, and refuses otherwise); set_radius_km {km}; set_date_window_months {months}; set_price_range {low, high} (the agent's own opinion of price; shown labelled as theirs, next to the computed range, never instead of it); set_subject_facts {beds, baths, sqft, notes} (agent-provided, labelled); edit_text {target: summary (reworded by the writer from the computed facts) or notes (shown exactly as the agent wrote them, in an Agent's notes block), text: the agent's own words}. Never put a price in notes or text: the server refuses it; the agent's own price goes in set_price_range. Every figure is recomputed by the server; never compute or state new figures yourself.";
const AG_DESC_CMA = "MLS® feed only: build a branded comparative market analysis
```

## H2. Tool definition (b0_agent_app.js), after cma_report in AG_TOOLS

```find
  { name: "list_documents", description: "The documents NRG Agent has made
```

```replace
  { name: "cma_revise", description: AG_DESC_CMA_REVISE, input_schema: { type: "object", properties: {
    document_id: { type: "integer", description: "id of the CMA to revise (from its card); omit only when the agent names the home instead" }, address: { type: "string", description: "street address of the home when there is no document_id; the newest CMA for it is revised" },
    changes: { type: "array", description: "the changes, in the agent's order; one operation per item", items: { type: "object", properties: {
      op: { type: "string", enum: ["remove_comp", "add_comp", "set_radius_km", "set_date_window_months", "set_price_range", "set_subject_facts", "edit_text"] },
      address: { type: "string", description: "remove_comp: the comparable's street address" }, mls: { type: "string", description: "remove_comp or add_comp: MLS® number, e.g. X12345678" },
      km: { type: "number", description: "set_radius_km" }, months: { type: "integer", description: "set_date_window_months, 1 to 24" },
      low: { type: "number", description: "set_price_range: low end in dollars" }, high: { type: "number", description: "set_price_range: high end in dollars" },
      beds: { type: "number" }, baths: { type: "number" }, sqft: { type: "number" }, notes: { type: "string", description: "set_subject_facts: what the agent said about the home" },
      target: { type: "string", enum: ["summary", "notes"], description: "edit_text" }, text: { type: "string", description: "edit_text: the agent's own words for the rewording" } }, required: ["op"], additionalProperties: false } } }, required: ["changes"], additionalProperties: false } },
  { name: "list_documents", description: "The documents NRG Agent has made
```

## H3. cma_report card carries each comparable's website link (b0_agent_app.js, agRunTool)

```find
    cards.push({ type: "document", doc: r.doc, stats: r.stats || null });
```

```replace
    cards.push({ type: "document", doc: r.doc, stats: r.stats || null, comparables: r.comparables || undefined, subject_url: r.subject_url || undefined });
```

## H4. cma_revise in the tool runner (b0_agent_app.js, agRunTool), before list_documents

```find
  if (name === "list_documents") {
```

```replace
  if (name === "cma_revise") {
    const tenant = user._tenant || await agTenantFor(env, user);
    let r;
    try { r = await agCmaRevise(env, tenant, user, input); }
    catch (e) { await agLog(env, user.id, "cma_error", "revise: " + agClip(String(e && e.stack || e), 900)); return { error: "The CMA couldn't be revised this time; nothing was changed. Try again in a minute; if it fails again, NRGTech has the details.", reply_rule: "Say that in one sentence; nothing else." }; }
    if (r.error) return { error: r.error, reply_rule: "Nothing was changed. Say why in one or two plain sentences, using the error's own reason." };
    if (r.doc) cards.push({ type: "document", doc: r.doc, stats: r.stats || null, comparables: r.comparables || undefined, subject_url: r.subject_url || undefined, revised: r.unchanged ? null : r.changes_text });
    return agCmaReviseToolResult(r);
  }
  if (name === "list_documents") {
```

## H5. System prompt line (b0_agent_app.js, agSystemPrompt DOCUMENTS)

```find
(ask for the address; beds, type and area sharpen it). " :
```

```replace
(ask for the address; beds, type and area sharpen it). To change a CMA they already have (drop or add a comparable, radius, sold window, their own price range, subject facts, reword the summary or notes) call cma_revise with the document id from its card: it makes a new version and keeps the old one. " :
```

## H6. Document card shows the version, what changed and tappable comparables (b0_agent_client.js)

Two edits in one hook (both `find` texts occur once).

```find
    if (c.type === "document") return docCard(c.doc, c.stats);
```

```replace
    if (c.type === "document") return docCard(c.doc, c.stats, c);
```

```find
  function docCard(d, stats) {
    var note = h("span", { class: "note" });
```

```replace
  function docCard(d, stats, c) {
    var note = h("span", { class: "note" });
    var comps = c && Array.isArray(c.comparables) ? c.comparables.slice(0, 12) : [];
    var compKids = []; comps.forEach(function(x, i) { var label = x.address + (x.mls ? " (MLS® " + x.mls + ")" : ""); if (i) compKids.push(" · "); compKids.push(x.url ? h("a", { href: x.url, target: "_blank", rel: "noopener" }, label) : label); });
    var extra = [d.version > 1 ? h("div", { class: "sub" }, "Version " + d.version + (c && c.revised ? " · Revised: " + c.revised : "")) : null, compKids.length ? h("div", { class: "sub" }, ["Comparables: "].concat(compKids)) : null];
```

and in the same function, the card's children (the `find` is the stats line, once in the file):

```find
      stats ? h("div", { class: "sub" }, "Suggested range " + money(stats.range_low) + " – " + money(stats.range_high) + " · median sold " + money(stats.median) + " · " + stats.n + " comparables" + (stats.avg_dom != null ? " · " + stats.avg_dom + " days on market" : "")) : null,
```

```replace
      stats ? h("div", { class: "sub" }, "Suggested range " + money(stats.range_low) + " – " + money(stats.range_high) + " · median sold " + money(stats.median) + " · " + stats.n + " comparables" + (stats.avg_dom != null ? " · " + stats.avg_dom + " days on market" : "")) : null,
      extra[0], extra[1],
```

Note: a sold comparable's link opens the tenant's own site; on a VOW-gated site (OIH) a sold listing may ask the viewer to sign in first. That is expected.

## H7. Journey step (scripts/journey_test.py, LOCAL branch of agent_accuracy), skips when the route is missing

```find
        for d in (c1, c2): call("POST", "/api/documents/%d/delete" % d["doc"]["id"], {}, cookie=cookie)
```

```replace
        rv = call("POST", "/api/documents/%d/revise" % c1["doc"]["id"], {"changes": [{"op": "set_price_range", "low": 700000, "high": 740000}]}, cookie=cookie)
        if rv.status != 404:
            rj = rv.json()
            if not (rj.get("ok") and rj.get("version") == 2 and rj.get("parent_id") == c1["doc"]["id"] and rj["stats"] == c1["stats"]): raise AssertionError("CMA revise: %s" % str(rj)[:300])
            if call("GET", "/api/documents/%d/file" % c1["doc"]["id"], cookie=cookie).status != 200: raise AssertionError("CMA revise: the old version must be kept")
            call("POST", "/api/documents/%d/delete" % rj["doc"]["id"], {}, cookie=cookie)
        for d in (c1, c2): call("POST", "/api/documents/%d/delete" % d["doc"]["id"], {}, cookie=cookie)
```

## H8. Journey check for the bridge's all=1 mode (scripts/journey_test.py, B5 block), skips on a Worker without it

An older Worker ignores `all=1` and answers 400 (no email/address), so the check only runs when the mode is live.

```find
        if call("GET", "/api/leads/documents", cookie="", headers=auth).status != 400: raise AssertionError("B5 without email/address should be 400")
```

```replace
        if call("GET", "/api/leads/documents", cookie="", headers=auth).status != 400: raise AssertionError("B5 without email/address should be 400")
        al = call("GET", "/api/leads/documents?all=1&limit=2", cookie="", headers=auth)
        if al.status == 200:
            aj = al.json(); adocs = aj.get("documents") or []
            if not (aj.get("ok") and "next_before" in aj and 1 <= len(adocs) <= 2 and all("version" in d and "parent_id" in d for d in adocs) and all(adocs[i]["id"] > adocs[i + 1]["id"] for i in range(len(adocs) - 1))): raise AssertionError("B5 all=1: %s" % al.body[:300])
            if aj.get("next_before"):
                a2 = call("GET", "/api/leads/documents?all=1&limit=2&before=%d" % aj["next_before"], cookie="", headers=auth).json()
                if any(d["id"] >= aj["next_before"] for d in (a2.get("documents") or [])): raise AssertionError("B5 all=1 paging overlaps: %s" % str(a2)[:200])
```

## H9. Version columns and the one-row-per-version index in agEnsureTables (b0_agent_app.js)

QA N3 / S2: the ALTERs leave the read-only bridge GET; `b0_docs.js` keeps a tolerant fallback for the POST paths only (revise, convert).
The unique index makes a double tap fail on its second write, which then answers with the version that won.

```find
  if (dcols.indexOf("opened_at") < 0) await env.DB.prepare("ALTER TABLE ag_documents ADD COLUMN opened_at TEXT").run(); /* first time the agent opened the file (2026-11-20) */
```

```replace
  if (dcols.indexOf("opened_at") < 0) await env.DB.prepare("ALTER TABLE ag_documents ADD COLUMN opened_at TEXT").run(); /* first time the agent opened the file (2026-11-20) */
  for (const col of [["version", "INTEGER"], ["parent_id", "INTEGER"], ["root_id", "INTEGER"]]) if (dcols.indexOf(col[0]) < 0) await env.DB.prepare("ALTER TABLE ag_documents ADD COLUMN " + col[0] + " " + col[1]).run(); /* CMA versions (cma_revise, 2026-11-29) */
  await env.DB.prepare("CREATE UNIQUE INDEX IF NOT EXISTS ag_documents_version ON ag_documents (root_id, version, format)").run(); /* one row per CMA version and format: a double tap can't make two */
```

---

## Data notes for whoever applies these

- Bridge (`GET /api/leads/documents`, b0_docs.js) needs no hook for cma_revise: it already orders `ORDER BY d.id DESC`, and a revision is a new row, so the
  newest version lists first. Its fields are unchanged on purpose: journey_test.py pins the exact 10-field shape.
- Bridge `?all=1` (2026-11-29, the OIH admin's NRG Agent tab): every document of the tenant, newest first; `limit` (default 50, max 100),
  `before=<id>` cursor, `next_before` in the answer; rows = the 10 fields + `version` + `parent_id` (this mode only). all=1 wins over
  email/address; no params is still 400. Same key auth, tenant scope, rate limit and docs_bridge logging as the other modes.
- Word and PowerPoint CMAs carry no links and no "Revised" footer line (QA N5): skipped on purpose; PDF and HTML have both.
- The website link source is the tenant's feed `meta.listing_url` (Admin -> Customers -> tenant feed form; tenant 1's form is prefilled with
  `https://ottawaidealhomes.ca/search?mlsId={mlsId}`), else the origin of the tenant's library bridge when its URL ends in `/api/nrg-agent/library`.
  Ops should confirm read-only that tenant 1's live feed row has `listing_url` set; if it is empty the bridge fallback still links OIH.
