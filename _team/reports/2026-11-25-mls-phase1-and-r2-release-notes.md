# MLS® Phase 1 + R2 (Team/Brokerage demo-only): ready to deploy (Tech, 2026-11-25, revised after the QA review)

## Revision 2 (QA "fix first"): what changed, rebuilt on fresh live
Fresh live is build 2026-11-25T00:56:02Z, read from `nrg-ai/src/worker.live.js` (sha fa2a77cf…); I fetched nothing.

The base is fresh live plus the 8 scripts. The new build is `/private/tmp/claude-501/-Users-roozbeh-NRGTech-Website-Code-Claude/977aa602-d171-4e16-aa5a-1460da0bddbb/scratchpad/mls/final_build2.js` (sha f6a8bcdf…).

### The 10 fixes (file and function)
1. **Segment mismatch** (`a4_checkout.js`).
   - New `a4MlsMonthlyFor(row)` gives the MLS price of a subscription row: solo or team $79, brokerage $149.
   - `a4MlsCoverFor` takes `minMonthly` and returns the most expensive cover.
   - `a4bMlsCoverForPortal` (`a4b_proposals.js`) passes the proposal segment's MLS price, so a $79 cover never removes a $149 line. That line stays, and the webhook alert fires on completion.
   - `a4CheckDuplicateMls` only ever tells info@ to remove the CHEAPER line. When prices are equal it removes the newer one. The records then mark the kept subscription as the carrier.
2. **Only active covers.** Only `status = 'active'` counts as a cover in `a4MlsCoverFor` (the journey `sub_journeymls_` test row is still the one exception). The dependents query in `a4CheckMlsCarrierEnded` still uses active, canceling and past_due.
3. **Carrier re-checked on completion.** When a checkout completes with `mls_covered_by` set, `a4CheckDuplicateMls` re-checks that the carrier row is still active. If it is not, `a4AlertAddBack` sends "add the MLS line back" and flags the row.
4. **Test mode never alerts.** New `a4AlertableRow(env, row)`: alerts only for non-test rows with livemode 1 when the Worker runs a live key. It applies in `a4CheckDuplicateMls` (both branches) and in `a4CheckMlsCarrierEnded` (the ended row and each dependent).
5. **Alert amounts.** New `a4MlsAmountText(row)`: "$79/month", "$948/year (12 × $79)", "$1,788/year (12 × $149)". Used in both alerts and in the `mls_alert` notes.
6. **One alert only, even under concurrency.** New `a4ClaimAlert`: `UPDATE … SET mls_alert = ? WHERE id = ? AND (mls_alert IS NULL OR instr(mls_alert, marker) = 0)`. The email is sent only when `meta.changes === 1`. The marker is per reason and per carrier, so a later, different alert can still claim the row.
7. **A proposal never covers itself.**
   - New column `proposal_id`. It is set when the checkout starts (from the proposal checkout) and by the webhook (from `metadata.proposal_id` or `client_reference_id`), on both the existing-row and webhook-created-row paths.
   - The own-subscription lookup and the cover exclusion use `proposal_id`. The "Proposal #N:" note is now only a fallback for older rows.
8. **Carrier stops paying.** The `customer.subscription.updated` handler also runs `a4CheckMlsCarrierEnded` when the status becomes unpaid, paused or incomplete_expired, with the reason in the alert. Deletion works as before.
9. **One table check per request.** `ensureNrgCustomersTable` now runs once per request.
   - `a4MlsCoverFor` and `a4bMlsCoverForPortal` accept `ensured: true`.
   - `a4bPortalCheckout` checks once and passes `ensured` to `a4CreateCheckoutSession`.
   - The webhook helpers reuse the branch's own check.
   - Result: 10 D1 queries per portal cover lookup, down from 16.
10. **Journey R2 cleanup.** `journey_r2_step.py` now deletes the waitlist row in `finally` if the step created it.

Also: the trial form lowercases the segment before routing, so "Team" goes to the demo too (QA case q9).

Not changed, as instructed: the admin price card in `a5_admin.js`, the header call to action, email-only matching, and `b0_*`.

