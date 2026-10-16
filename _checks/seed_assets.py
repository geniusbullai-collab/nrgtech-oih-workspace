#!/usr/bin/env python3
"""Uploads files into the live Worker's KV through the hash-gated seed route and verifies each by
reading it back from /media/<name>. The route only accepts bytes whose SHA-256 is registered in
worker.js (LISTING_MEDIA_SEED_HASHES), so add the hash there and deploy first.
Usage: python3 _checks/seed_assets.py <file> [<file> ...]   (KV name = the file's basename)"""
import hashlib, json, os, sys, time, urllib.request

SITE = "https://ottawaidealhomes.ca"
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"  # CF bot protection 403s python's default UA

def put(name, data):
    req = urllib.request.Request(f"{SITE}/api/seed-asset/{name}", data=data, method="PUT", headers={"content-type": "application/octet-stream", "User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=180) as r: return r.status, json.loads(r.read().decode())
    except urllib.error.HTTPError as e: return e.code, e.read().decode()[:200]

def get(name):
    req = urllib.request.Request(f"{SITE}/media/{name}", headers={"User-Agent": UA})
    for attempt in range(6):  # KV is eventually consistent
        try:
            with urllib.request.urlopen(req, timeout=300) as r: return r.status, r.read()
        except urllib.error.HTTPError as e:
            if e.code != 404 or attempt == 5: return e.code, b""
            time.sleep(10)

bad = 0
for path in sys.argv[1:]:
    name, data = os.path.basename(path), open(path, "rb").read()
    code, resp = put(name, data)
    ok = code == 200 and isinstance(resp, dict) and resp.get("ok") and resp.get("bytes") == len(data)
    print(("ok  " if ok else "FAIL"), "put", name, len(data), "" if ok else (code, resp), flush=True)
    bad += 0 if ok else 1
for path in sys.argv[1:]:
    name = os.path.basename(path)
    code, body = get(name)
    same = body == open(path, "rb").read()
    print(("ok  " if same else "FAIL"), "get", name, len(body), flush=True)
    bad += 0 if same else 1
print("FAILURES:", bad); sys.exit(1 if bad else 0)
