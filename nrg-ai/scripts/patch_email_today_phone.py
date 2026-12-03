#!/usr/bin/env python3
"""Serves the NRG Agent intro email's phone screenshot at nrgtech.ca/email/today-phone-400.jpg, the same way
   /email/hero-1200x360.jpg and /email/narges-240.jpg are served (base64 constant + exact-path route, 7-day cache).
   Source image: NRGTech-Email-Campaign/nrg-agent-intro/images/today-phone-400.jpg (400x587 JPEG, ~35 KB).
   Idempotent: re-running is a no-op; a missing or repeated anchor stops the script before anything is written.
   Usage: python3 scripts/patch_email_today_phone.py [path/to/worker.js]   (run AFTER fetch_worker.sh, before the gate)"""
import os, sys, base64

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "..", "src", "worker.js"))
IMG = os.path.abspath(os.path.join(HERE, "..", "..", "NRGTech-Email-Campaign", "nrg-agent-intro", "images", "today-phone-400.jpg"))
MARK = "EMAIL_TODAY_PHONE_B64"

s = open(SRC, encoding="utf-8").read()
if MARK in s:
    print("patch_email_today_phone: already applied, nothing to do")
    raise SystemExit(0)

raw = open(IMG, "rb").read()
if raw[:3] != b"\xff\xd8\xff": sys.exit("not a JPEG: " + IMG)
b64 = base64.b64encode(raw).decode("ascii")

# 1. the constant, right after the two existing email-image constants
A1 = "\nfunction emailHeaderHtml() {"
if s.count(A1) != 1: sys.exit("anchor 1 (emailHeaderHtml) found %d times; nothing written" % s.count(A1))
s = s.replace(A1, "\n// NRG Agent intro email (NRGTech-Email-Campaign/nrg-agent-intro/): Today-screen phone shot, 400x587\nconst " + MARK + " = \"" + b64 + "\";\n" + A1, 1)

# 2. the route, right after the existing /email/ image route
A2 = '''    if (path === "/unsubscribe" && request.method === "GET") {'''
if s.count(A2) != 1: sys.exit("anchor 2 (/unsubscribe route) found %d times; nothing written" % s.count(A2))
ROUTE = '''    if (path === "/email/today-phone-400.jpg") {
      return new Response(Uint8Array.from(atob(''' + MARK + '''), function(c) { return c.charCodeAt(0); }), {
        headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=604800" }
      });
    }
'''
s = s.replace(A2, ROUTE + A2, 1)

open(SRC, "w", encoding="utf-8").write(s)
print("patch_email_today_phone: applied (%d image bytes, %d b64 chars) to %s" % (len(raw), len(b64), SRC))
