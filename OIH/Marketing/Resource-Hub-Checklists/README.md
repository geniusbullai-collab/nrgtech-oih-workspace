# Resource Hub checklist PDFs — shared builder

`_source/checklist_pdf_lib.py` is the reusable ReportLab module (`build_checklist_pdf(out_path, pdf_title, title, subtitle, kicker, sections)` with automatic pagination) that built the 7 live checklist PDFs in August 2026. It only ever lived in a Claude session scratchpad; it was **restored on 2026-12-03 from the chat transcript** (chat 45a62ecc, last full write 2026-08-24 15:19 UTC plus its one follow-up edit), so it reflects the 2026-08-24 version. The per-checklist driver scripts (`build_<name>_pdf.py`, a `SECTIONS` list plus one call) were not saved anywhere and would need the same transcript search if wanted.

How the PDFs are hosted (Cloudflare KV `asset:<file>.pdf`, served at `/downloads/<file>.pdf`) and the list of the 9 checklists still to build: `.claude/memory/project_resource_hub_checklist_pdfs.md`.
