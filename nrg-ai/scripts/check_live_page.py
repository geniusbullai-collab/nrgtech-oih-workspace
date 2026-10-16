#!/usr/bin/env python3
"""Post-deploy guard: fetch a live page and syntax-check every inline <script> with JavaScriptCore.
Exit 1 on any error. Usage: check_live_page.py [url]"""
import re, json, subprocess, sys, urllib.request
url = sys.argv[1] if len(sys.argv) > 1 else "https://nrgtech.ca/nrg-ai"
req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 Chrome/128.0 nrg-ai-check"})
h = urllib.request.urlopen(req, timeout=30).read().decode("utf-8", "ignore")
scripts = re.findall(r"<script(?![^>]*src=)[^>]*>(.*?)</script>", h, re.S)
bad = 0
for i, s in enumerate(scripts):
    if not s.strip() or s.strip().startswith("[") or s.strip().startswith("{"):
        continue
    import tempfile, os
    tf = tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8"); tf.write(s); tf.close()
    jxa = "ObjC.import('Foundation'); var src = ObjC.unwrap($.NSString.stringWithContentsOfFileEncodingError(%s, 4, null)); try{ eval('(function(){ '+src+' })'); 'OK' }catch(e){ 'ERR: '+e }" % json.dumps(tf.name)
    out = subprocess.run(["osascript", "-l", "JavaScript", "-e", jxa], capture_output=True, text=True).stdout.strip()
    os.unlink(tf.name)
    if out != "OK":
        bad += 1
        print("inline script %d: %s" % (i, out))
print("%s: %d inline scripts checked, %d broken" % (url, len(scripts), bad))
sys.exit(1 if bad else 0)
