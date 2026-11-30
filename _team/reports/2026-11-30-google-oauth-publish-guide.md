# NRG Agent: take the Google connection out of "Testing" and through Google's verification

Owner guide for Roozbeh. Written by Ops 2026-11-30 (approved by Roozbeh 2026-11-30). Supersedes Part C of
`nrg-ai/NRG-AGENT-STEP2-VERIFICATION-GUIDE.md` (2026-11-05).

**Why:** while the Google app is in **Testing**, Google expires every connection after 7 days, so realtors who connect
Google Calendar are signed out every week. Publishing stops that. Verification removes the "Google hasn't verified this
app" warning and the 100-user limit.

**Decision already taken (item 13, 2026-11-30):** NRG Agent adds Gmail **send-only** (`gmail.send`). Tech is building it
into the Google connection in the next bundle. So this guide is **two sittings**:

| Sitting | When | What | Your time |
|---|---|---|---|
| **Part 1. Publish now** | Today | Flip the app from Testing to In production with the calendar scope it has today. Stops the 7-day sign-outs straight away. | about 10 minutes |
| **Part 2. One verification submission** | After Tech's Gmail bundle is live and Ops has checked it | Fill Branding, scopes, record one demo video covering Calendar and Gmail, submit once. | about 60 to 75 minutes |

---

## 0. What Ops found (read-only, 2026-11-30)

| Item | Finding |
|---|---|
| Google Cloud project | **"NRG Agent"**, owned by the Google account **info@nrgtech.ca** (from `nrg-ai/NRG-AGENT-PHASE1-HANDOVER.md` §2). Consent screen: External, Testing. Test users: info@nrgtech.ca, roozbehabbasi.b@gmail.com, nshahsavarani@gmail.com. |
| OAuth client | The **Web application** client in that project. Its ID and secret are stored on the Worker `nrgtech-site` as `GOOGLE_OAUTH_CLIENT_ID` and `GOOGLE_OAUTH_CLIENT_SECRET` (both present, binding snapshot refreshed 2026-11-30, 25 bindings). Values not read. |
| Redirect URI | `https://app.nrgtech.ca/api/connect/google/callback` (`agGoogleRedirect`, `nrg-ai/src/b0_agent_app.js` ~line 1760). |
| Connect route | `GET https://app.nrgtech.ca/api/connect/google` (needs a signed-in NRG Agent user) → Google with `access_type=offline`, `prompt=consent`, `include_granted_scopes=true`. |
| Scopes requested today | `openid email https://www.googleapis.com/auth/calendar.events` (`AG_GOOGLE`, ~line 1759). |
| **What the app actually does with Google today** | **Reads only.** One call: list events on the primary calendar for a day (`agGoogleCalendarDay`, ~line 1810). There is **no code that creates or changes a Google Calendar event** (same in the live copy `nrg-ai/src/worker.live.js`). This matters: see 0.1. |
| Disconnect | More → Disconnect deletes the stored tokens in D1 (`cred_enc = NULL`). It does **not** tell Google to revoke the grant, so NRG Agent stays listed at myaccount.google.com/permissions until the user removes it there. |
| Domain proof | nrgtech.ca already has a `google-site-verification=` TXT record. Which Google account it belongs to is not known; Part 2 step 1 checks. |
| Live pages | nrgtech.ca/privacy 200, /terms 200, /nrg-agent 200, app.nrgtech.ca 200, app.nrgtech.ca/icon-512.png 200 (PNG, 56 KB). |

### 0.1 Things that must change before Part 2 (Rome routes these)

Google's own rule: the demo video must show "the functionality each sensitive scope enables", and each scope needs "an
explanation for why a narrower scope isn't sufficient"; apps must request "the least amount of access" necessary
(Google, *Sensitive scope verification*). Today the app asks for calendar **write** access but only **reads**. A reviewer
will reject that, and the privacy policy already promises event creation that does not exist.

