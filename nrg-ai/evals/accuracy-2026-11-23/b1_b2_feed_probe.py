#!/usr/bin/env python3
"""Post-deploy live check for B1/B2 on tenant 1 through the READ-ONLY admin probe route (needs tech's 2026-11-24 probe params:
status=, lookup=, cma=). Uses the journey admin session from ~/.config/nrgtech/credentials.env; never prints it. Prints only selected
fields (never privateRemarks, showing or lockbox text). Paced at 0.6 s with a browser UA (Cloudflare challenge otherwise).
Usage: python3 b1_b2_feed_probe.py > b1_b2_probe_<date>.txt"""
import json, os, time, urllib.request, urllib.error, urllib.parse, collections
C = {}
for line in open(os.path.expanduser("~/.config/nrgtech/credentials.env")):
    line = line.strip()
    if line and not line.startswith("#") and "=" in line: k, v = line.split("=", 1); C[k.strip()] = v.strip()
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/128.0 Safari/537.36 nrg-feed-probe"
def get(params):
    req = urllib.request.Request("https://nrgtech.ca/api/admin/agent/tenants/1/feed/test?" + urllib.parse.urlencode(params), headers={"User-Agent": UA, "Cookie": "nrg_admin_session=" + C["NRGTECH_JOURNEY_ADMIN_SESSION"]})
    try: d = json.load(urllib.request.urlopen(req, timeout=120))
    except urllib.error.HTTPError as e: d = {"ok": False, "error": "HTTP %d" % e.code}
    time.sleep(0.6); return d
def brief(l): return "%s %s | %s | %s %s/%s | list %s sold %s on %s" % (l.get("mls"), l.get("address"), l.get("area"), l.get("type"), l.get("beds"), l.get("baths"), l.get("price"), l.get("sold_price"), l.get("sold_date"))

print("== B2 counts (tenant 1, whole OREB region)")
for p in [{"area": "Ottawa", "days": 1}, {"area": "Ottawa", "status": "sold", "days": 1}, {"area": "Ottawa", "status": "pending", "days": 1}, {"area": "Ottawa", "status": "sold", "days": 7}, {"area": "Kanata", "status": "sold", "days": 7}, {"area": "Bridlewood", "status": "sold", "days": 180}]:
    d = get(dict(p, max_results=3))
    print("%-48s ok=%s status=%s total=%s%s window=%s calls=%s ms=%s" % (json.dumps(p), d.get("ok"), d.get("status"), d.get("total"), "+" if d.get("truncated") else "", (d.get("window") or {}).get("label"), d.get("calls"), d.get("ms")))
    for l in (d.get("listings") or [])[:3]: print("     " + brief(l))
    if not d.get("ok"): print("     ERROR", d.get("error"))
print("   check: pending must not equal the active count; sold days=1 should be same order of magnitude as OREB Market Watch (Narges's ref 2026-11-17: 28 sold, 23 conditional)")

print("\n== Sale-date fields on Closed rows (is closeDate a future closing date? is contractDate filled?)")
d = get({"raw": "1", "status": "sold", "area": "Kanata"})
for r in d.get("raw", [])[:3]:
    s = r.get("sales") or {}; m = r.get("mls") or {}
    print("   %s closeDate=%s contractDate=%s closePrice=%s modified=%s status=%s/%s dom=%s geo=%s" % (r.get("listingId"), s.get("closeDate"), s.get("contractDate"), "set" if s.get("closePrice") else None, r.get("modified"), m.get("status"), m.get("statusText"), m.get("daysOnMarket"), bool((r.get("geo") or {}).get("lat"))))

print("\n== B1 subject lookup")
d = get({"lookup": "251 Tofino Private"})
f = d.get("found") or {}
print("   found:", brief(f) if f else None, "| status", f.get("status"), f.get("status_text"), "| lease", f.get("lease"), "| matches", len(d.get("matches") or []), "| same street", len(d.get("same_street") or []))
for l in (d.get("same_street") or [])[:8]: print("     street: " + brief(l) + " | " + str(l.get("status")))

print("\n== B1 CMA selection twice (read-only, no document)")
runs = []
for i in (1, 2):
    d = get({"cma": "251 Tofino Private, Ottawa, ON"})
    comps = d.get("comps") or d.get("comparables") or []
    ids = [c.get("mls") for c in comps]
    runs.append(ids)
    print("   run %d ok=%s ms=%s keys=%s" % (i, d.get("ok"), d.get("ms"), sorted(k for k in d.keys() if k not in ("comps", "comparables", "actives"))[:14]))
    print("     subject:", json.dumps(d.get("subject"))[:300])
    print("     stats:", json.dumps(d.get("stats"))[:300], "| reach:", d.get("reach") or d.get("radius") or d.get("reach_label"))
    print("     districts:", dict(collections.Counter(str(c.get("area"))[:24] for c in comps)))
    for c in comps[:12]: print("       " + brief(c) + " | km " + str(c.get("km")) + (" | SAME STREET" if c.get("same_street") else ""))
print("   identical across runs:", runs[0] == runs[1] and bool(runs[0]))
