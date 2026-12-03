---
name: project-home-valuation-rename
description: REVERTED 2026-09-15 — tool is "Home Evaluation" again at /home-evaluation (/home-valuation 301s back); history of the 2026-09-10 rename and what the revert kept.
metadata:
  type: project
---

**User request 2026-09-10:** rename the tool "Home Evaluation" → "Home Valuation" everywhere (frontend, backend, admin panel, emails). DEPLOYED and verified live the same day.

**What changed (worker.js, ~136 lines):** every user-facing "Home Evaluation" / "home evaluation" / "HOME EVALUATION" and standalone "evaluation(s)" meaning the tool → "valuation" ("an evaluation" → "a valuation"): page title/h1/og tags, nav (FALLBACK_NAV), FAQ, privacy policy, resource-hub CTAs, admin category labels + Inbox + Edit & Regenerate text, client portal, HAI + HAIPA prompts and tool descriptions, confirmation/lead/revision email text (`valuationRevisionEmailDefaults` subject now "Your updated home valuation — <address>"), Google Ads landing label "Free Home Valuation". Local file `oih_new_site_announcement_email.html` updated too (3 mentions + link).
**URL:** page is now `/home-valuation` and `/home-valuation/confirm`; `/home-evaluation`, `/home-evaluation/` and `/home-evaluation/confirm` 301 to the new path keeping the query string (so confirmation links in already-sent emails and old ads keep working). `normalizeLandingPath()` (before GOOGLE_ADS_LANDING_PAGES) maps the old landing path in createGoogleAdsSearchCampaign, updateGoogleAdsCampaign, metaReadAdFields and both HAIPA ad-draft branches, so saved drafts/ads with the old path don't fail validation.

**Deliberately NOT renamed:**
- Internal identifiers and stored keys: inquiry category `home_evaluation`, function names (`handleHomeEvaluation`, `HomeEval*`), HAI tool `open_home_evaluation_widget`.
- API paths `/api/home-evaluation` and `/api/home-evaluation/confirm` (invisible to users).
- **FUB lead source `"OIH Website — Home Evaluation"`** (worker.js ~9525) — Narges's Follow Up Boss automations/reports may key on the source name; flagged to the user, change only on request.
- Historical stored text (old Activity entries, pending HAIPA drafts, already-generated PDFs, already-sent emails).

**Checked:** live Google Ads ad copy + keywords (2 enabled campaigns "Ottawa Buy & Rent Search - CTR", "HAI - AI Real Estate Assistant (CTR Optimized)") contain no "evaluation"; no Meta campaigns; WordPress blog posts search found 0 matches. Harness: old paths 301 correct, new pages 200 with "Home Valuation" and no old name, inline scripts parse, admin dashboard clean. Live: /home-valuation 200, homepage + page 0 old mentions, /api/home-evaluation still answers (401), 33 bindings.

**REVERTED 2026-09-15 (user: the rename was a mistake; wants "Home Evaluation" everywhere):**
- **Patch:** `patch_revert_evaluation.py` (backup `worker.pre-revert-evaluation.js`, test `test_revert_evaluation.mjs`).
- **Name:** every "Home Valuation" / "HOME VALUATION" / "Home valuation" / "home valuation" → Evaluation (119 replacements).
- **Page address:** 19 `/home-valuation` page links → `/home-evaluation`. The page is served at `/home-evaluation` and `/home-evaluation/confirm`; `/home-valuation`, `/home-valuation/` and `/home-valuation/confirm` 301 back with the query string. `normalizeLandingPath` now maps `/home-valuation` → `/home-evaluation`; `GOOGLE_ADS_LANDING_PAGES` key is `/home-evaluation` ("Free Home Evaluation").
- **Standalone "valuation" naming the tool** reverted case by case, e.g.:
  - "Start/Request a New Evaluation", "Edit Evaluation", "Save Evaluation and Update Report";
  - "a full evaluation from Narges", "For an evaluation that does" (consumer disclosure), the "Evaluations" column in the comparison editor;
  - wording in the comparison AI prompt.
- **Comparison FUB source** is now "OIH Website — Home Evaluation Comparison". The main FUB source "OIH Website — Home Evaluation" never changed.
- **Kept on purpose:**
  - generic "valuation" wording that predates the rename (seller guide "Get My Free Valuation" block key, commercial "Property Valuation & ROI", "formal licensed valuation", services "valuations");
  - engine terms ("valuation engine");
  - identifiers, the D1 `valuations` table, and API paths `/api/home-valuation/{listing,compare,returns}` and `/api/home-evaluation`.
- **Project-folder templates** `oih_new_site_announcement_email.html` and `oih_vendor_introduction_email.html` reverted too.
- **Cannot change:** already-sent emails, stored Activity text, generated PDFs, pending HAIPA drafts.
- **Lesson:** a blanket word regex can't be reversed blindly. `worker.orig-2026-09-02.js` in the project folder showed which "valuation" words predated the rename.
- **Revert DEPLOYED 2026-09-15 and verified live:**
  - /home-valuation, /home-valuation/ and /home-valuation/confirm return 301 to /home-evaluation, keeping the query string;
  - 11 public pages (/, /home-evaluation, /hai, /search, /faq, /privacy-policy, sellers and buyers guides, /services, /admin, /client-portal) return 200 with 0 "Home Valuation" mentions, 0 /home-valuation links and no script errors;
  - /api/home-evaluation still answers (401).

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
