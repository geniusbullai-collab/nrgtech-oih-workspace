#!/bin/zsh
# One-off (2026-10-02): add portal selection rules to Mike Assad's (#15) current proposal + its
# latest version row, matching what his sent proposal promises. Verifies headlines before writing.
set -e; source "$(dirname "$0")/env.sh"
python3 - "$CF_ACCOUNT_ID" "$CF_API_TOKEN" <<'PY'
import sys,json,urllib.request
acct,tok=sys.argv[1:3]; DB="2be650e1-6b61-49ee-9d11-9e2fe4a8e3a7"
def q(sql,params=None):
    req=urllib.request.Request("https://api.cloudflare.com/client/v4/accounts/%s/d1/database/%s/query"%(acct,DB),data=json.dumps({"sql":sql,"params":params or []}).encode(),headers={"Authorization":"Bearer "+tok,"content-type":"application/json"})
    d=json.load(urllib.request.urlopen(req,timeout=60)); assert d["success"],d; return d["result"][0]["results"]
EXPECT={0:"A Website That's Finally Yours",1:"Ottawa-Focused Listing Search",2:"Replace the Spreadsheet",3:"Automatic Follow-Up",4:"Make It Easy to Book",5:"Lead Capture Done the Right Way",6:"Your Site, Always Online",7:"Choose Exactly What"}
def apply(p):
    rs=p["client_proposal"]["recommended_solution"]
    assert len(rs)==8, "expected 8 line items, found %d" % len(rs)
    for i,h in EXPECT.items(): assert rs[i]["headline"].startswith(h),("line item mismatch",i,rs[i]["headline"])
    rs[3]["requires"]=[2]; rs[5]["requires"]=[2]
    rs[6]["locked_when_only"]=[0,1,4]; rs[6]["lock_note"]="Managed hosting is required to keep your website live."
    rs[7]["selectable"]=False
    return p
row=q("SELECT proposal_json FROM proposals WHERE id=15")[0]
p=apply(json.loads(row["proposal_json"]))
ver=q("SELECT id,version_number,proposal_json FROM proposal_versions WHERE proposal_id=15 ORDER BY version_number DESC LIMIT 1")[0]
v=apply(json.loads(ver["proposal_json"]))
q("UPDATE proposals SET proposal_json=? WHERE id=15",[json.dumps(p)])
q("UPDATE proposal_versions SET proposal_json=? WHERE id=?",[json.dumps(v),ver["id"]])
chk=json.loads(q("SELECT proposal_json FROM proposals WHERE id=15")[0]["proposal_json"])["client_proposal"]["recommended_solution"]
print("updated proposal #15 + version",ver["version_number"],"->",[(i,{k:r[k] for k in ("requires","locked_when_only","selectable") if k in r}) for i,r in enumerate(chk) if any(k in r for k in ("requires","locked_when_only","selectable"))])
PY
