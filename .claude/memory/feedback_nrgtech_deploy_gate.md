---
name: feedback-nrgtech-deploy-gate
description: "ALWAYS deploy the nrgtech-site Worker via nrg-ai/scripts/deploy_worker.sh (static gates + 25-step client-journey test + auto-rollback); never upload nrgtech-site with an ad-hoc curl/wrangler PUT"
metadata:
  type: feedback
---

Every deploy of the **nrgtech-site** Cloudflare Worker (nrgtech.ca, incl. NRG AI, admin panel, client portal) must go through `nrg-ai/scripts/deploy_worker.sh`, from any chat. Workflow: `nrg-ai/scripts/fetch_worker.sh` (pull live copy into nrg-ai/src/worker.js) → edit → `deploy_worker.sh`.

The script blocks before upload on: JSC syntax, `lint_routes.py`, `eslint_check.sh` (no-undef, no-use-before-define, dupe keys; ESLint 8 in nrg-ai/tools). After upload it runs the visitor-submit self-test, live inline-script checks, and `journey_test.py` (25 steps on hidden fixture inquiry #17 `journey-test@nrgtech.ca`: portal initial → save selections → admin page → demo booked/done → final → paid path reaches Stripe → zero path auto-settles → NDA → sign → intake → submit; asserts every /api reply is JSON and no `request_exception` was logged). Any post-upload failure **automatically re-uploads the previous live version** (snapshot taken just before upload). `SKIP_JOURNEY=1` skips only the journey test (avoid).

**Why:** three client-facing outages in a month came from code that passed a syntax check but failed at runtime (09-18 submit TDZ, 09-21 portal `session` undefined found 10-16 by a live client on a call, 09-22 zero-downpayment). ESLint flags the first two; the journey test exercises the paths API probes never hit.

**How to apply:** if you add a client- or admin-facing step to the journey, add it to journey_test.py too. The fixture's tokens live only in ~/.config/nrgtech/credentials.env (NRGTECH_JOURNEY_*); recreate with `create_journey_fixture.sh` after removing those lines. A top-level crash guard (`NRGTECH_APP` wrapped by `handleUncaughtRequestError`) turns any uncaught exception into a JSON/branded error, logs `request_exception` in nrg_ai_events and emails info@nrgtech.ca (max 1 per 20 min). See [[project-nrg-ai-enhancement]], [[feedback-worker-template-literal-scripts]].

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: NRGTech._
