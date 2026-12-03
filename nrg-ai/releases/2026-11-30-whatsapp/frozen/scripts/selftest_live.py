#!/usr/bin/env python3
"""Post-deploy functional self-test of the visitor submit path. No side effects (no DB write, no AI call, no email)."""
import json, sys, urllib.request
base = sys.argv[1] if len(sys.argv) > 1 else "https://nrgtech.ca"
body = {"selfTest": True, "sessionId": "selftest00000001", "history": [{"role": "assistant", "content": "Hi"}, {"role": "user", "content": "Self test"}], "openQuestions": ["q"], "notes": ["n"]}
req = urllib.request.Request(base + "/api/nrg-ai/finalize", data=json.dumps(body).encode(), headers={"content-type": "application/json", "User-Agent": "Mozilla/5.0 Chrome/128.0 nrg-ai-selftest", "Origin": base, "Referer": base + "/nrg-ai"})
import time
d = None; last = None
for attempt in range(8):   # edge propagation after a deploy can take up to about a minute
    try:
        with urllib.request.urlopen(req, timeout=40) as r:
            d = json.loads(r.read().decode())
        if d.get("ok") and d.get("selfTest"): break
    except Exception as e:
        last = e
    time.sleep(10)
if not d:
    print("submit self-test FAILED:", last); sys.exit(1)
ok = d.get("ok") and d.get("selfTest") and d.get("messages") == 2 and d.get("dbBound")
print("submit self-test:", "PASS" if ok else "FAIL", d)
sys.exit(0 if ok else 1)
