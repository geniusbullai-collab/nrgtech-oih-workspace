#!/bin/zsh
# read-only OIH D1 query helper: oihq.sh "<sql>"
TOK=$(grep -hoE "cfut_[A-Za-z0-9_-]{30,}" ~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/project_admin_crm_panel.md | head -1)
ACC=bba261f11dc077c63d4f202002ae133a; DB=92fd3f53-5457-47d3-9ae7-713587e4d577
python3 - "$1" "$TOK" "$ACC" "$DB" <<'PY'
import sys,json,urllib.request
sql,tok,acc,db=sys.argv[1:5]
req=urllib.request.Request(f"https://api.cloudflare.com/client/v4/accounts/{acc}/d1/database/{db}/query",data=json.dumps({"sql":sql}).encode(),headers={"Authorization":"Bearer "+tok,"content-type":"application/json"})
d=json.load(urllib.request.urlopen(req,timeout=30))
print(json.dumps(d["result"][0]["results"] if d.get("success") else d.get("errors"),indent=1))
PY
