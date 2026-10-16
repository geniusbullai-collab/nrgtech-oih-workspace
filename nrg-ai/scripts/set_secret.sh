#!/bin/zsh
# Usage: set_secret.sh NAME VALUE   (or NAME @ENVVAR to read the value from the credentials file)
# Uses Cloudflare's single-secret endpoint: adds/updates ONE secret, touches nothing else.
set -e; source "$(dirname "$0")/env.sh"
NAME="$1"; VALUE="$2"
[[ -n "$NAME" && -n "$VALUE" ]] || { echo "usage: set_secret.sh NAME VALUE|@ENVVAR"; exit 1 }
if [[ "$VALUE" == @* ]]; then VALUE="${(P)${VALUE#@}}"; [[ -n "$VALUE" ]] || { echo "env var ${2#@} not set in credentials file"; exit 1 } fi
BEFORE=$(cf "$CF_API/accounts/$CF_ACCOUNT_ID/workers/scripts/$SCRIPT_NAME/settings" | python3 -c 'import sys,json;print(len(json.load(sys.stdin)["result"]["bindings"]))')
python3 -c 'import json,sys;print(json.dumps({"name":sys.argv[1],"text":sys.argv[2],"type":"secret_text"}))' "$NAME" "$VALUE" > /tmp/.nrg_secret_body.json
cf -X PUT "$CF_API/accounts/$CF_ACCOUNT_ID/workers/scripts/$SCRIPT_NAME/secrets" -H "content-type: application/json" --data @/tmp/.nrg_secret_body.json | python3 -c 'import sys,json;d=json.load(sys.stdin);print("secret set:",d.get("success"),"name:",(d.get("result") or {}).get("name"),"errors:",d.get("errors"))'
rm -f /tmp/.nrg_secret_body.json
AFTER=$(cf "$CF_API/accounts/$CF_ACCOUNT_ID/workers/scripts/$SCRIPT_NAME/settings" | python3 -c 'import sys,json;print(len(json.load(sys.stdin)["result"]["bindings"]))')
echo "bindings before: $BEFORE  after: $AFTER"
