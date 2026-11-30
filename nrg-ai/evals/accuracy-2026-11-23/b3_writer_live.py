#!/usr/bin/env python3
"""B3 eval (2026-11-23): does the document writer fill listing facts instead of [confirm] when it is given them?
Runs the LIVE writer (Sonnet 5.5 via /api/documents/create, thinking between_tools as deployed) as the internal test account
journey-test@nrgtech.ca, on SYNTHETIC listings (no real client, no real listing). Three arms:
  A  brief only (what the chat model sends today: addresses + the ask, no facts)          -> reproduces Narges's all-[confirm] PDF
  B  brief + facts.listings JSON (what the new plumbing passes)                           -> facts must appear, no [confirm] on them
  C  B + the proposed AG_DOC_SYSTEM facts rule pasted in the brief (live system prompt unchanged) -> also checks n/a / column rules
Output: HTML documents are fetched, scored and deleted; results go to b3_results.json. Signs in like scripts/agent_chat_probe.py
(one-time code row in live D1), never prints the cookie or tokens. Usage: python3 b3_writer_live.py [runs_per_arm_B_C]"""
import json, sys, os, re, hashlib, datetime, time, html, urllib.request, urllib.error
env = {}
for line in open(os.path.expanduser("~/.config/nrgtech/credentials.env")):
    line = line.strip()
    if "=" in line and not line.startswith("#"): k, v = line.split("=", 1); env[k.strip()] = v.strip()
DBID = "2be650e1-6b61-49ee-9d11-9e2fe4a8e3a7"
def q(sql, params=None):
    req = urllib.request.Request("https://api.cloudflare.com/client/v4/accounts/%s/d1/database/%s/query" % (env["CF_ACCOUNT_ID"], DBID), data=json.dumps({"sql": sql, "params": params or []}).encode(), headers={"Authorization": "Bearer " + env["CF_API_TOKEN"], "content-type": "application/json"})
    return json.load(urllib.request.urlopen(req, timeout=60))["result"][0]["results"]
A = "https://app.nrgtech.ca"; UA = "Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/128.0 Safari/537.36 nrg-agent-eval"
def call(method, path, body=None, cookie="", raw=False):
    req = urllib.request.Request(A + path, data=json.dumps(body).encode() if body is not None else None, method=method, headers={"User-Agent": UA, "Origin": A, "content-type": "application/json", "Cookie": cookie})
    try: r = urllib.request.urlopen(req, timeout=180); b = r.read(); return r.status, (b if raw else b.decode()), dict(r.headers)
    except urllib.error.HTTPError as e: return e.code, e.read().decode(), dict(e.headers)

# Synthetic listings, shaped exactly like agListingSimple() output (the feed carries no sqft on this board: sqft null)
LISTINGS = [
    {"mls": "X9900101", "address": "18 Juniper Ridge", "city": "Kanata", "area": "9004 - Kanata - Bridlewood", "status": "Active", "price": 724900, "beds": 3, "baths": 2.5, "sqft": None, "type": "Detached", "dom": 6, "listed": "2026-11-17"},
    {"mls": "X9900102", "address": "42 Fernbrook Way", "city": "Kanata", "area": "9007 - Kanata - Kanata Lakes", "status": "Active", "price": 649000, "beds": 3, "baths": 2.5, "sqft": None, "type": "Att/Row/Townhouse", "dom": 14, "listed": "2026-11-09"},
    {"mls": "X9900103", "address": "7 Larkspur Private", "city": "Kanata", "area": "9004 - Kanata - Bridlewood", "status": "Active", "price": 529900, "beds": 2, "baths": 1.5, "sqft": None, "type": "Condo Townhouse", "dom": 21, "listed": "2026-11-02"}
]
ASK = "Comparison of three homes for a buyer client: 18 Juniper Ridge, 42 Fernbrook Way and 7 Larkspur Private, all in Kanata. Side-by-side table (price, beds, baths, type, days on market, MLS number), a short paragraph on each, and which suits a young family best."
RULE = ("FACTS RULE: facts.listings are MLS listings from the agent's feed. Those values are authoritative: copy them exactly and never write a placeholder for list price, sold price, bedrooms, bathrooms, property type, MLS number, area/district or days on market of a home in facts.listings. "
        "In a comparison table, leave out a column that no listing has a value for, and write n/a in a cell when only some listings lack the value. Use [confirm: ...] only for a fact the document needs that is in neither facts.listings nor the brief.")
