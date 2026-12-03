#!/usr/bin/env python3
"""OIH admin redesign, phase F (2026-11-30): sidebar headings and the Contacts & Occasions rename.

PLAN.md phase F and section 2.1. The sidebar (which is also the phone drawer) is grouped under CLIENTS / BUSINESS /
MARKETING, with Integrations and Account under a last heading, as in the approved today-v2 preview:
  Today, HAIPA
  CLIENTS    Inbox, NRG Agent (right after Inbox, badge kept: Roozbeh 2026-11-30), Live Chat, Contacts & Occasions, Calendar
  BUSINESS   Sold Listings
  MARKETING  Blog, Market Update, Video Studio, Google Ads, Meta Ads, Google Business, Analytics
  SETTINGS   Integrations, Account
"Subscribers" becomes "Contacts & Occasions" (sidebar, drawer, phone title and the panel title). Nothing else changes:
every button keeps its data-panel, id and badge; the buttons are moved (not copied) into the groups by a small inline
script that runs right after the sidebar is parsed, so DOM order = visual order (keyboard and screen readers follow
the groups). A sidebar button not in the list (a future tab) is kept, at the end, so no panel can become unreachable.
The desktop sidebar scrolls when the window is short.

Stacked on phase E; refuses without E. Remove F before E.

Usage:
  python3 _checks/patch_admin_redesign_f_sidebar.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_admin_redesign_f_sidebar.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_admin_redesign_f_sidebar.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
Smoke: _checks/smoke_admin_sidebar.cjs. Wording: s.head.* and s.nav.contacts (microcopy 2.12). s.head.settings is
not in the deck yet: "Settings" (the approved preview's word) until Content adds it.
"""
import sys

TAG = "ADMIN-REDESIGN-F"
LATER_PHASES = ['ADMIN-REDESIGN-J:BEGIN', 'ADMIN-REDESIGN-G:BEGIN', 'ADMIN-REDESIGN-L:BEGIN']  # marker prefixes of phases stacked on this one (refuse --remove while present)

NAV_SCRIPT = """      <script>
      (function () {
        // Sidebar groups (OIH admin redesign F). Strings: microcopy 2.12; s.head.settings is new (not in the deck yet).
        var NAV_T = { 's.head.clients': 'Clients', 's.head.business': 'Business', 's.head.marketing': 'Marketing', 's.head.settings': 'Settings' };
        var GROUPS = [
          [null, ['today', 'haipa']],
          ['s.head.clients', ['inbox', 'nrgAgent', 'livechat', 'subscribers', 'calendar']],
          ['s.head.business', ['soldListings']],
          ['s.head.marketing', ['blog', 'marketUpdate', 'videoStudio', 'googleAds', 'metaAds', 'googleBusiness', 'analytics']],
          ['s.head.settings', ['integrations', 'account']]
        ];
        var nav = document.querySelector('.admin-sidebar .admin-nav');
        if (!nav) return;
        var placed = {};
        GROUPS.forEach(function (g) {
          if (g[0]) { var h = document.createElement('p'); h.className = 'admin-nav-head'; h.textContent = NAV_T[g[0]]; nav.appendChild(h); }
          g[1].forEach(function (p) {
            var b = nav.querySelector('.admin-nav-item[data-panel="' + p + '"]');
            if (b) { nav.appendChild(b); placed[p] = true; }
          });
        });
        Array.prototype.slice.call(nav.querySelectorAll('.admin-nav-item')).forEach(function (b) {
          if (!placed[b.getAttribute('data-panel')]) nav.appendChild(b);
        });
      })();
      </script>
"""

CSS = """  .admin-nav-head { margin:14px 12px 4px 12px; font-size:11px; font-weight:600; letter-spacing:0.08em; text-transform:uppercase; color:rgba(255,255,255,0.45); }
  @media (min-width: 861px) {
    .admin-sidebar { overflow-y:auto; }
    .admin-nav-item { padding:9px 12px; }
  }
  @media (max-width: 860px) {
    .admin-nav-head { margin:16px 12px 4px 12px; font-size:11.5px; }
  }
"""

BLOCKS = [
    ("nav-groups", "above", "html", '      <div class="admin-user-row">\n', NAV_SCRIPT),
    ("css", "above", "css", "  @media (max-width: 370px) {\n    .m-tab { font-size:10px; }\n", CSS),
]

INLINE = [
    ("nav-contacts", '<button class="admin-nav-item" type="button" data-panel="subscribers">Subscribers',
     '<button class="admin-nav-item" type="button" data-panel="subscribers">Contacts &amp; Occasions', "html"),
    ("panel-contacts", '<h1 class="panel-title">Subscribers</h1>', '<h1 class="panel-title">Contacts &amp; Occasions</h1>', "html"),
]

REQUIRES = ["<!-- ADMIN-REDESIGN-E:BEGIN nav-today -->", "// ADMIN-REDESIGN-K:BEGIN admin-js\n"]


def client_side_text():
    out = {"nav script": NAV_SCRIPT, "css": CSS}
    for name, _, new, _s in INLINE:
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


def inline_markers(name, style="js"):
    if style == "html":
        return f"<!-- {TAG}:BEGIN {name} -->", f"<!-- {TAG}:END {name} -->"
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
    for style in ("js", "html"):
        b_mark, e_mark = inline_markers(name, style)
        b = s.find(b_mark)
        if b != -1:
            break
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


def apply_inline(s, item):
    name, old, new, style = item
    n = s.count(old)
    assert n == 1, f"{name}: text found {n} times (expected 1): {old[:80]!r}"
    b, e = inline_markers(name, style)
    return s.replace(old, b + new + e, 1)


def remove(s):
    for item in reversed(INLINE):
        loc = find_inline(s, item[0])
        if loc:
            s = s[: loc[0]] + item[1] + s[loc[1]:]
    for block in reversed(BLOCKS):
        loc = find_block(s, block[0])
        if loc:
            s = s[: loc[0]] + s[loc[1]:]
    return s


def apply(s):
    for r in REQUIRES:
        assert r in s, f"refusing: {r.strip()!r} is not in this file (apply phase E first)"
    s = remove(s)
    for block in BLOCKS:
        s = apply_one(s, block)
    for item in INLINE:
        s = apply_inline(s, item)
    return s


def status(s):
    found = [find_block(s, b[0]) is not None for b in BLOCKS] + [find_inline(s, i[0]) is not None for i in INLINE]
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
    # Phases stack (B, then C, then D) and the later ones edit lines inside the earlier ones' blocks: removing or
    # re-applying an earlier phase under a later one would leave the later phase broken (QA D1). Refuse with exit 3.
    on_top = [t.split(":")[0] for t in LATER_PHASES if t in s]
    if on_top and "--check" not in flags:
        if "--remove" in flags or status(s) != "applied":
            print(f"{TAG} refusing: {', '.join(on_top)} is applied on top of this phase; remove it first: {path}")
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
