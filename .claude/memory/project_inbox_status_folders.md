---
name: project_inbox_status_folders
description: Admin Inbox 2026-09-17 — needs-action badge, per-category inquiry statuses that auto-flip, Closed tab, Test folder with a cleanup picker
metadata:
  type: project
---

**DEPLOYED + verified live 2026-09-17** (worker.js `347d1b7a8a5b4282`, 33 bindings, 24/24 harness checks). Part of [[project_admin_crm_panel]]; statuses are the vocabulary [[project_haipa_admin_assistant]]'s `update_inquiry_status` / `bulk_update_inquiry_status` tools now use too.

**What the red number beside Inbox used to be:** it counted ONLY home comparisons stuck at "awaiting MLS PDFs" or "report ready" (`/api/admin/comparisons/pending`, added 2026-09-14) — nothing to do with unanswered inquiries, which is what a badge beside "Inbox" reads as. User asked for it to mean "inquiries Narges has not acted on (mainly reply)". New `GET /api/admin/inbox/needs-action` returns `{count, comparisons}`: rows not closed/archived, not in the Test folder, whose status is flagged `needsAction`, PLUS comparisons stuck mid-flow (the old signal is kept and named in the tooltip, not thrown away).

**Status model (server is the single source of truth):** `INQUIRY_STATUS_META` (17 statuses: label + bg/color + `needsAction`) and `INQUIRY_STATUS_FLOWS` (one ordered flow per category: contact, listing_inquiry, listing_alert, home_evaluation, home_valuation_compare, pre_approval_estimate, vow_registration, live_chat, hai_report, default). Every flow starts at `new` and ends at `closed`; `archived` is deliberately NOT in any flow (it stays its own button/tab). The map is injected into the dashboard as `window.__INQ_STATUS` right before `${ADMIN_DASHBOARD_JS}` — the client has no second copy to drift.

**Auto-flip without touching call sites:** `applyAutoInquiryStatus()` is hooked inside `logInquiryActivity()`, keyed by `INQUIRY_ACTIVITY_STATUS_EVENTS` (`draft_sent`→reply_sent, `inbound_reply`/`inbound_message`→client_replied, `note`→note_added). Every path that already logs an action therefore moves the status for free. Rules: a reply only advances a status that still `needsAction`; an inbound client email sets `client_replied` (so it re-enters the badge); `closed`/`archived`/`awaiting_mls`/`report_ready` are locked (`AUTO_STATUS_LOCKED_STATUSES`) so automation never overwrites her decision or a comparison's real stage. `status_change` is intentionally absent from the event map — that is what prevents recursion.

**Tabs:** `#inbox-status-tabs` is now Inbox | Closed | Archived | Test. `handleAdminInquiries`'s `status` param takes virtual values: `active` (not closed/archived, not Test), `closed`, `archived`, `test` (folder, any status), `all`. Folder = new `inquiries.folder` column added on demand by `ensureInquiryFolderColumn()` (NULL = inbox, hence `COALESCE(folder,'inbox')`, constant `INQUIRY_NOT_TEST_SQL`).

**Deliberate safeguard:** the inbox query runs twice if needed — normal, then with every `folder` condition dropped — because an ALTER failure would otherwise throw and show Narges a completely empty Inbox. Only the `test` tab returns empty in that fallback instead of everything.

**Test cleanup:** `GET /api/admin/inquiries/test-candidates` flags rows by throwaway domain, one of our own domains (ottawaidealhomes.ca / nrgtech.ca / royallepage.ca), or "test" in email/name/message — "no name given" alone is never enough to flag. It only ever SUGGESTS: the "Clean up test inquiries" link opens a picker (all pre-checked, each with its reason) and `POST /api/admin/inquiries/folder` moves only what stays checked. Nothing is deleted; every Test-tab card has "Move back to Inbox".

**Why the candidate list was not applied from here:** reading/altering D1 rows directly needs a Cloudflare token with D1 permission, and token access was blocked by the permission classifier this session — so the cleanup was built as an in-panel picker Narges confirms, which is the right call anyway (only she knows which submissions were real).

**VOW registrations are auto-archived (2026-09-17, explicit user rule: "there is nothing to do on them by Narges").** `AUTO_ARCHIVE_INQUIRY_CATEGORIES = ["vow_registration"]` + `inquiryArrivesArchived()`. `recordInquiry()` now binds an `arrivalStatus` instead of hardcoding `'new'`, so a VOW registration is written with `status='archived'` and logs one activity line saying why — it never appears in the Inbox tab or the badge, but the full record is kept in Archived and Restore still works. Existing rows were swept by `backfillAutoArchivedInquiries()`, which runs from `handleAdminInquiries` and the badge endpoint and is flagged **once ever** in D1 `app_state` under `migration:auto_archive_vow` (a module-variable flag would re-archive anything Narges deliberately restored after the next isolate start; that is the reason for the D1 flag). The flag is only written on success, and `archived` is in `AUTO_STATUS_LOCKED_STATUSES`, so no reply or inbound client email can un-archive one. To add another no-action category later, put it in that one array — nothing else needs changing. Deployed as `8dd9f0f8c6b7dfa3` (29/29 harness checks).

Related: [[project_inbox_report_buttons]], [[project_m365_mailbox_sync]] (inbound_reply is what flips a status to Client Replied), [[feedback_worker_template_literal_scripts]] (all new client code is backslash/backtick/`${`-free, asserted at patch time).

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
