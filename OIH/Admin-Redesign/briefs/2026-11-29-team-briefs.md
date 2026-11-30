# OIH admin redesign: team briefs, 2026-11-29

Lead: the OIH admin redesign task chat (acting as Rome for this pack). Read `OIH/Admin-Redesign/PLAN.md` first; it is the source of truth. Common rules for everyone:
- **No deploy, no deploy lock, no Cloudflare, no secrets.** Offline only. Roozbeh runs OIH deploys later, after Rome's go-ahead.
- **Do not edit root `worker.js` in place.** Tech builds through its own patch script applied to a separate build copy. Other chats (the /services line, kitchen contingency, a soft-404 page, the NRG Agent ↔ OIH Documents bridge for test item 13) are patching OIH at the same time.
- OIH brand only: white, #1D1D1F, #6E6E73, #F5F5F7, Inter, 980 px pills. No teal, no NRGTech tokens.
- Narges uses the admin on her phone: 390/375/360 px first.
- Test data @nrgtech.ca only, listed for cleanup. Nothing is sent to anyone.
- Specialists don't talk to each other; anything for another discipline goes in your report.

---

## 1. tech: phase A, CMA comparable links (build offline)

Goal: every CMA comparable on the OIH side links to that property's page on ottawaidealhomes.ca, built offline as an add-on patch script with smoke checks and previews.
Project: OIH (root `worker.js`, Worker oih-ai-search).
Context: PLAN.md §2.6 and §4 phase A. Narges's screenshot `_team/reports/2026-11-25-narges-cma-comps-hyperlink-request.webp`. Memory: `project_mls_number_display` (show listingId, link by numeric mlsId; `/search?mlsId=` deep link; `handleGetListing` ~line 20630), `project_cma_report`, `project_home_valuation_compare_roi`, `project_client_portal_home_eval_gate` (VOW session, `getVowSessionUser` ~line 1179), `project_kv_write_limit_incident`, `feedback_worker_template_literal_scripts`. Recent patch scripts for the style to follow: `_checks/patch_b5_nrg_docs.py` (Documents card), `_checks/patch_b6_cma_attach.py`. Deploy log: `_team/DEPLOY-LOCK.md` (latest live OIH build d145b45b, chat 6). `learning_sales` stores listingId and mlsId (~line 14001); comps objects carry closePrice/closeDate.
Scope:
1. Find and report: (a) where the admin Edit & Regenerate Comparable Sales table renders (used and rejected rows, agent-supplied rows); (b) how the CMA PDF is produced and whether it can carry clickable link annotations; (c) the client-facing Home Evaluation report page and the comparison report; (d) the B5 Documents card; (e) whether each comp record has mlsId available at each surface, and what to do for older reports that lack it (lookup by listingId through `learning_sales`?).
2. **Check first, before building:** does `/search/api/listing?mlsId=<a Closed listing>` return closePrice/closeDate to a signed-out visitor today? And what does the `/search?mlsId=` modal show for a Closed listing signed out, signed in (VOW), and with an admin session? Report with real outputs (a local run or a read-only live GET of a public URL is fine; no sign-ins, no forms).
3. Build `_checks/patch_admin_redesign_a_cma_links.py`: idempotent, unique anchors, refuses on missing/duplicate anchors. It applies to a build copy (for example `_checks/build/worker.admin-redesign-a.js` made from the current working-tree `worker.js`), never rewriting root `worker.js`. Changes:
   - comps table: address → link (new tab) to the listing page; MLS® listingId under it; agent-supplied/no-mlsId rows plain with "agent-supplied";
   - PDF, client report page and comparison report: absolute `https://ottawaidealhomes.ca/...` links, MLS® number beside the address, a one-line note under the table;
   - Documents card: OIH CMA entries get an expandable "N comparables" list with links (keep this change separable inside the script, since the item-13 chat may touch the same card; Rome decides when it ships);
   - listing page for a Closed listing: signed out → sign-in card that returns to the same listing after sign-in/sign-up; VOW signed in → sold price and date; admin session → same as signed in; mlsId not in the feed → "no longer available in the MLS® feed" with a search link;
   - `/search/api/listing`: no closePrice/closeDate (and, per decision 1's recommendation, no Closed record at all) for a request with neither a VOW nor an admin session. Keep the switch for "facts without price" as one constant so decision 1 can flip it.
   - Keep every user-facing string in one dictionary at the top of the script; use placeholder wording now; content's wording comes in a follow-up.
4. Smoke: add checks to `_checks/smoke.cjs` that probe first and skip on 404 (deploy-lock rule 5), and make the smoke suite and `_checks/preview/render_pages.cjs` run against your build copy (a path argument or env var, without breaking how other chats run them). Every inline script on changed pages must render and parse.
5. Previews in `_checks/preview/`: `cma-comps-links-admin.html` (the comps table at 1280 and 390), `cma-comps-links-report.html` (report page), the listing page signed-out state; plus a generated sample PDF in `OIH/Admin-Redesign/previews/` with clickable comps.
Constraints: no deploy; no edits to root `worker.js`; no KV writes; no template-literal hazards (no regex backslash escapes, backticks or `${` inside page scripts); OIH brand; no real emails, forms or sign-ups.
Done looks like: patch script applies twice cleanly to a fresh copy of the working-tree `worker.js`; smoke green (report counts); render_pages green; previews and sample PDF on disk; compressed size of the built worker reported.
Report: findings for 1 and 2 with evidence; the script path and what it changes (hunks summary); smoke and render outputs; size before/after; open questions; anything that would collide with other chats' areas.

---

## 2. uiux: phase A flows + Today panels C and D

Goal: phone-first specs Tech can build from without guessing, for the comp links (phase A) and the Active buyers and Closing soon panels (phases C, D).
Project: OIH admin.
Context: PLAN.md (§2, §6 decisions 1–3). Your earlier `_team/reports/2026-11-23-admin-specs-review/uiux-report.md` §5.3 and §6.1. Narges's approved phone preview `F4-today-phone-for-narges.png` and her Active buyers / Closing soon picture `_team/reports/2026-11-25-narges-today-page-active-buyers-closing-soon.png`. The live admin phone layer: memory `project_admin_mobile`.
Scope:
1. Phase A: how the comp link looks and behaves in the admin comps table on phone (cards) and desktop (table), what the tap target is (address text vs a small "View" link), new tab vs same tab, how agent-supplied rows look; the client journey from the PDF on a phone (iOS Mail/Files, Gmail app) to the listing page, signed out → sign-in/sign-up → back to the same listing; the "no longer available" state.
2. Phase C, Active buyers: which rows, how many on phone, sort order, the one status word per row and its rules (pre-approved, showing today, no touch N days, needs pre-approval), what "All" opens, empty state.
3. Phase D, Closing soon: the add/edit sheet on a 390 px phone (fields: client, address, close date, status word from a short list, optional link to an inquiry), where "Add" lives, how a closing leaves the list (past date → "Closed" and gone after N days?), the Needs-you row for a close date within 3 days, empty state.
4. Needs you today: the ranking rule as a short ordered list Tech can code.
Constraints: do not edit `worker.js` or patch scripts; wireframes as HTML or markdown in `OIH/Admin-Redesign/ux/`.
Done looks like: `OIH/Admin-Redesign/ux/2026-11-29-phase-a-c-d-spec.md` (+ any wireframe HTML).
Report: path, the decisions you made, and anything needing Narges's answer (one plain question each).

---

## 3. design: Today preview v2 in the OIH kit + comp link styling

Goal: an updated Today preview that adds Narges's Active buyers and Closing soon panels, plus the link styling for comps in the table, PDF and report.
Project: OIH admin.
Context: PLAN.md §2. Your `_team/reports/2026-11-23-admin-specs-review/F4-recommended-preview.html` (+ 1280/390 PNGs) and `design-report.md` §5. Narges approved the phone version (`F4-today-phone-for-narges.png`) and asked for the two panels in `_team/reports/2026-11-25-narges-today-page-active-buyers-closing-soon.png` (her picture uses teal links and amber; translate to the OIH kit, urgency words kept). Mockups: `F4-Main-today-solo.dc.html`.
Scope:
1. `OIH/Admin-Redesign/previews/today-v2.html`: section order per PLAN §2.4 (Needs you today, Today's schedule, Inquiries by stage, Active buyers, My listings, Closing soon, Where leads came from, Marketing this week, Stay in touch); number cards per §2.3; bottom tabs Today · Inbox · Chat · Calendar · More; "SAMPLE DATA" tag; screenshots at 390, 375 and 1280 (`today-v2-390.png` etc.).
2. Link styling for comps: admin table row, PDF table row (print-safe: underline or a small arrow, MLS® number beside), report page; one small HTML sheet `OIH/Admin-Redesign/previews/comp-link-styles.html` + PNG.
Constraints: OIH kit only, no teal, Inter, 980 px pills; colour never the only cue; no horizontal scroll at 360 px; preview files only, no `worker.js` edits.
Done looks like: the files and PNGs on disk; you looked at every PNG yourself.
Report: paths, what changed from the v1 preview, open questions.

---

## 4. content: microcopy for phase A and the Today page

Goal: every user-facing string for phase A and the Today page (phases B–G), in OIH's calm, plain voice.
Project: OIH admin + client-facing CMA.
Context: PLAN.md §2 and §2.6. OIH voice and compliance: `_team/PLAYBOOK.md` §9; REALTOR®/MLS® marks; VOW sign-in wording already live on /vow-access (read it in `worker.js`, search `vow-access`). No claims we can't back.
Scope:
1. Phase A: link label or tooltip in the admin table; "agent-supplied" label; the one-line note under the PDF and report tables explaining the links; the signed-out sign-in card on a sold listing (title, one sentence why, two buttons); the "no longer available in the MLS® feed" state; Documents card "N comparables" label.
2. Today page: greeting variants, "N things need you", every card title and sub-line, every Needs-you row template with its button, section titles and "see all" links, the caption under Inquiries by stage, the "first email reply" footnote, every empty state, Closing soon add/edit sheet labels and the status word list, Active buyers status words.
Constraints: drafts in a file; no publishing; English only; Canadian spelling; no em-dash runs in UI strings.
Done looks like: `OIH/Admin-Redesign/copy/2026-11-29-microcopy.md`, as a table: key, where it appears, text, max length.
Report: path and any wording that needs Narges's or Roozbeh's call.

---

## 5. qa: phase A review (sent after tech reports)

Briefed separately once tech's build is on disk.
