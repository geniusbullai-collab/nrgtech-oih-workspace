#!/usr/bin/env python3
"""Seeds Ottawa Ideal Homes (NRG Agent tenant 1) with its brand files after the brand build is deployed:
logo.png, mark.png, mark.svg, mark-white.svg, siglogo.png (the 128 px H mark Narges's signature already uses) and the three app icons.
Uploads through the staff route PUT /api/admin/brand/1/<name>?kind=<kind>[&on=1] with the journey's admin session
(NRGTECH_JOURNEY_ADMIN_SESSION in ~/.config/nrgtech/credentials.env; never printed), then verifies each file at app.nrgtech.ca/brand/1/<name>.
The text parts (colours, fonts, Narges's signature fields) seed themselves inside the Worker on first request (agBrandSeed).
Usage: python3 scripts/seed_brand_oih.py            (ASSETS_BASE=http://127.0.0.1:8790 for a local run)"""
import os, sys, urllib.request, json
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.normpath(os.path.join(HERE, "..", "..", "NRGTech-Client-Projects", "Ottawa-Ideal-Homes-NRG-Agent", "brand"))
C = dict(l.strip().split("=", 1) for l in open(os.path.expanduser("~/.config/nrgtech/credentials.env")) if "=" in l and not l.startswith("#"))
AS = C["NRGTECH_JOURNEY_ADMIN_SESSION"]; BASE = os.environ.get("ASSETS_BASE", "https://nrgtech.ca"); APP = os.environ.get("APP_BASE", "https://app.nrgtech.ca")
UA = "Mozilla/5.0 (Macintosh) nrgtech-seed"
FILES = [("logo.png", "logo"), ("mark.png", "mark"), ("mark.svg", "file"), ("mark-white.svg", "file"), ("siglogo.png", "siglogo"), ("icon-512.png", "icon"), ("icon-192.png", "icon"), ("icon-180.png", "icon")]
TYPES = {"png": "image/png", "svg": "image/svg+xml"}
bad = 0
for i, (name, kind) in enumerate(FILES):
    data = open(os.path.join(SRC, name), "rb").read()
    q = "?kind=" + kind + ("&on=1" if name == "icon-180.png" else "")
    req = urllib.request.Request(BASE + "/api/admin/brand/1/" + name + q, data=data, method="PUT", headers={"User-Agent": UA, "Cookie": "nrg_admin_session=" + AS, "Origin": BASE, "content-type": TYPES[name.split(".")[-1]]})
    try:
        r = json.load(urllib.request.urlopen(req, timeout=60))
        print(("ok  " if r.get("ok") else "ERR ") + name, r.get("file", {}).get("size") or r.get("error"), ("icon " + json.dumps(r.get("icon"))) if name.startswith("icon-180") else "")
        if not r.get("ok"): bad += 1
    except Exception as e:
        print("ERR " + name, e); bad += 1
for name, _ in FILES:
    try:
        g = urllib.request.urlopen(urllib.request.Request(APP + "/brand/1/" + name, headers={"User-Agent": UA}), timeout=30)
        print("live", name, g.status, g.headers.get("content-type"), len(g.read()), "bytes")
    except Exception as e:
        print("LIVE ERR", name, e); bad += 1
sys.exit(1 if bad else 0)
