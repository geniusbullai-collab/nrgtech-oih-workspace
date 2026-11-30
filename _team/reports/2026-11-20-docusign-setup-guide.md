# DocuSign for NRG Agent: owner setup guide (Ops, 2026-11-20)

For Roozbeh, relayed by Rome. Project: NRG Agent (NRGTech Worker `nrgtech-site`, app.nrgtech.ca). This covers Phase 2B of the forms + e-sign program: registering NRGTech's DocuSign *app* (integration key) so that, once Tech builds the `docusign` connection kind, every realtor can connect their own DocuSign account from the NRG Agent PWA.

Every DocuSign fact below was checked against developers.docusign.com, ecom.docusign.com/en-CA and DocuSign's own community/blog on **2026-11-20**. Screen and button names are DocuSign's wording where a page showed it. Anything I could not read on an official page is marked **UNVERIFIED** with the source I tried.

---

## 0. What you are creating, in one paragraph

A free **Docusign developer account** (lives in DocuSign's *demo* environment: `account-d.docusign.com` for sign-in, `demo.docusign.net` for the API, `apps-d.docusign.com` for the admin pages). Inside it, one **app** named "NRG Agent" that gets an **integration key** (DocuSign's name for the OAuth client id), a **secret key**, and the redirect URI that DocuSign is allowed to send users back to. Nothing in this guide costs money, nothing is irreversible, and the real-estate agents' DocuSign accounts are not involved yet. Money only enters at **Go-Live** (months away, §6), and even then DocuSign says there are no Go-Live fees; the question is only which production account holds the key.

Facts that matter for design (all read on developers.docusign.com today):

