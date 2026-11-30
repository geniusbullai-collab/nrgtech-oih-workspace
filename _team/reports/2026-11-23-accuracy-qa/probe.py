#!/usr/bin/env python3
# QA read-only probe of tenant 1's feed via the live admin route (same as nrg-ai/scripts/feed_probe.py). Never prints the cookie.
import json, os, sys, urllib.request, urllib.error, time
C = {}
for line in open(os.path.expanduser("~/.config/nrgtech/credentials.env")):
    line = line.strip()
    if line and not line.startswith("#") and "=" in line: k, v = line.split("=", 1); C[k.strip()] = v.strip()
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/128.0 Safari/537.36 nrg-qa-probe"
def get(qs):
    req = urllib.request.Request("https://nrgtech.ca/api/admin/agent/tenants/1/feed/test?" + qs, headers={"User-Agent": UA, "Cookie": "nrg_admin_session=" + C["NRGTECH_JOURNEY_ADMIN_SESSION"]})
    try: return json.load(urllib.request.urlopen(req, timeout=90))
    except urllib.error.HTTPError as e: return {"ok": False, "error": "HTTP %d %s" % (e.code, e.read()[:200])}
for qs in sys.argv[1:]:
    d = get(qs)
    if not d.get("ok"): print("%-45s FAIL %s" % (qs, d.get("error"))); continue
    print("%-45s total=%s%s area=%r ms=%s query=%s" % (qs, d["total"], "+" if d.get("truncated") else "", d.get("area"), d.get("ms"), json.dumps(d.get("query"))))
    for l in d["listings"][:3]:
        print("    %s | %s | %s | list $%s | sold $%s on %s | listed %s | upd %s | status %s/%s | %s" % (l.get("mls"), (l.get("address") or "")[:30], l.get("area"), l.get("price"), l.get("sold_price"), l.get("sold_date"), l.get("listed"), l.get("updated"), l.get("status"), l.get("status_text"), l.get("type")))
    time.sleep(0.5)
