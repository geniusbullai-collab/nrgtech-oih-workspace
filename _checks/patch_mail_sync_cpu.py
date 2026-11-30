#!/usr/bin/env python3
"""Cron CPU (2026-11-24): make the OIH 5-minute cron cheaper and say what each job costs.

Measured offline (scratch harness, live source, live D1 row counts): on an ordinary tick the mailbox sync
issues 43 of the cron's 44 subrequests, 41 of them to Follow Up Boss (1 events call + up to 40 person
lookups) just to rebuild the "known contacts" set, and it re-runs the HTML repair + rematch passes
(3 queries, 50 rows decoded) every 5 minutes. This patch changes the cron path only:
  - the FUB part of the known-contacts set is cached in D1 app_state (msgraph:fub_emails) and reused by the
    cron for up to 30 minutes; the D1 contacts (inquiries, activity, subscribers, HAIPA drafts) are still
    read fresh every run. "Sync now" / "Import older mail" (any reason other than "cron") pull FUB live,
    exactly as before, and refresh the cache.
  - repairHtmlBodies + the rematch pass run on the cron at most once an hour (app_state
    msgraph:maintenance_at); manual syncs still run them every time.
  - scheduled() logs one line per tick: "[cron] health=..ms mail=..ms learn=..ms ... total=..ms" (wall ms,
    Workers only advances the clock on I/O), and a job that throws no longer rejects the whole Promise.all.
Nothing else changes; no KV writes are added (app_state is D1).

Usage (paths are required on purpose, so the root files are never patched by accident):
  python3 _checks/patch_mail_sync_cpu.py <worker.js> [<smoke.cjs>]            apply (idempotent)
  python3 _checks/patch_mail_sync_cpu.py <worker.js> [<smoke.cjs>] --remove   restore the original bytes
  python3 _checks/patch_mail_sync_cpu.py <worker.js> [<smoke.cjs>] --check    exit 0 applied, 1 absent, 2 partial

Every changed region sits between "CRON-CPU:BEGIN <name>" / "CRON-CPU:END <name>" marker lines. Insert
blocks go directly above their anchor line; replace blocks swap out their exact original text (kept in
this file, so --remove puts it back byte for byte). A missing or duplicated anchor stops the run.
"""
import sys

TAG = "CRON-CPU"

# ---------------------------------------------------------------- worker.js
FUB_CACHE = r'''// Cron CPU (2026-11-24): the Follow Up Boss half of the known-contacts set costs one events call plus up
// to 40 person lookups, which was most of every 5-minute tick's subrequests and CPU. The cron reuses the
// FUB emails from D1 app_state for up to MAIL_SYNC_FUB_CACHE_MS; manual syncs pass maxAgeMs 0 (live pull,
// which also refreshes the cache). An empty answer is never cached: fetchFubInquiries returns [] on any
// FUB failure, so an outage falls back to the last good list instead of forgetting every FUB contact.
const MAIL_SYNC_FUB_CACHE_KEY = "msgraph:fub_emails";
const MAIL_SYNC_FUB_CACHE_MS = 30 * 60 * 1000;
const MAIL_SYNC_MAINT_KEY = "msgraph:maintenance_at";
const MAIL_SYNC_MAINT_EVERY_MS = 60 * 60 * 1000;
async function fubKnownEmails(env, { maxAgeMs = 0 } = {}) {
  let cached = null;
  try { const raw = await appStateGet(env, MAIL_SYNC_FUB_CACHE_KEY); cached = raw ? JSON.parse(raw) : null; } catch (err) { cached = null; }
  if (cached && !Array.isArray(cached.emails)) cached = null;
  if (cached && maxAgeMs > 0 && Date.now() - (Number(cached.at) || 0) < maxAgeMs) return cached.emails;
  const fub = await fetchFubInquiries(env, new Set());
  const emails = Array.from(new Set((fub || []).map((i) => String(i.email || "").trim().toLowerCase()).filter((e) => e.includes("@"))));
  if (!emails.length && cached) return cached.emails;
  if (emails.length) await appStateSet(env, MAIL_SYNC_FUB_CACHE_KEY, JSON.stringify({ at: Date.now(), emails }));
  return emails;
}
'''

