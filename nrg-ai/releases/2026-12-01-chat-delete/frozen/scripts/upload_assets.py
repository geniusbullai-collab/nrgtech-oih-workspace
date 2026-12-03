#!/usr/bin/env python3
"""Uploads marketing-assets/*.png to the live FILES bucket through the admin route (PUT /api/admin/assets/<name>) and verifies each at
nrgtech.ca/assets/<name>. Uses the journey's admin session from ~/.config/nrgtech/credentials.env; never prints it."""
import os, sys, glob, urllib.request, urllib.error
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = {}
for line in open(os.path.expanduser("~/.config/nrgtech/credentials.env")):
    line = line.strip()
    if line and not line.startswith("#") and "=" in line: k, v = line.split("=", 1); C[k] = v.strip().strip('"')
AS = C["NRGTECH_JOURNEY_ADMIN_SESSION"]; BASE = os.environ.get("ASSETS_BASE", "https://nrgtech.ca")
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36"
files = sys.argv[1:] or sorted(glob.glob(os.path.join(ROOT, "marketing-assets", "*.png")) + glob.glob(os.path.join(ROOT, "marketing-assets", "*.webp")))
bad = 0
for f in files:
    name = os.path.basename(f); data = open(f, "rb").read()
    req = urllib.request.Request(BASE + "/api/admin/assets/" + name, data=data, method="PUT", headers={"User-Agent": UA, "Cookie": "nrg_admin_session=" + AS, "Origin": BASE, "content-type": "image/png" if name.endswith(".png") else "image/webp" if name.endswith(".webp") else "application/octet-stream"})
    try: r = urllib.request.urlopen(req, timeout=60); body = r.read().decode()
    except urllib.error.HTTPError as e: body = "HTTP %d %s" % (e.code, e.read().decode()[:160]); bad += 1
    print("upload", name, len(data) // 1024, "KB ->", body[:120])
    try:
        g = urllib.request.urlopen(urllib.request.Request(BASE + "/assets/" + name, headers={"User-Agent": UA}), timeout=30)
        ok = g.status == 200 and int(g.headers.get("content-length") or len(g.read())) >= len(data) - 1000
        print("  verify", "OK" if ok else "MISMATCH", g.headers.get("content-type"), g.headers.get("cache-control"))
        if not ok: bad += 1
    except Exception as e: print("  verify FAILED", e); bad += 1
sys.exit(1 if bad else 0)
