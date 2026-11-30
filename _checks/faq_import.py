#!/usr/bin/env python3
"""Import the /faq content into worker.js from the FAQ artifact HTML Roozbeh supplied (2026-11-20).

Content only: replaces the body of the FAQ_CATEGORIES array, the <p class="sub"> intro and the
ogTags description inside renderFAQPage(). Markup, CSS, TOC, CTA and the renderer stay untouched.
Re-runnable: it finds the array by its markers, not by line numbers, and skips edits already made.

Usage:
  python3 -I _checks/faq_import.py <artifact.html> [--worker worker.js] [--dry-run] [--out generated.js]

Parsing rules (the artifact is treated as data; only its markup is read):
  <section class="cat" id=..><h2>title</h2> ... <details class="qa"><summary><h3>Q</h3>...</summary>
  <div class="ans"><p>A</p></div></details>
  q = h3 inner HTML (text only), a = .ans p inner HTML (text + <a href> links only; any other tag aborts).
  https://ottawaidealhomes.ca/<path> links become site-relative (/narges/ -> /narges); each relative
  path is checked against worker.js routes (SITEMAP_STATIC_PATHS, url.pathname === "...", RESOURCE_TOPICS).
  External links stay absolute. Entities are decoded; "&" is re-escaped only where it would start a
  character reference, matching the bare "&" the file already uses in titles.
  q/a are emitted with json.dumps (double-quoted JSON strings), never template literals, so no
  backtick or "${" can enter the Worker source.
"""
import argparse, html, json, re, sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://ottawaidealhomes.ca"


class FaqParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.cats, self.cur, self.item = [], None, None
        self.mode = None          # "h2" | "h3" | "p" | None
        self.buf, self.a_href, self.a_depth = [], None, 0
        self.in_ans = False
        self.sub = None; self.meta_desc = None; self.in_sub = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "meta" and a.get("name") == "description":
            self.meta_desc = a.get("content")
        if tag == "section" and a.get("class") == "cat":
            self.cur = {"id": a["id"], "title": None, "items": []}; self.cats.append(self.cur)
        elif tag == "p" and a.get("class") == "sub" and self.sub is None:
            self.in_sub = True; self.buf = []
        elif self.cur is None:
            return
        elif tag == "h2":
            self.mode = "h2"; self.buf = []
        elif tag == "details" and a.get("class") == "qa":
            # id is optional; only the Persian /fa add-on (_checks/patch_oih_fa_page.py) reads it
            self.item = {"q": None, "a": None, "id": a.get("id")}; self.cur["items"].append(self.item)
        elif tag == "h3" and self.item is not None:
            self.mode = "h3"; self.buf = []
        elif tag == "div" and a.get("class") == "ans":
            self.in_ans = True
        elif tag == "p" and self.in_ans:
            self.mode = "p"; self.buf = []
        elif self.mode in ("h3", "p"):
            if tag == "bdi" and not attrs:
                # 2026-11-29: bare <bdi> isolates Latin runs inside Persian (RTL) text; kept as is
                self.buf.append("<bdi>")
            elif tag == "a" and self.mode == "p":
                extra = [k for k in a if k != "href"]
                if extra:
                    raise SystemExit(f"anchor with extra attributes {extra} in: {self.item['q'] or self.buf}")
                self.a_href = a["href"]; self.buf.append('<a href="%s">' % attr_escape(convert_href(self.a_href)))
            else:
                raise SystemExit(f"unexpected <{tag}> inside {self.mode} (q={self.item and self.item['q']})")

    def handle_endtag(self, tag):
        if self.in_sub and tag == "p":
            self.sub = "".join(self.buf).strip(); self.in_sub = False; self.buf = []; return
        if self.cur is None:
            return
        if tag == "h2" and self.mode == "h2":
            self.cur["title"] = "".join(self.buf).strip(); self.mode = None
        elif tag == "h3" and self.mode == "h3":
            self.item["q"] = "".join(self.buf).strip(); self.mode = None
        elif tag == "p" and self.mode == "p":
            self.item["a"] = "".join(self.buf).strip(); self.mode = None
        elif tag == "a" and self.mode == "p":
            self.buf.append("</a>")
        elif tag == "bdi" and self.mode in ("h3", "p"):
            self.buf.append("</bdi>")
        elif tag == "div" and self.in_ans:
            self.in_ans = False
        elif tag == "section":
            self.cur = None

    def handle_data(self, data):
        if self.mode or self.in_sub:
            self.buf.append(text_escape(data))


def text_escape(s):
    # Decoded text -> HTML text. "<" and ">" always; "&" only when it would start a char reference.
    s = s.replace("<", "&lt;").replace(">", "&gt;")
    return re.sub(r"&(?=[A-Za-z0-9#])", "&amp;", s)


def attr_escape(s):
    return s.replace("&", "&amp;").replace('"', "&quot;")


HREFS = []  # (original, converted)


def convert_href(h):
    out = h
    if h.startswith(SITE + "/") or h == SITE:
        out = h[len(SITE):] or "/"
        if len(out) > 1 and out.endswith("/"):
            out = out[:-1]
    HREFS.append((h, out))
    return out