**For Tech (in the same Gmail bundle):**
1. **Calendar scope must match what ships.** Pick one:
   - **Recommended:** build "add this to my Google Calendar" (create an event the agent asks for in chat, after they
     confirm). Showings scheduling is already planned, the privacy policy already says it, and adding a write scope
     later would mean another Google review. Then request `calendar.events.owned` instead of `calendar.events`, because
     the app only touches the agent's own primary calendar (Google lists `calendar.events.owned` as "See, create,
     change, and delete events on Google calendars you own"; narrower than `calendar.events`, "all your calendars").
   - Or, if no calendar writing in this bundle: request `calendar.events.owned.readonly` (or `calendar.events.readonly`)
     and Content removes "create or change events" from the privacy policy. Adding write later = a new review.
   - UNVERIFIED: whether Google classifies the `.owned` scopes as "sensitive" (the Calendar scopes page gives
     descriptions only). The console shows the class when the scope is added in Part 2 step 3.
2. Add `https://www.googleapis.com/auth/gmail.send` to `AG_GOOGLE.scopes`. Send only after the agent taps Send on a
   draft (please confirm this in your report; the justification text below says so).
3. Rename the Google connection row from "Google Calendar and Drive" (`b0_agent_app.js` line 25) to
   "Google Calendar and Gmail" (there is no Drive scope; the reviewer will see this label in the video). Remove "Gmail"
   from `LATER_CONNECTIONS` in `b0_agent_client.js`.
4. One plain line under the Google Connect button, shown before the redirect, e.g. "NRG Agent will see your calendar
   events and send the emails you approve from your Gmail. It never reads your inbox." Google's Workspace API policy says
   the in-app disclosure "cannot be placed only in a privacy policy or terms of service". (UNVERIFIED whether reviewers
   require it for this app; it is cheap insurance.)
5. Nice to have: on Disconnect, also call Google's revoke endpoint (`https://oauth2.googleapis.com/revoke`) so the grant
   disappears from the user's Google account, and the video can show it.

**For Content (deploys with the same bundle):** see section 5 (privacy page gaps) and the /nrg-agent home page, which
today says "Email: Outlook today, Gmail planned" and "Live today, except WhatsApp and Gmail". After the bundle that is
false for sending. Update it to say Gmail sending is live (reading Gmail is not).

---

## Part 1. Publish now (about 10 minutes)

Do this on a computer, signed in to Google as **info@nrgtech.ca**.

**What this does, from Google's own pages:**
- Google issues 7-day refresh tokens only to apps "with a publishing status of Testing" (Google, *Using OAuth 2.0*).
  In production, connections stop expiring weekly.
- Google says apps in testing "are not applicable for verification"; you must "Publish App" first and only then
  "Prepare for Verification" (Google, *OAuth App Verification* help). So publishing is step one either way.
- While unverified, users see the **unverified app screen** before the consent screen, and the app is limited to
  "100 new users in total, after the app presents the unverified app screen". That cap "applies over the entire
  lifetime of the project, and it cannot be reset" (Google, *Manage App Audience*). It counts only users who grant the
  unapproved sensitive scopes. A handful of testers and pilot realtors is fine; do not open Google connection to a big
  cohort before approval.
