# NRG Agent: transaction forms + e-signature, inside view (Tech, 2026-11-20)

Read-only assessment of how NRG Agent (`nrg-ai/src/b0_agent_app.js` and siblings, one Worker `nrgtech-site`) is built today and where a forms / e-sign integration (SkySlope Forms, Lone Wolf, DocuSign) would plug in. No code was changed. Line numbers are from the working copy on 2026-11-20 (worker.js last patched 2026-11-11).

Headline: the connection, tool, approval, document, R2 and webhook frameworks all exist and are generic enough to take two new connection kinds (`docusign` OAuth, `skyslope` API key) and four new tools without restructuring. What does not exist: a structured "deal" record (clients hold name/email/phone/consent only), any PDF *reading or form-filling* (the engine writes PDFs from scratch), and vendor-specific OAuth constants. The recommended shape is "the vendor fills and signs, NRG Agent collects the data, asks for the tap, and tracks status".

---

## 1. Connections framework

| Piece | Where | What it does |
|---|---|---|
| Kind registry | `b0_agent_app.js:22-32` `AG_CONNECTION_KINDS` | `{kind, label, scope: "tenant"\|"user", stage}`; 9 kinds today (simplyrets, microsoft, google, fub, website, mailchimp, twilio, whatsapp, library) |
| Table | `:69-70` `ag_connections` | `tenant_id, user_id (NULL for tenant-scope), kind, status (not_connected\|connected\|error\|disconnected), account, scopes, cred_enc, meta_json, connected_at, last_sync_at, error`; unique on `(tenant_id, kind, COALESCE(user_id,0))` |
| Encryption | `:295-323` `agTokenKey/agSeal/agOpen` | AES-GCM (WebCrypto) under the `AG_TOKEN_KEY` Worker secret; AAD = `"ag_connections:<tenant>:<kind>:<user>"` (`:327`) so a ciphertext cannot be moved between rows |
| Save / read | `:352-377` `agConnectionSave`, `agConnectionGet` | Save seals `data.credentials` (any JSON) and upserts; Get returns `{credentials, meta, account, scopes}` or `null` when not `connected`; a failed unseal flips the row to `error` |
| Error / touch / disconnect | `:379-392` | `agConnectionError` (status error + message), `agConnectionTouch` (last_sync_at), `agConnectionDisconnect` (wipes `cred_enc`) |
| User-facing list | `:332-349` `agConnectionPublic/List` | Per-kind status text is an if-chain (`:335-341`); unknown kinds fall back to `row.account`; `managed` flag marks staff-set kinds |
| OAuth start | `:1545-1558` `agConnectStart` | **Hard-coded allow-list `microsoft`/`google`** (`:1546`); state row in `ag_oauth_states` (`:73`), 302 to the vendor; route `GET /api/connect/<kind>` (`:2857`) |
| OAuth callback | `:1566-1600` `agConnectCallback` | Same allow-list (`:1569`); state must match user + kind and be < 15 min; code → tokens → `/me` lookup → `agConnectionSave` with `{access_token, refresh_token, expires_at}`; route `/api/connect/<kind>/callback` (`:2838`) |
| Refresh | `:1602-1613` `agMsAccessToken` | Refresh when within 60 s of expiry, write back through `agConnectionSave`, flip to error "Reconnect" when refresh fails; Google is a copy of the same pattern |
| API-key kinds | `:749` `POST /api/setup/fub` → `:1418-1428` `agFubConnect` | Validates the key against the vendor (`/identity`), then `agConnectionSave(..., {id:null}, "fub", {credentials:{api_key}})` (tenant scope); Mailchimp `:1264`, library `b0_library.js:142`; staff-managed variants in Admin → Customers (`:653` `agAdminSetFeed`) |
| Client UI | `b0_agent_client.js:670` `CONNECTABLE` | Only `microsoft`/`google` get a Connect/Reconnect button; API-key kinds have paste forms (`:316`, `:323`, `:362`) |
| Platform secrets | `nrg-ai/src/bindings.live.json` | 25 bindings today (23 secrets + D1 `DB` + R2 `FILES`); vendor client ids/secrets live here (`MS_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_ID`, …) |
| Exposure to tools | `:2649` `agChat` → `agSystemPrompt` `:2555-2580` | `user._outlook`, `user._feed`, `user._fub`, `user._sms`, `user._drive` flags are computed before the loop and switch prompt paragraphs + tool `can_send` |

**Can DocuSign (auth-code + refresh) and SkySlope (API key) be added without restructuring?** Yes. Concretely:

