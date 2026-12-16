#!/usr/bin/env python3
"""Module drift check for the nrgtech-site Worker (run BEFORE every deploy_worker.sh).

Several task chats edit the B0 modules (src/b0_*.js) at the same time, and scripts/patch_b0_agent.py concatenates
whatever is in the working tree into src/worker.js. This script answers "what would I ship that is not live yet?":

  1. fetches the LIVE worker with scripts/fetch_worker.sh (same endpoint, same backup + bindings snapshot), copies the
     result to src/worker.live.js and puts the local src/worker.js back exactly as it was (other chats' local builds
     are never clobbered; pass --keep-live to leave the live copy in src/worker.js, the pre-deploy baseline flow);
  2. cuts the live B0 block into its modules (the modules carry no markers, so each module's first source line is the
     boundary; the order is the one patch_b0_agent.py uses);
  3. diffs each live module against the local module file and prints "same" or "differs (+added -removed lines)".
     --show <module> prints the unified diff for one module; --all shows every differing module's diff.
  4. also reports: the live build stamp, the rest of worker.js outside the B0 block (live vs local), and whether the
     local src/worker.js was built from the current module files (so a stale local build is caught too).

Exit status: 0 when every module is the same as live, 1 when anything differs or a boundary could not be found,
2 on a fetch error. Never prints a secret (the fetch goes through scripts/env.sh, which only exports them to curl).

Usage: python3 scripts/module_drift.py [--no-fetch] [--keep-live] [--show b0_docs] [--all] [--context N] [--extract DIR]
  --extract DIR writes each LIVE module to DIR/<module>.js (an isolated test build of live + your own modules).
"""
import os, sys, shutil, subprocess, difflib, re, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "src")
LOCAL_WORKER = os.path.join(SRC, "worker.js")
LIVE_WORKER = os.path.join(SRC, "worker.live.js")
HOLD = os.path.join(SRC, "worker.local-before-drift.js")
START, END = "/* B0_AGENT_START */", "/* B0_AGENT_END */"
# Same order as scripts/patch_b0_agent.py; keep the two lists in step.
MODULES = ["b0_deals", "b0_showings", "b0_agent_app", "b0_brand", "b0_docs", "b0_library", "b0_team", "b0_agent_client"]
# 2026-11-30 product-gaps bundle: b0_google before b0_agent_app, b0_privacy before b0_agent_client (same order as patch_b0_agent.py)
MODULES.insert(MODULES.index("b0_agent_app"), "b0_google"); MODULES.insert(MODULES.index("b0_agent_client"), "b0_privacy"); MODULES.insert(MODULES.index("b0_agent_client"), "b0_whatsapp")  # part 7 (WhatsApp bundle)
MODULES.insert(MODULES.index("b0_agent_client"), "b0_today")  # P1 Today v2 (2026-12-03)
MODULES.insert(MODULES.index("b0_agent_client"), "b0_onboard")  # ONBOARD-B1 customer onboarding (2026-12-16)

args = sys.argv[1:]
def flag(name):
    if name in args: args.remove(name); return True
    return False
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
no_fetch = flag("--no-fetch"); keep_live = flag("--keep-live"); show_all = flag("--all")
show = opt("--show"); context = int(opt("--context", "2")); extract = opt("--extract")
if args: sys.exit("unknown arguments: " + " ".join(args))

def fetch_live():
    """fetch_worker.sh writes src/worker.js (+ timestamped backup + bindings.live.json). Park the local file first."""
    had_local = os.path.exists(LOCAL_WORKER)
    if had_local: shutil.copy2(LOCAL_WORKER, HOLD)
    try:
        r = subprocess.run(["zsh", os.path.join(ROOT, "scripts", "fetch_worker.sh")], capture_output=True, text=True)
        if r.returncode != 0 or not os.path.exists(LOCAL_WORKER):
            sys.stderr.write(r.stdout + r.stderr); raise SystemExit(2)
        shutil.copy2(LOCAL_WORKER, LIVE_WORKER)
        print("fetched live worker -> src/worker.live.js (%d bytes)" % os.path.getsize(LIVE_WORKER))
    finally:
        if had_local and not keep_live:
            shutil.move(HOLD, LOCAL_WORKER); print("local src/worker.js restored (unchanged)")
        elif had_local:
            print("local src/worker.js now holds the LIVE copy; previous local build kept at src/worker.local-before-drift.js")

def block_of(text, label):
    a, b = text.find(START), text.find(END)
    if a < 0 or b < 0: raise SystemExit("%s: B0 block markers not found" % label)
    return text[a + len(START):b]

