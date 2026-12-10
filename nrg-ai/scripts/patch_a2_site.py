#!/usr/bin/env python3
"""Track A2: the new NRG Agent + Digital Foundation website (src/a2_site.js) and its router hook.
Re-runnable: the block between A2 markers is replaced on every run; the router hook is added once."""
import os, base64
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
code = open(os.path.join(ROOT, "src", "a2_site.js"), encoding="utf-8").read()
# 2026-12-10: the Team demo page (/nrg-agent/team-demo) and the generated diagrams deck (scripts/build_team_deck.py) ride in the same block.
code += "\n" + open(os.path.join(ROOT, "src", "a2_team_deck.js"), encoding="utf-8").read().rstrip() + "\n"
code += "\n" + open(os.path.join(ROOT, "src", "a2_team_demo.js"), encoding="utf-8").read().rstrip() + "\n"
wm = base64.b64encode(open(os.path.join(ROOT, "src", "assets", "wordmark-teal-480.png"), "rb").read()).decode()
START, END = "/* A2_SITE_START */", "/* A2_SITE_END */"
block = START + "\n" + code.rstrip() + "\nconst A2_WORDMARK_TEAL_B64 = \"" + wm + "\";\n" + END + "\n"
if START in src:
    src = src[:src.index(START)] + block + src[src.index(END) + len(END) + 1:]
    print("A2 block refreshed")
else:
    anchor = "const PRICING_CATALOG = {"
    assert src.count(anchor) == 1, "PRICING_CATALOG anchor"
    assert src.index("/* OFFER_2027_END */") < src.index(anchor), "A2 must follow the offer catalog"
    src = src.replace(anchor, block + "\n" + anchor, 1)
    print("A2 block inserted")
HOOK = "    const a2Response = await routeA2Site(request, env, ctx, url);\n    if (a2Response) return a2Response;\n"
if HOOK not in src:
    anchor = "const NRGTECH_APP = {\n  async fetch(request, env, ctx) {\n    const url = new URL(request.url);\n    const path = url.pathname;\n"
    assert src.count(anchor) == 1, "router anchor"
    src = src.replace(anchor, anchor + "\n" + HOOK, 1)
    print("router hook added")
CHROME_HOOK = "  if (A2_LIVE) return a2Chrome(title, description, bodyContent, {}); /* A2: every public page uses the new light chrome */\n"
if CHROME_HOOK not in src:
    anchor = "function getSharedChrome(title, description, bodyContent) {\n"
    assert src.count(anchor) == 1, "getSharedChrome anchor"
    src = src.replace(anchor, anchor + CHROME_HOOK, 1)
    print("shared chrome hook added")
FROM_OLD = 'const fromPageLabel = { "/": "home page", "/platform": "Platform page",'
FROM_NEW = 'const fromPageLabel = { "/": "home page", "/nrg-agent": "NRG Agent page", "/digital-foundation": "Digital Foundation page", "/pricing": "Pricing page", "/teams-and-brokerages": "Teams and Brokerages page", "/platform": "Platform page",'
if FROM_NEW not in src:
    assert src.count(FROM_OLD) == 1, "fromPageLabel anchor"
    src = src.replace(FROM_OLD, FROM_NEW, 1)
    print("NRG AI page labels added")
open(W, "w", encoding="utf-8").write(src)
