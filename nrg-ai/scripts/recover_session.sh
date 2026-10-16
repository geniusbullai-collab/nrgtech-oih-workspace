#!/bin/zsh
# Recreates a lost NRG AI inquiry from a saved chat session, WITHOUT sending any email.
# Usage: recover_session.sh <session_id>
set -e; source "$(dirname "$0")/env.sh"
SID="$1"; [[ -n "$SID" ]] || { echo "usage: recover_session.sh <session_id>"; exit 1 }
DBID="2be650e1-6b61-49ee-9d11-9e2fe4a8e3a7"
python3 - "$CF_ACCOUNT_ID" "$CF_API_TOKEN" "$DBID" "$SID" <<'PY'
import sys,json,urllib.request,datetime,re
acct,tok,db,sid=sys.argv[1:5]
def q(sql,params=None):
    body=json.dumps({"sql":sql,"params":params or []}).encode()
    req=urllib.request.Request("https://api.cloudflare.com/client/v4/accounts/%s/d1/database/%s/query"%(acct,db),data=body,headers={"Authorization":"Bearer "+tok,"content-type":"application/json"})
    d=json.load(urllib.request.urlopen(req,timeout=60))
    if not d.get("success"): raise SystemExit("D1 error: %s"%d.get("errors"))
    return d["result"][0]
rows=q("SELECT history_json, notes_json, open_questions_json, email, created_at FROM nrg_ai_sessions WHERE session_id=?",[sid])["results"]
if not rows: raise SystemExit("no session with id "+sid)
row=rows[0]
hist=json.loads(row["history_json"] or "[]"); notes=json.loads(row["notes_json"] or "[]"); oqs=json.loads(row["open_questions_json"] or "[]")
if len(hist)<2: raise SystemExit("session has no conversation to recover")
transcript="\n".join(("Visitor: " if m["role"]=="user" else "NRG AI: ")+m["content"] for m in hist)
if notes: transcript+="\n\n[Findings from NRG AI's tools during the conversation]\n- "+"\n- ".join(notes)
dup=q("SELECT id FROM proposals WHERE session_id=?",[sid])["results"]
if dup: raise SystemExit("already recovered as inquiry #%s"%dup[0]["id"])
# best-effort name: prefer the words next to the email address ("Mike Assad - mike@x.ca"), else a "I'm X Y" intro
name=None
for m in hist:
    if m["role"]!="user": continue
    t=m["content"].strip()
    em=re.search(r"[\w.+-]+@[\w-]+\.[\w.-]+",t)
    if em:
        before=re.sub(r"(?i)\b(hi|hello|hey|i'?m|i am|my name is|it'?s|this is|email|is)\b"," ",t[:em.start()])
        words=re.findall(r"[A-Z][a-zA-Z'\-]+",before)
        if 1<=len(words)<=3: name=" ".join(words)
        break
if not name:
    for m in hist:
        if m["role"]!="user": continue
        mm=re.match(r"(?i)^(?:hi|hello|hey)?[,\s]*(?:i'?m|my name is|it'?s|this is)\s+([A-Z][a-zA-Z'\-]+(?:\s+[A-Z][a-zA-Z'\-]+){0,2})\b",m["content"].strip())
        if mm: name=mm.group(1); break
now=datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%S.000Z")
r=q("INSERT INTO proposals (created_at, contact_name, contact_email, needs_summary, transcript, marketing_consent, session_id, open_questions, notes) VALUES (?,?,?,?,?,?,?,?,?)",
    [row["created_at"],name,row["email"],
     "RECOVERED: the visitor completed the NRG AI assessment but the submit step never reached the server. Full transcript below. Click Generate Full Proposal to create the assessment.",
     transcript,0,sid,json.dumps(oqs) if oqs else None,"Recovered from saved session %s on %s UTC. No proposal generated yet; no emails were sent to the visitor."%(sid,now[:16].replace("T"," "))])
pid=r["meta"]["last_row_id"]
q("INSERT INTO proposal_status (proposal_id, status, updated_at) VALUES (?,?,?) ON CONFLICT(proposal_id) DO UPDATE SET status=excluded.status, updated_at=excluded.updated_at",[pid,"new",now])
q("UPDATE nrg_ai_sessions SET status='submitted', proposal_id=?, updated_at=? WHERE session_id=?",[pid,now,sid])
if row["email"]:
    q("INSERT INTO subscribers (email, name, source, status, created_at) VALUES (?,?,?,?,?) ON CONFLICT(email) DO NOTHING",[row["email"],name,"NRG AI inquiry (recovered)","active",now])
print("Recovered inquiry #%d for %s <%s>: %d messages, %d tool findings. Open https://nrgtech.ca/admin/proposals/%d and click Generate Full Proposal."%(pid,name or "unknown name",row["email"],len(hist),len(notes),pid))
PY
