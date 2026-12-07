#!/usr/bin/env python3
"""OIH admin (2026-12-07): the HAIPA tab's Today / This Week "Needs Attention" list opens and acts. Roozbeh's report.

Before: /api/admin/haipa/agenda returned seven columns per inquiry (no phone, no details, no folder) and the page drew
each one as a dead card: a name, a raw category code and 160 characters of the message, nothing to click, no buttons.
Closed, archived and Test-folder rows created today still showed. Now:
  a. Server: the agenda query returns full rows (what the Inbox list carries) and only what is still open: nothing
     closed, archived or in the Test folder. Every row carries needs_you from inquiryNeedsYou (the badge's own rule).
  b. Page: each inquiry is an Inbox-style card: name, email / phone / date, "Needs you" marker when the badge counts it,
     category + status badges, the listing preview when there is one, the message. Tapping the card (or Enter on it) opens
     the same inquiry popup the Inbox uses (reply, call, documents, activity, status, archive, HAIPA). Buttons on the card:
     Open, Reply by Email, Call (phone only), status dropdown, Archive, Move to Test, Show in Inbox (the Needs-you deep
     link), HAIPA (focused conversation with the inquiry as context). "Needs Attention" shows its count.
  c. After an action the list is re-read; closing the popup re-reads it too; Today and This Week are re-read on every
     visit (Analytics still loads once).
There is no hard delete of an inquiry anywhere in the admin (the Activity log and CRM sync depend on the row); Archive and
Move to Test are the two ways to clear one, as in the Inbox.

Stacked on the Needs-you add-on (inquiryNeedsYou, nxOpenInbox, .nx-badge); refuses without it.

Usage:
  python3 _checks/patch_haipa_agenda_actions.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_haipa_agenda_actions.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_haipa_agenda_actions.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
Smoke: _checks/smoke_haipa_agenda_actions.cjs. Second part (pending drafts as review cards): _checks/patch_haipa_agenda_drafts.py, stacked on this.
"""
import sys

TAG = "HAIPA-AGENDA-ACTIONS"
LATER_PHASES = ["HAIPA-AGENDA-DRAFTS:BEGIN"]  # the drafts add-on edits inside this one's blocks; remove it first

# --- server ---------------------------------------------------------------------------------------------------------
QUERY_OLD = '''        env.OIH_DB.prepare("SELECT id, category, name, email, message, status, created_at FROM inquiries WHERE status = 'new' OR (created_at >= ? AND created_at <= ?) ORDER BY created_at DESC LIMIT 30").bind(startMs, endMs).all(),
'''
QUERY_NEW = '''        (async () => {
          // Full rows, as the Inbox list carries them, and only what is still open: nothing closed, archived or in the
          // Test folder. The folder column is added on demand; if that ever fails, fall back to the folder-blind query.
          let useFolder = true;
          try { await ensureInquiryFolderColumn(env); } catch (err) { useFolder = false; }
          const sql = "SELECT * FROM inquiries WHERE (status = 'new' OR (created_at >= ? AND created_at <= ?)) AND status NOT IN ('closed', 'archived')" + (useFolder ? " AND " + INQUIRY_NOT_TEST_SQL : "") + " ORDER BY created_at DESC LIMIT 30";
          return env.OIH_DB.prepare(sql).bind(startMs, endMs).all();
        })(),
'''
FLAG_OLD = "      newInquiries = inqResult.results || [];\n"
FLAG_NEW = "      newInquiries = (inqResult.results || []).map((row) => Object.assign({}, row, { needs_you: inquiryNeedsYou(row).needs }));\n"

