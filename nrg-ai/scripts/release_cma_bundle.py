#!/usr/bin/env python3
"""Stack the cma_revise bundle (and the seller-automations module) on top of Rome's market/archive release. Deploys nothing,
takes no lock, and never writes into nrg-ai/src: everything goes to --out.

  python3 scripts/release_cma_bundle.py (--modules-from DIR | --live src/worker.live.js) --out DIR [--docs FILE] [--showings FILE]

  --modules-from DIR  the B0 module files of a market/archive release (release_market_archive.py's <out>/mods): LIVE modules with its
                      three patches applied. The script checks it really is that release (the market lines must be there).
  --live FILE         instead of --modules-from: cut that release first (runs release_market_archive.py --live FILE --out <out>/market).
                      Only src/worker.live.js is accepted, because release_market_archive.py copies any other file into src/.
                      The live worker is also the base of the spliced worker.js (everything outside the B0 block stays live).
  --out DIR           output tree: DIR/mods/<module>.js, DIR/scripts/journey_test.py, DIR/src/worker.js, DIR/MANIFEST.txt (sha256 per file)
  --docs FILE         this task's b0_docs.js (default src/b0_docs.js, read only)
  --showings FILE     chat 3's b0_showings.js (default src/b0_showings.js, read only)

Order (QA R2, 2026-11-29): 1. the market/archive release; 2. hooks H1-H9 of scripts/cma_revise_hooks.md, in order (H1-H5 and H9 into
b0_agent_app.js, H6 into b0_agent_client.js, H7-H8 into a copy of scripts/journey_test.py); 3. our b0_docs.js on top; 4. b0_showings.js with
scripts/showings_hooks.md: H1-H16 are already in live (each is checked by a marker), H17 + H17b (agApprovalSend claim, agGraph notSent) are
applied by replacing the whole function, as test_showings_local.mjs does. Every `find` text / function anchor must occur exactly once, and a
hook already present stops the run (it would be applied twice); any miss stops with exit 1. Then the B0 block is spliced exactly as
patch_b0_agent.py does (same module order, build stamp and icons) into a copy of the live worker, and the worker, /app.js and /sw.js are
syntax-checked. Run the gates and harnesses on the result yourself (see cma_revise_hooks.md)."""
import os, sys, re, shutil, subprocess, hashlib, base64, datetime

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); SRC = os.path.join(ROOT, "src")
NODE = os.environ.get("NODE", "/Users/roozbeh/.local/node/bin/node")
ORDER = ["b0_deals", "b0_showings", "b0_agent_app", "b0_brand", "b0_docs", "b0_library", "b0_team", "b0_agent_client"]  # = patch_b0_agent.py
START, END = "/* B0_AGENT_START */", "/* B0_AGENT_END */"
CMA_HOOK_FILES = {1: "b0_agent_app", 2: "b0_agent_app", 3: "b0_agent_app", 4: "b0_agent_app", 5: "b0_agent_app", 9: "b0_agent_app", 6: "b0_agent_client", 7: "journey", 8: "journey"}
CMA_HOOK_ORDER = [1, 2, 3, 4, 5, 6, 7, 8, 9]
MARKET_MARKERS = ['const AG_DESC_MARKET = "MLS® feed only: market statistics']  # added by release_market_archive/b0_agent_app.patch
# showings_hooks.md H1-H16: already in live; each must be present exactly as below (H14 is optional and not applied)
SHOWINGS_PRESENT = [
  ("H1", "patch", '"b0_showings.js"'), ("H2", "b0_agent_app", 'typeof AG_SHOWING_TOOLS !== "undefined"'), ("H3", "b0_agent_app", 'if (typeof agShowingsTool === "function")'),
  ("H4", "b0_agent_app", 'typeof agShowingsApi === "function") return agShowingsApi'), ("H5", "b0_agent_app", 'path === "/api/showings/unsubscribe"'),
  ("H6", "b0_agent_app", "agShowTakeMail(env, tenant, user, fresh, out)"), ("H7", "b0_agent_app", 'typeof agShowJobs === "function"'),
  ("H8", "b0_agent_app", 'if (a.ref_kind && typeof agShowApprovalSent === "function")'), ("H9", "b0_agent_app", "agShowApprovalDismissed"),
  ("H10", "b0_agent_app", "ref_kind: a.ref_kind || null"), ("H11", "b0_agent_app", "agShowTodayData"), ("H12", "b0_agent_app", "SHOWINGS AND SELLER REPORTS"),
  ("H13a", "b0_agent_app", "seller_automations: typeof agShowExportRows"), ("H13b", "b0_agent_app", "replaces_approval_id = Number(body.approval_id)"),
  ("H13c", "b0_agent_app", 'typeof agShowReworkSent === "function"'), ("H13d", "b0_agent_client", "replaces_approval_id: c.replaces_approval_id"),
  ("H15", "journey", "NRG Agent seller automations"), ("H16", "b0_agent_app", "showings_now: typeof cb.showings_now")]
