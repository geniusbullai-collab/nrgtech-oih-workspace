#!/usr/bin/env python3
"""Cut a chat-2-only release of the nrgtech-site Worker from LIVE (2026-11-24), so a deploy never ships another chat's unshipped work.

  python3 scripts/release_chat2.py [--live FILE] [--out DIR]

  --live FILE  the live worker to start from (default: fetch it now through scripts/module_drift.py, which runs fetch_worker.sh
               and puts the local src/worker.js back unchanged)
  --out DIR    where the release is written (default: $TMPDIR/release-chat2); the deployable file is DIR/src/worker.js

What goes in:
  * everything outside the B0 and A5 blocks: LIVE, untouched (no A2/A3/A4/offer patch script is run)
  * b0_deals, b0_brand, b0_docs, b0_library: LIVE text, extracted from the live B0 block
  * b0_agent_app: LIVE text + chat 2's hunks only (scripts/release_chat2_hunks.py; any hunk that misses = exit 1)
  * a5_admin: LIVE A5 block + chat 2's two staff routes (same hunk script)
  * b0_team.js, b0_agent_client.js: from the repo (chat 2's files). The client's "B4b" generic card belongs to another chat: when live
    does not have it yet, that one line goes back to the live text (and the script stops if it finds neither form).
Then: patch_a5_admin.py + patch_b0_agent.py splice it, ESLint, node --check of the /app.js and /sw.js the build serves, and drift of
the release against live (expected: only b0_agent_app [chat-2 hunks], b0_team [new], b0_agent_client). Deploys nothing, takes no lock."""
import os, sys, shutil, subprocess, tempfile, json

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); SRC = os.path.join(ROOT, "src")
NODE = os.environ.get("NODE", "/Users/roozbeh/.local/node/bin/node")
args = sys.argv[1:]
def opt(name, default=None):
    if name in args: i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
live_file = opt("--live"); out = os.path.abspath(opt("--out", os.path.join(tempfile.gettempdir(), "release-chat2")))
if args: sys.exit("unknown arguments: " + " ".join(args))
def step(t): print("\n== " + t, flush=True)
def run(cmd, cwd=None, check=True):
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if check and r.returncode != 0: print(r.stdout + r.stderr); sys.exit("FAILED: " + " ".join(cmd[:3]))
    return r

# 1. the live worker
step("live worker")
if live_file:
    shutil.copy2(live_file, os.path.join(SRC, "worker.live.js")); print("using", live_file)
    run([sys.executable, os.path.join(HERE, "module_drift.py"), "--no-fetch"], check=False)
else:
    r = run([sys.executable, os.path.join(HERE, "module_drift.py")], check=False)
    print("\n".join(l for l in r.stdout.splitlines() if l.startswith(("fetched", "local src", "live build"))))
live = open(os.path.join(SRC, "worker.live.js"), encoding="utf-8").read()

# 2. release tree
step("release tree -> " + out)
if os.path.isdir(out): shutil.rmtree(out)
for d in ("src/assets", "scripts", "live"): os.makedirs(os.path.join(out, d))
for f in os.listdir(os.path.join(SRC, "assets")): shutil.copy2(os.path.join(SRC, "assets", f), os.path.join(out, "src/assets", f))
for f in ("patch_a5_admin.py", "patch_b0_agent.py", "module_drift.py", "release_chat2_hunks.py"): shutil.copy2(os.path.join(HERE, f), os.path.join(out, "scripts", f))
open(os.path.join(out, "src/worker.js"), "w", encoding="utf-8").write(live)
shutil.copy2(os.path.join(SRC, "worker.live.js"), os.path.join(out, "src/worker.live.js"))
# live B0 modules (module_drift splits the live B0 block on each module's first line)
run([sys.executable, os.path.join(HERE, "module_drift.py"), "--no-fetch", "--extract", os.path.join(out, "live")], check=False)
need = ["b0_deals", "b0_agent_app", "b0_brand", "b0_docs", "b0_library", "b0_agent_client"]
missing = [m for m in need if not os.path.exists(os.path.join(out, "live", m + ".js"))]
if missing: sys.exit("FAILED: could not extract live modules " + ", ".join(missing))
for m in ("b0_deals", "b0_brand", "b0_docs", "b0_library", "b0_agent_app"): shutil.copy2(os.path.join(out, "live", m + ".js"), os.path.join(out, "src", m + ".js"))
a, b = live.find("/* A5_ADMIN_START */\n"), live.find("\n/* A5_ADMIN_END */")
if a < 0 or b < 0: sys.exit("FAILED: live A5 block not found")
open(os.path.join(out, "src/a5_admin.js"), "w", encoding="utf-8").write(live[a + len("/* A5_ADMIN_START */\n"):b] + "\n")
shutil.copy2(os.path.join(SRC, "b0_team.js"), os.path.join(out, "src/b0_team.js"))
client = open(os.path.join(SRC, "b0_agent_client.js"), encoding="utf-8").read(); live_client = open(os.path.join(out, "live/b0_agent_client.js"), encoding="utf-8").read()
B4B = "/* B4b (2026-11-24): never raw JSON */"
if B4B in client and B4B not in live_client:
    lines = client.split("\n"); idx = [i for i, l in enumerate(lines) if B4B in l]
    if len(idx) != 1: sys.exit("FAILED: B4b card line found %d times in the repo client" % len(idx))
    lines[idx[0]] = '    return h("div", { class: "card" }, JSON.stringify(c));'
    if lines[idx[0]] not in live_client: sys.exit("FAILED: live client has neither the B4b card nor the old JSON fallback")
    client = "\n".join(lines); print("client: B4b generic card is not live yet -> live line kept (another chat ships it)")
