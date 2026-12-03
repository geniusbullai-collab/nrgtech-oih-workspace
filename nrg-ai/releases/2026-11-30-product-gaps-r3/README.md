# Frozen release: NRG Agent product gaps r3 + Clients list (QA-signed 2026-11-30)

- `frozen/`: the exact QA-signed tree (modules, kb, patch scripts, journey_test.py). `MANIFEST.sha256` pins every file; `build.sh` refuses to run if anything changed. WIP in nrg-ai/src never touches it.
- Build: `zsh build.sh <NEW_DIR>` fetches FRESH LIVE into NEW_DIR, runs the 8 steps (product_gaps, clients_list, a4, a5, privacy_google, a2, build_kb, patch_b0_agent), syntax-checks, prints the sha256 of worker.js without the `AG_BUILD = "` line.
- Expected (built 2026-11-30 from live build 2026-11-30T14:30:32Z, reproduced twice): `866b07ca2f4b9552013ea55f5afa1b1bf8ef13234c33c4a647f68ab6c3fbf6f0`. If live has changed since, the sha differs: stop and ask chat 3.
- Deploy (Rome, under the lock): copy NEW_DIR/src/worker.js and NEW_DIR/scripts/journey_test.py into nrg-ai/, then `deploy_worker.sh`.
- Not in this release: WhatsApp (b0_whatsapp.js, next bundle). A4_MLS_AUTO_REMOVE ships false.
- Release notes: `_team/reports/2026-11-30-nrg-agent-product-gaps-release-notes.md` (revision 3).
