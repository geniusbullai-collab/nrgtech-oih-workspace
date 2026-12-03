# NRG Agent WhatsApp (part 7): release notes (Tech, 2026-11-30)

**Status: built and tested offline, frozen, NOT deployed.**
- Base: product-gaps r3, live build 2026-11-30T15:45:00Z.
- Release folder: `nrg-ai/releases/2026-11-30-whatsapp/`, containing `frozen/`, `MANIFEST.sha256` (104 files), `build.sh` and `README.md`.
- `build.sh` fetches fresh live and applies `patch_whatsapp` → `patch_a5_admin` → `patch_b0_agent`.
- Two builds gave the same result: sha256 without the AG_BUILD line = **`e602fb4c6771703657d5e0a440cc9f2c277a00c49aca533957b03ea5d68ad849`**.
- Compared with live, only the B0 and A5 blocks change.
- No live sends. No Twilio calls were made, read or write. Templates have no ContentSids yet: Narges's approval of the wording is still pending.

## What it does
**Per-tenant sender (never one global sender).**
- Each tenant has one `ag_connections` row of kind `whatsapp`, scoped to the tenant.
- `account` holds the sender number in E.164 format.
- Sealed credentials hold:
  - `account_sid`: the Twilio subaccount that owns the sender. OIH uses the main account.
  - `auth_token`: only for a subaccount. Twilio signs a subaccount's webhooks with that subaccount's own token.
- `meta` holds:
  - `status`: pending or live;
  - `waba_id`, `display_name` and `sender_sid`;
  - `templates`: a map from template name to ContentSid.
- Admin → Customers has a new **NRG Agent WhatsApp senders** card: number, (sub)account SID, an optional token (stored sealed, never shown), WABA, display name, sender SID, status, and one ContentSid field per template.
- A number can be the sender for one tenant only.
- More → Connections shows "pending Meta approval" until staff set the status to Live.

**Receiving: `POST /api/whatsapp/twilio`** (public route; the request must be signed).
- The tenant comes from `To`. The `X-Twilio-Signature` header is checked against the token of the account that owns the sender, and `AccountSid` must match that account.
- The message is filed to a client by phone only when exactly one client in the tenant has that number.
  - A shared office line is never attached: the message waits on Today unlinked.
  - An unknown number creates a lead, named from the person's WhatsApp profile.
- Duplicate deliveries from Twilio are filed once (MessageSid primary key).
- Messages are stored in a new D1 table, `ag_wa`, never in `ag_sms`. Replies can never go out as SMS.
- The SMS-route guard now passes `whatsapp:` traffic to this handler.

**Status updates: `POST /api/whatsapp/status`** (signed). Twilio's sent / delivered / read / failed / undelivered updates are written to the message row.

**Sending** (`agWaSend`: draft card, Today reply, or a Today approval of kind `whatsapp`).
- Every send follows a tap.
- The A1 claim and F1 rules come through `agApprovalSend`:
  - a Twilio 4xx means nothing was sent, and the draft goes back to waiting;
  - a 5xx stays "sending" for the sweep to check.
- **Free-form text** goes out only within 24 hours of the client's last inbound WhatsApp message (`wa_window_closed` otherwise).
- **Templates** go through the Content API (`ContentSid` + `ContentVariables`), and the variable count is checked.
  - No ContentSid yet → **`wa_templates_pending`**, with the message "WhatsApp templates are still pending Meta's approval…". The message offers a normal reply if the window is open, otherwise a text or an email.
- Sends are also refused when:
  - the sender is still pending (`wa_pending`);
  - the tenant has no sender (`wa_not_connected`).
- The assistant prompt and the draft card both explain the 24-hour rule in plain words and offer a template, a text or an email.

**Consent** (new columns `ag_clients.wa_consent`, `wa_consent_note` and `wa_consent_at`).
- Every template needs `wa_consent = 'express'`, recorded on the client page ("They agreed to WhatsApp") or through `POST /api/whatsapp/consent`.
- Marketing templates are also blocked when the client's general consent is `none`.
- An inbound message only allows replies within its 24-hour window.
- STOP, UNSUBSCRIBE, CANCEL, END, QUIT and ARRET on WhatsApp set `wa_consent = none` and add an opt-out row `wa:<10 digits>`. The realtor gets a to-do. Email and text consent are not changed.
- Recording consent again clears that opt-out.
- **UNVERIFIED whether Twilio handles STOP on WhatsApp by itself.** We handle it ourselves either way.

**Templates.**
- All 8 of Content's drafts are seeded, including `oih_new_lead_reply` (Utility). Six are Utility; `oih_new_listing_match` and `oih_market_update` are Marketing.
- They are inactive until a ContentSid is entered in Admin.

**Also in this bundle:**
- Today shows a **WhatsApp** section, labelled, with an inline reply while the window is open and a note when it has closed.
- The ZIP export includes `whatsapp.csv`.
- Deleting an account deletes its `ag_wa` rows.

**Webhook script: `scripts/set_whatsapp_webhook.py`** (Rome runs it after the deploy).
- With no option it is a dry run: it shows the sender and the planned change.
- With `--apply` it:
  1. checks that both routes answer 403 to an unsigned post, which proves they are deployed;
  2. sets `webhook.callback_url` and `status_callback_url` through the Senders API (v2);
  3. reads them back, and exits non-zero if the read-back doesn't match.
