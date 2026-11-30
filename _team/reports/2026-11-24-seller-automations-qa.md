# Seller automations: independent QA (b0_showings.js, harness, hooks)

_QA, 2026-11-24. Read-only review. Nothing in the product code was changed, nothing was deployed, and no live model, Graph or email call was made. Every probe ran on an in-memory SQLite stand-in with `fetch` mocked. Scratch files are in `/private/tmp/claude-501/-Users-roozbeh-NRGTech-Website-Code-Claude/8be6abe4-22de-47d1-a808-26c599cfbdd2/scratchpad/qa/`._

## Verdict: fix first

The module is careful in the places it was asked to be careful. It contains no send path. Auto-send is locked off in code, every draft is `kind = 'email'`, all state lives in D1, and the claim/release logic holds when cron runs overlap. All 15 hook anchors exist exactly once. With every hook applied, a scratch build passes `node --check` and the ESLint gate.

Two blockers stop the "apply hooks" step as the hooks are written today:
- one cross-tenant data leak;
- a journey step that fails every deploy made between 21:00 and 08:00 Toronto.

**Counts: 2 blockers, 17 should-fix, 12 nits.**

---

## Blockers

### B1. Cross-tenant IDOR: `client_id` on the listings API is not checked against the user
**Where:** `src/b0_showings.js:387`. `agShowListingSave` uses `input.client_id` as given. It is reached from `POST /api/showings/listings` and `POST /api/showings/listings/<id>` (`:1168`, `:1174`).

**Scenario:**
1. A user in tenant B posts `{address, client_id: <an id from tenant A>}`.
2. The listing row stores tenant A's client id.
3. The next report draft carries `client_id` (`:939`), and so does the stored PDF row (`:934`).
4. The core's `agApprovalList` does `LEFT JOIN ag_clients c ON c.id = a.client_id` with no user filter (`b0_agent_app.js:1104`), so tenant B sees tenant A's client name.

Client ids are sequential, so tenant B can enumerate them.

**Evidence** (`probe_state.mjs`, section F):
```
F1 tenant B saves a listing with tenant A's client_id ->   [200,1]
F2 tenant B's approvals list shows client name ->          ["Secret Seller Of Tenant A"]
F3 tenant B's document row client_id ->                    [1]
```
**Fix:** resolve `client_id` with `SELECT id FROM ag_clients WHERE id = ? AND user_id = ?` and drop it when no row comes back.

### B2. Journey step H15 fails at night, so `deploy_worker.sh` would fail or roll back any deploy made 21:00–08:00 Toronto
**Where:** `showings_hooks.md` H15, steps 1–2, together with `b0_showings.js:164` and `:1007`.

**Scenario:**
1. Step 1 records a showing that started 3 h ago. The note is already overdue, so its due time becomes `agShowQuietRoll(now)`, which is the next 08:00.
2. Step 2 runs `/api/cron/run`. That run is inside quiet hours, so it drafts nothing.
3. "Expect exactly one ag_approvals row" fails.

**Evidence** (`probe_more.mjs`, section O, clock 21:30 EST):
```
O1 feedback_state / due after record_showing 3 h ago   ["due","2026-11-25T13:00:00.000Z"]
O2 drafts made by the cron run right after (step 2 expects exactly 1)   0
```
**Fix:** make the step independent of the clock. For example, outside quiet hours expect one draft; inside them, expect `feedback_due_at` to be the next 08:00 Toronto and no draft.

---

## Should-fix (ranked by user impact)

### S1. Any later email from a showing agent is stored as "feedback" and quoted to the seller (out-of-office replies included)
**Where:** `:594–606`. Every message from an agent whose note was sent matches up to their 5 most recent showings. There is no check on conversation, time or auto-reply. The preview is saved as `feedback_text`, and that text is quoted verbatim in the seller's report (`:871`). It also cancels the reminder.

**Evidence** (`probe_state.mjs`, section K):
```
K1 {"feedback_text":"I am out of the office until Monday Dec 7 ... call my assistant at 613-555-0177.","feedback_source":"reply","reminder_state":"skipped"}
K2 Wed 25 Nov, 2:00 pm — Olive Away: "I am out of the office until Monday Dec 7 ... 613-555-0177."
K3 unrelated email 10 weeks later stored as that showing's feedback {"feedback_text":"Hi, do you have anything in Barrhaven under 600k for a client of mine?", ...}
```
**Fix:**
- Match on `conversationId` (or a "Re: Your thoughts on <address>" subject) inside a window, say 14 days.
- Skip auto-replies: "Automatic reply" or "Out of office" subjects, or the `X-Auto-Response-Suppress` / `auto-submitted` headers.
- Never let an unverified reply skip the reminder.

### S2. Report emails can exceed `agMailSend`'s 8,000-character clip, which cuts the unsubscribe and identification sentence (CASL)
**Where:** the body is built at `:875–898` with no length cap, and the footer comes last. `agMailSend` truncates with `agClip(input.body, 8000)` (`b0_agent_app.js:1878`). "Edit in chat" goes through `draft_message`, which clips at 4,000 (`b0_agent_app.js:2629`).

**Evidence** (section I: 7 showings with long feedback, 20 competing listings and 20 sales; the feed caps each list at 20):
```
I1 body length / position of the unsubscribe sentence   [12027,11854]
I2 unsubscribe sentence survives agClip(body, 8000)?     false
I3 survives draft_message's agClip(body, 4000)?          false
```
**Fix:** cap the email body. Put the full lists in the PDF only, clip each feedback quote, and assert the footer is present before inserting the approval.

### S3. The unsubscribe link is empty for listings first marked "Not mine"
**Where:** `/api/showings/ignore` inserts the row with no `unsub_token` (`:1180`). The switch-on UPDATE path never sets one (`:401–404`), and the email prints `...?t=` (`:929`).

**Evidence** (section G):
```
G1 unsub_token after ignore -> switch on   null
G2 link printed in the seller email        use this link: https://app.nrgtech.ca/api/showings/unsubscribe?t=.
G3 what the seller sees                    This link no longer works. To stop the weekly reports, reply "stop reports" ...
```
**Fix:** use `unsub_token = COALESCE(unsub_token, ?)` on update, and add a unique index on `unsub_token`.

### S4. A seller's opt-out is not enforced afterwards
**Where:**
- `send_seller_report_now` checks only `status === 'ignored'` (`:1133`), so it drafts to a seller who has unsubscribed.
- One app POST sets `report_mode` back to `draft` with no warning. The opt-out survives only as text in `consent_note` (`:403`).

**Evidence** (section H):
```
H1 report_mode after the seller's unsubscribe   off
H2 send_seller_report_now result + draft        [true,null,{"to_addr":"qa-probe-seller3@nrgtech.ca","status":"waiting","lead_source":"seller_report"}]
H3 app re-enables reports with one POST (no warning)   [200,"draft"]
```
**Fix:** add an `opted_out_at` / `opt_out_by` column. Refuse drafts while it is set, and require an explicit "the seller asked to restart" confirmation to clear it.

