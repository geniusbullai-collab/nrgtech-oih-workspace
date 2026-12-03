#!/bin/zsh
# Read-only diagnostic for the OIH Worker (oih-ai-search) on the OIH Cloudflare account.
#   1. KV operations today (free plan: 1,000 writes/day and 1,000 deletes/day, reset 00:00 UTC)
#   2. Worker invocations today by trigger type (fetch / cron) and outcome
#   3. Cron CPU + exceededResources, last 24 h (every cron run, exact, from workersInvocationsScheduled)
#   4. Workers plan / CPU limit as far as the saved token can read it, plus the cron schedule
# Optional: KV_DIAG_END=2026-11-23T05:00:00Z zsh _checks/kv_diag.sh  -> sections 1-3 for the 24 h before that time.
# Token: OIH_CF_API_TOKEN in ~/.config/nrgtech/credentials.env. The token is read inside Python and never printed.
# Nothing here writes anything: GraphQL queries and GET requests only.
# History: 2026-11-03 first version. 2026-11-24 rewrite: Cloudflare renamed the GraphQL dataset
# workersInvocationsAdaptiveGroups -> workersInvocationsAdaptive (dimension eventType = fetch/cron),
# /workers/subscription now 404s (plan read via /subscriptions needs Billing Read, which this token lacks),
# and section 3 added for the exceededResources (CPU limit) investigation.
set -u
exec python3 - <<'PY'
import json, re, os, sys, datetime as dt, urllib.request, urllib.error

ACC = "bba261f11dc077c63d4f202002ae133a"
KV = "bdd4f000d31e434d9c31dd839ef6c441"
SCRIPT = "oih-ai-search"
CRED = os.path.expanduser("~/.config/nrgtech/credentials.env")  # OIH_CF_API_TOKEN lives only here (2026-12-03)
try:
    m = re.search(r"^OIH_CF_API_TOKEN=[\"']?([^\"'\s]+)", open(CRED).read(), re.M)
except OSError:
    m = None
if not m:
    print("No Cloudflare token found in the usual place; nothing checked."); sys.exit(1)
TOK = m.group(1)
API = "https://api.cloudflare.com/client/v4"

