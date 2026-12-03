#!/usr/bin/env python3
"""Run a scripted visitor conversation against the NRG AI chat endpoint and print the exchange.
Never calls /finalize (no DB rows, no emails). Usage:
  python3 chat_probe.py [base_url] [script_name]
Scripts live in nrg-ai/evals/*.json as {"name":..., "turns":[...visitor messages...], "seed": {segment/tierId/customServiceIds}}"""
import json, sys, time, urllib.request, os, uuid
base = sys.argv[1] if len(sys.argv) > 1 else "https://nrgtech.ca"
name = sys.argv[2] if len(sys.argv) > 2 else "solo_kvcore_unhappy"
here = os.path.dirname(os.path.abspath(__file__))
script = json.load(open(os.path.join(here, "..", "evals", name + ".json")))
sid = uuid.uuid4().hex
history = []
def post(path, body):
    req = urllib.request.Request(base + path, data=json.dumps(body).encode(), headers={"content-type": "application/json", "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Safari/537.36 nrg-ai-probe", "Origin": base, "Referer": base + "/nrg-ai"})
    t = time.time()
    with urllib.request.urlopen(req, timeout=90) as r:
        return json.loads(r.read().decode()), time.time() - t
seed = script.get("seed", {})
body = {"history": [], "sessionId": sid}
body.update(seed)
data, dt = post("/api/nrg-ai/chat", body)
print("NRG AI (%.1fs): %s" % (dt, data.get("reply")))
if data.get("options"): print("   [options:%s] %s" % (data["options"]["type"], " | ".join(data["options"]["choices"])))
history.append({"role": "assistant", "content": data["reply"]})
open_qs = list(data.get("openQuestions") or [])
for turn in script["turns"]:
    if data.get("done"):
        print("-- model signalled PROPOSAL_READY before the script ended --"); break
    print("\nVisitor: " + turn)
    history.append({"role": "user", "content": turn})
    data, dt = post("/api/nrg-ai/chat", {"history": history, "sessionId": sid})
    print("NRG AI (%.1fs): %s" % (dt, data.get("reply")))
    if data.get("options"): print("   [options:%s] %s" % (data["options"]["type"], " | ".join(data["options"]["choices"])))
    if data.get("openQuestions"): print("   [open questions flagged] " + " || ".join(data["openQuestions"])); open_qs += data["openQuestions"]
    history.append({"role": "assistant", "content": data["reply"]})
print("\n== turns: %d  done: %s  open questions: %d ==" % (len(history) // 2, data.get("done"), len(open_qs)))
if script.get("summary", True) and data.get("done"):
    s, dt = post("/api/nrg-ai/summary", {"history": history, "sessionId": sid})
    print("SUMMARY (%.1fs): %s" % (dt, json.dumps(s.get("summary"), ensure_ascii=False, indent=1)))
json.dump({"session": sid, "history": history, "open_questions": open_qs}, open(os.path.join(here, "..", "evals", "last_run_" + name + ".json"), "w"), indent=1, ensure_ascii=False)