1. `AG_CONNECTION_KINDS`: add `{ kind: "docusign", scope: "user", stage: "launch" }` and `{ kind: "skyslope", scope: "tenant" (or user, see §6), stage: "launch" }`.
2. `agConnectStart/agConnectCallback`: extend the two allow-lists, add an `AG_DS` const (auth base `account-d.docusign.com` sandbox / `account.docusign.com` prod, token endpoint, scopes `signature extended`), and after the token call `GET /oauth/userinfo` to store `account_id` + `base_uri` in `meta` (every later API call needs them). Clone `agMsAccessToken` as `agDsAccessToken`. Two new Worker secrets (`DOCUSIGN_CLIENT_ID`, `DOCUSIGN_CLIENT_SECRET`) set by Roozbeh with `scripts/set_secret.sh`, then `scripts/fetch_bindings.sh` so the deploy gate's binding count (25 → 27) matches.
3. SkySlope: `POST /api/setup/skyslope` modelled on `agFubConnect` (validate with one vendor call, seal the key). Note SkySlope's public API uses a per-call HMAC/auth-token handshake rather than a plain bearer key (Research to confirm the exact flow); it still fits `credentials: {…}` as sealed JSON.
4. `agConnectionPublic` text branch, `CONNECTABLE` map on the client, a system-prompt paragraph keyed on `user._esign`, and the journey-test redirect check (`scripts/journey_test.py:376-381` pattern).

Nothing in the table or sealing changes.

## 2. Tool framework and the approval gate

| Piece | Where |
|---|---|
| Tool declarations | `:2269-2305` `AG_TOOLS` (Anthropic `input_schema` objects, 22 tools) |
| Dispatch | `:2364` `agRunTool(env, user, name, input, cards)`: an if-chain on `name`; returns JSON for the model, pushes UI cards into `cards` |
| Loop | `worker.js:16218` `runClaudeToolLoop`: max **8 rounds**, each tool result clipped to 60 000 chars; called at `:2649` with the chat config (Haiku 5.5 default; Sonnet 5.5 with `thinking: between_tools` for hard turns, `:11-14`) |
| Test harness | `:2875` `POST /api/tools/run` (journey-test user only) runs any tool by name; this is how the journey test exercises tools without the model |
| Cards that carry files | `draft` card `:2463` (`attach: [{id}|{doc}]`), `document` card `:2531`, `files` card `:2490` |
| Attachments resolved at send time | `:1470` `agAttachmentsFor`: `lib:`/`api:` ids → library, `doc` → `ag_documents` row, else OneDrive; `AG_ATTACH_MAX` 3 MB (`:1452`); bigger files become links |

**Approval gate, two mechanisms:**

- *Chat drafts* (`draft_message`, `:2453-2467`): the tool never sends; the card has a Send button only when `can_send` (Outlook/SMS connected and a valid recipient). The tap is a browser `confirm()` then `POST /api/mail/send` or `/api/sms/send` (`b0_agent_client.js:494-500`) → `agMailSend` `:1736` (Graph `/me/sendMail`, signature appended). The draft itself is persisted only inside `ag_messages.cards_json`.
- *Lead first replies* (and anything that should wait on Today): `ag_approvals` `:76` (`kind email|text, to_addr, subject, body, context, client_id, lead_source, status waiting|sent|dismissed, auto`), created in `agLeadProcess` `:926`, listed on Today (`:2741`), sent by `agApprovalSend` `:967-978` which **dispatches on `kind`** (email → `agMailSend`, otherwise `agSmsSend`), API `/api/approvals/<id>/send|dismiss` `:980-989`, push notification `:934`. The chat can rework a waiting approval via `body.approval_id` (`:2637`). Autopilot (`:930-931`) only fires for this lead path, after hours, when the owner switched it on and consent is not `none`.

**Where the four tools fit**

| Tool | Type | Pattern to copy |
|---|---|---|
| `find_forms` | read-only, returns a `files`-style card of the vendor's form catalogue (or the tenant's templates) | `find_files` `:2483` + `agLibSearch` scoring |
| `prefill_form` | creates a *draft* (vendor draft envelope / SkySlope form instance, or our own deal sheet) and a `document`-style card with Open/Review; writes an `ag_forms` row | `create_document` `:2528` + `agDocStore` `b0_docs.js:499` |
| `send_for_signature` | **never sends**: inserts an `ag_approvals` row with a new `kind: "esign"` (to_addr = signer list, subject = form name, context = deal summary, `form_id`), pushes a Today card | `agLeadProcess` `:926` |
| `signature_status` | read-only; reads `ag_forms.status` (updated by webhook/cron), optionally refreshes from the vendor | `check_inbox` `:2501` |

