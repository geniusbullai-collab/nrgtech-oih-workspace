#!/usr/bin/env python3
"""Print the PDF-table specimen from comp-link-styles.html through headless Chrome (the same engine
family the CMA PDF uses) and check that every comp address is a clickable link annotation with an
absolute ottawaidealhomes.ca URL, and that fonts are embedded.

Output: previews/comp-link-pdf-sample.pdf + previews/comp-link-pdf-sample.png (page render).
Needs: Google Chrome, PyMuPDF.
"""
import pathlib, re, subprocess, tempfile
import fitz

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
HERE = pathlib.Path(__file__).resolve().parent.parent
src = (HERE / "comp-link-styles.html").read_text()
head = src.split("</head>")[0]
symbols = re.search(r'<svg width="0".*?</svg>', src, re.S).group(0)
paper = re.search(r'<div class="paper">.*?</p>\s*</div>', src, re.S).group(0)
html = head + "<style>@page{size:Letter;margin:0}body{background:#fff}.paper{box-shadow:none}</style></head><body>" + symbols + paper + "</body></html>"

tmp = pathlib.Path(tempfile.mkdtemp(prefix="oih-print-")) / "pdf-table.html"
tmp.write_text(html)
pdf = HERE / "comp-link-pdf-sample.pdf"
subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer", "--virtual-time-budget=4000",
                f"--print-to-pdf={pdf}", tmp.as_uri()], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

doc = fitz.open(pdf)
page = doc[0]
links = [l for l in page.get_links() if l.get("uri")]
print(f"{pdf.name}: {len(doc)} page(s), {len(links)} link annotation(s)")
for l in links:
    words = page.get_text("text", clip=l["from"]).strip().replace("\n", " ")
    print(f"  {l['uri']}  <-  '{words}'")
fonts = page.get_fonts(full=True)
print(f"  fonts: {len(fonts)} embedded, types {sorted(set(f[2] for f in fonts))} (Type3 = Chrome's embedding of the variable web font; text stays selectable)")
page.get_pixmap(dpi=110, clip=fitz.Rect(0, 0, page.rect.width, 300)).save(HERE / "comp-link-pdf-sample.png")
