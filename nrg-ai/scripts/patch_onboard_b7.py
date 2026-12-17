#!/usr/bin/env python3
"""B7 Per-tenant sending domain (Andrade Phase 1 plan, approved 2026-12-16; generic). Marker ONBOARD-B7. Needs ONBOARD-B2 applied first.

Code: src/onboard_b7.part.js, inserted at the end of src/b0_onboard.js between ONBOARD-B7 START/END markers (refreshed on every run).
Hooks:
  src/b0_agent_app.js  agMailSend takes the domain route (Resend) when the tenant's domain is verified + ON and the agent has a From address,
                       for automatic sends and for agents without a connected mailbox; agRunJobs re-checks the domain (owner's pass)
  src/a5_admin.js      route /api/admin/agent/tenants/<id>/senddomain + the "Sending domain" card (after the Lead copy card)
Usage: python3 scripts/patch_onboard_b7.py [--check | --remove]; NRG_ROOT=<copy of nrg-ai> for a build copy.
Then patch_a5_admin.py + patch_b0_agent.py in the same root.
"""
import sys, os

MARK = "ONBOARD-B7"
ROOT = os.environ.get("NRG_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F = lambda *p: os.path.join(ROOT, *p)
START, END = "/* ONBOARD-B7 START */\n", "/* ONBOARD-B7 END */\n"
PART = open(F("src", "onboard_b7.part.js"), encoding="utf-8").read().rstrip() + "\n"

HUNKS = {
    F("src", "b0_agent_app.js"): [
        ("""  let via = typeof agMailVia === "function" ? await agMailVia(env, tenant, user) : { via: "outlook" };\n""",
         """  let via = typeof agMailVia === "function" ? await agMailVia(env, tenant, user) : { via: "outlook" };\n  if (typeof agSendDomainPick === "function") { const sd = await agSendDomainPick(env, tenant, user, via, !!input.auto); if (sd) return agSendDomainMail(env, tenant, user, sd, { to: to, subject: subject, body: body, files: files, casl_class: input.casl_class, casl_ack: input.casl_ack }); } /* ONBOARD-B7: the team's own domain through Resend */\n"""),
        ("""out.errors.push("lead copy u" + u.id + ": " + String(e && e.message || e)); } } /* ONBOARD-B2 retries */\n""",
         """out.errors.push("lead copy u" + u.id + ": " + String(e && e.message || e)); } } /* ONBOARD-B2 retries */\n    if (typeof agSendDomainJob === "function") { try { const tn = await agTenantFor(env, u); if (tn.owner_user_id === u.id) await agSendDomainJob(env, tn); } catch (e) { out.errors.push("send domain u" + u.id + ": " + String(e && e.message || e)); } } /* ONBOARD-B7 re-check */\n"""),
    ],
    F("src", "a5_admin.js"): [
        ("""  if (env.DB) { try { tenantsHtml += await agLeadCopyCardHtml(env, url); } catch (e) { /* ONBOARD-B2: the lead copy card only */ } }\n""",
         """  if (env.DB) { try { tenantsHtml += await agLeadCopyCardHtml(env, url); } catch (e) { /* ONBOARD-B2: the lead copy card only */ } }\n  if (env.DB) { try { tenantsHtml += await agSendDomainCardHtml(env, url); } catch (e) { /* ONBOARD-B7: the sending domain card only */ } }\n"""),
        ("""  const lcp = path.match(""",
         """  const sdm = path.match(/^\\/api\\/admin\\/agent\\/tenants\\/(\\d+)\\/senddomain$/); /* ONBOARD-B7 */\n  if (sdm && request.method === "POST") return agAdminSendDomain(request, env, parseInt(sdm[1], 10), session);\n  const lcp = path.match("""),
    ],
}

mode = "--check" if "--check" in sys.argv else "--remove" if "--remove" in sys.argv else "apply"
OB = F("src", "b0_onboard.js")
ob = open(OB, encoding="utf-8").read()
has_block = START in ob and END in ob
total = sum(len(v) for v in HUNKS.values())
texts = {p: open(p, encoding="utf-8").read() for p in HUNKS}
applied = sum(1 for p, pairs in HUNKS.items() for _, new in pairs if texts[p].count(new) == 1)
if mode == "--check":
    fresh = has_block and ob[ob.index(START) + len(START):ob.index(END)] == PART
    print("%s: %d/%d hunks applied, block %s in %s" % (MARK, applied, total, "current" if fresh else "stale" if has_block else "absent", ROOT)); sys.exit(0 if applied in (0, total) else 1)
if mode == "--remove":
    if applied != total: sys.exit("%s not fully applied (%d/%d)" % (MARK, applied, total))
    if has_block: ob = ob[:ob.index(START)].rstrip("\n") + "\n" + ob[ob.index(END) + len(END):]
else:
    block = START + PART + END
    ob = (ob[:ob.index(START)] + block + ob[ob.index(END) + len(END):]) if has_block else ob.rstrip("\n") + "\n\n" + block
for p, pairs in HUNKS.items():
    t = texts[p]
    for old, new in (reversed(pairs) if mode == "--remove" else pairs):
        if mode == "apply" and t.count(new) == 1: continue
        src, dst = (new, old) if mode == "--remove" else (old, new)
        if t.count(src) != 1: sys.exit("%s: find text occurs %d times in %s: %r" % (MARK, t.count(src), p, src[:90]))
        t = t.replace(src, dst)
    texts[p] = t
open(OB, "w", encoding="utf-8").write(ob)
for p, t in texts.items(): open(p, "w", encoding="utf-8").write(t)
print("%s %s (%d hunks + block) in %s" % (MARK, "removed" if mode == "--remove" else "applied", total, ROOT))
