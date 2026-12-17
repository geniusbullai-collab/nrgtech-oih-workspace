#!/usr/bin/env python3
"""B5 Birthdays and home anniversaries from a CSV (Andrade Phase 1 plan, approved 2026-12-16; generic). Marker ONBOARD-B5. Needs ONBOARD-B4 applied first
(the More button and the route sit just before B4's).

Code: src/onboard_b5.part.js, inserted at the end of src/b0_onboard.js between ONBOARD-B5 START/END markers (refreshed on every run).
Hooks:
  src/b0_agent_app.js     agNextOccurrence takes "--MM-DD" (no year); agOccasions reads birthday / dob / home_anniversary next to FUB custom
                          fields; agOccasionsLine leaves out "null yrs"; upcoming_occasions wording; save_client takes birthday + home_anniversary;
                          the app router serves /import-dates
  src/b0_agent_client.js  More: "Import birthdays" button for every user (before B4's Follow-ups button)
Usage: python3 scripts/patch_onboard_b5.py [--check | --remove]; NRG_ROOT=<copy of nrg-ai> for a build copy.
Then patch_b0_agent.py in the same root.
"""
import sys, os

MARK = "ONBOARD-B5"
ROOT = os.environ.get("NRG_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F = lambda *p: os.path.join(ROOT, *p)
START, END = "/* ONBOARD-B5 START */\n", "/* ONBOARD-B5 END */\n"
PART = open(F("src", "onboard_b5.part.js"), encoding="utf-8").read().rstrip() + "\n"

NEXT_OLD = r'''function agNextOccurrence(iso, fromDate) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || "").trim());
'''
NEXT_NEW = r'''function agNextOccurrence(iso, fromDate) {
  const yl = /^--(\d{2})-(\d{2})$/.exec(String(iso || "").trim()); if (yl) { const r0 = agNextOccurrence("2000-" + yl[1] + "-" + yl[2], fromDate); return r0 ? Object.assign(r0, { years: null }) : null; } /* ONBOARD-B5: a date without its year */
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || "").trim());
'''
SEL_OLD = r'''  const rows = ((await env.DB.prepare("SELECT id, name, fub_id, fub_json FROM ag_clients WHERE user_id = ? AND archived_at IS NULL AND fub_json LIKE '%\"custom\"%'").bind(user.id).all()).results) || [];
'''
SEL_NEW = r'''  if (typeof agOccEnsure === "function") await agOccEnsure(env); /* ONBOARD-B5: the client's own birthday / home anniversary */
  const rows = ((await env.DB.prepare("SELECT id, name, fub_id, fub_json, birthday, dob, home_anniversary FROM ag_clients WHERE user_id = ? AND archived_at IS NULL AND (fub_json LIKE '%\"custom\"%' OR birthday IS NOT NULL OR dob IS NOT NULL OR home_anniversary IS NOT NULL)").bind(user.id).all()).results) || [];
'''
MERGE_OLD = r'''    let custom = null; try { custom = (JSON.parse(c.fub_json || "{}") || {}).custom || null; } catch (e) { custom = null; }
    if (!custom) return;
'''
MERGE_NEW = r'''    let custom = null; try { custom = (JSON.parse(c.fub_json || "{}") || {}).custom || null; } catch (e) { custom = null; }
    if (typeof agOccMerge === "function") custom = agOccMerge(custom, c); /* ONBOARD-B5 */
    if (!custom) return;
'''
LINE_OLD = r'''(o.kind === "birthday" ? "" : ", " + o.years + " yr" + (o.years === 1 ? "" : "s"))'''
LINE_NEW = r'''(o.kind === "birthday" || o.years == null ? "" : ", " + o.years + " yr" + (o.years === 1 ? "" : "s"))'''
DESC_OLD = r'''from the dates their CRM holds (Follow Up Boss custom fields).'''
DESC_NEW = r'''from the dates on file (the client's birthday and home anniversary in NRG Agent, or Follow Up Boss custom fields).'''
NOTE1_OLD = r'''"Dates come from the agent's CRM; years = age for birthdays, years since closing for anniversaries."'''
NOTE1_NEW = r'''"Dates come from the client records (NRG Agent fields or Follow Up Boss); years = age for birthdays, years since closing for anniversaries; years is null when the year isn't on file, so don't state an age then."'''
NOTE2_OLD = r'''"No client record carries a birthday or anniversary date yet (they come from Follow Up Boss custom fields)."'''
NOTE2_NEW = r'''"No client record carries a birthday or home anniversary yet. The agent can tell you one (save_client birthday / home_anniversary) or import a CSV under More, Import birthdays."'''
SCHEMA_OLD = r'''dob: { type: "string", description: "date of birth YYYY-MM-DD, only when the agent gives it" }, '''
SCHEMA_NEW = r'''dob: { type: "string", description: "date of birth YYYY-MM-DD, only when the agent gives it" }, birthday: { type: "string", description: "birthday for greetings: YYYY-MM-DD, or --MM-DD when the year isn't known (March 4 = --03-04)" }, home_anniversary: { type: "string", description: "the day they got the keys to their home (closing or possession), YYYY-MM-DD" }, '''
SAVE_OLD = r'''    try { if (!existing) await agCrmQueue(env, id); else if (f.consent_type === "express") await agMcQueue(env, id); } catch (e) { /* CRM write-back never blocks a save */ }
'''
SAVE_NEW = r'''    if (typeof agOccSaveFields === "function") { try { await agOccSaveFields(env, id, input); } catch (e) { /* the rest of the save stands */ } } /* ONBOARD-B5 birthday / home anniversary */
    try { if (!existing) await agCrmQueue(env, id); else if (f.consent_type === "express") await agMcQueue(env, id); } catch (e) { /* CRM write-back never blocks a save */ }
'''
ROUTE_OLD = r'''  if (path === "/follow-ups" && typeof agCadencePage === "function")'''
ROUTE_NEW = r'''  if (path === "/import-dates" && typeof agOccImportPage === "function") return agOccImportPage(request, env, url); /* ONBOARD-B5 import page */
  if (path === "/follow-ups" && typeof agCadencePage === "function")'''
MORE_OLD = r'''    if (u.tenant && u.tenant.role === "owner") view.appendChild(h("button", { class: "item", style: "margin-top:8px;border:1px solid var(--line);border-radius:14px", onclick: function() { location.href = "/follow-ups"; } }'''
MORE_NEW = r'''    view.appendChild(h("button", { class: "item", style: "margin-top:8px;border:1px solid var(--line);border-radius:14px", onclick: function() { location.href = "/import-dates"; } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, "Import birthdays"), h("div", { class: "sub" }, "Birthdays and home anniversaries from a spreadsheet, for your brief and Today")]), h("span", { class: "due" }, "Open")])); /* ONBOARD-B5 */
''' + MORE_OLD

HUNKS = {
    F("src", "b0_agent_app.js"): [(NEXT_OLD, NEXT_NEW), (SEL_OLD, SEL_NEW), (MERGE_OLD, MERGE_NEW), (LINE_OLD, LINE_NEW), (DESC_OLD, DESC_NEW), (NOTE1_OLD, NOTE1_NEW), (NOTE2_OLD, NOTE2_NEW), (SCHEMA_OLD, SCHEMA_NEW), (SAVE_OLD, SAVE_NEW), (ROUTE_OLD, ROUTE_NEW)],
    F("src", "b0_agent_client.js"): [(MORE_OLD, MORE_NEW)],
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
