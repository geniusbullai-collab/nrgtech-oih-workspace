#!/bin/zsh
# Deploys nrg-ai/src/worker.js to the nrgtech-site Worker using non-secret bindings only
# (KV + D1). Secrets persist server-side and are never resupplied here. Verifies binding count after.
set -e; source "$(dirname "$0")/env.sh"
SRC="$(cd "$(dirname "$0")/.." && pwd)/src"
[[ -f "$SRC/worker.js" ]] || { echo "no $SRC/worker.js"; exit 1 }
[[ -f "$SRC/bindings.live.json" ]] || { echo "run fetch_worker.sh first (needs bindings.live.json)"; exit 1 }
BEFORE=$(python3 -c 'import json,sys;print(len(json.load(open(sys.argv[1]))))' "$SRC/bindings.live.json")
# syntax check via JavaScriptCore (file-based, no ARG_MAX limit)
"$(dirname "$0")/syntax_check.sh" "$SRC/worker.js" | tee /dev/stderr | grep -q 'SYNTAX OK'
python3 - "$SRC/bindings.live.json" "$SRC/metadata.json" <<'PY'
import json,sys
live=json.load(open(sys.argv[1]))
keep=[b for b in live if b.get("type") in ("kv_namespace","d1","plain_text","json","durable_object_namespace","queue","r2_bucket","analytics_engine","service","ai","vectorize","hyperdrive")]
meta={"main_module":"worker.js","compatibility_date":"2024-09-01","bindings":keep}
json.dump(meta,open(sys.argv[2],"w"),indent=1); print("metadata bindings:",[(b.get("name"),b.get("type")) for b in keep])
PY
cf -X PUT "$CF_API/accounts/$CF_ACCOUNT_ID/workers/scripts/$SCRIPT_NAME" \
  -F "metadata=@$SRC/metadata.json;type=application/json" \
  -F "worker.js=@$SRC/worker.js;type=application/javascript+module" \
  | python3 -c 'import sys,json;d=json.load(sys.stdin);print("deploy success:",d.get("success"),"errors:",d.get("errors"))'
AFTER=$(cf "$CF_API/accounts/$CF_ACCOUNT_ID/workers/scripts/$SCRIPT_NAME/settings" | python3 -c 'import sys,json;print(len(json.load(sys.stdin)["result"]["bindings"]))')
echo "bindings before: $BEFORE  after: $AFTER"
[[ "$AFTER" == "$BEFORE" ]] || { echo "!!! BINDING COUNT CHANGED — investigate immediately"; exit 2 }
curl -sS -o /dev/null -w "nrgtech.ca/nrg-ai -> HTTP %{http_code}\n" https://nrgtech.ca/nrg-ai
python3 "$(dirname "$0")/check_live_page.py" https://nrgtech.ca/nrg-ai || { echo "!!! LIVE PAGE SCRIPT BROKEN — fix and redeploy immediately"; exit 3 }
python3 "$(dirname "$0")/check_live_page.py" https://nrgtech.ca/ || { echo "!!! HOME PAGE SCRIPT BROKEN"; exit 3 }
python3 "$(dirname "$0")/selftest_live.py" https://nrgtech.ca || { echo "!!! SUBMIT PATH BROKEN — visitors cannot submit assessments; fix and redeploy immediately"; exit 4 }
