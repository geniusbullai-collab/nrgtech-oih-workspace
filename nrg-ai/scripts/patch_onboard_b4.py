#!/usr/bin/env python3
"""B4 Follow-up cadences (Andrade Phase 1 plan, approved 2026-12-16; generic). Marker ONBOARD-B4. Needs ONBOARD-B2 and ONBOARD-B7 applied first.

Code: src/onboard_b4.part.js, inserted at the end of src/b0_onboard.js between ONBOARD-B4 START/END markers (refreshed on every run).
Hooks:
  src/b0_agent_app.js     agLeadProcess starts a run (after B2's copy hook); agRunJobs runs due steps for every user (after B7's re-check);
                          the app router serves the owner page /follow-ups (before the non-API redirect)
  src/b0_agent_client.js  More: a "Follow-ups" button for owners (before Help); the Autopilot note names follow-ups as the other automatic messages
Usage: python3 scripts/patch_onboard_b4.py [--check | --remove]; NRG_ROOT=<copy of nrg-ai> for a build copy.
Then patch_b0_agent.py in the same root.
"""
import sys, os

MARK = "ONBOARD-B4"
ROOT = os.environ.get("NRG_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F = lambda *p: os.path.join(ROOT, *p)
START, END = "/* ONBOARD-B4 START */\n", "/* ONBOARD-B4 END */\n"
PART = open(F("src", "onboard_b4.part.js"), encoding="utf-8").read().rstrip() + "\n"

HUNKS = {
    F("src", "b0_agent_app.js"): [
        ("""/* ONBOARD-B2: copy to the team's CRM (off unless staff switched it on) */\n""",
         """/* ONBOARD-B2: copy to the team's CRM (off unless staff switched it on) */\n  if (typeof agCadenceEnroll === "function") { try { await agCadenceEnroll(env, tenant, client, lead, { property: listingLine }); } catch (e) { await agLog(env, ownerId, "followups_error", String(e && e.message || e)); } } /* ONBOARD-B4: follow-up run (off unless the owner switched it on) */\n"""),
        ("""/* ONBOARD-B7 re-check */\n""",
         """/* ONBOARD-B7 re-check */\n    if (typeof agCadenceJob === "function") { try { const r = await agCadenceJob(env, await agTenantFor(env, u), u); if (r.drafted || r.sent) out.followups = (out.followups || 0) + r.drafted + r.sent; } catch (e) { out.errors.push("followups u" + u.id + ": " + String(e && e.message || e)); } } /* ONBOARD-B4 due steps */\n"""),
        ("""  if (path.indexOf("/api/") !== 0) return Response.redirect(url.origin + "/", 302);\n""",
         """  if (path === "/follow-ups" && typeof agCadencePage === "function") return agCadencePage(request, env, url); /* ONBOARD-B4 owner page */\n  if (path.indexOf("/api/") !== 0) return Response.redirect(url.origin + "/", 302);\n"""),
    ],
    F("src", "b0_agent_client.js"): [
        ("""    view.appendChild(h("h2", { class: "sec" }, "Help"));\n""",
         """    if (u.tenant && u.tenant.role === "owner") view.appendChild(h("button", { class: "item", style: "margin-top:8px;border:1px solid var(--line);border-radius:14px", onclick: function() { location.href = "/follow-ups"; } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, "Follow-ups"), h("div", { class: "sub" }, "Steps after the first reply to a new lead: drafts on Today or sent by themselves, stopped by any reply")]), h("span", { class: "due" }, "Open")])); /* ONBOARD-B4 */\n    view.appendChild(h("h2", { class: "sec" }, "Help"));\n"""),
        ("""The only automatic client message. It goes out only to leads who wrote in through your site, never to anyone whose consent is none, and it is logged.""",
         """It goes out only to leads who wrote in through your site, never to anyone whose consent is none, and it is logged. Follow-up steps your account owner sets to send by themselves are the only other automatic client messages."""),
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
