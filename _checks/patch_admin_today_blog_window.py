#!/usr/bin/env python3
"""OIH admin (2026-12-01): the Today page's "Blog posts" row counts the last 30 days and says so. Roozbeh's bug 2.

Before: todayLoadBlog counted WordPress posts with status "publish" dated since Monday 00:00 Ottawa, and the row said
"0 published" with no window, so on a Monday morning it read as if nothing had been published (the public feed had 8
posts in the previous 30 days). Now the row counts posts published today or in the 29 days before (Ottawa calendar, from
todayZone's dayStart, so the number is stable for a whole day) and the label says the window: "8 published in 30 days"
(copy keys t.mkt.blog_val_nogoal / t.mkt.blog_val take {days} from the server's windowDays). The source is unchanged:
WordPress via handleAdminBlogPosts (newest 100 posts across publish/draft/pending; the admin blog editor and HAIPA both
write to WordPress only, so there is no second store to count). The "not_connected" error state is untouched.

Stacked on phase B (Today); refuses without it. B's script refuses --remove while this is applied.

Usage:
  python3 _checks/patch_admin_today_blog_window.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_admin_today_blog_window.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_admin_today_blog_window.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
Smoke: _checks/smoke_admin_blog_window.cjs (and smoke_admin_today.cjs adapts its blog expectations when this is applied).
"""
import sys

TAG = "TODAY-BLOG-30D"
LATER_PHASES = []

CONST = """// "Blog posts" on Today: published in the last TODAY_BLOG_WINDOW_DAYS days (today plus the days before it, Ottawa calendar).
const TODAY_BLOG_WINDOW_DAYS = 30;
"""

RETURN_OLD = 'return { ok: true, n: (d.posts || []).filter((p) => p.status === "publish" && todayTime(p.date) >= z.weekStart).length, goal: null };'
RETURN_NEW = 'const since = z.dayStart - (TODAY_BLOG_WINDOW_DAYS - 1) * 86400000; return { ok: true, n: (d.posts || []).filter((p) => p.status === "publish" && todayTime(p.date) >= since).length, windowDays: TODAY_BLOG_WINDOW_DAYS, goal: null };'

KEYS_OLD = "    't.mkt.blog_val': '{n} of {goal}',\n    't.mkt.blog_val_nogoal': '{n} published',\n"
KEYS_NEW = "    't.mkt.blog_val': '{n} of {goal} in {days} days',\n    't.mkt.blog_val_nogoal': '{n} published in {days} days',\n"

RENDER_OLD = "rows += tdRow(tdT('t.mkt.blog'), b.ok ? tdEsc(b.goal ? tdT('t.mkt.blog_val', { n: b.n || 0, goal: b.goal }) : tdT('t.mkt.blog_val_nogoal', { n: b.n || 0 })) : err, { cls: b.ok ? 'td-ink' : '' });"
RENDER_NEW = "rows += tdRow(tdT('t.mkt.blog'), b.ok ? tdEsc(b.goal ? tdT('t.mkt.blog_val', { n: b.n || 0, goal: b.goal, days: b.windowDays || 30 }) : tdT('t.mkt.blog_val_nogoal', { n: b.n || 0, days: b.windowDays || 30 })) : err, { cls: b.ok ? 'td-ink' : '' });"

BLOCKS = [
    ("const", "above", "js", "async function todayLoadBlog(request, env, z) {\n", CONST),
]
SWAPS = [
    ("keys", KEYS_OLD, KEYS_NEW),
]
INLINE = [
    ("return", RETURN_OLD, RETURN_NEW),
    ("render", RENDER_OLD, RENDER_NEW),
]
REQUIRES = ["// ADMIN-REDESIGN-B:BEGIN server\n", "async function todayLoadBlog(request, env, z) {\n"]


def assert_template_safe():
    for name, text in (("keys", KEYS_NEW), ("render", RENDER_NEW)):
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
        assert r in s, f"refusing: {r.strip()!r} is not in this file (apply phase B first)"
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
