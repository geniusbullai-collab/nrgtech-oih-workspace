---
name: project-client-reminders
description: "2026-10-13: admin 'Waiting on the client' card on each NRGTech inquiry — one-click reminder drafts (signup/confirm/payment/NDA/intake/NDA+intake) loaded into Send Email, logged admin-side only"
metadata:
  type: project
---

Added to nrgtech.ca/admin/proposals/:id (worker.js `handleAdminProposalDetail`) on explicit request, because Mike Assad (#15) hadn't signed his NDA / filled his intake form and the panel had no way to nudge him.

**How it works:** `computePendingClientSteps()` reads state (client_users row, nda_documents.client_signed_at, intake_forms.status, project_stage, proposal_phase/final_sent_at) and lists the open client steps; `buildReminderDrafts()` makes a plain-text draft per step (no prices, signed "The NRGTech team"). "Write reminder" loads the draft into the existing Send Email form (nothing auto-sends; admin edits then presses Send). Kinds: signup, confirm, payment, nda, intake, nda_intake (combined). The email goes through the unchanged `/api/admin/proposals/:id/email` route; when `reminderKind` is a known kind it also logs project event `reminder_<kind>` (admin-only: the client portal query filters `substr(event_type,1,9) != 'reminder_'`). The card shows "Last reminder sent N days ago" so nobody gets nagged twice by accident; a combined reminder counts for both NDA and intake rows.

**Verified:** page rendered against a mock DB in 5 states (all inline scripts parse), send route tested for valid/invalid kinds, deployed 2026-10-13 (bindings 8→8, live == local). Mike's real state (read-only D1 check): account exists, NDA generated 10-06 unsigned, intake generated 10-06 pending, no reminders yet.

**Caveat noted to user:** Mike's portal sign-up + proposal confirmation events are dated 2026-10-06 17:21–17:25, minutes before the NDA/intake were generated — if those were the user's own test clicks (see [[project_client_delivery]]), Mike may not know the account password; drafts link to /portal/login because an account exists.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: NRGTech._
