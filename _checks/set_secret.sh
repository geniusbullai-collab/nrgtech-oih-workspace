#!/bin/zsh
# Adds or updates ONE secret on the oih-ai-search Worker through Cloudflare's single-secret endpoint (touches nothing else).
# Usage: zsh _checks/set_secret.sh NAME VALUE   — run BEFORE _checks/deploy.sh when a new secret is added (its binding count check expects it).
set -e
ACC=bba261f11dc077c63d4f202002ae133a
TOK=$(grep -hoE "cfut_[A-Za-z0-9_-]{30,}" ~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/project_admin_crm_panel.md | head -1)
NAME="$1"; VALUE="$2"; [[ -n "$NAME" && -n "$VALUE" ]] || { echo "usage: set_secret.sh NAME VALUE"; exit 1 }
BODY=$(python3 -c 'import json,sys;print(json.dumps({"name":sys.argv[1],"text":sys.argv[2],"type":"secret_text"}))' "$NAME" "$VALUE")
curl -s -X PUT "https://api.cloudflare.com/client/v4/accounts/$ACC/workers/scripts/oih-ai-search/secrets" -H "Authorization: Bearer $TOK" -H "content-type: application/json" --data "$BODY" | python3 -c 'import sys,json;d=json.load(sys.stdin);print("secret set:",d.get("success"),"name:",(d.get("result") or {}).get("name"),"errors:",d.get("errors"))'
curl -s -H "Authorization: Bearer $TOK" "https://api.cloudflare.com/client/v4/accounts/$ACC/workers/scripts/oih-ai-search/settings" | python3 -c 'import sys,json;print("live bindings now:",len(json.load(sys.stdin)["result"]["bindings"]))'
