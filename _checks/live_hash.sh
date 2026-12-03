#!/bin/zsh
# Read-only: compares the live oih-ai-search script with local worker.js (same check deploy.sh runs after a deploy).
set -u
ROOT="/Users/roozbeh/NRGTech Website-Code-Claude"; ACC=bba261f11dc077c63d4f202002ae133a
TOK=$(sed -n 's/^OIH_CF_API_TOKEN=//p' ~/.config/nrgtech/credentials.env | tr -d "\"'" | head -1)  # OIH account token, kept only in credentials.env (2026-12-03)
OUT=$(mktemp)
curl -s -H "Authorization: Bearer $TOK" "https://api.cloudflare.com/client/v4/accounts/$ACC/workers/scripts/oih-ai-search/content/v2" -o "$OUT"
python3 - "$OUT" "$ROOT/worker.js" <<'PY'
import sys,hashlib
b=open(sys.argv[1],'rb').read(); bd=b.split(b'\r\n',1)[0]
for p in b.split(bd):
    if b'filename="worker.js"' in p: b=p.split(b'\r\n\r\n',1)[1].rsplit(b'\r\n',1)[0]; break
l=open(sys.argv[2],'rb').read(); h=lambda x: hashlib.sha256(x).hexdigest()[:16]
print('live', h(b), '| local', h(l), '| MATCH', h(b)==h(l))
print('live has emailSignatureHtml:', b.count(b'emailSignatureHtml('), '| live has Welcome Home Gift:', b.count(b'Welcome Home Gift'))
PY
rm -f "$OUT"
