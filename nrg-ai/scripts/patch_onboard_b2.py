#!/usr/bin/env python3
"""B2 Lead copy to the team's CRM (Andrade Phase 1 plan, approved 2026-12-16; generic). Marker ONBOARD-B2.

Code: src/onboard_b2.part.js, inserted at the end of src/b0_onboard.js between ONBOARD-B2 START/END markers (refreshed on every run).
Hooks:
  src/b0_agent_app.js  agLeadProcess queues a copy of every new lead (tried at once); agRunJobs retries queued copies on the owner's pass
  src/a5_admin.js      routes /api/admin/agent/tenants/<id>/leadcopy[/test], /api/admin/agent/leadcopy/<id>/retry + the "Lead copy" card
Usage: python3 scripts/patch_onboard_b2.py [--check | --remove]; NRG_ROOT=<copy of nrg-ai> for a build copy.
Then patch_a5_admin.py + patch_b0_agent.py in the same root.
"""
import sys, os

MARK = "ONBOARD-B2"
ROOT = os.environ.get("NRG_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F = lambda *p: os.path.join(ROOT, *p)
START, END = "/* ONBOARD-B2 START */\n", "/* ONBOARD-B2 END */\n"
PART = open(F("src", "onboard_b2.part.js"), encoding="utf-8").read().rstrip() + "\n"

HUNKS = {
    F("src", "b0_agent_app.js"): [
        ('''"lead_json_error", String(e && e.message || e)); }\n''',
         '''"lead_json_error", String(e && e.message || e)); }\n  if (typeof agLeadCopyQueue === "function") { try { await agLeadCopyQueue(env, tenant, { id: client.id, name: contact.name || client.name, email: email || client.email, phone: phone || client.phone }, lead, { request: reqType, property: listingLine, url: leadRec.url }); } catch (e) { await agLog(env, ownerId, "lead_copy_error", String(e && e.message || e)); } } /* ONBOARD-B2: copy to the team's CRM (off unless staff switched it on) */\n'''),
        ('''    } catch (e) { out.errors.push("crm push u" + u.id + ": " + String(e && e.message || e)); }\n''',
         '''    } catch (e) { out.errors.push("crm push u" + u.id + ": " + String(e && e.message || e)); }\n    if (typeof agLeadCopyPending === "function") { try { const tn = await agTenantFor(env, u); if (tn.owner_user_id === u.id) { const lc = await agLeadCopyPending(env, tn); if (lc.sent) out.lead_copies = (out.lead_copies || 0) + lc.sent; } } catch (e) { out.errors.push("lead copy u" + u.id + ": " + String(e && e.message || e)); } } /* ONBOARD-B2 retries */\n'''),
    ],
    F("src", "a5_admin.js"): [
        ('''  if (env.DB) { try { const fq = url.searchParams.get("feed"); tenantsHtml = agAdminTenantsHtml(await agAdminTenantRows(env), fq ? { ok: fq === "ok", text: url.searchParams.get("msg") || "" } : null); } catch (e) { tenantsHtml = ""; } }\n''',
         '''  if (env.DB) { try { const fq = url.searchParams.get("feed"); tenantsHtml = agAdminTenantsHtml(await agAdminTenantRows(env), fq ? { ok: fq === "ok", text: url.searchParams.get("msg") || "" } : null); } catch (e) { tenantsHtml = ""; } }\n  if (env.DB) { try { tenantsHtml += await agLeadCopyCardHtml(env, url); } catch (e) { /* ONBOARD-B2: the lead copy card only */ } }\n'''),
        ('''  if (path === "/api/admin/agent/prepare" && request.method === "POST")''',
         '''  const lcp = path.match(/^\\/api\\/admin\\/agent\\/tenants\\/(\\d+)\\/leadcopy(\\/test)?$/); /* ONBOARD-B2: lead copy setting + test */\n  if (lcp && request.method === "POST") return lcp[2] ? agAdminLeadCopyTest(request, env, parseInt(lcp[1], 10), session) : agAdminLeadCopySet(request, env, parseInt(lcp[1], 10), session);\n  const lcr = path.match(/^\\/api\\/admin\\/agent\\/leadcopy\\/(\\d+)\\/retry$/); /* ONBOARD-B2 */\n  if (lcr && request.method === "POST") return agAdminLeadCopyRetry(request, env, parseInt(lcr[1], 10), session);\n  if (path === "/api/admin/agent/prepare" && request.method === "POST")'''),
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
