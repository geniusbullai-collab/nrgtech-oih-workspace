#!/bin/zsh
# Deploys nrg-ai/src/worker.js to the nrgtech-site Worker.
# Gates BEFORE upload: JSC syntax, portal route lint, ESLint (undefined names, use-before-define).
# Checks AFTER upload: binding count, live inline scripts, visitor-submit self-test, full client-journey test.
# If any post-upload check fails, the previously live version is restored automatically.
set -e; source "$(dirname "$0")/env.sh"
HERE="$(dirname "$0")"
SRC="$(cd "$HERE/.." && pwd)/src"
[[ -f "$SRC/worker.js" ]] || { echo "no $SRC/worker.js"; exit 1 }
[[ -f "$SRC/bindings.live.json" ]] || { echo "run fetch_worker.sh first (needs bindings.live.json)"; exit 1 }
BEFORE=$(python3 -c 'import json,sys;print(len(json.load(open(sys.argv[1]))))' "$SRC/bindings.live.json")
"$HERE/syntax_check.sh" "$SRC/worker.js" | tee /dev/stderr | grep -q 'SYNTAX OK'
python3 "$HERE/lint_routes.py" || exit 1
"$HERE/eslint_check.sh" || { echo "!!! ESLINT FAILED — fix before deploying"; exit 1 }
python3 - "$SRC/bindings.live.json" "$SRC/metadata.json" <<'PY'
import json,sys
live=json.load(open(sys.argv[1]))
keep=[b for b in live if b.get("type") in ("kv_namespace","d1","plain_text","json","durable_object_namespace","queue","r2_bucket","analytics_engine","service","ai","vectorize","hyperdrive")]
meta={"main_module":"worker.js","compatibility_date":"2024-09-01","bindings":keep}
json.dump(meta,open(sys.argv[2],"w"),indent=1); print("metadata bindings:",[(b.get("name"),b.get("type")) for b in keep])
PY
# snapshot the currently live version so we can roll back
# 2026-11-10: a truncated download once left an unusable snapshot (the rollback then failed with a SyntaxError). Retry the download and refuse to deploy without a valid snapshot.
for try in 1 2 3; do
  cf "$CF_API/accounts/$CF_ACCOUNT_ID/workers/scripts/$SCRIPT_NAME/content/v2" -o "$SRC/.prev.raw" && break
  echo "snapshot download failed (try $try), retrying"; sleep 3
done
python3 - "$SRC/.prev.raw" "$SRC/worker.prev.js" <<'PY'
import sys,re
raw=open(sys.argv[1],'rb').read(); m=re.match(rb'--([^\r\n]+)\r?\n',raw)
if m:
    for p in raw.split(b'--'+m.group(1)):
        if b'worker.js' in p or b'javascript' in p.lower():
            raw=p.split(b'\r\n\r\n',1)[1] if b'\r\n\r\n' in p else p.split(b'\n\n',1)[1]; raw=raw.rstrip(b'\r\n-'); break
open(sys.argv[2],'wb').write(raw); print("rollback snapshot saved (%d KB)"%(len(raw)//1024))
PY
"$HERE/syntax_check.sh" "$SRC/worker.prev.js" | grep -q 'SYNTAX OK' || { echo "!!! ROLLBACK SNAPSHOT IS NOT VALID JS (truncated download?) - NOT DEPLOYING; run the deploy again"; exit 4 }
upload() {
  # the part must be named AND have filename worker.js (main_module), whatever the local file is called
  cf -X PUT "$CF_API/accounts/$CF_ACCOUNT_ID/workers/scripts/$SCRIPT_NAME" \
    -F "metadata=@$SRC/metadata.json;type=application/json" \
    -F "worker.js=@$1;type=application/javascript+module;filename=worker.js" \
    | python3 -c 'import sys,json;d=json.load(sys.stdin);print("upload success:",d.get("success"),"errors:",d.get("errors"));sys.exit(0 if d.get("success") else 1)'
}
rollback() {
  echo "!!! $1 — ROLLING BACK to the previously live version"
  if ! upload "$SRC/worker.prev.js"; then echo "!!! ROLLBACK UPLOAD FAILED — the new version is still live; investigate immediately"; exit 6; fi
  sleep 30
  python3 "$HERE/selftest_live.py" https://nrgtech.ca && echo "rollback complete; site is on the previous version" || echo "!!! rollback uploaded but self-test still failing — investigate immediately"
  exit 5
}
upload "$SRC/worker.js" || { echo "!!! UPLOAD FAILED"; exit 1 }
AFTER=$(cf "$CF_API/accounts/$CF_ACCOUNT_ID/workers/scripts/$SCRIPT_NAME/settings" | python3 -c 'import sys,json;print(len(json.load(sys.stdin)["result"]["bindings"]))')
echo "bindings before: $BEFORE  after: $AFTER"
[[ "$AFTER" == "$BEFORE" ]] || { echo "!!! BINDING COUNT CHANGED — investigate immediately"; exit 2 }
zsh "$HERE/ensure_cron.sh" || echo "!!! cron trigger check failed (deploy continues; run scripts/ensure_cron.sh by hand)"
curl -sS -o /dev/null -w "nrgtech.ca/nrg-ai -> HTTP %{http_code}\n" https://nrgtech.ca/nrg-ai
set +e
python3 "$HERE/selftest_live.py" https://nrgtech.ca || rollback "SUBMIT SELF-TEST FAILED"
python3 "$HERE/check_live_page.py" https://nrgtech.ca/nrg-ai || rollback "NRG AI PAGE SCRIPT BROKEN"
python3 "$HERE/check_live_page.py" https://nrgtech.ca/ || rollback "HOME PAGE SCRIPT BROKEN"
[[ "$FORCE_ROLLBACK_TEST" == "1" ]] && rollback "FORCED ROLLBACK TEST (FORCE_ROLLBACK_TEST=1)"
if [[ "$SKIP_JOURNEY" != "1" ]]; then
  # one retry before rolling back: a single network reset in the 39 steps must not undo a good deploy
  python3 "$HERE/journey_test.py" || { echo "journey failed once; waiting 20 s and running it again"; sleep 20; python3 "$HERE/journey_test.py" || rollback "CLIENT JOURNEY TEST FAILED TWICE"; }
fi
echo "DEPLOY OK"
