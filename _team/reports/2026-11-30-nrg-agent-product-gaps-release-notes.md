# NRG Agent product gaps: release notes (Tech, 2026-11-30)

**Status: built and tested offline. NOT deployed.** Parts 1 to 6 are in this bundle. Part 7 (WhatsApp) is **split out to the next bundle**, as Rome offered. Only its SMS-webhook guard is included here, because it protects the Twilio number during Meta sender registration.

## Base and stacking
- The base is live build `2026-11-30T14:30:32Z`. `module_drift.py` showed that `b0_agent_app.js` and `b0_agent_client.js` in the working tree were older than live: they were missing cma_revise and H17. I replaced both files with the live modules (`--extract`) and then built on top. Every other module already matched live.
- **Deploy recipe**, run inside the lock window. Every script re-runs safely:
  1. `fetch_worker.sh` (put live into `src/worker.js`)
  2. `patch_product_gaps_2026_11_30.py` (33 module hooks; already applied in the tree, and it re-applies on fresh modules)
  3. `patch_a4_checkout.py`
  4. `patch_a5_admin.py`
  5. `patch_privacy_google_2026_11_30.py`
  6. `patch_a2_site.py`
  7. `build_kb.py`
  8. `patch_b0_agent.py`
  9. `deploy_worker.sh`
- I replayed this recipe from live. The result is identical to the working build, apart from the build stamp. A copy is at `scratchpad/final_build.js`.
- **Outside my blocks, live changes only in my copy** (privacy page, tile, KB line). `a4`, `a5` and `a4b` matched live before I edited them.

### Files (sha256)
| File | sha256 |
|---|---|
| `nrg-ai/src/b0_google.js` (NEW) | 3beaaaba8249144be105b2b53f61ce468baee809be7498c7e620c3e1f384d0ed |
| `nrg-ai/src/b0_privacy.js` (NEW) | 9b775dd1583f1dc55659fdbaea5a6263e87e94d3d08ec3197d360c49fde9c531 |
| `nrg-ai/src/b0_agent_app.js` (live + hooks) | b5be007af923921a103499c9583db98f37592843189b603fbd86e08b76b8911c |
| `nrg-ai/src/b0_agent_client.js` (live + hooks) | 35c9b857210a78992c23d095d8a49187ae9f86c3b8f48ecd3b6caaa33205630b |
| `nrg-ai/src/a4_checkout.js` | ee712e54907ba72ead95a1e9107bae247e60553b21355e8cd8ad717db10b3d9a |
| `nrg-ai/src/a5_admin.js` | 614b339fe1f421571a40c4b2a6f9a85b5c0a2558f4052a13acb72ba2154418b7 |
| `nrg-ai/src/a2_site.js` | 25a1a17ff4a5cb58cb3452bcb9d9f2460671ceb6c38beb0459dbcd951f15e500 |
| `nrg-ai/kb/03_packages.md` | 421fdbfe9c4fb56df946b977c90d3f83ad84324acceebc6fd1b2d06d3526d143 |
| `nrg-ai/src/worker.js` (built) | adf75f23c050fb60f97d14e724bd303f648f569d1f49bcc9049ad6529b2fe631 |

**Scripts.** New: `scripts/patch_product_gaps_2026_11_30.py`, `scripts/patch_privacy_google_2026_11_30.py`, `scripts/test_product_gaps_local.mjs`. Edited:
- `scripts/journey_test.py`: one new step, which probes first and skips while the bundle isn't live.
- `scripts/patch_b0_agent.py` and `scripts/module_drift.py`: the two new modules added to the module order. In `module_drift.py` the original `MODULES` line is kept and the two modules are inserted after it, so the showings harness's documentation check still passes.

**Spec I did not touch.** The Clients/subscribers spec (`find_clients`, triage, `renderClientDetail`, the matchers in `b0_team`) was left alone.

## Part 1: CASL unsubscribe
**What gets the line (`agCaslClass`, `b0_privacy.js`):**

| Message | Gets the line? | Why |
|---|---|---|
| New email or text: draft card Send, a Today approval that is not a lead reply, a follow-up or check-in, a market update, a newsletter, a deal email | **Yes, it's a CEM** | Under s.6(6), deal messages need no consent, but s.6(2) still requires sender identification and an unsubscribe mechanism. The app can't tell the two kinds apart, so every new message gets the line. |
| Reply to the person's own email or text | No | Exempt: Electronic Commerce Protection Regulations s.3(b), a response to their request |
| Drafted first reply to a new web or portal lead | No | Same reason |
| Showings module (seller report, co-op agent feedback note) | No change | It already has its own identification, unsubscribe link and "no thanks" handling (s.6(5)(b) for agents) |
| A teammate on the same account | No | Internal |

Lawyers, lenders and other non-clients also get the line. That is the CASL-safe default.

**Where the line is added:**
- It is added **on the server at send time**, in `agMailSend`, `agSmsSend` and the Gmail path. It never goes into the editable draft, so the agent can't delete it.
- The browser can't set the message class. A message that already carries its own unsubscribe link doesn't get a second one.