KNOWN_SIG_OLD = "async function loadKnownContactEmails(env) {\n"
KNOWN_SIG_NEW = "async function loadKnownContactEmails(env, { fubMaxAgeMs = 0 } = {}) {\n"

KNOWN_FUB_OLD = "  try { const fub = await fetchFubInquiries(env, new Set()); for (const i of fub || []) add(i.email); } catch (err) { /* FUB optional */ }\n"
KNOWN_FUB_NEW = "  try { for (const e of await fubKnownEmails(env, { maxAgeMs: fubMaxAgeMs })) add(e); } catch (err) { /* FUB optional */ }\n"

SYNC_HEAD_OLD = """    const known = await loadKnownContactEmails(env);
    try { status.repaired = await repairHtmlBodies(env); } catch (err) { /* best effort */ }
"""
SYNC_HEAD_NEW = """    const isCron = reason === "cron";
    const known = await loadKnownContactEmails(env, { fubMaxAgeMs: isCron ? MAIL_SYNC_FUB_CACHE_MS : 0 });
    // The HTML repair and the rematch pass are housekeeping: hourly on the cron, every time on "Sync now".
    let maintain = !isCron;
    if (isCron) { try { maintain = Date.now() - (Number(await appStateGet(env, MAIL_SYNC_MAINT_KEY)) || 0) >= MAIL_SYNC_MAINT_EVERY_MS; } catch (err) { maintain = true; } }
    status.maintenance = maintain;
    if (maintain) { try { status.repaired = await repairHtmlBodies(env); } catch (err) { /* best effort */ } }
"""

REMATCH_OLD = """      const pending = await env.OIH_DB.prepare("SELECT * FROM mailbox_messages WHERE matched = 0 AND direction = 'inbound' ORDER BY received_at DESC LIMIT 50").all();
"""
REMATCH_NEW = """      const pending = maintain ? await env.OIH_DB.prepare("SELECT * FROM mailbox_messages WHERE matched = 0 AND direction = 'inbound' ORDER BY received_at DESC LIMIT 50").all() : { results: [] };
"""

MAINT_STAMP = """    if (maintain && isCron) await appStateSet(env, MAIL_SYNC_MAINT_KEY, String(Date.now()));
"""

SCHED_OLD = """    ctx.waitUntil(Promise.all([handleScheduledHealthCheck(env), syncMailboxToInquiries(env, { reason: "cron" }), runEngineLearningTick(env), runListingTrackerTick(env), runVideoStudioTick(env), runVideoStudioPublishTick(env), runSavedSearchTick(env), runOccasionDigestTick(env)]));
"""
SCHED_NEW = """    // One log line per tick with each job's wall time (2026-11-24), so Workers Logs show which job is slow.
    // A job that throws is reported in that line instead of rejecting the whole tick.
    const tickStart = Date.now();
    const timed = (name, run) => { const s = Date.now(); return Promise.resolve().then(run).then(() => name + "=" + (Date.now() - s) + "ms", (err) => name + "=" + (Date.now() - s) + "ms!" + String((err && err.message) || err).slice(0, 80)); };
    ctx.waitUntil(Promise.all([
      timed("health", () => handleScheduledHealthCheck(env)),
      timed("mail", () => syncMailboxToInquiries(env, { reason: "cron" })),
      timed("learn", () => runEngineLearningTick(env)),
      timed("tracker", () => runListingTrackerTick(env)),
      timed("video", () => runVideoStudioTick(env)),
      timed("publish", () => runVideoStudioPublishTick(env)),
      timed("search", () => runSavedSearchTick(env)),
      timed("occasions", () => runOccasionDigestTick(env)),
    ]).then((parts) => console.log("[cron] " + parts.join(" ") + " total=" + (Date.now() - tickStart) + "ms")));
"""

# ---------------------------------------------------------------- smoke.cjs
SMOKE_EXPOSE = """EXPOSE.push('syncMailboxToInquiries', 'loadKnownContactEmails', 'fubKnownEmails', 'MAIL_SYNC_FUB_CACHE_KEY', 'MAIL_SYNC_MAINT_KEY', 'MAIL_SYNC_FUB_CACHE_MS');
"""

