# NRG Agent, step 2: app verification guide (owner tasks)

Written 2026-11-05. Do the parts in order; A and B are the ones that block real customers. Report back with the
step number you finished and anything a screen said that is not in this guide.

Why this matters: the Google app is still in **Testing** mode. In Testing mode Google expires every connection after
7 days and caps the app at 100 users. Publishing removes both limits; the verification review removes the
"Google hasn't verified this app" warning. Microsoft only shows an "unverified publisher" line and does not block,
so part D can wait.

---

## Part A. Deploy the new legal pages (5 minutes)

The privacy policy and terms now cover NRG Agent, connected Google/Microsoft data, AI processing, retention and
deletion. Google's reviewers read them. The deploy also serves the Microsoft publisher-domain file.

1. In Terminal:
   ```bash
   cd "/Users/roozbeh/NRGTech Website-Code-Claude/nrg-ai" && zsh scripts/deploy_worker.sh
   ```
   Expected: `JOURNEY TEST: PASS (39/39 passed)` and `DEPLOY OK`.
2. Open https://nrgtech.ca/privacy and confirm section 4 is titled "Google user data".
3. Open https://nrgtech.ca/.well-known/microsoft-identity-association.json and confirm it shows
   `{"associatedApplications":[{"applicationId":"<a long id>"}]}` (not an empty id).

---

## Part B. Prove you own nrgtech.ca to Google (10 minutes, needed before C)

Google will not review an app whose home page domain is not verified in Search Console. This also closes the
Search Console item that has been open since September.

1. Go to https://search.google.com/search-console and sign in with the Google account that owns the
   "NRG Agent" Cloud project (the same account you used for the OAuth client).
2. Click **Add property** → choose the left box **Domain** → type `nrgtech.ca` → **Continue**.
3. Google shows a TXT record that starts with `google-site-verification=`. Click **Copy**.
4. In another tab open https://dash.cloudflare.com → the **nrgtech.ca** zone → **DNS** → **Records** → **Add record**:
   - Type: `TXT`
   - Name: `@`
   - Content: paste the copied value
   - TTL: Auto → **Save**.
5. Back in Search Console click **Verify**. If it says "not found", wait 2 minutes and click Verify again.
   Expected: "Ownership verified".
6. While you are there: left menu **Sitemaps** → enter `sitemap.xml` → **Submit**. Expected: "Success".

---

## Part C. Google: publish the app and submit it for verification (30 minutes, then 1 to 4 weeks of waiting)

Everything is at https://console.cloud.google.com/auth/overview with the **NRG Agent** project selected (top-left
project picker).

### C1. Branding
1. Left menu **Branding**.
2. Fill in exactly:
   - App name: `NRG Agent`
   - User support email: `info@nrgtech.ca`
   - App logo: upload the file you get by opening https://app.nrgtech.ca/icon-512.png and saving it (File → Save, or
     right-click → Save Image). Google wants a square PNG up to 1 MB; this one is 512×512.
   - App home page: `https://nrgtech.ca/nrg-agent`
   - App privacy policy link: `https://nrgtech.ca/privacy`
   - App terms of service link: `https://nrgtech.ca/terms`
   - Authorized domains: `nrgtech.ca` (one line). If Google asks you to verify it, that is Part B; it should already
     show as verified.
   - Developer contact email: `info@nrgtech.ca`
3. **Save**.

### C2. Audience: publish
1. Left menu **Audience**.
2. User type should say **External**. Under Publishing status click **Publish app** → **Confirm**.
   Expected: status becomes **In production**. From this moment connections no longer expire after 7 days.
   (Narges and you should re-connect Google in the app once, so your tokens are issued under production.)

### C3. Data access: confirm the scopes
1. Left menu **Data Access** → **Add or remove scopes**.
2. Make sure exactly these three are ticked and nothing else:
   - `.../auth/userinfo.email` (non-sensitive)
   - `openid` (non-sensitive)
   - `https://www.googleapis.com/auth/calendar.events` (sensitive)
   If `calendar.events` is not in the list, use the box "Manually add scopes", paste
   `https://www.googleapis.com/auth/calendar.events`, click **Add to table**, tick it.
3. **Update** → **Save**.

### C4. The demo video (record before C5; Google requires it for the calendar scope)
Record a screen video, 1 to 2 minutes, no editing needed, and upload it to YouTube as **Unlisted**.

