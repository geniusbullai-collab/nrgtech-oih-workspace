#!/bin/zsh
# Frozen product-gaps release r3 (QA-signed 2026-11-30). Builds from FRESH LIVE + the frozen tree in ./frozen.
# Usage: zsh build.sh DIR   -> DIR/src/worker.js (never touches nrg-ai/src). Deploy is separate (Rome, under the lock).
set -e
HERE="${0:A:h}"; OUT="${1:?usage: build.sh DIR}"
[[ -e "$OUT" ]] && { echo "DIR exists; give a new path"; exit 1 }
cd "$HERE/frozen" && shasum -a 256 -c "$HERE/MANIFEST.sha256" --quiet || { echo "FROZEN TREE CHANGED: stop"; exit 1 }
mkdir -p "$OUT" && rsync -a "$HERE/frozen/" "$OUT/"
cd "$OUT"
zsh scripts/fetch_worker.sh >/dev/null
for s in patch_product_gaps_2026_11_30.py patch_clients_list_2026_11_30.py patch_a4_checkout.py patch_a5_admin.py patch_privacy_google_2026_11_30.py patch_a2_site.py build_kb.py patch_b0_agent.py; do
  python3 "scripts/$s" > "$OUT/$s.log" 2>&1 || { echo "FAILED: $s (see $OUT/$s.log)"; exit 1 }
done
node --check src/worker.js
echo "built: $OUT/src/worker.js"
echo "sha256 excluding the AG_BUILD line: $(grep -v 'AG_BUILD = "' src/worker.js | shasum -a 256 | cut -d' ' -f1)"