Yes, "send for signature" sits naturally behind the same gate: add an `esign` branch to `agApprovalSend` `:970-973` that calls the vendor "send envelope" API, and an explicit guard so the autopilot path can never reach it (`if (a.kind === "esign" && auto) return {error}`; today autopilot is lead-only anyway). The existing confirm dialog + push + Today list + dismiss all come for free. The agent's *own* signature on a form is never automated: they sign in the vendor's UI; NRG Agent only prepares and sends.

## 3. Data available for prefill, and what is missing

**Clients** (`ag_clients` `:64` + migrations `:102`): `name, email, phone, kind (buyer/seller/…), stage, areas, budget, details (free text), consent_type/note/at, last_contact_at, fub_id, source, tags, fub_updated, fub_json (raw FUB person, incl. custom fields)`. No structured mailing address, no legal/full name split, no date of birth, no second buyer/spouse, no lawyer, no ID details. Leads from the site (`:881`) and SMS (`:1050`) add only name/email/phone.

**Users / tenants** (`:59`, `:68`): user `email, name, brokerage (free text), sig_json`; tenant `name, slug, segment, settings_json`. No RECO registration number, no brokerage legal name/address/phone/registration, no trust-account or deposit-holder details.

**Property** (`agListingSimple` `:470-478`): `mls (listingId), mlsId, address, city, area, price, beds, baths, sqft, type, photo, sold_price/date, listed, dom, status, lease, url`. Not mapped (and per `project_mls_field_coverage` mostly absent from the SimplyRETS feed): legal description, PIN/ARN, lot dimensions, taxes/year, inclusions/exclusions (chattels), possession date, condo corporation/fees, listing brokerage. Seller names are never in a feed. `cma_report` subject (`b0_docs.js:590-610`) uses `address, area, type, beds, baths, sqft, notes` only.

**Gap table for the three OREA forms**

| Field group | APS (100/101) | BRA (300) | Listing (200) | Have today |
|---|---|---|---|---|
| Buyer(s)/Seller(s) legal names, all parties | yes | yes | yes | one name string per client |
| Party mailing address, phone, email | yes | yes | yes | email/phone only |
| Property address, legal description, PIN | yes | area only | yes | address + MLS only |
| Purchase price, deposit (amount, "herewith/upon acceptance", holder) | yes | – | list price | price only |
| Irrevocable date/time, completion date, requisition date | yes | – | – | none |
| Chattels included / fixtures excluded / rental items | yes | – | yes | none |
| Conditions (financing, inspection, status cert, lawyer review) + dates | yes | – | – | none |
| Term / expiry / holdover, commission rate, property type and area | – | yes | yes | kind/areas/budget (rough) |
| Brokerage name/address/phone, registrant name, RECO #, trust account | yes | yes | yes | `brokerage` free text |
| Buyer's / seller's lawyer | yes | – | yes | none |
| FINTRAC ID verification | yes (separate form) | – | yes | none |
| Signing method, witness, date signed | handled by e-sign | | | n/a |

**Proposed minimal "deal" record (D1, created in `agEnsureTables` `:57-105`)**

- `ag_deals (id, tenant_id, user_id, kind buy|sell|lease, status draft|offer|conditional|firm|closed|dead, property_address, property_mls, legal_description, pin, price, deposit_amount, deposit_when, deposit_holder, irrevocable_at, completion_date, requisition_date, chattels_json, exclusions_json, rentals_json, conditions_json [{type, deadline}], commission_json, term_start, term_end, holdover_days, notes, created_at, updated_at)`
- `ag_deal_parties (id, deal_id, client_id NULL, role buyer|seller|co_buyer|lawyer|lender|other_agent, legal_name, email, phone, address, signer INTEGER, order INTEGER)`
- `ag_forms (id, tenant_id, user_id, deal_id, vendor docusign|skyslope|lonewolf, vendor_id (envelope/transaction id), form_code (e.g. OREA-100), title, status draft|sent|viewed|signed|declined|voided, signed_key (R2) NULL, sent_at, completed_at, last_event_at, meta_json, created_at, updated_at)`
- Extend `ag_users` with `reco_number, brokerage_json {legal_name, address, phone, registration}`; extend `ag_clients` with `legal_name, address_json, lawyer_json` (or keep lawyer as a party row).

