# NRG Agent — Phase 1 handover (written 2026-11-03 for the "NRG Agent deployment" chat)

Read this first, then the memory files it points to. Everything here was true at 2026-11-03 19:30 UTC.
Owner: Roozbeh (info@nrgtech.ca). First customer and test bed: Narges, Ottawa Ideal Homes (OIH).

## 1. What is live today

- **App:** https://app.nrgtech.ca, Phase 0 (chat with tools, Today, Clients, More, PWA). Served by the same Cloudflare
  Worker as nrgtech.ca (`nrgtech-site`, account NRGTech `628e448fe90763cb8231f80473b61353`), hostname-routed.
- **Source of truth:** `nrg-ai/src/worker.js`, built from modules by re-runnable patch scripts:
  `src/b0_agent_app.js` + `src/b0_agent_client.js` → `scripts/patch_b0_agent.py` (block `/* B0_AGENT_START */…END */`,
  after the A5 block). Admin tabs: `src/a5_admin.js` → `scripts/patch_a5_admin.py`. Edit the module, run its patch
  script, then the gates. Never edit worker.js by hand inside a block.
- **Deploy:** ONLY `zsh nrg-ai/scripts/deploy_worker.sh` (syntax → route lint → ESLint → rollback snapshot → upload →
  binding-count check → live self-tests → 39-step journey test → auto-rollback). **Claude cannot run it** (the auto-mode
  classifier blocks it as a production deploy): hand Roozbeh the command, he pastes the output. Before a deploy that
  follows a secret change, refresh `src/bindings.live.json` with `zsh scripts/fetch_bindings.sh` (16 bindings since 2026-11-03 20:40 UTC: AG_TOKEN_KEY, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY added); the gate compares
  counts. Never run `scripts/fetch_worker.sh` while local changes exist: it overwrites worker.js.
