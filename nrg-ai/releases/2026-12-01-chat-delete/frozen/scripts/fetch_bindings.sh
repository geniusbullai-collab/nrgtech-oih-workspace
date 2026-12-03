#!/bin/zsh
# Refreshes src/bindings.live.json from the Worker's settings (names + types only, never secret values).
# Run this after adding a secret with set_secret.sh and BEFORE deploy_worker.sh, which compares binding counts.
# Unlike fetch_worker.sh it does NOT touch worker.js, so it is safe with local changes.
set -e; source "$(dirname "$0")/env.sh"
OUT="$(cd "$(dirname "$0")/.." && pwd)/src"
cf "$CF_API/accounts/$CF_ACCOUNT_ID/workers/scripts/$SCRIPT_NAME/settings" | python3 -c 'import sys,json;d=json.load(sys.stdin);b=d.get("result",{}).get("bindings",[]);json.dump([{k:v for k,v in x.items() if k!="text"} for x in b],open(sys.argv[1],"w"),indent=1);print(len(b),"bindings snapshotted:",", ".join(sorted(x["name"] for x in b)))' "$OUT/bindings.live.json"
