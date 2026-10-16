# Showing your Google reviews on your website: setup guide for Pouya

**Time:** about 15 minutes. **Cost:** $0 at your site's usage.

Your website can show your Google reviews automatically, so new reviews appear on their own. Google provides them through a service called the **Places API**, which needs a free "API key" from a Google Cloud account in your name.

Google asks for a credit card to open the account. Your site makes about 120 requests a month, and Google's free allowance for this is 1,000 a month, so you should not be charged. Step 6 adds a safety limit so you can't be.

## Steps

**1. Open Google Cloud**
Go to https://console.cloud.google.com and sign in with the Google account you use for your Business Profile. Accept the terms.

**2. Create a project**
Click the project menu at the top → **New Project**. Name it `Pouya Realtor Website` → **Create**. Make sure it's selected at the top.

**3. Turn on billing**
Menu (☰) → **Billing** → **Link a billing account** → **Create billing account**. Choose Canada, enter your card, and finish.

**4. Turn on the Places API**
Menu (☰) → **APIs & Services** → **Library**. Search for **Places API (New)**. Open it and click **Enable**.
Important: choose the one with **(New)** in the name.

**5. Create your key**
Menu (☰) → **APIs & Services** → **Credentials** → **Create credentials** → **API key**. A key starting with `AIza…` appears. Copy it.
Then click **Edit API key**:
- Under **API restrictions**, choose **Restrict key**, tick only **Places API (New)**, and **Save**.
- Leave **Application restrictions** set to **None**.

**6. Add a safety limit**
Menu (☰) → **APIs & Services** → **Places API (New)** → **Quotas & System Limits**. Find the per-day request limits and set them to **50**.
Then Menu (☰) → **Billing** → **Budgets & alerts** → **Create budget**: amount **$5**, with email alerts. Google will email you if anything unusual happens.

**7. Add the key to your website**
1. Go to your website's admin page (we'll send you the link and password).
2. Open **Settings**.
3. Paste the key into **Google API key** and click **Save and test**.
4. You should see **Connected**, with your rating and the number of reviews.

**Please don't email the key.** Paste it only into your admin page. It's stored encrypted, and nobody at NRGTech sees it.

## If something doesn't work
- **"API key not valid"**: copy the key again, with no spaces before or after.
- **"Places API (New) has not been used in project…"**: step 4 wasn't completed. Enable it and wait a few minutes.
- **The wrong business appears**: tell us, and we'll give you a "Place ID" to paste into the second field.

We're happy to do this with you on a short screen-share call.
