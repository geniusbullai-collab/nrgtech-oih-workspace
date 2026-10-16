#!/usr/bin/env python3
"""Bundle nrg-ai/kb/*.md into a JS constant and splice it into src/worker.js.

Markers in worker.js:  /* NRG_AI_KB_START */ ... /* NRG_AI_KB_END */
Keywords per doc come from kb/00_index.md (table rows) with a fallback to headings.
"""
import json, os, re, sys, glob

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KB = os.path.join(ROOT, "kb")
WORKER = os.path.join(ROOT, "src", "worker.js")
START, END = "/* NRG_AI_KB_START */", "/* NRG_AI_KB_END */"

def parse_index():
    """Return {file_basename: [keywords]} from the 00_index.md table."""
    kw = {}
    p = os.path.join(KB, "00_index.md")
    if not os.path.exists(p):
        return kw
    for line in open(p, encoding="utf-8"):
        if not line.startswith("|"):
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) < 3:
            continue
        fname = None
        for c in cells:
            m = re.search(r"(\d\d_[a-z0-9_]+\.md)", c)
            if m:
                fname = m.group(1); break
        if not fname:
            continue
        words = [w.strip(" `").lower() for w in re.split(r"[,;]", cells[-1]) if w.strip(" `")]
        kw[fname] = words
    return kw

def headings_keywords(text):
    hs = re.findall(r"^#{1,3}\s+(.+)$", text, re.M)
    words = set()
    for h in hs:
        for w in re.findall(r"[A-Za-z][A-Za-z/&-]{3,}", h):
            words.add(w.lower())
    return sorted(words)

def main():
    idx = parse_index()
    docs = []
    for path in sorted(glob.glob(os.path.join(KB, "*.md"))):
        base = os.path.basename(path)
        if base.startswith("source_") or base == "00_index.md":
            continue
        text = open(path, encoding="utf-8").read().strip()
        title = re.search(r"^#\s+(.+)$", text, re.M)
        title = title.group(1).strip() if title else base
        # drop the "When to use" paragraph from the injected content; keep it as a hint
        when = re.search(r"(?im)^\*{0,2}when to use\*{0,2}:?\s*(.+)$", text)
        keywords = idx.get(base) or headings_keywords(text)
        docs.append({
            "id": base[:-3],
            "title": title,
            "when": (when.group(1).strip() if when else ""),
            "keywords": keywords,
            "content": text,
        })
    if not docs:
        print("no kb docs found", file=sys.stderr); sys.exit(1)
    total = sum(len(d["content"]) for d in docs)
    bundle = START + "\nconst NRG_AI_KB = " + json.dumps(docs, ensure_ascii=False, indent=0).replace("</", "<\\/") + ";\n" + END
    src = open(WORKER, encoding="utf-8").read()
    if START in src and END in src:
        pre = src[:src.index(START)]
        post = src[src.index(END) + len(END):]
        src = pre + bundle + post
    else:
        anchor = "const NRG_AI_SYSTEM_PROMPT ="
        if anchor not in src:
            print("anchor not found", file=sys.stderr); sys.exit(1)
        src = src.replace(anchor, bundle + "\n\n" + anchor, 1)
    open(WORKER, "w", encoding="utf-8").write(src)
    print("bundled %d docs, %d chars total" % (len(docs), total))
    for d in docs:
        print("  %-20s %6d chars  kw=%d" % (d["id"], len(d["content"]), len(d["keywords"])))

if __name__ == "__main__":
    main()
