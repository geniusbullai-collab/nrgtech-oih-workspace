#!/usr/bin/env python3
"""OIH -> NRG Agent lead bridge, round two (2026-12-07, Sue Fisher / inquiry 182).

Two gaps showed on Narges's NRG Agent account on 6-7 December:
  1. the listing an inquiry is about never reached NRG Agent in a usable form (the structured details went only into the
     AI prompt); NRG Agent now stores and shows them, and this patch adds the listing's own page link (`url`) to the post;
  2. a reply sent from the OIH admin panel left the drafted first reply "waiting" in NRG Agent; this patch tells NRG Agent
     (`POST /api/leads/replied`, same lead key) whenever an outbound reply is logged for a contact (admin reply, HAIPA send,
     follow-up), so the draft leaves Today, the lead to-do closes and the client counts as contacted there.

Applies on root worker.js (or a copy). Never root by accident: the path argument is required.

Usage:
  python3 _checks/patch_nrg_lead_bridge.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_nrg_lead_bridge.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_nrg_lead_bridge.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial

Hunks (every block is an insert between "NRG-LEAD-BRIDGE:BEGIN <name>" / "...:END <name>" markers, so --remove gives back
the original bytes):
  post-url    recordInquiry(): the NRG Agent post carries `url` = the listing page on ottawaidealhomes.ca when the inquiry
              has an mlsId (the same /search?mlsId= deep link the listing-alert emails use).
  replied-fn  notifyNrgAgentReplied(env, {email, subject, via}): best-effort POST to app.nrgtech.ca/api/leads/replied with
              NRG_AGENT_LEAD_KEY, 6 s timeout, never throws.
  replied-hook logInquiryActivity(): after a `draft_sent` row (every outbound reply logs one), call notifyNrgAgentReplied
              with the subject parsed from the detail. Skipped when the key is not set.
"""
import sys, os

MARK = "NRG-LEAD-BRIDGE"
def blk(name, body, lead="  "):
    return "%s// %s:BEGIN %s\n%s%s// %s:END %s\n" % (lead, MARK, name, body, lead, MARK, name)

HUNKS = []

# 1. post-url: inside recordInquiry's NRG Agent post, add `url` after `source`
ANCHOR_POST = '        body: JSON.stringify({ id: rowId, category, name, email, phone, message, details, source: source || category, consent: consentMarketing === true }),\n'
NEW_POST = ('        // NRG-LEAD-BRIDGE:BEGIN post-url\n'
            '        body: JSON.stringify({ id: rowId, category, name, email, phone, message, details, source: source || category, consent: consentMarketing === true, url: nrgLeadListingUrl(details) }),\n'
            '        // NRG-LEAD-BRIDGE:END post-url\n')
HUNKS.append(("post-url", ANCHOR_POST, NEW_POST))

# 2. replied-fn + the url helper: right above recordInquiry
ANCHOR_FN = 'async function recordInquiry(env, { category, name, email, phone, message, details, source, fubType, address, consentMarketing }) {\n'
FN_BODY = (
    '// NRG-LEAD-BRIDGE:BEGIN replied-fn\n'
    '// 2026-12-07 (Sue Fisher, inquiry 182): the listing page link rides along with a listing inquiry, and a reply sent from here\n'
    '// tells NRG Agent so its drafted first reply leaves Narges\'s Today list. Both best-effort, same lead key as the lead post.\n'
    'function nrgLeadListingUrl(details) {\n'
    '  const id = details && typeof details === "object" ? details.mlsId : null;\n'
    '  return id != null && /^[0-9]{5,12}$/.test(String(id)) ? `${SITE_URL}/search?mlsId=${encodeURIComponent(String(id))}` : undefined;\n'
    '}\n'
    'async function notifyNrgAgentReplied(env, { email, subject, via }) {\n'
    '  if (!env.NRG_AGENT_LEAD_KEY || !email) return;\n'
    '  try {\n'
    '    await fetch("https://app.nrgtech.ca/api/leads/replied", {\n'
    '      method: "POST",\n'
    '      headers: { "content-type": "application/json", Authorization: "Bearer " + env.NRG_AGENT_LEAD_KEY },\n'
    '      body: JSON.stringify({ email: String(email).trim().toLowerCase(), subject: String(subject || "").slice(0, 200), via: via || "the Ottawa Ideal Homes admin panel", at: new Date().toISOString() }),\n'
    '      signal: AbortSignal.timeout(6000),\n'
    '    });\n'
    '  } catch (err) {\n'
    '    // never blocks the reply; the draft can still be marked "Already replied" on Today\n'
    '  }\n'
    '}\n'
    '// NRG-LEAD-BRIDGE:END replied-fn\n')
HUNKS.append(("replied-fn", ANCHOR_FN, FN_BODY + ANCHOR_FN))

# 3. replied-hook: inside logInquiryActivity after the auto-status line
ANCHOR_HOOK = '    const autoEvent = INQUIRY_ACTIVITY_STATUS_EVENTS[type];\n    if (autoEvent) await applyAutoInquiryStatus(env, { inquiryId, email, event: autoEvent, actor });\n'
HOOK_BODY = (
    '    // NRG-LEAD-BRIDGE:BEGIN replied-hook\n'
    '    if (type === "draft_sent" && email) {\n'
    '      const subjM = /\\nSubject: ([^\\n]+)/.exec(String(detail || ""));\n'
    '      await notifyNrgAgentReplied(env, { email, subject: subjM ? subjM[1] : "", via: "the Ottawa Ideal Homes admin panel" });\n'
    '    }\n'
    '    // NRG-LEAD-BRIDGE:END replied-hook\n')
HUNKS.append(("replied-hook", ANCHOR_HOOK, ANCHOR_HOOK + HOOK_BODY))


def state(src):
    present = [name for name, _, _ in HUNKS if ("%s:BEGIN %s" % (MARK, name)) in src]
    return present

def apply(src):
    for name, anchor, new in HUNKS:
        if ("%s:BEGIN %s" % (MARK, name)) in src: continue
        assert src.count(anchor) == 1, "%s: anchor count %d" % (name, src.count(anchor))
        src = src.replace(anchor, new, 1)
    return src

def remove(src):
    for name, anchor, new in HUNKS:
        if ("%s:BEGIN %s" % (MARK, name)) not in src: continue
        assert src.count(new) == 1, "%s: block count %d" % (name, src.count(new))
        src = src.replace(new, anchor, 1)
    return src

def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    if len(args) != 1: print(__doc__); sys.exit(3)
    path = args[0]
    src = open(path, encoding="utf-8").read()
    present = state(src)
    if "--check" in flags:
        print("applied" if len(present) == len(HUNKS) else ("absent" if not present else "partial: " + ", ".join(present)))
        sys.exit(0 if len(present) == len(HUNKS) else (1 if not present else 2))
    out = remove(src) if "--remove" in flags else apply(src)
    if out != src:
        open(path, "w", encoding="utf-8").write(out)
    print("%s: %s (%d hunks)" % (os.path.basename(path), "removed" if "--remove" in flags else "applied", len(HUNKS)))

if __name__ == "__main__":
    main()