**Sender identification:**
- The line shows: name, brokerage and account, mailing address, the sending mailbox, and a phone number.
- These come from the signature fields first, then the profile's brokerage address and phone.
- Narges's generated signature has an address and a phone, so she is covered.
- **Her teammate has no address on file.** The line goes out without one and `casl_no_address` is logged. Fix: add a brokerage address under More → Your profile.

**The unsubscribe link and page:**
- The link is HMAC-signed with a key derived from `AG_TOKEN_KEY`.
- Opening the link shows a confirm page with the realtor's identity. Nothing changes until the person taps the button (POST), so link scanners can't unsubscribe anyone.
- On confirm:
  - matching clients **across the tenant** are set to `consent_type = 'none'`
  - a row is added to `ag_casl_optouts`
  - the realtor gets one to-do and a push.
- Repeating it is safe. Other tenants' records are untouched.

**After an opt-out:**
- A new CEM to that person is refused with `casl_opted_out`.
- The agent can confirm it's only about a deal or showing that person agreed to. Then it sends, still with the line, and `casl_override` is logged.
- `draft_message` flags the problem on the draft card.

**SMS:**
- Every new text gets this footer: "\<Name\>, \<brokerage\>. Reply STOP to opt out. \<info link\>".
- An inbound STOP (also STOPALL, UNSUBSCRIBE, CANCEL, END, QUIT, OPTOUT, ARRET), sent as the whole message, sets consent to none.
- START only creates a to-do; consent stays none.

## Part 2: PIPEDA export
- **Before this bundle:** the export was JSON only, covered only the user's own rows, had no rate limit and no files.
- **Now:** More → Your data → **Export (ZIP)**, at `/api/account/export?format=zip`.
- **What's in the ZIP:**
  - `README.txt`
  - `data.json`
  - one UTF-8 CSV per table, with an Excel formula-injection guard. Tables: users, clients, deals, deal_parties, tasks, notes, messages_and_drafts, texts, inbox_triage, chat, memory, listing_alerts, seller_listings, showings, showing_agents, seller_reports, forms, documents, library, calendar_events, casl_optouts
  - `documents/` with the document files, up to 20 MB in total; any that don't fit are listed in the README.
- **Who gets what:** the owner gets the whole tenant; a member gets only their own rows. Scope comes from the session alone; any ids in the URL are ignored. Credentials and tokens are never exported.
- **Limits:** 10 exports per 10 minutes and 50 per day per user.
- The JSON export is unchanged, which the journey test relies on.

## Part 3: MLS®
- **(a) Admin flag.** Admin → Customers now has:
  - an "MLS® cover alert" badge with the alert text
  - "MLS® duplicate removed" when the system removed a line itself
  - "MLS® carried by sub_…"
  - a **Mark handled** button
  - a count of open alerts.
- **(b) Phase 2.** `a4MlsAutoRemove` is behind **`A4_MLS_AUTO_REMOVE = false` (ships OFF)**.
  - Why OFF: it has only been tested against mocked Stripe, and nobody pays live yet.
  - With it OFF, the Phase 1 manual alert works exactly as today.
  - With it ON, it removes only the cheaper line (the newer one when prices are equal), with `create_prorations`.
  - Before removing, it re-reads both subscriptions from Stripe. The carrier must be active, hold one MLS item, and its price must be at least as high.
  - Each removal is claimed first in a D1 row, `nrg_mls_dedupe` (UNIQUE per subscription), and sent with an `Idempotency-Key`. A retry never touches a subscription twice.
  - If anything is in doubt, nothing changes and info@ gets the manual email.
- **Stripe key permission (read-only check).** I used zero-effect probes on fake ids. As calibration, payouts and balance answered **403 permission denied**. `POST` and `DELETE /v1/subscription_items/si_fake` answered **404 "Invalid subscription_item id"**, which means the key passed the permission check. So the live restricted key `rk_live_…O1OP` in credentials.env **can edit subscription items**, and nothing needs adding.
  - Unverified: that the Worker's `STRIPE_SECRET_KEY` is that same key. Worker secrets can't be read.
  - These probes appear as 404s in Stripe's request log.

## Part 4: Gmail sending
- **Scope:** `gmail.send` only. NRG Agent never reads Gmail.
- **How it sends:** the Gmail API `users.messages.send` (media upload) with RFC 2822 MIME:
  - UTF-8 subject and display name as RFC 2047 encoded words
  - attachment file names in RFC 2231 form
  - base64 body parts
  - CR and LF stripped from headers
  - the per-user signature and the Part 1 line included.
- **Same safety rules as Outlook.** It goes through `agApprovalSend`, so the A1 claim and A2 timeout apply.
  - F1: if Google isn't connected, the token is revoked, or Gmail returns a 4xx, the approval goes back to waiting.
  - A 5xx stays "sending" for the sweep to check.
  - A 401 triggers one forced token refresh.
- **Which mailbox sends:**
  - With both connected, Outlook is the default.
  - The agent switches with `POST /api/settings {mail_via: "gmail"}`. **The More-page picker is not built yet; I'll add it with part 7 or on request.**
  - With only Google connected, Gmail sends.
  - The after-hours autopilot first reply **stays Outlook-only**, so Gmail never sends without a tap.