def split_modules(block, locals_):
    """Return {module: live_text} by locating each local module's first line in the block, in order."""
    body = block
    body = re.sub(r'^\s*const AG_BUILD = "[^"]*";[^\n]*\n', "", body, count=1)
    body = re.sub(r'^const AG_ICON_\d+_B64 = "[^"]*";\n', "", body, flags=re.M)
    out, missing, pos, bounds = {}, [], 0, []
    for m in MODULES:
        first = locals_[m].split("\n", 1)[0]
        i = body.find(first, pos)
        if i < 0:
            # a header edit on either side: try the module's second line before giving up
            second = (locals_[m].split("\n") + [""])[1]
            i = body.find(second, pos) if second.strip() else -1
            if i < 0: missing.append(m); bounds.append(None); continue
            i = body.rfind("\n", 0, i) + 1
        bounds.append(i); pos = i + len(first)
    for k, m in enumerate(MODULES):
        if bounds[k] is None: continue
        nxt = next((bounds[j] for j in range(k + 1, len(MODULES)) if bounds[j] is not None), len(body))
        out[m] = body[bounds[k]:nxt].strip("\n")
    return out, missing

def build_of(text):
    m = re.search(r'const AG_BUILD = "([^"]*)"', text); return m.group(1) if m else "?"

def compare(a, b):
    al, bl = a.strip("\n").split("\n"), b.strip("\n").split("\n")
    if al == bl: return 0, 0, []
    diff = list(difflib.unified_diff(al, bl, "live", "local", lineterm="", n=context))
    plus = sum(1 for l in diff[2:] if l.startswith("+")); minus = sum(1 for l in diff[2:] if l.startswith("-"))
    return plus, minus, diff

if not no_fetch: fetch_live()
if not os.path.exists(LIVE_WORKER): raise SystemExit("no src/worker.live.js; run without --no-fetch")
live = open(LIVE_WORKER, encoding="utf-8").read()
local_worker = open(LOCAL_WORKER, encoding="utf-8").read() if os.path.exists(LOCAL_WORKER) else ""
locals_ = {m: open(os.path.join(SRC, m + ".js"), encoding="utf-8").read().strip("\n") for m in MODULES}

print("live build: %s   local worker.js build: %s" % (build_of(live), build_of(local_worker) if local_worker else "-"))
live_mods, missing = split_modules(block_of(live, "live"), locals_)
built_mods, built_missing = (split_modules(block_of(local_worker, "local"), locals_) if START in local_worker else ({}, MODULES))
bad = bool(missing)
if extract:
    os.makedirs(extract, exist_ok=True)
    for m, t in live_mods.items(): open(os.path.join(extract, m + ".js"), "w", encoding="utf-8").write(t + "\n")
    print("live modules written to " + extract + ": " + ", ".join(sorted(live_mods)))
print("%-18s %-34s %s" % ("module", "live vs local module file", "local worker.js vs module file"))
for m in MODULES:
    if m in missing: print("%-18s %s" % (m, "NEW (not live yet)" if live.find(locals_[m].split("\n", 1)[0]) < 0 and START in live else "BOUNDARY NOT FOUND (header line changed?)")); continue
    p, n, d = compare(live_mods[m], locals_[m])
    col1 = "same" if not d else "differs (+%d -%d lines)" % (p, n)
    if d: bad = True
    if m in built_mods:
        p2, n2, d2 = compare(built_mods[m], locals_[m]); col2 = "same" if not d2 else "STALE build (+%d -%d lines)" % (p2, n2)
    else: col2 = "-"
    print("%-18s %-34s %s" % (m, col1, col2))
    if d and (show == m or show_all): print("\n".join(d) + "\n")
# everything outside the B0 block: A-series blocks, core routes, offer catalog
def outside(t):
    a, b = t.find(START), t.find(END); return t[:a] + t[b + len(END):] if a >= 0 and b >= 0 else t
p, n, d = compare(outside(live), outside(local_worker)) if local_worker else (0, 0, [])
print("%-18s %s" % ("rest of worker.js", "same" if not d else "differs (+%d -%d lines; other patch blocks or core)" % (p, n)))
if d and (show == "rest" or show_all): print("\n".join(d) + "\n")
try:
    nb = len(json.load(open(os.path.join(SRC, "bindings.live.json"))))
    print("bindings snapshot: %d" % nb)
except Exception: pass
print("RESULT: " + ("all B0 modules match live" if not bad else "DRIFT: a module differs from live or a boundary is missing; do not deploy another chat's work"))
sys.exit(1 if bad else 0)
