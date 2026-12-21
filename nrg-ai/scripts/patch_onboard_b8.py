#!/usr/bin/env python3
"""B8 French opt-out words for texts (Andrade Phase 1 plan, approved 2026-12-16; generic). Marker ONBOARD-B8.

Code: src/onboard_b8.part.js, inserted at the end of src/b0_onboard.js between ONBOARD-B8 START/END markers (refreshed on every run).
Hooks:
  src/b0_privacy.js    agCaslSmsKeyword: ARRÊT / DÉSABONNER (and variants) record a full opt-out like STOP (via 'stop_fr')
  src/b0_agent_app.js  agSmsInbound answers such a text with the French confirmation (TwiML <Message>)
  src/b0_whatsapp.js   AG_WA_STOP_RE also knows the French words
Needs nothing else. Usage: python3 scripts/patch_onboard_b8.py [--check | --remove]; NRG_ROOT=<copy of nrg-ai> for a build copy.
Then patch_b0_agent.py in the same root.
"""
import sys, os

MARK = "ONBOARD-B8"
ROOT = os.environ.get("NRG_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F = lambda *p: os.path.join(ROOT, *p)
START, END = "/* ONBOARD-B8 START */\n", "/* ONBOARD-B8 END */\n"
PART = open(F("src", "onboard_b8.part.js"), encoding="utf-8").read().rstrip() + "\n"

KW_OLD = "async function agCaslSmsKeyword(env, tenantId, userId, from, body) {\n"
KW_NEW = KW_OLD + """  if (typeof agCaslFrStop === "function" && agCaslFrStop(body)) { await agCaslRecordOptOut(env, tenantId, userId, "sms", agCaslAddr("sms", from), "stop_fr"); return "stop_fr"; } /* ONBOARD-B8: French opt-out words count like STOP */\n"""
IN_OLD = """  if (typeof agCaslSmsKeyword === "function") { try { await agCaslSmsKeyword(env, conn.tenant_id, userId, from, body); }"""
IN_NEW = """  let frStop = null; /* ONBOARD-B8: French opt-out confirmation */\n  if (typeof agCaslSmsKeyword === "function") { try { const kw = await agCaslSmsKeyword(env, conn.tenant_id, userId, from, body); if (kw === "stop_fr" && typeof agCaslFrStopTwiml === "function") frStop = await agCaslFrStopTwiml(env, conn.tenant_id, client.id); }"""
RET_OLD = """  await agLog(env, userId, "sms_in", client.name);\n  return twiml;\n"""
RET_NEW = """  await agLog(env, userId, "sms_in", client.name);\n  return frStop || twiml; /* ONBOARD-B8 */\n"""
WA_OLD = r"""|cancel|end|quit|arret|arrêt)\s*[.!]*\s*$/i;"""
WA_NEW = r"""|cancel|end|quit|arret|arrêt|arr[eêé]te|d[eé]sabonner|d[eé]sabonnement|d[eé]sinscrire)\s*[.!]*\s*$/i; /* ONBOARD-B8 French words */"""

HUNKS = {
    F("src", "b0_privacy.js"): [(KW_OLD, KW_NEW)],
    F("src", "b0_agent_app.js"): [(IN_OLD, IN_NEW), (RET_OLD, RET_NEW)],
    F("src", "b0_whatsapp.js"): [(WA_OLD, WA_NEW)],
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