### S5. The unsubscribe acts on a GET, so link scanners can unsubscribe sellers silently
**Where:** `:1211–1219`. Microsoft Defender Safe Links, Mimecast and similar services fetch the links in a message. A single GET turns the report off.

**Fix:** have the GET show a confirm page with a POST button, and do the update on the POST. Optionally add `List-Unsubscribe-Post`.

### S6. Opt-outs are silent, and the matchers have real false positives and false negatives
**Where:** `:39–45`, `:96–107`. An opt-out writes only `agLog` (`:598`, `:612`). Narges gets no task and no push.

**Evidence** (`probe_pure.mjs`, section D, plus section N):
```
agent FP: "My clients said no thanks, the yard is too small."  true   (permanent opt-out)
agent FP: "No feedback really, they went with a bigger place." true
agent FP: "Sorry, no feedback. Clients bought elsewhere."      true
agent FN: "Stop emailing me." / "Please remove me from your list." / "Take me off your mailing list" / "Do not contact me again"   all false
seller FP: "Can you stop sending showing requests after 8 pm?" true   (weekly report switched off)
seller FP: "How do I unsubscribe from the Realtor.ca alerts you set up?" true
seller FN: "We don't need the weekly reports anymore." / "Please stop emailing us the reports" / "No more reports please, they stress me out"   all false
N1 tasks/pushes created by opt-outs   []
```
**Fix:**
- Every opt-out creates a Today line ("Alex Example asked for no more feedback notes. Undo?"). That surfaces false positives right away.
- Widen the negative phrases ("stop emailing", "remove me", "take me off", "don't contact").
- For the seller side, require that the reply is in a report thread.

### S7. `appointment_ref` is verified by substring only, so different showings get merged
**Where:** `:341` (`agShowInText`) and `:475` (matching by ref with no check on time or agent).

**Scenario:** the model puts the MLS® number (or "1") into `appointment_ref`. The second showing then matches the first. It is never created and never gets a note.

**Evidence** (`probe_pure.mjs` A4/A5 and `probe_more.mjs` section P):
```
A4 appointment_ref '1' kept?                    "1"
A5 appointment_ref = the MLS number kept?       "X9000001"
P1 showing rows for 41 Fixture Lane   [{"id":2,"start_at":"2026-11-26T19:00:00.000Z","agent_name":"Alex Example",...,"appointment_ref":"X9000001"}]
P2 mail rows   [{"mail_id":"QA-REF-1","status":"parsed","showing_id":2},{"mail_id":"QA-REF-2","status":"parsed","showing_id":2}]
```
The second email (Blair Second, Fri 27 Nov 16:00) was filed as "parsed" against Alex's showing.

**Fix:**
- Require a ref of at least 6 characters, bounded by word boundaries, and different from the MLS number.
- On a match by ref for a `confirmed` event, also require the same address.
- When the time differs, treat it as a reschedule.

### S8. The time verifier checks the clock time and the date separately, ignores the year, and "2:00 pm" matches inside "12:00 pm"
**Where:** `:310–318`.

**Evidence** (`probe_pure.mjs`):
```
A6 wrong YEAR 2027 kept?                                         ["2027-11-26T14:00",false]
A7 email says 12:00 PM, model says 14:00 -> kept?                 ["2026-11-26T14:00","2026-11-26T14:30"]
A8 showing 3:00 PM, request time 2:00 PM printed elsewhere -> kept? "2026-11-26T14:00"
```
**Fix:**
- Anchor the hour with `(^|[^0-9])`.
- Require the date and the time inside one window, the same line or within ~80 characters.
- Check the year against the email's received date (±1).

### S9. Seller contacts and invented phone numbers pass the verifier; the "no seller phone numbers stored" rule is only as good as the model
**Where:**
- `:338`: the phone is checked against all of the email's digits joined with no separators.
- `:339`: the name only has to be printed somewhere in the email.

**Evidence** (fixture 01, which prints "Owner: Seller Placeholder · (613) 555-0150"):
```
A1 seller's phone (Owner line) as agent phone kept?   "6135550150"
A2 seller's name (Owner line) as agent name kept?     "Seller Placeholder"
A3 invented phone '6620016135' (spans two printed numbers) kept?   "6620016135"
```
**Fix:**
- Check the phone against the separate number tokens and the `tel:` links.
- Reject values printed in a block labelled "Owner", "Seller", "Occupant" or "Listing Contacts".

### S10. A budget deferral uses up the retry budget, so a heavy chat day loses ShowingTime emails for good
**Where:** `:551`, `:560`. A refusal counts as a try, and after 3 tries (about 15 minutes) the email is marked `failed`.

**Evidence** (`probe_budget.mjs`):
```
Q0 after the sync         {"status":"pending","tries":1,"note":"deferred: budget"}
Q cron 15:10Z             {"status":"pending","tries":2,"note":"deferred: budget"}
Q cron 15:15Z             {"status":"failed","tries":3,"note":"deferred: budget"}
Q-end parse calls / showing rows / task   [0,0,["Check this ShowingTime email: \"\""]]
```
**Fix:** a budget deferral should not increment `tries`. Retry after 00:00 UTC.

### S11. Narrative guard: a price recommendation and spelled-out figures get through
**Where:** `:821–842`. Only digits are checked, and price advice is checked only by the prompt.

**Evidence:**
```
C1 "I recommend we reduce the price to $655,000 now."                  []   (passes)
C2 "selling for about seven hundred and forty thousand dollars"        []   (passes)
C3 "We received 3 offers this week and 2 of them were over asking."    []   (passes)
```
**Fix:**
- Ban price-advice patterns (reduce|lower|drop|price (to|at)|recommend .* \$) in `agent_note` and `next_step`.
- Reject spelled-out number words (hundred|thousand|million and the units).

### S12. `needs_email` survives a reschedule, and adding the email drafts the note before the showing has happened
**Where:**
- `:508`: the reschedule keeps `needs_email`.
- `:1202`: the recipient route sets the due time to now, whatever `start_at` is.

**Evidence** (section M):
```
M1 state after the 2 h mark without an email   needs_email
M2 on Wed 2 Dec a draft exists for the Sat 5 Dec showing ->  Thank you for showing 7 Moved Mews at 1:00 pm on Saturday 5 December. ...
```
**Fix:**
- On reschedule, reset `needs_email` to `none`.
- In the recipient route, set the due time to `agShowFeedbackDue(...)`, not now.

### S13. H13 is incomplete: "Edit in chat" loses the link back to the showing or report, and allows a double send
**Where:** in the core, a rework creates a chat `draft` card through `draft_message` (`b0_agent_app.js:2620–2640`). That card has no `ref_kind`/`ref_id`, clips the body at 4,000, and leaves the original approval waiting.

**Effect:** the reworked feedback note never marks the showing `sent`, so there is no reminder and no reply matching. The original stays on Today and can be sent as well.