SMOKE_CHECK = r"""  await check('Cron CPU (2026-11-24): FUB contacts cached 30 min, repair/rematch hourly on cron, per-job log line', async () => {
    const state = new Map(); const sqls = [];
    const stmt = (sql, args) => ({
      bind: (...a) => stmt(sql, a),
      first: async () => { sqls.push(sql); if (/FROM app_state/.test(sql)) { const r = state.get(args[0]); return r ? { value: r, expires_at: null } : null; } return null; },
      all: async () => { sqls.push(sql); return { results: [] }; },
      run: async () => { sqls.push(sql); if (/^INSERT INTO app_state/.test(sql)) state.set(args[0], args[1]); return { meta: {} }; },
    });
    const db = { prepare: (sql) => stmt(sql, []), batch: async () => [] };
    const calls = [];
    const realFetch = ctx.fetch, realConsole = ctx.console; const logs = [];
    ctx.fetch = async (u) => {
      const url = String(u && u.url || u); calls.push(url);
      if (url.includes('followupboss.com/v1/events')) return new Response(JSON.stringify({ events: [{ id: 1, personId: 7, source: 'Zillow', person: { name: 'A B', emails: [{ value: 'Fub.Only@Example.com' }] } }] }));
      if (url.includes('graph.microsoft.com')) return new Response(JSON.stringify({ value: [], '@odata.deltaLink': 'https://graph.microsoft.com/v1.0/delta?t=1' }));
      return new Response('{}');
    };
    try {
      const env = { OIH_DB: db, FUB_API_KEY: 'k', MS_GRAPH_TENANT_ID: 't', MS_GRAPH_CLIENT_ID: 'c', MS_GRAPH_CLIENT_SECRET: 's', MS_GRAPH_MAILBOX: 'narges@ottawaidealhomes.ca', BLOG_KV: { get: async (k) => (k === 'msgraph:token' ? 'tok' : null), put: async () => {}, delete: async () => {} } };
      const fubCalls = () => calls.filter((u) => u.includes('followupboss.com')).length;
      const rematchQueries = () => sqls.filter((s) => /matched = 0 AND direction = 'inbound'/.test(s)).length;
      const s1 = await T.syncMailboxToInquiries(env, { reason: 'cron' });
      assert(s1.ok && s1.maintenance === true, 'first cron run must do the hourly housekeeping: ' + JSON.stringify(s1));
      assert.equal(fubCalls(), 1, 'first cron run pulls FUB once');
      assert.equal(rematchQueries(), 1, 'first cron run rematches');
      assert.deepEqual(JSON.parse(state.get(T.MAIL_SYNC_FUB_CACHE_KEY)).emails, ['fub.only@example.com'], 'FUB emails cached in app_state');
      assert(state.get(T.MAIL_SYNC_MAINT_KEY), 'maintenance time stamped');
      const s2 = await T.syncMailboxToInquiries(env, { reason: 'cron' });
      assert(s2.ok && s2.maintenance === false, 'second cron run inside the hour skips housekeeping');
      assert.equal(fubCalls(), 1, 'second cron run must reuse the cached FUB emails (no FUB call)');
      assert.equal(rematchQueries(), 1, 'second cron run must not rematch');
      assert((await T.loadKnownContactEmails(env, { fubMaxAgeMs: T.MAIL_SYNC_FUB_CACHE_MS })).has('fub.only@example.com'), 'cached FUB contact still known');
      const s3 = await T.syncMailboxToInquiries(env, { reason: 'manual:info@nrgtech.ca' });
      assert(s3.ok && s3.maintenance === true && fubCalls() === 2 && rematchQueries() === 2, 'Sync now must pull FUB live and run housekeeping');
      state.set(T.MAIL_SYNC_FUB_CACHE_KEY, JSON.stringify({ at: Date.now() - T.MAIL_SYNC_FUB_CACHE_MS - 1000, emails: ['old@example.com'] }));
      await T.loadKnownContactEmails(env, { fubMaxAgeMs: T.MAIL_SYNC_FUB_CACHE_MS });
      assert.equal(fubCalls(), 3, 'a cache older than 30 min must be refreshed');
      ctx.fetch = async () => new Response('down', { status: 503 });
      state.set(T.MAIL_SYNC_FUB_CACHE_KEY, JSON.stringify({ at: 1, emails: ['kept@example.com'] }));
      assert((await T.loadKnownContactEmails(env, { fubMaxAgeMs: T.MAIL_SYNC_FUB_CACHE_MS })).has('kept@example.com'), 'a FUB outage must keep the last good list');
      assert.equal(JSON.parse(state.get(T.MAIL_SYNC_FUB_CACHE_KEY)).emails[0], 'kept@example.com', 'an outage must not overwrite the cache');
      // scheduled(): all eight jobs still run, one log line with every job's time, a throwing job does not reject the tick
      const sch = src.slice(src.indexOf('async scheduled(event, rawEnv, ctx)'), src.indexOf('async scheduled(event, rawEnv, ctx)') + 2500);
      for (const fn of ['handleScheduledHealthCheck(env)', 'syncMailboxToInquiries(env, { reason: "cron" })', 'runEngineLearningTick(env)', 'runListingTrackerTick(env)', 'runVideoStudioTick(env)', 'runVideoStudioPublishTick(env)', 'runSavedSearchTick(env)', 'runOccasionDigestTick(env)'])
        assert(sch.includes(fn), 'scheduled() lost ' + fn);
      ctx.console = Object.assign({}, realConsole, { log: (...a) => logs.push(a.join(' ')), error: () => {} });
      let tick; await ctx.__wk.scheduled({}, {}, { waitUntil: (p) => { tick = p; } }); await tick;
      const line = logs.find((l) => l.startsWith('[cron] '));
      assert(line && ['health=', 'mail=', 'learn=', 'tracker=', 'video=', 'publish=', 'search=', 'occasions=', 'total='].every((k) => line.includes(k)), 'per-job log line missing: ' + line);
    } finally { ctx.fetch = realFetch; ctx.console = realConsole; }
  });

"""

