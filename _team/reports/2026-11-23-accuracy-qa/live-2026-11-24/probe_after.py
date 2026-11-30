#!/usr/bin/env python3
# QA post-deploy read-only probe of tenant 1's feed via the live admin feed/test route. Never prints the cookie. Saves raw JSON per query.
import json, os, sys, urllib.request, urllib.error, time, collections
C = {}
for line in open(os.path.expanduser("~/.config/nrgtech/credentials.env")):
    line = line.strip()
    if line and not line.startswith("#") and "=" in line: k, v = line.split("=", 1); C[k.strip()] = v.strip()
OUT = sys.argv[1]
def get(qs):
    req = urllib.request.Request("https://nrgtech.ca/api/admin/agent/tenants/1/feed/test?" + qs, headers={"User-Agent": "Mozilla/5.0 nrg-qa-probe", "Cookie": "nrg_admin_session=" + C["NRGTECH_JOURNEY_ADMIN_SESSION"]})
    try: return json.load(urllib.request.urlopen(req, timeout=120))
    except urllib.error.HTTPError as e: return {"ok": False, "error": "HTTP %d %s" % (e.code, e.read()[:300])}
def row(l): return "%s | %s | %s | %s | list %s | sold %s on %s (close %s) | status %s/%s | lease %s" % (l.get("mls"), (l.get("address") or "")[:30], (l.get("area") or "")[:36], l.get("type"), l.get("price"), l.get("sold_price"), l.get("sold_date"), l.get("close_date"), l.get("status"), l.get("status_text"), l.get("lease"))
for name, qs in [("sold_1d_ottawa", "area=Ottawa&status=sold&days=1&max_results=20"), ("sold_7d_ottawa", "area=Ottawa&status=sold&days=7&max_results=20"), ("pending_1d_ottawa", "area=Ottawa&status=pending&days=1&max_results=20"), ("sold_7d_kanata", "area=Kanata&status=sold&days=7&max_results=20"), ("active_1d_ottawa", "area=Ottawa&days=1&max_results=20")]:
    d = get(qs); json.dump(d, open(os.path.join(OUT, "probe_" + name + ".json"), "w"), indent=1)
    if not d.get("ok"): print("%-20s FAIL %s" % (name, d.get("error"))); continue
    ls = d.get("listings") or []
    st = collections.Counter("%s/%s" % (l.get("status"), l.get("status_text")) for l in ls)
    print("%-20s total=%s%s status=%s window=%s calls=%s note=%r | shown status mix %s | lease rows shown %d" % (name, d.get("total"), "+" if d.get("truncated") else "", d.get("status"), json.dumps(d.get("window")), d.get("calls"), d.get("note"), dict(st), sum(1 for l in ls if l.get("lease") or "lease" in str(l.get("status_text") or "").lower())))
    extra = {k: d[k] for k in d if k not in ("listings", "query", "tenant", "ok", "ms", "total", "truncated", "status", "window", "calls", "area")}
    if extra: print("    other keys:", json.dumps(extra)[:400])
    for l in ls[:3]: print("    " + row(l))
    time.sleep(0.5)
runs = []
for i in (1, 2):
    d = get("cma=" + urllib.parse.quote("251 Tofino Private, Ottawa, ON")); json.dump(d, open(os.path.join(OUT, "probe_cma_run%d.json" % i), "w"), indent=1); runs.append(d)
    if not d.get("ok"): print("cma run %d FAIL %s" % (i, d.get("error"))); continue
    comps = d.get("comps") or []
    print("cma run %d: subject %s | selection %s | months %s | truncated %s | calls %s | comps %d | actives %d" % (i, json.dumps({k: d["subject"].get(k) for k in ("mls", "district", "group", "beds", "baths", "located_by", "from_lease")}), json.dumps(d.get("selection")), d.get("months"), d.get("truncated"), d.get("calls"), len(comps), len(d.get("actives") or [])))
    print("   districts:", dict(collections.Counter((c.get("area") or "")[:40] for c in comps)))
    for c in comps: print("   %s %s | %s | %s | sold %s on %s | km %s%s%s" % (c.get("mls"), c.get("address"), (c.get("area") or "")[:34], c.get("type"), c.get("sold_price"), c.get("sold_date"), c.get("km"), " | SAME STREET" if c.get("same_street") else "", " | older" if c.get("in_window") is False else ""))
    time.sleep(1)
if all(r.get("ok") for r in runs):
    a = [(c.get("mls"), c.get("sold_price")) for c in runs[0].get("comps") or []]; b = [(c.get("mls"), c.get("sold_price")) for c in runs[1].get("comps") or []]
    print("cma identical across runs:", a == b, "| n", len(a))
