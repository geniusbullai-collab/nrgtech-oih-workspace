#!/bin/zsh
# Frozen WhatsApp release (part 7, built on product-gaps r3 = live build 2026-11-30T15:45:00Z). Builds from FRESH LIVE + ./frozen.
# Usage: zsh build.sh DIR   -> DIR/src/worker.js (never touches nrg-ai/src). Deploy is separate (Rome, under the lock).
# Steps on top of live: patch_whatsapp (module hooks; already applied in frozen, re-runnable), patch_a5_admin (A5 block), patch_b0_agent (B0 block).
# Live already carries r3 (a2, a4, kb, privacy page); those blocks are not rebuilt here.
set -e
HERE="${0:A:h}"; OUT="${1:?usage: build.sh DIR}"
[[ -e "$OUT" ]] && { echo "DIR exists; give a new path"; exit 1 }
cd "$HERE/frozen" && shasum -a 256 -c "$HERE/MANIFEST.sha256" --quiet || { echo "FROZEN TREE CHANGED: stop"; exit 1 }
mkdir -p "$OUT" && rsync -a "$HERE/frozen/" "$OUT/"
cd "$OUT"
zsh scripts/fetch_worker.sh >/dev/null
grep -q 'const AG_BUILD = "2026-11-30T15:45:00Z"' src/worker.js || echo "NOTE: live is no longer the r3 build 2026-11-30T15:45:00Z; the sha below will differ: stop and ask chat 3."
for s in patch_whatsapp_2026_11_30.py patch_a5_admin.py patch_b0_agent.py; do
  python3 "scripts/$s" > "$OUT/$s.log" 2>&1 || { echo "FAILED: $s (see $OUT/$s.log)"; exit 1 }
done
node --check src/worker.js
echo "built: $OUT/src/worker.js"
echo "sha256 excluding the AG_BUILD line: $(grep -v 'AG_BUILD = "' src/worker.js | shasum -a 256 | cut -d' ' -f1)"