- **Chat model (switched 2026-11-03):** `AG_LIVE_CONFIG = "haiku55"` (Claude Haiku 5.5, medium effort, caching on,
  $0.00026/turn measured). `AG_ESCALATE_CONFIG = "sonnet55"` (low effort, cached) for requests matching `AG_HARD_RE`
  (long drafts, market write-ups, negotiation, analysis…) or > 600 chars, and for the "Try a better answer" retry
  (`POST /api/chat {better:true}`). Routed turns get an app note pinning them to the request. Each turn logs an
  `ag_events` row of type `chat_usage` (tokens, cost_usd, config, routed). Report:
  `NRGTech-Offer-Proposal/nrg-agent-cost-report.html` (artifact https://claude.ai/artifact/Q9a3HPAfdmejkCVBYCZPKm).
  Cost model and transcripts: `nrg-ai/evals/agent-cost-2026-11-03/`.
- **Admin:** nrgtech.ca/admin → Customers has "NRG Agent usage this month" per agent; `agCostAlert` emails info@ once per
  agent per month past CA$10 (`AG_ALERT_CAD`). Waitlist tab controls the beta gate (status `invited`).
- **Beta gate:** `AG_ALWAYS_ALLOWED` = info@nrgtech.ca, narges@ottawaidealhomes.ca, journey-test@nrgtech.ca; anyone else
  needs waitlist status invited/converted.
- **Tests and tools:** `scripts/agent_chat_probe.py [--config=sonnet5|sonnet55|haiku55|haiku55low] "msg" … ` runs a live
  scripted chat as journey-test@ and wipes its data (`!better` sends the retry). `scripts/agent_eval_convo.txt` = the
  10-turn benchmark. `scripts/journey_test.py` = the 39-step gate (step "NRG Agent app: sign-in and Today").
  Local: launch config `nrg-agent-local` (port 8791, node:sqlite stand-in for D1, no bindings, so chat can't run locally).
- **D1 tables:** ag_users, ag_login_codes, ag_sessions, ag_messages, ag_tasks, ag_clients, ag_notes, ag_memory, ag_events
  (`agEnsureTables`). Database `2be650e1-6b61-49ee-9d11-9e2fe4a8e3a7`, queryable with the deploy token
  (`scripts/env.sh` → `cf`, D1 query endpoint).
- **Worker secrets (18 bindings):** AG_TOKEN_KEY (sealed connection credentials), VAPID_PUBLIC_KEY + VAPID_PRIVATE_KEY (Web Push), TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN (2026-11-04), ANTHROPIC_API_KEY, RESEND_API_KEY, STRIPE_*, CALENDLY_EVENT_URL, PAGESPEED_API_KEY,
  **MS_CLIENT_ID, MS_CLIENT_SECRET, GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET** (added 2026-11-03, not yet read
  by any code). Secrets are set by Roozbeh with `zsh scripts/set_secret.sh NAME @ENVVAR` from
  `~/.config/nrgtech/credentials.env` (Claude is blocked from secret writes; give him the command).
- **Git:** repo at the working folder root, main, commit 683e9c5 (2026-11-03) holds nrg-ai + NRGTech-Offer-Proposal.
  No remote yet. Never commit `.claude/settings.local.json`.

## 2. Owner setup status (guide page https://claude.ai/artifact/D3JYTGf14WgBwMxbpKMKhw)

| Item | Status | Facts the build needs |
|---|---|---|
| Microsoft Entra app "NRG Agent" | DONE | Owned by **app.nrgtech@outlook.com** (personal MSA with a free Azure directory; move to an NRGTech directory before public launch; secret renews Nov 2028). Multitenant + personal accounts. Redirect `https://app.nrgtech.ca/api/connect/microsoft/callback`. Delegated Graph: offline_access, User.Read, Mail.ReadWrite, Mail.Send, Calendars.ReadWrite, Contacts.Read. Authority `common`. |
| Google Cloud project "NRG Agent" | DONE | Owned by info@nrgtech.ca (a Google account). Calendar, Drive, Gmail, People APIs on. Consent screen External, **Testing** (7-day token expiry until review). Test users: info@nrgtech.ca, roozbehabbasi.b@gmail.com, nshahsavarani@gmail.com (Narges). Web client redirect `https://app.nrgtech.ca/api/connect/google/callback`. Gmail restricted scopes: avoid in v1 (needs review + CASA). |
| Twilio | PAUSED at number purchase | Full-access account (info@nrgtech.ca), US$20 balance + auto-recharge. Buying the 613 number requires ID verification (Narges's licence). Reminder task fires 2026-11-04 10:00 EST. When done he saves TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_NUMBER (+1613…) in credentials.env and says "Twilio done". Leave the number unconfigured until the inbox exists. |
| Meta business verification | IN REVIEW (submitted 2026-11-03) | Unlocks a WhatsApp Business account; number, display name and templates come after, with Claude. Owner says "Meta verified". |
| Stripe / Cloudflare | DONE | Workers Paid confirmed (cron triggers now allowed). Live Stripe. |

Rule from the owner: **info@nrgtech.ca is THE account for everything NRG Agent** going forward.

## 3. Decisions and rules that bind Phase 1

- OIH is the **first tenant of the real product**, not a special case. Build per-tenant connections (each agent or
  brokerage with its own feed, mailbox, CRM keys) and configure OIH as the first row. **Do not port OIH's single-tenant
  code** from the OIH site Worker.
- **Follow Up Boss stays OIH's system of record** during the beta: import and read first; write notes/tasks back only
  after a few weeks of proven use. Narges's FUB account `royallepage436`; FUB has no standard birthday field (custom
  fields only). OIH's admin panel, HAI and client portal keep running; NRG Agent runs alongside, nothing moves wholesale.
- **Autopilot asks first**, except the first reply to a new web lead after 9 pm. Never send anything client-facing
  without the agent's tap. Standing OIH rule: Narges approves every client send.
- Model policy: Haiku 5.5 default for chat AND background jobs (per-job model map), Sonnet 5.5 only for the routed hard
  jobs. Re-run `agent_chat_probe.py` after any prompt or input-size change; keep history capped at 24 messages;
  summarise long tool results before they enter the conversation (Haiku's price jumps past 100K-token prompts).
- Wording: NRG Agent "learns your business", never "trains its model". MLS® with the ®. Canadian spelling, CAD.
- The app's email/sign-in address for Narges is narges@ottawaidealhomes.ca (already allowed in).

## 4. Phase 1 build order (OIH uses each piece as it lands)

1. **Tenant + connections model.** `ag_tenants` (id, name, segment, owner_user_id) and `ag_connections` (tenant_id,
   kind: microsoft|google|simplyrets|fub|twilio|whatsapp, status, encrypted token/credential JSON, scopes, connected_at,
   last_sync_at, error). Encrypt stored tokens with a Worker secret `AG_TOKEN_KEY` (owner sets it; AES-GCM via WebCrypto).
   Link ag_users to a tenant; OIH = tenant 1 with Narges as owner.
2. **Push notifications + cron.** VAPID key pair (owner sets `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY`), `ag_push_subscriptions`,
   subscribe from the PWA (service worker push handler already exists in `b0_agent_client.js`), a `scheduled()` handler
   in the Worker (DONE 2026-11-03: cron */5 live; add the trigger with the Workers schedules API using the deploy token,
   and keep the OIH-style guard so a failing job can't crash requests), to-do reminders at due time, **7:30 morning
   brief** (Haiku; overdue/today/follow-ups; push + in-app), evening wrap later. Mind the KV write-limit lesson from OIH
   (`project_kv_write_limit_incident`): cron state goes in D1, not KV.
3. **Outlook through the Entra app.** Routes `/api/connect/microsoft` (auth URL, state in D1) and
   `/api/connect/microsoft/callback` (code → tokens, store encrypted), refresh on use, "Connections" in More tab with
   connect/disconnect. First features: inbox triage of new mail (Haiku: who, what, urgency, suggested next step → cards +
   to-dos), reply drafts (agent taps Send; Mail.Send is granted), calendar read for Today. Narges connects her own
   mailbox by signing in; this replaces nothing in OIH's existing Graph app-permission sync.
4. **MLS per tenant (SimplyRETS).** OIH's existing SimplyRETS credentials become tenant 1's feed (owner supplies them
   into credentials.env; they live in the OIH site Worker's secrets today). Tools: `search_listings` (area/beds/price,
   RESO fields; `listingId` is the MLS® number to show, `mlsId` is internal), listing alerts matched to each client's
   saved criteria (cron, Haiku), link-outs to the OIH site listing pages. Reuse the OIH area/subtype lessons from memory
   (`project_near_search_areas`, `project_mls_number_display`), not the code.
5. **Follow Up Boss import (read-only).** `GET /v1/people` with `fields=allFields` → ag_clients with consent mapping
   (CASL: express only when FUB shows it), tags, stage, last activity; incremental sync by `updated`. Show "from FUB" on
   cards. Write-back (notes, tasks) is a later, separate decision.
6. **Then:** Google Calendar (same pattern as Microsoft, Testing-mode tokens expire weekly), Twilio SMS once the 613
   number exists (webhook → inbox; CASL express consent before any marketing text), WhatsApp after Meta clears.

For each step: build in the module, patch, gates, hand the deploy to the owner, test live with `agent_chat_probe.py`
and on Narges's phone, record cost from the meter, update `project_nrgtech_offer_2027.md`.

## 4b. Progress log

- **Library BUILT 2026-11-11 (src/b0_library.js + OIH worker endpoints): uploads per tenant, website-library connection (OIH's 21 backend documents via /api/nrg-agent/library keyed by NRG_AGENT_LEAD_KEY), find_files searches library + website + OneDrive and attaches to drafts; harness `scripts/test_library_local.mjs`; LIVE 2026-11-11 on both Workers (journey_test.py now expects the `library` connection kind). Memory: `project_nrg_agent_library.md`.**
- **Documents BUILT 2026-11-10 (src/b0_docs.js): PDF / Word / PowerPoint / HTML written inside the Worker, `create_document` (Sonnet writes the spec), `cma_report` (sold + active comps from the tenant feed), `list_documents`, Documents page, documents attachable to Outlook drafts; lint + `scripts/test_docs_local.mjs` green (files opened with pypdf / python-docx / python-pptx); LIVE 2026-11-11 (redeploy after a Sonnet `thinking` parameter fix; real PDF probed live). deploy_worker.sh now retries + syntax-checks the rollback snapshot and reruns the journey once before rolling back. Memory: `project_nrg_agent_documents.md`.**
- **Brand kit + email signature LIVE 2026-11-10 (deploy 39/39 + `seed_brand_oih.py` run, OIH tenant 1 verified).** Every Outlook send now appends the user's signature (generated in brand colours, uploaded image/.html, or pasted); owners upload logo/mark/fonts/files, get a Sonnet-made kit (palette, fonts, vector mark, wordmark, voice), download social/email PNGs composed in the browser, and switch the app icon to their mark (`/manifest.webmanifest?t=`). Chat tool `create_brand_kit`. Memory: `project_nrg_agent_brand.md`.
- **Step 5 LIVE + committed 2026-11-09 (297ff53); pre-ads build steps 1, 3, 4, 5 all live.** Owner items open: step 2 Parts B–D, UptimeRobot monitors, ad-platform secrets when campaigns start, Stripe live checkout test.
- **Step 4 LIVE + committed 2026-11-09 (847a95a). Step 5 (ad attribution on trials + subscriptions, /nrg-agent/started conversion page with optional Google Ads / Meta pixel secrets, Open Graph images, real app screenshots on /nrg-agent via /assets from R2) BUILT 2026-11-09, AWAITING deploy + `scripts/upload_assets.py`.** Details in `project_nrgtech_offer_2027.md` "Step 5".
- **Step 3 LIVE + committed 2026-11-09 (1e6ed42). Step 4 (health endpoint /api/health for an external uptime monitor; deduped alert emails for cron errors, chat errors, per-agent US$2/day and platform US$25/day AI spend) BUILT + locally verified 2026-11-09, AWAITING deploy; owner then adds UptimeRobot monitors.** Details in `project_nrgtech_offer_2027.md` "Step 4".
- **Step 1 LIVE + committed 2026-11-05 (d601c2a). Step 3 (export, delete, 30-day purge, trial caps, sign-up honeypot + IP limit, in-app Help) BUILT + locally verified 2026-11-09, AWAITING deploy.** Details in `project_nrgtech_offer_2027.md` "Step 3". Step 2 (Google/Microsoft verification) is with the owner.
- **Go-live LIVE 2026-11-05 (commit 91c5e29).** Step 2 (OAuth verification) is the owner's: `NRG-AGENT-STEP2-VERIFICATION-GUIDE.md`. **Step 1 (self-serve onboarding checklist + connections: FUB, Mailchimp, texting number purchase, website lead key, MLS® feed request, team invites) BUILT + locally verified 2026-11-05, AWAITING deploy** together with the rewritten /privacy and /terms. Details in `project_nrgtech_offer_2027.md` "Step 1".
- **GO-LIVE build (free 14-day trial replaces the waitlist, NRG Agent tiers purchasable, app access gate + paywall + "Your plan" card, trial reminder emails, admin trial view): BUILT + locally verified 2026-11-05, AWAITING `deploy_worker.sh` (no new secrets).** Details in `project_nrgtech_offer_2027.md` section "GO-LIVE build". Launch-tier OIH connections (GBP, Canva, Instagram/Facebook, DocuSign, task sync, Slack) and WhatsApp (after Meta) come next.

- **Steps 10 (routes), 11 (portal lead emails), 12 (evening wrap): LIVE 2026-11-04 (routes verified live)** (memory "Phase 1 step 10" and "steps 11 + 12"). After these: Launch-tier connections (GBP, Canva, Instagram/Facebook, DocuSign, tasks sync, Slack), then go-live work. (memory "Phase 1 step 10").
- **Step 9 (Mailchimp consent sync): LIVE 2026-11-04, awaiting Narges's Mailchimp API key in Admin → Customers** (memory "Phase 1 step 9"). Next: 10 Google Maps routes, 11 Realtor.ca lead emails, 12 evening wrap, then Launch-tier.
- **Step 8 (OneDrive: find_files + email attachments): LIVE 2026-11-04; needs Files.Read.All on the Entra app + Narges's Reconnect** (memory "Phase 1 step 8").
- **Step 7 (website leads + first reply + after-hours autopilot): LIVE 2026-11-04 on both sides (NRG Agent + OIH site)** (no new NRG Agent secrets; staff make the tenant's lead key in Admin → Customers; the OIH site posts leads with secret NRG_AGENT_LEAD_KEY — see memory 2026-11-04 evening entry). Remaining OIH pipeline: 8 OneDrive, 9 Mailchimp, 10 Google Maps, 11 Realtor.ca lead emails, 12 evening wrap; then Launch-tier connections; then the go-live/subscriber work.
- **Step 6b (Twilio SMS) + triage-resilience fix: LIVE 2026-11-04 (18 bindings, 39/39); staff set the tenant's number in Admin → Customers (webhook set automatically).** Details in `project_nrgtech_offer_2027.md` (2026-11-04 later entry).
- **Step 6a (Google Calendar): LIVE 2026-11-04 (39/39; owner/Narges still to connect a Google account)** (no new secrets; same OAuth pattern as Microsoft; events merged on Today/brief/list_events; 7-day test-mode token limit surfaces as Reconnect). Twilio and WhatsApp still wait on the owner's ID verification and Meta review.
- **Step 5 (Follow Up Boss read-only import): LIVE 2026-11-04; Narges's 526 contacts imported; sync hardened (lock + per-page cursor) and FUB price → budget only ≥ $50K after live findings; one-off cleanup scripts `dedupe_fub_clients.sh` / `fix_fub_budgets.sh` (owner-run; Claude cannot write to live D1)** (no new secrets; staff paste the FUB API key in Admin → Customers; imports into the tenant owner's clients; details in `project_nrgtech_offer_2027.md` "Phase 1 step 5"). Write-back (notes/tasks) is a separate later decision.
- **Step 4 (MLS® per tenant, SimplyRETS): LIVE 2026-11-04; OIH feed CONNECTED (tenant 1, Ottawa preset) and probed live with `scripts/feed_probe.py 1`.** Feed facts that bind every later MLS feature: queries carry `counties=Ottawa`; `type=` is a loose class filter so rows are checked against `property.type`; rentals hide under CND/RES with monthly prices; `mls.originalEntryTimestamp` is the listing date (listDate is null). Details in `project_nrgtech_offer_2027.md` "Phase 1 step 4" + the 2026-11-04 feed note. (no new secrets; staff set each tenant's feed in Admin → Customers; details in `project_nrgtech_offer_2027.md` section "Phase 1 step 4"). Step 5 (FUB) should reuse the same staff-managed tenant connection pattern (`agAdminSetFeed` as the model) for the FUB API key.
- **Step 3 (Outlook via Entra): LIVE 2026-11-03 (39/39; awaiting the first real mailbox connection by the owner, then Narges)** (no new secrets; details in `project_nrgtech_offer_2027.md` section "Phase 1 step 3"). Pattern for Google (step 6): copy agConnectStart/agConnectCallback/agMsAccessToken with Google's endpoints; store through agConnectionSave; read through agConnectionGet.
- **Step 2 (push + cron): LIVE 2026-11-03 (16 bindings, cron */5 set, 39/39)** (VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY secrets, cron trigger via scripts/ensure_cron.sh inside deploy_worker.sh; details in `project_nrgtech_offer_2027.md` section "Phase 1 step 2"). Background jobs use `agPushUser(env, userId, payload)` to notify and `agJobUsage` to meter cost.
- **Step 1 (tenant + connections model): LIVE 2026-11-03 (39/39, AG_TOKEN_KEY set, 14 bindings; OIH = tenant 1 verified in D1).** See `project_nrgtech_offer_2027.md`
  (section "Phase 1 step 1") for the schema, helpers (`agConnectionSave/Get/…`), API routes and the owner's pre-deploy steps
  (new secret `AG_TOKEN_KEY`, then `scripts/fetch_bindings.sh`, then `deploy_worker.sh`). The journey gate now fails without
  `AG_TOKEN_KEY`. Steps 3–6 store credentials ONLY through `agConnectionSave` and read them ONLY through `agConnectionGet`.

## 5. Pointers

- Memory (shared by every chat in this folder): `project_nrgtech_offer_2027.md` (the long NRG Agent log, newest at the
  bottom), `project_nrgtech_chat_group_layout.md`, OIH facts in `project_admin_crm_panel.md` (FUB, Calendly, D1
  `oih-admin-db`), `project_m365_mailbox_sync.md` (how OIH reads Narges's mailbox today), `project_commercial_mls_integration.md`
  and `project_near_search_areas.md` (SimplyRETS behaviour), `project_oih_crm_features_2026_10.md` (FUB custom fields).
- Proposal the owner approved: https://claude.ai/artifact/Sex6PMnixGYvBXwYMn1wET (connections table with honest
  Beta/Launch/Later status, autopilot ladder, roadmap weeks 1–3 foundations, 4–10 founding beta with Narges first).
- Setup guide page for the owner: https://claude.ai/artifact/D3JYTGf14WgBwMxbpKMKhw. Chat merge handover from
  2026-10-29 with all older open items: `_claude-backup/chat-merges/2026-10-29-nrgtech/HANDOVER.md`.
- Owner working style: sample first, approve, then build; one thing at a time; he runs deploys and secret writes; step-
  by-step instructions for anything in a console; never paste keys in chat.