### Results
- **Gates on final_build2:** `node --check` OK; `syntax_check.sh` SYNTAX OK; `eslint_check.sh` eslint: OK; `lint_routes`: portal routes OK.
- **QA `qa_run.mjs`, as written (test key, sandbox records):**

| Case | Result |
|---|---|
| q1 | solo cover on a brokerage proposal: covered false, $498, MLS line $149 kept |
| q2 | canceling, past_due, unpaid, incomplete, checkout_started and canceled all give cover false |
| q3, q4, q6 | 0 alerts, because sandbox records never alert (fix 4) |
| q5 | own subscription not a cover, $168.99 |
| q7 | 10 queries per cover lookup |
| q8 | every Team/Brokerage bypass gives 400; solo and Team Presence go to Stripe (303) |
| q9 | team, brokerage and "Team" all go to the demo; solo gets the trial |

- **QA cases re-run in live mode** (my copy at `scratchpad/mls/qa_live/qa_run_live.mjs`: live key, live records):
  - q1: as above.
  - q3: 1 "Add the MLS line back" on completion; the row is flagged "…was no longer active when this checkout completed: add the MLS line ($79/month)…".
  - q4: in live mode both alerts fire, as expected.
  - q5: $168.99.
  - q6: 1 alert under concurrency.
- **My live-mode harness `harness_mls2.mjs`: ALL PASS (14/14).** It covers the original 8 cases plus:
  - 9: brokerage proposal next to solo Pro keeps the $149 line, and the alert says to remove the $79 line from the Pro subscription.
  - 9b: a $149 brokerage cover does cover a solo proposal ($50).
  - 10: yearly text "$948/year (12 × $79)" and "$1,788/year (12 × $149)".
  - 11: past_due sends no alert; unpaid sends 1; unpaid again sends 0.
  - 12: sandbox records with a live key send no alert.
  - 13: the same completion delivered 3 times at once sends 1 alert.
- **The older test-mode harness `harness_mls.mjs` now fails cases 1, 2, 4 and 6.** This is by design, because those cases expect alerts or a carrier change on sandbox records. `harness_mls2` replaces it.
- **`harness_page.mjs`:** fixture $168.99; with a cover row $89.99 and selection total 139.98; 0 script errors; `proposal_json` unchanged.
- **`harness_r2.mjs`:** pages, checkout, NRG AI and proposal outputs are identical to the previous run.

### Diff against fresh live
- 57 hunks, 38 lines removed, 262 added: `scratchpad/mls/final2_vs_live.diff`.
- **Blocks that differ:** A2_SITE, A3_NRG_AI, A4B_PROPOSALS, A4_CHECKOUT, NRG_AI_KB, plus 3 lines outside blocks (the NRG_AI_SYSTEM_PROMPT line and the 2 a4b hook lines). B0_AGENT and AG_SHOWINGS, which moved on live since my last base, are identical to live.
- **Only my changes in those blocks:** between my previous base and fresh live, the a2, a3, a4, a4b, KB and prompt blocks did not change. So every hunk in them is R2 or MLS.
- `git diff --stat` on the 7 files against HEAD: +324/−78. That includes the earlier, already-live uncommitted edits in a2, a3, the prompt and the KB.

### Deploy recipe (unchanged order)
1. During the deploy window, holding the lock: `fetch_worker.sh` → put live in `src/worker.js`.
2. Run, in order:
   1. `patch_a2_site.py`
   2. `patch_offer_a1.py`
   3. `build_kb.py`
   4. `patch_claims_2026_11_24.py`
   5. `sync_prompt.py`
   6. `patch_a3_nrg_ai.py`
   7. `patch_a4b_proposals.py`
   8. `patch_a4_checkout.py`
3. Splice in `scratchpad/journey_mls_step.py` (after the 2027 portal step) and `scratchpad/journey_r2_step.py` (after the self-serve checkout step).
4. `deploy_worker.sh`.
5. `check_live_page.py` on /, /nrg-agent, /pricing, /teams-and-brokerages and /portal; confirm the binding count; browser click-through.

The new column `proposal_id`, like the other three, is added on first use by `ensureNrgCustomersTable`. No manual migration is needed.

---
(Revision 1 below is kept for reference; where it conflicts with Revision 2, Revision 2 wins.)

