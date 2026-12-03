#!/usr/bin/env python3
"""OIH admin (2026-12-01): "Needs you" inquiries are findable. Roozbeh's bug 1 on the Today page.

Before: Today said "1 new inquiry not replied yet" and the Inbox badge showed a red 1, but "Open Inbox" landed at the top
of a newest-first list with no way to tell WHICH inquiry was waiting. Now:
  a. One rule. inquiryNeedsYou(row) is the badge's predicate (a waiting status, or a home comparison stuck at "needs MLS
     PDFs" / "report ready"; never closed, archived or in the Test folder). handleAdminInboxNeedsAction counts with it and
     GET /api/admin/inquiries flags every website inquiry with needs_you from it (Follow Up Boss cards are never counted by
     the badge, so never flagged). The badge number, Today's "Waiting on you" and the pinned group can only disagree when
     the Inbox has more than its 200-row page (the badge reads up to 500).
  b. Inbox tab: the flagged cards are pinned at the top, in the chosen sort inside each group (default newest first; the
     rest of the list keeps its order), each with a small "Needs you" marker. A "Needs you (n)" chip in the tab row shows
     only the pinned group with one tap. Closed, Archived and Test tabs are untouched; the chip hides there.
  c. Deep link from Today: a Needs-you row about ONE inquiry (new, or "more inquiries waiting on you" with n = 1) carries
     its id and "Open Inbox" opens the Inbox tab (category All, search and dates cleared) scrolled to that card, which is
     highlighted and shown in full. A grouped row (n >= 2) and the sidebar / phone-tab badge open the Inbox with the chip on.
     "All inquiries" and the Inbox nav item themselves are unchanged (pins show by default).
Nothing is written anywhere; no KV; no new route.

Stacked on phases B (Today) and J (Inbox quick actions); refuses without them. B's script refuses --remove while this is
applied (its LATER_PHASES lists INBOX-NEEDS-YOU).

Usage:
  python3 _checks/patch_admin_inbox_needs_you.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_admin_inbox_needs_you.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_admin_inbox_needs_you.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
Smoke: _checks/smoke_admin_needs_you.cjs. Copy: the four NX_T strings are new (not in the microcopy deck); listed for Content.
"""
import sys

TAG = "INBOX-NEEDS-YOU"
LATER_PHASES = []  # marker prefixes of add-ons stacked on this one (refuse --remove while present)