# (name, kind, anchor/original, content)   kind: "insert" = block above the anchor line, "replace" = swap the original
WORKER_BLOCKS = [
    ("fub-cache", "insert", KNOWN_SIG_OLD, FUB_CACHE),
    ("known-signature", "replace", KNOWN_SIG_OLD, KNOWN_SIG_NEW),
    ("known-fub", "replace", KNOWN_FUB_OLD, KNOWN_FUB_NEW),
    ("sync-head", "replace", SYNC_HEAD_OLD, SYNC_HEAD_NEW),
    ("rematch-gate", "replace", REMATCH_OLD, REMATCH_NEW),
    ("maint-stamp", "insert", "    let processed = 0;\n    for (const folder of MSGRAPH_FOLDERS) {\n", MAINT_STAMP),
    ("scheduled", "replace", SCHED_OLD, SCHED_NEW),
]
# Three older smoke pins matched the one-line Promise.all literally; they now check that the same ticks are
# still called inside scheduled(), whatever its shape.
SCHED_SLICE = "src.slice(src.indexOf('async scheduled(event, rawEnv, ctx)'), src.indexOf('async scheduled(event, rawEnv, ctx)') + 2500)"
PIN_OCC_OLD = "    assert(src.includes('runSavedSearchTick(env), runOccasionDigestTick(env)]))'), 'cron not wired');\n"
PIN_OCC_NEW = "    { const sch = " + SCHED_SLICE + "; assert(sch.includes('runSavedSearchTick(env)') && sch.includes('runOccasionDigestTick(env)'), 'cron not wired'); }\n"
PIN_VS_OLD = r"""    assert(src.includes('runVideoStudioTick(env)') && /runVideoStudioTick\(env\), runVideoStudioPublishTick\(env\)(, run\w+Tick\(env\))*\]\)\)/.test(src), 'cron tick not wired');
"""
PIN_VS_NEW = "    { const sch = " + SCHED_SLICE + "; assert(sch.includes('runVideoStudioTick(env)') && sch.includes('runVideoStudioPublishTick(env)'), 'cron tick not wired'); }\n"
PIN_PUB_OLD = r"""    assert(/runVideoStudioPublishTick\(env\)(, run\w+Tick\(env\))*\]\)\)/.test(src), 'publish tick not wired');
"""
PIN_PUB_NEW = "    { const sch = " + SCHED_SLICE + "; assert(sch.includes('runVideoStudioPublishTick(env)'), 'publish tick not wired'); }\n"