# --- page (inside ADMIN_DASHBOARD_JS, a template literal: no backslashes, backticks or dollar-brace) ----------------
CLIENT = """  // ---- HAIPA Today / This Week: each "Needs Attention" inquiry opens and acts like an Inbox card (2026-12-07) ----
  var HA_T = { open: 'Open', reply: 'Reply by Email', call: 'Call', archive: 'Archive', test: 'Move to Test', inbox: 'Show in Inbox', haipa: 'HAIPA', waiting: 'Needs you', title: 'Needs Attention' };
  var haAgendaRows = { today: [], week: [] };
  var haAgendaWatching = false;
  var haAgendaFromDetail = false;
  function haInquiryCardHtml(inq) {
    var details = parseDetails(inq) || {};
    var who = escHtmlAdmin(inq.name || inq.email || 'Unknown');
    var meta = [inq.email ? escHtmlAdmin(inq.email) : '', inq.phone ? escHtmlAdmin(inq.phone) : '', fmtDate(inq.created_at)].filter(Boolean).join(' &middot; ');
    var msg = inq.message || '';
    var digits = inq.phone ? String(inq.phone).replace(/[^0-9+]/g, '') : '';
    return '<div class="item-card ha-inq' + (inq.needs_you ? ' nx-needs' : '') + '" data-ha-id="' + inq.id + '" tabindex="0" role="button" aria-label="Open the inquiry from ' + who + '">'
      + '<div class="item-top"><div><p class="item-name">' + who + '</p><p class="item-meta">' + meta + '</p></div>'
      + '<div class="item-badges">' + (inq.needs_you ? '<span class="badge nx-badge">' + HA_T.waiting + '</span>' : '')
      + '<span class="badge badge-cat">' + escHtmlAdmin(CATEGORY_LABELS[inq.category] || inq.category || '') + '</span>' + statusBadgeHtml(inq) + '</div></div>'
      + listingCardPreview(details)
      + '<p class="item-message" style="margin:0 0 10px 0;">' + escHtmlAdmin(msg.slice(0, 220)) + (msg.length > 220 ? '&hellip;' : '') + '</p>'
      + '<div class="item-actions">'
      + '<button type="button" class="primary" data-ha-act="open" data-stop="1">' + HA_T.open + '</button>'
      + (inq.email ? '<button type="button" data-ha-act="reply" data-stop="1">' + HA_T.reply + '</button>' : '')
      + (digits ? '<a class="m-only" data-stop="1" href="tel:' + digits + '">' + HA_T.call + '</a>' : '')
      + statusSelectHtml(inq, '')
      + '<button type="button" data-ha-act="archive" data-stop="1">' + HA_T.archive + '</button>'
      + '<button type="button" data-ha-act="test" data-stop="1">' + HA_T.test + '</button>'
      + '<button type="button" data-ha-act="inbox" data-stop="1">' + HA_T.inbox + '</button>'
      + '<button type="button" class="haipa-item-btn" data-ha-act="haipa" data-stop="1">' + HA_T.haipa + '</button>'
      + '</div></div>';
  }
  function haReloadAgendas() {
    ['today', 'week'].forEach(function (r) { if (haipaSubLoaded[r]) loadHaipaAgenda(r); });
  }
  // The inquiry popup is the Inbox's own; a status change or archive in there closes it, so the agenda is re-read when
  // a popup opened from here closes.
  function haWatchDetailOverlay() {
    if (haAgendaWatching || typeof MutationObserver !== 'function') return;
    var overlay = document.getElementById('inquiry-detail-overlay');
    if (!overlay) return;
    haAgendaWatching = true;
    var wasOpen = overlay.style.display !== 'none';
    new MutationObserver(function () {
      var open = overlay.style.display !== 'none';
      if (wasOpen && !open && haAgendaFromDetail) { haAgendaFromDetail = false; haReloadAgendas(); }
      wasOpen = open;
    }).observe(overlay, { attributes: true, attributeFilter: ['style'] });
  }
  function haOpenDetail(inq) {
    haWatchDetailOverlay();
    haAgendaFromDetail = true;
    openInquiryDetail(inq);
  }
  function haWireAgendaInquiries(el, range) {
    var rows = haAgendaRows[range] || [];
    function rowFor(node) {
      var card = node.closest('.ha-inq');
      var id = card ? card.getAttribute('data-ha-id') : null;
      return rows.filter(function (x) { return String(x.id) === String(id); })[0];
    }
    Array.prototype.slice.call(el.querySelectorAll('.ha-inq')).forEach(function (card) {
      card.addEventListener('click', function () { var inq = rowFor(card); if (inq) haOpenDetail(inq); });
      card.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        if (e.target !== card) return;
        e.preventDefault();
        var inq = rowFor(card); if (inq) haOpenDetail(inq);
      });
    });
    Array.prototype.slice.call(el.querySelectorAll('.ha-inq [data-stop="1"]')).forEach(function (n) {
      n.addEventListener('click', function (e) { e.stopPropagation(); });
    });
    Array.prototype.slice.call(el.querySelectorAll('.ha-inq [data-ha-act]')).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var inq = rowFor(btn); if (!inq) return;
        var act = btn.getAttribute('data-ha-act');
        if (act === 'open') haOpenDetail(inq);
        else if (act === 'reply') openReplyComposer(inq.email, haReloadAgendas);
        else if (act === 'archive') { btn.disabled = true; setInquiryStatus(inq.id, 'archived', haReloadAgendas); }
        else if (act === 'test') { btn.disabled = true; moveInquiryFolder([inq.id], 'test', haReloadAgendas); }
        else if (act === 'inbox') { if (typeof nxOpenInbox === 'function') nxOpenInbox({ id: inq.id }); else activatePanel('inbox'); }
        else if (act === 'haipa') openHaipaPopup('Inquiry from ' + (inq.name || 'Unknown'), haipaContextForInquiry(inq, parseDetails(inq)));
      });
    });
    Array.prototype.slice.call(el.querySelectorAll('.ha-inq .inq-status-select')).forEach(function (sel) {
      sel.addEventListener('change', function () { setInquiryStatus(sel.getAttribute('data-inquiry-id'), sel.value, haReloadAgendas); });
    });
  }
"""