SERVER = r'''// --- "Needs you": one rule for the badge, the Inbox list and Today (2026-12-01) --------------------------------------
// A website inquiry is waiting on Narges when its status says so (new / Viewed / Client Replied / Showing Done / ...) or,
// for a home comparison, when the report is stuck at "needs MLS PDFs" or "report ready" whatever its status. Closed,
// archived and Test-folder rows never are. This is what handleAdminInboxNeedsAction counts; the Inbox list carries the
// same answer on every row as needs_you, so the pinned group and the badge are the same set.
function inquiryNeedsYou(row) {
  if (!row || row.status === "closed" || row.status === "archived" || String(row.folder || "inbox") === "test") return { needs: false, comparison: false };
  let stage = null;
  if (row.category === "home_valuation_compare") { const d = cmpInquiryDetails(row) || {}; stage = d.stage || null; }
  const comparison = stage === "awaiting_mls" || stage === "ready";
  return { needs: inquiryStatusNeedsAction(row.status) || comparison, comparison };
}

// Page script for the pins, the chip and the deep link, injected below phase B's script (same IIFE). Uses the dashboard's
// inboxList, inboxItemsCache, currentInboxStatus, currentCategory, loadInbox, renderInboxList, activatePanel and
// loadedPanels. Template-literal rules: no backslashes, backticks or dollar-brace in here.
const NX_ADMIN_JS = `
  // ---- Inbox: "Needs you" pins, chip and deep link (2026-12-01) ----
  var NX_T = { marker: 'Needs you', chip: 'Needs you', chip_title: 'Show only the inquiries waiting on you', empty: 'Nothing is waiting on you right now.' };
  var nxState = { chip: false, focusId: null };
  function nxIsNeeds(it) { return !!(it && it.needs_you); }
  // Inbox tab only: the rows the badge counts come first, each group in the chosen sort; the chip keeps only that group.
  function nxOrder(items) {
    if (currentInboxStatus !== 'active') { nxPaintChip(0); return items; }
    var top = [], rest = [];
    items.forEach(function (it) { (nxIsNeeds(it) ? top : rest).push(it); });
    nxPaintChip(top.length);
    return nxState.chip ? top : top.concat(rest);
  }
  function nxCardClass(it) {
    return (nxIsNeeds(it) ? ' nx-needs' : '') + (nxState.focusId != null && String(it.id) === String(nxState.focusId) ? ' nx-focus' : '');
  }
  function nxMarkerHtml(it) { return nxIsNeeds(it) ? '<span class="badge nx-badge">' + NX_T.marker + '</span>' : ''; }
  function nxPaintChip(n) {
    var chip = document.getElementById('nx-chip');
    if (!chip) return;
    var count = chip.querySelector('.nx-chip-n');
    if (count) count.textContent = n > 0 ? String(n) : '';
    chip.setAttribute('aria-pressed', nxState.chip ? 'true' : 'false');
    chip.classList.toggle('active', nxState.chip);
    chip.style.display = currentInboxStatus === 'active' && (n > 0 || nxState.chip) ? '' : 'none';
  }
  // After a render: scroll to the deep-linked card once, focus it, and let the highlight fade.
  function nxAfterRender() {
    if (nxState.focusId == null) return;
    var card = inboxList.querySelector('.item-card[data-id="' + nxState.focusId + '"]');
    nxState.focusId = null;
    if (!card) return;
    if (card.scrollIntoView) card.scrollIntoView({ block: 'center', behavior: 'smooth' });
    card.setAttribute('tabindex', '-1');
    try { card.focus({ preventScroll: true }); } catch (err) { /* older browsers */ }
    setTimeout(function () { card.classList.remove('nx-focus'); }, 8000);
  }
  // Opens the Inbox tab on the pinned group: with an id, scrolled to that card; with chip, only the waiting inquiries.
  function nxOpenInbox(opts) {
    opts = opts || {};
    nxState.chip = !!opts.chip;
    nxState.focusId = opts.id != null && opts.id !== '' ? opts.id : null;
    Array.prototype.slice.call(document.querySelectorAll('#inbox-status-tabs .filter-tab')).forEach(function (t) { t.classList.toggle('active', t.getAttribute('data-status') === 'active'); });
    currentInboxStatus = 'active';
    if (nxState.focusId != null) {
      Array.prototype.slice.call(document.querySelectorAll('#inbox-filters .filter-tab')).forEach(function (t) { t.classList.toggle('active', t.getAttribute('data-category') === 'all'); });
      currentCategory = 'all';
      ['inbox-search', 'inbox-filter-date-from', 'inbox-filter-date-to'].forEach(function (id) { var el = document.getElementById(id); if (el) el.value = ''; });
    }
    var wasLoaded = !!loadedPanels['inbox'];
    activatePanel('inbox');
    if (wasLoaded) loadInbox();
  }
  (function nxInit() {
    var chip = document.getElementById('nx-chip');
    if (chip) chip.addEventListener('click', function () { nxState.chip = !nxState.chip; renderInboxList(); });
    // The red number beside Inbox (sidebar and phone tab bar) opens the waiting group itself.
    ['inbox-nav-badge', 'm-badge-inbox'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('click', function (e) { e.stopPropagation(); nxOpenInbox({ chip: true }); });
    });
  })();
`;
'''

