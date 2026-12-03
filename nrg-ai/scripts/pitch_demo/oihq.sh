#!/bin/zsh
# read-only OIH D1 query helper: oihq.sh "<sql>"
TOK=$(sed -n 's/^OIH_CF_API_TOKEN=//p' ~/.config/nrgtech/credentials.env | tr -d "\"'" | head -1)  # OIH account token, kept only in credentials.env (2026-12-03)
ACC=bba261f11dc077c63d4f202002ae133a; DB=92fd3f53-5457-47d3-9ae7-713587e4d577
python3 - "$1" "$TOK" "$ACC" "$DB" <<'PY'
import sys,json,urllib.request
sql,tok,acc,db=sys.argv[1:5]
req=urllib.request.Request(f"https://api.cloudflare.com/client/v4/accounts/{acc}/d1/database/{db}/query",data=json.dumps({"sql":sql}).encode(),headers={"Authorization":"Bearer "+tok,"content-type":"application/json"})
d=json.load(urllib.request.urlopen(req,timeout=30))
print(json.dumps(d["result"][0]["results"] if d.get("success") else d.get("errors"),indent=1))
PY
