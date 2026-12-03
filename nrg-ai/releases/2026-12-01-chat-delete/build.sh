#!/bin/zsh
# Frozen release: NRG Agent chat delete (2026-12-01), on top of the market-conditional release = live build 2026-12-01T13:48:13Z.
# Usage: zsh build.sh DIR   -> DIR/src/worker.js (never touches nrg-ai/src). Deploy is separate (Rome, under the lock).
# Only src/b0_agent_app.js and src/b0_team.js change (B0 block); patch_b0_agent re-assembles B0 from ./frozen modules. Everything else = live.
set -e
HERE="${0:A:h}"; OUT="${1:?usage: build.sh DIR}"
[[ -e "$OUT" ]] && { echo "DIR exists; give a new path"; exit 1 }
cd "$HERE/frozen" && shasum -a 256 -c "$HERE/MANIFEST.sha256" --quiet || { echo "FROZEN TREE CHANGED: stop"; exit 1 }
mkdir -p "$OUT" && rsync -a "$HERE/frozen/" "$OUT/"
cd "$OUT"
zsh scripts/fetch_worker.sh >/dev/null
grep -q 'const AG_BUILD = "2026-12-01T13:48:13Z"' src/worker.js || echo "NOTE: live is no longer the market-conditional build 2026-12-01T13:48:13Z; the sha below will differ: stop and ask the ai-model chat."
python3 scripts/patch_b0_agent.py > "$OUT/patch_b0_agent.log" 2>&1 || { echo "FAILED: patch_b0_agent (see $OUT/patch_b0_agent.log)"; exit 1 }
node --check src/worker.js
echo "built: $OUT/src/worker.js"
echo "sha256 excluding the AG_BUILD line: $(grep -v 'AG_BUILD = "' src/worker.js | shasum -a 256 | cut -d' ' -f1)"