- It prints only a masked account SID, never a token.
- A sender on a tenant subaccount needs `TWILIO_SUB_ACCOUNT_SID` and `TWILIO_SUB_AUTH_TOKEN` set in the shell.
- **UNVERIFIED: the exact v2 field names.** They follow Twilio's documentation, and the read-back makes any mismatch visible.

**New secrets: none.** The main Twilio SID and token already exist. A future tenant subaccount's token goes in through the Admin form and is stored sealed in D1.

## Files (sha256)
| File | sha256 |
|---|---|
| `nrg-ai/src/b0_whatsapp.js` (NEW) | 69171f27d7a5dc96758f78c5bd9cf0cd2ae91ee87432f336809685ef28c095c9 |
| `nrg-ai/src/b0_agent_app.js` (r3 + W1–W10) | e0cd80fd162291d9e1579cf3d97a5b06bc4a9b15f1ed0ea9951ea45fbc700293 |
| `nrg-ai/src/b0_agent_client.js` (r3 + C1–C4) | 74da80a37473005dbc54a5994a19d0e7aef4e517933e6cd775230efbda938ecb |
| `nrg-ai/src/b0_privacy.js` (r3 + G1–G2) | 96e01f5a158427940c769f701690382c64e15ff7dae0298ba941f5b6c2b841f6 |
| `nrg-ai/src/a5_admin.js` (r3 + R1) | 1fc150e9820bb56837c17b9f37f6c913b27073ddfd9766cbe4b830dc9025c0cd |
| `nrg-ai/scripts/patch_whatsapp_2026_11_30.py` (NEW, 22 hooks, re-runnable) | 11e5e97c00951079cf73ece331bef1d5c811d8dedefa80cce38d9bf67bbb8897 |
| `nrg-ai/scripts/set_whatsapp_webhook.py` (NEW) | 76517b51b7d4e0f155c983d6ac4b35608954b6563a53556311d30535b349ba71 |
| `nrg-ai/scripts/test_whatsapp_local.mjs` (NEW) | 664ca4139d50d7a7ed7b53354d29d31be81479eb81e96edab744ace1ac0a7bc0 |
| `nrg-ai/scripts/journey_test.py` (r3 + `agent_whatsapp` step) | 6202d80a30f35e0bf4e8b8db3658f937fa640135e1703f7290a37cab56c79dc7 |

Also changed: `patch_b0_agent.py` and `module_drift.py` (module order now includes `b0_whatsapp`), and one assertion in `test_product_gaps_local.mjs` that now accepts the WhatsApp hand-off. All of these are in `frozen/`.

Note: Rome's r3 deploy copied r3's `journey_test.py` over the shared tree, which removed my WhatsApp step. I added it back on top of r3.

## Tests (run on the release build, offline)
```
test_whatsapp_local.mjs      ALL PASS (43/43)
  per-tenant admin (main + subaccount, one sender per tenant, token never shown); signature (unsigned / wrong token / sub token / AccountSid);
  filing (one client / shared line unattached / new lead from profile / retry once / cross-tenant); pending; window open + closed;
  templates pending / no consent / variables / ContentSid send / marketing block; STOP + re-consent; status callback; SMS-route hand-off;
  approval A1 + F1 4xx/5xx; draft card in/out of window; Today; export; set_whatsapp_webhook.py dry run + --apply against a mock Senders API
test_product_gaps_local.mjs  ALL PASS (111/111) · test_clients_list_local.mjs ALL PASS (48/48) · showings 272/272 · team 102/0 (earlier run, same modules)
journey (local --local-agent): product gaps, clients list and WhatsApp steps 3/3 PASS. The WhatsApp step skips on live until deployed (probe = 401).
node --check OK · JSC SYNTAX OK · eslint OK · lint_routes OK · build reproducible (2 builds, same sha)
```
**Not verified:**
- No browser click-through of the WhatsApp Today row or the draft card. The app.js parse check and the server checks passed. This is QA's next step.
- Nothing has run against real Twilio or Meta.

## After the deploy (in order)
1. Ops / Admin: add OIH's sender in Admin → Customers → NRG Agent WhatsApp senders:
   - number +1 343 459 4450
   - WABA 4771330069816906
   - display name Ottawa Ideal Homes
   - status **Pending**
2. Rome: run `python3 nrg-ai/releases/2026-11-30-whatsapp/frozen/scripts/set_whatsapp_webhook.py` first, then the same command with `--apply`.
3. Roozbeh sends a WhatsApp message to the number from his own phone. Ops checks it appears on Today under WhatsApp and gets no SMS reply, then sets the status to **Live**. Cleanup afterwards: his `ag_wa` row and his client row.
4. After Narges approves the template wording through Lux, Roozbeh submits the templates. Their ContentSids then go into the Admin card.
5. Before the first template send, record WhatsApp consent on each client concerned.

## Part 7 design notes
- Future tenants: create each tenant's own Twilio subaccount and WABA, then enter the subaccount SID and token in Admin. Twilio's Tech Provider route is a separate decision; see the Ops guide, Part G.
- Not built: WhatsApp for the after-hours autopilot (never), WhatsApp media sending, and reply drafting by the assistant from a Today WhatsApp row (the inline reply covers it for now).
