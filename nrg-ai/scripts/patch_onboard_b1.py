#!/usr/bin/env python3
"""B1 "Prepare a customer" (Andrade Phase 1 plan, approved by Roozbeh 2026-12-16; generic for every tenant). Marker ONBOARD-B1.

The code lives in src/b0_onboard.js (new B0 module). This script wires it in:
  scripts/patch_b0_agent.py  registers b0_onboard.js after b0_today.js
  scripts/module_drift.py    same module order
  src/a5_admin.js            routes POST /api/admin/agent/prepare, /api/admin/agent/tenants/<id>/invite|unprepare + the card on Admin → Customers
  src/b0_agent_app.js        sign-in message for a prepared user (still refused, reason no_account); the 30-day purge skips prepared, not-yet-invited users

Usage: python3 scripts/patch_onboard_b1.py [--check | --remove]
NRG_ROOT=<copy of nrg-ai> applies to a build copy instead of this repo's nrg-ai (build on a copy until the deploy window).
After applying: python3 scripts/patch_a5_admin.py && python3 scripts/patch_b0_agent.py (in the same root) to rebuild src/worker.js.
"""
import sys, os

MARK = "ONBOARD-B1"
ROOT = os.environ.get("NRG_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F = lambda *p: os.path.join(ROOT, *p)

HUNKS = {
    F("scripts", "patch_b0_agent.py"): [
        (r'''open(os.path.join(ROOT, "src", "b0_today.js"), encoding="utf-8").read().rstrip() + "\n\n" + open(os.path.join(ROOT, "src", "b0_agent_client.js")''',
         r'''open(os.path.join(ROOT, "src", "b0_today.js"), encoding="utf-8").read().rstrip() + "\n\n" + open(os.path.join(ROOT, "src", "b0_onboard.js"), encoding="utf-8").read().rstrip() + "\n\n" + open(os.path.join(ROOT, "src", "b0_agent_client.js")'''),
    ],
    F("scripts", "module_drift.py"): [
        ('''MODULES.insert(MODULES.index("b0_agent_client"), "b0_today")  # P1 Today v2 (2026-12-03)\n''',
         '''MODULES.insert(MODULES.index("b0_agent_client"), "b0_today")  # P1 Today v2 (2026-12-03)\nMODULES.insert(MODULES.index("b0_agent_client"), "b0_onboard")  # ONBOARD-B1 customer onboarding (2026-12-16)\n'''),
    ],
    F("src", "a5_admin.js"): [
        ('''  const fb = path.match(/^\\/api\\/admin\\/agent\\/tenants\\/(\\d+)\\/fub$/);\n''',
         '''  if (path === "/api/admin/agent/prepare" && request.method === "POST") return agAdminPrepareCustomer(request, env, session); /* ONBOARD-B1 */\n  const obi = path.match(/^\\/api\\/admin\\/agent\\/tenants\\/(\\d+)\\/(invite|unprepare)$/); /* ONBOARD-B1: Send invitations / Remove a prepared customer */\n  if (obi && request.method === "POST") return obi[2] === "invite" ? agAdminInviteCustomer(request, env, parseInt(obi[1], 10), session) : agAdminUnprepareCustomer(request, env, parseInt(obi[1], 10), session);\n  const fb = path.match(/^\\/api\\/admin\\/agent\\/tenants\\/(\\d+)\\/fub$/);\n'''),
        ('''  const usageTotal = usageRows.reduce(''',
         '''  let onboardHtml = ""; /* ONBOARD-B1: Prepare a customer */\n  if (env.DB) { try { onboardHtml = await agOnboardCardHtml(env, url); } catch (e) { onboardHtml = ""; } }\n  const usageTotal = usageRows.reduce('''),
        ('''    ${usageHtml}\n    ${tenantsHtml}`;''',
         '''    ${usageHtml}\n    ${onboardHtml}\n    ${tenantsHtml}`;'''),
    ],
    F("src", "b0_agent_app.js"): [
        ('''      : "We don't have an NRG Agent account for this email. Start the free "''',
         '''      : access.reason === "no_account" && await agOnboardWaiting(env, email) ? "Your NRG Agent account is being set up by NRGTech. You'll get an email when it's ready; then sign in here with this address." /* ONBOARD-B1 */\n      : "We don't have an NRG Agent account for this email. Start the free "'''),
        ('''    if (a.allowed) continue;\n    const ended = a.reason === "trial_ended"''',
         '''    if (a.allowed) continue;\n    if (await agOnboardWaiting(env, u.email)) continue; /* ONBOARD-B1: a prepared customer waits for its invitations, however long */\n    const ended = a.reason === "trial_ended"'''),
    ],
}

mode = "--check" if "--check" in sys.argv else "--remove" if "--remove" in sys.argv else "apply"
assert os.path.exists(F("src", "b0_onboard.js")), "src/b0_onboard.js is missing in " + ROOT
total = sum(len(v) for v in HUNKS.values())
texts = {p: open(p, encoding="utf-8").read() for p in HUNKS}
applied = sum(1 for p, pairs in HUNKS.items() for _, new in pairs if texts[p].count(new) == 1)
if mode == "--check":
    print("%s: %d/%d hunks applied in %s" % (MARK, applied, total, ROOT)); sys.exit(0 if applied in (0, total) else 1)
if mode == "apply" and applied == total:
    print("%s already applied" % MARK); sys.exit(0)
if mode == "--remove" and applied != total:
    sys.exit("%s not fully applied (%d/%d); nothing removed" % (MARK, applied, total))
for p, pairs in HUNKS.items():
    t = texts[p]
    for old, new in (reversed(pairs) if mode == "--remove" else pairs):
        src, dst = (new, old) if mode == "--remove" else (old, new)
        if t.count(src) != 1: sys.exit("%s: find text occurs %d times in %s: %r" % (MARK, t.count(src), p, src[:90]))
        t = t.replace(src, dst)
    texts[p] = t
for p, t in texts.items():
    open(p, "w", encoding="utf-8").write(t)
print("%s %s (%d hunks) in %s" % (MARK, "removed" if mode == "--remove" else "applied", total, ROOT))
