#!/usr/bin/env python3
"""B6 Branded checklists and intake forms (Andrade Phase 1 plan, approved 2026-12-16; generic). Marker ONBOARD-B6. Needs ONBOARD-B5 applied first
(the More button and the routes sit just before B5's).

Code: src/onboard_b6.part.js, inserted at the end of src/b0_onboard.js between ONBOARD-B6 START/END markers (refreshed on every run).
Hooks:
  src/b0_agent_app.js     chat tools send_form + form_status (definitions before add_note, handled by agFormTool after the showings tools);
                          the app router serves /forms (signed in) and /f/<token> (the client's private page, public) before /import-dates
  src/b0_agent_client.js  More: "Checklists and forms" button for every user (before B5's Import birthdays button)
Usage: python3 scripts/patch_onboard_b6.py [--check | --remove]; NRG_ROOT=<copy of nrg-ai> for a build copy.
Then patch_b0_agent.py in the same root.
"""
import sys, os

MARK = "ONBOARD-B6"
ROOT = os.environ.get("NRG_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F = lambda *p: os.path.join(ROOT, *p)
START, END = "/* ONBOARD-B6 START */\n", "/* ONBOARD-B6 END */\n"
PART = open(F("src", "onboard_b6.part.js"), encoding="utf-8").read().rstrip() + "\n"

TOOLS_OLD = r'''  { name: "add_note", description: "Save a note, optionally about a client'''
TOOLS_NEW = r'''  { name: "send_form", description: "Send a client one of the branded forms: buyer_checklist, seller_checklist, or dream_home (questions about the home they want: timeline, budget, areas, type, must-haves). Makes their private link and drafts the email or text with it on Today for the agent to approve; nothing is sent until they approve. channel link = only return the link. When the client sends it back the agent gets a to-do, a notification and a PDF of the answers on the client's record. Use for 'send X the buyer checklist', 'get the Smiths to fill in what they want'.", input_schema: { type: "object", properties: { client_name: { type: "string" }, form: { type: "string", description: "buyer_checklist, seller_checklist or dream_home" }, channel: { type: "string", description: "email (default), text, or link" } }, required: ["client_name", "form"], additionalProperties: false } }, /* ONBOARD-B6 */
  { name: "form_status", description: "Which forms and checklists the agent sent, and how far each client got (not opened, opened, how many items done, finished), with the link and the PDF document id when finished. Pass client_name for one client.", input_schema: { type: "object", properties: { client_name: { type: "string" } }, additionalProperties: false } }, /* ONBOARD-B6 */
  { name: "add_note", description: "Save a note, optionally about a client'''
RUN_OLD = r'''  if (typeof agShowingsTool === "function") { const showOut = await agShowingsTool(env, user, name, input, cards); if (showOut !== undefined) return showOut; } /* seller automations (b0_showings.js) */
'''
RUN_NEW = RUN_OLD + r'''  if (typeof agFormTool === "function") { const formOut = await agFormTool(env, user, name, input, cards); if (formOut !== undefined) return formOut; } /* ONBOARD-B6 send_form / form_status */
'''
ROUTE_OLD = r'''  if (path === "/import-dates" && typeof agOccImportPage === "function")'''
ROUTE_NEW = r'''  if (path === "/forms" && typeof agFormsPage === "function") return agFormsPage(request, env, url); /* ONBOARD-B6 agent page */
  if (path.indexOf("/f/") === 0 && typeof agFormPublic === "function") return agFormPublic(request, env, url, path); /* ONBOARD-B6 the client's private form page */
''' + ROUTE_OLD
MORE_OLD = r'''    view.appendChild(h("button", { class: "item", style: "margin-top:8px;border:1px solid var(--line);border-radius:14px", onclick: function() { location.href = "/import-dates"; } }'''
MORE_NEW = r'''    view.appendChild(h("button", { class: "item", style: "margin-top:8px;border:1px solid var(--line);border-radius:14px", onclick: function() { location.href = "/forms"; } }, [h("div", { class: "grow" }, [h("div", { class: "t" }, "Checklists and forms"), h("div", { class: "sub" }, "Branded buyer and seller checklists and a dream home questionnaire for your clients")]), h("span", { class: "due" }, "Open")])); /* ONBOARD-B6 */
''' + MORE_OLD

HUNKS = {
    F("src", "b0_agent_app.js"): [(TOOLS_OLD, TOOLS_NEW), (RUN_OLD, RUN_NEW), (ROUTE_OLD, ROUTE_NEW)],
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