- Developer accounts "don't expire" (developer plans FAQ) and "Envelopes sent through your developer account are not valid for legal purposes" (same FAQ; demo documents are watermarked).
- Sandbox terms (docusign.com/legal/terms-and-conditions/sandbox, via search; page itself not fetched: **UNVERIFIED wording**): one authorised user, up to 1,000 envelopes/month.
- Authorization Code Grant, confidential variant: "should be used by apps that can secure a secret key" = our Worker. Access token `expires_in: 28800` (8 h). Refresh token "typically around 30 days". A refresh token is issued **without** the `extended` scope; `extended` only makes each renewed refresh token get "a full lifetime (typically 30 days)" instead of inheriting the original expiry. So `signature extended` is right: keep both.
- After the token call, `GET /oauth/userinfo` returns `accounts[]` with `account_id`, `is_default`, `account_name`, `base_uri`; "you need the `account_id` and the `base_uri` claims" for every API call. Production `base_uri` is per data centre (`https://{server}.docusign.net/restapi/v2.1/`, e.g. CA, NA2, EU); demo has one server.
- When the key is promoted at Go-Live, "your integration key is copied to the production environment, rather than moved"; the key value stays the same, but "Secrets and redirect URIs are not copied", you re-add them in production. The production key "can be used by any Docusign production account of any type, by any user" (partner Go-Live page).
- Webhooks: envelope-level `eventNotification` with `"integratorManaged": "true"` and `"includeHMAC": "true"` makes DocuSign sign the message with the HMAC keys of **the account where the integration key lives** (NRGTech's), even though the envelope is sent from the realtor's account: "enables you to use your HMAC key to validate messages for other accounts. You just have to ensure that the other accounts are using your integration key" (DocuSign developer blog, "Event notifications using JSON SIM and HMAC"). This is why one Worker secret `DOCUSIGN_CONNECT_SECRET` works for all tenants. See §7 for the design note to Tech.

---

## 1. Before you start (2 minutes)

1. Have your password manager open; you will store two values in it (integration key, secret key). Never paste either into chat, and never into the app's terminal pane.
2. Use **info@nrgtech.ca** and be able to read that mailbox (activation email).
3. Use a normal browser window (not private mode): DocuSign's activation flow has been flaky for some users in 2025-26 community threads; if the activation page just reloads, wait 10 minutes and use "Forgot password" on `account-d.docusign.com` with the same email, which either resets or tells you no account exists.

---

## 2. Create the developer account

**Screen 2.1: `https://developers.docusign.com` → top-right "Create Account" / "Get Started" (it lands on `https://www.docusign.com/developers/sandbox`).**
What you see: heading **"Get your free developer account"**, tagline "Make your first API call in minutes", note "No obligation, no credit card required."
Fields (all required): **First name**, **Last name**, **Email**, **Company**, **Country/region** (dropdown), **What do you want to build?** (dropdown: Workflow / API Integration / Extension App / Not Sure).
Type: Roozbeh, your surname, `info@nrgtech.ca`, `NRGTech`, `Canada`, **API Integration**.
Click **"Get Started"**. Small print: "By clicking the Get Started button, you agree to Docusign's Terms & Conditions and Privacy Policy." No checkboxes.
Choices that matter: Country = Canada is cosmetic for the demo account (demo has a single US-hosted server; see §5 Q6). It does not lock anything.

**Screen 2.2: Activation email.**
What you see: an email from DocuSign to info@nrgtech.ca with an **Activate** button/link. Click it; you are taken to DocuSign to **set a password** and (possibly) a security question, then signed in. **UNVERIFIED exact wording**: the sandbox page does not describe this step; sequence taken from DocuSign-hosted job aids and SAP's note ("get the activation e-mail and create the password").
Store the password in your password manager under "DocuSign developer (info@nrgtech.ca)".

**Screen 2.3: First sign-in.**
You land in the demo web app (`https://apps-d.docusign.com`, or `demo.docusign.net`). You may see a "what do you want to do" welcome; close it. Nothing to buy; ignore any "upgrade" banner.

---

## 3. Create the app and integration key

**Screen 3.1: open Apps and Keys.**
Either go straight to `https://apps-d.docusign.com/admin/apps-and-keys`, or: top bar **Admin** (older UI: profile icon → "Go to Admin") → left menu, section **INTEGRATIONS** → **Apps and Keys**.
What you see: the page header shows your **User ID** and **API Account ID** and an **Account Base URI** (`https://demo.docusign.net`). These are not secrets, but you do not need them; Tech gets them from `/oauth/userinfo`.

**Screen 3.2: "Add App and Integration Key".**
Click **"Add App and Integration Key"** (top right). A modal asks for **App Name**. Type exactly: `NRG Agent`. Click **"Create App"**.
What you see next: the app's configuration page. Under **General Info** the **Integration Key** is already generated (a GUID). Copy it into your password manager as "DocuSign NRG Agent integration key (client id)". It is not a secret in the strict sense but treat it like one.

**Screen 3.3: Integration Type.**
What you see: a choice of **Private custom integration**, **Third-party integration key**, **Public integration**, **Embedded integration**, with a note that it locks at Pending Approval / Live.
Choose: **Public integration**. Why (DocuSign's definitions on the Go-Live page): Public = "You are building a public integration that multiple Docusign customers will authorize and use" (that is NRG Agent); Private = "used internally by your employees or your customers' employees"; Third-party key = "You are using a partner integration that requires your own integration key" (a *customer* of someone else's software); Embedded = "embedding Docusign capabilities directly into your own product", requires ISV Embed licensing (paid, no).
Caveat: "To launch a public integration, you must join the Docusign Partner Program" (same page). Joining is free ("There is no cost to join the program", DocuSign developer blog). It only matters at Go-Live and DocuSign says the type stays editable until then (screen text; DocuSign's page only says Go-Live "cannot be started until an integration type has been selected"). Decision revisited in §6.

**Screen 3.4: Authentication.**
What you see: **User Application** and **Service Integration** sections.
- Under **User Application**, the question **"Is your application able to securely store a client secret?"** → **Yes**. DocuSign then shows **Authorization Code Grant** as the method and an optional **"Require Proof Key for Code Exchange (PKCE)"** checkbox → leave **unchecked** for now. Why: PKCE is optional for a confidential server-side app and Go-Live does not require it (the Go-Live requirements list only "OAuth 2.0 authentication"). If it were ticked and the Worker did not send `code_challenge`, every sign-in would fail with "code challenge and code challenge method required". Tech can add PKCE later and you tick the box then.
- **Service Integration** (RSA key pair, JWT grant): skip entirely. That is for a single system account acting for everyone; we want each realtor to sign in to their own account.

**Screen 3.5: Secret Keys.**
Click **"+ Add Secret Key"**. A new secret appears **in full once**; after you navigate away only the first characters show ("The full content of each secret key is only visible directly after creation", DocuSign HMAC page uses the same rule for Connect keys; for app secrets, DocuSign's build-integration page: "You can view it only immediately after creation, so save it then").
Copy it to your password manager as "DocuSign NRG Agent secret key". If you lose it: add a second secret key later (multiple are allowed) and delete the old one; that is also the rotation procedure.

**Screen 3.6: Additional Settings → Redirect URIs.**
Click **"+ Add URI"** and paste exactly:
```
https://app.nrgtech.ca/api/connect/docusign/callback
```
No trailing slash, no `#` (DocuSign rejects fragments), exact match required. DocuSign notes new URIs can take up to 5 minutes to take effect. The route does not exist on the Worker yet; that is fine, DocuSign does not check it.
Optional, for Tech's local harness (`nrg-ai/scripts/a2_local_server.mjs`, default port **8790**, binds 127.0.0.1): add a second URI `http://localhost:8790/api/connect/docusign/callback`. DocuSign's own samples register `http://localhost:8080/...` on developer keys, so plain-http localhost is accepted in demo (**UNVERIFIED** as an official policy statement). You can add it later if Tech asks; skip it now if you prefer fewer decisions.
Optional links on the same page: **Privacy Policy URL** `https://nrgtech.ca/privacy` and **Terms of Use URL** `https://nrgtech.ca/terms` (use whatever the live pages are; these show on DocuSign's consent screen and are required for a public integration at review time, not today).

**Screen 3.7: CORS Configuration.**
Leave empty / defaults. CORS only matters when a *browser* calls DocuSign directly; our Worker calls DocuSign server-side.

**Screen 3.8: Save.**
Click **"Save"** (bottom). Back on Apps and Keys you should see the app "NRG Agent" with **Environment: Development** and **Go Live Status: Not started** (or "Ready to submit"). Done with the app.

---

## 4. Create the webhook signing key (Connect Keys), same account

Needed for `DOCUSIGN_CONNECT_SECRET`. Do it now while you are signed in; it takes one minute.

**Screen 4.1:** **Admin** → left menu **INTEGRATIONS** → **Connect**.
**Screen 4.2:** horizontal tabs: select **Connect Keys** → **"Add Secret Key"**. The full key shows once (afterwards only the first four characters). Copy it to your password manager as "DocuSign Connect HMAC key (demo)".
Nothing else to configure under **Configurations**: Tech will use envelope-level `eventNotification` (`integratorManaged: true`, `includeHMAC: true`), so no account-level configuration is needed, and the realtors' accounts need no Connect feature or admin rights. If Tech later wants an account-level Custom configuration for testing, the page is **Configurations → Add Configuration → Custom** with **URL to Publish** `https://app.nrgtech.ca/api/esign/docusign`, **Integration and Security Settings → Include HMAC Signature** ticked. Note: "Production and developer accounts have separate keys"; this key gets re-created in production at Go-Live.

---

## 5. Questions you are likely to ask

**Q1. Developer account vs paid account; is the developer account free forever?**
Developer account = free, demo environment, "don't expire", envelopes watermarked and "not valid for legal purposes", 1 user / 1,000 envelopes a month. Paid accounts live in production (`account.docusign.com`). Money enters only when (a) a realtor needs a production DocuSign plan to send real envelopes (their money, Q2), and (b) at Go-Live NRGTech needs a *production account to hold the key* (Q8). DocuSign on Go-Live fees: "About going live there are no fees related to it" (Docusign Employee, community, 2024-11-13).

**Q2. Does each realtor need their own DocuSign plan, and what does it cost in Canada?**
Yes, each realtor connects their own account and envelopes bill to it (that is the whole point of the per-user connection). Canadian prices read today on ecom.docusign.com/en-CA:
- eSignature **Personal** CA$13/mo (CA$156/yr), 5 envelopes/mo, "Does Not Include" APIs → **cannot** be used with NRG Agent.
- **Standard Unlimited** CA$40/user/mo (first-year special CA$33 = CA$396), "Industry-leading APIs: Includes", but **API-sent envelopes count as "automation sends": 10 per user per month (monthly billing) or 100 per user per year (annual)**, "across Web Forms, PowerForms, bulk send, and envelopes sent with custom and partner API integrations". Unlimited applies only to envelopes sent by hand in the web app. Overage pricing not shown.
- **Business Pro Unlimited** CA$65/user/mo (first year CA$53 = CA$636), same automation-send cap; APIs row says "Contact sales".
- **Developer plans** (made for API sending): **Starter CA$66/mo or CA$792/yr, "Starting amount of 40 envelopes/month"**; Intermediate CA$399/mo (100/mo); Advanced CA$638/mo; Enhanced custom, 5-user minimum.
- CREA member offer page (docusign.com/offer/crea) returned 404 today: **UNVERIFIED** whether a REALTOR discount still exists.
Plain reading: a realtor who sends a handful of agreements a month through NRG Agent fits Standard (10 API sends/month) at CA$40; a busy one needs Starter API (40/month) at CA$66. The earlier "CA$66 Starter" figure is confirmed. We should tell realtors about the 10/month automation cap on Standard.

**Q3. Does a realtor's plan need "API access" for a third-party app like NRG Agent to send?**
Yes in the sense that Personal is excluded ("Does Not Include" APIs) and Standard/Business Pro meter API sends as automation sends. The developer FAQ says you need "a plan that allows Docusign API access" to go live; that sentence is about the account that holds the key (Q8). DocuSign's partner Go-Live page says a production key "can be used by any Docusign production account of any type, by any user", so no per-realtor API plan is mandatory beyond the plan's own send allowance.

**Q4. Embedded signing (signing inside NRG Agent instead of by DocuSign email)?**
Conflict, **UNVERIFIED**: the Canadian developer-plans comparison marks "Embedded signing" as "Does Not Include" for Starter/Intermediate/Advanced and "Includes" only for Enhanced; yet a Docusign Employee (community, 2026-08-25) told a Starter-plan buyer that embedded signing via `clientUserId`, `suppressEmails` and Connect HMAC keys "will be included and should all work correctly in production" and that support "can assist if any features need manual enablement". Plan for remote (email) signing first; treat embedded signing as a stretch to confirm with DocuSign support on the first paid account. "Embedded sending" is listed as included on all developer plans.

**Q5. Canadian data residency; must the integration key be created in a CA-region account?**
No. The integration key is region-agnostic: the production key works with "any Docusign production account of any type". Each realtor's documents live in the region of *their* account: "Customer eDocuments are always stored in the region of the account that sent the eDocuments" and "service instances are provisioned in the data center region closest to the location where you sign up"; the region "cannot" be changed after provisioning (DocuSign data-residency FAQ). So a realtor who signs up from Canada gets the Canada data centre (`ca.docusign.net`); the Worker learns it from `base_uri`. The developer (demo) environment has "only one server, named demo" (DocuSign developer blog), US-hosted (**UNVERIFIED** officially; hostname lookups show US IPs). The developer-plans comparison lists "Data residency" as a Contact-sales/Enhanced feature; that is about choosing a region explicitly, not about where a Canadian sign-up lands.

**Q6. Is the integration key tied to the account that created it?**
Yes, it belongs to the developer account under info@nrgtech.ca (demo) and, after Go-Live, to the production account you promote it into. HMAC Connect keys "must be set up for the account where the integration key is located". Keep that account under NRGTech's control, never under a realtor's.

**Q7. Secret security and rotation.**
Secret shown once; stored only in your password manager and in the Worker (Cloudflare encrypts it; `set_secret.sh` never prints it). Rotation: add a second secret key in Apps and Keys, set it on the Worker, then delete the old one; both are valid in between. Same for Connect keys (Remove on the Connect Keys page; DocuSign's recipe: stop app, delete key, create new, add to app, restart; our Worker can hold two during rotation if Tech checks every `X-DocuSign-Signature-N` header, which DocuSign recommends).

**Q8. What does Go-Live review require? (the one money/decision point)**
Since 2025-10-03 DocuSign dropped the old "20 successful API calls" rule ("No more 20 eSignature API calls for Go-Live", Docusign Employee post). Flow today: Apps & Keys → your app → **Edit** → select **Integration Type** → **Actions → Select Go-Live account** → sign in as an **administrator of a live production account** → automated validation → **Approved instantly** / **Pending approval** (review "typically completed within 48 hours or less") / **Not Allowed** (that production account does not support the chosen type) / **Declined** (may need a one-time identity verification of the account administrator). Requirements listed: OAuth 2.0, within API resource limits, "Uses the correct integration classification". After approval the key is copied to production; you re-enter secret + redirect URIs there.
The decision: which production account holds the key.
- Route A, **Partner Program** (needed for "Public integration"): free to join; app review; DocuSign then gives "a complimentary ISV partner production account ... to manage their production integration keys" (not for sending). A community poster (2026-09-04) says the partner docs require 20+ employees / 1+ year; **I could not find that on any docusign.com page: UNVERIFIED.** DocuSign Developer Support's reply to that small ISV was that the best option "would be to allow your Docusign Customers to use an integration key from their own Docusign Account" (bring-your-own-key, which we do not want).
- Route B, **our own paid production account**: DocuSign Developer Support (2026-07-04): "Partner accounts are not required. You should be able to promote your key to your company's account without a problem and use it to connect your customer's accounts." Caveat from the same thread: a Business Pro account was reportedly refused ("account doesn't support it") and sales pointed at a custom plan; a **Starter developer plan (CA$66/mo)** is the account type built for this and is the likely fallback cost if Route A is closed to us.
Nothing to decide today; I will chase Route A eligibility.

**Q9. Do Connect webhooks need a paid plan?**
Account-level Connect configurations are plan-gated on ordinary eSignature plans (DocuSign community: "included with certain plans only"; developer accounts have it). Envelope-level `eventNotification` is available to all account types (DocuSign developer blog via search; **UNVERIFIED exact wording**) and needs no admin rights in the realtor's account. With `integratorManaged`, the HMAC key is NRGTech's. So: no extra plan for realtors, and NRGTech's Connect key lives in the account that holds the integration key.

**Q10. Do Narges's existing DocuSign accounts matter?**
Not for this setup. If she has a production DocuSign account (e.g. via Royal LePage or a past CREA offer), she will connect *that* when the feature ships; it must be a sending plan that allows API sends (Q2), not a free signer-only account. Her account is in whatever region she signed up from; fine. Do not use her login for the developer account.

---

## 6. Decision log for later (nothing due now)

| When | Decision | Default |
|---|---|---|
| Before Go-Live (after Phase 2B is tested in demo) | Partner Program (Public integration) vs own Starter account (Private/other type) | Try Partner Program first (free); fall back to Starter CA$66/mo |
| At Go-Live | Re-add secret + redirect URI in production; create production Connect key; set the three Worker secrets again with production values | Tech + Ops hand-off |
| First paid realtor | Tell them: Personal excluded; Standard = 10 API sends/mo; Starter = 40/mo | Client Success copy |

---

## 7. The three Worker secrets (for Tech/Ops at Phase 2B; nothing to run today)

| Secret name | Where the value comes from | Demo vs production |
|---|---|---|
| `DOCUSIGN_CLIENT_ID` | Apps and Keys → app "NRG Agent" → **General Info → Integration Key** | Same value in both after promotion |
| `DOCUSIGN_CLIENT_SECRET` | Apps and Keys → app → **Secret Keys → + Add Secret Key** (shown once) | Re-created in production |
| `DOCUSIGN_CONNECT_SECRET` | Admin → **Connect → Connect Keys → Add Secret Key** (shown once) in the account that holds the integration key | Re-created in production ("Production and developer accounts have separate keys") |

Auth constants Tech needs (no secrets): demo auth base `https://account-d.docusign.com` (`/oauth/auth`, `/oauth/token`, `/oauth/userinfo`), production `https://account.docusign.com`; token request header `Authorization: Basic base64(integration_key:secret_key)`; scopes `signature extended`; code valid "two minutes"; access token 8 h, refresh "typically around 30 days", refresh ~30 min before expiry; API base = `base_uri` from userinfo + `/restapi/v2.1/accounts/{account_id}`; webhook verification = HMAC-SHA256 over the raw body, base64, compared constant-time against **each** `X-DocuSign-Signature-N` header (DocuSign: "At least one of the computed hashes must exactly match"); envelope `eventNotification` with `deliveryMode: "SIM"`, `integratorManaged: "true"`, `includeHMAC: "true"`, `events: [...]`, `eventData: { version: "restv2.1", includeData: [] }`.

**Design note for Tech (change from the assessment §6):** the assessment assumed an account-level Connect configuration. Because envelopes are sent from each realtor's account, an account-level config would have to exist in *their* account (plan-gated, admin-only). Use envelope-level `eventNotification` with `integratorManaged: true` instead; then `DOCUSIGN_CONNECT_SECRET` is NRGTech's own Connect key and one Worker secret covers every tenant. Keep the `/api/esign/docusign` route public, answer 200 fast, do the work in `waitUntil`, and treat `envelopeId` as the join key as planned.

How the secrets get set (pattern only; real values never appear in chat or in the app's terminal pane). `nrg-ai/scripts/set_secret.sh NAME VALUE|@ENVVAR` calls Cloudflare's single-secret endpoint and prints only `secret set: True name: NAME` plus `bindings before: N after: N+1`. Recommended form so the value never sits on a command line or in shell history: Roozbeh adds the three lines to `~/.config/nrgtech/credentials.env` himself (one `NAME=value` per line, file stays `chmod 600`), then runs, one at a time in his own Terminal app, from the project folder:

```bash
zsh nrg-ai/scripts/set_secret.sh DOCUSIGN_CLIENT_ID @DOCUSIGN_CLIENT_ID
```
Expected: `secret set: True name: DOCUSIGN_CLIENT_ID errors: None` and `bindings before: 25  after: 26`.

```bash
zsh nrg-ai/scripts/set_secret.sh DOCUSIGN_CLIENT_SECRET @DOCUSIGN_CLIENT_SECRET
```
Expected: `... after: 27`.

```bash
zsh nrg-ai/scripts/set_secret.sh DOCUSIGN_CONNECT_SECRET @DOCUSIGN_CONNECT_SECRET
```
Expected: `... after: 28`.

```bash
zsh nrg-ai/scripts/fetch_bindings.sh
```
Expected: `28 bindings snapshotted: AG_TOKEN_KEY, ANTHROPIC_API_KEY, ..., DOCUSIGN_CLIENT_ID, DOCUSIGN_CLIENT_SECRET, DOCUSIGN_CONNECT_SECRET, ...` (today's snapshot has 25). Only after that does `deploy_worker.sh` accept the build, because it compares binding counts. Ops verifies afterwards with the live connect-redirect check (`/api/connect/docusign/start` must 302 to `account-d.docusign.com/oauth/auth?...client_id=<key>&redirect_uri=https%3A%2F%2Fapp.nrgtech.ca%2Fapi%2Fconnect%2Fdocusign%2Fcallback&scope=signature%20extended`) and `check_live_page.py` on the Connections page.

---

## 8. Cleanup / test records

None created by this guide. When Tech tests in demo: every demo envelope goes to an @nrgtech.ca signer, and the demo account is listed here for later disposal: "DocuSign developer account info@nrgtech.ca (demo)". No real email is sent to any client from the demo environment (DocuSign does send its own signing emails to whatever recipient address the test uses, so test recipients must be @nrgtech.ca).

---

## 9. Sources read 2026-11-20

- developers.docusign.com/platform/auth/authcode/ and /authcode-get-token/ (grant variants, URLs, scopes, lifetimes, PKCE, userinfo)
- developers.docusign.com/platform/auth/reference/scopes/ (`signature`, `extended`, `impersonation`)
- developers.docusign.com/platform/build-integration/ (account, app, integration key, secret shown once, redirect URIs, Go-Live overview)
- developers.docusign.com/platform/go-live/ and /docs/esign-rest-api/go-live/ (classifications, Partner Program requirement, statuses, copy-not-move, secrets/URIs not copied, base URLs)
- developers.docusign.com/partner/go-live/ (complimentary ISV production account; key usable by any production account)
- developers.docusign.com/platform/webhooks/connect/ , /hmac/ , /validate/ , /setting-up-hmac/ (Connect Keys path, shown once, signature headers, validation)
- docusign.com/blog/developers/introducing-hmac-partners-docusign-connect and docusign.com/blog/event-notifications-using-json-sim-and-hmac (`integratorManaged`, `includeHMAC`)
- ecom.docusign.com/en-CA/plans/developer and /en-CA/plans-and-pricing/esignature (CAD prices, automation sends, API rows, embedded signing matrix)
- docusign.com/developers/sandbox (sign-up form fields)
- community.docusign.com: 25623 (No More 20 API Calls, 2025-10-03), 27321 (Partner accounts not required, 2026-07-04), 27679 (small ISV, BYOK suggestion, 2026-09-05), 21569 (no Go-Live fees, 2024-11-13), 27610 (Starter embedded signing, 2026-08-25), 25606 (API on Personal/Standard, 2025-10-02), 26214 (admin of live production account, 2025-12-24)
- Third-party UI walkthroughs used only for button labels (Composio, Nango, Oracle): "Add App and Integration Key", "Is your application able to securely store a client secret?", "+ Add Secret Key", "Additional Settings → Redirect URIs → + Add URI", "CORS Configuration", "Environment: Development / Go Live Status".
- 404 today: developers.docusign.com/platform/account-creation/, /platform/go-live/integration-classification/, /platform/webhooks/connect/setup/, /platform/webhooks/connect/envelope-level/, /platform/build-integration/faq/, docusign.com/offer/crea.
