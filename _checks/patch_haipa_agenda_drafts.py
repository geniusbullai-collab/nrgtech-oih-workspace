#!/usr/bin/env python3
"""OIH admin (2026-12-07, second part of Roozbeh's HAIPA report): the "Pending Drafts" list on HAIPA Today / This Week
is the real review card, not a dead summary.

Before: the agenda API sent six columns per draft (no body, no meta) and the page drew a label + subject per draft with
nothing to click; the only place to approve a draft was the chat turn that created it (or the inquiry sheet). The Today
page's "{n} HAIPA drafts waiting for you - Review" button opened the HAIPA Chat tab, where no draft was visible. Now:
  a. Server: the agenda returns pending drafts as full card objects (haipaDraftRowForCard: the row's columns in the
     card's camelCase shape, meta_json spread in for the ads drafts, recipientCount from recipient_json, landingLabel
     for Google Ads, attachment ids kept for the document picker, context + cc for the lines above the card).
  b. Page: every pending draft renders with haipaRenderDraftCard + haipaWireDraftCard, the same card the chat uses:
     Approve & Send (Publish Now / Create Campaign (Paused) / ... per type), Edit (subject + body in place, Save & Send),
     Discard; attachment picker on follow-up emails; the Meta image requirement; sent / discarded state in place.
     Above each card: what it is about (context, e.g. "Recurring search: ..."), the drafted-on time and any CC.
     "Pending Drafts" shows its count.
  c. Today page: the "Review" button on the HAIPA-drafts row opens HAIPA on the Today tab (where the cards are).

Stacked on HAIPA-AGENDA-ACTIONS (refuses without it; that script refuses --remove while this one is applied).

Usage:
  python3 _checks/patch_haipa_agenda_drafts.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_haipa_agenda_drafts.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_haipa_agenda_drafts.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
Smoke: _checks/smoke_haipa_agenda_drafts.cjs.
"""
import sys

TAG = "HAIPA-AGENDA-DRAFTS"
LATER_PHASES = []

# --- server ---------------------------------------------------------------------------------------------------------
SERVER = '''// A haipa_drafts row in the shape the admin page's draft card (haipaRenderDraftCard) expects: the shape the HAIPA tools
// return when they create a draft. meta_json is spread in (the ads drafts keep their fields there), recipient_json
// gives the recipient count, the attachment ids stay reachable for the document picker.
function haipaDraftRowForCard(row) {
  let meta = {};
  try { meta = JSON.parse(row.meta_json || "{}") || {}; } catch (err) { meta = {}; }
  if (typeof meta !== "object" || Array.isArray(meta)) meta = {};
  let recipientCount = null;
  try { const r = JSON.parse(row.recipient_json || "null"); if (Array.isArray(r)) recipientCount = r.length; } catch (err) { recipientCount = null; }
  const out = Object.assign({}, meta, {
    id: row.id, type: row.type, subject: row.subject || "", body: row.body || "", targetEmail: row.target_email || null,
    status: row.status, createdAt: row.created_at, createdBy: row.created_by || null, meta_json: row.meta_json || null,
    context: typeof meta.context === "string" ? meta.context : null, cc: Array.isArray(meta.cc) ? meta.cc : [],
    attachmentIds: Array.isArray(meta.attachmentIds) ? meta.attachmentIds : [],
  });
  if (recipientCount != null) out.recipientCount = recipientCount;
  if (row.type === "google_ads_campaign" && !out.landingLabel) out.landingLabel = (typeof GOOGLE_ADS_LANDING_PAGES === "object" && GOOGLE_ADS_LANDING_PAGES[meta.landingPath]) || meta.landingPath || "";
  return out;
}
'''
SQL_OLD = '''          return env.OIH_DB.prepare("SELECT id, type, target_email, subject, status, created_at FROM haipa_drafts WHERE status = 'pending' ORDER BY created_at DESC LIMIT 20").all();
'''
SQL_NEW = '''          return env.OIH_DB.prepare("SELECT * FROM haipa_drafts WHERE status = 'pending' ORDER BY created_at DESC LIMIT 20").all();
'''
FLAG_OLD = "      pendingDrafts = draftsResult.results || [];\n"
FLAG_NEW = "      pendingDrafts = (draftsResult.results || []).map(haipaDraftRowForCard);\n"

