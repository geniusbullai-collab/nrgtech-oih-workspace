#!/usr/bin/env python3
"""Static guard: inside the client-portal dispatcher block, handlers must receive `clientSession`, never `session`
(which only exists in the admin block). Catches the 2026-10-16 'session is not defined' outage."""
import re, sys, os
src = open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "src", "worker.js"), encoding="utf-8").read()
i = src.find('if (path.indexOf("/portal") === 0 || path.indexOf("/api/portal") === 0) {')
if i < 0: print("lint: portal block not found"); sys.exit(1)
depth = 0; j = src.index("{", i)
for k in range(j, len(src)):
    if src[k] == "{": depth += 1
    elif src[k] == "}":
        depth -= 1
        if depth == 0: block = src[j:k]; break
bad = [m.group(0) for m in re.finditer(r"\(request, env, session\)", block)]
if bad: print("lint FAILED: portal routes pass undefined `session`:", len(bad)); sys.exit(1)
print("lint: portal routes OK")
