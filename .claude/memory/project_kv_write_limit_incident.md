---
name: project-kv-write-limit-incident
description: "Cloudflare KV free-plan 1,000 writes/day cap — 2026-09-09 (5-min cron) and 2026-11-03 (admin live-chat heartbeat, surfaced as Video Studio \"KV put() limit exceeded\"); both hot writers moved to D1 app_state, plus a permanent guardKvQuota wrapper + health-check alert; how to check daily counts (_checks/kv_diag.sh)"
metadata:
  node_type: memory
  type: project
  originSessionId: 78ce80c2-6805-49f7-b3f0-890aedd56f6c
  modified: 2026-11-25T00:24:48.573Z
---

**Symptom (user report 2026-09-09):** Google Ads tab showed "Google Ads isn't connected yet — check back once it's set up."

**Root cause (proven via a one-use debug route):** `getGoogleAdsAccessToken` did `await env.BLOG_KV.put(...)` to cache the access token; that put threw `KV put() limit exceeded for the day.` and aborted every Google Ads query. Cloudflare GraphQL `kvOperationsAdaptiveGroups` showed KV writes on namespace bdd4f000: 709 (Sep 7) → 1,349 (Sep 8) → 1,275 (Sep 9, partial) — the free Workers plan caps KV at **1,000 writes/day and 1,000 deletes/day** (resets 00:00 UTC). The jump coincides with the `*/5 * * * *` cron that went live 2026-09-08 for [[project_m365_mailbox_sync]]: per tick, `runEngineLearningTick` wrote lock + state + deleted lock (2 writes + 1 delete), `syncMailboxToInquiries` wrote status + 2 delta links (3 writes), `handleScheduledHealthCheck` deleted the alert key when healthy (1 delete) → ~1,440 writes + ~576 deletes/day from cron alone. Once the cap is hit, EVERY KV put in the Worker fails for the rest of the UTC day (sessions, VOW signup, rate limiting, CMA PDF storage, blog likes/comments…) — this incident just happened to surface in Google Ads first.

**Fix (deployed 2026-09-09):**
- New D1 table `app_state (key PRIMARY KEY, value, expires_at, updated_at)` + helpers `ensureAppStateTable` / `appStateGet` / `appStateSet(env,key,value,{expirationTtl})` / `appStateDelete` / `appStateGetMigrating` (D1 first, falls back to the old KV copy and carries it forward) — defined right after `jsonResponse`. All five cron-hot keys now use it: `learning:lock`, `learning:state`, `msgraph:sync:status`, `msgraph:delta:<folder>`, `health_check:alert_sent` (alert flag now only deleted when actually set). Migration read-through verified live: mailbox status, learning state and inbox delta all found in KV and copied into D1 — no re-scan of the mailbox, no learning restart.
- `getGoogleAdsAccessToken`: KV get/put wrapped in try/catch — KV is a cache, never a dependency (same pattern `getMsGraphToken` already used).
- `handleAdminGoogleAdsReport` 502 now includes `detail`; the panel shows "Google Ads could not be loaded right now. Google reported: …" with a Try again button instead of the misleading "isn't connected" text.
- Verified via debug route while KV was still over quota: report OK (2 campaigns, "Ottawa Ideal Homes"), D1 state write OK, KV put still failing (expected until UTC midnight). Debug route removed, redeployed, 27 bindings intact.

**Standing rules from this:**
1. Never let a KV put be load-bearing for a read path — always try/catch cache writes.
2. Anything a cron writes on every tick goes in `app_state` (D1), not KV. Remaining per-request KV writes (sessions, rate-limit keys, VOW users, PDFs) are fine at current traffic but keep an eye on the daily count via the GraphQL query in this session (`kvOperationsAdaptiveGroups` by date/actionType).
3. If the site grows, the real fix is the **Workers Paid plan (US$5/mo)** — removes the 1,000/day cap entirely (KV writes then billed at $5/million). Suggested to the user 2026-09-09; not decided.


---

**Recurrence 2026-11-03 (Video Studio: "KV put () limit exceeded for the day").** Cloudflare's per-day counts (GraphQL `kvOperationsAdaptiveGroups`, namespace bdd4f000): ~1,110–1,165 writes on every day the admin panel was open (Oct 26/27/28, Nov 2, Nov 3), 24–65 on days it was not. Cause: `handleAdminLiveChatList` did `BLOG_KV.put("admin:livechat_presence")` on EVERY call, and the admin panel polls `/api/admin/livechat/list` every 10 s from `refreshLiveChatBadge` (runs on every tab) → 360 writes/hour → cap gone in < 3 h of the panel being open; Video Studio stores every voice clip / render in KV (`asset:` keys via vsStoreAudio/vsStoreLargeAsset) so it was the visible casualty this time.