def call(path, body=None):
    req = urllib.request.Request(API + path, data=(json.dumps(body).encode() if body is not None else None),
                                 headers={"Authorization": "Bearer " + TOK, "content-type": "application/json",
                                          "user-agent": "oih-kv-diag/2"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        try: return json.load(e)
        except Exception: return {"success": False, "errors": [{"message": "HTTP %s" % e.code}]}
    except Exception as e:
        return {"success": False, "errors": [{"message": str(e)[:200]}]}

def gql(q):
    d = call("/graphql", {"query": q})
    if d.get("errors"):
        print("   GraphQL error:", json.dumps(d["errors"])[:300]); return None
    return d["data"]["viewer"]["accounts"][0]

def pct(v, p):
    v = sorted(v)
    return v[min(len(v) - 1, int(p * len(v)))] if v else 0

now = dt.datetime.now(dt.timezone.utc)
if os.environ.get("KV_DIAG_END"):  # optional: look at an older 24 h window, e.g. KV_DIAG_END=2026-11-23T05:00:00Z
    now = dt.datetime.strptime(os.environ["KV_DIAG_END"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc)
today = now.strftime("%Y-%m-%d")
since = (now - dt.timedelta(hours=24)).strftime("%Y-%m-%dT%H:%M:%SZ")
nowz = now.strftime("%Y-%m-%dT%H:%M:%SZ")

print(f"== 1. KV operations today ({today} UTC, resets 00:00 UTC) on namespace {KV[:8]}")
a = gql('{ viewer { accounts(filter:{accountTag:"%s"}) { kvOperationsAdaptiveGroups(limit:20, filter:{date:"%s", namespaceId:"%s"}) { dimensions { actionType } sum { requests } } } } }' % (ACC, today, KV))
if a is not None:
    rows = a["kvOperationsAdaptiveGroups"]
    if not rows: print("   no KV operations recorded yet today")
    for g in sorted(rows, key=lambda g: g["dimensions"]["actionType"]):
        t, n = g["dimensions"]["actionType"], g["sum"]["requests"]
        cap = f"  ({n/10:.0f}% of the 1,000/day free-plan cap)" if t in ("write", "delete") else ""
        print(f"   {t:<8} {n:>7}{cap}")

print(f"\n== 2. Worker invocations today ({today} UTC) by trigger and outcome  [Cloudflare samples busy groups; counts are estimates]")
a = gql('{ viewer { accounts(filter:{accountTag:"%s"}) { workersInvocationsAdaptive(limit:100, filter:{date:"%s", scriptName:"%s"}) { dimensions { eventType status } sum { requests errors } quantiles { cpuTimeP50 cpuTimeP99 } } } } }' % (ACC, today, SCRIPT))
if a is not None:
    rows = sorted(a["workersInvocationsAdaptive"], key=lambda g: (g["dimensions"]["eventType"], -g["sum"]["requests"]))
    if not rows: print("   no invocations recorded yet today")
    print(f"   {'trigger':<8} {'outcome':<22} {'requests':>9} {'errors':>7} {'CPU p50 ms':>11} {'CPU p99 ms':>11}")
    for g in rows:
        d, s, q = g["dimensions"], g["sum"], g["quantiles"]
        print(f"   {d['eventType']:<8} {d['status']:<22} {s['requests']:>9} {s['errors']:>7} {q['cpuTimeP50']/1000:>11.1f} {q['cpuTimeP99']/1000:>11.1f}")

print(f"\n== 3. Cron CPU + exceededResources, last 24 h ({since} -> {nowz})")
a = gql('{ viewer { accounts(filter:{accountTag:"%s"}) { workersInvocationsScheduled(limit:1000, filter:{datetime_geq:"%s", datetime_leq:"%s", scriptName:"%s"}, orderBy:[datetime_ASC]) { datetime cron status cpuTimeUs } } } }' % (ACC, since, nowz, SCRIPT))
if a is not None:
    runs = a["workersInvocationsScheduled"]
    ok = [r["cpuTimeUs"] / 1000 for r in runs if r["status"] == "success"]
    bad = [r for r in runs if r["status"] != "success"]
    ex = [r for r in bad if r["status"] == "exceededResources"]
    crons = sorted({r["cron"] for r in runs})
    print(f"   cron trigger(s): {', '.join(crons) or 'none'}   runs: {len(runs)} (expected {24*12} for */5)")
    print(f"   success: {len(ok)}   exceededResources (CPU limit): {len(ex)}   other failures: {len(bad)-len(ex)}" +
          (f" {sorted({r['status'] for r in bad if r['status']!='exceededResources'})}" if len(bad) > len(ex) else ""))
    if ok: print(f"   CPU per successful run, ms: p50 {pct(ok,.5):.1f}  p90 {pct(ok,.9):.1f}  p99 {pct(ok,.99):.1f}  max {max(ok):.1f}")
    if ex: print(f"   CPU at kill, ms: p50 {pct([r['cpuTimeUs']/1000 for r in ex],.5):.1f}  (10.0 = the free-plan 10 ms limit)")
    by_h = {}
    for r in runs:
        h = r["datetime"][:13]; by_h.setdefault(h, [0, 0]); by_h[h][0] += 1; by_h[h][1] += r["status"] == "exceededResources"
    badh = [(h, v) for h, v in sorted(by_h.items()) if v[1]]
    if badh:
        print("   hours with CPU-limit kills (UTC hour: killed/runs):", ", ".join(f"{h[5:]}h {v[1]}/{v[0]}" for h, v in badh))
    streak = 0
    for r in reversed(runs):
        if r["status"] == "success": break
        streak += 1
    last = runs[-1] if runs else None
    if last: print(f"   latest run {last['datetime']}: {last['status']}" + (f"  — {streak} failed in a row right now" if streak else ""))
    a2 = gql('{ viewer { accounts(filter:{accountTag:"%s"}) { workersInvocationsAdaptive(limit:50, filter:{datetime_geq:"%s", datetime_leq:"%s", scriptName:"%s", status:"exceededResources"}) { dimensions { eventType } sum { requests } } } } }' % (ACC, since, nowz, SCRIPT))
    if a2 is not None:
        tot = {g["dimensions"]["eventType"]: g["sum"]["requests"] for g in a2["workersInvocationsAdaptive"]}
        print(f"   exceededResources by trigger (adaptive dataset): cron {tot.get('cron',0)}  fetch {tot.get('fetch',0)}" +
              "".join(f"  {k} {v}" for k, v in tot.items() if k not in ("cron", "fetch")))

print("\n== 4. Workers plan and CPU limit")
d = call(f"/accounts/{ACC}/subscriptions")
if d.get("success"):
    subs = [s for s in d.get("result") or [] if "worker" in json.dumps(s.get("rate_plan", {})).lower()]
    print("   subscriptions:", ", ".join((s.get("rate_plan") or {}).get("id", "?") for s in subs) or "no Workers subscription listed (= Workers Free)")
else:
    print("   plan: not readable with this token (/subscriptions needs Account > Billing: Read):", (d.get("errors") or [{}])[0].get("message", "?"))
d = call(f"/accounts/{ACC}/workers/scripts/{SCRIPT}/settings")
if d.get("success"):
    r = d["result"]
    lim = (r.get("limits") or {}).get("cpu_ms")
    print(f"   script usage_model: {r.get('usage_model')}   custom CPU limit: {str(lim)+' ms' if lim else 'none set'}   Workers Logs persisted: {((r.get('observability') or {}).get('logs') or {}).get('persist')}")
else:
    print("   script settings not readable:", (d.get("errors") or [{}])[0].get("message", "?"))
d = call(f"/accounts/{ACC}/workers/scripts/{SCRIPT}/schedules")
if d.get("success"):
    print("   cron schedule:", ", ".join(s["cron"] for s in d["result"].get("schedules", [])) or "none")
else:
    print("   schedule not readable:", (d.get("errors") or [{}])[0].get("message", "?"))
print("   note: runs killed at exactly 10.0 ms CPU (section 3) = the Workers Free per-invocation limit; on Workers Paid the default is 30 s.")
PY