CARDS_OLD = """      var inquiriesHtml = (d.newInquiries || []).map(function (inq) {
        return '<div class="item-card"><p style="font-weight:600;font-size:14px;margin:0 0 4px 0;">' + escHtmlAdmin(inq.name || inq.email || 'Unknown') + '<span class="badge" style="margin-left:8px;background:#f5f5f7;color:#3a3a3c;">' + escHtmlAdmin(inq.category || '') + '</span></p>'
          + '<p class="item-message" style="margin:0;">' + escHtmlAdmin((inq.message || '').slice(0, 160)) + '</p></div>';
      }).join('');
"""
CARDS_NEW = """      var haRange = range === 'week' ? 'week' : 'today';
      haAgendaRows[haRange] = d.newInquiries || [];
      var inquiriesHtml = haAgendaRows[haRange].map(haInquiryCardHtml).join('');
"""

RENDER_OLD = """      el.innerHTML = haipaAgendaSection('Meetings', meetingsHtml, 'Nothing scheduled.')
        + haipaAgendaSection('Needs Attention', inquiriesHtml, 'Nothing new.')
        + haipaAgendaSection('Pending Drafts', draftsHtml, 'No drafts awaiting review.')
        + haipaAgendaSection('New Subscribers', subCountHtml, '');
"""
RENDER_NEW = """      el.innerHTML = haipaAgendaSection('Meetings', meetingsHtml, 'Nothing scheduled.')
        + haipaAgendaSection(HA_T.title + (haAgendaRows[haRange].length ? ' (' + haAgendaRows[haRange].length + ')' : ''), inquiriesHtml, 'Nothing new.')
        + haipaAgendaSection('Pending Drafts', draftsHtml, 'No drafts awaiting review.')
        + haipaAgendaSection('New Subscribers', subCountHtml, '');
      haWireAgendaInquiries(el, haRange);
"""

TABS_OLD = """    if (!haipaSubLoaded[name]) {
      haipaSubLoaded[name] = true;
      if (name === 'today') loadHaipaAgenda('today');
      if (name === 'week') loadHaipaAgenda('week');
      if (name === 'analytics') loadHaipaAnalytics();
    }
"""
TABS_NEW = """    // Today and This Week are re-read on every visit (an action elsewhere may have cleared an item); Analytics once.
    if (name === 'today' || name === 'week') { haipaSubLoaded[name] = true; loadHaipaAgenda(name); }
    else if (!haipaSubLoaded[name]) {
      haipaSubLoaded[name] = true;
      if (name === 'analytics') loadHaipaAnalytics();
    }
"""

CSS = """  .haipa-agenda-list .ha-inq { cursor:pointer; }
  .haipa-agenda-list .ha-inq:focus-visible { outline:2px solid #1d1d1f; outline-offset:2px; }
  .haipa-agenda-list .ha-inq .item-message { white-space:pre-wrap; }
"""

BLOCKS = [
    ("client", "above", "js", "  function loadHaipaAgenda(range) {\n", CLIENT),
    ("css", "below", "css", "  .haipa-agenda-list { display:flex; flex-direction:column; gap:10px; }\n", CSS),
]
SWAPS = [
    ("query", QUERY_OLD, QUERY_NEW),
    ("flag", FLAG_OLD, FLAG_NEW),
    ("cards", CARDS_OLD, CARDS_NEW),
    ("render", RENDER_OLD, RENDER_NEW),
    ("tabs", TABS_OLD, TABS_NEW),
]
INLINE = []
REQUIRES = ["// INBOX-NEEDS-YOU:BEGIN server\n", "function inquiryNeedsYou(row) {", "  function loadHaipaAgenda(range) {\n", "const INQUIRY_NOT_TEST_SQL = "]


def assert_template_safe():
    for name, text in (("client", CLIENT), ("cards", CARDS_NEW), ("render", RENDER_NEW), ("tabs", TABS_NEW), ("css", CSS)):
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
        assert r in s, f"refusing: {r.strip()!r} is not in this file (apply the Needs-you add-on first)"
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
