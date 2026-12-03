---
name: project-nrgtech-admin-panel
description: "NRGTech's nrgtech.ca/admin CRM/admin panel — architecture, features, and what's built"
metadata: 
  node_type: memory
  type: project
  originSessionId: 5fbf881a-4a0b-4b8f-9044-9f0ff935a03c
  modified: 2026-08-27T19:32:27.923Z
---

Built 2026-08-27, live at nrgtech.ca/admin, benchmarked against [[project_admin_crm_panel]] (Ottawa Ideal Homes' admin panel).

**Auth**: `admin_users` + `admin_sessions` D1 tables, PBKDF2-SHA256 (100k iterations) password hashing via Web Crypto, HttpOnly/Secure/SameSite=Lax session cookie (`nrg_admin_session`, 7-day expiry). Initial user seeded with username `admin` and a generated strong password delivered once in-session — user should rotate it, but there is no in-panel change-password feature yet (would need to be added if requested).

**Features live**:
- Dashboard: pipeline stats (total/new inquiries, subscribers, published posts) + recent inquiries table.
- Inquiries inbox (`/admin/proposals`): every completed NRG AI assessment lands here (replaces the old practice of emailing the full proposal to info@nrgtech.ca — that email was cut down to a short "view in admin" notification via `sendInternalNotificationEmail`). Detail view per inquiry shows needs summary, recommended categories, internal assessment (pricing/timeline — visible to team only), full transcript, and status (new/contacted/won/lost).
- Communications per inquiry: send email (via Resend, logged to `proposal_communications`), schedule meeting (generates a real `.ics` calendar invite emailed as an attachment — no external Calendar OAuth was set up, this was the pragmatic "real" implementation the user approved over building fresh Google Calendar OAuth), and internal notes (`proposal_notes`).
- Subscribers (`/admin/subscribers`): populated automatically when a visitor checks the optional marketing-consent box during their NRG AI assessment (`marketingConsent` flows from the frontend finalize call through to a `subscribers` table insert).
- Blog CMS (`/admin/blog`): list/new/edit/delete posts, contenteditable WYSIWYG editor (bold/italic/H2/list/link via `document.execCommand`, no external library), draft/published status, slug auto-generated from title. Public `/blog` and `/blog/:slug` routes now render real published posts from D1 (previously a static "coming soon" placeholder).

**Not built** (not requested): SMS/texting (user explicitly declined wiring this up when scoped — would need a new Twilio-style provider/account), per-person admin logins (single shared `admin` account was chosen over individual accounts), in-panel password rotation.

**Key data model additions to the existing `nrgtech-proposals` D1 database** ([[project_admin_crm_panel]] uses the same DB id pattern): `admin_users`, `admin_sessions`, `subscribers`, `blog_posts`, `proposal_notes`, `proposal_communications`, `meetings`, `proposal_status` (separate table from `proposals` so historical rows without a status default to "new" via `COALESCE`).

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: NRGTech._