Tools: `save_deal` / `find_deals` (same style as `save_client`), and `prefill_form` reads deal + parties + user/tenant, reports the **missing-field checklist** before anything goes out (Sonnet with `thinking` for the mapping, per the standing rule).

## 4. Documents engine: fill or generate?

Generate only. `b0_docs.js:1-7` states it: PDF, Word, PowerPoint and HTML are written from a JSON spec with no library; the PDF writer (`agDocPdf` `:169`) emits objects itself with Helvetica AFM widths (`:8`), decodes PNG (`:49`) and sizes JPEG (`:83`). There is no PDF parser, no AcroForm model, nothing that reads an existing PDF. Output goes to R2 `docs/<tenant>/<user>/<id>.<ext>` (`agDocStore` `:499-505`) with an `ag_documents` row (`b0_agent_app.js:81`), served by `/api/documents/<id>/file` (`:641+`), 25/day cap (`:12`).

**If we must fill PDFs in the Worker:** `pdf-lib` (pure JS, no Node deps, AcroForm `getForm().getTextField(...).setText`) is the only realistic choice; its minified UMD build is roughly 1 MB raw / ~300 KB gzipped (to verify at build time). Constraints:

| Constraint | Today | With pdf-lib |
|---|---|---|
| Script size | `worker.js` 2.32 MB raw, 860 KB gzipped | ~3.3 MB / ~1.2 MB gzipped; Workers Paid limit is 10 MB compressed (free is 3 MB). Plan is **Workers Paid** (handover §2: "Workers Paid confirmed"), so it fits |
| How it gets in | single file uploaded by `deploy_worker.sh:41` (`main_module` metadata, no bundler) | a patch script splices the minified source between markers; the ESLint gate (`eslint_check.sh`) must be told to skip that block; the "no `\u` escapes in patch files" rule means the library is read as bytes, not pasted into a Python string |
| CPU time | default 30 s per request on Paid (no `limits.cpu_ms` in `metadata.json`) | filling a 10-page AcroForm is ~100-300 ms; fine. Flattening with embedded fonts is heavier but still well inside |
| Memory | 128 MB | fine for < 5 MB PDFs |
| Rollback snapshot | `deploy_worker.sh:23-37` retries the download and syntax-checks it | larger file, same mechanism |

**But the real blocker is licensing, not code:** OREA standard forms are licensed to members through the forms vendors (WEBForms/Lone Wolf, SkySlope Forms); NRGTech cannot host blank OREA PDFs in R2 or fill them outside a licensed platform (Research to confirm the current OREA/vendor terms). So the pragmatic design is **vendor-side fill**: either the forms vendor's API takes field values, or DocuSign templates (the brokerage uploads its own licensed form into *its* DocuSign account; we pre-fill template text tabs through `envelopes` with `templateRoles[].tabs`). Then the Worker needs no PDF library at all, and the signed PDF comes back from the vendor as bytes we can store or merely link.

## 5. Inbound webhooks already in the Worker

| Source | Route | Verification | Tenant routing |
|---|---|---|---|
| Twilio SMS | `POST /api/sms/twilio` `:2836` → `agSmsInbound` `:1037-1060` (public, before auth) | HMAC-SHA1 over URL + sorted params, constant-time compare (`agTwilioSignatureOk` `:1026-1035`); 503 when Twilio secrets missing | by the `To` number against `ag_connections.account` (`:1048`) |
| Stripe | `POST /api/stripe/webhook` `worker.js:21282` → `handleStripeWebhook` `:14028` | `verifyStripeSignature` `:10317`: `t.<rawBody>` HMAC-SHA256 vs `v1`, `timingSafeEqual`; raw body read before JSON parse | n/a (platform) |
| Website leads | `POST /api/leads/in` `:2837` → `agLeadInbound` `:881-896` | bearer key, hashed lookup in `ag_connections.scopes` (`:866`) | by the key's row |
| Microsoft Graph | none; mail is **polled** every 5 min by the cron (`agRunJobs` `:2004-2040` → `agMailSync`) | | |

Pattern to reuse for **DocuSign Connect**: public route next to `:2836` (`POST /api/esign/docusign`), read `request.text()` first, HMAC-SHA256 with the Connect secret (a new Worker secret) compared base64 against `X-DocuSign-Signature-1` with the same constant-time compare, then route by `envelopeId` → `ag_forms.vendor_id` (tenant/user come from that row), update `status`, push the agent (`agPushUser`), and on `completed` optionally fetch the combined PDF into R2. Always answer 200 quickly; do the heavy work in `ctx.waitUntil` (the fetch handler would need `ctx` passed down; the scheduled handler already uses `waitUntil` at `worker.js:21512`). For SkySlope/Lone Wolf, if there is no webhook, add a `forms_status` job to `agRunJobs` (per user, every 5 min, cursor in `ag_connections.meta_json`); state in D1 only (this Worker has no KV binding at all, so the KV write rule is moot here).

