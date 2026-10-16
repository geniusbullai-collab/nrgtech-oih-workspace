# Putting pouyarealtor.ca online: your steps (Roozbeh)

**Where things stand (2026-10-13)**
- The site is finished and tested on this Mac.
- pouyarealtor.ca was registered on October 9 at **GoDaddy**. It still shows GoDaddy's parking page.
- Nothing is online yet, because the Cloudflare account and token for this project don't exist yet.

**What you'll have at the end:** the site live at https://pouyarealtor.ca in "review mode" (complete, but hidden from Google) for Pouya's final check.

Total time: about 30 minutes of your work, plus waiting for the domain to switch over (usually under an hour, sometimes a few hours).

---

## Step 1. Create the Cloudflare account (5 min)

1. Sign in at https://dash.cloudflare.com with your usual login.
2. Click the account name (top left) → **Add account** (or **Create account**).
3. Name it `Pouya Davoudi Website`. Choose the **Free** plan.

If you don't see an option to add an account, stop and tell me.

## Step 2. Add the domain to that account (5 min)

1. Inside the new account: **Add a domain** (or **Onboard a domain**) → type `pouyarealtor.ca` → **Free** plan.
2. Cloudflare scans the existing records and shows a list. Leave it as it is and click **Continue**. (The deploy script replaces GoDaddy's parking records with the site.)
3. Cloudflare shows **two nameservers**, something like `xxxx.ns.cloudflare.com` and `yyyy.ns.cloudflare.com`. Copy both.

## Step 3. Point the domain at Cloudflare, in GoDaddy (5 min + waiting)

This has to be done in the GoDaddy account that owns the domain. If that's Pouya's account, either he does it or he gives you access (GoDaddy → Account Settings → Delegate Access).

1. GoDaddy → **My Products** → **Domains** → `pouyarealtor.ca` → **DNS** → **Nameservers** → **Change Nameservers**.
2. Choose **I'll use my own nameservers**.
3. Paste the two Cloudflare nameservers from Step 2. Remove any others. **Save**.
   As of 2026-10-13 Cloudflare assigned: `alexis.ns.cloudflare.com` and `brianna.ns.cloudflare.com` (confirm on the domain's overview page).
4. Wait. Cloudflare emails you when the domain is **Active**. You can also click **Check nameservers** on the domain's overview page in Cloudflare.

You can do Steps 4–6 while you wait.

## Step 4. Create the API token (5 min)

1. Cloudflare → profile icon (top right) → **My Profile** → **API Tokens** → **Create Token** → **Create Custom Token**.
2. Name: `pouya-site deploy`.
3. Add these permissions:

   | Type | Item | Access |
   |---|---|---|
   | Account | Workers Scripts | Edit |
   | Account | D1 | Edit |
   | Account | Workers KV Storage | Edit |
   | Account | Account Settings | Read |
   | Account | Turnstile | Edit |
   | Zone | Zone | Read |
   | Zone | DNS | Edit |
   | Zone | Workers Routes | Edit |

4. **Account Resources:** Include → `Pouya Davoudi Website` only.
5. **Zone Resources:** Include → All zones from an account → `Pouya Davoudi Website`.
6. **Continue** → **Create Token**. Copy the token (it's shown once).

## Step 5. Save the token on this Mac (2 min)

The token goes in a file, not in the chat.

```bash
mkdir -p ~/.config/nrgtech/clients && nano ~/.config/nrgtech/clients/pouya.env
```

Type these two lines, with your values. The Account ID is on the new account's overview page, in the right-hand column.

```
CLOUDFLARE_ACCOUNT_ID=paste-account-id-here
CLOUDFLARE_API_TOKEN=paste-token-here
```

Save (Ctrl+O, Enter) and exit (Ctrl+X). Then lock the file:

```bash
chmod 600 ~/.config/nrgtech/clients/pouya.env
```

## Step 6. Deploy (2 min)

```bash
"/Users/roozbeh/NRGTech Website-Code-Claude/NRGTech-Client-Projects/Pouya-Davoudi/site/scripts/deploy.sh"
```

What it does:
- creates the database and photo storage
- sets up the spam check
- uploads the site
- generates the admin password
- runs the tests

It prints a private preview address ending in `.workers.dev`. If the domain isn't Active yet, it says so and tells you which nameservers GoDaddy needs.

**This script has not run against a real account before.** If it stops with an error, paste the output to Claude.

## Step 7. Connect the domain (2 min, once Cloudflare says Active)

Run the same command again:

```bash
"/Users/roozbeh/NRGTech Website-Code-Claude/NRGTech-Client-Projects/Pouya-Davoudi/site/scripts/deploy.sh"
```

This time it connects `pouyarealtor.ca` and `www.pouyarealtor.ca` to the site. The secure certificate can take a few minutes the first time. Then open https://pouyarealtor.ca.

## Step 8. Email sending (15 min, any time after Step 7)

Follow [EMAIL_SETUP.md](EMAIL_SETUP.md). Until it's done, the site still works and every lead is saved in the admin; it just doesn't send emails.

## Step 9. Hand it to Pouya for review

1. Get the admin password:

   ```bash
   grep ADMIN_PASSWORD ~/.config/nrgtech/clients/pouya.env
   ```

2. Send him the delivery email: [05_delivery_email.md](05_delivery_email.md). Attach or paste [ADMIN_GUIDE_FOR_POUYA.md](ADMIN_GUIDE_FOR_POUYA.md) and [03_google_reviews_guide.md](03_google_reviews_guide.md).
3. Send the password separately, by text or phone. He can change it himself under Settings.

## Step 10. After Pouya approves: go public

Add this line to `~/.config/nrgtech/clients/pouya.env`:

```
SITE_MODE=live
```

Run the deploy script once more. That removes the review banner and lets Google index the site. Then tell Claude, and the sitemap gets submitted to Google Search Console.

---

## If something goes wrong

| What you see | What it means |
|---|---|
| The script says the domain "is not in this Cloudflare account yet" | Step 2 isn't done, or the token's Zone Resources don't include this account |
| The script says "added but not active yet" | GoDaddy's nameservers haven't switched. Check Step 3, then wait |
| "COULD NOT connect pouyarealtor.ca" | Paste the message to Claude |
| https://pouyarealtor.ca shows a certificate warning | Wait 10–15 minutes after Step 7 and reload |
| The script stops at "Spam check" with SKIPPED | The token is missing "Turnstile: Edit". The site still works |
