# Frozen release: NRG Agent WhatsApp (part 7), on top of product-gaps r3

- **`frozen/`**: the r3 frozen tree plus this bundle's files. `MANIFEST.sha256` pins all 104 files, and `build.sh` refuses to run if any of them changed.
  - New: `src/b0_whatsapp.js`, `scripts/patch_whatsapp_2026_11_30.py`, `scripts/set_whatsapp_webhook.py`, `scripts/test_whatsapp_local.mjs`.
  - Hooked: `src/b0_agent_app.js`, `src/b0_agent_client.js`, `src/b0_privacy.js` and `src/a5_admin.js`, each = r3 + `patch_whatsapp`.
  - Module order: `scripts/patch_b0_agent.py` and `scripts/module_drift.py` now include `b0_whatsapp`.
  - Tests: `scripts/journey_test.py` has a probe-first WhatsApp step; `scripts/test_product_gaps_local.mjs` has one assertion updated for the WhatsApp hand-off.
- **Build:** run `zsh build.sh <NEW_DIR>`. It fetches FRESH LIVE, which should be r3, build 2026-11-30T15:45:00Z, then runs `patch_whatsapp`, `patch_a5_admin` and `patch_b0_agent`, syntax-checks the result, and prints a sha256.
  - Expected sha256, from two builds on 2026-11-30: `e602fb4c6771703657d5e0a440cc9f2c277a00c49aca533957b03ea5d68ad849`. If it differs, live has moved: stop and ask chat 3.
  - Only the B0 and A5 blocks differ from live.
- **Deploy** (Rome, under the lock): copy `NEW_DIR/src/worker.js` and `NEW_DIR/scripts/journey_test.py` into `nrg-ai/`, then run `deploy_worker.sh`.
- **After deploy, Rome runs:**
  1. `python3 nrg-ai/releases/2026-11-30-whatsapp/frozen/scripts/set_whatsapp_webhook.py` (dry run).
  2. Then the same command with `--apply`.
- **Admin:** in Admin → Customers → NRG Agent WhatsApp senders, enter OIH's sender (+1 343 459 4450, WABA 4771330069816906) as Pending. Set it to Live after Ops checks a test message.
- **Release notes:** `_team/reports/2026-11-30-nrg-agent-whatsapp-release-notes.md`
