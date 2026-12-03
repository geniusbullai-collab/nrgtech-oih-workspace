#!/usr/bin/env python3
"""Replace the NRG_AI_SYSTEM_PROMPT constant in src/worker.js with src/prompts/system_prompt_v2.txt."""
import json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
prompt = open(os.path.join(ROOT, "src", "prompts", "system_prompt_v2.txt"), encoding="utf-8").read().strip()
m = re.search(r'^const NRG_AI_SYSTEM_PROMPT = ".*?";$', src, re.M)
assert m, "system prompt const not found"
src = src[:m.start()] + "const NRG_AI_SYSTEM_PROMPT = " + json.dumps(prompt, ensure_ascii=False) + ";" + src[m.end():]
open(W, "w", encoding="utf-8").write(src)
print("system prompt synced (%d chars)" % len(prompt))
