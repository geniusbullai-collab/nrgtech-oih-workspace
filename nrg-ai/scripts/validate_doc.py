#!/usr/bin/env python3
"""Opens a document NRG Agent made with an independent parser and prints its text: PDF (pypdf), Word (python-docx), PowerPoint (python-pptx).
Exit 1 when the file does not parse. Used by scripts/test_docs_local.mjs. Usage: validate_doc.py <file>"""
import sys, os, json
p = sys.argv[1]; ext = p.rsplit(".", 1)[-1].lower(); out = {"ok": False, "ext": ext, "bytes": os.path.getsize(p)}
try:
    if ext == "pdf":
        from pypdf import PdfReader
        r = PdfReader(p); out["pages"] = len(r.pages); out["text"] = "\n".join((pg.extract_text() or "") for pg in r.pages)
        out["images"] = sum(len(pg.images) for pg in r.pages); out["title"] = (r.metadata or {}).get("/Title")
    elif ext == "docx":
        import docx
        d = docx.Document(p); paras = [x.text for x in d.paragraphs]; tables = [[[c.text for c in row.cells] for row in t.rows] for t in d.tables]
        out["paragraphs"] = len(paras); out["tables"] = len(tables); out["text"] = "\n".join(paras + [" | ".join(c) for t in tables for c in t]); out["images"] = len(d.inline_shapes)
        out["styles"] = sorted(set(x.style.name for x in d.paragraphs if x.text))
    elif ext == "pptx":
        from pptx import Presentation
        pr = Presentation(p); texts = []; shapes = 0; pics = 0; tables = 0
        for sl in pr.slides:
            for sh in sl.shapes:
                shapes += 1
                if sh.shape_type == 13: pics += 1
                if sh.has_text_frame: texts.append(sh.text_frame.text)
                if getattr(sh, "has_table", False) and sh.has_table: tables += 1; texts.append(" | ".join(c.text for r in sh.table.rows for c in r.cells))
        out["slides"] = len(pr.slides); out["shapes"] = shapes; out["images"] = pics; out["tables"] = tables; out["text"] = "\n".join(texts); out["size"] = [pr.slide_width, pr.slide_height]
    elif ext == "html":
        out["text"] = open(p, encoding="utf-8").read()
    out["ok"] = True
except Exception as e:
    out["error"] = repr(e)
print(json.dumps(out)); sys.exit(0 if out["ok"] else 1)
