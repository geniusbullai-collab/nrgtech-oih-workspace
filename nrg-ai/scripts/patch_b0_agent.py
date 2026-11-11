#!/usr/bin/env python3
"""Track B Phase 0: the NRG Agent app on app.nrgtech.ca (src/b0_agent_app.js + src/b0_agent_client.js + icons).
Re-runnable: the B0 block is replaced on every run; the host hook is added once."""
import os, base64
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
code = open(os.path.join(ROOT, "src", "b0_agent_app.js"), encoding="utf-8").read().rstrip() + "\n\n" + open(os.path.join(ROOT, "src", "b0_brand.js"), encoding="utf-8").read().rstrip() + "\n\n" + open(os.path.join(ROOT, "src", "b0_docs.js"), encoding="utf-8").read().rstrip() + "\n\n" + open(os.path.join(ROOT, "src", "b0_library.js"), encoding="utf-8").read().rstrip() + "\n\n" + open(os.path.join(ROOT, "src", "b0_agent_client.js"), encoding="utf-8").read().rstrip()
icons = "".join('const AG_ICON_%s_B64 = "%s";\n' % (n, base64.b64encode(open(os.path.join(ROOT, "src", "assets", "icon-%s.png" % n), "rb").read()).decode()) for n in ("512", "192", "180"))
START, END = "/* B0_AGENT_START */", "/* B0_AGENT_END */"
import datetime
build = "const AG_BUILD = \"%s\"; /* set by scripts/patch_b0_agent.py at build time; /api/health reports it so the journey can wait for the new version to be live */\n" % datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ")
block = START + "\n" + build + code + "\n" + icons + END + "\n"
if START in src:
    src = src[:src.index(START)] + block + src[src.index(END) + len(END) + 1:]
    print("B0 block refreshed")
else:
    anchor = "/* A5_ADMIN_END */\n"
    assert src.count(anchor) == 1
    src = src.replace(anchor, anchor + block, 1)
    print("B0 block inserted")
HOOK = "    if (url.hostname === AG_HOST) return routeNrgAgentApp(request, env, ctx, url); /* B0: the NRG Agent app */\n"
if HOOK not in src:
    anchor = "    const a2Response = await routeA2Site(request, env, ctx, url);\n"
    assert src.count(anchor) == 1
    src = src.replace(anchor, HOOK + anchor, 1)
    print("app host hook added")
SCHED = "  async scheduled(event, env, ctx) { ctx.waitUntil(agScheduled(event, env)); }, /* B0 step 2: cron (every 5 min, trigger set by scripts/ensure_cron.sh) */\n"
if SCHED not in src:
    anchor = "export default {\n  async fetch(request, env, ctx) {\n"
    assert src.count(anchor) == 1
    src = src.replace(anchor, "export default {\n" + SCHED + "  async fetch(request, env, ctx) {\n", 1)
    print("scheduled hook added")
open(W, "w", encoding="utf-8").write(src)
