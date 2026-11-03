#!/bin/zsh
# One-time: creates the hidden journey-test inquiry, client account + session and a test admin session,
# and appends their ids/tokens to ~/.config/nrgtech/credentials.env (never committed). Re-running is a no-op.
set -e; source "$(dirname "$0")/env.sh"
if [[ -n "$NRGTECH_JOURNEY_PROPOSAL_ID" ]]; then echo "fixture already exists: proposal #$NRGTECH_JOURNEY_PROPOSAL_ID"; exit 0; fi
python3 - "$CF_ACCOUNT_ID" "$CF_API_TOKEN" "$CRED_FILE" <<'PY'
import sys,json,urllib.request,datetime,secrets
acct,tok,cred=sys.argv[1:4]; DB="2be650e1-6b61-49ee-9d11-9e2fe4a8e3a7"
def q(sql,params=None):
    req=urllib.request.Request("https://api.cloudflare.com/client/v4/accounts/%s/d1/database/%s/query"%(acct,DB),data=json.dumps({"sql":sql,"params":params or []}).encode(),headers={"Authorization":"Bearer "+tok,"content-type":"application/json"})
    d=json.load(urllib.request.urlopen(req,timeout=60))
    if not d.get("success"): raise SystemExit("D1 error: %s"%d.get("errors"))
    return d["result"][0]
now=datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%S.000Z"); exp="2027-12-31T23:59:59.000Z"
cp={"title":"Journey Test Proposal (automated, do not use)","prepared_for":"Journey Test, NRGTech QA",
 "intro":"<p>Automated test proposal used after every deploy to check the client journey.</p>","understanding_of_needs":"<p>Test only.</p>",
 "recommended_solution":[
  {"category":"Website Design & Development","headline":"Test section A (free)","description":"Test.","deliverables":["Test"],"price_low":0,"price_high":0,"price_basis":"one-time setup","catalog_service_ids":[]},
  {"category":"CRM Build & Automation","headline":"Test section B (free)","description":"Test.","deliverables":["Test"],"price_low":0,"price_high":0,"price_basis":"one-time setup","catalog_service_ids":[]},
  {"category":"Ongoing Support & Maintenance","headline":"Test section C (paid)","description":"Test.","deliverables":["Test"],"price_low":100,"price_high":100,"price_basis":"one-time setup","catalog_service_ids":[]}],
 "timeline":[{"phase":"Test","duration":"Week 1","description":"Test."}],
 "investment_summary":{"setup_low":100,"setup_high":100,"monthly_low":0,"monthly_high":0,"payment_terms":"Test.","notes":None},
 "why_nrgtech":["Test"],"closing":"<p>Test.</p>"}
pj={"contact":{"name":"Journey Test","email":"journey-test@nrgtech.ca","business_type":"solo"},"executive_summary":"Automated journey-test fixture. Hidden from the inbox.","recommended_services":[],"client_proposal":cp}
r=q("INSERT INTO proposals (created_at, contact_name, contact_email, business_name, business_type, needs_summary, transcript, proposal_json, client_access_token, project_stage, proposal_phase) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
    [now,"Journey Test","journey-test@nrgtech.ca","NRGTech QA","solo","Automated journey-test fixture (hidden).","Visitor: test\nNRG AI: test",json.dumps(pj),secrets.token_hex(32),"sent","initial"])
pid=r["meta"]["last_row_id"]
q("INSERT INTO proposal_status (proposal_id, status, updated_at) VALUES (?,?,?) ON CONFLICT(proposal_id) DO UPDATE SET status=excluded.status, updated_at=excluded.updated_at",[pid,"lost",now])
q("INSERT INTO proposal_versions (proposal_id, version_number, proposal_json, revision_notes, created_at) VALUES (?,?,?,?,?)",[pid,1,json.dumps(pj),"Finalize QA pass (initial proposal): fixture",now])
u=q("INSERT INTO client_users (proposal_id, email, password_hash, password_salt, created_at) VALUES (?,?,?,?,?)",[pid,"journey-test@nrgtech.ca",secrets.token_hex(32),secrets.token_hex(16),now])
cuid=u["meta"]["last_row_id"]; ctok=secrets.token_hex(32); atok=secrets.token_hex(32)
q("INSERT INTO client_sessions (token, client_user_id, created_at, expires_at) VALUES (?,?,?,?)",[ctok,cuid,now,exp])
q("INSERT INTO admin_sessions (token, user_id, created_at, expires_at) VALUES (?,?,?,?)",[atok,3,now,exp])
with open(cred,"a") as f: f.write("\n# journey-test fixture (created %s)\nNRGTECH_JOURNEY_PROPOSAL_ID=%d\nNRGTECH_JOURNEY_CLIENT_SESSION=%s\nNRGTECH_JOURNEY_ADMIN_SESSION=%s\n"%(now,pid,ctok,atok))
print("fixture created: proposal #%d, client user %d; tokens saved to credentials file"%(pid,cuid))
PY