def route_exists(path, worker_src):
    path = path.split("#", 1)[0] or "/"  # /buyers#ibp-guide -> /buyers (the fragment itself is checked by the smoke)
    if path in ("/",):
        return True
    m = re.search(r"const SITEMAP_STATIC_PATHS = \[(.*?)\];", worker_src, re.S)
    if m and ('"%s"' % path) in m.group(1):
        return True
    if ('url.pathname === "%s"' % path) in worker_src or ('pathname === "%s"' % path) in worker_src:
        return True
    r = re.match(r"^/resources/([a-z0-9-]+)$", path)
    if r:
        t = re.search(r"const RESOURCE_TOPICS = \{(.*?)\n\};", worker_src, re.S)
        if t and re.search(r'["\']?%s["\']?\s*:' % re.escape(r.group(1)), t.group(1)):
            return True
    return False


def js_block(cats):
    lines = ["const FAQ_CATEGORIES = ["]
    for c in cats:
        lines += ["  {", "    id: %s," % json.dumps(c["id"]), "    title: %s," % json.dumps(c["title"], ensure_ascii=False), "    items: ["]
        for it in c["items"]:
            lines += ["      {", "        q: %s," % json.dumps(it["q"], ensure_ascii=False), "        a: %s," % json.dumps(it["a"], ensure_ascii=False), "      },"]
        lines += ["    ],", "  },"]
    lines.append("];")
    return "\n".join(lines)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("artifact"); ap.add_argument("--worker", default=str(ROOT / "worker.js"))
    ap.add_argument("--dry-run", action="store_true"); ap.add_argument("--out")
    args = ap.parse_args()

    p = FaqParser(); p.feed(Path(args.artifact).read_text(encoding="utf-8"))
    cats = p.cats
    n_items = sum(len(c["items"]) for c in cats)
    for c in cats:
        assert c["title"], c["id"]
        for it in c["items"]:
            assert it["q"] and it["a"], (c["id"], it)
    print(f"parsed {len(cats)} categories, {n_items} items; hero sub={'yes' if p.sub else 'NO'}; meta description={'yes' if p.meta_desc else 'NO'}")

    worker = Path(args.worker); src = worker.read_text(encoding="utf-8")
    bad = []
    for orig, conv in sorted(set(HREFS)):
        if conv.startswith("/"):
            ok = route_exists(conv, src); print(f"  link {orig} -> {conv} : {'ok' if ok else 'NOT FOUND'}")
            if not ok: bad.append(conv)
        else:
            print(f"  link {orig} : external, kept")
    if bad:
        raise SystemExit("unresolved site-relative links: %s" % bad)

    block = js_block(cats)
    for forbidden in ("`", "${"):
        if forbidden in block:
            raise SystemExit("forbidden sequence %r in generated block" % forbidden)
    if args.out:
        Path(args.out).write_text(block + "\n", encoding="utf-8")

    start = src.index("const FAQ_CATEGORIES = [")
    end_marker = "\nfunction renderFAQPage("
    end = src.index(end_marker, start)
    old_arr = src[start:end].rstrip("\n")
    assert old_arr.endswith("];"), "array end marker not where expected"
    new_src = src[:start] + block + "\n" + src[end:]  # keeps the blank line before renderFAQPage

    # comment block: note the rewrite once
    note = ("// 2026-11-20: rewritten to the 156-question, 16-topic FAQ supplied by Roozbeh (imported from his artifact HTML\n"
            "// by _checks/faq_import.py; q/a are plain JSON strings, site links made relative). Re-run that script to update.\n")
    anchor = "// HAI elsewhere on the site. Update this list whenever a tool's behaviour changes.\n"
    if anchor in new_src and "2026-11-20: rewritten to the 156-question" not in new_src:
        new_src = new_src.replace(anchor, anchor + note, 1)

    # The two content lines inside renderFAQPage(): edit only within that function's body, because
    # other pages also have a <p class="sub"> and an ogTags() call.
    fs = new_src.index("\nfunction renderFAQPage(") + 1
    fe = new_src.index("\n}\n", fs) + 3
    fn = new_src[fs:fe]
    assert fn.count('<p class="sub">') == 1 and fn.count("ogTags({") == 1, "renderFAQPage body not as expected"
    # hero sub (keep ${AGENT_NAME} for HAI, as the template line does)
    if p.sub:
        sub = p.sub.replace("HAI", "${AGENT_NAME}")
        fn, n = re.subn(r'(<p class="sub">)[^\n]*(</p>\n)', lambda m: m.group(1) + sub + m.group(2), fn, count=1)
        assert n == 1, "hero sub line not found"
    # ogTags description
    if p.meta_desc:
        pat = r'(ogTags\(\{ title: `FAQ — \$\{SITE_NAME\}`, description: )"[^"\n]*"(, path: "/faq" \}\))'
        fn, n = re.subn(pat, lambda m: m.group(1) + json.dumps(p.meta_desc, ensure_ascii=False) + m.group(2), fn, count=1)
        assert n == 1, "ogTags description not found"
    new_src = new_src[:fs] + fn + new_src[fe:]

    if args.dry_run:
        print("dry run: worker.js not written"); return
    if new_src != src:
        worker.write_text(new_src, encoding="utf-8"); print(f"wrote {worker} ({len(src)} -> {len(new_src)} bytes)")
    else:
        print("worker.js already up to date")


if __name__ == "__main__":
    main()
