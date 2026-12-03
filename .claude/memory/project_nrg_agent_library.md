---
name: project-nrg-agent-library
description: "NRG Agent document library (2026-11-11): tenant uploads + 'website library' bridge (client backend exposes 2 endpoints keyed by the website lead key; OIH's Worker serves its 21-doc DOC_LIBRARY), find_files searches library + website + OneDrive and attaches to Outlook drafts; built + local-verified, awaiting BOTH deploys"
metadata:
  type: project
---

**Built 2026-11-11** after Narges asked NRG Agent to send the buyer guide that lives in OIH's backend and it could not find it. Files: `nrg-ai/src/b0_library.js` (+ app/client patches), OIH `worker.js` endpoints `GET /api/nrg-agent/library` (catalogue = `docLibraryList()`) and `GET /api/nrg-agent/library/<id>` (bytes from KV `doclib:<id>`), both requiring `Authorization: Bearer <NRG_AGENT_LEAD_KEY>` (the key OIH already holds for posting leads, so no new secret). **LIVE 2026-11-11 on both Workers** (OIH deploy smoke 72/72 + hash match; NRG Agent deploy 39/39 after adding the `library` kind to journey_test.py's expected connections — its first attempt rolled back cleanly on that assertion, proving the hardened rollback). Verified live: tenant 1 has the seeded `library` connection to ottawaidealhomes.ca; OIH's endpoints answer 401 without/with a wrong key. NOT yet exercised with the real key (it is a Worker secret only): the first real catalogue pull happens when Narges asks for a guide; `last_sync_at` on that row shows when it did.

**How it works**
- Sources searched by `find_files` (tool description now says ALWAYS search before saying a file isn't available): (1) uploads, table `ag_library` + R2 `library/<tenant>/…`, any member uploads (PDF/Word/PPT/Excel/images ≤ 8 MB, 300 per tenant), owner or uploader deletes; (2) the `library` connection (kind added to AG_CONNECTION_KINDS, tenant scope): credentials `{url, key?}`; the bearer falls back to the tenant's website lead key (`website` connection), catalogue cached 10 min per isolate; (3) OneDrive when the Outlook connection has Files.Read. Ranking: token match on title/name/category, exact phrase = 100; ties keep uploads first.
- Ids `lib:<n>` / `api:<id>` flow through draft_message `attach_file_ids` → `agAttachmentsFor` fetches bytes (R2 or the website) → Graph fileAttachment (≤ 3 MB else a note). Files card shows the source.
- Routes: GET /api/library[?q], PUT /api/library/file?name=&title=&category=, GET /api/library/<id>/file, POST /api/library/lib:<n>/delete, POST /api/library/refresh, POST /api/setup/library {url, key?} (owner; verified with one catalogue call), disconnect via /api/connections/library/disconnect. Setup checklist step "Add your guides and forms" (optional, everyone). More → Library page.
- OIH: `agLibrarySeed` links tenant 1 to https://ottawaidealhomes.ca automatically once the OIH website connection (lead key) exists — it does since 2026-11-04.
- Google Drive is NOT read (Drive scopes need Google's restricted-scope review); Google users upload instead.

**Why:** owner's 2026-11-11 request: NRG Agent must find and send the reports/guides a client already has, for OIH (backend library) and every client (drive access or uploads).
**How to apply:** any NRGTech-built client site gets the same two endpoints keyed by its lead key; other sites can implement the one-page spec. See [[project_nrg_agent_documents]] (generated documents) and [[project_email_document_library]] (OIH's library itself).

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: NRG Agent._
