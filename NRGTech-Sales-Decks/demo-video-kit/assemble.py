#!/usr/bin/env python3
"""Assembles a demo-video page (index.html) for one NRG Agent plan from the shared kit.
The kit = the Team video's page (team-demo-video/index.html): its CSS, the h()/phone()/laptop()/todayView() helpers
and the player are reused as they are; only the scenes differ. A plan folder holds:
  config.json   {"title": "...", "tag": "NRG Agent · Pro plan", "team": "#8a4b2f", "teamSoft": "rgba(...)", "out": "NRG-Agent-Solo-Demo"}
  scenes.js     the scene(...) calls (and its own sample people), inserted between the helpers and the player
Usage: python3 demo-video-kit/assemble.py <plan folder>     -> writes <plan folder>/index.html
The Team folder keeps its hand-written index.html (it is the kit); do not run this on it."""
import json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
KIT = os.path.join(HERE, "..", "team-demo-video", "index.html")
target = os.path.abspath(sys.argv[1])
cfg = json.load(open(os.path.join(target, "config.json"), encoding="utf-8"))
kit = open(KIT, encoding="utf-8").read()
scenes = open(os.path.join(target, "scenes.js"), encoding="utf-8").read()

head = kit[:kit.index("/* 0 · title */")]
lap_a = kit.index("/* laptop renderer */"); lap_b = kit.index("/* 3 · approve and send */")
laptop = kit[lap_a:lap_b]
tail = kit[kit.index("/* =============================================================================================\n   PLAYER"):]

# plan-specific chrome
head = head.replace("<title>NRG Agent · Team · demo video (mock-up, sample data)</title>", "<title>%s</title>" % cfg["title"])
head = head.replace("<b>NRG Agent · Team plan</b>", "<b>%s</b>" % cfg["tag"])
head = head.replace("--team:#2f6b4f; --team-soft:rgba(47,107,79,.12);", "--team:%s; --team-soft:%s;" % (cfg["team"], cfg["teamSoft"]))
head = head.replace("NRG Agent · Team demo. Everything on screen", "%s. Everything on screen" % cfg["tag"])
# the sample people come from scenes.js
head = re.sub(r'(?m)^var TEAM = .*\n', "", head)
head = re.sub(r'(?m)^var P = \{.*\n', "", head)
# Today header link: the Team video shows "Me · Team"; a plan sets window.TODAY_LINK ("" hides it)
old = 'h("span", { class:"link" }, "Me · Team")'
assert head.count(old) == 1
head = head.replace(old, 'h("span", { class:"link" }, window.TODAY_LINK == null ? "Me · Team" : window.TODAY_LINK)')
old = '"Tuesday, December 9 · " + o.who.n.split(" ")[0]'
assert head.count(old) == 1
head = head.replace(old, '(window.TODAY_DATE || "Tuesday, December 9") + " · " + o.who.n.split(" ")[0]')
for s in ("`", "${"):
    assert s not in scenes, "scenes.js must not contain " + s
out = head + laptop + scenes.rstrip() + "\n\n" + tail
open(os.path.join(target, "index.html"), "w", encoding="utf-8").write(out)
n = len(re.findall(r'scene\("(\w+)",\s*(\d+),', out))
total = sum(int(m.group(2)) for m in re.finditer(r'scene\("(\w+)",\s*(\d+),', out))
print("wrote index.html: %d scenes, %.1f s" % (n, total / 1000))
