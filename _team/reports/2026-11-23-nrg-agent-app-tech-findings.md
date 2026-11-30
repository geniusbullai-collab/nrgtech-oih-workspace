# NRG Agent app: tech findings for B8, B9, B10, team + assignment, FUB write-back (Tech, 2026-11-23/24)

Investigation only: nothing user-visible built, nothing deployed, no lock taken. New file: `nrg-ai/scripts/module_drift.py`. Line numbers refer to `nrg-ai/src/*.js` as of live build `2026-11-23T18:59:51Z`.

## 1. Build safety: the module drift check
`python3 nrg-ai/scripts/module_drift.py [--no-fetch] [--keep-live] [--show b0_docs|rest] [--all]`
- It calls `fetch_worker.sh` (same backup + `bindings.live.json` snapshot), copies the live code to `src/worker.live.js` and then **puts the local `src/worker.js` back unchanged**, so other chats' local builds survive. Use `--keep-live` for the pre-deploy flow.
- The modules have no markers of their own, so it splits the live B0 block on each module's first line (same order as `patch_b0_agent.py`). It strips `AG_BUILD` and the icon constants, then diffs each module against its local file. It also checks that local `worker.js` was built from the current module files (catches a stale build) and diffs the rest of `worker.js` outside B0.
- Exit codes: 0 = all the same, 1 = drift or a missing boundary, 2 = fetch failed.
Output now (2026-11-24; `src/worker.js` sha1 was the same before and after):
```
live build: 2026-11-23T18:59:51Z   local worker.js build: 2026-11-23T18:59:51Z
b0_deals same | b0_agent_app same | b0_brand same | b0_docs same | b0_library same | b0_agent_client same   (local build also same for all)
rest of worker.js  same        bindings snapshot: 25
RESULT: all B0 modules match live
```
**Meaning:** the uncommitted `git diff nrg-ai/src` (app +64, client +187, docs +3) is **already live** (deals Phase 1, deployed 18:59 UTC). It is not half-done work, but it is uncommitted. Any edit the forms or docs chats make from now on shows up as "differs". The binding count is **25**, not the 9 in my charter; the gate compares against `bindings.live.json`.

## 2. B10 Archive: Microsoft Graph scopes
- The app requests `offline_access openid profile User.Read Mail.ReadWrite Mail.Send Calendars.ReadWrite Contacts.Read Files.Read.All` (`b0_agent_app.js:1468-1469`). Mail.ReadWrite has been in the list since step 3 (2026-11-03), and the Entra app lists it (handover §2). The callback stores the scopes Microsoft actually granted in `ag_connections.scopes`, in plain text, not sealed (`:1617`). Refresh keeps them (`:1627-1638`).
- So **`POST /me/messages/{id}/move {"destinationId":"archive"}` works with today's consent; no new scope and no re-consent are needed.** "archive" is a well-known folder name on Exchange Online and outlook.com.
- **Not verified:** the scopes stored on Narges's own row. My read-only D1 SELECT was blocked by the permission classifier. Ops can check `SELECT user_id, scopes FROM ag_connections WHERE kind='microsoft'`.
- Fallback if a row lacks the scope: add `agMailWriteReady(conn)` = `/Mail\.ReadWrite/.test(conn.scopes)`, modelled on `agDriveReady` (`:1474`). Without it, show "Reconnect Outlook in More to archive in Outlook too". The existing refresh token keeps working meanwhile. Do NOT add scopes to `AG_MS.scopes`: refresh sends that list (`:1583`), so an un-consented scope could break refresh for older rows.
- Proposal:
  - Extend `POST /api/mail/<id>/status` (`:1814-1818`, whitelist `new|done|ignored`) with `archived`. It sets `ag_mail.status='archived'` immediately.
  - When the scope is present, it then does a best-effort move in `ctx.waitUntil`. A 404 (no Archive folder) or 403 becomes a note and is never an error.
  - The move gives the message a new Graph id. That is harmless: the row is already archived, and sync only reads `mailFolders/inbox` (`:1709`).
  - Add an "Archive" button beside "Done" (`b0_agent_client.js:562`).

## 3. B8 in-app viewer: document serving, CSP, iframe
- **`GET /api/documents/<id>/file`** (`b0_docs.js:644-651`; another chat owns this file, read only):
  - Auth is the `ag_session` cookie (HttpOnly, Secure, SameSite=Lax, `b0_agent_app.js:273`), and only the owner's rows are served (`AND user_id = ?`).
  - pdf and html are served `inline`; docx and pptx are always `attachment`; `?dl=1` forces attachment.
  - Response CSP: `default-src 'none'; img-src https: data:; style-src 'unsafe-inline' fonts; font-src gstatic`. No X-Frame-Options, no frame-ancestors.
  - The deal sheet URL is the same route (`agDocPublic`, `b0_docs.js:510`). Library files (`b0_library.js:110`) send CSP `default-src 'none'; sandbox`.