# --- page (inside ADMIN_DASHBOARD_JS, a template literal: no backslashes, backticks or dollar-brace) ----------------
CLIENT = """  // ---- HAIPA Today / This Week: pending drafts are the real review cards (2026-12-07) ----
  var HD_T = { title: 'Pending Drafts', drafted: 'Drafted', cc: 'CC', by: 'by HAIPA for' };
  function haDraftLeadHtml(dr) {
    var parts = [];
    if (dr.context) parts.push(escHtmlAdmin(dr.context));
    var when = haipaFmtDate(dr.createdAt);
    if (when) parts.push(HD_T.drafted + ' ' + escHtmlAdmin(when) + (dr.createdBy && dr.createdBy !== 'system' ? ' ' + HD_T.by + ' ' + escHtmlAdmin(dr.createdBy) : ''));
    if (dr.cc && dr.cc.length) parts.push(HD_T.cc + ': ' + escHtmlAdmin(dr.cc.join(', ')));
    return parts.length ? '<p class="panel-sub ha-draft-lead" style="margin:0 0 2px 0;">' + parts.join(' &middot; ') + '</p>' : '';
  }
  function haDraftsHtml(rows) {
    return (rows || []).map(function (dr) {
      return '<div class="ha-draft" data-ha-draft-id="' + dr.id + '">' + haDraftLeadHtml(dr) + haipaRenderDraftCard(dr) + '</div>';
    }).join('');
  }
  function haWireDrafts(el) {
    Array.prototype.slice.call(el.querySelectorAll('.ha-draft .haipa-draft-card')).forEach(function (card) { haipaWireDraftCard(card); });
  }
"""
HTML_OLD = """      var draftsHtml = (d.pendingDrafts || []).map(function (dr) {
        return '<div class="item-card"><p style="font-weight:600;font-size:14px;margin:0 0 4px 0;">' + (HAIPA_DRAFT_LABELS[dr.type] || dr.type) + '</p>'
          + '<p class="panel-sub" style="margin:0;">' + escHtmlAdmin(dr.subject || '') + (dr.target_email ? ' &middot; ' + escHtmlAdmin(dr.target_email) : '') + '</p></div>';
      }).join('');
"""
HTML_NEW = """      var haDrafts = d.pendingDrafts || [];
      var draftsHtml = haDraftsHtml(haDrafts);
"""
RENDER_OLD = "        + haipaAgendaSection('Pending Drafts', draftsHtml, 'No drafts awaiting review.')\n"
RENDER_NEW = "        + haipaAgendaSection(HD_T.title + (haDrafts.length ? ' (' + haDrafts.length + ')' : ''), draftsHtml, 'No drafts awaiting review.')\n"
WIRE_OLD = "      haWireAgendaInquiries(el, haRange);\n"
WIRE_NEW = "      haWireAgendaInquiries(el, haRange);\n      haWireDrafts(el);\n"
TDACT_OLD = "    if (PANEL[a]) activatePanel(PANEL[a]);\n"
TDACT_NEW = "    if (PANEL[a]) activatePanel(PANEL[a]);\n    // The drafts row's Review button lands on the HAIPA Today tab, where the draft cards are.\n    if (a === 'haipa' && typeof activateHaipaTab === 'function') activateHaipaTab('today');\n"
CSS = """  .haipa-agenda-list .ha-draft .haipa-draft-card { max-width:none; margin-top:0; }
  .haipa-agenda-list .ha-draft + .ha-draft { margin-top:6px; }
"""

BLOCKS = [
    ("server", "above", "js", "async function handleHaipaAgenda(request, env) {\n", SERVER),
    ("client", "above", "js", "  // HAIPA-AGENDA-ACTIONS:BEGIN client\n", CLIENT),
    ("css", "below", "css", "  .haipa-agenda-list .ha-inq .item-message { white-space:pre-wrap; }\n", CSS),
]
SWAPS = [
    ("sql", SQL_OLD, SQL_NEW),
    ("flag", FLAG_OLD, FLAG_NEW),
    ("html", HTML_OLD, HTML_NEW),
    ("render", RENDER_OLD, RENDER_NEW),
    ("wire", WIRE_OLD, WIRE_NEW),
    ("tdact", TDACT_OLD, TDACT_NEW),
]
INLINE = []
REQUIRES = ["// HAIPA-AGENDA-ACTIONS:BEGIN client\n", "// HAIPA-AGENDA-ACTIONS:BEGIN render\n", "  function haipaRenderDraftCard(draft) {\n", "  function haipaWireDraftCard(card) {\n", "  function tdAct(a) {\n"]


def assert_template_safe():
    for name, text in (("client", CLIENT), ("html", HTML_NEW), ("render", RENDER_NEW), ("wire", WIRE_NEW), ("tdact", TDACT_NEW), ("css", CSS)):
        for bad in ("\\", "`", "${"):
            assert bad not in text, f"{name}: contains {bad!r} (worker.js template-literal rule)"


def markers(name, style, indent):
    if style == "html":
        return f"{indent}<!-- {TAG}:BEGIN {name} -->\n", f"{indent}<!-- {TAG}:END {name} -->\n"
    if style == "css":
        return f"{indent}/* {TAG}:BEGIN {name} */\n", f"{indent}/* {TAG}:END {name} */\n"
    return f"{indent}// {TAG}:BEGIN {name}\n", f"{indent}// {TAG}:END {name}\n"