On a Mac: open QuickTime Player → File → New Screen Recording. Use Safari or Chrome in English.

Show, in this order, speaking or not (captions are not required):
1. Open https://app.nrgtech.ca, type your email, request the code, enter it. (Shows how a user reaches the app.)
2. Tap **More** → under Connections tap **Connect** next to Google Calendar.
3. On Google's consent screen, pause 3 seconds so the app name "NRG Agent", your email and the
   "See, edit, share, and permanently delete all the calendars" line are readable, then click **Continue/Allow**.
   (Google must see its own consent screen with this exact app name and the client ID it issued.)
4. Back in the app tap **Today**: show your calendar events appearing under "Your day".
5. Type in Chat: `Add a showing tomorrow at 2 pm at 18 Elm Street` and show the event being created.
6. Tap **More** → **Disconnect** next to Google, showing access can be removed.

Copy the YouTube link; you need it in C5.

### C5. Verification Center: submit
1. Left menu **Verification Center** (older consoles: it is the "Prepare for verification" button under Audience).
2. Fill in:
   - Demo video link: the YouTube link from C4.
   - Scope justification for `calendar.events` (paste this):
     > NRG Agent is a personal assistant app for licensed real estate agents. The agent connects their own Google
     > Calendar so the app can (1) show today's and tomorrow's appointments on the Today tab and in the 7:30 am
     > morning brief, and (2) create or change calendar events the agent explicitly asks for in chat, such as
     > "add a showing tomorrow at 2 pm". Read access is needed to display the schedule; write access is needed to
     > create the events the agent requests. Calendar data is shown only to the account owner, is not used for
     > advertising, is not sold, and is deleted when the connection is removed. The read-only scope is not
     > sufficient because event creation is a core feature.
   - If asked how data is used, choose "to provide the app's core features to the user" and confirm the Limited
     Use policy. The privacy policy section 4 contains the required Limited Use statement.
3. **Submit for verification**.
   Expected: an email from Google ("Your app has been submitted"). Replies come to info@nrgtech.ca; forward me
   anything that asks for changes. Typical wait: 1 to 4 weeks. The app keeps working during the wait; new users
   see the "unverified" warning and can click **Advanced → Go to NRG Agent (unsafe)** until approval.

---

## Part D. Microsoft publisher verification (optional now, 1 hour of forms, then up to 2 weeks)

This only removes the "unverified publisher" line on the Microsoft consent screen. Do it after A to C.

### D1. Publisher domain (10 minutes, needs Part A deployed)
1. https://entra.microsoft.com → **App registrations** → **NRG Agent** → **Branding & properties**.
2. Fill in: Home page `https://nrgtech.ca/nrg-agent`, Terms `https://nrgtech.ca/terms`, Privacy
   `https://nrgtech.ca/privacy`, and upload the same 512 logo (Microsoft wants 215×215 or larger, PNG).
3. **Publisher domain** → **Update domain** → tab **Verify a new domain** → type `nrgtech.ca` →
   **Verify and save domain**. Microsoft fetches the `.well-known` file you checked in Part A step 3.
   Expected: the publisher domain shows `nrgtech.ca`. If it fails, tell me the exact message.

### D2. Partner Center account (the long part)
1. Go to https://partner.microsoft.com/dashboard → sign in with your **work** Microsoft account
   (the one in the same Entra tenant as the app, not a personal Outlook/Hotmail account).
2. Enrol in the **Microsoft AI Cloud Partner Program** (free). It asks for the legal business name, address and a
   contact; Microsoft verifies the business, which can take days to two weeks. You get an email when verified.
3. In Partner Center → **Account settings** → **Identifiers**, copy the 7-digit **Partner One ID** (also called
   MPN ID).
4. Back in Entra → the NRG Agent app → **Branding & properties** → **Publisher verification** → **Add MPN ID to
   verify publisher** → paste the ID → **Verify and save**. Expected: a blue "Verified" badge.

---

## What I need back from you

- After Part A: "deployed" (I will verify the pages live).
- After Part B: "Search Console verified".
- After Part C5: the date you submitted and the YouTube link, so I can keep the file current and answer Google's
  reviewer questions if they come.
- Part D whenever it suits you.