SMOKE_BLOCKS = [
    ("smoke-expose", "insert", "let src = fs.readFileSync(WORKER, 'utf8');\n", SMOKE_EXPOSE),
    ("smoke-check", "insert", "  finished = true;\n", SMOKE_CHECK),
    ("smoke-pin-occasions", "replace", PIN_OCC_OLD, PIN_OCC_NEW),
    ("smoke-pin-video", "replace", PIN_VS_OLD, PIN_VS_NEW),
    ("smoke-pin-publish", "replace", PIN_PUB_OLD, PIN_PUB_NEW),
]


def markers(name, indent):
    return f"{indent}// {TAG}:BEGIN {name}\n", f"{indent}// {TAG}:END {name}\n"


def find_block(s, name):
    b = s.find(f"// {TAG}:BEGIN {name}\n")
    if b == -1:
        return None
    e = s.find(f"// {TAG}:END {name}\n", b)
    assert e != -1, f"{name}: BEGIN without END"
    start = s.rfind("\n", 0, b) + 1
    end = s.find("\n", e) + 1
    return start, end


def indent_of(text):
    first = text.split("\n", 1)[0]
    return first[: len(first) - len(first.lstrip())]


def apply(s, blocks):
    for name, kind, anchor, content in blocks:
        loc = find_block(s, name)
        if loc:  # already applied: rewrite what is between the markers (keeps re-runs idempotent)
            start, end = loc
            b, e = markers(name, indent_of(s[start:end]))
            s = s[:start] + b + content + e + s[end:]
            continue
        n = s.count(anchor)
        assert n == 1, f"{name}: anchor found {n} times (expected 1): {anchor[:100]!r}"
        at = s.index(anchor)
        assert s.rfind("\n", 0, at) + 1 == at, f"{name}: anchor does not start a line"
        b, e = markers(name, indent_of(anchor))
        if kind == "insert":
            s = s[:at] + b + content + e + s[at:]
        else:
            s = s[:at] + b + content + e + s[at + len(anchor):]
    return s


def remove(s, blocks):
    for name, kind, anchor, _ in blocks:
        loc = find_block(s, name)
        if loc:
            s = s[: loc[0]] + ("" if kind == "insert" else anchor) + s[loc[1]:]
    return s


def status(s, blocks):
    found = [find_block(s, n) is not None for n, _, _, _ in blocks]
    return "applied" if all(found) else ("absent" if not any(found) else "partial")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    if len(args) not in (1, 2):
        print(__doc__)
        sys.exit(64)
    targets = [(args[0], WORKER_BLOCKS)] + ([(args[1], SMOKE_BLOCKS)] if len(args) == 2 else [])
    if "--check" in flags:
        sts = []
        for path, blocks in targets:
            st = status(open(path, encoding="utf-8").read(), blocks)
            print(f"CRON-CPU {st}: {path}")
            sts.append(st)
        sys.exit(0 if all(x == "applied" for x in sts) else (1 if all(x == "absent" for x in sts) else 2))
    # validate every target before writing any (a missing anchor must not leave one file patched)
    outs = []
    for path, blocks in targets:
        s = open(path, encoding="utf-8").read()
        outs.append((path, blocks, s, remove(s, blocks) if "--remove" in flags else apply(s, blocks)))
    for path, blocks, s, out in outs:
        if out == s:
            print(f"CRON-CPU {'remove' if '--remove' in flags else 'apply'}: no change ({status(s, blocks)}): {path}")
            continue
        open(path, "w", encoding="utf-8").write(out)
        print(f"CRON-CPU {'removed from' if '--remove' in flags else 'applied to'} {path} ({status(out, blocks)})")


if __name__ == "__main__":
    main()