SHOWINGS_SWAPS = [("H17", "async function agApprovalSend(env, tenant, user, id, auto) {", "opts && opts.claimed"),
                  ("H17b", "async function agGraph(env, tenant, user, path, method, body, headers) {", "e.notSent = true; return e;")]

args = sys.argv[1:]
def opt(name, default=None):
    if name in args: i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
mods_from = opt("--modules-from"); live_arg = opt("--live"); out = opt("--out"); docs_file = opt("--docs", os.path.join(SRC, "b0_docs.js")); show_file = opt("--showings", os.path.join(SRC, "b0_showings.js"))
if args or not out or not (mods_from or live_arg): sys.exit(__doc__.split("\n\n")[1])
out = os.path.abspath(out)
if out == SRC or out.startswith(SRC + os.sep): sys.exit("FAILED: --out must not be inside nrg-ai/src")
def step(t): print("\n== " + t, flush=True)
def die(m): print("FAILED: " + m); sys.exit(1)
def read(p): return open(p, encoding="utf-8").read()
def write(p, t): os.makedirs(os.path.dirname(p), exist_ok=True); open(p, "w", encoding="utf-8").write(t)

live_file = os.path.abspath(live_arg) if live_arg else os.path.join(SRC, "worker.live.js")
if not os.path.exists(live_file): die("no live worker at " + live_file + " (run scripts/fetch_worker.sh or module_drift.py first)")
if os.path.isdir(out): shutil.rmtree(out)
os.makedirs(os.path.join(out, "mods"))

step("1. market/archive release")
if not mods_from:
    if live_file != os.path.join(SRC, "worker.live.js"): die("--live must be src/worker.live.js (release_market_archive.py copies any other file into src/); or pass --modules-from")
    r = subprocess.run([sys.executable, os.path.join(HERE, "release_market_archive.py"), "--live", live_file, "--out", os.path.join(out, "market")], capture_output=True, text=True)
    print("\n".join(l for l in r.stdout.splitlines() if l.startswith(("RELEASE", "FAILED", "b0_"))))
    if r.returncode != 0: print(r.stdout[-2000:] + r.stderr[-1000:]); die("release_market_archive.py")
    mods_from = os.path.join(out, "market", "mods")
for m in ORDER:
    p = os.path.join(mods_from, m + ".js")
    if not os.path.exists(p): die("missing " + p)
    shutil.copy2(p, os.path.join(out, "mods", m + ".js"))
mods = {m: read(os.path.join(out, "mods", m + ".js")) for m in ORDER}
for mk in MARKET_MARKERS:
    if mods["b0_agent_app"].count(mk) != 1: die("this is not the market/archive release (marker occurs %d times): %s" % (mods["b0_agent_app"].count(mk), mk))
print("market/archive release found in " + mods_from)
journey = read(os.path.join(HERE, "journey_test.py"))

step("2. cma_revise hooks H1-H9, in order")
H = read(os.path.join(HERE, "cma_revise_hooks.md"))
def pairs(n):
    a = H.find("## H%d." % n)
    if a < 0: die("hook H%d not in cma_revise_hooks.md" % n)
    b = H.find("\n## H", a + 5); end = b if b > 0 else H.find("\n---", a + 10)
    ps = re.findall(r"```find\n([\s\S]*?)\n```\s*```replace\n([\s\S]*?)\n```", H[a:end])
    if not ps: die("hook H%d has no find/replace pair" % n)
    return ps
for n in CMA_HOOK_ORDER:
    f = CMA_HOOK_FILES[n]
    for i, (find, rep) in enumerate(pairs(n)):
        txt = journey if f == "journey" else mods[f]
        c = txt.count(find)
        if c != 1: die("H%d pair %d: find text occurs %d times in %s: %s" % (n, i + 1, c, f, find[:90]))
        if rep != find and txt.count(rep) > 0: die("H%d pair %d: already applied in %s" % (n, i + 1, f))
        txt = txt.replace(find, rep)
        if f == "journey": journey = txt
        else: mods[f] = txt
        print("H%d.%d -> %s: applied (anchor found once)" % (n, i + 1, f))

step("3. b0_docs.js on top")
mods["b0_docs"] = read(docs_file); print("b0_docs <- " + docs_file)

step("4. b0_showings.js with showings_hooks.md")
SH = read(os.path.join(HERE, "showings_hooks.md"))
mods["b0_showings"] = read(show_file); print("b0_showings <- " + show_file)
patch_py = read(os.path.join(HERE, "patch_b0_agent.py"))
for hk, f, mk in SHOWINGS_PRESENT:
    txt = patch_py if f == "patch" else journey if f == "journey" else mods[f]
    if txt.count(mk) < 1: die("showings %s not present (marker missing in %s): %s" % (hk, f, mk))
    print("showings %s: present in %s" % (hk, f))
