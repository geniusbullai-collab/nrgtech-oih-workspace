# Connect info@nrgtech.ca to Client journeys: Google steps for Roozbeh

2026-12-16. Phase 3, option A (Roozbeh: "Yes, start P3 (A)"). About 10 minutes, all in a browser, done once.

**What it does.** Once connected, nrgtech.ca/admin/journeys reads the info@ mailbox every few minutes while the admin is open, but **only emails to or from the people listed there** (NRG Agent trials and subscribers). Their replies appear on their page, a reply turns their row red ("They wrote back: reply"), and when you press Send, the email goes out **from info@, in the same thread**, and sits in info@'s Sent folder. Nothing is sent without you pressing Send. You can disconnect it at any time with the Disconnect button on the page.

**Why "Internal".** A Google app marked Internal can only be used by nrgtech.ca accounts. Google needs no review for it and its sign-in doesn't expire after 7 days (the NRG Agent app's Google sign-in is "External / Testing", which is why it can't be reused here).

---

## Step 1. Make a Google Cloud project

1. Open https://console.cloud.google.com and sign in with your **@nrgtech.ca** admin account (not a personal Gmail).
2. At the top left, click the project picker, then **New project**.
3. Name: `NRGTech Admin Mail`. Organization: **nrgtech.ca** (it must show nrgtech.ca, not "No organization"). Click **Create**, then select the new project in the picker.

## Step 2. Turn on the Gmail API

1. Left menu: **APIs & Services → Library**.
2. Search **Gmail API**, open it, click **Enable**.

## Step 3. Set up the sign-in screen (Internal)

1. Left menu: **Google Auth Platform** (older screens call it **OAuth consent screen**). Click **Get started**.
2. App name: `NRGTech Admin`. User support email: pick your address. **Next**.
3. Audience: choose **Internal**. **Next**.
4. Contact email: your address. **Next**, tick the agreement, **Create**.

## Step 4. Add the two Gmail permissions

1. In Google Auth Platform, open **Data access**, click **Add or remove scopes**.
2. In the filter, type `gmail`, tick these two:
   - `.../auth/gmail.readonly` (read email)
   - `.../auth/gmail.send` (send email)
3. Click **Update**, then **Save** at the bottom.

## Step 5. Make the sign-in client

1. Open **Clients** (older screens: **Credentials → Create credentials → OAuth client ID**), click **Create client**.
2. Application type: **Web application**. Name: `NRGTech admin info@`.
3. Under **Authorized redirect URIs**, click **Add URI** and paste exactly:
   `https://nrgtech.ca/admin/journeys/mailbox/callback`
4. Click **Create**. A box shows a **Client ID** and a **Client secret**. Keep that box open.

## Step 6. Put the two values in your credentials file (never in a chat)

1. Open `~/.config/nrgtech/credentials.env` in a text editor.
2. Add two lines at the end, pasting the values from the box:
   ```
   INFO_GOOGLE_CLIENT_ID=paste-the-client-id-here
   INFO_GOOGLE_CLIENT_SECRET=paste-the-client-secret-here
   ```
3. Save the file and tell Claude "info@ keys are in". Claude copies them into the website's secrets with `nrg-ai/scripts/set_secret.sh` (it reads the file; the values never appear in the chat).

## Step 7. Connect (after Claude says the keys are set)

1. Open https://nrgtech.ca/admin/journeys, signed in to the admin.
2. The card at the top says "info@ mailbox: not connected". Click **Connect info@**.
3. Google asks which account: choose the account that **receives info@ mail**:
   - if info@nrgtech.ca is its own Google Workspace user, sign in as info@nrgtech.ca;
   - if info@ is an alias or group that lands in your own mailbox, sign in with your own @nrgtech.ca account. The page then sends as info@ if your Gmail has info@ set up under "Send mail as"; otherwise as your own address (the card says which).
4. Tick **both** boxes (read and send), click **Continue**.
5. You land back on Client journeys with "Connected … First sync found N emails".

**If Google says "Access blocked" or "admin hasn't approved this app":** open https://admin.google.com → Security → Access and data control → API controls → Manage third-party app access, find **NRGTech Admin**, set it to **Trusted**, then click Connect again.
