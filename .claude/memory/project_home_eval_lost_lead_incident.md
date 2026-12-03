---
name: project_home_eval_lost_lead_incident
description: 2026-10-01 incident — a real visitor's Home Evaluation failed and was lost entirely; lead capture now runs before the engine, persistent Workers logs enabled
metadata:
  type: project
---

2026-10-01: a real visitor completed the Home Evaluation wizard, hit submit and got the failure
message; the user asked to save his data before it was lost. Established at the time:
- **Nothing was written anywhere** — no `inquiries` row and no `valuations` row in the previous 24 h.
- Not the ANTHROPIC_API_KEY outage (the AI path answered in 1.6 s).
- Not a 401 — both evaluation modules redirect to /vow-access on 401, and he stayed on the page.
- The page has **no localStorage persistence**, so a refresh would have lost everything. His data was
  saved by screenshots.

**Root cause of his specific failure was never identified** (he left before a retry, and the only
diagnosis channel at the time was a live `wrangler tail`). What WAS wrong structurally, and is fixed:

1. `handleHomeEvaluation` ran `sendHomeEvalLead` + `recordInquiry` **after** `computeEngineValuation`.
   A request killed inside the engine (subrequest cap, CPU limit, timeout) never reached the lead
   capture, yet the page told the visitor "Narges has your details and can follow up directly" —
   false. Lead capture now runs immediately after validation, before any network work. Smoke check
   36 fails if anything moves it back after the engine or the AI call.
2. The failure message was rewritten to match what the code actually does, and the failure branch now
   prints the visitor's own answers back on screen so an error can never leave them with nothing.
3. **Persistent Workers Logs enabled** (`observability.enabled` in `_checks/deploy_metadata.json`) —
   previously errors were only visible to a live tail, which is exactly why this was undiagnosable
   after the fact. Live tail recipe that works: `CLOUDFLARE_API_TOKEN=<deploy token>
   CLOUDFLARE_ACCOUNT_ID=bba261f11dc077c63d4f202002ae133a wrangler tail oih-ai-search --format json`
   (the telemetry/query REST API returns 401 with these tokens; tail creation returns 200).

Suspected remaining cause, unproven: the free-plan **50-subrequest cap** — the engine fetches ~8 sold
pages plus competition, geocoding, map verification, Anthropic and email in one request. If this
recurs, the retained logs will name it. See [[project_nrg_ai_cma_spec]], [[project_kv_write_limit_incident]].

A browser-console rescue snippet for pulling a visitor's answers out of a live page is in
`RESCUE-his-answers.txt` in the project root.

**Why:** a lead lost at submit is the single most expensive failure on the site.
**How to apply:** never put lead capture behind expensive work, and never promise the visitor
something the code has not already done. See [[project_client_portal_home_eval_gate]].

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