i = SH.find("## H17."); end = SH.find("\n## ", i + 5); blocks = []; a = SH.find("```js\n", i)
while 0 <= a < end: b = SH.find("\n```", a + 6); blocks.append(SH[a + 6:b]); a = SH.find("```js\n", b + 4)
if i < 0 or len(blocks) != 2: die("showings H17/H17b blocks not found (%d)" % len(blocks))
for (hk, anchor, done), block in zip(SHOWINGS_SWAPS, blocks):
    app = mods["b0_agent_app"]
    if app.count(done) > 0: die("showings %s already applied" % hk)
    if app.count(anchor) != 1: die("showings %s: anchor occurs %d times: %s" % (hk, app.count(anchor), anchor))
    s = app.index(anchor); e = app.index("\n}\n", s)
    mods["b0_agent_app"] = app[:s] + block + app[e + 2:]
    if mods["b0_agent_app"].count(done) != 1: die("showings %s did not land" % hk)
    print("showings %s: function replaced (anchor found once)" % hk)

step("5. write the merged modules and the hooked journey (never into src/)")
for m in ORDER: write(os.path.join(out, "mods", m + ".js"), mods[m])
write(os.path.join(out, "scripts", "journey_test.py"), journey.replace("os.path.dirname(os.path.abspath(__file__))", repr(HERE)))

step("6. splice the B0 block into a copy of the live worker (patch_b0_agent.py's logic)")
live = read(live_file)
if START not in live or END not in live: die("live B0 markers not found")
code = "\n\n".join(mods[m].rstrip() for m in ORDER)
icons = "".join('const AG_ICON_%s_B64 = "%s";\n' % (n, base64.b64encode(open(os.path.join(SRC, "assets", "icon-%s.png" % n), "rb").read()).decode()) for n in ("512", "192", "180"))
build = "const AG_BUILD = \"%s\"; /* set by scripts/patch_b0_agent.py at build time; /api/health reports it so the journey can wait for the new version to be live */\n" % datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ")
rel = live[:live.index(START)] + START + "\n" + build + code + "\n" + icons + END + "\n" + live[live.index(END) + len(END) + 1:]
write(os.path.join(out, "src", "worker.js"), rel); print("worker.js: %d bytes (live %d)" % (len(rel), len(live)))

step("7. checks")
r = subprocess.run([NODE, "--check", os.path.join(out, "src", "worker.js")], capture_output=True, text=True)
if r.returncode != 0: print(r.stderr[-1500:]); die("node --check worker.js")
print("node --check worker.js: OK")
chk = os.path.join(out, "served_check.mjs")
write(chk, "import { pathToFileURL } from 'url'; import fs from 'fs'; const f = process.argv[2]; fs.copyFileSync(f, f + '.mjs');\n"
  "const w = await import(pathToFileURL(f + '.mjs').href); const ctx = { waitUntil() {} };\n"
  "for (const p of ['/app.js', '/sw.js']) { const r = await w.default.fetch(new Request('https://app.nrgtech.ca' + p), {}, ctx); const t = await r.text(); new Function(t); console.log(p + ' parses (' + t.length + ' bytes)'); }\n")
r = subprocess.run([NODE, chk, os.path.join(out, "src", "worker.js")], capture_output=True, text=True); print(r.stdout.strip() or r.stderr[-800:])
if r.returncode != 0: die("served scripts")
os.remove(os.path.join(out, "src", "worker.js.mjs"))
r = subprocess.run(["python3", "-c", "import ast,sys; ast.parse(open(sys.argv[1]).read())", os.path.join(out, "scripts", "journey_test.py")], capture_output=True, text=True)
if r.returncode != 0: die("hooked journey_test.py does not parse: " + r.stderr[-300:])
print("hooked journey_test.py parses")
outside = lambda t: t[:t.index(START)] + t[t.index(END):]
if outside(rel) != outside(live): die("outside the B0 block differs from live")
print("outside the B0 block: same as live")

step("manifest")
lines = []
for p in [os.path.join("mods", m + ".js") for m in ORDER] + [os.path.join("scripts", "journey_test.py"), os.path.join("src", "worker.js")]:
    lines.append("%s  %s" % (hashlib.sha256(open(os.path.join(out, p), "rb").read()).hexdigest(), p))
write(os.path.join(out, "MANIFEST.txt"), "\n".join(lines) + "\n"); print("\n".join(lines))
print("\nBUNDLE OK: " + os.path.join(out, "src", "worker.js"))