- **The app shell** (`html()`, `b0_agent_app.js:2856`) sends `X-Frame-Options: DENY` and Referrer-Policy, and **no CSP**. Loading PDF.js from cdnjs is therefore allowed. DENY only stops other sites framing the shell. File responses carry no frame header, so a same-origin `<iframe src=/api/documents/N/file>` is allowed.
- **Risks to test in the browser before choosing:**
  - iOS Safari and the installed PWA draw a PDF in an iframe as a non-scrolling first page.
  - Chrome refuses to render a PDF whose response CSP has `sandbox` (library files), and may also refuse when `object-src` falls back to `'none'`.
  - **Recommendation:** use PDF.js (cdnjs, pinned version) inside the shell. Fetch the bytes with `credentials:'same-origin'` and render to canvas in a full-screen sheet with Close / Download / Email. No server header change is needed. PDF.js handles its cross-origin worker with a blob wrapper.
  - html docs: show them in `<iframe sandbox>`; their CSP already blocks scripts.
  - docx/pptx: browsers cannot view them. Show a file card (Download / Email it). Optionally make a PDF view from the stored spec via the existing `POST /api/documents/<id>/convert {format:"pdf"}`, which creates a new document row (ask uiux).
- **Formats:** pdf, docx, pptx, html (`AG_DOC_FORMATS`). Comp photos are capped at 450 KB each and attachments at 3 MB. Typical sizes are an estimate: text PDFs tens of KB, a CMA with 4 photos ~0.5-2 MB. I could not read real sizes because D1 access was blocked.

## 4. B9 refresh
- **Confirmed:** there is no `visibilitychange`, focus, `pageshow`, `setInterval` or SW `postMessage` anywhere in `b0_agent_client.js` (grep is empty). Data loads only on `render()`.
- **Loaders:** Chat: `loadHistory()` at boot (`:1228`) | Today: `/api/today` (`:569-571`) | Clients: `/api/clients[?q]` (`:637`) + `/api/deals` (forms chat) | Detail: `/api/clients/<id>` (`:650`) | More: `/api/setup` (`:309`), `/api/setup/team` | Docs/Library: own GETs.

- **Cheapest refetch:** `refreshActive()` re-runs `render()` only on Today, Clients list or Client detail; it saves `#view` scrollTop and `state.clientId`/`dealId`/`seg` and restores scroll after the fetch. Never while the chat input has focus, `state.busy`, or the fill form has unsaved edits. Triggers: `visibilitychange` to visible + `pageshow` (persisted), throttled to once per 60 s; a refresh button on Today; a SW message.
- **Service worker** (`agServiceWorker`, `b0_agent_app.js:2829-2851`): has `push`, `notificationclick`, `pushsubscriptionchange`; fetch is network-first for non-API GETs. Add to `push`: `clients.matchAll({type:'window'})` → `postMessage({t:'refresh', tag})`; the page listens on `navigator.serviceWorker` and calls `refreshActive()`. Fix `notificationclick` (always `openWindow` today) to focus an open client and `navigate(url)`. Bump `SHELL` to `v3`.
- **New build:** `/api/health` returns `build` (`AG_BUILD`). On visible, if more than 30 min have passed since the last check, fetch it. If it differs from the build the page booted with, show "Update ready, tap to reload". Expose the boot build by having `/api/me` return `build`, which is one line. `/app.js` is `no-cache` and `/` is `no-store`, so a reload always gets the new code.

