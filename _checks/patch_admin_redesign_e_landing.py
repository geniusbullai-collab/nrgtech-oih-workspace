#!/usr/bin/env python3
"""OIH admin redesign, phase E (2026-11-30): /admin opens on Today; phone tabs Today · Inbox · Chat · Calendar · More.

PLAN.md phase E: Today becomes the landing panel (sidebar item, panel, phone title and the first activatePanel call),
and the phone bottom tabs become Today · Inbox · Chat · Calendar · More. HAIPA leaves the tab bar and stays in the top
bar ("Ask HAIPA") and in the sidebar/drawer. The #subscribers/occasions deep link from the morning digest still wins.
Folds in phase B QA lows (qa/2026-11-30-phase-b-today-signoff.md):
  L1  Today never shows a row Narges just handled: logInquiryActivity (every reply, status change, folder move and
      inbound client email goes through it) clears the D1 "admin_today:v1" cache, and opening Today always re-reads
      (it paints the last copy first, so there is no blank flash).
  L2  January: the inquiries read reaches back min(yearStart, now - 30 days), so last December's closed or archived
      rows count in "New inquiries · 7 / 30 days".

Stacked on phase D (and C, B, K); refuses without D. E swaps lines inside B's blocks (Today nav/panel, the L1 re-read,
the L2 bind), so B's script refuses --remove while E is applied (B's LATER_PHASES). Remove E (and F) first.

Usage:
  python3 _checks/patch_admin_redesign_e_landing.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_admin_redesign_e_landing.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_admin_redesign_e_landing.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
Smoke: _checks/smoke_admin_landing.cjs. Wording: s.tab.* keys (microcopy 2.12), word for word.
"""
import sys

TAG = "ADMIN-REDESIGN-E"
LATER_PHASES = ['ADMIN-REDESIGN-F:BEGIN', 'ADMIN-REDESIGN-J:BEGIN', 'ADMIN-REDESIGN-G:BEGIN']  # marker prefixes of phases stacked on this one (refuse --remove while present)

TODAY_TAB = ('<button type="button" class="m-tab active" data-m-panel="today"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
             '<circle cx="12" cy="12" r="4"/><path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>Today</button>')
HAIPA_TAB = ('<button type="button" class="m-tab" data-m-panel="haipa"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
             '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/></svg>HAIPA<span class="m-tab-badge" id="m-badge-haipa"></span></button>')

L1_SERVER = """  // ADMIN redesign E (QA B L1): any logged action can change Today's rows, so its 60 s D1 cache goes (D1, never KV).
  await appStateDelete(env, TODAY_CACHE_KEY);
"""

BLOCKS = [
    ("today-cache", "below", "js", "async function logInquiryActivity(env, { inquiryId, email, type, detail, actor, refId }) {\n  if (!env.OIH_DB) return;\n", L1_SERVER),
]

# (name, original, replacement, marker style)
INLINE = [
    ("nav-today", '<button class="admin-nav-item" type="button" data-panel="today">Today</button>',
     '<button class="admin-nav-item active" type="button" data-panel="today">Today</button>', "html"),
    ("nav-inbox", '<button class="admin-nav-item active" type="button" data-panel="inbox">Inbox',
     '<button class="admin-nav-item" type="button" data-panel="inbox">Inbox', "html"),
    ("panel-today", '<div class="admin-panel" data-panel-content="today">', '<div class="admin-panel active" data-panel-content="today">', "html"),
    ("panel-inbox", '<div class="admin-panel active" data-panel-content="inbox">', '<div class="admin-panel" data-panel-content="inbox">', "html"),
    ("m-title", '<span class="m-title" id="m-title">Inbox</span>', '<span class="m-title" id="m-title">Today</span>', "html"),
    ("tab-today", '<button type="button" class="m-tab active" data-m-panel="inbox">', TODAY_TAB + '<button type="button" class="m-tab" data-m-panel="inbox">', "html"),
    ("tab-haipa", HAIPA_TAB, "", "html"),
    ("first-panel", "  } else {\n    activatePanel('inbox');\n  }\n})();\n", "  } else {\n    activatePanel('today');\n  }\n})();\n", "js"),
    ("today-reread", "    if (!tdState.data || Date.now() - tdState.loadedAt > TD_STALE_MS) tdLoad(false);\n    else tdRender();",
     "    // E (QA B L1): always re-read on open; the last copy paints first so there is no blank flash.\n    if (tdState.data) tdRender();\n    tdLoad(false);", "js"),
    ("jan-window", "rows = (await env.OIH_DB.prepare(sql).bind(z.yearStart).all()).results || [];",
     "rows = (await env.OIH_DB.prepare(sql).bind(Math.min(z.yearStart, now - 30 * 86400000)).all()).results || [];", "js"),
]

REQUIRES = ["// ADMIN-REDESIGN-D:BEGIN server\n", "// ADMIN-REDESIGN-B:BEGIN server\n"]


def client_side_text():
    return {name: new for name, _, new, _s in INLINE if name not in ("jan-window",)}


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
        assert r in s, f"refusing: {r.strip()!r} is not in this file (apply phase D first)"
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