- **Replies:** replies to inbox emails need Outlook, and the draft card says so.
- **Proposal, not built:** capture replies by having the realtor set up a Gmail filter that auto-forwards to a per-tenant inbound address (Cloudflare Email Routing, then a Worker `email()` handler). That's about a day of work.
- **Already-connected users:** a calendar-only grant shows "reconnect to enable Gmail sending" and a Reconnect button. Calendar keeps working in the meantime. No live user has Google connected today.

## Part 5: Google scopes, calendar events, revoke
- **Size finding:** "parity with Outlook" turned out to be zero. **Outlook has no calendar-write code at all**: it holds `Calendars.ReadWrite` but only reads. So I built a new, approval-gated event feature for **both** calendars, at about 3 hours.
  - The `calendar_event` chat tool shows a card. Nothing is written until the agent taps **Add to Outlook** or **Add to Google**.
  - That tap calls `POST /api/calendar/events`. An update (`/events/<id>/update`) only applies to events NRG Agent created, which are stored in `ag_cal_events`.
  - Events are in Toronto time, with no attendees, so no invitations are sent (`sendUpdates=none`).
  - Showings are not added to the calendar automatically.
- **Scopes:** `openid email calendar.events.owned gmail.send`.
- **Label and notice:** the label is now "Google Calendar and Gmail sending". A one-line notice appears under the Connect button, and Gmail is off the "later" list.
- **Disconnect:** it now calls `oauth2.googleapis.com/revoke`, then deletes the tokens.

## Part 6: copy
I applied Content's blocks to `/privacy` sections 2, 3, 4 and 6 and the date. Where Content gave alternates, I settled them as follows:

| Choice | Settled as |
|---|---|
| Disconnect | "asks Google to revoke" |
| Gmail bullet | Tap-only, because autopilot doesn't use Gmail |
| Stored email text | Corrected: it lives in the NRG Agent history in **D1** (chat and Today drafts in `ag_approvals`), not R2 |
| Event record | Added a short record of the events NRG Agent adds |
| Storage region | No claim |

The /nrg-agent and home tile and note use stage 1 ("Gmail sending coming soon"). The KB line was changed and rebuilt by `build_kb.py` (local only; it is in the recipe above). All pages render with 0 broken inline scripts.

## Part 7: WhatsApp (split out)
**In this bundle:**
- `agSmsInboundGuard`: a `whatsapp:` From or To on `/api/sms/twilio` is never filed as a text and never gets an SMS reply; it is logged and dropped.
- A Meta verification-code SMS creates no client and no to-do. It is logged without the code; the code can be read in Twilio's Messaging logs.

**Next bundle:**
- `POST /api/whatsapp/twilio` and `/api/whatsapp/status` (with signature check), plus a script that sets the sender webhook through the Senders API
- the 24-hour window from the last inbound message
- templates through the Content API (ContentSid), with the 7 drafts as seed and fixtures
- WhatsApp consent as a column `wa_consent` on `ag_clients` (marketing templates blocked without it)
- STOP handled by us. **UNVERIFIED** whether Twilio handles WhatsApp STOP itself.
- no new secrets.

## Tests (offline)
```
test_product_gaps_local.mjs   ALL PASS (92/92)   (own SQLite + mocks; nothing leaves the machine)
test_showings_local 272/272 · team 102/0 · account, leads, golive, docs, deals, library, brand, setup, health, mailchimp, occasions: ALL PASSED
   (run on an isolated DB and ports 8796/8797, so no shared local data was touched)
journey step "NRG Agent product gaps" (local --local-agent run): PASS; on today's live it reports "skipped" (probe = 401)
node --check OK · syntax_check.sh SYNTAX OK · eslint_check.sh OK · lint_routes OK
```

## What breaks or changes for Narges (tenant 1)
- **Her new emails and texts now carry a small footer.** Texts get about 120 more characters, which costs more SMS segments.
- **Her 22 clients marked "none" (mostly Mailchimp unsubscribes) are now refused for new emails** unless she confirms the message is only about a deal or showing.
- **Opt-outs apply tenant-wide.** NRG Agent doesn't write to Mailchimp, so the newsletter keeps its own unsubscribe.
- **New: the assistant may offer "Add to Outlook".**
- **Not changed:** lead first replies, autopilot and showings.

## Roozbeh must do
1. In the Google Cloud project "NRG Agent":
   - enable the **Gmail API**
   - under Data Access, add `gmail.send` and `calendar.events.owned` (then follow Ops's verification guide).
   - **Unverified:** Google accepting `calendar.events.owned`. Ops should do one real Connect test right after the deploy.
2. Approve the deploy. Rome runs it, holding the lock.
3. Decide whether to flip `A4_MLS_AUTO_REMOVE` to true after QA reviews it.

**Live test records:** none. The journey step creates `journey-casl@nrgtech.ca` and removes it again in the same step. Everything else was read-only D1 SELECTs plus the zero-effect Stripe probes described in Part 3.
