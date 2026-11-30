# Seller automations: hooks into the shared files (NOT APPLIED)

_Tech, 2026-11-24, chat 3. This file is text only. Nothing below has been applied. Apply it once, through Rome, after chat 1 has deployed and released `_team/DEPLOY-LOCK.md`, on a fresh `fetch_worker.sh` pull._

All the logic lives in `src/b0_showings.js` (markers `/* AG_SHOWINGS_START */ … /* AG_SHOWINGS_END */`). The core needs 17 small hooks (H1–H17; H13 has four parts, one of them in the client bundle). Every hook in `b0_agent_app.js` is guarded with `typeof …`, so removing the module later breaks nothing (H2 included since the QA fixes, 2026-11-24).

**Updated 2026-11-24 after QA** (`_team/reports/2026-11-24-seller-automations-qa.md`): H1 now includes `module_drift.py` (S14); H2 is guarded (nit 1); H5 routes GET and POST (S5); H7 passes the journey-only clock override (B2) and the new H16 feeds it; H10 also hardens the approvals join (B1); H13 is complete, with the rework hooks H13b–H13d (S13); H15 is rewritten so it passes at any hour (B2).

**Anchors.** Each hook names the exact anchor text it attaches to. Line numbers are from today's working tree (2026-11-24 ~08:00) and will drift, because other chats are editing these files. Match on the anchor text, never on the number. Each anchor below was unique in the file when checked.

Verification after applying:

- `node --check src/worker.js`
- `scripts/syntax_check.sh src/worker.js`
- `scripts/eslint_check.sh`
- `python3 scripts/module_drift.py` (after H1 it must slice `b0_showings` as its own module)
- `node scripts/test_showings_local.mjs` must still pass 168/168. It builds from `patch_b0_agent.py`'s module list, so after H1 it simply finds the module already listed.
- the journey step (H15)

---

## H1. `scripts/patch_b0_agent.py`: module list
**Anchor (line 10):** `code = open(os.path.join(ROOT, "src", "b0_deals.js"), encoding="utf-8").read().rstrip() + "\n\n" + open(os.path.join(ROOT, "src", "b0_agent_app.js")…`

Insert `b0_showings.js` **right after `b0_deals.js` and before `b0_agent_app.js`**. AG_TOOLS concatenates AG_SHOWING_TOOLS when the module is evaluated (H2), so a later position would hit the temporal dead zone:
```diff
-code = open(os.path.join(ROOT, "src", "b0_deals.js"), encoding="utf-8").read().rstrip() + "\n\n" + open(os.path.join(ROOT, "src", "b0_agent_app.js"), …
+code = open(os.path.join(ROOT, "src", "b0_deals.js"), encoding="utf-8").read().rstrip() + "\n\n" + open(os.path.join(ROOT, "src", "b0_showings.js"), encoding="utf-8").read().rstrip() + "\n\n" + open(os.path.join(ROOT, "src", "b0_agent_app.js"), …
```
Also add `b0_showings` to the docstring list on line 2. Nothing else in the patch script changes: the B0 block, host hook and scheduled hook stay as they are.

**Same change, `scripts/module_drift.py` (QA S14).** Anchor (line 32): `MODULES = ["b0_deals", "b0_agent_app", "b0_brand", "b0_docs", "b0_library", "b0_team", "b0_agent_client"]`. The comment there says the two lists must stay in step; without this the drift check slices the live B0 block wrongly and counts `b0_showings` as part of `b0_deals`.
```diff
-MODULES = ["b0_deals", "b0_agent_app", "b0_brand", "b0_docs", "b0_library", "b0_team", "b0_agent_client"]
+MODULES = ["b0_deals", "b0_showings", "b0_agent_app", "b0_brand", "b0_docs", "b0_library", "b0_team", "b0_agent_client"]
```

## H2. `src/b0_agent_app.js`: tool registry
**Anchor (l.2468):** `].concat(AG_DEAL_TOOLS); /* save_deal, find_deals, prefill_form …`
```diff
-].concat(AG_DEAL_TOOLS); /* save_deal, … */
+].concat(AG_DEAL_TOOLS, typeof AG_SHOWING_TOOLS !== "undefined" ? AG_SHOWING_TOOLS : []); /* … ; record_showing, list_showings, set_seller_updates, preview_seller_report, send_seller_report_now (b0_showings.js, spliced before this file) */
```
Guarded (QA nit 1): with the module removed and this line left in, ESLint reported `'AG_SHOWING_TOOLS' is not defined`. `typeof` on an undeclared name is safe; on a `const` declared earlier in the same block (H1 puts the module first) it is too.

