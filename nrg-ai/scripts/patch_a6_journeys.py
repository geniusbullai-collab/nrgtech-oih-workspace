#!/usr/bin/env python3
"""A6 Client journeys P1 (2026-12-15, Roozbeh "Yes, build P1"): admin /admin/journeys from src/a6_journeys.js.
Re-runnable: the A6 block is replaced on every run; hooks are added once. --check reports state, --remove takes it all out.
JOURNEYS_PATCH_SRC = folder holding worker.js + a6_journeys.js (default nrg-ai/src)."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.environ.get("JOURNEYS_PATCH_SRC") or os.path.join(ROOT, "src")
W = os.path.join(SRC, "worker.js")
src = open(W, encoding="utf-8").read()
code = open(os.path.join(ROOT, "src", "a6_journeys.js"), encoding="utf-8").read().rstrip()
START, END = "/* A6_JOURNEYS_START */", "/* A6_JOURNEYS_END */"
HOOKS = [
    ("const a6Response = await routeA6Journeys(",
     '      const a5Response = await routeA5Admin(request, env, session, path);\n',
     '      const a6Response = await routeA6Journeys(request, env, session, path); /* A6 client journeys */\n      if (a6Response) return a6Response;\n      const a5Response = await routeA5Admin(request, env, session, path);\n',
     "admin router hook"),
    ('{ key: "journeys", href: "/admin/journeys"',
     '    { key: "proposals", href: "/admin/proposals", label: "Inquiries" },\n',
     '    { key: "journeys", href: "/admin/journeys", label: "Client journeys" },\n    { key: "proposals", href: "/admin/proposals", label: "Inquiries" },\n',
     "sidebar link"),
    # P2: red count next to "Client journeys" on every admin page (no backticks, ${ or backslashes: it sits inside a template literal)
    ("/api/admin/journeys/count\",{credentials",
     '    <div class="admin-nav">${navHtml}</div>\n',
     '    <div class="admin-nav">${navHtml}</div>\n    <script>(function(){var a=document.querySelector(\'.admin-nav a[href="/admin/journeys"]\');if(!a)return;fetch("/api/admin/journeys/count",{credentials:"same-origin"}).then(function(r){return r.ok?r.json():null}).then(function(d){if(!d||!d.needs)return;var s=document.createElement("span");s.textContent=String(d.needs);s.setAttribute("aria-label",d.needs+" need you");s.style.cssText="margin-left:6px;background:#ff453a;color:#fff;border-radius:99px;padding:1px 7px;font-size:11px;font-weight:700;";a.appendChild(s);}).catch(function(){});})();</script>\n',
     "sidebar count badge"),
]
mode = "--check" if "--check" in sys.argv else "--remove" if "--remove" in sys.argv else "apply"
if mode == "--check":
    n = (START in src) + sum(1 for m, _, _, _ in HOOKS if m in src)
    print("A6-JOURNEYS: %d/%d parts applied" % (n, 1 + len(HOOKS))); sys.exit(0 if n in (0, 1 + len(HOOKS)) else 1)
if mode == "--remove":
    if START in src: src = src[:src.index(START)] + src[src.index(END) + len(END) + 1:]
    for m, old, new, _ in HOOKS:
        if new in src: src = src.replace(new, old, 1)
    open(W, "w", encoding="utf-8").write(src); print("A6-JOURNEYS removed"); sys.exit(0)
block = START + "\n" + code + "\n" + END + "\n"
if START in src:
    src = src[:src.index(START)] + block + src[src.index(END) + len(END) + 1:]; print("A6 block refreshed")
else:
    anchor = "/* A5_ADMIN_END */\n"
    assert src.count(anchor) == 1, "anchor A5_ADMIN_END"
    src = src.replace(anchor, anchor + block, 1); print("A6 block inserted")
for marker, old, new, label in HOOKS:
    if marker in src: continue
    assert src.count(old) == 1, "anchor: " + label
    src = src.replace(old, new, 1); print(label + " added")
open(W, "w", encoding="utf-8").write(src)
