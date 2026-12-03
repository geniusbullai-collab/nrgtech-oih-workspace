---
name: project-nrg-agent-documents
description: "NRG Agent document engine (2026-11-10): PDF/Word/PowerPoint/HTML written inside the Worker (no library), create_document + cma_report + list_documents chat tools, Documents page, documents attachable to Outlook drafts; built + local-verified, awaiting deploy"
metadata:
  type: project
---

**Built 2026-11-10 in `nrg-ai/src/b0_docs.js` (patch_b0_agent.py concatenates app + brand + docs + client).** Status at write time: lint + `scripts/test_docs_local.mjs` (40 checks, files opened with pypdf / python-docx / python-pptx via `scripts/validate_doc.py`) green, thumbnails eyeballed; **LIVE 2026-11-11**: first deploy (11-10) passed but Sonnet calls failed live (`thinking: disabled` is refused by Sonnet 5.5; use `between_tools`, fixed in docs + brand); redeploy 11-11 39/39, then a real 3-page Sonnet-written PDF made through the test account in 18 s for US$0.021. Same deploy exposed a truncated rollback snapshot: deploy_worker.sh now retries + syntax-checks the snapshot before deploying and reruns the journey once before rolling back.

**How it works**
- A document is a JSON *spec* `{title, subtitle, client, date, cover, sections:[{heading, blocks}]}` with block types p, h, bullets, numbers, table, kpis, quote, note, bar, image, pagebreak. Four writers render it in the tenant brand (`agBrand`: colours, logo PNG/JPEG from R2, fonts by name): `agDocPdf` (own PDF 1.4 writer, Helvetica std fonts with AFM widths `AG_PDF_W`, WinAnsi text, PNG decoded via DecompressionStream → RGB + SMask, JPEG embedded raw, running header/footer with page numbers, cover page), `agDocDocx` and `agDocPptx` (OpenXML parts in a store/deflate-raw zip written by `agZip`; 16:9 deck, title slide + one slide per section, auto-split at 9 "units"), `agDocHtml`. Word tables use `tblW pct 5000`.
- `create_document` (chat tool + POST /api/documents/create): Sonnet 5.5 (`AG_DOC_MODEL`, job `document`) writes the spec from the brief + client facts + agent memory; placeholders like [confirm: …] instead of invented figures. 25 docs/day/user (`AG_DOC_PER_DAY`).
- `cma_report` (+ POST /api/documents/cma): needs the tenant SimplyRETS feed + MLS access; sold comps via `agFeedSearch status:"sold"` (agListingSimple now carries `sold_price`/`sold_date` from `sales.closePrice/closeDate`), beds ±1, last N months (default 6), active competition, stats (median, p25–p75 range rounded to $5k, avg DOM, sold-to-list), Sonnet narrative (job `cma`, deterministic fallback), up to 4 comp photos (JPEG ≤450 KB each), disclaimer "not an appraisal".
- Storage: R2 `docs/<tenant>/<user>/<hex>.<ext>` + D1 `ag_documents` (spec_json kept so convert works). Routes: GET /api/documents[?client_id|q], GET /api/documents/<id>/file[?dl=1] (pdf/html inline, others attachment, signed-in only), POST …/delete, POST …/convert {format}. Cards `document` (Open/Download/"Email it") and `documents`; More → Documents page (search, convert buttons); client detail lists the client's documents; export includes the list; account/user delete purges `docs/…`.
- Email: draft_message `attach_document_ids` → draft card attach `{doc:id,name}` → `agAttachmentsFor` reads the file from R2 and sends it as a Graph fileAttachment (≤ AG_ATTACH_MAX 3 MB, else a note).
- Local mocks (a2_local_server.mjs): writer spec, CMA narrative, Closed feed rows with sales, chat phrases `document:|slides:|letter: <title> for <client>: <brief>`, `cma for <addr> in <area>, N beds`, `email the document "<title>" (id N) to <name>`; userLine now skips "(App note" lines (routed turns append one).

**Why:** owner's 2026-11-10 request that NRG Agent produce PDFs, CMA reports, slides and other document formats on a client's request.
**How to apply:** new document types = new specs, not new writers; keep images small (3 MB attachment cap); fonts in PDFs are always Helvetica (brand fonts appear by name in Word/PowerPoint/HTML only). See [[project_nrg_agent_brand]] for the brand kit the documents draw on and [[project_nrgtech_offer_2027]] for the wider NRG Agent log.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: NRG Agent._