## H3. `src/b0_agent_app.js`: running the tools
**Anchor (l.2530):** `  if (dealOut !== undefined) return dealOut;`. Insert after it:
```js
  if (typeof agShowingsTool === "function") { const showOut = await agShowingsTool(env, user, name, input, cards); if (showOut !== undefined) return showOut; } /* seller automations (b0_showings.js) */
```

## H4. `src/b0_agent_app.js`: signed-in routes
**Anchor (l.3080):** `  if (path === "/api/deals" || path.indexOf("/api/deals/") === 0) return agDealsApi(request, env, user, path, url); …`. Insert after it:
```js
  if ((path === "/api/showings" || path.indexOf("/api/showings/") === 0) && typeof agShowingsApi === "function") return agShowingsApi(request, env, user, path, url); /* seller automations (b0_showings.js) */
```
The router has already checked same-origin and the session at this point; `agShowingsApi` checks both again.

## H5. `src/b0_agent_app.js`: the public unsubscribe link (before sign-in)
**Anchor (l.3057):** `  if (path === "/api/auth/verify" && request.method === "POST") return agAuthVerify(request, env);`. Insert after it:
```js
  if (path === "/api/showings/unsubscribe" && (request.method === "GET" || request.method === "POST") && typeof agShowUnsubscribe === "function") return agShowUnsubscribe(request, env, url); /* seller report unsubscribe: GET shows a confirm page with a button (link scanners never unsubscribe anyone), POST turns that listing's report off, nothing else */
```
QA S5: the GET must not act, because Defender Safe Links, Mimecast and similar services open every link in a message. The confirm page posts a form (`application/x-www-form-urlencoded`, field `t`) back to the same path; a cross-site POST is ignored. Optional later, in `agMailSend` (shared mail path): `List-Unsubscribe` + `List-Unsubscribe-Post` headers pointing at the same URL.

## H6. `src/b0_agent_app.js`: the mail-sync hook in `agMailSync`
**Anchors (l.1834–1835):** `  const fresh = msgs.filter(function(m) { return !known[m.id]; });` followed by `  const out = { connected: true, fetched: msgs.length, …`
```diff
-  const fresh = msgs.filter(function(m) { return !known[m.id]; });
+  let fresh = msgs.filter(function(m) { return !known[m.id]; });
   const out = { connected: true, fetched: msgs.length, new: fresh.length, todos: 0, pushed: 0, retried: 0 };
+  if (typeof agShowTakeMail === "function") { try { fresh = await agShowTakeMail(env, tenant, user, fresh, out); } catch (e) { await agLog(env, user.id, "showings_error", agClip(String(e && e.message || e), 200)); } } /* ShowingTime mail is handled (and filed 'done') before triage; replies and "no thanks" / "stop reports" are noted; the rest goes on to triage */
```
ShowingTime messages never reach triage, the inbox list or a to-do. The core then sees them in `ag_mail` (status `done`, no preview) and skips them on the next sync. The module looks up the mailbox's own address itself (the Outlook connection's `account`, QA nit 8), so H6 passes nothing extra. **Mail sync needs nothing more for replies (QA re-verification S1, 2026-11-24).** The module no longer relies on what `agMailSync` selects. For a message that sits in a feedback note's own thread (same sender, "Re: Your thoughts on <address>?" or the matched conversation, inside 14 days), it fetches that one message itself with `$select=subject,from,receivedDateTime,uniqueBody,body,internetMessageHeaders`, so `Auto-Submitted`, `X-Auto-Response-Suppress` and `Precedence` are read from the real headers and only the reply's new part (`uniqueBody`) is judged. This is one extra Graph GET per in-thread reply (rare), with the same delegated token. If that GET fails, the module falls back to the inbox list's `bodyPreview` without headers, and the reply is still default-deny. Feedback is default-deny: a reply is quoted to the seller only when a Haiku 5.5 reading (job `showing_reply`, strict schema, at most 40 a day, about US$0.0003 each, never called for away messages or requests) and the code checks (English and French away, office-closed, request, question and contact patterns, a verbatim quote, an opinion word) agree. Anything else is a "Check this reply" line on Today. A seller's "stop the reports" now also counts in a fresh email (QA N1) when it comes from a report recipient or the listing's client, with the same careful matcher; it turns the report off and leaves a Today line. ShowingTime emails get their headers (DMARC check, nit 9) from the module's own single-message fetch, as before.

## H7. `src/b0_agent_app.js`: the cron hook in `agRunJobs`
**Anchor (l.2162):** `    try { const r = await agMailSync(env, await agTenantFor(env, u), u, local); if (r.connected) { … } } catch (e) { out.errors.push("mail u" + u.id + ": " + …); }`

