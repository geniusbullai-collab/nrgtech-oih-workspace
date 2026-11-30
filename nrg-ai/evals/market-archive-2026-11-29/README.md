# NRG Agent market numbers + client archive eval (Narges's list 2026-11-29, items 1-3, 10, 18)

Synthetic data only: the local mock feed and one local client, "Jack Smith", on journey-test@nrgtech.ca.

| File | What it does | How to run | Cost |
|---|---|---|---|
| `cases.json` | 8 cases. C1 is her exact question; C3 is her Market Watch comparison; C6/C7 are remove vs delete; C8 runs on the escalated model | used by `run_eval.mjs` | |
| `run_eval.mjs` | Replays the exact chat request nrg-agent-local builds (system prompt, tools, model, effort) against the real API. Runs the model's tool calls on the local mock and grades the tool and the reply. | `node run_eval.mjs --label after --runs 2` with the release in `src/worker.js`; `--label before` with `src/worker.live.js` copied there; `--dry` makes no calls | about US$0.15 per after run (x2) |
| `active_total_unit.mjs` | Offline checks of `agFeedActiveTotal` on a synthetic 2,600-row feed: region-wide header count, approximate box count, exact district rows, semi text filter, no-header fallback | `node active_total_unit.mjs ../../src/b0_agent_app.js` | 0 |

## Recorded results (2026-11-29)
- `results-before.json` (live build): **3/8**. C1 called search_listings three times and gave "1 sold conditional". C6 and C7 had no tool ("I can't remove clients"). C8 showed listing cards instead of a table.
- `results-after.json` (release): **16/16** (8 cases x 2 runs). C1 also passed 3/3 alone, after the market_summary description was told never to ask "which area" first.
- Total spend across all runs: about US$0.31.
