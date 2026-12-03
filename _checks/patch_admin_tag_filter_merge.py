#!/usr/bin/env python3
"""OIH admin: ONE merged tag list in the Contacts & Occasions tag filter (Narges, 2026-12-02).

Builds on _checks/patch_admin_contact_tags.py (ADMIN-TAGS, live 99b8a000). Today `<select id="sub-filter-tag">` lists
her tags, Mailchimp tags and Follow Up Boss tags in three optgroups, so "Agent" can appear three times. After this
patch every tag name appears once (merged across the three sources on the same lowercase key the tags code uses),
with her casing when she has the tag, else the first source's; the count is the number of DISTINCT contacts carrying
that key in any source (identity = lowercase email, or the record itself when it has none, as the "All" tab merges),
not the sum of three counts. Choosing it filters on all sources together (ctRecordHasKey already does). Tag
suggestions in the Add-tag box and the View Details rows keep their per-source grouping; only the filter changes.

Usage:
  python3 _checks/patch_admin_tag_filter_merge.py [path/to/worker.js]            apply (idempotent)
  python3 _checks/patch_admin_tag_filter_merge.py [path/to/worker.js] --remove   take it back out (original bytes)
  python3 _checks/patch_admin_tag_filter_merge.py [path/to/worker.js] --check    exit 0 applied, 1 absent, 2 partial
Default path when none is given: _checks/preview/worker.tagmerge.js (a COPY; root worker.js is applied by Rome under
the deploy lock and is never the default here). Every run prints the sha256 prefix before and after.

Blocks sit between "ADMIN-TAGS-MERGE:BEGIN <name>" / "ADMIN-TAGS-MERGE:END <name>" markers, anchored on one existing
line that must occur exactly once; inline swaps use /* ADMIN-TAGS-MERGE:BEGIN name */ ... /* ADMIN-TAGS-MERGE:END name */
and keep the original phrase here, so --remove gives back the original bytes. Applying twice is refused.

Hunks (all inside ADMIN_DASHBOARD_JS, i.e. inside a backtick template: no backslash, backtick or dollar-brace):
  filter-merge-fn   ctMergedFilterOptions(admin, src): the flat, merged, counted, alphabetical <option> list.
  filter-html       (inline) ctRefreshFilter builds its list from ctMergedFilterOptions instead of three ctOptGroup calls.
  filter-comment    (inline) the comment above ctRefreshFilter no longer says "optgroups".
ctOptGroup stays defined (unused after this patch) so --remove is a pure byte revert.
Smoke: _checks/smoke_admin_tag_filter_merge.cjs (wired from smoke.cjs; SKIPs when the add-on is absent).
Preview: OIH_WORKER=<patched copy> OIH_PREVIEW_SUFFIX=-tagmerge node _checks/preview/render_admin_contact_tags.cjs,
         then open admin-contact-tags-tagmerge.html?merge=1&filteropen=1 (SAMPLE DATA; the filter shown as a list).
"""
import hashlib
import os
import sys

TAG = "ADMIN-TAGS-MERGE"
DEFAULT_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "preview", "worker.tagmerge.js")

FILTER_MERGE_FN = r'''  // One flat list for the filter (Narges, 2026-12-02): every tag name once across her tags, Mailchimp and Follow Up
  // Boss (same lowercase key as ctKey), shown with her casing when she has it, else the first source's (Mailchimp,
  // then Follow Up Boss). The count is the number of distinct contacts carrying that key in ANY source: identity is
  // the lowercase email, or the record itself when it has none, exactly as the "All" tab merges, so a contact in two
  // sources counts once. Picking one filters through ctRecordHasKey, which already looks at all three sources.
  function ctMergedFilterOptions(admin, src) {
    var names = {}, seen = {}, noMailSeq = 0;
    function idFor(email) { return email ? 'email:' + String(email).toLowerCase() : 'nomail:' + (noMailSeq++); }
    function name(key, n) { if (key && !names[key]) names[key] = n; }
    function hit(key, id) { if (!key) return; if (!seen[key]) seen[key] = {}; seen[key][id] = true; }
    Object.keys(admin || {}).forEach(function (k) { name(k, admin[k].name); });
    Object.keys((src && src.mc) || {}).forEach(function (k) { name(k, src.mc[k].name); });
    Object.keys((src && src.fub) || {}).forEach(function (k) { name(k, src.fub[k].name); });
    Object.keys(ctState.byEmail || {}).forEach(function (email) {
      var id = idFor(email);
      (ctState.byEmail[email] || []).forEach(function (t) { var k = ctKey(t); name(k, t); hit(k, id); });
    });
    function fromCache(list) {
      (list || []).forEach(function (c) { var id = idFor(c.email); (c.tags || []).forEach(function (t) { var k = ctKey(t); name(k, t); hit(k, id); }); });
    }
    fromCache(subscribersCache.mailchimp && subscribersCache.mailchimp.contacts);
    fromCache(subscribersCache.fub && subscribersCache.fub.contacts);
    var list = Object.keys(seen).map(function (k) { return { key: k, name: names[k] || k, count: Object.keys(seen[k]).length }; })
      .sort(function (a, b) { return a.name.localeCompare(b.name); });
    return list.map(function (t) { return '<option value="' + ctAttr(t.key) + '" data-name="' + ctAttr(t.name) + '">' + escHtmlAdmin(t.name) + ' (' + t.count + ')</option>'; }).join('');
  }
'''

