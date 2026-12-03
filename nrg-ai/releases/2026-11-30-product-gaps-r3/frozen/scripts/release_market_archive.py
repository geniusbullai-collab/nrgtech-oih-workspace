#!/usr/bin/env python3
"""Cut a release of the nrgtech-site Worker = LIVE + the market-summary / client-archive hunks only (Narges's list 2026-11-29, items 1-3, 10, 18).

  python3 scripts/release_market_archive.py [--live FILE] [--modules-from DIR] [--out DIR] [--install]

  --live FILE          the live worker to start from (default: fetch it now through scripts/module_drift.py, which runs fetch_worker.sh and
                       puts the local src/worker.js back unchanged)
  --modules-from DIR   start from another release's B0 module files instead of live (to stack these hunks on another chat's release);
                       the hunks must still apply cleanly
  --out DIR            release tree (default: $TMPDIR/release-market-archive); the deployable file is DIR/src/worker.js
  --install            copy the release to src/worker.js (what deploy_worker.sh uploads); the previous file is kept as src/worker.pre-market.js

What goes in:
  * everything outside the B0 block: LIVE, untouched (no other patch script runs)
  * b0_deals, b0_showings, b0_brand, b0_docs, b0_library: LIVE text (b0_showings in the repo holds chat 3's parked edits; they are NOT shipped)
  * b0_agent_app, b0_team, b0_agent_client: LIVE text + scripts/release_market_archive/<module>.patch (patch(1); a hunk that misses = exit 1)
The B0 block is spliced exactly as scripts/patch_b0_agent.py does (same module order, build stamp, icons) but by this script, inside the release
tree; patch_b0_agent.py itself is never run. Then: node --check of the worker and of the /app.js and /sw.js it serves, and a drift report of
the release against live (expected: only b0_agent_app, b0_team and b0_agent_client differ). Deploys nothing, takes no lock."""
import os, sys, shutil, subprocess, tempfile, base64, datetime

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); SRC = os.path.join(ROOT, "src")
HUNKS = os.path.join(HERE, "release_market_archive")
NODE = os.environ.get("NODE", "/Users/roozbeh/.local/node/bin/node")
ORDER = ["b0_deals", "b0_showings", "b0_agent_app", "b0_brand", "b0_docs", "b0_library", "b0_team", "b0_agent_client"]  # = patch_b0_agent.py
MINE = ["b0_agent_app", "b0_team", "b0_agent_client"]
START, END = "/* B0_AGENT_START */", "/* B0_AGENT_END */"
args = sys.argv[1:]
def opt(name, default=None):
    if name in args: i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
def flag(name):
    if name in args: args.remove(name); return True
    return False
live_file = opt("--live"); mods_from = opt("--modules-from"); install = flag("--install")
out = os.path.abspath(opt("--out", os.path.join(tempfile.gettempdir(), "release-market-archive")))
if args: sys.exit("unknown arguments: " + " ".join(args))
def step(t): print("\n== " + t, flush=True)
def run(cmd, cwd=None, check=True):
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if check and r.returncode != 0: print(r.stdout + r.stderr); sys.exit("FAILED: " + " ".join(cmd[:3]))
    return r

step("live worker")
if live_file:
    if os.path.abspath(live_file) != os.path.join(SRC, "worker.live.js"): shutil.copy2(live_file, os.path.join(SRC, "worker.live.js"))
    print("using", live_file)
else:
    r = run([sys.executable, os.path.join(HERE, "module_drift.py")], check=False)
    print("\n".join(l for l in r.stdout.splitlines() if l.startswith(("fetched", "local src", "live build"))))
live = open(os.path.join(SRC, "worker.live.js"), encoding="utf-8").read()
if START not in live or END not in live: sys.exit("FAILED: live B0 block markers not found")

step("release tree -> " + out)
if os.path.isdir(out): shutil.rmtree(out)
for d in ("src", "live", "mods"): os.makedirs(os.path.join(out, d))
run([sys.executable, os.path.join(HERE, "module_drift.py"), "--no-fetch", "--extract", os.path.join(out, "live")], check=False)
missing = [m for m in ORDER if not os.path.exists(os.path.join(out, "live", m + ".js"))]
if missing: sys.exit("FAILED: could not extract live modules " + ", ".join(missing))
for m in ORDER:
    src_dir = mods_from if (mods_from and os.path.exists(os.path.join(mods_from, m + ".js"))) else os.path.join(out, "live")
    shutil.copy2(os.path.join(src_dir, m + ".js"), os.path.join(out, "mods", m + ".js"))
