# Chat 2 deploy runbook (nrgtech-site), for when Rome clears the queue

Order set by Rome 2026-11-24: Stripe gate fixed → nrgtech.ca copy fix → chat 1 accuracy fixes → chat 2. Lock only for the window.

1. Rome says go. Read `_team/DEPLOY-LOCK.md`; row free → write `LOCKED by chat 2 (app experience) <UTC time>`.
2. `cd nrg-ai && python3 scripts/release_chat2.py --out <scratch>/release-chat2` → fetches live, re-applies our hunks (fails loudly if an anchor moved), splices, ESLint, node --check of /app.js and /sw.js, drift vs live. Expect drift only in b0_agent_app (our hunks), b0_agent_client, b0_team (new), +4 A5 route lines; "outside B0 + A5: same as live". If chat 1's B4b card is live by then, the client goes in as in the repo.
3. Re-run the tests against that exact build in the isolated harness (own sqlite, never the shared one), as chat 2 did at 23:42 UTC on 2026-11-24:
   - `I=<scratchpad>/iso` (chat 2's scratchpad: /private/tmp/claude-501/-Users-roozbeh-NRGTech-Website-Code-Claude/0acf8b6c-fd76-4d41-9396-e0a7b82be76f/scratchpad/iso); copy the release `src/worker.js` to `$I/src/worker.js`; copy the repo's `journey_test.py` and `test_team_local.mjs` into `$I/scripts/` and change the journey's local APP_HOST port 8791 → 8792.
   - Servers (reload on file change): `node $I/scripts/a2_local_server.mjs 8792 app.nrgtech.ca` and `... 8793 nrgtech.ca`.
   - `cd $I/scripts && AG_APP=http://127.0.0.1:8792 AG_SITE=http://127.0.0.1:8793 node test_team_local.mjs` → expect 102 passed, 0 failed; `python3 journey_test.py --local-agent` → expect PASS 3/3.
   - Gate: release_chat2.py must end with `eslint: OK`, both `node --check OK`, drift showing ONLY b0_agent_app (chat-2 hunks), b0_team NEW, b0_agent_client, +4 lines outside B0 (A5 routes), and `outside B0 + A5: same as live`. Any hunk "NOT WRITTEN" = stop (live moved under an anchor; chat 2 rebases).
4. Copy the release `worker.js` over `nrg-ai/src/worker.js` (deploy_worker.sh deploys `src/worker.js` and needs `src/bindings.live.json`, which the fetch refreshed); keep the pre-copy file to restore afterwards.
5. `zsh nrg-ai/scripts/deploy_worker.sh` (lint, ESLint, live checks, journey with auto-rollback). The journey team step creates `journey-member@nrgtech.ca` and sets the journey tenant to Team (fixtures, stay).
6. Verify live: /api/health build = new; /app.js starts with the same AG_APP_BUILD; served scripts parse; 390 px browser check (viewer Close, Archive/Undo, update bar, Team page, hand-over) with a test account on a NON-OIH tenant; old window across the deploy shows the update bar.
7. Staff actions after verify (Rome, logged): Admin → Customers → tenant 1 segment = Team. CRM write-back for tenant 1 stays OFF until Roozbeh says turn it on (first push records whether her FUB key may add people).
8. Restore `nrg-ai/src/worker.js` to the pre-window file, set the lock row to free, add a log line; PROGRESS line per item; Narges's answers go to Roozbeh.