BADGE_LOOP_OLD = """    for (const row of r.results || []) {
      let stage = null;
      if (row.category === "home_valuation_compare") {
        const d = cmpInquiryDetails(row) || {};
        stage = d.stage || null;
        if (stage === "awaiting_mls" || stage === "ready") comparisons += 1;
      }
      if (inquiryStatusNeedsAction(row.status) || stage === "awaiting_mls" || stage === "ready") count += 1;
    }
"""
BADGE_LOOP_NEW = """    for (const row of r.results || []) {
      const ny = inquiryNeedsYou(row);
      if (ny.comparison) comparisons += 1;
      if (ny.needs) count += 1;
    }
"""

FLAG = """  // needs_you on every website inquiry, by the badge's own rule; Follow Up Boss cards are not counted by the badge.
  localInquiries = localInquiries.map((row) => Object.assign({}, row, { needs_you: inquiryNeedsYou(row).needs }));
  fubInquiries = fubInquiries.map((row) => Object.assign({}, row, { needs_you: false }));
"""

ORDER = "    items = nxOrder(items);\n"
AFTER_RENDER = "    nxAfterRender();\n"
ADMIN_JS = "${NX_ADMIN_JS}\n"
TD_ACT = "    if (a && a.indexOf('inbox:') === 0) { var nxTo = a.slice(6); nxOpenInbox(nxTo === 'needs' ? { chip: true } : { id: nxTo }); return; }\n"

CHIP = '          <button type="button" class="nx-chip" id="nx-chip" aria-pressed="false" title="Show only the inquiries waiting on you" style="display:none;">Needs you<span class="nx-chip-n" aria-hidden="true"></span></button>\n'

CSS = """  .nx-chip { display:inline-flex; align-items:center; gap:7px; border:1px solid #d2d2d7; background:#ffffff; border-radius:980px; padding:8px 14px; font-size:13px; font-weight:500; color:#3a3a3c; cursor:pointer; font-family:inherit; }
  .nx-chip.active { background:#1d1d1f; border-color:#1d1d1f; color:#ffffff; }
  .nx-chip-n { display:inline-flex; align-items:center; justify-content:center; min-width:18px; height:18px; padding:0 5px; border-radius:999px; background:#e5484d; color:#ffffff; font-size:11px; font-weight:700; line-height:1; }
  .nx-chip-n:empty { display:none; }
  .nx-chip.active .nx-chip-n { background:#ffffff; color:#1d1d1f; }
  .badge.nx-badge { background:#e5484d; color:#ffffff; }
  .item-card.nx-needs { border-color:#e5484d; box-shadow:inset 3px 0 0 #e5484d; }
  .item-card.nx-focus { outline:none; box-shadow:inset 3px 0 0 #e5484d, 0 0 0 3px #1d1d1f; }
  @media (max-width: 860px) {
    #inbox-status-tabs .nx-chip { flex:1 1 100%; justify-content:center; min-height:44px; font-size:14px; }
    #inbox-list .item-card.nx-focus .item-message { display:block; -webkit-line-clamp:unset; overflow:visible; }
  }
"""

# Insert blocks: (name, kind, style, anchor key, content). kind: "above" / "below" the anchor's line(s). A key ending in
# a newline is whole lines and must start a line; any other key is a distinctive part of one line. Each occurs exactly once.
BLOCKS = [
    ("server", "above", "js", "// The sidebar badge: how many inquiries are still waiting on Narges. Counts a row when its status\n", SERVER),
    ("flag", "above", "js", "  const merged = localInquiries.concat(fubInquiries)\n", FLAG),
    ("admin-js", "below", "js", "// ADMIN-REDESIGN-B:END admin-js\n", ADMIN_JS),
    ("order", "above", "js", "    if (!items.length) {\n      var emptyText = 'No inquiries yet in this category.';\n", ORDER),
    ("after-render", "above", "js", "    Array.prototype.slice.call(inboxList.querySelectorAll('.report-view-btn')).forEach(function (btn) {\n", AFTER_RENDER),
    ("td-act", "below", "js", "  function tdAct(a) {\n", TD_ACT),
    ("chip", "below", "html", '          <button class="filter-tab" type="button" data-status="test">Test</button>\n', CHIP),
    ("css", "above", "css", "  @media (max-width: 370px) {\n    .m-tab { font-size:10px; }\n", CSS),
]