- UNVERIFIED (not stated on Google's pages): that the unverified screen reads "Google hasn't verified this app" and a
  user continues with **Advanced → Go to nrgtech.ca (unsafe)**; that a Google **Workspace** company account (for
  example Andrade's) may be blocked by its admin's third-party app settings until verification; and that tokens issued
  while in Testing keep their 7-day expiry (so reconnect once, step 7).

Steps:
1. Open https://console.cloud.google.com/auth/overview
2. Top-left, click the project picker and choose **NRG Agent**. Check the name at the top says NRG Agent.
3. Left menu: click **Audience**.
4. Check **User type** says **External**. If it says Internal, stop and tell Rome.
5. Under **Publishing status** (it says **Testing**), click **Publish app**.
6. A box explains the change. Click **Confirm**.
   Expected: Publishing status now says **In production**. There may be a notice that the app needs verification;
   that is Part 2. Do not click "Prepare for verification" yet.
7. Open https://app.nrgtech.ca on your phone or computer → **More** → Google row → **Disconnect** (if connected) →
   **Connect** → choose your Google account. If you see the unverified screen, click **Advanced**, then the
   "Go to ..." link, then **Continue**.
   Expected: back in the app, "Google Calendar is connected".
8. Tell Rome: **"Google published"**.

**What Ops checks after you say "Google published":** the Google connection row in D1 for your user is `connected`
with a refresh token issued after the publish time; and again 8 days later that it is still `connected` (no "test
access lasts 7 days" error). Narges reconnects once too (Rome sends Lux a two-line note).

---

## Part 2. One verification submission (after the Gmail bundle is live)

**Do not start until Rome says "Gmail bundle live, Ops verified".** Ops first confirms live that the Connect button
asks Google for exactly the new scopes, a test send from a test account works, and the privacy and home page wording
are live.

### Step 1. Domain proof in Search Console (5 minutes, likely already done)

Google: "You must verify that you own all domains listed in your Authorized domains section", by a project owner or
editor, through Search Console.

1. Open https://search.google.com/search-console signed in as **info@nrgtech.ca**.
2. Click the property menu at top-left. If you see **nrgtech.ca** (a "Domain" property) in the list: done, go to Step 2.
3. If not: click **Add property** → left box **Domain** → type `nrgtech.ca` → **Continue**.
4. Google shows a TXT value starting `google-site-verification=`. Click **Copy**.
5. New tab: https://dash.cloudflare.com → account **NRGTech** → zone **nrgtech.ca** → **DNS** → **Records** →
   **Add record**. Type `TXT`, Name `@`, Content: paste, TTL Auto → **Save**. (Leave the existing
   `google-site-verification` record alone; two can coexist.)
6. Back in Search Console click **Verify**. If "not found", wait 2 minutes and click again.
   Expected: "Ownership verified".

### Step 2. Branding (10 minutes)

1. https://console.cloud.google.com/auth/branding with project **NRG Agent** selected.
2. Fill in exactly:
   - **App name:** `NRG Agent`
   - **User support email:** choose `info@nrgtech.ca` from the list
   - **App logo:** first save https://app.nrgtech.ca/icon-512.png to your Desktop (open it, right-click → Save Image
     As). Then click **Browse** and pick that file. (Square PNG, 512×512, 56 KB.)
   - **Application home page:** `https://nrgtech.ca/nrg-agent`
   - **Application privacy policy link:** `https://nrgtech.ca/privacy`
   - **Application terms of service link:** `https://nrgtech.ca/terms`
   - **Authorized domains:** one line, `nrgtech.ca` (this also covers app.nrgtech.ca). Remove anything else.
   - **Developer contact information:** `info@nrgtech.ca`
3. Click **Save**.
   Note: uploading a logo starts Google's brand check (Google estimate: 2 to 3 business days). The app keeps working.

### Step 3. Data Access: list exactly the scopes the app asks for (5 minutes)

1. Left menu **Data Access** → **Add or remove scopes**.
2. Tick these and nothing else (use the filter box to find each):
   - `openid`
   - `.../auth/userinfo.email`
   - the calendar scope Tech shipped (Rome will tell you which: expected `.../auth/calendar.events.owned`)
   - `.../auth/gmail.send`
   If one is not in the list: scroll to **Manually add scopes**, paste the full address Rome gives you, click
   **Add to table**, tick it.
3. Untick anything else (for example `calendar.events` if Tech moved to the `.owned` scope, any Drive or other Gmail
   scope).
4. Click **Update**, then **Save**.
   Expected: under "Your sensitive scopes" the calendar scope and `gmail.send`; nothing under "Your restricted scopes".
   If a scope you ticked appears under **restricted**, stop and tell Rome (restricted means a paid security assessment).

### Step 4. Check the OAuth client (2 minutes, look only)

1. Left menu **Clients** → click the **Web application** client (the only web client).
2. Under **Authorized redirect URIs** check there is exactly
   `https://app.nrgtech.ca/api/connect/google/callback`. Do not change or delete anything. Do not create a new secret.
3. Close the page.

### Step 5. Record the demo video (25 to 35 minutes including upload)

What Google wants (Google, *Sensitive scope verification* and *Verification requirements*):
- the end-to-end flow, "including the OAuth grant process", in **English**;
- the consent screen showing the **app name** and the requested scopes;
- the **browser address bar including the OAuth client ID** while on Google's sign-in page;
- the functionality **each** sensitive scope enables;
- uploaded to YouTube as **Unlisted**.

Setup before you press record:
- Use **Chrome**, English, one window, zoom 100%. Close other tabs except: Tab A app.nrgtech.ca, Tab B
  https://calendar.google.com, Tab C https://mail.google.com (all signed in to the **same** Google account you will
  connect; use info@nrgtech.ca so nothing real is touched).
- In NRG Agent, be signed in already, and **disconnect Google first** (More → Disconnect) so the full consent is shown.
  Also remove NRG Agent at https://myaccount.google.com/permissions so Google shows every permission line.
- Mac recording: press **Shift+Command+5** → **Record Entire Screen** → **Record**. Speaking is optional; short spoken
  lines help the reviewer.

Shot list (2 to 4 minutes; pause 3 seconds on every screen marked PAUSE):
1. Tab A: open https://nrgtech.ca/nrg-agent, scroll to the footer, show the **Privacy Policy** link. Say: "NRG Agent,
   an assistant for real estate agents, by NRGTech."
2. Go to https://app.nrgtech.ca (already signed in). Tap **More**, scroll to Connections, show the **Google Calendar and
   Gmail** row and the line explaining what is accessed. Click **Connect**.
3. On Google's account page: click once in the address bar so the full address is visible; scroll the address text
   to show `client_id=...apps.googleusercontent.com`. PAUSE.
4. Choose the Google account. If the unverified screen appears, show it, click **Advanced** → **Go to ...**.
5. Consent screen: PAUSE so "NRG Agent", the email, and each permission line are readable (calendar events, "Send email
   on your behalf"). If there are tick boxes, tick each one on camera. Click **Continue**.
6. Back in the app: the green "Google Calendar is connected" message.
7. **Calendar read:** tap **Today**: today's events appear under the calendar section. Switch to Tab B and show the
   same events in Google Calendar.
8. **Calendar write** (only if Tech built it): in **Chat** type
   `Add a showing tomorrow at 2 pm at 18 Elm Street, Ottawa` → confirm when asked → switch to Tab B, refresh, open
   tomorrow, show the new event.
9. **Gmail send:** in **Chat** type
   `Email test-verify@nrgtech.ca: confirm the showing tomorrow at 2 pm at 18 Elm Street` (Rome will give you the exact
   @nrgtech.ca test address) → show the draft → tap **Send** → switch to Tab C → **Sent** → open the message, showing
   it was sent from the connected Gmail address. Say: "NRG Agent only sends what the agent approves; it does not read
   the inbox."
10. **Remove access:** Tab A → More → Google → **Disconnect** → confirm. Then open
    https://myaccount.google.com/permissions and show NRG Agent's access (removed, if Tech added revoke; otherwise
    click NRG Agent → **Delete all connections** on camera).
11. Stop recording (**Command+Control+Esc**, or the stop button in the menu bar). The file lands on your Desktop.

Upload:
1. https://studio.youtube.com signed in as info@nrgtech.ca (create the channel if YouTube asks; name it NRGTech).
2. **Create** → **Upload videos** → pick the file.
3. Title: `NRG Agent - Google OAuth verification demo`. "No, it's not made for kids" → **Next** three times.
4. Visibility: **Unlisted** → **Save**. Copy the link.

Test records for cleanup (Ops lists them after): the test calendar event "18 Elm Street", the test email in Sent and in
the @nrgtech.ca inbox, the chat thread in your NRG Agent account.

### Step 6. Verification Center: submit (10 to 15 minutes)

1. Left menu **Verification Center** (if not there: **Audience** → **Prepare for verification**).
2. Click **Prepare for verification** / **Submit for verification** and work through the screens. Google re-shows the
   Branding details: check them and click **Save and continue**.
3. At the scope screen, for each sensitive scope paste the matching justification from section 3 below.
4. **Demo video link:** paste the YouTube link.
5. If asked how the data is used: choose the option that it provides the app's user-facing features, and tick that
   the app complies with the Google API Services User Data Policy including **Limited Use**.
6. Contact email: `info@nrgtech.ca`. Additional info box (paste):
   > NRG Agent (app.nrgtech.ca) is a subscription app for licensed real estate agents in Canada, by NRGTech
   > (nrgtech.ca). Sign-in to NRG Agent is by emailed one-time code; Google is an optional connection under More →
   > Connections. Privacy policy section 4 covers Google user data and Limited Use.
7. Click **Submit**.
   Expected: a confirmation on screen and an email to info@nrgtech.ca.
8. Tell Rome: **"Google submitted"** plus the date. Forward every Google email about the review to Rome (or paste it in
   chat); Ops drafts each answer for you to send.

---

## 3. Scope justifications (paste into Step 6)

Final wording depends on what Tech ships; Ops will confirm it against the live app before you submit.

**Calendar, version A (Tech built event creation; scope `calendar.events.owned`):**
> NRG Agent is a personal assistant app for licensed real estate agents. An agent connects their own Google account so
> NRG Agent can (1) show their appointments for the day on the Today tab, in the morning brief and when they ask in chat
> ("what is on my calendar Thursday?"), and (2) create an event when the agent asks in chat, for example "add a showing
> tomorrow at 2 pm at 18 Elm Street", after the agent confirms the details. Read access is needed to show the schedule;
> write access is needed to create the showings and meetings the agent requests, a core feature. We request
> calendar.events.owned because we only use the agent's own primary calendar; we never read or change calendars the
> agent does not own, never create, delete or share calendars, and never change calendar settings, so the broader
> calendar and calendar.events scopes are not needed. A read-only scope is not sufficient because event creation is a
> core feature. Calendar data is shown only to the account owner, is used only to provide these features, is not used
> for advertising, is not sold, is not used to train AI models, and the stored access is deleted when the agent
> disconnects.

**Calendar, version B (read only; scope `calendar.events.owned.readonly` or `calendar.events.readonly`):**
> NRG Agent is a personal assistant app for licensed real estate agents. An agent connects their own Google account so
> NRG Agent can show their appointments for the day on the Today tab, in the morning brief, and when they ask in chat.
> NRG Agent only reads events on the agent's own primary calendar and never creates, changes or deletes anything, so we
> request read-only access to events rather than any write or full-calendar scope. Calendar data is shown only to the
> account owner, is used only to provide these features, is not used for advertising, is not sold, is not used to train
> AI models, and the stored access is deleted when the agent disconnects.

**Gmail send (`gmail.send`):**
> NRG Agent drafts emails for real estate agents to their own clients, for example a reply to a new buyer inquiry or a
> showing confirmation. Each draft is shown to the agent in the app. Only when the agent reviews it and taps Send does
> NRG Agent send that single message from the agent's own Gmail address, so the client receives it from the agent and
> replies go to the agent's own inbox. NRG Agent never reads, lists, searches, labels, modifies or deletes anything in
> the mailbox. gmail.send is the narrowest Gmail scope that allows sending, so we do not request gmail.readonly,
> gmail.compose, gmail.modify or full mailbox access. The content of messages the agent sends is kept only in the
> agent's own NRG Agent history, is not used for advertising, is not sold, and is not used to train AI models.

(Tech confirms before submission: send happens only on the agent's tap, nothing reads the mailbox, and where sent
message text is stored.)

---

## 4. Timing: what happens after you submit

| Stage | Google's own estimate | Notes |
|---|---|---|
| Brand verification (name, logo, home page, privacy link, domain) | "2-3 Business days" (Google verification FAQ) | Starts when the logo is saved; often finishes before you submit. |
| Sensitive scope verification (calendar + gmail.send) | "10 Business days"; the developer guide says "can take up to 10 days" | Google: estimates are "not guaranteed" and timing depends on how fast we answer. |
| Restricted scopes / CASA security assessment | not needed | `gmail.send` is listed by Google as **Sensitive**, not Restricted. No paid assessment. |

- UNVERIFIED (developer forum reports, not Google): reviews often take 4 to 8 weeks, usually because the reviewer sends
  one or two rounds of questions (privacy wording, a video that does not show the client ID or a scope in use).
- During review: Google's team emails info@nrgtech.ca (project owners and editors). Reply in the same thread. The app
  keeps working; new users still see the unverified screen and count toward the 100-user cap until approval.
- After approval: the unverified screen and the user cap go away for the approved scopes. Users who connected before
  approval do not need to reconnect (UNVERIFIED).
- Adding any new scope later (for example Gmail reading, or calendar write if version B was used): Google says users
  will see the unverified screen and the 100-user cap again for that scope until it is approved; it needs a new
  submission and a new video.
- Cost: US$0 for this submission.

**Why one submission, not two:** submitting calendar now and Gmail later means two reviews (each about 10 business
days on paper, plausibly weeks), two videos and two rounds of questions, for no saving. Publishing now (Part 1) already
removes the weekly sign-outs, which was the urgent part. Both paths cost US$0; full Gmail reading would add a CASA
assessment, about US$540 to 1,800 a year per `_team/reports/2026-11-25-andrade-domains-gmail-research.md`, and is not
part of this decision.

---

## 5. Privacy page (nrgtech.ca/privacy) check, 2026-11-30

Already there (good): section 4 "Google user data"; the Limited Use sentence with a link to the Google API Services
User Data Policy; no ads, no sale; how to remove access (app and myaccount.google.com/permissions); retention and
deletion (section 8); AI processing via Anthropic with no training (section 3); same domain as the home page; footer
link from /nrg-agent.

Gaps for Content (deploy in the Gmail bundle, before Part 2):
1. **Gmail is missing.** Section 4 (and the "Google:" line in the data list) must add: with Gmail connected, NRG Agent
   sends the emails you approve from your Gmail address; it does not read, search or change your mailbox.
2. **Calendar wording must match the shipped scope.** Today it says NRG Agent will "create or change events you
   explicitly ask for", which the app does not do. Keep it only if Tech ships event creation (version A); otherwise
   remove it.
3. **Say Google data goes to the AI provider, and only for your request.** Section 3 covers AI processing in general;
   section 4 should say explicitly that calendar details (and email text you ask it to write) are sent to Anthropic's
   API only to produce your answers, brief and drafts, under terms that forbid training.
4. **The Workspace AI/ML sentence.** Add: "We do not use Google user data to develop, improve or train generalized
   artificial intelligence or machine learning models." (Google's Workspace API User Data and Developer Policy prohibits
   "using user data to create, train, or improve a machine learning or artificial intelligence model".)