ARMS = {"A": ASK, "B": ASK + "\n\nfacts.listings = " + json.dumps(LISTINGS), "C": ASK + "\n\nfacts.listings = " + json.dumps(LISTINGS) + "\n\n" + RULE}
FIELDS = [("price", lambda l: "{:,}".format(l["price"])), ("mls", lambda l: l["mls"]), ("type", lambda l: l["type"]), ("dom", lambda l: str(l["dom"]))]

def score(text):
    t = html.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"<(style|script)[^>]*>.*?</\1>", " ", text, flags=re.S | re.I))); t = re.sub(r"\s+", " ", t)
    confirms = re.findall(r"\[confirm[^\]]*\]", t, flags=re.I)
    hits = {f: sum(1 for l in LISTINGS if g(l) in t) for f, g in FIELDS}
    bad_confirms = [c for c in confirms if re.search(r"price|bed|bath|type|mls|days|dom|list", c, flags=re.I)]
    sqft_col = bool(re.search(r"sq\.? ?ft|square f", t, flags=re.I))
    return {"confirm_total": len(confirms), "confirm_on_supplied_fields": len(bad_confirms), "confirm_samples": confirms[:6], "facts_found_of_3": hits, "mentions_sqft": sqft_col, "chars": len(t)}

em = "journey-test@nrgtech.ca"; code = str(400000 + int(time.time()) % 99999)
q("INSERT INTO ag_login_codes (email, code_hash, expires_at, created_at) VALUES (?,?,?,?)", [em, hashlib.sha256((em + ":" + code).encode()).hexdigest(), (datetime.datetime.utcnow() + datetime.timedelta(minutes=10)).strftime("%Y-%m-%dT%H:%M:%S.000Z"), datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%S.000Z")])
st, body, hdr = call("POST", "/api/auth/verify", {"email": em, "code": code})
m = re.search(r"ag_session=([a-f0-9]{64})", hdr.get("Set-Cookie", "") or hdr.get("set-cookie", ""))
if not m: print("sign-in failed", st, body[:200]); sys.exit(1)
cookie = "ag_session=" + m.group(1)
uid = q("SELECT id FROM ag_users WHERE email = ?", [em])[0]["id"]
runs = int(sys.argv[1]) if len(sys.argv) > 1 else 2
plan = [("A", 1)] + [("B", i + 1) for i in range(runs)] + [("C", i + 1) for i in range(runs)]
results, made = [], []
try:
    for arm, n in plan:
        last = (q("SELECT COALESCE(MAX(id),0) AS m FROM ag_events WHERE user_id = ? AND type = 'job_usage'", [uid]) or [{"m": 0}])[0]["m"]
        t0 = time.time()
        st, body, _ = call("POST", "/api/documents/create", {"title": "Three-home comparison (eval " + arm + str(n) + ")", "kind": "report", "format": "html", "length": "short", "brief": ARMS[arm]}, cookie=cookie)
        secs = round(time.time() - t0, 1)
        d = json.loads(body)
        if not d.get("ok"): results.append({"arm": arm, "run": n, "error": d.get("error"), "secs": secs}); print(arm, n, "ERROR", d.get("error")); continue
        did = d["doc"]["id"]; made.append(did)
        st2, page, _ = call("GET", "/api/documents/%d/file" % did, cookie=cookie)
        s = score(page)
        use = q("SELECT detail FROM ag_events WHERE user_id = ? AND id > ? AND type = 'job_usage' ORDER BY id DESC LIMIT 1", [uid, last])
        s.update({"arm": arm, "run": n, "secs": secs, "doc_id": did, "usage": use[0]["detail"] if use else None})
        plain = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"<(style|script)[^>]*>.*?</\1>", " ", page, flags=re.S | re.I))))
        open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "b3_doc_%s%d.txt" % (arm, n)), "w").write(plain)
        results.append(s); print(json.dumps(s))
finally:
    for did in made: call("POST", "/api/documents/%d/delete" % did, {}, cookie=cookie)
    call("POST", "/api/auth/logout", {}, cookie)
    left = q("SELECT COUNT(*) AS n FROM ag_documents WHERE user_id = ? AND title LIKE 'Three-home comparison (eval%'", [uid])[0]["n"]
    print("cleanup: deleted %d eval documents, %d left" % (len(made), left))
json.dump({"run_at": datetime.datetime.utcnow().isoformat() + "Z", "listings": LISTINGS, "arms": ARMS, "results": results}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "b3_results.json"), "w"), indent=1)