# MLS® Phase 1 + R2 (Team/Brokerage demo-only): ready to deploy (Tech, 2026-11-25)

Both changes are built offline into one scratch build. All gates pass, and the harnesses pass every case. I did not deploy, write to Stripe, write to live D1 or send any email. The only live access was read-only D1 SELECTs. The shared `journey_test.py` is untouched; the new steps are in separate files for Rome to splice in.

## Files changed (module sources and patch scripts only)
- `nrg-ai/src/a4_checkout.js`
  - MLS guard: helpers, the three new columns, the record written when a checkout starts, and the webhook duplicate and cancel checks.
  - R2: refuses Team and Brokerage at checkout.
  - `a4_checkout.js` had no uncommitted edits before I started.
- `nrg-ai/src/a4b_proposals.js`
  - MLS: cover lookup, totals, pay card, checkout skip.
  - R2: proposal wording for Team and Brokerage.
- `nrg-ai/scripts/patch_a4b_proposals.py`
  - 2 new hooks that run once: on the portal page and on the selection-totals API.
  - `patch_a4_checkout.py` is unchanged; no new hook was needed.
- `nrg-ai/src/a2_site.js`: R2 cards, the /pricing callout and terms, and the trial form.
- `nrg-ai/src/a3_nrg_ai.js`: R2 tool text.
- `nrg-ai/src/prompts/system_prompt_v2.txt`: R2, one sentence.
- `nrg-ai/kb/03_packages.md`: R2, one line.

`git diff --stat` across these 7 files shows 256 insertions and 77 deletions against HEAD. That count includes earlier uncommitted live edits in a2, a3, the prompt and the KB, which were already in the working tree and are part of the deployed build per Rome's recipe.

## Scratch build compared with the deployed build
- **Deployed base:** `worker.live-liverule.js`, then Rome's 7 scripts in order: `patch_a2_site`, `patch_offer_a1`, `build_kb`, `patch_claims_2026_11_24`, `sync_prompt`, `patch_a3_nrg_ai`, `patch_a4b_proposals`. Result: `/private/tmp/claude-501/-Users-roozbeh-NRGTech-Website-Code-Claude/977aa602-d171-4e16-aa5a-1460da0bddbb/scratchpad/mls/deployed_base.js`, sha256 c9aed526…
  - I could not compare it byte-for-byte with what is actually live, because I was told not to fetch.
- **New build:** the same recipe on the current sources, plus `patch_a4_checkout`. Result: `/private/tmp/claude-501/-Users-roozbeh-NRGTech-Website-Code-Claude/977aa602-d171-4e16-aa5a-1460da0bddbb/scratchpad/mls/final_build.js`, sha256 d890c684…
- **The difference:** 54 hunks, 37 lines removed and 194 added. Every hunk falls inside a module block or one of the expected hook lines:

| Area | Hunks |
|---|---|
| A2_SITE | 14 |
| A3_NRG_AI | 4 |
| A4_CHECKOUT | 9 |
| A4B_PROPOSALS | 23 |
| NRG_AI_KB | 1 |
| NRG_AI_SYSTEM_PROMPT line | 1 |
| The 2 a4b hook lines | 2 |

  The full diff is in `final_vs_deployed.diff` in the same scratch folder.

## Gates (new build)
```
node --check   OK
syntax_check.sh   SYNTAX OK
eslint_check.sh <scratch path>   eslint: OK
lint_routes (mirror tree)   lint: portal routes OK
```

## MLS harness
`harness_mls.mjs` uses an in-memory SQLite database and a mocked Stripe and Resend. Result: **ALL PASS (8/8).**

1. **NRG Agent Pro first, then a proposal with Presence + Local SEO.**
   - Portal total $89.99 instead of $168.99; the first charge matches.
   - Pay card: "MLS® data connection: already on your NRG Agent subscription, so it isn't charged again here."
   - The Stripe session has no `nrg27_mls` line, and its metadata records `mls_covered_by=sub_pro1`. The proposal record has `has_mls` 0.
   - After the proposal is paid, its portal page still shows $89.99.
   - When Pro is cancelled, one "Add the MLS line back" email goes to info@ and the record is flagged. Repeating the cancel sends nothing more.