5. **"Last updated"** date (currently 5 November 2026).
6. **Home page /nrg-agent** (not the privacy page, same deploy): "Gmail planned" and "Live today, except WhatsApp and
   Gmail" must say Gmail sending is live.

Terms (/terms) mention Google only as a third-party service; no change needed for Google.

---

## 6. What Roozbeh does, in total

| When | Action | Time |
|---|---|---|
| Today | Part 1 steps 1 to 8 (publish + reconnect) | about 10 min |
| After "Gmail bundle live, Ops verified" | Part 2 steps 1 to 4 (Search Console check, Branding, Data Access, client check) | 20 to 25 min |
| Same sitting | Step 5 video + upload | 25 to 35 min |
| Same sitting | Step 6 submit | 10 to 15 min |
| During review | Forward Google's emails; send the replies Ops drafts | 5 to 10 min per round |

## Sources (Google's own pages, read 2026-11-30)
- Using OAuth 2.0 (refresh token expiration, Testing status): https://developers.google.com/identity/protocols/oauth2
- Manage App Audience (Testing vs In production, 100 new-user cap): https://support.google.com/cloud/answer/15549945
- Unverified apps: https://support.google.com/cloud/answer/7454865
- Verification requirements (home page, privacy, domain, video, justification): https://support.google.com/cloud/answer/13464321
- OAuth App Verification help (publish before verification): https://support.google.com/cloud/answer/13461325
- Verification FAQ (2-3 / 10 business days / 6 weeks; new scopes later): https://support.google.com/cloud/answer/13463817
- Sensitive scope verification (video contents, "up to 10 days", least access): https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification
- Gmail scopes (gmail.send = Sensitive): https://developers.google.com/workspace/gmail/api/auth/scopes
- Calendar scopes (descriptions of `.owned` scopes): https://developers.google.com/workspace/calendar/api/auth
- Workspace API User Data and Developer Policy (AI/ML, in-app disclosure): https://developers.google.com/workspace/workspace-api-user-data-developer-policy
