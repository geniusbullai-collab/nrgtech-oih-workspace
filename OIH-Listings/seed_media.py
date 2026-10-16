#!/usr/bin/env python3
"""Uploads a listing's web media into the live Worker's KV through the hash-gated seed route,
then reads every file back from /media/<name> and byte-compares it with the local source.
Usage: python3 seed_media.py <listing_dir> <mediaPrefix>   e.g.  251-tofino-private l-251-tofino-private-"""
import glob, hashlib, json, os, sys, time, urllib.request

SITE = "https://ottawaidealhomes.ca"
# Cloudflare's bot protection answers 403 to Python's default User-Agent (first run, 2026-10-06:
# every PUT failed silently that way) — present as a browser.
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"
L, PREFIX = sys.argv[1], sys.argv[2]
web = os.path.join(L, "web")

def put(name, data):
    req = urllib.request.Request(f"{SITE}/api/seed-asset/{name}", data=data, method="PUT", headers={"content-type": "application/octet-stream", "User-Agent": UA})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=180) as r:
                return r.status, json.loads(r.read().decode())
        except urllib.error.HTTPError as e:
            return e.code, e.read().decode()[:200]
        except Exception as e:
            err = str(e); time.sleep(3)
    return 0, err

def get(name):
    req = urllib.request.Request(f"{SITE}/media/{name}", headers={"User-Agent": UA})
    for attempt in range(6):  # KV is eventually consistent: a read right after the write can 404 for up to ~60 s
        try:
            with urllib.request.urlopen(req, timeout=300) as r:
                return r.status, r.read(), dict(r.headers)
        except urllib.error.HTTPError as e:
            if e.code != 404 or attempt == 5: return e.code, b"", {}
            time.sleep(10)

jobs = []  # (kv name, local path, verify-as)
for f in sorted(glob.glob(os.path.join(web, "*.jpg"))):
    jobs.append((PREFIX + os.path.basename(f), f, PREFIX + os.path.basename(f)))
chunks = sorted(glob.glob(os.path.join(web, "_chunks", "*.p*")))
for c in chunks:
    base = os.path.basename(c)  # reel.mp4.p0
    jobs.append((PREFIX + base, c, None))

bad = 0
for name, path, _ in jobs:
    data = open(path, "rb").read()
    code, resp = put(name, data)
    ok = code == 200 and isinstance(resp, dict) and resp.get("ok") and resp.get("bytes") == len(data)
    print(("ok  " if ok else "FAIL"), name, len(data), code if not ok else "", resp if not ok else "", flush=True)
    bad += 0 if ok else 1

print("\n-- verifying by reading back --")
for name, path, verify in jobs:
    if verify is None: continue
    code, body, hdr = get(verify)
    same = body == open(path, "rb").read()
    print(("ok  " if same else "FAIL"), verify, len(body), hdr.get("content-type"), flush=True)
    bad += 0 if same else 1
# the chunked video: full read + a Range read
if chunks:
    full = b"".join(open(c, "rb").read() for c in chunks)
    code, body, hdr = get(PREFIX + "reel.mp4")
    print(("ok  " if body == full else "FAIL"), PREFIX + "reel.mp4", "full read", len(body), hdr.get("content-type"), hdr.get("accept-ranges"))
    bad += 0 if body == full else 1
    req = urllib.request.Request(f"{SITE}/media/{PREFIX}reel.mp4", headers={"Range": "bytes=20971000-20972000", "User-Agent": UA})
    with urllib.request.urlopen(req, timeout=120) as r:
        part = r.read(); print(("ok  " if r.status == 206 and part == full[20971000:20972001] else "FAIL"), "range across the chunk boundary ->", r.status, r.headers.get("content-range"))
        bad += 0 if r.status == 206 and part == full[20971000:20972001] else 1
print("\nFAILURES:", bad)
sys.exit(1 if bad else 0)
