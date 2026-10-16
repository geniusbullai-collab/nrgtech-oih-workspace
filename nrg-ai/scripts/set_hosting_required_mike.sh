#!/bin/zsh
# One-off (2026-10-02): Mike Assad (#15) — hosting is always included and can't be unticked
# (replaces the earlier "locked only when free items are picked" rule). Verifies the item first.
set -e; source "$(dirname "$0")/env.sh"
python3 - "$CF_ACCOUNT_ID" "$CF_API_TOKEN" <<'PY'
import sys,json,urllib.request
acct,tok=sys.argv[1:3]; DB="2be650e1-6b61-49ee-9d11-9e2fe4a8e3a7"
def q(sql,params=None):
    req=urllib.request.Request("https://api.cloudflare.com/client/v4/accounts/%s/d1/database/%s/query"%(acct,DB),data=json.dumps({"sql":sql,"params":params or []}).encode(),headers={"Authorization":"Bearer "+tok,"content-type":"application/json"})
    d=json.load(urllib.request.urlopen(req,timeout=60)); assert d["success"],d; return d["result"][0]["results"]
def apply(p):
    h=p["client_proposal"]["recommended_solution"][6]
    assert h["headline"].startswith("Your Site, Always Online"),("unexpected item 6",h["headline"])
    h["required"]=True; h.pop("locked_when_only",None)
    h["lock_note"]="Managed hosting is required to keep your website live."
    return p
row=q("SELECT proposal_json FROM proposals WHERE id=15")[0]
ver=q("SELECT id,version_number,proposal_json FROM proposal_versions WHERE proposal_id=15 ORDER BY version_number DESC LIMIT 1")[0]
q("UPDATE proposals SET proposal_json=? WHERE id=15",[json.dumps(apply(json.loads(row["proposal_json"])))])
q("UPDATE proposal_versions SET proposal_json=? WHERE id=?",[json.dumps(apply(json.loads(ver["proposal_json"]))),ver["id"]])
h=json.loads(q("SELECT proposal_json FROM proposals WHERE id=15")[0]["proposal_json"])["client_proposal"]["recommended_solution"][6]
print("updated proposal #15 + version",ver["version_number"],"-> hosting:",{k:h.get(k) for k in ("required","locked_when_only","lock_note")})
PY