## 5. Team + assignment (Roozbeh's decision: HAND OVER, option a)
- **Schema:** `ag_users.tenant_id, role` (`owner|member`); `ag_clients.user_id` is the only owner key, with no tenant_id on clients.
- **Per-user scoping:** `user_id = ?` appears 97× in `b0_agent_app.js`, 13× in `b0_deals.js`, 10× in `b0_docs.js`; 50 of the 60 `ag_clients` queries in the app module key on it. Shared visibility (option b) would have touched ~120 queries in three modules, two owned by other chats; hand-over touches none.
- **Invite today** (`b0_agent_app.js:794-811`): inserts an `ag_users` row (member, `access_json` NULL) and emails real sign-in steps through Resend (only journey-test@ skipped). First sign-in = normal email code; `agAccess` (`:186-191`) gives a member the owner's plan when it is team, brokerage, internal or trial. Seats (`OFFER_2027.segments`): solo 1/1, team 5 included / max 15, brokerage 15 / 50. Remove (`:813-820`) unlinks the member, records stay. **No edit-member endpoint exists.**
- **Blockers found:**
  1. **Tenant 1 is `segment:"solo"`** (`AG_SEED_TENANTS`, `:34`). `agTenantSegmentSync` skips id 1 (`:723`), so Narges cannot invite (`maxAgents<=1` → refused, `:801`) and never sees "Invite your team" (`:749`). Fix as a staff action: a segment select on the Admin → Customers tenant row (`POST /api/admin/agent/tenants/<id>/segment`, owner-checked, logged). Not a hand D1 edit, and not the seed (that is INSERT OR IGNORE).
  2. **The team card copy** in `b0_agent_client.js:381` says clients and connections are shared. Under hand-over this must change; content to supply.
  3. **Reassigned clients would be duplicated.** FUB sync (`agFubUpsert`, `:1360-1364`), Mailchimp sync (`:1218+`) and website leads (`agLeadProcess`, `:918-921`) all match against the owner's `user_id` only. A handed-over client therefore looks new and gets re-created on the owner. Fix: these three matchers look across the tenant (`user_id IN (SELECT id FROM ag_users WHERE tenant_id = ?)`) and update the row in place, so `user_id` never changes. A web lead for a handed-over client then lands as a to-do and push for the assigned member.