# Line swaps: (name, original lines, new lines). The new lines sit between line markers; --remove puts the original back.
SWAPS = [
    ("badge-loop", BADGE_LOOP_OLD, BADGE_LOOP_NEW),
]

# Inline swaps inside one line: (name, original phrase, new phrase), wrapped in /* */ markers in the expression.
INLINE = [
    ("today-new-act", "btn: tdT('t.needs.new.btn'), act: 'inbox' };",
     "btn: tdT('t.needs.new.btn'), act: r.n === 1 && r.inquiryId ? 'inbox:' + r.inquiryId : 'inbox:needs' };"),
    ("today-replied-act", "btn: tdT('t.needs.replied.btn.other'), act: 'inbox' };",
     "btn: tdT('t.needs.replied.btn.other'), act: 'inbox:needs' };"),
    ("today-other-act", "btn: tdT('t.needs.other.btn'), act: 'inbox' };",
     "btn: tdT('t.needs.other.btn'), act: r.n === 1 && r.inquiryId ? 'inbox:' + r.inquiryId : 'inbox:needs' };"),
    ("today-new-id", 'needs.push({ kind: "new", rank: 1, tone: "red", n: g.fresh.length, oldestAt: Math.min(...g.fresh.map((i) => i.at)), categories: list.slice(0, 3), moreCategories: Math.max(0, list.length - 3) });',
     'needs.push({ kind: "new", rank: 1, tone: "red", n: g.fresh.length, inquiryId: g.fresh.length === 1 ? g.fresh[0].id : null, oldestAt: Math.min(...g.fresh.map((i) => i.at)), categories: list.slice(0, 3), moreCategories: Math.max(0, list.length - 3) });'),
    ("today-other-id", 'needs.push({ kind: "other", rank: 6, tone: "grey", n: g.other.length, statuses: labels });',
     'needs.push({ kind: "other", rank: 6, tone: "grey", n: g.other.length, inquiryId: g.other.length === 1 ? g.other[0].id : null, statuses: labels });'),
    ("card-open", """return '<div class="item-card" data-id="' + it.id + '" style="cursor:pointer;">'""",
     """return '<div class="item-card' + nxCardClass(it) + '" data-id="' + it.id + '" style="cursor:pointer;">'"""),
    ("card-badges", """'<div class="item-badges">' + catBadge + statusBadge + '</div></div>'""",
     """'<div class="item-badges">' + nxMarkerHtml(it) + catBadge + statusBadge + '</div></div>'"""),
    ("empty-line", """inboxList.innerHTML = '<div class="empty-state">' + (inboxItemsCache.length ? 'No matches.' : emptyText) + '</div>';""",
     """inboxList.innerHTML = '<div class="empty-state">' + (nxState.chip && currentInboxStatus === 'active' ? NX_T.empty : (inboxItemsCache.length ? 'No matches.' : emptyText)) + '</div>';"""),
]

REQUIRES = ["// ADMIN-REDESIGN-B:BEGIN server\n", "// ADMIN-REDESIGN-B:END admin-js\n", "ADMIN-REDESIGN-J:BEGIN card-row", "  function tdAct(a) {\n"]


def client_side_text():
    js = SERVER[SERVER.index("const NX_ADMIN_JS = `") + len("const NX_ADMIN_JS = `"):SERVER.rindex("`;")]
    out = {"admin js": js, "css": CSS, "chip": CHIP, "order": ORDER, "after-render": AFTER_RENDER, "td-act": TD_ACT}
    for name, _, new in INLINE:
        if name.startswith("today-") or name.startswith("card-") or name == "empty-line":
            out[name] = new
    return out


def assert_template_safe():
    for name, text in client_side_text().items():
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
        assert r in s, f"refusing: {r.strip()!r} is not in this file (apply phases B and J first)"
    s = remove(s)  # every run starts from the original bytes, so a re-run is exact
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
