# Plan: stop charging the MLS® data connection twice (2026-11-24, Tech)

PLAN ONLY. No code edits, no Stripe writes and no deploy were made. The only live access was read-only D1 SELECTs.

## The problem in one line
One client has one MLS® feed, but today each checkout adds its own MLS line ($79/mo solo or team, $149 brokerage). A client who pays for website + listings through a proposal and also subscribes to NRG Agent Pro, Team or Brokerage is billed for MLS twice. This happens in either order.

## 1. What the code knows today
- **Self-serve checkout (/checkout).** The NRG Agent "Subscribe" cards send only plan, segment and billing. There is no email field. Stripe collects the email on its own page, so when we build the checkout we do not know who the buyer is. We only learn the email afterwards, from the Stripe webhook (`checkout.session.completed`).
- **Proposal checkout (client portal).** Here we do know the buyer: it is the email they signed into the portal with. That email is passed to Stripe.
- **How a paid plan is recorded.** Each checkout makes a separate Stripe customer and subscription. In D1 it becomes one row in `nrg_customers` with email, package, services, agent plan, Stripe subscription id and status (active, canceling, canceled, past_due).
  - Whether a row includes MLS is not stored as a field. It can only be worked out from the plan (Pro/Team/Brokerage, Listing Search, or a package that uses MLS) or from the line names in `notes`.
  - A proposal row's notes start "Proposal #N:". The project event log records "Subscription started via Stripe".
- **Can we reliably tell?**
  - Yes, by email, once the email is known and both purchases used the same email.
  - Not before a self-serve checkout, because no email exists at that point.
  - Not at all if the client used two different emails. That case needs a person.

## 2. Both directions double-charge today
- **A. Proposal first, then NRG Agent self-serve.** The proposal checkout bills Presence or Listing Search plus MLS. The self-serve Pro checkout then always adds MLS again.
- **B. NRG Agent first, then a proposal.** The Pro subscription carries MLS. The proposal checkout adds MLS again whenever Presence or Listing Search is selected, because it never looks at other subscriptions.

## 3. Options

