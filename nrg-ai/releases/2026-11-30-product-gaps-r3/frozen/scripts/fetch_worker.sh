#!/bin/zsh
# Downloads the live nrgtech-site Worker source to nrg-ai/src/worker.js and snapshots bindings.
set -e; source "$(dirname "$0")/env.sh"
OUT="$(cd "$(dirname "$0")/.." && pwd)/src"
cf "$CF_API/accounts/$CF_ACCOUNT_ID/workers/scripts/$SCRIPT_NAME/content/v2" -o "$OUT/worker.raw"
# The content endpoint may return multipart; extract the JS module if so.
python3 - "$OUT/worker.raw" "$OUT/worker.js" <<'PY'
import sys,re
raw=open(sys.argv[1],'rb').read()
m=re.match(rb'--([^\r\n]+)\r?\n',raw)
if m:
    boundary=m.group(1); parts=raw.split(b'--'+boundary)
    js=None
    for p in parts:
        if b'javascript' in p.lower() or b'worker.js' in p:
            js=p.split(b'\r\n\r\n',1)[1] if b'\r\n\r\n' in p else p.split(b'\n\n',1)[1]
            break
    if js is None: raise SystemExit("could not find JS part in multipart response")
    open(sys.argv[2],'wb').write(js.rstrip(b'\r\n-'))
else:
    open(sys.argv[2],'wb').write(raw)
print("wrote",sys.argv[2],len(open(sys.argv[2],'rb').read()),"bytes")
PY
cf "$CF_API/accounts/$CF_ACCOUNT_ID/workers/scripts/$SCRIPT_NAME/settings" | python3 -c 'import sys,json;d=json.load(sys.stdin);b=d.get("result",{}).get("bindings",[]);json.dump([{k:v for k,v in x.items() if k!="text"} for x in b],open(sys.argv[1],"w"),indent=1);print(len(b),"bindings snapshotted")' "$OUT/bindings.live.json"
cp "$OUT/worker.js" "$OUT/worker.$(date +%Y%m%d-%H%M%S).backup.js"
