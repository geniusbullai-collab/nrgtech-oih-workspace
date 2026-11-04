#!/bin/zsh
# Deploys worker.js to the oih-ai-search Worker ONLY if _checks/smoke.cjs passes, then verifies the
# live bindings (expect 40: 38 secrets + KV + D1; NRG_AGENT_LEAD_KEY added 2026-11-04) and that the live script is byte-identical.
set -u
ROOT="/Users/roozbeh/NRGTech Website-Code-Claude"; C="$ROOT/_checks"
ACC=bba261f11dc077c63d4f202002ae133a
node "$C/smoke.cjs" "$ROOT/worker.js" || { echo "SMOKE FAILED — not deploying"; exit 1; }
[ -f "$C/SMOKE_OK" ] || { echo "no SMOKE_OK — not deploying"; exit 1; }
TOK=$(grep -hoE "cfut_[A-Za-z0-9_-]{30,}" ~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/project_admin_crm_panel.md | head -1)
OUT=$(mktemp)
code=$(curl -s -o "$OUT" -w "%{http_code}" -X PUT "https://api.cloudflare.com/client/v4/accounts/$ACC/workers/scripts/oih-ai-search" -H "Authorization: Bearer $TOK" -F "metadata=@$C/deploy_metadata.json;type=application/json" -F "worker.js=@$ROOT/worker.js;type=application/javascript+module")
echo "deploy HTTP $code success=$(python3 -c "import json;print(json.load(open('$OUT')).get('success'))")"
[ "$code" = "200" ] || { cat "$OUT" | head -c 600; exit 1; }
curl -s -H "Authorization: Bearer $TOK" "https://api.cloudflare.com/client/v4/accounts/$ACC/workers/scripts/oih-ai-search/settings" | python3 -c "import sys,json; b=(json.load(sys.stdin).get('result') or {}).get('bindings') or []; print('live bindings:', len(b)); sys.exit(0 if len(b)==40 else 1)" || { echo "BINDINGS CHANGED — investigate"; exit 1; }
for i in {1..30}; do
  curl -s -H "Authorization: Bearer $TOK" "https://api.cloudflare.com/client/v4/accounts/$ACC/workers/scripts/oih-ai-search/content/v2" -o "$OUT"
  if python3 - "$OUT" "$ROOT/worker.js" <<'PY'
import sys,hashlib
b=open(sys.argv[1],'rb').read(); bd=b.split(b'\r\n',1)[0]
for p in b.split(bd):
    if b'filename="worker.js"' in p: b=p.split(b'\r\n\r\n',1)[1].rsplit(b'\r\n',1)[0]; break
l=open(sys.argv[2],'rb').read(); h=lambda x: hashlib.sha256(x).hexdigest()[:16]
print('live', h(b), '| local', h(l), '| MATCH', h(b)==h(l)); sys.exit(0 if h(b)==h(l) else 1)
PY
  then break; fi; sleep 4
done
rm -f "$OUT"