| Option | What it does | Good | Weak |
|---|---|---|---|
| 1. Skip at checkout | Before opening Stripe, look up an active MLS subscription for the same email; if there is one, leave the MLS line out | The client is never overcharged; clean invoice | Needs the email first. Works for the proposal checkout (direction B) today. For self-serve (direction A) it works only when we pass the email in |
| 2. Fix it in the webhook | After a checkout completes, if the same email already pays MLS on another subscription, remove the MLS line from the new subscription with a prorated credit, and email info@ | Catches every order and every entry point | The first charge already included the second $79; the client gets it back as a credit on the next invoice. The webhook changes a Stripe subscription by itself, so the Stripe key must be allowed to edit subscription items (Rome to check the key's permissions) |
| 3. Alert only | Same detection as option 2, but only email info@ with the Stripe link; Roozbeh removes the line by hand | Cheapest and safest; no automatic Stripe changes | Needs a person each time; the client is overcharged until it is fixed |
| 4. Coupon | Apply a "$79 off forever" coupon on the second subscription instead of removing the line | Invoice shows why | Same email problem as option 1; more parts to manage. No advantage over removing the line |
| 5. One subscription per client | Add new purchases to the client's existing Stripe subscription | Structurally right | Large rewrite of both checkouts and the payment-confirmation flow. Not worth it now |

### Recommendation (two small phases)
**Phase 1: about one working day, including tests.**
1. **Proposal checkout skips MLS when the client already pays it (direction B, a true skip).**
   - The portal checkout looks up an active, non-test subscription for the signed-in email that includes MLS. If it finds one, it leaves the MLS line out.
   - The portal shows: "MLS® data connection: already on your NRG Agent subscription". Totals drop by $79.
   - The record notes which subscription carries the MLS.
2. **Safety net in the webhook for every other case (direction A and anything we miss).**
   - When a new subscription with MLS completes and the same email already pays MLS elsewhere, email info@nrgtech.ca: "Duplicate MLS® charge for <client>: remove the MLS line from subscription X", with the Stripe link. This is option 3.
   - The customer record is flagged so the admin Customers tab shows it.
3. **Cancel guard.** When a subscription that carries the shared MLS line is cancelled while another active subscription for that email still needs MLS, email info@: "Add the MLS line to subscription Y". Until then the client keeps MLS access, so service does not break. It is lost revenue, not an outage.

**Phase 2: optional, about half a day to a day, when there are real subscribers.**
- Switch the webhook from alert-only to automatic removal with a prorated credit (option 2), and automatic re-adding on cancel.
- Have the NRG Agent app's "Choose a plan" button carry the signed-in email into checkout (not in the URL). The self-serve skip then also works before payment. This touches the app module (`b0_*`), so it needs its own brief.

### Files and functions (Phase 1)
- `nrg-ai/src/a4_checkout.js`, spliced by `scripts/patch_a4_checkout.py`:
  - new `a4MlsCoverFor(env, email, livemode)`: reads `nrg_customers`, statuses active, canceling or past_due, ignores test rows except the journey fixture email.
  - `ensureNrgCustomersTable`: add `has_mls` and `mls_covered_by` columns, using the existing ALTER pattern.
  - `a4CreateCheckoutSession`: store `has_mls` from the lines it built.
  - `a4HandleWebhookEvent`: duplicate check and alert on `checkout.session.completed`; cancel guard on `customer.subscription.deleted`.
- `nrg-ai/src/a4b_proposals.js`, spliced by `scripts/patch_a4b_proposals.py`:
  - `a4bPortalCheckout`: drop the `nrg27_mls` line when covered and record `mls_covered_by`.
  - `a4bSelectedTotals` and `a4bFirstCharge`: honour a per-request covered flag so the pay card and the charge agree.
  - `a4bPortalPayCard`: the "already on your NRG Agent subscription" line.
  - One new `once()` hook in the portal page handler that looks up the cover before rendering. It is set only for that request and never saved.
- No change to prices, the catalog, routes or the NRG Agent app.

### Journey test (DEPLOY-LOCK rule 5: new steps probe first and skip)
- New step "2027 proposal: MLS already paid on NRG Agent is not billed twice":
  - Insert a test `nrg_customers` row for the journey fixture email with plan solo-pro, `has_mls` 1, status test and a fake subscription id.
  - Open the portal and probe for the new marker (`data-mls-covered`). If the marker is absent, report "skipped (not shipped)".
  - If present: confirm Presence + Local SEO, run the checkout, and assert that the stored session total is $89.99 instead of $168.99.
  - Clean up the row in `finally`.
- The existing 2027 step stays unchanged at $168.99, because there is no covering row in that step.
- The webhook paths are not in the journey (we never send fake events to the live webhook). They are covered by the offline harness.

### Test plan (no real charges)
- **Offline harness.** Load the built Worker with a mocked D1 and mocked Stripe. Feed it these cases:
  1. Pro first, then proposal (line skipped)
  2. Proposal first, then Pro (alert sent, nothing auto-changed)
  3. Different emails (no match, no alert)
  4. Cancel of the carrier (cancel alert)
  5. Test rows ignored
  6. Annual billing
  7. Team and brokerage MLS amounts
- **Local Stripe test mode.** Run the local server, which accepts only `rk_test_`/`sk_test_` keys, and click through both orders with Stripe's test card 4242. These are test-mode subscriptions only.
- **Deploy.** `deploy_worker.sh` with the full journey, then `check_live_page.py` on /portal and /pricing, plus a browser click-through of the portal pay card.

### Estimate
Phase 1: about 1 day build and test, plus the deploy window. Phase 2: 0.5 to 1 day.

## 4. Is anyone double-charged today?
**D1 says no.** Read-only query on live D1 `nrg_customers`, 2026-11-24:
- 2 real (non-test) rows. Both are a Launch package from 2026-10-28: one is "checkout_started" (never paid), the other is cancelled. Neither has MLS or an NRG Agent plan.
- 128 test rows (journey and sandbox).
- No real active subscriptions and no NRG Agent paid subscriptions.
- NRG Agent waitlist: 1 real user on trial and 2 waiting. Nobody has converted.

**Stripe check for Rome to confirm** (read-only, through the Stripe connector, live mode). The D1 row only exists if our checkout or webhook wrote it:
- Search subscriptions: `status:'active' AND metadata['kind']:'nrg27_subscription'`, expanding items and customer.
- For each customer email, count the subscription items whose product id is `nrg27_mls`. Any email with more than one is a double charge.
- Expected result: none.

## Decisions for Roozbeh
1. Approve Phase 1 as described: true skip in the proposal checkout, plus alert-only for the other direction and for cancellations.
2. Later, Phase 2: let the system remove the duplicate line and credit the client automatically, instead of emailing you. Recommended once there are paying NRG Agent subscribers.
