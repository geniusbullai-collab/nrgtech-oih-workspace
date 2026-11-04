#!/usr/bin/env python3
"""Runs real searches on a tenant's MLS feed through the live Worker (admin route), after a feed is connected.
Usage: python3 scripts/feed_probe.py [tenant_id] — uses the journey admin session from credentials.env; prints counts and samples."""
import json, os, sys, urllib.request, time
p = os.path.expanduser("~/.config/nrgtech/credentials.env"); C = {}
for line in open(p):
    line = line.strip()
    if line and not line.startswith("#") and "=" in line: k, v = line.split("=", 1); C[k.strip()] = v.strip()
TID = sys.argv[1] if len(sys.argv) > 1 else "1"
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/128.0 Safari/537.36 nrg-feed-probe"
def test(label, qs):
    req = urllib.request.Request("https://nrgtech.ca/api/admin/agent/tenants/%s/feed/test?%s" % (TID, qs), headers={"User-Agent": UA, "Cookie": "nrg_admin_session=" + C["NRGTECH_JOURNEY_ADMIN_SESSION"]})
    try: d = json.load(urllib.request.urlopen(req, timeout=60))
    except urllib.error.HTTPError as e: d = {"ok": False, "error": "HTTP %d %s" % (e.code, e.read()[:200])}
    if not d.get("ok"): print("%-34s FAIL %s" % (label, d.get("error"))); return
    ls = d["listings"]
    print("%-34s %4s%s in %4d ms | %s" % (label, d["total"], "+" if d.get("truncated") else " ", d["ms"], "; ".join("%s $%s %s (%s)" % (l["mls"], "{:,}".format(l["price"] or 0), (l["address"] or "")[:28], l["area"] or "") for l in ls[:3])))
    time.sleep(0.5)
test("Kanata, any, <= 900K", "area=Kanata&max_price=900000")
test("Kanata, detached, <= 900K", "area=Kanata&type=detached&max_price=900000")
test("Kanata, condo", "area=Kanata&type=condo")
test("Kanata, townhouse", "area=Kanata&type=townhouse")
test("Stittsville, any", "area=Stittsville")
test("Barrhaven, any, 3+ beds", "area=Barrhaven&min_beds=3")
test("Nepean, any", "area=Nepean")
test("Orleans, any", "area=Orleans")
test("Downtown, condo", "area=downtown&type=condo")
test("Westboro, any", "area=Westboro")
test("Manotick, any", "area=Manotick")
test("Free text: Tofino", "area=Tofino")
test("Whole feed, last 2 days", "area=Ottawa&days=2&max_results=5")
test("Land, Kanata", "area=Kanata&type=land")
test("Kanata, condo, cheapest first", "area=Kanata&type=condo&sort=price_asc&max_results=5")
test("Rentals, Kanata", "area=Kanata&type=rental&sort=price_asc&max_results=5")
# exactness: every condo result must be class CND, every detached result class RES; "new today" uses the real listing date
def classes(qs):
    req = urllib.request.Request("https://nrgtech.ca/api/admin/agent/tenants/%s/feed/test?%s&max_results=20" % (TID, qs), headers={"User-Agent": UA, "Cookie": "nrg_admin_session=" + C["NRGTECH_JOURNEY_ADMIN_SESSION"]})
    d = json.load(urllib.request.urlopen(req, timeout=60)); import collections
    return dict(collections.Counter(l.get("cls") for l in d.get("listings", []))), [(l.get("listed"), l.get("status_text")) for l in d.get("listings", [])[:3]]
print("classes in condo results   :", classes("area=Kanata&type=condo"))
print("classes in detached results:", classes("area=Kanata&type=detached"))
print("classes in townhouse       :", classes("area=Kanata&type=townhouse"))
test("Kanata, new in last 1 day", "area=Kanata&days=1&max_results=5")
print("listed/status of newest    :", classes("area=Kanata&days=1")[1])
# raw records: which fields the feed really fills (listDate, modified, lease markers)
req = urllib.request.Request("https://nrgtech.ca/api/admin/agent/tenants/%s/feed/test?raw=1&type=CND&maxprice=5000&area=Kanata" % TID, headers={"User-Agent": UA, "Cookie": "nrg_admin_session=" + C["NRGTECH_JOURNEY_ADMIN_SESSION"]})
d = json.load(urllib.request.urlopen(req, timeout=60))
for r in d.get("raw", [])[:2]:
    keep = {k: r.get(k) for k in ("listingId", "mlsId", "listPrice", "listDate", "modified", "transactionType", "leaseType", "leaseTerm")}
    keep["property"] = {k: (r.get("property") or {}).get(k) for k in ("type", "subType", "subTypeText", "transactionType")}
    keep["mls"] = {k: (r.get("mls") or {}).get(k) for k in ("status", "statusText", "area", "daysOnMarket", "originalEntryTimestamp")}
    keep["top_level_keys"] = sorted(r.keys())
    print("RAW cheap CND:", json.dumps(keep))