2. **Proposal first, then Pro self-serve with the same email (different case).** The proposal bills MLS ($168.99). The Pro checkout cannot know the buyer, so it bills MLS too. The webhook sends one "Duplicate MLS charge" email to info@nrgtech.ca and makes 0 Stripe writes. The Pro record is flagged and gets `mls_covered_by=sub_prop2`. A webhook retry sends no second email. Cancelling the proposal sends one "add back" email.
3. **Different emails.** No skip, no email.
4. **Cancel while another carrier exists.** The record moves to the other carrier (`sub_web4`); no email.
5. **Test rows ignored.**
   - A test row for another email does not count.
   - The journey email's 138 existing test rows do not count, so the fixture still shows $168.99 with no cover.
   - Only a `sub_journeymls_` test row counts. With one in place: $89.99, and the session row's total is 89.99.
   - The journey email never triggers webhook emails.
6. **Annual billing.** Annual Pro after a proposal still sends the alert (MLS 948/year). When MLS is covered, the quote's yearly total drops by 948 and its monthly by 79.
7. **Team and brokerage amounts.** Team Presence goes from $228 to $149 (−79). Brokerage Presence goes from $498 to $349 (−149). The Stripe lines and first charge agree.
8. **Edge cases.**
   - A Pro record from before this change (no `has_mls` value) still counts as carrying MLS.
   - An Assist record does not.
   - A live-mode record is ignored when the build uses a test key.

**Full page check** (`harness_page.mjs`): the portal page handler and the selection-totals API, run on the patched build.
- Fixture as it is today: marker present, $168.99, selection total 218.98.
- With a cover row: `data-mls-covered`, $89.99, selection total 139.98.
- 0 inline-script errors, and `proposal_json` is never rewritten.
- On the deployed base the marker is absent, so the journey step skips.