# (name, kind, style, anchor line, content): the block goes above/below the one line that holds the anchor.
BLOCKS = [
    ("filter-merge-fn", "above", "js", "  // Rebuilds the filter's optgroups from what is loaded; keeps the chosen value across tab changes and reloads.\n", FILTER_MERGE_FN),
]

# Inline swaps inside existing JS lines: (name, original phrase, replacement). --remove puts the original back.
FILTER_HTML_OLD = "ctOptGroup('Your tags', admin) + ctOptGroup('Mailchimp tags', src.mc) + ctOptGroup('Follow Up Boss tags', src.fub)"
FILTER_HTML_NEW = "ctMergedFilterOptions(admin, src)"
FILTER_COMMENT_OLD = "Rebuilds the filter's optgroups from what is loaded;"
FILTER_COMMENT_NEW = "Rebuilds the filter's one merged tag list (every name once, counted across all sources) from what is loaded;"
INLINE = [("filter-html", FILTER_HTML_OLD, FILTER_HTML_NEW), ("filter-comment", FILTER_COMMENT_OLD, FILTER_COMMENT_NEW)]


def assert_template_safe():
    # Everything here lives inside a backtick template: no backslash, backtick or dollar-brace.
    for name, text in (("filter-merge-fn", FILTER_MERGE_FN), ("filter-html", FILTER_HTML_NEW), ("filter-comment", FILTER_COMMENT_NEW)):
        for bad in ("\\", "`", "${"):
            assert bad not in text, f"{name}: contains {bad!r} (worker.js template-literal rule)"
    assert ".put(" not in FILTER_MERGE_FN and "fetch(" not in FILTER_MERGE_FN, "the filter list is built from loaded data only"


def markers(name, style, indent):
    if style == "html":
        return f"{indent}<!-- {TAG}:BEGIN {name} -->\n", f"{indent}<!-- {TAG}:END {name} -->\n"
    if style == "css":
        return f"{indent}/* {TAG}:BEGIN {name} */\n", f"{indent}/* {TAG}:END {name} */\n"
    return f"{indent}// {TAG}:BEGIN {name}\n", f"{indent}// {TAG}:END {name}\n"


def inline_markers(name):
    return f"/* {TAG}:BEGIN {name} */ ", f" /* {TAG}:END {name} */"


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
    """(line_start, line_end) of the one line holding `key`; refuses a missing or duplicated anchor."""
    n = s.count(key)
    assert n == 1, f"anchor found {n} times (expected 1): {key[:100]!r}"
    at = s.index(key)
    start = s.rfind("\n", 0, at) + 1
    assert start == at, f"anchor does not start a line: {key[:100]!r}"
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
    name, old, new = item
    n = s.count(old)
    assert n == 1, f"{name}: phrase found {n} times (expected 1): {old!r}"
    b, e = inline_markers(name)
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
    assert "// ADMIN-TAGS:BEGIN admin-js" in s, "contact tags (patch_admin_contact_tags.py) must be applied first"
    s = remove(s)  # every run starts from the original bytes, so a re-run is exact
    for block in BLOCKS:
        s = apply_one(s, block)
    for item in INLINE:
        s = apply_inline(s, item)
    return s


def status(s):
    found = [find_block(s, b[0]) is not None for b in BLOCKS] + [find_inline(s, i[0]) is not None for i in INLINE]
    return "applied" if all(found) else ("absent" if not any(found) else "partial")


def sha(s):
    return hashlib.sha256(s.encode("utf-8")).hexdigest()[:8]


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    if len(args) > 1 or any(f not in ("--check", "--remove") for f in flags):
        print(__doc__)
        sys.exit(64)
    assert_template_safe()
    path = args[0] if args else DEFAULT_PATH
    if not os.path.exists(path):
        print(f"{TAG}: {path} does not exist (copy worker.js there first; root worker.js is never the default)")
        sys.exit(66)
    s = open(path, encoding="utf-8").read()
    st = status(s)
    if "--check" in flags:
        # Also proves a clean apply is possible when absent (anchors present exactly once) without writing anything.
        note = ""
        if st == "absent":
            try:
                out = apply(s)
                note = f"; applies cleanly -> sha256 {sha(out)}"
            except AssertionError as err:
                note = f"; would NOT apply: {err}"
        print(f"{TAG} {st}: {path} (sha256 {sha(s)}{note})")
        sys.exit({"applied": 0, "absent": 1, "partial": 2}[st])
    if "--remove" in flags:
        out = remove(s)
    else:
        if st == "applied":
            print(f"{TAG} apply: refusing, already applied to {path} (sha256 {sha(s)}); use --remove first")
            sys.exit(3)
        out = apply(s)
    if out == s:
        print(f"{TAG} {'remove' if '--remove' in flags else 'apply'}: no change ({st}): {path} (sha256 {sha(s)})")
        return
    open(path, "w", encoding="utf-8").write(out)
    print(f"{TAG} {'removed from' if '--remove' in flags else 'applied to'} {path} ({status(out)}): sha256 {sha(s)} -> {sha(out)}")


if __name__ == "__main__":
    main()
