#!/bin/zsh
# Read-only D1 query helper for the OIH database (same token source as deploy.sh). Refuses anything
# that is not a single SELECT. Usage: zsh _checks/d1_select.sh "SELECT ... " [json-params]
set -u
SQL="$1"; PARAMS="${2:-[]}"
case "$(echo "$SQL" | tr '[:lower:]' '[:upper:]' | sed 's/^[[:space:]]*//')" in SELECT*) ;; *) echo "read-only: SELECT only"; exit 1;; esac
ACC=bba261f11dc077c63d4f202002ae133a
TOK=$(sed -n 's/^OIH_CF_API_TOKEN=//p' ~/.config/nrgtech/credentials.env | tr -d "\"'" | head -1)  # OIH account token, kept only in credentials.env (2026-12-03)
DBID=$(python3 -c "import json;m=json.load(open('$(dirname "$0")/deploy_metadata.json'));print([b for b in m['bindings'] if b.get('type')=='d1'][0]['id'] if 'id' in [b for b in m['bindings'] if b.get('type')=='d1'][0] else [b for b in m['bindings'] if b.get('type')=='d1'][0]['database_id'])")
python3 -c "import json,sys;print(json.dumps({'sql':sys.argv[1],'params':json.loads(sys.argv[2])}))" "$SQL" "$PARAMS" > /tmp/d1q.json
curl -s -X POST "https://api.cloudflare.com/client/v4/accounts/$ACC/d1/database/$DBID/query" -H "Authorization: Bearer $TOK" -H "content-type: application/json" --data @/tmp/d1q.json | python3 -c "
import sys,json; r=json.load(sys.stdin)
print(json.dumps(r['result'][0]['results'], indent=1) if r.get('success') else json.dumps(r)[:800])"