**Fix (built + smoke-tested 2026-11-03, smoke 66/66; deploy handed to the user via `_checks/deploy.sh`):**
- Presence heartbeat → D1 `app_state` key `admin:livechat_presence` via `touchLiveChatPresence(env)`, written at most once per 20 s (`LIVE_CHAT_PRESENCE_WRITE_EVERY_S`; online window stays 45 s); `handleLiveChatPresence` (visitor widget) reads D1, no KV at all.
- `guardKvQuota(env)` wraps `env.BLOG_KV` in BOTH `fetch` and `scheduled` (entry points take `rawEnv`): put/delete that fail with "limit exceeded for the day" are recorded in app_state `kv:quota_exceeded` (TTL to UTC midnight, noted once per 10 min per isolate) and rethrown as a plain-language Error ("Cloudflare KV daily write limit reached … resets at midnight UTC, in about Xh Ym (7–8 pm Ottawa). Original: …", `e.kvQuota = true`, `e.cause` = original). get/getWithMetadata/list pass through; `Object.create(env, …)` keeps every other binding.
- `runHealthChecks` adds "Cloudflare KV daily write limit (Video Studio, logins, PDFs)" when that flag is set → the existing 5-min cron alert email (once per 6 h) goes out the same day instead of the problem being found days later.
- Smoke check "KV daily-write quota (2026-11-03)" executes all of it with an in-memory D1 + a KV whose put throws, and pins: no `BLOG_KV.put("admin:livechat_presence"` in source, both entry points guarded.
- Nothing resets the day's quota: after 00:00 UTC (7 pm Ottawa in winter, 8 pm in summer) KV writes work again.

**CPU-limit errors 2026-11-24 (same root cause: Workers Free).** 1,388/8,785 cron runs killed 10-25→11-24, all at exactly 10.0 ms (Free CPU cap); pages fine. 16 h streak 11-22 12:35→11-23 04:45 = daily engine-learning ingest+refit retried every tick (state saved only at the end, 180 s lock); D1 `learning_sales.ingested_at` batches at exactly those times. Everyday kills = idle tick ~20 ms, mostly mailbox sync's `loadKnownContactEmails` FUB calls (41/44 subrequests). No mail lost (delta link only advances after a full read). Roozbeh approved Workers Paid 2026-11-24 (guide `_team/reports/2026-11-24-oih-workers-paid-upgrade-guide.md`). Patch `_checks/patch_mail_sync_cpu.py` (FUB cache 30 min in app_state `msgraph:fub_emails`, repair/rematch hourly `msgraph:maintenance_at`, `[cron]` per-job timing line) LIVE 2026-11-25 00:00 UTC (live ca62d9318d3d6a1d, 40 bindings, smoke 91/0); first 5 cron runs 35/15/17/24/23 ms (p50 23 ms), 0 killed — CPU NOT measurably lower than before (~20 ms); gain is 44→3 subrequests/tick + `[cron]` per-job line. Still >10 ms, so on Free kills can recur until the Paid upgrade. Worker size: Cloudflare dropped the 3 MB/10 MB compressed limit 2026-09-04 (64 MiB uncompressed on both plans) — no longer a concern. Token lacks Billing:Read (plan) and Workers Observability (logs).

**Check daily usage any time:** `zsh _checks/kv_diag.sh` (read-only; the per-day-by-type query used in this session is the same GraphQL with `date_geq/date_leq` and `dimensions { date actionType }`). Expected after the fix: < 100 writes/day with normal use.

**Standing rules (updated):**
4. Nothing an admin-panel poller or a cron tick calls may write to KV — ever. Heartbeats, badges, locks, caches, status → `appStateSet` (D1). Before adding any `BLOG_KV.put`, ask how many times/day it can run.
5. Video Studio / CMA / comparison assets still live in KV (`asset:` keys) — that is bounded by human actions and fine, but the structural fix remains **Workers Paid (US$5/mo)**: removes the 1,000/day cap (writes then $5/million). Recommended to the user for the third time 2026-11-03.
- 2026-11-25: Roozbeh upgraded the OIH Cloudflare account to Workers Paid (US$5/mo): CPU 30 s/run, no daily KV write cap. Cron still ~23 ms/run after the patch, so the upgrade is the real fix for the kills.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
