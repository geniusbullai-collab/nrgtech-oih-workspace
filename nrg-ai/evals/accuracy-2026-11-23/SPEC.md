# NRG Agent accuracy spec: B1 CMA comps, B3 document facts, B2 sold counts
_ai-model, 2026-11-24, for tech. Evidence and runnable checks are in this folder (see README.md). Reference code: `cma_rank_reference.mjs` (16/16 self-checks; already updated for decision 1 below)._

## Decisions (Rome, 2026-11-24)
1. Same-street sales are always shown up to **24 months** back; when outside the look-back window they are flagged and excluded from the stats.
2. The demo feed on the journey tenant is **NOT** done now. B2 wording is verified after deploy by the live probe (`b1_b2_feed_probe.py`) and Narges's re-try.
3. "Today" = rolling **last 24 h**, labelled "last 24 h".

---

## B1: deterministic CMA comparable selection

### Spec (11 points)
1. **Locate the subject** with `agFeedLookup(address)`: statuses Active, ActiveUnderContract, Pending and Closed; types RES, CND and RNT; exact street number plus normalized street name (Private = Pvt and so on). A sale record beats a lease record, then the newest wins. Take lat/lng, district (`mls.area`), group (detached / semi / town / condo / multi / land, from subType + subTypeText) and beds/baths. If the record is a lease, compare it against its sale group (251 Tofino as an RNT lease gives the townhouse group). Agent-stated beds, baths and type override the record.
2. **If the subject isn't in the feed**, geocode the address (Places) for lat/lng. `area` from the model is a hint only. Never take the text after the comma as the area (QA: "Ottawa," became the whole region).
3. **Fetch.** One Closed fetch per class pass (town = RES Townhouse + CND Townhouse; never `type=RES,CND`) inside a 4 km box around the subject. Then the district, then the preset area box, only if needed. Same-street sales come from the lookup's street rows (q = street name, every status, 24 months).
4. **Eligible rows:** Closed, not a lease, same group, has a price and a sale date, beds within ±1 of the subject (±2 on a relaxed pass). Sale date = the earlier of `closeDate` and `modified` (as live `agSaleDate` now does); `contractDate` is ignored because on this feed it is the listing contract date, not the sale date (see B2 below). Never drop a sale because its `closeDate` is in the future.
5. **Rings:** within 1 km, 2 km, 4 km, then the subject's district, then the preset area. Stop at the first ring holding 6 eligible solds in the window.
6. **Order** (strict tie-breaks, no weights): same street first, then ring, then |bedroom diff|, then |bathroom diff|, then newest sale date, then exact distance, then MLS® number ascending. Show up to 10.
7. **Same-street sales** from the last **24 months** are always shown (up to 4), ranked first. One older than the window is flagged `in_window: false`, shown in the table, and left out of the stats (Decision 1).
8. **Retries:** months 6 with beds ±1, then months 6 with ±2, then months 12 with ±2, stopping when 6 in-window comps are found. With fewer than 3 in-window comps, show no price range and say so.
9. **Don't rank on sqft** (the feed fills it 0/20). Drop "size" from the ranking `AG_DESC_CMA` describes.
10. **Report label:** the district without its number ("Kanata - Bridlewood") plus the reach ("within 2 km").
11. **Determinism:** the same feed content gives the same comps, whatever the row order or duplicates (self-tested). The result only changes when a new sale posts.

Constants (top of the CMA block):
```js
const AG_CMA_RULES = { RINGS_KM: [1, 2, 4], MIN_COMPS: 6, TARGET: 10, MIN_FOR_RANGE: 3, BEDS_TOLERANCE: [1, 2], MONTHS_DEFAULT: 6, MONTHS_RETRY: 12, SAME_STREET_MAX: 4, SAME_STREET_MONTHS: 24 };
```

### Method-note template (CMA PDF, "Method and notes")
```js
"Comparables: sold " + group + " homes " + reach + " of the subject in " + district + ", sold in the last " + months + " months, closest first, then closest in bedrooms and bathrooms, newest first; sales on the same street in the last 24 months are always listed" + (outOfWindow ? " (older ones are shown for reference and left out of the figures)" : "") + "."
```

### Selection fields (tool result and narrative input)
`selection: { district, reach_label, months, same_street, subject_found }`

### CMA tool reply_rule
"The CMA is on screen as a card. Reply in one or two sentences naming the neighbourhood and how far the comparables reach, and same-street sales if any (e.g. 'Comparables are townhouses within 2 km in Kanata - Bridlewood, including two on Tofino Private'); no prices. If subject_found is false, say the home wasn't found in the MLS® feed and the comparables are centred on its address."

### AG_DESC_CMA
"MLS® feed only: build a branded comparative market analysis (CMA) PDF for one property. The server finds the home in the MLS® feed by its street address (any status, past leases included), takes its location, MLS® district, type, bedrooms and bathrooms, and picks sold homes of the same type nearest to it: same street first, then within 1, 2 or 4 km, then the district, closest in bedrooms and bathrooms, newest first. The same inputs always give the same comparables. Pass the full street address exactly as the agent said it, with the unit number if any. Pass type, beds and baths only when the agent states them (they override the feed). area is a fallback hint for a home the feed can't place; never derive it from the city in the address. Takes about a minute."

