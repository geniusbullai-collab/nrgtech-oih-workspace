---
name: project_oih_guide_download_gate
description: "OIH guide download gate (2026-11-13): every guide/checklist PDF on ottawaidealhomes.ca (buyer-guide.pdf + the 7 Resource Hub checklists) and the /buyer-guide print view open only after name + email; LIVE 2026-11-13 (deployed by the user, verified live); test lead #173 to clean up"
metadata:
  node_type: memory
  type: project
  originSessionId: ce56f064-43a3-4cfa-9100-dfc14e6e82ac
  modified: 2026-11-13T17:25:01.531Z
---

**What (user request 2026-11-13):** the Download button on /buyer-guide (and any guide/PDF the site offers) must work only after the visitor gives a name and email; printing/saving the guide too.

**Built in worker.js (block "Guide download gate", right before `renderBuyerGuidePage`):**
- Shared modal `GUIDE_GATE_HTML` + `GUIDE_GATE_CSS` + `GUIDE_GATE_JS` (`.oig-*` classes, Apple-style white card, name/email/optional CASL updates box/honeypot, success state with a real "Open the PDF" link or "Print now" button, so no popup blockers). Injected on /buyer-guide, hub pages with `content.downloads` (buyers-guide) and detail pages with `page.downloads` (4 seller pages + moving-checklist). Links keep their real href + `data-gate="download" data-gate-title data-gate-file data-gate-kind` (`guideGateAttrs`); `#bg-print` has `data-gate="print"`. `?unlock=<file>` in the URL opens the form for that file (the server redirect lands there).
- `POST /api/guide-unlock` → `handleGuideUnlockApi`: lead saved FIRST via `recordInquiry` (new category **`guide_download`**, source "OIH Website — Guide download", FUB type Buyer/Seller by page), CASL consent row if ticked, FormSubmit notice, then `Set-Cookie oih_guide=<exp>.<HMAC>` (180 days, HttpOnly, secret `guidegate:` + UNSUBSCRIBE_SECRET; never the email). No DB / failed insert → 503/500, no cookie, truthful message. Bots (honeypot) get ok:true but no cookie. The /buyers and /resources/ottawa-guide forms set the same cookie on success.
- Server gate: `handleBuyerGuidePdf` and `handleAssetDownload` (/downloads/ + /media/) 302 to `<page>?unlock=<file>` without a valid cookie; gated responses are `private, no-store`. Gated set = `gatedDownloads()`, derived from RESOURCE_HUB_CONTENT + RESOURCE_DETAIL_PAGES fileUrls (`/downloads/*.pdf`) so new checklists are gated automatically. CMA PDFs (cma-*/cmp-*) and listing media untouched.
- The 3 checklists that lived on WordPress (buyer-checklist, moving-checklist, change-of-address-checklist) now link to `/downloads/<file>`; `WP_HOSTED_DOWNLOADS` fetches from WordPress only while KV has no `asset:<file>` (must start with %PDF). **Follow-up:** seed those 3 PDFs into KV (`_checks/seed_assets.py`, hash gate) so WordPress can go.
- Print lock on /buyer-guide: `<body data-guide-print-lock="1">`; `@media print` hides `main` unless `data-guide-unlocked="1"` and prints a one-line notice; `beforeprint` opens the form.
- Admin/HAIPA: `guide_download` in INQUIRY_STATUS_FLOWS, HAIPA get_inquiries enum, both CATEGORY_LABELS ('Guide Download'), ADMIN_INBOX_CATEGORIES tab "Guide Downloads", DETAIL_FIELD_LABELS action/file. robots.txt disallows /downloads/ and /buyer-guide.pdf.
- Smoke: 3 new checks (cookie/API/truthfulness; routes + gated set + WP proxy; page markup + wiring), 76/76. Preview: `node _checks/preview/render_pages.cjs buyer-guide hub hub-moving` (+ inject `<script src="mock.js">` before `</head>` in a copy to fake the API) on :8765; verified desktop + 375 px: click→form, submit→done state, print→"the print view", hub + detail buttons, ?unlock auto-open.

**Status: LIVE 2026-11-13** (user ran ./_checks/deploy.sh; live hash a093d02c… = local). Verified live: /buyer-guide.pdf + the 4 probed checklists 302 to `<page>?unlock=<file>` (cache-control no-store) without the cookie; one real unlock (POST → ok, id 173, Set-Cookie oih_guide HttpOnly/Secure/SameSite=Lax/180 d) then all five PDFs 200 application/pdf `private, no-store`, bytes start %PDF (the WordPress proxy works for moving/buyer/change-of-address); /buyer-guide, hub, moving-checklist and home-staging-tips pages carry the form + gated buttons, every inline script parses; robots disallows /downloads/ + /buyer-guide.pdf; API validates. **Test lead #173 (Smoke Test, info@nrgtech.ca, category guide_download) is in the inbox — clean up / Test folder.** Not checked: Narges's signed-in look at the "Guide Downloads" tab. Shipped together with the other session's Google Ads conversion hook on /buyers.
Related: [[project_oih_ideal_buyer_program]] (guide PDF, /buyer-guide page), [[project_resource_hub_checklist_pdfs]] (the gated files), [[project_oih_ottawa_guide]] (already email-only), [[feedback_oih_working_rules]].

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