**Journey fixture confirmed.** I read live D1 (read-only). The portal email is journey-test@nrgtech.ca (proposal #17). All 138 of its `nrg_customers` rows are status `test`, and none has a `sub_journeymls_` id. So the existing $168.99 step and its "14-day free trial" check still pass on the new build; the harness reproduced both.

## R2: Team and Brokerage are demo-only
The demo link is the existing `CALENDLY_EVENT_URL` secret (present in live bindings), the same one /teams-and-brokerages and the Enterprise card already use. The fallback is "/nrg-ai". Prices stay on every card.

### Calls to action, before → after (rendered by `harness_r2.mjs` through `routeA2Site`)
- **/nrg-agent**
  - NRG Agent Team: Subscribe (posts to /checkout with agent=team) → **Book a demo** (Calendly).
  - NRG Agent Brokerage: same change.
  - Solo Assist and Pro: still Subscribe.
- **/pricing, Team panel**
  - NRG Agent Team: Subscribe → **Book a demo**.
  - Team Essentials, Growth and Complete: Start free trial → **Book a demo**.
  - Team Launch and Presence: still Subscribe.
  - Callout, before: "NRG Agent is live. Start the free 14-day trial… or subscribe today; founding members…" After: "NRG Agent is live. Team plans start with a 30-minute demo: we walk your agents through it and set the account up with you."
- **/pricing, Brokerage panel**
  - The same changes, using "Brokerage" in the callout. Enterprise still says "Talk to us".
- **/pricing, Solo panel:** unchanged.
- **/pricing terms:** "Try NRG Agent free for 14 days. No card needed." → "Solo agents try NRG Agent free for 14 days. No card needed. Teams and brokerages start with a demo."
- **/teams-and-brokerages**
  - Team and Brokerage plan cards: Subscribe → **Book a demo**.
  - The 6 agent packages (team and brokerage Essentials, Growth, Complete): Start free trial → **Book a demo**.
  - Team/Brokerage Launch and Presence: still Subscribe.
- **New card notes:**
  - Plans: "Plus tax. Team plans start with a 30-minute demo; we set the account up with your agents." (and the same with "Brokerage plans")
  - Packages: "Plus tax. Starts with a 30-minute demo; we set the bundle up with your team."
- **Unchanged pages:** / and /digital-foundation show solo cards only. The header and footer "Start free trial" links stay as they are.
- **Counts:** no team or brokerage checkout form is left on any page; before there were 2 on /nrg-agent and 2 on /teams-and-brokerages. Every page's inline scripts parse with 0 errors.

### Checkout refusal test
New build:

| Request | Result |
|---|---|
| Form with agent=team | 400, page "Let's start with a demo" with a Book a demo link; 0 Stripe calls |
| Form with agent=brokerage, annual | 400; 0 Stripe calls |
| JSON with agentTier team | 400 `{error, demo_url}`; 0 Stripe calls |
| JSON with agentTier brokerage on a crafted segment=solo | 400 |
| JSON with team-growth package | 400 with the demo message (before, it showed the "start the trial" message) |
| Solo Assist, solo Pro, team-presence | 303 to Stripe, unchanged |

Before (deployed base): team and brokerage tiers went 303/200 to Stripe.

### Trial form
- It accepted every segment before. A team or brokerage trial owner could invite agents, because app access treats the trial like a team plan (that logic is in `b0_*`, which I did not touch).
- That trial code lives in `a2_site.js` (`handleNrgAgentTrial`), so I routed team and brokerage to a demo there:
  - The visitor is kept as a lead: waitlist row with status `waiting`, source "trial form, team (demo)", plus the existing info@ note.
  - The response is `{demo, demo_url}`, and the form shows the message with a Book a demo button.
  - No trial is created.
- Solo is unchanged: trial row plus the 2 existing emails.
- Live D1 (read-only) has no team or brokerage trials: 1 solo trial and 2 solo waiting. Nobody is cut off.

### NRG AI text changes (for ai-model to check)
- **`a3_nrg_ai.js`**
  - `lookup_catalog` plan status for team/brokerage: "live; starts with a 30-minute demo (offer_booking), no self-serve trial or online checkout for team plans". Solo status is unchanged.
  - Packages get a new `how_to_start` field:
    - solo agent packages: the trial
    - team/brokerage agent packages: "a 30-minute demo (offer_booking); no trial or online checkout"
    - foundation packages: "subscribe at nrgtech.ca/pricing"
  - `price_quote` gets a new `next_step` field. For team/brokerage NRG Agent or agent packages it reads "Team and brokerage NRG Agent starts with a 30-minute demo: offer_booking. No self-serve trial or checkout." Otherwise it is null.
  - Prices are unchanged: Team $258, Brokerage Growth $1,748, Team Presence $228.
- **Prompt** (NRG AGENT paragraph), one sentence added after the trial step: "Teams and brokerages are different: NRG Agent Team and Brokerage, and the team and brokerage packages that include NRG Agent, start with a 30-minute demo, not the trial or online checkout; quote their public prices as usual, and make their one next step the demo (call offer_booking)."
- **`kb/03_packages.md`**
  - The founding line now ends "14-day free trial, no card (solo plans)."
  - New line: "Team and Brokerage start with a 30-minute demo, not the free trial or online checkout; prices stay public. The same goes for the team and brokerage packages that include NRG Agent."

### Proposals (a4b) for Team and Brokerage
- **Section note:** "Starts with a 30-minute demo, where we set NRG Agent up with your agents; not part of this proposal's checkout." (plus the MLS amount where it applies)
- **Totals note:** "NRG Agent (NRG Agent Team) starts with a 30-minute demo…"
- **Pay card:** "…isn't part of this checkout. It starts with a 30-minute demo, where we set NRG Agent up with your agents: book it at nrgtech.ca/teams-and-brokerages" (the address is a link).
- **Event log:** "…which the client starts with a 30-minute demo."
- **Generator rule:** "For a team or brokerage plan … starts with a 30-minute demo … (no trial, no online checkout)".
- Solo wording is unchanged.

## Journey step files (do not edit the shared file before the deploy window)
- `/private/tmp/claude-501/-Users-roozbeh-NRGTech-Website-Code-Claude/977aa602-d171-4e16-aa5a-1460da0bddbb/scratchpad/journey_mls_step.py`
  - Goes after the "2027 proposal: portal confirm…" step.
  - Confirms, then probes the pay card for `data-mls-check`; reports "skipped: MLS guard not live" if it is absent. Nothing is inserted before the probe passes, and the old build has no `has_mls` column.
  - Then inserts a `sub_journeymls_` test cover row and asserts the portal shows $89.99 with "already on your NRG Agent subscription".
  - Then checks out (an unpaid Stripe session, as the existing steps do) and asserts the session row has `monthly_total` 89.99 and `has_mls` 0.
  - `finally` deletes the cover and session rows and restores the fixture.
- `/private/tmp/claude-501/-Users-roozbeh-NRGTech-Website-Code-Claude/977aa602-d171-4e16-aa5a-1460da0bddbb/scratchpad/journey_r2_step.py`
  - Goes after the "self-serve subscription checkout" step.
  - Probes /pricing?seg=team; if the Team card still posts to /checkout, it reports "skipped" and sends nothing. On the new build:
    - Asserts Book a demo appears and no team or brokerage checkout forms remain on /teams-and-brokerages.
    - Asserts both tiers get a 400 with demo wording from /api/checkout/subscribe; no Stripe session is created.
    - Posts the team trial on the journey email and asserts it returns `demo` and `demo_url` and leaves the trial row unchanged. The row already exists, so no email is sent. Its segment is restored in `finally`.
- No existing journey step subscribes to Team or Brokerage or starts a team trial. The team step sets the tenant's segment through the admin form, which is unaffected. Both new steps pass Python AST parsing; neither has been run against live.

## Deploy recipe (during the deploy window, holding DEPLOY-LOCK)
1. `nrg-ai/scripts/fetch_worker.sh`, then put fresh live in `src/worker.js` as usual. Run `git diff --stat nrg-ai/src` and check that only these 7 files plus the already-live edits show.
2. Run in order on `src/worker.js`:
   1. `patch_a2_site.py`
   2. `patch_offer_a1.py`
   3. `build_kb.py`
   4. `patch_claims_2026_11_24.py`
   5. `sync_prompt.py`
   6. `patch_a3_nrg_ai.py`
   7. `patch_a4b_proposals.py` (prints the 2 new hook lines the first time)
   8. `patch_a4_checkout.py`
3. Splice the two step files into `journey_test.py` at the places given above.
4. `nrg-ai/scripts/deploy_worker.sh`.
5. After deploy:
   - `check_live_page.py` on /, /nrg-agent, /pricing, /teams-and-brokerages and /portal.
   - Binding count unchanged.
   - Wait about 60 s.
   - Browser click-through: Team card → Calendly; Book a demo on /pricing?seg=team; team trial form shows the demo message.
6. Expected journey result: the two new steps PASS, not skipped.

## Risks
- **MLS is matched by email only.** A client who uses two different emails is neither skipped nor alerted. Self-serve buyers who already pay MLS through a proposal are only alerted, so they are charged twice until someone removes the line by hand (Phase 1 as approved).
- **Records are updated before Stripe is.** On a duplicate alert, the new record is marked `has_mls` 0 and `mls_covered_by`=<carrier> straight away, on the assumption that Roozbeh will remove the line in Stripe. If he doesn't, the records are wrong but the alert is on file in `mls_alert`.
- **Cancel alerts fire late.** They are sent when the subscription is deleted, not when the cancel is scheduled, so there is no early warning.
- **The admin proposal page does not show the cover.** It still shows the full total ($168.99), while the client sees $89.99. Reading only; no billing effect.
- **A few extra database calls.** `ensureNrgCustomersTable` now attempts 3 more column additions on each call, which fail harmlessly once the columns exist. These are D1 calls, not KV.
- **Team or brokerage visitors on the trial form are recorded as `waiting`** and info@ gets the existing "waitlist" email subject, not a new "demo request" subject.
- **Team/Brokerage subscriptions bought before R2 would lose their plan names in our records.** If one completes after the deploy, the webhook's fallback rebuild of the plan names refuses team tiers, so `notes` is null. None exist in D1 today.
- **The working tree has unrelated uncommitted edits in a2, a3, the prompt and the KB.** I am assuming those are exactly what is live (Rome's recipe). I could not confirm this byte-for-byte without a fetch.
