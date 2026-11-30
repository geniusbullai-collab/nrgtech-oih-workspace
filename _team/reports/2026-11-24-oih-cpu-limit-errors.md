# OIH Worker CPU-limit errors: report for Roozbeh

_2026-11-24, CPU-errors task chat (Rome for this task). Ops and tech reports: `side-session-notes/…/oih-cpu-ops-findings.md` and `oih-cpu-tech-findings.md`._

## 1. Outcome
The errors came from the website's 5-minute background job (the "cron") running into the free plan's 10-millisecond CPU limit. Pages for visitors were not affected. **No email from Narges's mailbox was lost**; during the worst stretch (22 Nov 12:35 → 23 Nov 04:45 UTC, about 16 hours) mail filing, alerts, saved searches and the occasion digest were **late**, then caught up. Moving to Workers Paid, which you have approved, stops the errors. A small code fix to make the job cheaper is built and tested, and ships after chat 4's deploy.

## 2. What was checked and how
| Question | Answer | Evidence |
|---|---|---|
| Which part fails? | Only the 5-min cron | 1,388 of 8,785 cron runs killed (15.8%), 25 Oct → 24 Nov; 0 page errors since 4 Nov |
| Why? | Free plan cuts every run at 10 ms CPU | every killed run stopped at exactly 10.0 ms; normal runs need ~20 ms |
| The 16-hour streak | The once-a-day valuation "learning" refresh kept getting cut off and restarting every 5 minutes until one run got through | its database writes landed at 12:35 on 22 Nov and 04:45 on 23 Nov, the exact start and end of the streak (checked by Rome in the database) |
| Everyday scattered errors | Normal run is already over 10 ms; the biggest piece is the mailbox sync asking Follow Up Boss for contacts every 5 minutes (41 of 44 outside calls) | tech's offline measurement on the live code |
| Emails missed? | None; nothing to re-sync | 211 mailbox messages on file; the sync only moves its bookmark after a full read, so a cut-off run is re-read; mail that arrived in earlier streaks was filed by the next good run |
| Plan | Free (indirectly proven; the plan itself needs a Billing-read permission to view) | 10 ms cut-off + the KV 1,000/day cap hit on 9 Sep and 3 Nov, both free-plan-only |
| Today | Clean: 288 runs, 0 killed, last 24 h | `zsh _checks/kv_diag.sh` (fixed today) |

## 3. What needs you
1. **Upgrade the OIH Cloudflare account to Workers Paid (US$5/month).** Click path: `_team/reports/2026-11-24-oih-workers-paid-upgrade-guide.md`. Reply "upgraded" when done; ops confirms the errors stay at zero.
2. **Later, one deploy** for the code fix, after chat 4's deploy is live. Rome will send you the single `./_checks/deploy.sh` command when it is ready; nothing to do now.
3. Optional: add "Account → Billing: Read" and "Workers Observability: Read" to the Cloudflare token so the team can read the plan and per-job logs directly.

## 4. Decision
None beyond the upgrade you already approved. The code fix is a nice-to-have once on Paid: it cuts outside calls per run from 44 to 3 and adds a per-job timing line so the next problem is visible in minutes. **Recommendation: ship it as its own deploy after chat 4.**

## Notes for the team
- Patch: `python3 _checks/patch_mail_sync_cpu.py worker.js _checks/smoke.cjs` (re-runnable; `--check`, `--remove`). Changes the cron path only: FUB contact list cached 30 min in D1 `app_state` (`msgraph:fub_emails`), repair/rematch passes hourly on the cron (`msgraph:maintenance_at`), one `[cron]` timing line per tick. worker.js +59/−6, smoke.cjs +66/−3. Scratch-copy result: syntax OK, smoke 91 passed 0 failed; `--check` on the root files = absent (not applied).
- Side effect: a contact who exists only in FUB and emails within 30 minutes of being added there is filed "unmatched" until the next hourly rematch (manual "Sync now" still matches at once).
- Not fixed (moot on Paid): the learning, listing-tracker and saved-search jobs save progress only at the end; if kills ever return, save state before the heavy step. Health check pings Anthropic every 5 min; hourly would do.
- Hygiene for tech: an expired admin session row and the admin login record (with password hash) sit in D1 `app_state` under `kv:admin:*`; harmless, worth tidying.
