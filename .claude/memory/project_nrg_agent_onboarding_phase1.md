---
name: project_nrg_agent_onboarding_phase1
description: Andrade Phase 1 build B1–B8 (approved 2026-12-16): how B1 Prepare a customer works, where the code is, the purge trap, how to deploy
metadata:
  type: project
---
Roozbeh approved the Phase 1 build plan (`NRGTech-Client-Projects/Andrade-Home-Team/onboarding/03-phase1-build-plan-FOR-APPROVAL.md`) on 2026-12-16. Order B1 → B2 → B7 → B4 → B5 → B6 → B3 → B8, all generic, target live by Tue 2027-01-05 (the plan file says "Mon Jan 5"; Jan 5, 2027 is a Tuesday).

**B1 Prepare a customer** (marker ONBOARD-B1, LIVE 2026-12-16 build 20:20:42Z, journey 53/53; the patch is now applied in the repo, so b0_onboard.js is a registered module and the repo = live): code in `nrg-ai/src/b0_onboard.js` (new B0 module, after b0_today), wired by `nrg-ai/scripts/patch_onboard_b1.py` (`NRG_ROOT=<copy>` applies it to a build copy; `--check`, `--remove`). Staff create tenant + ag_users (tenant_id, role) in Admin → Customers; state in `ag_tenants.settings_json.prepared`. No waitlist row until "Send invitations", so agAccess gives no_account and sign-in is refused (with a "being set up" message). Invitations write the owner's `nrg_agent_waitlist` row (status trial, segment, trial_ends = start + 14 days at Ottawa midnight, or now + 14 days if the start has passed; self-serve reminder mails off unless the box is ticked) and email each user; journey-* addresses are never emailed. Members get access through the owner. "Remove" works only before invitations and before any sign-in.

**Why the purge hunk matters:** `agJobPurge` deletes any user whose access reason is no_account and whose created_at is older than 30 days (`AG_CAPS.purge_days`). A customer prepared in December and invited in January would have been deleted with its tenant. Prepared, not-invited users are skipped (`agOnboardWaiting`).

**How to apply:** build on `_checks/build/onboard/nrg-ai` (gitignored copy; its a2_local_server.mjs has a Resend mock and reads `AG_LOCAL_DB`); local servers `onboard-build-site` :8792 and `onboard-build-app` :8793 in `.claude/launch.json`; harness `AG_LOCAL_DB=... node scripts/test_onboard_local.mjs`. Deploy window only: fetch live, apply the patch to `nrg-ai/`, run patch_a5_admin.py + patch_b0_agent.py, then `deploy_worker.sh` (journey step "admin Prepare a customer" is guarded). Never create the real customer tenant or send anything to the client: Roozbeh decides. Related: [[project_andrade_home_team]], [[feedback-build-on-copy-not-root]].