- **Plan for hand-over:**
  - `ag_clients` gets `assigned_by INTEGER`, `assigned_at TEXT` (ALTER in `agEnsureTables`).
  - `POST /api/clients/<id>/assign {user_id}`: owner only, target in the same tenant. In one batch it moves `ag_clients.user_id` plus the client's open `ag_tasks` and `ag_notes`. It logs `ag_events` `client_assigned` (with from and to), and sends a push to the member.
  - `ag_deals.user_id` stays as it is: that is the forms chat's table, so raise it with them.
  - The member's Today shows an "Assigned to you" line for the last 7 days (`assigned_at`, `user_id = me`). Clients rows show a badge.
  - The owner's Team filter: `GET /api/clients?team=1` (owner only) = `SELECT c.*, u.name AS member FROM ag_clients c JOIN ag_users u ON u.id=c.user_id WHERE u.tenant_id=? AND c.user_id<>?`, grouped by member, with Reassign on each row.
  - Owner chat access to a member's client: `agFindClient` (`:2338`) falls back to a tenant-wide lookup only when the user is the owner, and gets read plus `assign_client` only. Drafts and sends keep running from the member's own mailbox.
  - FUB-imported clients stay on the owner unless reassigned. Sync then updates them in place via the tenant-wide matcher.
  - Rename member (Roozbeh's decision): `POST /api/setup/team/rename {user_id, name}`, owner only behind the existing `agIsOwner` gate (`:770`), same tenant, name clipped to 120, logged `team_renamed`; UI = "Rename" next to Remove on each team row (`b0_agent_client.js:376-378`), inline field. Roles stay owner/member.

## 6. FUB write-back (Roozbeh's decision) + Mailchimp
- **The call:** `POST https://api.followupboss.com/v1/people` with body `{firstName, lastName, emails:[{value}], phones:[{value}], source:"NRG Agent", tags:["NRG Agent"] (+ "CASL Express Consent" when consent_type is express), stage:"Lead"}`. Send headers `X-System: NRG-Agent` (and `X-System-Key` once registered with FUB).
  - FUB matches existing people by email or phone on create; check `deduplicate` against the docs at build time.
  - Use `/v1/events` only for new web leads, and it fires action plans. **OIH already posts every inquiry to FUB `/v1/events` and to `/api/leads/in`** (root `worker.js:1303-1325, 1555-1570`). So leads arriving from a site that already pushes to FUB must NOT be pushed again: put a flag on the `website` connection, `meta.site_posts_to_fub`, true for tenant 1. Without it the OIH lead would be duplicated in FUB.
- **Write permission:** an FUB API key carries its user's permissions, with no read-only key type. Our `scopes:"people:read"` (`:1450`) is our own label. Whether OIH's key (royallepage436) can POST is **not verified**: testing it would mean a real external write, and I could not read the key's role.
  - Proposal: the first push records `meta.fub_write = ok|forbidden`. A 401/403 marks the connection "import only" and shows one line in Setup.
- **Who syncs:** only clients with an email or phone, `fub_id IS NULL`, `source <> 'fub'`, created through `save_client`, the Clients screen or a web lead where the flag allows.
  - Before posting: tenant-wide dedupe by email or normalised phone against rows that have a `fub_id`. If one matches, copy that `fub_id` and do not post.
  - Store the returned `person.id` in `ag_clients.fub_id` and set `fub_synced_at`. The next import then matches on `fub_id`, and its match runs across the tenant, so no duplicate.
- **Failure handling:** the client save never waits for FUB.
  - The push runs in `ctx.waitUntil`. On failure it writes `fub_push_error` and `fub_push_tries` on the row, and the cron (*/5) retries rows with fewer than 5 tries using backoff.
  - The state lives in D1 only, never KV. After 5 failures one deduped alert goes to info@.
- **Mailchimp:** today it is read-only (`:1204-1207`). Write a member only when consent_type is express, with `PUT /lists/{id}/members/{md5}` and `status_if_new:"subscribed"`, the same pattern as OIH. Never re-subscribe someone whose consent is `none`. Skip web leads from a site that already posts to Mailchimp (same flag idea).
- **Local tests:** the server (`a2_local_server.mjs`) already mocks FUB GETs. Add POST `/v1/people` (returns an id, or 403 when the key is `ro_*`) and the Mailchimp PUT. A new `scripts/test_fub_push_local.mjs` covers:
  - save_client pushes once and stores `fub_id`;
  - the next sync makes no duplicate;
  - a reassigned client is not re-imported;
  - a 403 marks the connection import-only;
  - a 500 leaves a retry row and the save still returns 200;
  - an OIH-flagged lead is not pushed;
  - Mailchimp is written for express consent only.
  - Every invitee and client uses @nrgtech.ca addresses.

## 7. Local harness
`nrg-agent-local` (:8791) is running; build `2026-11-23T18:59:51Z` (health `ok:false` only because the cron never runs locally). Sign-in: `node scripts/local_db.mjs code <email> <code>`, then `POST /api/auth/verify`; harnesses wrap this as `signin()`. Results today:
```
test_leads_local.mjs  17 PASS, 0 FAIL  "ALL PASSED"
test_setup_local.mjs  34 PASS, 0 FAIL  (includes team invite/list/remove)
test_docs_local.mjs   36 PASS, 0 FAIL
```
Locally, the invite email is not sent (no Resend binding). Live, it is sent: use @nrgtech.ca invitees only.

## 8. Build plan (ordered; each step: module → patch_b0_agent.py → syntax + eslint_check.sh → local harness → module_drift.py before any deploy)
1. **Tenant-wide matchers** (FUB upsert, Mailchimp, leads) + `assigned_by`/`assigned_at` columns. `b0_agent_app.js`. Extend `test_leads_local.mjs`: a reassigned client gets a lead and no duplicate.
2. **Admin segment select** for tenants (Roozbeh: tenant 1 becomes team, 5 seats, no charge). `POST /api/admin/agent/tenants/<id>/segment` (solo|team|brokerage), a select on the Admin → Customers tenant row (admin tenant table ~`b0_agent_app.js:600-642`), logged to `ag_events` (`tenant_segment`, from → to, staff email).
   - **Keep** the `tenant.id !== 1` exception in `agTenantSegmentSync` (`:723`) so plan sync never downgrades OIH. Tenant 1's "internal" plan passes the member gate (`:189`).
   - `test_setup_local.mjs`: solo refuses invite → admin sets team → invite allowed, 5 included seats shown.
   - Live use is a staff action after deploy, not a D1 edit.
3. **Assign / reassign + Team filter + Assigned-to-you on Today + edit member + team card copy.** `b0_agent_app.js`, `b0_agent_client.js`. New `test_team_local.mjs`. Journey step "NRG Agent team: assign a client to a member and back" on the journey fixture tenant; the member is a hidden @nrgtech.ca fixture user.
4. **FUB push + Mailchimp express write + retry cron.** `b0_agent_app.js`, `a2_local_server.mjs` mocks. `test_fub_push_local.mjs`. Journey: none, because a live FUB write is not allowed; journey-test@ must be excluded from pushes.
5. **B10 Archive.** `b0_agent_app.js` mail status + Graph move; client button. Local Graph mock for `/move`. Journey: "mail status accepts archived (JSON)".
6. **B9 refresh.** Client `refreshActive`, SW push postMessage, notificationclick focus, SHELL v3, `/api/me` build. Browser check: background then foreground, scroll kept, visibilityState visible.
7. **B8 viewer.** PDF.js sheet in the client (needs the uiux spec), html iframe sandbox, docx/pptx card. Browser check on a phone viewport plus iOS if possible. Journey: "document file serves inline PDF to its owner, 404 to another user".

**Cross-discipline:** uiux spec (B8/B9/B10/Team screens, not written yet); content (team card copy, Assigned-to-you wording); ops (read the Microsoft scopes on Narges's row, flip tenant 1 to team after step 2 ships, confirm the FUB key role); forms chat (does `ag_deals.user_id` move on hand-over?).
**Risks:** another chat deploying B0 between my steps (run module_drift.py every time); the FUB double-post for OIH leads if the site flag is missed; the stale "shared" team copy.
