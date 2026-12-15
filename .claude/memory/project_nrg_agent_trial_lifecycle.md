---
name: project_nrg_agent_trial_lifecycle
description: What happens automatically when someone starts an NRG Agent free trial, where it shows in the admin, and the known gaps (first real trial 2026-12-15)
metadata:
  type: project
---

Trial lifecycle as built (checked in code 2026-12-15):
- Sign-up at nrgtech.ca/nrg-agent → `POST /api/nrg-agent/trial` (`startNrgAgentTrial` in worker.js) → row in `nrg_agent_waitlist` with status `trial`, `trial_ends` +14 d. The table keeps its old "waitlist" name; the admin page /admin/waitlist is titled "NRG Agent sign-ups", and since 2026-12-15 the sidebar tab says so too (patch `nrg-ai/scripts/patch_admin_signups_label.py`, marker SIGNUPS-LABEL).
- At sign-up: welcome email to the agent (sign-in steps, Home Screen, notifications, three things to try) + "NRG Agent trial: <name>" alert to NOTIFY_EMAIL (info@).
- In the app: set-up checklist on first sign-in (`/api/setup`).
- Cron `agJobTrialMail` (b0_agent_app.js): "4 days left", "last day", "ended" emails once each, tracked in `reminder_json`.
- After end: data kept 30 days, then `agJobPurge` deletes the account. Trial caps 150 messages/day + US$5 total.
- Admin: +7 days button per trial row; status dropdown.

Gaps (not built): no email between day 1 and day 10; no nudge when the trial never signs in (check: no `ag_users` row for the email).

First real trial: "Ehsan" 2026-12-15 (solo, row 5, ends 2026-12-29), not signed in on day 1.

**Why:** Roozbeh asked 2026-12-15 what procedure exists for new trials. **How to apply:** for each new trial, check `ag_users` for a sign-in after a day or two and suggest a personal note from Roozbeh; any automated nudge is a plan-first change. Related: [[project_nrgtech_offer_2027]].