Parameter descriptions:
- `address`: "full street address as the agent said it, e.g. 251 Tofino Private, Ottawa"
- `area`: "only when the agent names the neighbourhood and the home may not be in the MLS® feed (new build, never listed); never the city"

### AG_CMA_NARRATIVE (full replacement)
"You write the narrative of a comparative market analysis (CMA) for a Canadian real estate agent to give a seller or buyer. Reply with ONE JSON object only: {\"summary\": one paragraph on what the comparables say about this market segment, \"comparables\": one paragraph on how the sold homes compare to the subject (beds, size, condition unknowns, days on market), \"pricing\": one paragraph that explains the suggested list price range and what would push toward the top or bottom, \"next_steps\": [3 to 5 short items]}. The input's selection says where the comparables come from: name the neighbourhood (selection.district) and how far they reach (selection.reach_label) in the comparables paragraph, mention sales on the subject's own street when selection.same_street is above zero, and never name any other neighbourhood or city. Plain, warm, specific, no hype, no exclamation marks, Canadian spelling, CAD. Use only the numbers given; never invent sales, prices or facts about the subject. It is an opinion of value, not an appraisal."

---

## B3: listing facts reach the document writer (and survive a later turn)

### Design
Sources, in this order, de-duplicated by MLS®, first source wins:
1. Lookups via `agFeedLookup` of `input.mls_numbers` / `input.addresses` (at most 6, 2 calls each; fresh data).
2. `user._listings`: this turn's `search_listings` rows, mirrored the way `user._files` is.
3. `listings` cards in the user's last 24 `ag_messages` within 14 days. `cards_json` already stores full `agListingSimple` objects, so no new table is needed.

Which listings go to the writer:
- With explicit mls_numbers/addresses: those, plus any history listing whose number + street matches the brief or title.
- Otherwise: history listings whose number + street appears in the brief or title.
- Otherwise, if the brief asks to compare "these" homes: the newest listings card (12 at most).
- Cap 20 entries, each trimmed to `{mls, address, city, area, status, price, sold_price, sold_date, beds, baths, sqft, type, dom, listed, url}`.
- Writer input: `ask.facts = { listings: [...], unresolved: [asked-for addresses/MLS® numbers nothing matched] }`.

`agActionLog` already lists address + MLS® for 10 listings per card, so the chat model can pass `mls_numbers` even after the 24-message window.

### create_document new parameters
```js
mls_numbers: { type: "array", items: { type: "string" }, description: "MLS® numbers (e.g. X12345678) of the homes the document is about; the server fetches their facts" },
addresses: { type: "array", items: { type: "string" }, description: "street addresses of the homes the document is about when you don't have their MLS® numbers" }
```

### AG_DESC_DOC
"Write and build a branded document file for the agent (PDF, Word .docx, PowerPoint .pptx or HTML): reports, comparisons, letters, buyer/seller guides, presentations, checklists, proposals, newsletters, listing feature sheets, market write-ups. NRGTech's writer model writes the content from the brief. Listings shown earlier in this conversation are passed to the writer automatically; for any home named in the request, put its MLS® number in mls_numbers or its street address in addresses and the server supplies its price, beds, baths, type, district, days on market and status from the feed. Put the agent's own words and asks in the brief; never type listing figures into it from memory. The file shows as a card with Open/Download. Takes about a minute; never promise a document before calling this."

### AG_DOC_SYSTEM replacement
In the Rules line, replace:
`never invent prices, statistics, addresses, names or legal facts: when a figure isn't in the brief, write the structure with a clearly marked placeholder like [confirm: 2025 sale price] instead of a number;`
with:
"FACTS: the input may hold facts.listings, MLS® listings from the agent's feed (list price, sold price and date, bedrooms, bathrooms, type, district, days on market, MLS® number, status). Those values are authoritative: copy them exactly as given (prices as $724,900, bathrooms as given, type as written, e.g. Att/Row/Townhouse) and never write a placeholder for any of them. Use the brief and about_the_agent for everything else. Never invent prices, statistics, addresses, names, measurements or legal facts: when a fact the document needs is in none of these, write a placeholder like [confirm: 2025 sale price] in that spot only. In a comparison table, leave out a column no listing has a value for (square footage is rarely in this feed) and write n/a in a cell when only some listings lack the value. When facts.unresolved names a home, say once, plainly, that its details weren't found in the MLS® feed, and use the brief's facts for it if any. Show MLS® numbers as given."

Measured on the live writer (`b3_results.json`): brief only = 21 `[confirm]` (8 on supplied fields, 0/3 prices); with facts = 0 on supplied fields, 3/3 prices and MLS® numbers.

---

## B2: sold / new counts (conditional sales not counted)
Result fields: `status`, `window {days, label, basis, since}`, `count`, `truncated`, `note`, optional `wider`.