## 6. Risks and constraints

- **"Never signs, never sends offers" rule.** Today the system prompt says "you never send anything yourself" (`:2569`) and the autopilot path is lead-reply only (`:930`). Add: an explicit `kind !== "esign"` guard in the auto path, a prompt paragraph ("prepare and ask; the agent taps Send for signature; you never sign for anyone; offers go out only after the agent's tap"), and keep the agent's own signing inside the vendor UI. Also a server-side rule that `send_for_signature` refuses when the missing-field checklist is not empty.
- **PIPEDA / storage.** Signed PDFs are the brokerage's record (RECO retention sits with the brokerage's own system, typically the forms vendor; Research to confirm the years). Recommendation: NRG Agent stores *status + a link* by default and keeps a copy in R2 (`docs/<tenant>/<user>/forms/…`) only when the agent asks, so the export (`/api/account/export` `:2182`) and delete + 30-day purge (`:2188`, `agJobPurge` `:2160`, `agDocPurge` `b0_docs.js:526`) paths already cover it. Party data in `ag_deals` is personal information of non-users (buyers, sellers, lawyers): same consent note pattern as `ag_clients`, exportable, purged with the account.
- **Multi-tenancy.** Vendor *app* credentials are platform secrets; per-agent tokens/keys are sealed per `(tenant, kind, user)` with AAD binding (`:327`). DocuSign is per registrant (scope `user`); a forms vendor key may be per brokerage (scope `tenant`) or per agent (scope `user`): decide per vendor, both are supported by the registry.
- **Cost per transaction.** DocuSign: envelopes are billed to the *agent's* DocuSign plan when they connect their own account (zero marginal cost to NRGTech; pass-through); using an NRGTech-owned DocuSign account instead means per-envelope fees NRGTech must price in. Forms vendors: usually part of the agent's board/brokerage membership; API access is partner-gated (Research). Model cost: prefill mapping on Sonnet with thinking ≈ US$0.02-0.05 per form; status/finder tools on Haiku are negligible (~US$0.0003/turn, `:11-14`).
- **Deploy gate.** Each new kind must be added to the journey test (connect redirect check like `journey_test.py:376-381`, `/api/tools/run` calls for `find_forms`/`signature_status` with a stub or sandbox, the Customers-tab expectation at `:171` if staff-managed); new secrets change the binding count (`fetch_bindings.sh` before deploy); a local harness `scripts/test_forms_local.mjs` in the `test_docs_local.mjs` style. Vendor sandboxes (DocuSign developer account) are needed before the journey can exercise a real send; until then the step runs against a stub.
- **Engineering limits.** 8-round tool loop (`worker.js:16222`) means "find → prefill → send" must fit in one turn or be two turns; tool results are clipped at 60 k chars (keep form catalogues summarised); Worker size growth only if we inline a PDF library (avoid, see §4).

## Effort, in phases

| Phase | Needs | Scope | Rough effort |
|---|---|---|---|
| **1. Deal record + prefill data (no vendor access)** | nothing external | `ag_deals`/`ag_deal_parties`/`ag_forms` tables, `reco_number` + brokerage fields, `save_deal`/`find_deals`/`prefill_form` (checklist + JSON payload + our own "deal sheet" PDF via the existing engine), Deal card, journey step, local harness | ~1 week |
| **2. DocuSign** | DocuSign developer account + integration key + Connect secret (Roozbeh sets 3 secrets) | `docusign` kind (OAuth start/callback/refresh/userinfo), template-based `send_for_signature` behind `ag_approvals` kind `esign`, Connect webhook, `signature_status`, Today/push, optional signed copy to R2, journey + harness | ~1 week after sandbox access |
| **3. Forms vendor (SkySlope Forms / Lone Wolf)** | partner API access (gated; Research) | `skyslope` (or `lonewolf`) kind, `find_forms` against the vendor catalogue, vendor-side fill from the deal record, hand-off to its e-sign or to DocuSign | 1-2 weeks once credentials and docs are in hand; unknown until Research confirms the API exists for independents |

Phase 1 is useful on its own (the agent dictates deal facts on the phone, NRG Agent keeps the checklist and the deal sheet), and it is the input every vendor path needs.
