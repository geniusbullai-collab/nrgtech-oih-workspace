#!/usr/bin/env python3
"""Flatten YouTube auto-caption VTT (rolling two-line cues) into clean text, one sentence-ish per line."""
import re, sys, pathlib
def flatten(p):
    lines=[]
    for raw in pathlib.Path(p).read_text(encoding="utf-8").splitlines():
        if not raw.strip() or raw.startswith(("WEBVTT","Kind:","Language:")) or "-->" in raw: continue
        t=re.sub(r"<[^>]+>","",raw).replace("&rlm;","").replace("&nbsp;"," ").strip()
        if not t or t in ("[موسیقی]","[تشویق]","[Music]","[Applause]"): continue
        t=re.sub(r"\[(موسیقی|تشویق|Music|Applause)\]","",t).strip()
        if t and (not lines or t!=lines[-1]): lines.append(t)
    # rolling captions repeat each line twice (as 2nd line then 1st line); remove consecutive dup already done
    return "\n".join(lines)
for f in sys.argv[1:]:
    out=pathlib.Path("transcripts")/ (pathlib.Path(f).name.split(".")[0] + ".yt.txt")
    out.parent.mkdir(exist_ok=True)
    txt=flatten(f); out.write_text(txt,encoding="utf-8")
    print(out.name, len(txt.split()), "words")
