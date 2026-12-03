---
name: project-worker-deploy-safety
description: Safety practice for the oih-ai-search Cloudflare Worker — always verify live binding count before a full metadata+script deploy; use the single-secret API for adding/updating individual secrets instead
metadata:
  type: project
  originSessionId: 45a62ecc-48dc-4073-8221-df029af1baaf
  modified: 2026-08-28T14:05:21.688Z
---

**Near-miss caught 2026-08-27, worth permanently changing habits over.** The standard full-deploy method used all session (`PUT accounts/{id}/workers/scripts/oih-ai-search` with multipart `metadata.json` + `worker.js`) replaces the ENTIRE bindings array with whatever is in that metadata.json — any existing secret_text binding not listed gets silently dropped. The local scratch file (`/tmp/metadata_with_kv_d1.json`) had gone stale at some point this session and only had 2 of the real 14 bindings (`BLOG_KV`, `OIH_DB` — missing `ANTHROPIC_API_KEY`, `SIMPLYRETS_*`, `MAILCHIMP_API_KEY`, `RESEND_API_KEY`, `FUB_API_KEY`, `GOOGLE_MAPS_API_KEY`, `WP_OAUTH_*`, `CALENDLY_TOKEN`, `CF_*`). Deploying with it as-is would have wiped every one of those — breaking HAI entirely (no Anthropic key), MLS search, Mailchimp sync, the CRM, transactional email, and more — all from what looked like a routine "add a secret" step.

**Root cause never fully diagnosed** — the file was correct at some earlier point this session (confirmed: several full code deploys earlier the same session correctly preserved all 14 bindings), then went stale, likely from `/tmp` being cleared or overwritten between turns. Don't assume a scratch metadata.json is still accurate just because it worked recently.

**CORRECTED understanding (found in `project_admin_crm_panel.md`, an older but more authoritative memory that had already solved this exact problem — I nearly re-solved a solved problem the hard/overcautious way):** a full code deploy does NOT need to resupply all 14+ secret_text values at all. The empirically-verified-safe pattern (confirmed via a real before/after live test in that earlier session) is to deploy with a metadata.json whose `bindings` array contains ONLY the non-secret bindings — KV and D1 — and omits every `secret_text` entry entirely:
```json
"bindings": [
  {"type":"kv_namespace","name":"BLOG_KV","namespace_id":"bdd4f000d31e434d9c31dd839ef6c441"},
  {"type":"d1","name":"OIH_DB","database_id":"92fd3f53-5457-47d3-9ae7-713587e4d577"}
]
```
Cloudflare does NOT delete existing secret_text bindings just because they're absent from a new deploy's bindings array — secrets set via the secrets API persist independently across script uploads. **This is the metadata to use for every future full code deploy of this Worker** — not a stale scratch file, and not something that needs re-verifying against live bindings first (though the post-deploy binding-count check below is still cheap insurance).

**New standing practice, going forward:**
1. **For a full code deploy**, always build the metadata.json fresh with exactly the 2-entry KV+D1 `bindings` array above (never resurrect a stale scratch file, never include secret_text entries) — this is the standard, safe, already-proven method.
2. **For adding or updating a single secret** (not a code deploy), use Cloudflare's dedicated single-secret endpoint instead: `PUT accounts/{account_id}/workers/scripts/oih-ai-search/secrets` with JSON body `{"name": "SECRET_NAME", "text": "value", "type": "secret_text"}`. Used successfully to add `GOOGLE_BUSINESS_CLIENT_ID`/`GOOGLE_BUSINESS_CLIENT_SECRET`/`GOOGLE_BUSINESS_REFRESH_TOKEN` (14 → 17 bindings) with zero risk to the other 14.
3. Keep using the standard "N bindings" (17 as of 2026-08-27) post-deploy check after every deploy of any kind — cheap insurance either way.

**Current full binding list (17, as of 2026-08-27)**: `ANTHROPIC_API_KEY`, `BLOG_KV` (kv), `CALENDLY_TOKEN`, `CF_ACCOUNT_ID`, `CF_API_TOKEN`, `FUB_API_KEY`, `GOOGLE_BUSINESS_CLIENT_ID`, `GOOGLE_BUSINESS_CLIENT_SECRET`, `GOOGLE_BUSINESS_REFRESH_TOKEN`, `GOOGLE_MAPS_API_KEY`, `MAILCHIMP_API_KEY`, `OIH_DB` (d1), `RESEND_API_KEY`, `SIMPLYRETS_API_KEY`, `SIMPLYRETS_API_SECRET`, `WP_OAUTH_CLIENT_ID`, `WP_OAUTH_CLIENT_SECRET`.

**2026-10-16:** live bindings are now 35 (PLAN360_PASSWORD added by the Ideal Buyer Program session); `_checks/deploy.sh` expects 35.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
