# NRG Agent CMA: size, lot and condition adjustments (plan approved and LIVE 2026-12-14)

2026-12-14. Follows the CMA-QUALITY fix (live 2026-12-14). Engine change: nothing is built until Roozbeh approves.

## Why

Today NRG Agent picks comparable sales by distance, type, beds and baths, and gives the middle half of their prices (P25–P75). It never asks how a home compares with its comparables: bigger, more bathrooms, renovated, bigger lot. So a renovated 2-storey home gets the same range as the original bungalows around it.

16 Brookbend Crescent (3 bed, 2.5 bath, 2-storey, renovated) shows this:
- **Today's CMA** (detached, within 1 km): sales $592k–$849k. Most of them are bungalows; their condition isn't known.
- **The upper end exists.** OIH's stored sales for Crystal Beach, Lakeview Park and Bayshore (detached, since 2025) include:
  - 2-storey homes at $870k, $908k, $970k and $985k (2025–2026)
  - $1,122,500 (4 bath, 11,600 sq ft lot, 2025)
  - $1,480,000 (3-storey, 2025)
- **What the engine misses:** it doesn't match on style or condition, and its 6-month window drops those sales.

## What the feed does and doesn't give (measured)

| Fact | In the feed? |
|---|---|
| Interior sq ft | **Never** (0%). Only the agent can give it. |
| Year built | Never. |
| Style / storeys | Almost always (42 of 44 local detached sales). |
| Baths (full) | Always. Half baths: never as a field; sometimes in the remarks. |
| Lot size | About half (22 of 44 local; 4,297 of 8,298 OIH houses). **Noisy**: 800 sq ft and 39,996 sq ft both appear on $840k–$849k bungalows. |
| Basement finish, garage | About 15% of sales (newer records only). |
| Condition | Only through the listing remarks ("renovated", "original"): about 30% of sales. |

So "size" has to come from storeys + beds + baths, plus the agent's sq ft when given. Lot can be used only when both homes have a believable lot size.

## Plan (5 steps, one patch, behind a flag until the backtest passes)

**1. Keep the facts.** NRG Agent's listing reader keeps:
- style/storeys
- lot size, read with OIH's tested lot parser (`parseFeedLotDimensions` logic), and dropped when it's implausible for the type (for example, below 1,500 sq ft or over 4× the local median for detached)
- basement and garage (`include=compliance`)
- a condition tier from the remarks (renovated/updated, average, needs work)

**2. Match better before adjusting.** Ranking adds:
- same style/storeys
- baths within 1
- same condition tier

The window widens to 12 months when fewer than 6 close matches are found in 6 months. The report already says how far it reached.

**3. Adjust each comparable to the subject** (a standard CMA grid). Each line is shown in the report:
- **Values:** baths, beds, storeys/style, lot (both trusted only), finished basement, garage, condition tier, and time (market drift per month from the same pool of sales).
- **Where the amounts come from:** they're measured from the local pool of sales (paired-sales medians). When the pool is too thin, the defaults come from OIH's backtested engine.
- **Caps:** at most ±8% per line and ±15% per comparable.
- **Range:** P25–P75 of the *adjusted* prices. The spread guard (P75/P25 > 1.4 = no range) stays.

**4. The agent's facts.** The `cma_report` tool gains these fields:
- sq ft
- lot (frontage × depth, or sq ft)
- storeys/style
- condition (original / updated / renovated, with the year)
- finished basement
- garage

When the home isn't in the feed, NRG Agent asks for them in chat. The report marks each one as "from the agent". Sq ft is used only to choose comparables and in the narrative (comparables have no sq ft), never as a $/sq ft figure.

**5. Backtest before anything goes live.**
- **Method:** price 300 Ottawa detached and townhouse sales from the last 12 months with the old and the new engine, each home left out of its own comparables. Report the median error and the share of sale prices inside the range.
- **Rule:** the new engine goes live only if it beats the old one on both.
- **Harness:** extend `test_cma_revise_local.mjs` (adjustment table, caps, agent facts, no implausible lot) and add mutants.
- **Deploy:** through `deploy_worker.sh`.

## What to expect, honestly

- **Brookbend:** with "2-storey, 2.5 baths, renovated" entered, the comparables would move toward the renovated 2-storey sales nearby. Expect roughly the $850k–$1m area. $1m–$1.15m would need size or lot facts that put it above those sales. The engine will follow the evidence, not a target.
- **Biggest single gain:** SimplyRETS adding interior sq ft and year built to the feed (asked for in Sept 2026, still open). With those, the grid could use $/sq ft.
- **Effort:** about one working session to build and backtest, then one deploy.

## Result (built and LIVE 2026-12-14, Roozbeh "Yes, build it")

- Patch `nrg-ai/scripts/patch_cma_adjust.py` (marker CMA-ADJUST). Harness `test_cma_revise_local.mjs` 143/143, mutants 43/43. Deployed via `deploy_worker.sh`, journey 51/51.
- Backtest `nrg-ai/scripts/backtest_cma_adjust.mjs` on OIH's 12,292 stored Ottawa sales (each home priced only from sales before it). Coefficients chosen on one half and reported on the other half (800 held-out sales):

| | Live engine | Adjusted engine |
|---|---|---|
| Median error (range midpoint vs sale price) | 10.1% | **9.1%** |
| Within 10% | 49.8% | **55.3%** |
| Sale price inside the range | 39.4% | **44.1%** |
| Range width (median) | 14.1% | 14.9% |
| Detached: median error / inside range | 12.3% / 40.4% | 11.4% / 43.2% |
| Townhouse: median error / inside range | 6.9% / 38.2% | 5.6% / 45.3% |

- Coefficients: bathroom 5%, bedroom 3%, storey −3% (a 2-storey vs a bungalow with the same beds and baths), condition 5% a step, lot 10% × ln(size ratio); 8% cap a line, 15% a sale; 12-month widening when fewer than 4 in-window sales share the storeys.
- Changes from the plan:
  - the amounts are calibrated city-wide by the backtest, not measured per CMA (too few local pairs);
  - basement and garage are left out (on about 15% of sales, not requested from the feed);
  - the range is never narrower than the raw sales' middle half. Without that, the narrower ranges caught fewer real sale prices (39.0% vs 39.4%).
- Brookbend live preview (the deployed code applied to the live comparables): 3 bed, 2.5 bath, 2-storey, renovated gives about $695k–$825k (adjusted median about $760k–$780k). Its nearest sales are mostly renovated bungalows with more bedrooms and bathrooms, so the adjustments partly cancel.