**Fix:** when the rework card is sent, dismiss the original approval and carry `ref_kind`/`ref_id` across. Raise the 4,000 limit for reports.

### S14. H1 misses `scripts/module_drift.py`
**Where:** `module_drift.py` has `MODULES = ["b0_deals", "b0_agent_app", ...]`, with the comment "Same order as scripts/patch_b0_agent.py; keep the two lists in step". After H1, the drift check slices the live B0 block wrongly: b0_showings ends up counted as part of b0_deals.

**Fix:** add `"b0_showings"` after `"b0_deals"` in the same change as H1.

### S15. A plan promise is not implemented: "Showing data is deleted with the listing" (plan §11)
**Where:**
- `/listings/<id>/off` (`:1173`) only sets the modes to off.
- An `ended` listing keeps everything.
- The only `DELETE FROM ag_showings` is the whole-account delete (`:1092–1095`).
- `ag_showing_agents` (other agents' names, emails and phones) has no retention and no per-person erase.

### S16. The pending-mail retry has no claim, so overlapping runs parse the same email twice
**Where:** `:1001–1003`. With `opts.retry` set, the `INSERT OR IGNORE` claim is skipped.

**Evidence** (section L):
```
L1 retried counts / parse calls   [1,1,2]
```
There was one row in this run (`L2`). The window between the match SELECT and the INSERT (`:476–483`) can still produce a duplicate showing when the email has no appointment number, but I did not reproduce that; it is a suspicion, not a confirmed defect.

**Fix:** claim the row first, for example `UPDATE ag_showing_mail SET status = 'retrying' WHERE mail_id = ? AND status = 'pending'`.

### S17. Exceptions outside `fail()` lose the email silently
**Where:** in `agShowHandleMail`, exceptions from `agShowTenantFlags`, from `agShowBudgetOk` (`:270`, outside the try), from `agShowApplyEvent` or from the D1 updates (`:566–569`) reach the catch in `agShowTakeMail` (`:581`), which only logs. The mail row stays `new` with no task. The retry picks up only `pending` rows, and `ag_mail` already says `done`, so the email is never seen again.

**Fix:** wrap the body and call `fail("pending", ...)` on any exception.

Related: `send_seller_report_now` does not respect a row the weekly cron has `claimed` (`:1141–1147`), so the two can draft the report twice.

---

## Nits
1. **H2 is not guarded.** Removing the module while H2 stays in breaks the Worker. ESLint on `worker.h2only.js`: `'AG_SHOWING_TOOLS' is not defined. [Error/no-undef]`. Use `typeof AG_SHOWING_TOOLS !== "undefined" ? AG_SHOWING_TOOLS : []`.
2. **H15 step 3 is wrong about the model call.** It says the dry preview makes "no Sonnet call", but the narrative is built before the `dry` return (`:927` vs `:932`). Evidence: `J1 POST /report/preview {dry:true}: status, Sonnet calls made   [200,1]`. That is about US$0.01 per deploy, and the gate then depends on Sonnet being available.
3. **Out-of-date pass count.** The hooks doc says the harness "must still pass 107/107"; it is 120 today.
4. **Empty subject in a task title.** Retried mail is passed with `subject: ""` (`:1003`), so the task reads `Check this ShowingTime email: ""` (seen in Q-end).
5. **The Monday push never fires.** Reports are drafted from 06:00, which is inside quiet hours, so the "ready to preview" push is suppressed (`:985`) and never sent later.
6. **"today" / "yesterday" go stale.** The F1 and reminder text uses words relative to when it was drafted (`:666`, `:698`). A draft tapped the next day says the wrong day.
7. **A silent DST fallback.** `agShowOffsetMin` falls back to `-300` with no log (`:115–117`). If `longOffset` is ever unsupported, every EDT time is off by 1 h without anyone noticing. Log it once.
8. **Own-address check uses the login email only.** `ownEmails` is just `user.email`. When the login differs from the mailbox (`conn.account`), Narges's own printed address can become the "agent" address. Evidence: `A10 ... "showings-owner@nrgtech.ca"`. Pass `conn.account` from H6.
9. **The gate is sender-only and has no DMARC check.** A spoofed "showingtime.com" email can create a showing and a note draft to an address the attacker chooses. Narges still has to tap, but consider requiring `dmarc=pass` in `internetMessageHeaders`.
10. **One bad mailto link fails the whole email.** `decodeURIComponent` on a malformed mailto throws (`:230`). Hex entities (`&#x..;`) are not decoded.
11. **Recipient handling for reports.**
    - A report for a client with `consent_type = 'none'`, or with no email, is drafted with `to_addr = null` and no explanation on the card.
    - There is no way to add a recipient to a report draft.
    - `/recipient`'s `to_addr IS NULL` update is dead code, because note approvals always have a recipient.
12. **Unindexed lookup on a public route.** `unsub_token` has no index, so the public route scans the whole table, and every cold call runs the ~15-statement ensure step.

---

## Harness: checks that would pass even if the behaviour were broken
`node scripts/test_showings_local.mjs` → **120/120 passed** (output below). These checks are weaker than their names:

| # | Check | Why it can pass when the behaviour is broken |
|---|---|---|
| 45 | "late email: drafted on the same tick, model opener passed the guards" | The mock's "good" opener (harness l.70) is the same text as the module's fallback template (`b0_showings.js:678`). The check passes whether the guard accepts or rejects. It should assert `used === "model"`. |
| 33 | F1 copy check | Same reason: it never checks whether the model sentence or the template was used. |
| 117 | "never sends: every 'sent' row is one the harness marked..." | `/^2026-1[12]-/` matches today's real clock (2026-11-24), so a real `agNow()` send would pass too. Only the `auto = 1` half has any force. |
| 111 | "a bad token changes nothing" | The bad token is `zz`, which the regex rejects before any DB access. Nothing is asserted about state afterwards, and a well-formed but unknown token is never tried. |
| 54 | "parsed_json holds extracted fields only (no ... seller contacts)" | The mock model never returns seller data, so this cannot fail. A1/A2 show the verifier would keep seller data if the model did. |
| 18 | "extraction: verified output equals expected JSON" | It tests the verifier on hand-written model outputs, not extraction. The live eval has not run (`evals/.../results.md`: "the live model run has NOT happened yet"). It also compares only the *count* of feedback answers. |
| 34 | "Haiku 5.5, thinking disabled, effort low" | `effort` is not asserted. |
| 70–72 | opt-out corpus | 16 hand-picked phrases. The FP/FN list in S6 is missing. |

The harness does not exercise the hooks against the real core: sends are simulated with SQL (`simulateSent`), so the H8 and H9 code paths are not run. I compiled and linted them instead (below).

## Hooks review (`showings_hooks.md` against today's `b0_agent_app.js`, 3,135 lines)
- **Anchors:** all 15 anchors exist exactly once. The actual line numbers have drifted +3 to +6 from the doc (for example H2 at 2468, H6 at 1834–1835, H8 at 1112/1117, H9 at 1126).
- **Compiles and lints:** with H1–H13 applied to a scratch copy of `src/worker.js`, `node --check` and the ESLint gate both pass, and the TDZ order holds (module before `b0_agent_app`).
- **Existing behaviour:**
  - Approvals: H8 passes `attach` only when it is set and calls back after the send succeeds; that is fine.
  - The lead autopilot sends only its own new approval (`b0_agent_app.js:1071`), so it cannot pick up a module draft.
  - Mail sync: H6 runs before triage and catches its own errors.
  - Cron: H7 sits after the mail sync. It adds per-user D1 reads every 5 minutes for every user, including users with no listings. That is acceptable but not free.
- **Guarded against removal:** every hook is guarded except H2 (nit 1). H1 needs `module_drift.py` updated as well (S14). H15 needs the night-time fix (B2).

## Commands run and output
```
$ node nrg-ai/scripts/test_showings_local.mjs
... (120 rows, all PASS)
120/120 passed · model calls: parse 14, note 7, report 8 · Graph body fetches 15 · sendMail 0

$ anchor count loop over b0_agent_app.js (grep -cF)
].concat(AG_DEAL_TOOLS); | count=1 lines=2468   ...   const AG_JOB_MODEL = { | count=1 lines=2051   (all 17 anchor strings: count=1)

$ (scratch) splice b0_showings.js before b0_agent_app.js in a copy of worker.js + H2
node --check h1h2: OK
eslint: OK
--- module removed, H2 left in:
worker.h2only.js:8020:25: 'AG_SHOWING_TOOLS' is not defined. [Error/no-undef]

$ (scratch) H3–H13 applied to that copy
H3..H13 anchor count: 1 each; H12 DEALS line ends with '+': True
node --check all hooks: OK
eslint: OK

$ node scratchpad/qa/probe_pure.mjs      (sections A–E, quoted above)
$ node scratchpad/qa/probe_state.mjs     (sections F–N, quoted above; network: sendMail 0, blocked [])
$ node scratchpad/qa/probe_more.mjs      (sections O–P)
$ node scratchpad/qa/probe_budget.mjs    (section Q)
```

## What was out of reach, and why
- **The live model eval** (`run_eval.mjs --live`): no live model calls were allowed. Its own `results.md` says no live run has happened yet, so the prompts have not been tried against real Haiku 5.5 or Sonnet 5.5.
- **`run_eval.mjs --dry`:** it writes its results file into the repo folder, and I was limited to read-only.
- **Real ShowingTime samples:** none exist yet.
- **D1 concurrency:** tested only with the in-memory shim, so the timing of real D1 races is unproven (S16).
- **`longOffset` support in the Workers runtime:** not tested (nit 7).

## Cleanup
No records were created outside the in-memory scratch databases, which disappear when each probe exits. Nothing needs cleaning up in D1, KV, R2, Outlook or Anthropic. The scratch files (`worker.h1h2.js`, `worker.h2only.js`, `worker.allhooks.js` and the `probe_*.mjs` scripts) are in the scratchpad `qa/` folder only.

---

## Re-verification (QA, 2026-11-24, after Tech's fixes)

I re-checked Tech's claims with fresh probes. Nothing was changed in the product code and nothing was deployed. The new probes are `reverify.mjs`, `reverify2.mjs` and `reverify3.mjs` in the scratchpad `qa/` folder; the original four probes were also re-run against the new build. All of it ran on the in-memory stand-in with `fetch` mocked: `sendMail 0`, no blocked network calls.

**Harness:** `node nrg-ai/scripts/test_showings_local.mjs` → `168/168 passed · model calls: parse 28, note 15, report 9 · Graph body fetches 31 · sendMail 0`. I looked at `mutants/mutants_result.txt`: each mutant makes its rewritten check fail (for example M8, "feedback answers truncated", fails check 18).

### Status per item
| Item | Status | Evidence |
|---|---|---|
| **B1** cross-tenant ids | **Closed** | Tenant B posting tenant A's `client_id` gets 400, including the id padded as a string; a foreign `deal_id` and a foreign `client_id` on update also get 400. Tenant B on tenant A's listing or showing ids gets 404 on preview, update, `/off`, `/delete`, `/feedback` and `/recipient`. `/agents/erase` and `/agents/optin` return 200 but act only on B's own rows, and A's rows stay intact. No B rows carry a foreign `client_id`. H10 also hardens the core join. |
| **B2** night-time journey | **Closed** | At 21:30 EST, with `now_override = feedback_due_at`, the journey account drafts 1 and tenant A drafts 0. Every refusal is logged as `showings_now_refused`: the non-journey user, +4 days, −3 days, `"tomorrow"`, and a mixed-case copy of the journey email. |
| **H7/H16 reachable by others?** | **No** | Three checks guard the override: the core `/api/cron/run` route only answers `journey-test@nrgtech.ca` (`b0_agent_app.js:3106`); the module re-checks that email; and the override must be within ±48 h of the real clock. The scheduled cron calls `agRunJobs(env, {})`, and no other core code sets `showings_now`. `ag_users.email` is UNIQUE. The H16 anchor exists once. |
| **S1** replies as feedback | **Partly open** | Fixed: unrelated mail, mail older than 14 days, "out of the office / limited access" replies, and replies outside the note's thread. Still quoted to the seller as feedback, and still stopping the reminder: (1) "Thanks for your note. I'm at a conference until December 7 …"; (2) "Merci … Je suis absente du bureau …"; (3) "Our office is closed for the holidays …"; (4) "Please send me the seller's disclosure and the survey …". The auto-reply header check is never used in practice, because `agMailSync` selects no `internetMessageHeaders` and H6 doesn't add them. |
| **S2** email cap | **Closed** | Extreme inputs (25 showings, 1,100-character feedback, 200-character tenant name and brokerage, a 100-character address, 20+20 feed rows) give a 3,882-character body, at most 3,900, with the unsubscribe sentence last and a full 32-hex token. |
| **S4** opt-out enforced | **Closed, with one new gap** | After the POST unsubscribe: `send_seller_report_now` is refused, the weekly cron drafts nothing, and re-enabling is refused by `/listings/<id>`, by `/listings` by address, by the tool, and by `seller_restart_confirmed: "true"` sent as a string (400). **New gap (N1 below).** |
| **S5** GET unsubscribe | **Closed** | GET and HEAD show the confirm form and change nothing. A cross-origin POST changes nothing. A same-origin POST sets `report_mode off` and `opted_out_at`, and leaves a Today line: "Your seller asked to stop the weekly reports for 3 Unsub Road. They're off." |
| **S7** appointment ref | **Partly open** | Rejected: "1", the MLS® number, the agent's phone, a date token. Still accepted by `agShowRefOk`: postal code `K2A 0A1` and price `699,900`. End to end, two showings at 41 Fixture Lane with ref `K2A 0A1` produce one row: Alex's Thursday 14:00 showing is "rescheduled" to Blair's Friday 16:00 slot, keeps Alex's name, and Blair's showing is lost. |
| **S8** time verifier | **Partly open** | Fixed: the wrong year, "2:00" read inside "12:00", and a time printed elsewhere. Still open: a `Requested 11:00 AM` line between the date and the time makes the verifier **keep the wrong 11:00 and reject the true 14:00**. A start/previous swap in a reschedule is kept on both sides. 24-hour and ISO layouts are accepted correctly. "2 PM" without minutes is rejected (safe; it goes to review). |
| **S9** seller contacts | **Partly open** | Fixed: the Owner line and its phone, name and email, and a homeowner's phone under "Showing Instructions". Still kept: the homeowner's **name** "Jane Doe" from a "Showing Instructions" block, and the seller's phone under a plain "Contacts" heading. The label list `AG_SHOW_SELLER_LABEL_RE` (`b0_showings.js:357`) is narrow. |
| **S10** budget deferral | **Closed** | 6 cron runs over the cap leave the email `pending` with tries 0. On the next UTC day it is `parsed` with tries 1. |
| Nit 8 (own address) | Open | A10 still returns `showings-owner@nrgtech.ca` when the login email differs from the mailbox address. |

### New findings
- **N1 (should-fix). A seller's fresh email asking to stop is ignored.** A new message (not a reply to a report) from the seller, "Hi, please stop the weekly reports, we have what we need.", leaves `report_mode` at `draft` and creates no Today line. The S6 fix now requires the report thread (`b0_showings.js:~797`). That removes the false positives, but drops a real request. Fix: when the sender is a listing's seller and the matcher hits outside a report thread, leave a "Did they ask to stop the reports?" Today line instead of doing nothing.
- **N2 (nit). The model can set the restart flag.** `set_seller_updates` exposes `seller_asked_to_restart` to the model. A `reply_rule` asks it to check with the agent first, but code does not enforce that.

### Release opinion: "apply hooks after chat 1 ships"
**Ship, with conditions.**
- Both blockers are closed, the clock override is reachable only by the journey account, and the unsubscribe, cap and budget paths hold.
- What remains sits in parsing ShowingTime mail (S7, S8, S9) and in reply handling (S1, N1). Shadow mode is on by default per tenant, so parsed mail drafts nothing until the owner turns shadow off.
- Before turning shadow off for any tenant: fix S7 (reject postal-code and price-shaped refs, and never turn a by-ref match with a different agent into a reschedule), and add N1's Today line.
- Before the first seller report goes out: close the S1 phrasing gaps. Either request `internetMessageHeaders` in the H6 select, or route an unsure reply to a "Check this reply" card instead of quoting it.

---

## Final pass (QA, 2026-11-24): S1/S7/S8/S9 fresh inputs, the F2 feed provider, the conditional rule, regressions

Read-only, as before. New probes: `final_pure.mjs` and `final_feed.mjs` in the scratchpad `qa/` folder. The feed probe drives the **real** chat-1 helpers from the build against a mocked SimplyRETS. No real network calls were made and `sendMail` stayed at 0.

**Harness:** `183/183 passed · model calls: parse 33, note 15, reply 9, report 12 · Graph body fetches 54 · sendMail 0`.

### New blockers (step 7 feed provider: the subject refresh is matched by address and ignores the unit)
`agShowFeedDefault` (`b0_showings.js:1170–1176`) looks the subject up with `agFeedLookup(conn, listing.mls || listing.address)`. Without an MLS® number, chat 1's lookup matches on street number and street name only. `agStreetKey` drops the unit, and nothing checks the status date. The provider then trusts the first hit for three things:
- the stop decision;
- writing `list_price` onto the listing;
- `mls = COALESCE(mls, …)`.

| Case (no MLS® number on the listing) | Result |
|---|---|
| **B3.** 12 Elm Street was switched on today; the feed only has its **2023** sale | `stopped: true`. After the Monday cron the listing is `status: "ended"` and the task reads "12 Elm Street is no longer active, so its weekly reports have stopped." |
| **B4.** Condo 1203-100 Main Street is Active; unit 501 in the same building sold last week | `stopped: true`: 1203's reports stop because 501 sold |
| **B5.** Condo 1204-100 Main Street is not in the feed; unit 501 is Active at $399,000 | The listing gets **`mls: "X2000002"` (unit 501) and `list_price: 399000`**. The seller's email says "listed at $399,000" against a real $455,000, and the wrong MLS® number is pinned for every later week |
| Control: MLS® number given (relisted 7 Oak Avenue, old MLS® Closed) | not stopped (correct) |

**Fix:**
1. Refresh or stop only on a lookup by MLS® number. When the listing has none, match by address but **never** write `mls`/`list_price` from that match and never stop on it; leave a "Is this your listing? MLS® X…" Today line instead.
2. Additionally, stop only when the sale date is after `listed_at` and inside the last 30 days, and compare units: chat 1's `agStreetKey` drops them, so check the unit in this module.

### Feed helper call shapes (read against today's `b0_agent_app.js`)
All 11 calls match their current signatures:
- `agFeedConn(env, tenant)`
- `agFeedLookup(conn, text, {budget})`
- `agFeedCollect(creds, {passes, box, query, test, min_price, max_price, sort, budget, pages, statuses, since, when, stopBefore})`
- `agFeedPasses(word)`
- `agListingSimple(raw, meta)`: it returns `status`, `dom`, `cls`, `subtype` and `type`, which the module uses
- `agSaleDate(raw)` and `agListedDate(raw)`, also passed as `when`
- `agFeedStatusKey(status)`
- `agKm(lat1, lng1, lat2, lng2)`
- `agBoxAround(lat, lng, km)`
- `agFeedPreset(meta)`

Every helper is `typeof`-guarded. Two nits:
- **Truncated results go unreported.** `truncated` is returned (`:1194`) but never reaches the warnings, so a page-budget cut is reported to the seller as "none sold". Townhouse searches have two passes, so act + sold + lookup can exceed the shared budget of 10.
- **Every match costs SimplyRETS calls each week.** The subject lookup asks for every status, so each listing lookup spends ≥1–2 calls a week.

### The conditional rule
- **Feed path: holds.** In the probe the subject is Pending and the feed has a Pending row and a Closed row with statusText "Sold Conditional". Result: the report is not stopped, the conditional sale is excluded from sales, and the email, `facts_text`, the sales/competing rows and the PDF spec contain **no** "conditional/pending/under contract". Outside the subject lookup, no feed call asks for Pending or ActiveUnderContract.
- **Narrative: open (should-fix, before any report leaves drafts).** `agShowReportGuard` does not reject these words. All four of these pass with `[]`:
  - "No homes nearby went conditional this week …"
  - "There were no pending sales near you this week."
  - "One nearby home is now under contract …"
  - the same words in `feedback_summary`

  That is exactly the "never say there were 0 conditional sales" case in `AG_FEED_PENDING_RULE`. **Fix:** ban `/conditional|pending|under contract|sold conditional/i` in `agent_note` and `next_step`. In `feedback_summary`, allow those words only when they appear in a feedback quote.

### S1, S7, S8, S9 with fresh inputs
| Item | Status | Fresh evidence |
|---|---|---|
| **S1** | **Closed for away messages and requests; one residual** | End to end: "at a conference", French away, "office closed" → no quote, reminder still due. Requests → no quote. With a mis-reading model, `agShowReplyDecide` still accepts a **multi-sentence quote carrying third-party details**: "They liked the kitchen. My clients John and Mary Smith just lost their financing, so they can't offer." → quoted. So is "…my clients bought on Main St last night, firm, for 640k." The opinion regex is checked on the whole quote, not on each sentence. Should-fix (low): require every quoted sentence to pass the opinion check, and refuse a quote that contains capitalised name pairs. |
| **S7** | **Closed** | The ref must be the value next to a label. Postal code (with and without the space), phone with dashes, date, MLS®-shaped values and unlabelled values are refused. One contrived pass: a price written without its comma right after a "Confirmation #" label (`699900`). The postal-code merge scenario from the re-check now gives two separate rows. |
| **S8** | **Partly open** | Closed: "Requested 11:00 AM" (the true time wins), "feedback by 5:00 PM" / "lockbox opens 1:45 PM" (→ ambiguous → review), and the "Previously …" swap. **Open:** `AG_SHOW_TL_OLD_RE` lists "was scheduled for", but that phrase also contains "scheduled", which `AG_SHOW_TL_CONF_RE` matches. Both labels hit, the label comes back null, and the old time counts as an unlabelled one. A reschedule with "New time: Friday, November 27 4:00 PM" and "Was scheduled for Thursday, November 26 2:00 PM" accepts **both** 26th 14:00 and 27th 16:00 as the start, so a swapped extraction moves the showing to its old time. Contrived low residual: a brokerage named "Confirmed … Realty" on the same line as "requested 11:00 AM" labels that time Confirmed. Fix: test OLD before CONF, so a line matching OLD is "old". |
| **S9** | **Closed (low residual)** | The seller's name and phone are refused when the seller is in the CRM. A homeowner's name printed inside the agent section with no heading of its own, and not in the CRM, is still accepted as the agent's name; the phone is refused. An assistant's email inside the agent section can be chosen. Both are low. |

### Regressions
None found. I re-ran `reverify*.mjs`, `probe_budget.mjs` and `probe_more.mjs`:
- B1/B2/S2/S4/S5/S10 give the same results as at re-verification.
- N1 is now closed: a fresh "please stop the weekly reports" email turns reports off and leaves the Today line.
- S9 cases a–d are refused.
- S7e now gives two separate rows.
- `probe_more` section O is the old probe without the override and is expected to show 0.

### Release opinion: hook-and-deploy with shadow mode on
**Not yet.** Shadow mode only gates drafts from ShowingTime mail. Weekly reports and the feed refresh run regardless. B3–B5 would silently end a seller's reports, or put another unit's price and MLS® number into the seller's own email, the first Monday a listing without an MLS® number is switched on.

Fix B3–B5 (the MLS®-only refresh/stop) and the narrative's conditional-words ban, then deploy with shadow mode on. Change S8's "was scheduled for" label order before any tenant leaves shadow. Everything else is ready.

---

## Final pass 2 (QA, 2026-11-24): B3–B5, the conditional wording, S8

Read-only. New probes: `final2_feed.mjs`, which runs the real chat-1 helpers against a mocked SimplyRETS, and `final2_pure.mjs`, both in the scratchpad `qa/` folder. Nothing was sent.

**Harness:** `188/188 passed · model calls: parse 33, note 15, reply 11, report 13 · Graph body fetches 56 · sendMail 0`.

### B3–B5: closed
The subject is refreshed only on an exact MLS® number match, and the listing row's `mls` and `list_price` are never written. In the table, "written" means the probe found the row's `mls` or `list_price` changed.

| Variant | stopped | written | Result |
|---|---|---|---|
| V1 no MLS®, "100 Main Street" (no unit); unit 501 Closed | no | no | `feed_no_mls` warning + "Add the MLS® number" Today line |
| V2 no MLS®, unit 1203; the same unit's 2023 sale | no | no | `feed_no_mls` |
| V3 MLS® X3000014 at 14 Elm; feed has only 12 Elm (X3000012) Closed | no | no | `feed_subject_not_found` |
| V4 MLS® typo X4000002; real X4000001 Closed, same address | no | no | `feed_subject_not_found` |
| V5 MLS® typo near a different sold home | no | no | `feed_subject_not_found` |
| V6 relisted, listing has the new X5000002 (Active $650k); old X5000001 Closed | no | no | "listed at $640,000 (the MLS® feed shows $650,000)" + price Today line |
| V7 relisted, listing still has the old X5100001 (Expired) | no | no | `feed_subject_not_found` |
| V8 exact MLS® number, Closed (control) | **yes** | no | correct |
| V9 exact MLS® number, Pending / "Sold Conditional" | no | no | no conditional word in the email or the PDF spec |
| V10 exact MLS® number, feed $529,900 vs entered $519,900 | no | no | both prices shown + Today line |
| V11 MLS® entered as `x 6300001`, Closed | yes | no | normalised to an exact match (correct) |

Every new warning code has a plain-language label in `AG_SHOW_WARNING_LABELS`.

**Observation (not a defect):** V6 and V10 show the seller both prices, per Rome's design. Narges should know that a seller can see a price mismatch in the draft.

### Conditional wording: closed, three low residuals
- **Refused:** "went conditional", "sold conditionally", "conditions waived", "went unconditional", "sold firm", "Pending sales", "under contract", the French "vendue sous condition" and "conditionnelle", and "conditional" in `feedback_summary`.
- **Still accepted (nit):**
  - "One home nearby is now SC." (board shorthand)
  - "A neighbouring home is sold, subject to financing."
  - "No accepted offers nearby yet."

  The narrative input has no data on any of these, so the model would have to invent them. Suggest adding `\bSC\b|subject to (financing|inspection|sale)|accepted offer`.
- **Overcautious:** a feedback quote that itself says "conditional" (an agent describing their own buyers) makes `feedback_summary` fail the check, so the report falls back to the template. That is safe, but the summary is lost.

### S8: closed
In none of 7 reschedule layouts is a swapped extraction (old time as the start) accepted:
- "was scheduled for", "previously scheduled for", an unlabelled pair, a one-line "from … to …", "originally/now scheduled", a parenthetical "was", and a same-day "was/now".
- The new time is accepted only where it is labelled ("New time:", "Now scheduled:"). Everything else is refused, so the email goes to review.
- Control: a plain confirmation at 14:00 is accepted.

### Release opinion
**Ready for the hook-and-deploy step with shadow mode on.** No blockers remain. The open items are nits: the three conditional-word variants above, and the earlier low residuals in S1, S7 and S9 that are listed under Final pass.

---

## Auto-send review (QA, 2026-11-29)

**Scope:** the feedback-note and 48 h-reminder autopilot in `b0_showings.js`: `agShowAutoGate` :1119, `agShowAutoSend` :1145, `agShowSetAutoFeedback` :1178, and the route at :1969.

**How it was tested:** read-only. The probe is `auto_probe.mjs` in the scratchpad `qa/` folder. It runs on the in-memory D1 stand-in with `fetch` mocked, and Graph `sendMail` is only counted. No real email was sent.

**Harness:** `247/247 passed · … sendMail 4` (mock sends inside the harness).

### Blockers
None.

### Should-fix (ranked)
**A1. A tap during the automatic send emails the agent twice.**
- Where: `agShowDraftNote`/`agShowDraftReminder` insert the approval as `waiting` and then call `agShowAutoSend`.
- `agApprovalSend` (core, `b0_agent_app.js:1107`) reads `status = 'waiting'`, sends, and only then marks it sent; there is no atomic claim.
- The `ag_showing_sends` key guards only the auto path.
- Probe: with the automatic send in flight (40 ms Graph latency), Narges taps Send on the same draft. Result: **2 emails to the same agent**.
  ```
  auto-send in flight + Narges taps Send: emails to THIS agent   2
  ```
- Fix: claim before sending. Either insert auto drafts as `sending`, or have `agApprovalSend` run `UPDATE … SET status = 'sending' WHERE id = ? AND status = 'waiting'` and send only when `changes = 1`.

**A2. A send that never returns leaves a tappable draft, so a second copy can go out.**
- Graph `fetch` has no timeout (`agGraphFetch`). If the isolate dies mid-send, nothing reconciles it.
- Probe:
  ```
  hung send: send row / approval / tap an hour later (1st copy may already be out)   ["reserved","waiting","TAP SENT"]
  ```
- Fix: the same claim as A1. In addition, a cron sweep should turn a `reserved` send row (and its `sending` approval) older than about 15 minutes into `check`, with the Sent Items Today line. Consider an `AbortSignal.timeout` on the send so the existing `check` path runs.

**A3. The DMARC check can be fooled, which matters once mail can auto-send.**
- Where: `agShowDmarcOk` (:318) accepts **any** `Authentication-Results` header containing `dmarc=pass`. It does not check `header.from`, and it treats "no header" as a pass.
- An attacker who fakes a "Showing Confirmed" email for one of Narges's public listings could add their own header. If the mail is delivered, the verified agent address is theirs, and the note then sends from Narges's mailbox with no tap (up to `auto_day` = 20 a day).
- Probe:
  ```
  M365 says fail, forged 'dmarc=pass' header added by the sender   true
  dmarc=pass but for another From domain                           true
  ```
- This is a suspicion, not a confirmed defect. It depends on M365 keeping a sender-supplied header and on ShowingTime's DMARC policy, neither of which I could test offline.
- Fix: read only the receiving server's own header (the topmost one, or the one whose authserv-id is the tenant's or Microsoft's), and require `dmarc=pass` together with `header.from=showingtime.(com|net)`. For an **auto** send, also require the header to be present (in `agShowAutoGate`, e.g. via `agent_email_src` or a stored `dmarc_ok` on the mail row).

### Checked and holding
| Attempt | Result |
|---|---|
| A member (non-owner) sets the flag | 403 "Only the account owner…" |
| Owner without `confirm`, or with string `"true"` values | 400 |
| Another tenant's owner sets the flag with tenant A's `mail_id`, or with no mail of its own | 409. Tenant A's flag doesn't affect X (`false`) |
| Model or chat tool | No tool reaches the flag. `set_seller_updates feedback:"auto"` is refused. The app route forces `via: "app"`, so a `via:"chat"` in the body changes nothing |
| Flag on while in shadow mode | Held (`shadow`), nothing sent |
| Turning it off | A member's `{on:false}` takes effect on the next send (held `not_validated`) |
| Two cron runs at once | 1 email |
| Recipient typed in after verification (`/recipient`, `record_showing` with another address) | Held (`recipient_unverified`) |
| Cancelled before the tick | 0 sent |
| Timeout / 503 | Approval and showing go to `check`; no retry; a later tap is refused |
| 429 | Treated as not sent: draft left `waiting`, a tap may send (correct) |
| Reminder after feedback | Not sent (only the note went) |
| One reminder only | 2 emails total (note + reminder), still 2 three days later |
| Report reaching auto | `report_mode: "auto"` refused (400). A report approval forged with a showing ref is held (`report_lock`) |

### Nits
- **Held drafts lose autopilot for good.** A draft held by `run_cap`, `day_cap` or `sender_disconnected` stays `waiting` for a tap and is never retried automatically. That is safe, but autopilot quietly stops for that showing. Name the reason on the draft card.
- **Any status that isn't "sent" uses up the send key.** The key is reserved for `not_sent` (4xx) too, so a later automatic attempt for the same showing revision is impossible. That is fine because a tap still works.

### Release opinion: next deploy window
**Ready, with the flag off.** Shipping the code is safe because nothing auto-sends until the owner turns the flag on with shadow off.

Before anyone turns `feedback_auto_validated` on, fix A1 and A2 (the claim) and A3 (DMARC).

---

## Final pass 3 (QA, 2026-11-29): A1–A3, H17, declined / buyer-side, retention

Read-only. The probes are in the scratchpad `qa/` folder:
- `auto_probe2.mjs`: the auto-send probe adjusted, with `sender_auth = 'pass'` on the test showings;
- `final3.mjs`: A2, H17 and A3;
- `final3_real.mjs` and `final3_real2.mjs`: the real R03/R05/R07 layouts with adversarial model output;
- `final3_ret.mjs`: retention;
- `final3_regress.mjs`: regressions.

Graph and the model are mocked, and nothing was sent. My earlier probe files have since disappeared from the scratchpad, so the regression check was redone with `final3_regress.mjs` plus `final2_feed.mjs`.

**Harness:** `269/269 passed · … sendMail 5` (mock sends). The build applies H17 exactly as written in `showings_hooks.md`.

### A1–A3
| Item | Status | Evidence |
|---|---|---|
| **A1** tap during an automatic send | **Closed** | Same race as before: **1** email to that agent. Two cron runs at once: 1. Lead-reply autopilot + tap at once: `[true, "That draft was already handled."]`. |
| **A2** stuck send | **Closed** | A hung send leaves the approval in `sending` and a tap is refused. After 15 minutes the sweep sets `check` and adds the Today line "Check your Sent Items before resending…". Timeout/503 → `check`, tap refused. 429 → back to `waiting` (correct). |
| **A3** authentication | **Closed; fails closed** | M365 pass shape → `pass`. Google shape → `pass`. Multi-line/upper-case M365 → `pass`. `bestguesspass` with a ShowingTime DKIM pass → `pass`. **Different M365 shapes give `unknown`, which never auto-sends** (a draft is still made for a tap): DKIM signed only by `sendgrid.net`, DKIM on `em.showingtime.com`, or ARC-only headers. Spoofs give `unknown`: another domain's DKIM, `showingtime.com.evil.example`, a ShowingTime DKIM with a foreign From. These give `fail`: a pass hidden in a comment, a fake pass after a real fail, and a forged header **below** a real M365 fail. |

### Should-fix
- **F1. H17 makes a certain-not-sent error look like an uncertain one, on every approval kind.** "Outlook isn't connected." is thrown by `agGraph` with no status: no token, or an expired Microsoft refresh. A lead reply tapped then stays `sending` and leaves Waiting. Fifteen minutes later the user sees "Check your Sent Items before resending: the email to qa-lead3@nrgtech.ca … may or may not have gone", although nothing went. Probe:
  ```
  email tap with Outlook disconnected: result / status   ["Outlook isn't connected.","sending"]
  ...15 min later: status / Today line                    ["check",["Check your Sent Items before resending: the email to qa-lead3@nrgtech.ca ..."]]
  ```
  This affects every NRG Agent user's lead first replies, not only showings. Fix (two lines): have `agGraph` throw the not-connected errors with `status = 401` (or `notSent = true`), and have H17 release on those. Apply it with H17 or before it.
- **F2. The auto-send switch doesn't prove that authentication works on this mailbox.** `agShowSetAutoFeedback` accepts a confirmed, verified email whatever its `auth`. If Narges's M365 header shape gives `unknown` (subdomain or sendgrid DKIM), every automatic send is silently held as `sender_unauthenticated`. The "topmost header = the receiving server's" assumption about Graph's header order is also unverified on M365: the samples came through Google. Fix: require `m.auth = 'pass'` on the validating email. Switch-on then tests both assumptions on a real M365 message, or tells the owner why it can't turn on.

### Declined and buyer-side (real layouts, fresh variants)
- **Real R05 declined:** becomes `reschedule_pending` and gets no draft after the struck slot. A later confirmed email with the same number brings it back to `confirmed`.
- **Mislabelled outputs are caught.** The model's event or role is checked against the subject, and a mismatch goes to review:
  - "declined" with an unstruck (proposed) start;
  - declined labelled "rescheduled";
  - R07 with role `listing_agent`;
  - R07 labelled "confirmed".
- **R07 buyer-side twice:** one Today line, no showing row, no approval.
- **Nit:** a stale or repeated DECLINED arriving after the showing was confirmed for another time puts it back to `reschedule_pending` and cancels the note. This is the safe direction, but the note is lost. Better: send a declined whose struck time ≠ the current start to review.

### H17 and the other approval kinds
- Lead-reply email tap: sends 1, and a second tap is refused.
- SMS with no texting set up: `{error}`, released to `waiting`.
- Placeholder address: released to `waiting`.
- Twilio HTTP errors carry a status. Only F1 is wrong.
- **Nit:** the sweep's Today line always says "the email to …", even for a stuck text message.

### Retention
Setup: listings ended 13 months ago, active, recently ended, and active with both modes off for 13 months; an unlinked showing at the ended address and one at an unrelated address; another user with the same address; a report PDF; an opted-out agent and a shared agent.

What happened:
- Only the ended listing and the both-off listing were purged: 4 showings.
- The active listing, the recently ended one, the unrelated unlinked showing and **the other user's identical address and agent row are untouched**.
- **The document and the report row stay**; the report's facts are cleared.
- The opted-out agent is kept as a bare email, and the shared agent is kept because another showing still uses it.
- A second run the same day does nothing.

**Nit:** a listing that stays active with both automations off counts as "ended". Twelve months after it was switched off, *all* its showings are deleted, including any logged last week. Base the cutoff on the latest showing date as well.

### Regressions
None found:
- Verifier: seller phone and name, wrong year, "12:00" vs 14:00, ref "1" are all refused; fixture 01 is unchanged.
- Opt-outs and the narrative check give the same results.
- Feed V1–V11 are identical.

### Release opinion
**Ready for the deploy window; no blockers.** Autopilot stays inert until the owner switches it on.

Fix F1 together with H17, because H17 changes the core send path for every user. Do F2 before anyone switches automatic feedback on.

---

## F1/F2 check (QA, 2026-11-29)

Read-only. The probes are `f1f2.mjs` and `auto_probe3.mjs` (the auto-send probe with authenticated samples) in the scratchpad `qa/` folder. The regression check is `final3_regress.mjs` and `final2_feed.mjs`. Nothing was sent.

**Harness:** `272/272 passed`.

### F1: closed
On the tap path through H17 (bundled version):

| Variant | Tap result | Status | 15 min later (status, Sent-Items lines) |
|---|---|---|---|
| Outlook connection deleted | "Outlook isn't connected." | waiting | waiting, 0 |
| Token expired, no refresh token | "Outlook isn't connected." | waiting | waiting, 0 |
| Graph 400 | "Invalid recipient" | waiting | waiting, 0 |
| SMS with no texting set up | error | waiting | waiting, 0 |
| Graph 503 after the request went out | error | sending | **check, 1** (correct: may have gone) |
| Network drop | thrown | sending | **check, 1** (correct) |

Two further cases:
- **Reconnect after a not-connected tap**, then tap again: sent once.
- **Auto path with an expired sign-in** (the connection row is still there): approval `waiting`, showing `drafted`, send row `not_sent`. After reconnecting, a tap sends once.

### F2: closed
| Attempt | Result |
|---|---|
| Every sample has auth `unknown`, NULL or `fail` | **409** "didn't pass the sender check" |
| No `mail_id`; the newest sample is unknown but an older one passed | 200 (it uses the passing one) |
| `mail_id` of an unknown sample | 409 |
| `mail_id` of the passing sample | 200 |
| Tenant A cites tenant X's passing mail | 409 |
| Turning it off | 200 with no sample needed |

### Regressions
None found:
- With authenticated samples, A1/A2 still hold: 1 email in the tap race, 1 with two cron runs; timeout/503 → `check`, tap refused; 429 → `waiting`; a hung send stays `sending` and a tap is refused.
- Reminders, the report lock and the forged-header case are unchanged.
- Verifier, opt-out, narrative check and feed V1–V11 are unchanged.

### Bundle
- `mods/b0_showings.js` sha256 `956d1387616e2788feee927635cf13016eb77801be4399b0e8bbf479a8e04c7b` is **byte-identical to `nrg-ai/src/b0_showings.js`**, the file the harness and every probe above ran on.
- The bundled `mods/b0_agent_app.js` (`b437dfe3…`) contains H17 with the F1 `notSent` release, and H17b (`agGraph` tags "Outlook isn't connected." as `notSent`).
- **Not proven by diff: "only F1/F2 since Final pass 3".** No snapshot of the Final pass 3 file exists; the only saved copy, `b0_showings.orig.js`, is from 2026-11-25. Instead, every Final-pass item was re-probed on this file and none regressed.
- For the next round: I record a sha256 at each sign-off.

### Opinion
**Ready for the deploy window.**