for m in MINE:
    p = os.path.join(HUNKS, m + ".patch")
    r = run(["patch", "--batch", "--forward", "--no-backup-if-mismatch", "-r", "-", os.path.join(out, "mods", m + ".js"), p], check=False)
    print(m + ": " + (r.stdout.strip().splitlines() or ["?"])[-1])
    if r.returncode != 0 or "FAILED" in r.stdout or "fuzz" in r.stdout.lower(): print(r.stdout + r.stderr); sys.exit("FAILED: hunks for " + m + " did not apply cleanly (fuzz or reject)")

step("splice the B0 block (same order and build stamp as patch_b0_agent.py)")
code = "\n\n".join(open(os.path.join(out, "mods", m + ".js"), encoding="utf-8").read().rstrip() for m in ORDER)
icons = "".join('const AG_ICON_%s_B64 = "%s";\n' % (n, base64.b64encode(open(os.path.join(SRC, "assets", "icon-%s.png" % n), "rb").read()).decode()) for n in ("512", "192", "180"))
build = "const AG_BUILD = \"%s\"; /* set by scripts/patch_b0_agent.py at build time; /api/health reports it so the journey can wait for the new version to be live */\n" % datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ")
block = START + "\n" + build + code + "\n" + icons + END + "\n"
rel = live[:live.index(START)] + block + live[live.index(END) + len(END) + 1:]
open(os.path.join(out, "src", "worker.js"), "w", encoding="utf-8").write(rel)
print("release worker: %d bytes (live %d)" % (len(rel), len(live)))

step("checks")
run([NODE, "--check", os.path.join(out, "src", "worker.js")]); print("node --check worker.js: OK")
chk = os.path.join(out, "served_check.mjs")
open(chk, "w").write("import { pathToFileURL } from 'url'; import fs from 'fs'; const f = process.argv[2]; fs.copyFileSync(f, f + '.mjs');\n"
  "const src = fs.readFileSync(f, 'utf8'); for (const fn of ['agentAppClient', 'agServiceWorker']) { const i = src.indexOf('function ' + fn + '('); if (i < 0) { console.log('missing ' + fn); process.exit(1); } }\n"
  "const w = await import(pathToFileURL(f + '.mjs').href); const env = {}; const ctx = { waitUntil() {} };\n"
  "for (const p of ['/app.js', '/sw.js']) { const r = await w.default.fetch(new Request('https://app.nrgtech.ca' + p), env, ctx); const t = await r.text(); new Function(t); console.log(p + ' parses (' + t.length + ' bytes)'); }\n")
r = run([NODE, chk, os.path.join(out, "src", "worker.js")], check=False); print(r.stdout.strip() or r.stderr[-600:])
if r.returncode != 0: sys.exit("FAILED: served scripts")
shutil.copy2(os.path.join(out, "src", "worker.js"), os.path.join(out, "src", "worker.release.js"))
d = run([sys.executable, os.path.join(HERE, "module_drift.py"), "--no-fetch"], check=False)  # local worker vs live, for the record
step("release vs live, per module")
for m in ORDER:
    a = open(os.path.join(out, "live", m + ".js"), encoding="utf-8").read().strip("\n"); b = open(os.path.join(out, "mods", m + ".js"), encoding="utf-8").read().strip("\n")
    print("%-16s %s" % (m, "same as live" if a == b else "CHANGED (" + ("expected" if m in MINE else "NOT EXPECTED") + ")"))
    if a != b and m not in MINE and not mods_from: sys.exit("FAILED: " + m + " differs from live")
outside = lambda t: t[:t.index(START)] + t[t.index(END):]
print("%-16s %s" % ("rest of worker", "same as live" if outside(rel) == outside(live) else "DIFFERS (NOT EXPECTED)"))
if outside(rel) != outside(live): sys.exit("FAILED: outside the B0 block differs")
if install:
    cur = os.path.join(SRC, "worker.js")
    if os.path.exists(cur): shutil.copy2(cur, os.path.join(SRC, "worker.pre-market.js"))
    shutil.copy2(os.path.join(out, "src", "worker.js"), cur); print("\ninstalled -> src/worker.js (previous kept as src/worker.pre-market.js)")
print("\nRELEASE OK: " + os.path.join(out, "src", "worker.js"))
