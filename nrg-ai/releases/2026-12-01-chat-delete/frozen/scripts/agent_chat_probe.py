#!/usr/bin/env python3
"""Scripted conversation with the live NRG Agent app as journey-test@nrgtech.ca (internal test account). Signs in by inserting a
one-time code row, chats, prints replies and card types, then removes the test account's app data. Usage: agent_chat_probe.py [msg ...]"""
import json, sys, os, hashlib, datetime, re, urllib.request, urllib.error, subprocess
HERE = os.path.dirname(os.path.abspath(__file__))
env = dict(os.environ)
for line in open(os.path.expanduser("~/.config/nrgtech/credentials.env")):
    if "=" in line and not line.startswith("#"): k, v = line.strip().split("=", 1); env[k] = v
DBID = "2be650e1-6b61-49ee-9d11-9e2fe4a8e3a7"
def q(sql, params=None):
    req = urllib.request.Request("https://api.cloudflare.com/client/v4/accounts/%s/d1/database/%s/query" % (env["CF_ACCOUNT_ID"], DBID), data=json.dumps({"sql": sql, "params": params or []}).encode(), headers={"Authorization": "Bearer " + env["CF_API_TOKEN"], "content-type": "application/json"})
    d = json.load(urllib.request.urlopen(req, timeout=60)); return d["result"][0]["results"]
A = "https://app.nrgtech.ca"; UA = "Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/128.0 Safari/537.36 nrg-agent-probe"
def call(method, path, body=None, cookie=""):
    req = urllib.request.Request(A + path, data=json.dumps(body).encode() if body is not None else None, method=method, headers={"User-Agent": UA, "Origin": A, "content-type": "application/json", "Cookie": cookie})
    try: r = urllib.request.urlopen(req, timeout=120); return r.status, r.read().decode(), dict(r.headers)
    except urllib.error.HTTPError as e: return e.code, e.read().decode(), dict(e.headers)
em = "journey-test@nrgtech.ca"; code = "975310"
call("GET", "/api/me")
q("INSERT INTO ag_login_codes (email, code_hash, expires_at, created_at) VALUES (?,?,?,?)", [em, hashlib.sha256((em + ":" + code).encode()).hexdigest(), (datetime.datetime.utcnow() + datetime.timedelta(minutes=10)).strftime("%Y-%m-%dT%H:%M:%S.000Z"), datetime.datetime.utcnow().isoformat()])
st, body, hdr = call("POST", "/api/auth/verify", {"email": em, "code": code})
cookie = "ag_session=" + re.search(r"ag_session=([a-f0-9]{64})", hdr.get("Set-Cookie", "")).group(1)
cfg = None
args = sys.argv[1:]
if args and args[0].startswith("--config="): cfg = args.pop(0).split("=", 1)[1]
msgs = args or ["hi"]
uid0 = q("SELECT id FROM ag_users WHERE email = ?", [em])[0]["id"]
totals = {"cost": 0.0, "input": 0, "output": 0, "cacheRead": 0, "cacheWrite": 0, "secs": 0.0}
for m in msgs:
    last = (q("SELECT COALESCE(MAX(id),0) AS m FROM ag_events WHERE user_id = ? AND type = 'chat_usage'", [uid0]) or [{"m": 0}])[0]["m"]
    import time as _t; t0 = _t.time()
    payload = {"better": True} if m == "!better" else {"message": m}
    if cfg: payload["eval_config"] = cfg
    st, body, _ = call("POST", "/api/chat", payload, cookie)
    secs = _t.time() - t0
    d = json.loads(body)
    ev = q("SELECT detail FROM ag_events WHERE user_id = ? AND type = 'chat_usage' AND id > ? ORDER BY id DESC LIMIT 1", [uid0, last])
    if ev:
        u = json.loads(ev[0]["detail"]); totals["secs"] += secs
        for k in ("input", "output", "cacheRead", "cacheWrite"): totals[k] += u.get(k) or 0
        totals["cost"] += u.get("cost_usd") or 0
        print("   [usage %s%s] in %s out %s cacheR %s cacheW %s rounds %s tools %s cost $%.5f %.1fs" % (u.get("config"), (" routed=" + u["routed"]) if u.get("routed") else "", u.get("input"), u.get("output"), u.get("cacheRead"), u.get("cacheWrite"), u.get("rounds"), ",".join(u.get("tools") or []), u.get("cost_usd") or 0, secs))
    print("\nYOU: " + m)
    print("AGENT (%d): %s" % (st, d.get("reply") or d.get("error")))
    for c in d.get("cards", []):
        detail = c.get("task", {}).get("title") if c["type"] == "task" else c.get("client", {}).get("name") if c["type"] == "client" else c.get("title") or c.get("channel") or c.get("text", "")[:60]
        print("   [card %s] %s" % (c["type"], json.dumps(detail, ensure_ascii=False) if not isinstance(detail, str) else detail))
        if c["type"] == "calc": print("      " + "; ".join("%s %s" % (r[0], r[1]) for r in c["rows"]))
        if c["type"] == "draft": print("      " + c["body"].replace("\n", " ")[:220])
st, body, _ = call("GET", "/api/today", None, cookie); t = json.loads(body); print("\nTODAY:", t.get("summary"), "| tasks today", len(t.get("today", [])), "| upcoming", len(t.get("upcoming", [])))
print("\nTOTAL %s: %d turns, cost $%.4f (avg $%.5f/turn), input %d, output %d, cacheRead %d, cacheWrite %d, avg %.1fs/turn" % (cfg or "live", len(msgs), totals["cost"], totals["cost"] / max(1, len(msgs)), totals["input"], totals["output"], totals["cacheRead"], totals["cacheWrite"], totals["secs"] / max(1, len(msgs))))
call("POST", "/api/auth/logout", {}, cookie)
uid = q("SELECT id FROM ag_users WHERE email = ?", [em])[0]["id"]
for tbl in ("ag_messages", "ag_tasks", "ag_clients", "ag_notes", "ag_memory", "ag_sessions"):
    q("DELETE FROM %s WHERE user_id = ?" % tbl, [uid])
print("test account app data cleared")