### Feed facts (live probe 2026-11-24, `b1_b2_probe_after-deploy.txt`)
- `sales.contractDate` is the LISTING contract date (e.g. contract 2026-11-14 on a listing entered 2026-11-15), not the sale date: never use it to date a sale.
- `sales.closeDate` is often a future closing date. A sale is dated by the **earlier of `closeDate` and `modified`**. Live with this rule: 25 sales in the last 24 h across Ottawa (OREB Market Watch ~28).
- Pending/ActiveUnderContract: only 2 rows ever (Dec 2025). Conditional sales are not reliably in this MLS® feed, so the agent **never gives a conditional-sales number**: it says they aren't reliably in the feed and points to the board's Market Watch.

### AG_DESC_SEARCH
"MLS® feed only: search the agent's feed for one status at a time: active (default; listings on the market) or sold (firm sales). area is a neighbourhood, district or city (Kanata, Barrhaven, Orleans, Bridlewood), or a street or postal code. days limits to the last N days: for active by the date the listing went up, for sold by the date the sale was reported (never the closing date). Returns a card plus status, window, count and truncated, and a note when there is one. For 'how many new listings / sales today' call it once per status with days 1 and report each count with its window. Conditional sales (sold conditional / under contract) are not reliably in this feed: never give a number for them; say so and point to the board's Market Watch."

Parameter descriptions:
- `status`: "active (default) or sold; pending (sold conditional) returns a note instead of a count"
- `days`: "only the last N days: listing date for active, sale-reported date for sold; 1 = last 24 h"

### System-prompt sentence
In the `MLS® FEED IS CONNECTED` line, after the areas/types list, replace the rest with:
"It searches one status at a time: active or sold. For 'how many new listings or sales today' call it once per status with days 1 and give each count with its window, e.g. 'In the last 24 h across Ottawa: 56 new listings and 25 sales.' Conditional sales (sold conditional / under contract) are not reliably in this MLS® feed: never give a number for them; say so in one sentence and point to the board's Market Watch. Report counts exactly as the tool gives them: 'at least N' when truncated, the tool's note when there is one, and when a search fails say it failed and why in one sentence, with no number. Never say there were no sales or no listings on MLS, and never guess why a count is low; say what was searched (status, area, window) and the count. If the agent compares with the board's Market Watch, say the counts can differ by area and timing, without guessing a number. Show the MLS® number from the card; never invent listings or prices."

### agListingsReplyRule
```js
function agListingsReplyRule(r) {
  if (r.status === "pending") return "Conditional sales are not reliably in this MLS® feed. Say that in one sentence, give no number, and point the agent to the board's Market Watch for the conditional count.";
  const what = r.status === "sold" ? "sales" : (r.window ? "new listings" : "listings");
  const scope = what + " in " + r.area + (r.window ? " in the " + r.window.label : "");
  const note = r.note ? " Also say, in your own words: " + r.note : "";
  if (r.total === 0) return "The feed returned 0 " + scope + ". Say exactly that in one sentence, naming the status, area and window" + (r.wider ? " and add the wider count (" + r.wider.total + (r.wider.truncated ? "+" : "") + " in the " + r.wider.label + ")" : "") + ". Never say there were no sales or listings on MLS and never guess a reason (no 'not posted yet', no 'the feed hasn't picked them up')." + note;
  if (r.truncated) return "The feed holds more than one search can read: say 'at least " + r.total + " " + scope + "' and offer to narrow it by area or type; never give " + r.total + " as the exact count." + note;
  return "Say '" + r.total + " " + scope + "' in one sentence (with the other counts the agent asked for); the card has the homes. Don't repeat prices or MLS® numbers." + note;
}
```
The tool result carries `{ status, window, count: r.total, truncated, area, note, wider }` beside the listings (for pending: the note only, no count or card).

### Wider-retry recommendation
When a sold search with days ≤ 2 returns 0, run it once more with days 7 and return `wider: { total, truncated, label }`. Narges then gets context instead of a bare zero, at the cost of feed calls only, no tokens. The listings card title names the window ("Sold · last 24 h · Ottawa (OREB)").

---

## Local server: mockFeed changes the evals need (`scripts/a2_local_server.mjs`)
1. `import { buildFixture } from "../evals/accuracy-2026-11-23/mock_feed_fixture.mjs"` and serve `FEED.concat(buildFixture().ALL)`. Drop the synthetic `sales` mapping on line 83: its close dates depend on the filtered row index, so the same sale gets a different date per query and no CMA can be stable.
2. Status: honour repeated `status` params against `row.mls.status` (default Active). Today every mock row is Active and Closed is faked.
3. `q`: match `address.full`, `listingId` and `mls.area` case-insensitively (the real feed matches the district text: `q=Bridlewood` returns 25 rows, all `9004 - Kanata - Bridlewood`).
4. Repeated `type` params (the lookup asks RES, CND, RNT), `sort` (`-modified`, `-closedate`, `listprice`), and `limit` up to 500.
5. Rows without `geo` are dropped by a `points` search (as now), so keep `geo` on every fixture row.

After the deploy, check live with: `python3 -I b1_b2_feed_probe.py > b1_b2_probe_after-deploy.txt`
