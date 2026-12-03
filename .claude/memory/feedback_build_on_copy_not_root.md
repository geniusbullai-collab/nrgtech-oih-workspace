---
name: feedback-build-on-copy-not-root
description: 2026-12-02 incident: specialists build OIH/NRGTech patches on a copy, never on root worker.js, unless Rome holds that Worker's deploy lock
metadata:
  type: feedback
---
Never let a specialist apply a patch to the shared root `worker.js` (or `nrg-ai/src/`) while it is still building or before QA, unless this chat holds that Worker's row in `_team/DEPLOY-LOCK.md`. Build and test on a copy (e.g. `_checks/build/worker.<phase>.js`); apply to root only inside our own deploy window.

**Why:** 2026-12-02 phase N (Goals & GCI) was mid-build on root when another chat (tag-filter merge, holding the OIH lock) had Roozbeh run deploy.sh; deploy.sh ships whatever is on root, so un-QA'd phase N went live (6ffe5881). Surface checks were fine, but it skipped the QA gate Roozbeh relies on.

**How to apply:** every Tech brief for OIH/NRGTech states "build on a copy; root only under our lock"; before handing Roozbeh a deploy command, run `--check` on every recent patch script against root and account for each applied one. Related: [[project-oih-admin-redesign]], [[feedback-oih-working-rules]].

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: Cross-project._