Insert after it, so the job runs after this tick's mail is parsed and before the morning brief:
```js
    if (typeof agShowJobs === "function") { try { const r = await agShowJobs(env, await agTenantFor(env, u), u, local, { now_override: opts.showings_now || null }); if (r.drafted || r.reminders || r.reports) { out.showings = (out.showings || 0) + (r.drafted || 0) + (r.reminders || 0); out.seller_reports = (out.seller_reports || 0) + (r.reports || 0); } if (r.errors && r.errors.length) out.errors.push("showings u" + u.id + ": " + r.errors.join(" | ").slice(0, 300)); } catch (e) { out.errors.push("showings u" + u.id + ": " + String(e && e.message || e)); } } /* F1 notes + reminders, F2 weekly reports (b0_showings.js); D1 only */
```
`opts.showings_now` is set only by H16 (the journey account's `/api/cron/run`). The module honours it only for `journey-test@nrgtech.ca` and only within 48 h of the real clock (`agShowJobsClock`); for anyone else it is ignored and logged as `showings_now_refused`. The 5-minute cron never sets it.

## H8. `src/b0_agent_app.js`: `agApprovalSend` (PDF attachment + callback)
**Anchor (l.1112):** `  if (a.kind === "email") r = await agMailSend(env, tenant, user, { to: a.to_addr, subject: a.subject || "Thanks for reaching out", body: a.body });`
```diff
-  if (a.kind === "email") r = await agMailSend(env, tenant, user, { to: a.to_addr, subject: a.subject || "Thanks for reaching out", body: a.body });
+  if (a.kind === "email") { let att; try { att = a.attach_json ? JSON.parse(a.attach_json) : undefined; } catch (e) { att = undefined; } r = await agMailSend(env, tenant, user, { to: a.to_addr, subject: a.subject || "Thanks for reaching out", body: a.body, attach: att }); }
```
**Anchor (l.1117):** `  await agLog(env, user.id, auto ? "autopilot_sent" : "approval_sent", a.kind + " to " + a.to_addr);`. Insert after it:
```js
  if (a.ref_kind && typeof agShowApprovalSent === "function") { try { await agShowApprovalSent(env, a); } catch (e) { /* bookkeeping only; the email already went */ } } /* showing note -> 48 h reminder due; report -> sent */
```
`agMailSend` already supports `attach: [{doc: id}]` through `agAttachmentsFor`, with a 3 MB cap.

## H9. `src/b0_agent_app.js`: dismissing an approval
**Anchor (l.1126):** `  if (m[2] === "dismiss") { await env.DB.prepare("UPDATE ag_approvals SET status = 'dismissed', …").bind(agNow(), id, user.id).run(); return agJson({ ok: true }); }`
```diff
-  if (m[2] === "dismiss") { await env.DB.prepare("UPDATE ag_approvals SET status = 'dismissed', updated_at = ? WHERE id = ? AND user_id = ? AND status = 'waiting'").bind(agNow(), id, user.id).run(); return agJson({ ok: true }); }
+  if (m[2] === "dismiss") { await env.DB.prepare("UPDATE ag_approvals SET status = 'dismissed', updated_at = ? WHERE id = ? AND user_id = ? AND status = 'waiting'").bind(agNow(), id, user.id).run(); if (typeof agShowApprovalDismissed === "function") { try { await agShowApprovalDismissed(env, await env.DB.prepare("SELECT * FROM ag_approvals WHERE id = ? AND user_id = ?").bind(id, user.id).first()); } catch (e) { /* bookkeeping only */ } } return agJson({ ok: true }); }
```

## H10. `src/b0_agent_app.js`: `ag_approvals` columns and the approvals payload
- **Columns: no core change.** `agShowEnsureTables` adds `attach_json TEXT`, `ref_kind TEXT`, `ref_id INTEGER` and `send_after TEXT` with the same PRAGMA-check-then-ALTER pattern as `agEnsureTables`. They are additive and idempotent (checked by the harness).
- **Approvals join (QA B1, defence in depth). Anchor (l.1104, `agApprovalList`):** `LEFT JOIN ag_clients c ON c.id = a.client_id WHERE a.user_id = ? AND a.status = 'waiting'`. The module now stores only the user's own client ids, but the core join should not trust any row:
  ```diff
  -LEFT JOIN ag_clients c ON c.id = a.client_id WHERE a.user_id = ?
  +LEFT JOIN ag_clients c ON c.id = a.client_id AND c.user_id = a.user_id WHERE a.user_id = ?
  ```
  The same `AND c.user_id = a.user_id` belongs in the rework lookup in `agChat` (anchor below, H13).
- **Payload. Anchor (l.1105, `agApprovalList`):** `  return rows.map(function(a) { return { id: a.id, kind: a.kind, to: a.to_addr, subject: a.subject, body: a.body, context: a.context, client_id: a.client_id, client: a.client_name, source: a.lead_source, at: a.created_at }; });`
```diff
-… source: a.lead_source, at: a.created_at }; });
+… source: a.lead_source, at: a.created_at, attach: (function() { try { return a.attach_json ? JSON.parse(a.attach_json) : []; } catch (e) { return []; } })(), ref_kind: a.ref_kind || null, ref_id: a.ref_id || null, send_after: a.send_after || null }; });
```
The `/api/today` `approvals` array (`agTodayData`) gets the new fields from this list. Chat 2 renders `attach`, labels by `source` (`showing_feedback`, `showing_reminder`, `seller_report`) and adds the "Add the agent's email" field, which posts to `POST /api/showings/<id>/recipient`. A report draft with no recipient says so in its `context` ("no recipient: …"); adding a recipient to a report draft is still a chat 2 item.

## H11. `src/b0_agent_app.js`: Today payload
**Anchor (l.2969, end of `agTodayData`):** `    outlook: outlook, google: google, calendar: outlook || google, events: events, calendar_error: calendarError, inbox: inbox, sms: sms, texts: texts, approvals: approvals };`
```diff
-    … texts: texts, approvals: approvals };
+    … texts: texts, approvals: approvals, showings: await (async function() { if (typeof agShowTodayData !== "function") return null; try { return await agShowTodayData(env, user, local); } catch (e) { return null; } })() };
```
`showings = { showings: [today + tomorrow, listing side], feedback_in: [last 5] }`. It is null until the module is present. Parse problems and suggestions need no payload change: they arrive as ordinary `ag_tasks` rows. Their `source` values are `showing:<mail>`, `showemail:<id>`, `showlate:<id>`, `showsuggest:<address_key>`, `showstop:<listing>`, and since the QA fixes `showreply:<showing>` ("check this reply"), `showoptout:agent:<email>` ("… asked for no more feedback notes. Undo?", the Undo button posts `POST /api/showings/agents/optin {email}`) and `showoptout:seller:<listing>`.

## H12. `src/b0_agent_app.js`: system prompt
**Anchor (l.2756):** the line starting `    "\n\nDEALS: save_deal records a transaction…`. Insert a new line after it:
```js
    "\n\nSHOWINGS AND SELLER REPORTS: ShowingTime emails in Outlook are read on their own and each showing on the agent's listing is logged; two hours after it ends a short feedback note to the showing agent is drafted on Today for the agent's tap (only for listings with seller updates on). list_showings answers showing and feedback questions; record_showing saves a showing or feedback the agent tells you (never invent an email address). set_seller_updates turns feedback notes and the weekly seller report on or off per listing, only when the agent asks; preview_seller_report builds the PDF, send_seller_report_now leaves an email draft with the PDF on Today. Nothing here sends by itself." +
```

## H13. Export, delete, and "Edit in chat" (rework) — complete after QA S13
Without H13b–H13d, a reworked draft loses its link to the showing or report: a reworked feedback note never marks the showing `sent` (no reminder, no reply matching), and the original approval stays on Today and can be sent as well.

- **H13a, export. Anchor (l.2270, `agAccountExport`):** `    form_templates: await rows("SELECT id, kind, side_of_form, … FROM ag_form_templates WHERE tenant_id = ? ORDER BY id", [tenant.id]),`. Insert after it:
  ```js
    seller_automations: typeof agShowExportRows === "function" ? await agShowExportRows(env, user) : null,
  ```
- **H13a, delete. Anchor (l.2277, `agDeleteUserData`):** `  const tables = ["ag_clients", "ag_notes", …, "ag_deals"];`. Insert before it:
  ```js
  if (typeof agShowDeleteUserData === "function") { try { await agShowDeleteUserData(env, userId); } catch (e) { /* tables may not exist */ } }
  ```
- **H13b, the rework note. Anchor (l.2819–2821, `agChat`):** `    if (body.approval_id) {` and the next line `      const ap = await env.DB.prepare("SELECT a.*, c.name AS client_name FROM ag_approvals a LEFT JOIN ag_clients c ON c.id = a.client_id WHERE a.id = ? AND a.user_id = ?")…` followed by `      if (ap) messages[messages.length - 1].content += "\n(App note: the agent wants to rework the drafted first reply to " + …`. Four changes:
  1. join `AND c.user_id = a.user_id` (B1);
  2. words `the drafted first reply to` → `the drafted email to`;
  3. the current draft is passed with `agClip(ap.body, ap.ref_kind ? 4000 : 1200)` instead of `agClip(ap.body, 1200)`, so the model sees a whole seller report (the module keeps it under 3,900 characters);
  4. the line's ending `+ ", to " + ap.to_addr + ".)";` becomes (checked with `node --check` and the ESLint gate on a scratch build with every hook applied):
  ```js
  + ", to " + ap.to_addr + "." + (ap.ref_kind ? " Keep the subject \"" + ap.subject + "\" exactly, so replies stay in the same thread." : "") + (ap.attach_json ? " It carries document " + (JSON.parse(ap.attach_json)[0] || {}).doc + "; keep it attached with attach_document_ids." : "") + ")";
  ```
  Then, after the tool loop and before the reply is stored (**anchor l.2843:** `  await env.DB.prepare("INSERT INTO ag_messages (user_id, role, text, cards_json, created_at) VALUES (?,?,?,?,?)").bind(user.id, "assistant", reply, cards.length ? JSON.stringify(cards) : null, agNow()`), insert:
  ```js
  if (body.approval_id) cards.forEach(function(c) { if (c && c.type === "draft") c.replaces_approval_id = Number(body.approval_id); }); /* rework: the card knows which approval it replaces (b0_showings.js agShowReworkCheck / agShowReworkSent) */
  ```
- **H13c, `/api/mail/send`. Anchor (l.1931, `agMailApi`):** `    try { const r = await agMailSend(env, tenant, user, b); return agJson(r.error ? { ok: false, error: r.error } : r, r.error ? 400 : 200); }`
  ```diff
  -    try { const r = await agMailSend(env, tenant, user, b); return agJson(r.error ? { ok: false, error: r.error } : r, r.error ? 400 : 200); }
  +    try {
  +      if (b.replaces_approval_id && typeof agShowReworkCheck === "function") { const c = await agShowReworkCheck(env, user, b.replaces_approval_id, b.body); if (c.error) return agJson({ ok: false, error: c.error }, 409); b.body = c.body; } /* no double send; a seller report keeps its unsubscribe sentence */
  +      const r = await agMailSend(env, tenant, user, b);
  +      if (!r.error && b.replaces_approval_id && typeof agShowReworkSent === "function") { try { await agShowReworkSent(env, user, b.replaces_approval_id); } catch (e) { /* bookkeeping only; the email went */ } } /* original leaves Today; showing -> sent (reminder timer), report -> sent */
  +      return agJson(r.error ? { ok: false, error: r.error } : r, r.error ? 400 : 200);
  +    }
  ```
  Both module functions are scoped to the signed-in user: another user's approval id is "not found" and changes nothing.
- **H13d, client bundle (`src/b0_agent_client.js`, chat 2's file). Anchor (l.558):** `api("/api/mail/send", { to: c.to, subject: c.subject, body: c.body, reply_to: c.reply_to || "", attach: c.attach || [] })`. Add `, replaces_approval_id: c.replaces_approval_id || null` inside that object. No backticks or `${` (the bundle is served from a template literal).

## H14. Pricing map (optional)
**Anchor (l.2051):** `const AG_JOB_MODEL = { brief: "claude-haiku-5-5", … };`

Add `showing_parse: "claude-haiku-5-5", showing_feedback: "claude-haiku-5-5", showing_reply: "claude-haiku-5-5", seller_report: "claude-sonnet-5-5"`. This is optional because the module logs its own priced `job_usage` rows (model and `cost_usd` included), so `agTodayUsd` already counts them. Add it only for one list of job names.

## H15. `scripts/journey_test.py`: one new step (as `journey-test@nrgtech.ca`) — rewritten after QA B2
Add it after the "NRG Agent deals" step. Nothing is sent, and the step needs about US$0.0002 of Haiku and no Sonnet. It passes at any hour: the harness runs it at 21:30, 03:00 and 14:00 Toronto, at 03:30 EDT on spring-forward day and at 01:30 EST on fall-back day (`test_showings_local.mjs`, the "B2 journey step" checks).
1. `POST /api/tools/run` `set_seller_updates` `{address: "7 Journey Way", city: "Ottawa", feedback: "on", report: "off"}` (report off, so the cron run never builds a weekly report). Keep `listing.id` from the result.
2. `POST /api/tools/run` `record_showing` for `7 Journey Way`: `date` and `time` = Toronto local time 3 h ago (`zoneinfo.ZoneInfo("America/Toronto")`), agent `Journey Agent`, `journey-showing-agent@nrgtech.ca`. Expect `showing.feedback_state` = `due`. Keep `showing.feedback_due_at` (always a waking-hours instant: now when it is daytime, the next 08:00 at night).
3. `POST /api/cron/run` with body `{"showings_now": <feedback_due_at>}` (H16). Expect exactly one `ag_approvals` row for the journey user with kind `email`, lead_source `showing_feedback`, ref_kind `showing` and status `waiting` (read it with the existing D1 helper the journey uses, or `GET /api/approvals`).
4. `POST /api/showings/report/preview {listing_id, dry: true, include_today: true}`. Expect `facts.showing_count` = 1 and `feed_pending_chat1` in `facts.warnings` (the journey account has no MLS® feed connection, so the default feed provider answers `pending_chat1`; plan step 7) (codes; `narrative_template` is also there, because a dry preview never calls the model). No Sonnet call, no PDF.
5. Cleanup: delete the journey user's rows in `ag_showings`, `ag_seller_listings`, `ag_showing_agents`, `ag_seller_reports`, `ag_showing_mail`, `ag_approvals` and its `ag_tasks` whose `source` starts with `show`, then assert none are left.

## H16. `src/b0_agent_app.js`: the journey account's cron run passes its clock (QA B2)
**Anchor (l.3109):** `    return agJson(Object.assign({ ok: true }, await agRunJobs(env, { onlyUserId: user.id, force: true })));` (inside the `/api/cron/run` route, which is already journey-account-only).
```diff
-    return agJson(Object.assign({ ok: true }, await agRunJobs(env, { onlyUserId: user.id, force: true })));
+    return agJson(Object.assign({ ok: true }, await agRunJobs(env, { onlyUserId: user.id, force: true, showings_now: typeof cb.showings_now === "string" ? cb.showings_now.slice(0, 40) : null })));
```
`cb` is the body the route already parses. Nothing else in `agRunJobs` reads `showings_now`; only H7 passes it to the module.

## H17. `src/b0_agent_app.js`: `agApprovalSend` claims the draft before sending (QA A1/A2, 2026-11-29)
**Why.** A tap during an automatic send emailed the agent twice (QA A1): `agApprovalSend` read `status = 'waiting'`, sent, and only then marked it sent. Now every send first moves the row `waiting -> sending` in one `UPDATE` and goes ahead only when exactly one row changed. The module's autopilot (`agShowAutoSend`) makes the same claim itself and passes `{ claimed: true }`. A clear refusal (an `error` result, a 4xx, a placeholder address) puts the row back to `waiting` so the tap still works. An uncertain outcome (a throw that is not a 4xx: timeout, dead isolate) leaves it `sending`; the showings cron (`agShowStuckSweep`, QA A2) turns any `sending` row older than 15 minutes into `check` with a Today line "Check your Sent Items before resending", and nothing resends it. `agApprovalList` already lists `waiting` only, so a claimed draft leaves the send list at once.
**Anchor:** the whole function, from `async function agApprovalSend(env, tenant, user, id, auto) {` to its closing `}` (just before `async function agApprovalsApi(`). Replace it with the block below. `scripts/test_showings_local.mjs` applies exactly this block to its build (it reads it from this file), so the harness tests the hook as written.
```js
async function agApprovalSend(env, tenant, user, id, auto, opts) {
  /* H17 (QA A1/A2 2026-11-29): claim first; opts.claimed = the caller (agShowAutoSend) already moved the row to 'sending' */
  if (!(opts && opts.claimed)) {
    const c = await env.DB.prepare("UPDATE ag_approvals SET status = 'sending', updated_at = ? WHERE id = ? AND user_id = ? AND status = 'waiting'").bind(agNow(), id, user.id).run();
    if (!(c.meta && c.meta.changes === 1)) return { error: "That draft was already handled." };
  }
  const a = await env.DB.prepare("SELECT * FROM ag_approvals WHERE id = ? AND user_id = ? AND status = 'sending'").bind(id, user.id).first();
  if (!a) return { error: "That draft was already handled." };
  const release = async function() { await env.DB.prepare("UPDATE ag_approvals SET status = 'waiting', updated_at = ? WHERE id = ? AND user_id = ? AND status = 'sending'").bind(agNow(), id, user.id).run(); };
  if (a.kind === "email" && agPlaceholderEmail(a.to_addr)) { await release(); return { error: (a.to_addr || "That address") + " " + AG_PLACEHOLDER_NOTE }; }
  let r;
  try {
    if (a.kind === "email") { let att; try { att = a.attach_json ? JSON.parse(a.attach_json) : undefined; } catch (e) { att = undefined; } r = await agMailSend(env, tenant, user, { to: a.to_addr, subject: a.subject || "Thanks for reaching out", body: a.body, attach: att }); }
    else r = await agSmsSend(env, tenant, user, { to: a.to_addr, body: a.body });
  } catch (e) {
    /* QA final pass 3 F1: certainly not sent (a 4xx, or no request reached the provider: Outlook not connected / sign-in expired, tagged notSent by H17b)
       -> back to 'waiting' and the error goes up as today. Anything else (timeout, network drop, 5xx after the request went out) may have gone: it stays
       'sending' and the sweep turns it into 'check' after 15 minutes. */
    const st = Number(e && e.status) || 0, notSent = (st >= 400 && st < 500) || !!(e && e.notSent) || /^Outlook isn't connected/.test(String(e && e.message || ""));
    if (notSent) { await release(); try { e.notSent = true; } catch (x) { /* a frozen error still goes up */ } }
    throw e;
  }
  if (r.error) { await release(); return r; }
  await env.DB.prepare("UPDATE ag_approvals SET status = 'sent', auto = ?, sent_at = ?, updated_at = ? WHERE id = ? AND status IN ('sending', 'check')").bind(auto ? 1 : 0, agNow(), agNow(), id).run();
  await env.DB.prepare("UPDATE ag_tasks SET status = 'done', done_at = ? WHERE user_id = ? AND client_id = ? AND source = 'lead' AND status = 'open'").bind(agNow(), user.id, a.client_id).run();
  await agLog(env, user.id, auto ? "autopilot_sent" : "approval_sent", a.kind + " to " + a.to_addr);
  if (a.ref_kind && typeof agShowApprovalSent === "function") { try { await agShowApprovalSent(env, a); } catch (e) { /* bookkeeping only; the email already went */ } } /* showing note -> 48 h reminder due; report -> sent */
  return { ok: true, kind: a.kind, to: a.to_addr, auto: !!auto };
}
```
**H17b (QA final pass 3 F1, ships WITH H17):** `agGraph` throws its two "Outlook isn't connected." errors (no token; sign-in refresh failed after a 401) with `notSent = true`, so H17 and the module put the draft back to `waiting` instead of leaving it for the Sent Items check. Nothing reached `/me/sendMail` in either case. Replace the whole `async function agGraph(env, tenant, user, path, method, body, headers) {` function with:
```js
async function agGraph(env, tenant, user, path, method, body, headers) {
  const notConnected = function() { const e = new Error("Outlook isn't connected."); e.notSent = true; return e; }; /* H17b: nothing was sent */
  let t = await agMsAccessToken(env, tenant, user, false);
  if (!t) throw notConnected();
  try { return await agGraphFetch(t.token, path, method, body, headers); }
  catch (e) {
    if (e.status !== 401) throw e;
    t = await agMsAccessToken(env, tenant, user, true);
    if (!t) throw notConnected();
    return await agGraphFetch(t.token, path, method, body, headers);
  }
}
```
H17 also recognises the message text, so a send with H17 but not yet H17b is still released; H17b makes it explicit.

**Optional, same window (QA A2):** give the Graph send in `agMailSend` an `AbortSignal.timeout(30000)` so a hung call throws (and lands in `sending` -> sweep -> `check`) instead of hanging the isolate. The module already races its own automatic send against a 30 s timer (`AG_SHOW_CAPS.send_timeout_ms`).
**Order.** Apply H17 with the module that uses `{ claimed: true }`. With the module but WITHOUT H17, the old `agApprovalSend` finds no `waiting` row for an automatic send, so the module releases the draft back to `waiting`, logs `showing_auto_failed` and nothing is sent: autopilot is inert, never doubled. Without the module, H17 alone only adds the claim to taps (the core autopilot's `agApprovalSend(..., true)` claims for itself).

---

## Export table: what the hooks call (all defined in `src/b0_showings.js`)
| Function / constant | Called by | Contract |
|---|---|---|
| `AG_SHOWING_TOOLS` | H2 | 5 tool definitions, strict schemas |
| `agShowingsTool(env, user, name, input, cards)` | H3 | `undefined` for any other tool name |
| `agShowingsApi(request, env, user, path, url)` | H4 | `/api/showings`, `/today`, `/listings` (GET); `/listings`, `/listings/<id>` (`seller_restart_confirmed` needed after a seller opt-out), `/listings/<id>/off`, `/listings/<id>/delete` (deletes its showing data), `/ignore` (also deletes it), `/agents/optin` (Undo), `/agents/erase` (per-person erase), `/record`, `/shadow` (owner), `/report/preview` (`include_today`), `/<id>/feedback`, `/<id>/recipient` (POST). Every id is checked against the signed-in user. |
| `agShowUnsubscribe(request, env, url)` | H5 | GET: confirm page with a button; POST: turns one listing's report off and leaves a Today line |
| `agShowReworkCheck(env, user, approvalId, body)` / `agShowReworkSent(env, user, approvalId)` | H13c | before the send: `{ok, body}` or `{error}` (original already sent); after: original dismissed, showing or report moved on |
| `agShowTakeMail(env, tenant, user, fresh, out)` | H6 | returns the non-ShowingTime messages |
| `agShowJobs(env, tenant, user, local, opts)` | H7 | `{drafted, reminders, reports, retried, released, deferred, skipped, errors, model_calls, refused}`; `opts.now_override` honoured for the journey account only |
| `agShowApprovalSent(env, approvalRow)` | H8 | bookkeeping only; never sends |
| `agShowApprovalDismissed(env, approvalRow)` | H9 | marks the showing or report skipped |
| `agShowTodayData(env, user, local)` | H11 | `{showings, feedback_in}` |
| `agShowExportRows(env, user)` / `agShowDeleteUserData(env, userId)` | H13 | five tables |
| `agShowEnsureTables(env)` | every entry point above calls it itself | additive D1 schema; also calls `agEnsureTables` first |

## What is NOT a hook (waits on other chats; no change from us)
- **Chat 1.** It owns the real feed and the document cap; these replace the mocks behind `agShowFeedSections` and need no other edit:
  - Implement the feed provider: `subject(listing)`, `competing(listing, window)`, `sales(listing, window)` on top of the sold-date fix and the subject/radius helpers.
  - Add `"seller_report"` to `AG_DOC_KINDS`. `agShowDocKind()` switches to that kind on its own.
  - Exclude seller reports from `agDocCapOk`.
- **Chat 4.** Builds `GET /api/nrg-agent/market-update` on OIH (Roozbeh deploys). `agShowMarket` already calls it through the library bridge and returns `null` until it exists.
- **Shared mail path, owner undecided.** `agMailSend` takes only one `to`, so a report draft goes to the first seller. Co-sellers are listed in the draft's context line. "Copy me" and co-sellers need a `cc` option in `agMailSend`.
- **NRG AI block owner (`worker.js` l.~16705, outside B0).** An optional `opts.format` pass-through in `callClaudeModel` would give true structured outputs. Today the schema is enforced in code (`agShowSchemaClean` plus the verifier).
- **`lint_routes.py`.** No change needed: it only checks the client-portal block.

## Feed provider (plan step 7, 2026-11-24): no hook needed
The weekly report's nearby listings and sales now come from the tenant's own SimplyRETS connection by default (`agShowFeedDefault` behind `agShowFeedSections`). It calls chat 1's helpers in `b0_agent_app.js` read-only, each checked with `typeof`: `agFeedConn`, `agFeedLookup` (the subject by MLS® number or address), `agFeedCollect` (two searches: `status=Active` listed in the report week, `status=Closed` reported in the 30 days to its end), `agFeedPasses` (the subject's type), `agListingSimple`, `agSaleDate` (sale date, never the closing date), `agListedDate`, `agFeedStatusKey`, `agKm`, `agBoxAround`, `agFeedPreset`. Same MLS® district (else 2 km), same type, list price within 15 % either side; sales are firm only (Closed, leases out), nearest first, and keep only address, MLS®, prices, date and days on market. **QA final pass (B3–B5):** the subject is read ONLY by an exact MLS® number match (`listingId` equal to the listing's MLS® number). An address match is used only to place the comparison search, never to stop, write or print anything about the subject. With no MLS® number the draft carries `feed_no_mls` and Today asks for it. The price the agent entered is never overwritten: the feed's price goes to the new `feed_price` column and is shown beside hers (with a Today line). `feed_status` and `feed_checked_at` are new additive columns; any status change on an exact match is a Today line, and an exact sold record stops the report. Model-written text is refused if it uses conditional, pending, under-contract or firm-sale wording. Missing helpers or no feed connection give `pending_chat1`, a feed error gives `feed_error`; neither stops a report. **Hard rule (Rome):** no conditional-sales or pending count or label from this feed anywhere a seller sees, and a feed "Pending" on the subject is not a status change. About 4 to 8 feed calls per report (budget 10).

