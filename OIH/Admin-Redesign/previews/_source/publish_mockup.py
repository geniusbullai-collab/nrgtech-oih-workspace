#!/usr/bin/env python3
"""Publish the Today v2 preview as the Dashboard mockup for Narges's 2026-12-02 meeting.

Copies previews/today-v2.html -> _checks/preview/admin-today-mockup.html (same markup, own title)
and renders admin-today-mockup-390/-375/-1280.png next to it (plus a 360 px overflow check that is
deleted after measuring). today-v2.html stays the single source: edit it, then rerun this.
"""
import pathlib, subprocess, sys

HERE = pathlib.Path(__file__).resolve().parent            # previews/_source
SRC = HERE.parent / "today-v2.html"
ROOT = HERE.parents[3]                                     # repo root
DEST = ROOT / "_checks" / "preview" / "admin-today-mockup.html"

html = SRC.read_text()
html = html.replace("<title>Today preview v2</title>", "<title>Admin Today mockup</title>", 1)
html = html.replace("<!-- OIH admin redesign, Today page preview v2 (2026-11-29).",
                    "<!-- OIH admin Today page: Dashboard mockup for Narges's 2026-12-02 meeting. Generated from\n     OIH/Admin-Redesign/previews/today-v2.html by _source/publish_mockup.py; edit the source, not this copy.", 1)
assert "<title>Admin Today mockup</title>" in html
DEST.write_text(html)
print("wrote", DEST)
subprocess.run([sys.executable, str(HERE / "shoot.py"), str(DEST), "390", "375", "1280", "360"], check=True)
(DEST.parent / "admin-today-mockup-360.png").unlink()
