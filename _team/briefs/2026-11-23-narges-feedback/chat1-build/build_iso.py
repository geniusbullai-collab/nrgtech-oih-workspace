# Isolated build: the LIVE worker with its B0 block rebuilt from live modules + chat 1's accuracy modules (same order and icons as patch_b0_agent.py).
import os, base64, datetime, sys
B = os.environ.get('ISO_DIR') or os.path.dirname(os.path.abspath(__file__)); ROOT = "/Users/roozbeh/NRGTech Website-Code-Claude/nrg-ai"
live = open(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "src", "worker.live.js"), encoding="utf-8").read()
mod = lambda m, d: open(os.path.join(B, d, m + ".js"), encoding="utf-8").read().rstrip()
code = "\n\n".join([mod("b0_deals", "live"), mod("b0_agent_app", "mine"), mod("b0_brand", "live"), mod("b0_docs", "mine"), mod("b0_library", "live"), mod("b0_agent_client", "mine")])
icons = "".join('const AG_ICON_%s_B64 = "%s";\n' % (n, base64.b64encode(open(os.path.join(ROOT, "src", "assets", "icon-%s.png" % n), "rb").read()).decode()) for n in ("512", "192", "180"))
START, END = "/* B0_AGENT_START */", "/* B0_AGENT_END */"
build = "const AG_BUILD = \"%s\"; /* set by scripts/patch_b0_agent.py at build time; /api/health reports it so the journey can wait for the new version to be live */\n" % datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ")
block = START + "\n" + build + code + "\n" + icons + END + "\n"
assert live.count(START) == 1
out = live[:live.index(START)] + block + live[live.index(END) + len(END) + 1:]
open(os.path.join(B, "worker.iso.js"), "w", encoding="utf-8").write(out); print("worker.iso.js", len(out), "bytes")
