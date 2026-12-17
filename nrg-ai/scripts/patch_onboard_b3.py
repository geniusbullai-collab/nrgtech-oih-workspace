#!/usr/bin/env python3
"""B3 Calendly bookings (Andrade Phase 1 plan, approved 2026-12-16; generic). Marker ONBOARD-B3.

Code: src/onboard_b3.part.js, inserted at the end of src/b0_onboard.js between ONBOARD-B3 START/END markers (refreshed on every run).
Hooks:
  src/b0_agent_app.js  route POST /api/calendly/<tenant id>; agLeadProcess gives a booking to the event's host and words its chat line
                       as "New booking"
  src/b0_today.js      Today's schedule (mine and the team's) lists the day's Calendly bookings
  src/a5_admin.js      route /api/admin/agent/tenants/<id>/calendly + the "Calendly bookings" card
Needs ONBOARD-B2, B7 (anchor lines) and B4 (cadence line). Usage: python3 scripts/patch_onboard_b3.py [--check | --remove];
NRG_ROOT=<copy of nrg-ai> for a build copy. Then patch_a5_admin.py + patch_b0_agent.py in the same root.
"""
import sys, os

MARK = "ONBOARD-B3"
ROOT = os.environ.get("NRG_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F = lambda *p: os.path.join(ROOT, *p)
START, END = "/* ONBOARD-B3 START */\n", "/* ONBOARD-B3 END */\n"
PART = open(F("src", "onboard_b3.part.js"), encoding="utf-8").read().rstrip() + "\n"

ROUTE_OLD = """  if (path === "/api/leads/in" && request.method === "POST") return agLeadInbound(request, env);\n"""
ROUTE_NEW = """  const calm = path.match(/^\\/api\\/calendly\\/(\\d+)$/); /* ONBOARD-B3: Calendly webhook, signed per tenant */\n  if (calm && request.method === "POST" && typeof agCalendlyInbound === "function") return agCalendlyInbound(request, env, parseInt(calm[1], 10));\n""" + ROUTE_OLD
HOST_OLD = """if (route && route.user && route.user.id !== ownerId) { user = route.user; ownerId = route.user.id; } }\n"""
HOST_NEW = HOST_OLD + """  if (!client && lead.host_user && lead.host_user.tenant_id === tenant.id) { user = lead.host_user; ownerId = lead.host_user.id; } /* ONBOARD-B3: a booking goes to the event's host */\n"""
CHAT_OLD = """const chatText = "New website lead: " + client.name"""
CHAT_NEW = """const chatText = lead.origin === "calendly" ? "New booking: " + client.name + " booked " + (lead.booking_line || "a meeting") + " via Calendly." + (autoSent ? "\\nThe first reply went out on autopilot." : approvalId ? "\\nA first reply is drafted on Today: open it to read, change or send it." : "") + "\\nThe to-do is on Today at the booking time." : "New website lead: " + client.name"""  # ONBOARD-B3
CARD_OLD = """  if (env.DB) { try { tenantsHtml += await agSendDomainCardHtml(env, url); } catch (e) { /* ONBOARD-B7: the sending domain card only */ } }\n"""
CARD_NEW = CARD_OLD + """  if (env.DB) { try { tenantsHtml += await agCalendlyCardHtml(env, url); } catch (e) { /* ONBOARD-B3: the Calendly card only */ } }\n"""
ADM_OLD = """  const sdm = path.match("""
ADM_NEW = """  const calp = path.match(/^\\/api\\/admin\\/agent\\/tenants\\/(\\d+)\\/calendly$/); /* ONBOARD-B3 */\n  if (calp && request.method === "POST") return agAdminCalendly(request, env, parseInt(calp[1], 10), session);\n""" + ADM_OLD

KIND_OLD = """  { kind: "library", label: "Website document library", scope: "tenant", stage: "beta" }\n];\n"""
KIND_NEW = """  { kind: "library", label: "Website document library", scope: "tenant", stage: "beta" },\n  { kind: "calendly", label: "Calendly bookings", scope: "tenant", stage: "beta" } /* ONBOARD-B3: connected by staff in Admin → Customers */\n];\n"""

TODAY_OLD = """schedule.push({ start: agTodayLocalTime(s.start_at), all_day: false, title: "Showing · " + (s.address || "your listing"), sub: (s.agent ? s.agent + (s.brokerage ? ", " + s.brokerage : "") : "Showing agent") + " · ShowingTime", kind: "showing", id: s.id }); });\n"""
TODAY_NEW = TODAY_OLD + """  if (typeof agClyToday === "function") await agClyToday(env, user.id, local.date, schedule); /* ONBOARD-B3: Calendly bookings */\n"""

TEAM_OLD = """who: who, kind: "showing" }); }); } catch (e) { /* no showings */ }\n"""
TEAM_NEW = TEAM_OLD + """    if (typeof agClyToday === "function") await agClyToday(env, m.id, local.date, schedule, who); /* ONBOARD-B3: Calendly bookings */\n"""

HUNKS = {
    F("src", "b0_agent_app.js"): [(KIND_OLD, KIND_NEW), (ROUTE_OLD, ROUTE_NEW), (HOST_OLD, HOST_NEW), (CHAT_OLD, CHAT_NEW)],
    F("src", "b0_today.js"): [(TODAY_OLD, TODAY_NEW), (TEAM_OLD, TEAM_NEW)],
    F("src", "a5_admin.js"): [(CARD_OLD, CARD_NEW), (ADM_OLD, ADM_NEW)],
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