def inline_markers(name):
    return f"/* {TAG}:BEGIN {name} */", f"/* {TAG}:END {name} */"


def find_block(s, name):
    for b_mark, e_mark in ((f"// {TAG}:BEGIN {name}\n", f"// {TAG}:END {name}\n"),
                           (f"<!-- {TAG}:BEGIN {name} -->\n", f"<!-- {TAG}:END {name} -->\n"),
                           (f"/* {TAG}:BEGIN {name} */\n", f"/* {TAG}:END {name} */\n")):
        b = s.find(b_mark)
        if b != -1:
            assert s.find(b_mark, b + 1) == -1, f"{name}: two BEGIN markers"
            e = s.find(e_mark, b)
            assert e != -1, f"{name}: BEGIN without END"
            return s.rfind("\n", 0, b) + 1, e + len(e_mark)
    return None


def find_inline(s, name):
    b_mark, e_mark = inline_markers(name)
    b = s.find(b_mark)
    if b == -1:
        return None
    assert s.find(b_mark, b + 1) == -1, f"{name}: two BEGIN markers"
    e = s.find(e_mark, b)
    assert e != -1, f"{name}: BEGIN without END"
    return b, e + len(e_mark)


def anchor_span(s, key):
    n = s.count(key)
    assert n == 1, f"anchor found {n} times (expected 1): {key[:100]!r}"
    at = s.index(key)
    start = s.rfind("\n", 0, at) + 1
    assert not key.endswith("\n") or start == at, f"anchor does not start a line: {key[:100]!r}"
    end = s.find("\n", at + len(key) - 1) + 1
    return start, end


def indent_of(line):
    return line[: len(line) - len(line.lstrip())]


def apply_one(s, block):
    name, kind, style, key, content = block
    content = content if content.endswith("\n") else content + "\n"
    start, end = anchor_span(s, key)
    b, e = markers(name, style, indent_of(content.split("\n", 1)[0]))
    at = end if kind == "below" else start
    return s[:at] + b + content + e + s[at:]


def apply_swap(s, item):
    name, old, new = item
    n = s.count(old)
    assert n == 1, f"{name}: lines found {n} times (expected 1)"
    b, e = markers(name, "js", indent_of(new.split("\n", 1)[0]))
    return s.replace(old, b + new + e, 1)


def apply_inline(s, item):
    name, old, new = item
    n = s.count(old)
    assert n == 1, f"{name}: phrase found {n} times (expected 1): {old[:80]!r}"
    b, e = inline_markers(name)
    return s.replace(old, b + new + e, 1)


def remove(s):
    for item in reversed(INLINE):
        loc = find_inline(s, item[0])
        if loc:
            s = s[: loc[0]] + item[1] + s[loc[1]:]
    for item in reversed(SWAPS):
        loc = find_block(s, item[0])
        if loc:
            s = s[: loc[0]] + item[1] + s[loc[1]:]
    for block in reversed(BLOCKS):
        loc = find_block(s, block[0])
        if loc:
            s = s[: loc[0]] + s[loc[1]:]
    return s


def apply(s):
    for r in REQUIRES:
        assert r in s, f"refusing: {r.strip()!r} is not in this file (apply patch_haipa_agenda_actions.py first)"
    s = remove(s)
    for block in BLOCKS:
        s = apply_one(s, block)
    for item in SWAPS:
        s = apply_swap(s, item)
    for item in INLINE:
        s = apply_inline(s, item)
    return s


def status(s):
    found = [find_block(s, b[0]) is not None for b in BLOCKS] + [find_block(s, i[0]) is not None for i in SWAPS] + [find_inline(s, i[0]) is not None for i in INLINE]
    return "applied" if all(found) else ("absent" if not any(found) else "partial")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    if len(args) != 1:
        print(__doc__)
        sys.exit(64)
    assert_template_safe()
    path = args[0]
    s = open(path, encoding="utf-8").read()
    on_top = [t.split(":")[0] for t in LATER_PHASES if t in s]
    if on_top and "--check" not in flags:
        if "--remove" in flags or status(s) != "applied":
            print(f"{TAG} refusing: {', '.join(on_top)} is applied on top of this add-on; remove it first: {path}")
            sys.exit(3)
        print(f"{TAG} apply: no change (applied, {', '.join(on_top)} on top): {path}")
        return
    if "--check" in flags:
        st = status(s)
        print(f"{TAG} {st}: {path}")
        sys.exit({"applied": 0, "absent": 1, "partial": 2}[st])
    out = remove(s) if "--remove" in flags else apply(s)
    if out == s:
        print(f"{TAG} {'remove' if '--remove' in flags else 'apply'}: no change ({status(s)}): {path}")
        return
    open(path, "w", encoding="utf-8").write(out)
    print(f"{TAG} {'removed from' if '--remove' in flags else 'applied to'} {path} ({status(out)})")


if __name__ == "__main__":
    main()