open(os.path.join(out, "src/b0_agent_client.js"), "w", encoding="utf-8").write(client)
print("live: deals, brand, docs, library, app (+hunks), A5 (+routes) · repo: b0_team, b0_agent_client")

# 3. chat-2 hunks onto the live app module + live A5
step("chat-2 hunks")
r = run([sys.executable, os.path.join(HERE, "release_chat2_hunks.py"), os.path.join(out, "src")], check=False)
print(r.stdout.strip() + r.stderr.strip())
if r.returncode != 0 or "NOT WRITTEN" in r.stdout: sys.exit("FAILED: a chat-2 hunk did not apply cleanly to the live text (see above)")

# 4. splice: only the A5 and B0 blocks change
step("splice")
for p in ("patch_a5_admin.py", "patch_b0_agent.py"): print(run([sys.executable, os.path.join(out, "scripts", p)], cwd=out).stdout.strip())

# 5. gates
step("ESLint")
r = run(["zsh", os.path.join(HERE, "eslint_check.sh"), os.path.join(out, "src/worker.js")], check=False); print((r.stdout + r.stderr).strip()[-2000:])
if r.returncode != 0: sys.exit("FAILED: ESLint")
step("served /app.js and /sw.js")
probe = os.path.join(out, "probe.mjs")
open(probe, "w").write('''import fs from "fs";
const w = (await import(process.argv[2])).default;
for (const p of ["/app.js", "/sw.js"]) {
  const r = await w.fetch(new Request("https://app.nrgtech.ca" + p), {}, { waitUntil() {} });
  fs.writeFileSync(process.argv[3] + p.replace("/", "/served-"), await r.text());
  console.log(p, r.status, r.headers.get("cache-control"));
}
''')
r = run([NODE, probe, "file://" + os.path.join(out, "src/worker.js"), out], check=False); print((r.stdout + r.stderr).strip()[-800:])
if r.returncode != 0: sys.exit("FAILED: could not render /app.js and /sw.js")
for f in ("served-app.js", "served-sw.js"):
    c = run([NODE, "--check", os.path.join(out, f)], check=False); print(f, "node --check", "OK" if c.returncode == 0 else "FAILED\n" + c.stderr[-600:])
    if c.returncode != 0: sys.exit("FAILED: " + f + " does not parse")
app_head = open(os.path.join(out, "served-app.js")).read(60); print("app.js starts:", app_head.split("\n")[0])

# 6. drift of the release against live
step("drift: release vs live (expected: b0_agent_app [chat-2 hunks], b0_team NEW, b0_agent_client)")
r = run([sys.executable, os.path.join(out, "scripts/module_drift.py"), "--no-fetch"], check=False); print(r.stdout.strip())
outside = live.split("/* B0_AGENT_START */")[0]; rel = open(os.path.join(out, "src/worker.js"), encoding="utf-8").read()
def strip_a5(t): a, b = t.find("/* A5_ADMIN_START */"), t.find("/* A5_ADMIN_END */"); return t[:a] + t[b:]
print("outside B0 + A5:", "same as live" if strip_a5(rel.split("/* B0_AGENT_START */")[0]) == strip_a5(outside) else "DIFFERS (unexpected)")
step("DONE  deployable file: " + os.path.join(out, "src/worker.js"))
