#!/bin/zsh
# Confirms the token is valid and can see the nrgtech-site Worker. Prints no secrets.
set -e; source "$(dirname "$0")/env.sh"
echo "== token status =="; cf "$CF_API/user/tokens/verify" | python3 -c 'import sys,json;d=json.load(sys.stdin);print(d.get("result",{}).get("status"), d.get("errors"))'
echo "== worker scripts visible =="; cf "$CF_API/accounts/$CF_ACCOUNT_ID/workers/scripts" | python3 -c 'import sys,json;d=json.load(sys.stdin);print([s["id"] for s in d.get("result",[])], d.get("errors"))'
echo "== bindings on $SCRIPT_NAME (names/types only) =="; cf "$CF_API/accounts/$CF_ACCOUNT_ID/workers/scripts/$SCRIPT_NAME/settings" | python3 -c 'import sys,json;d=json.load(sys.stdin);b=d.get("result",{}).get("bindings",[]);print(len(b),"bindings:",[(x.get("name"),x.get("type")) for x in b]);print("errors:",d.get("errors"))'
