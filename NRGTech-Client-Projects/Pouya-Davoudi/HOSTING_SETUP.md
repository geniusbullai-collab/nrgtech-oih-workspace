# Hosting setup (superseded)

> **Use [GO_LIVE_GUIDE.md](GO_LIVE_GUIDE.md) instead.** It replaces this file and includes connecting the domain. Kept for reference.

# Hosting setup: your steps (Roozbeh), about 10 minutes

Decision (2026-10-07): the site is hosted on a **separate Cloudflare account for this project**, under your own Cloudflare login, on the **free plan**.

Your saved NRGTech token only sees the NRGTech account, so the new account needs its own token.

## 1. Create the account
1. Sign in at https://dash.cloudflare.com with your usual login.
2. Open the account switcher (top left, the account name) and choose **Add account** (or **Create account**).
3. Name it `Pouya Davoudi Website`. Choose the **Free** plan when asked.

## 2. Create an API token for that account only
1. Go to **My Profile → API Tokens → Create Token → Create Custom Token**.
2. Name: `pouya-site deploy`.
3. Permissions (all on **Account**):
   - Workers Scripts: **Edit**
   - D1: **Edit**
   - Workers KV Storage: **Edit**
   - Account Settings: **Read**
   - Turnstile: **Edit** (for the spam check on forms; without it the site falls back to a basic bot trap)
4. Add these on **Zone** (needed at launch, to connect pouyarealtor.ca):
   - Zone: **Read**
   - DNS: **Edit**
   - Workers Routes: **Edit**
5. **Account Resources:** Include → only `Pouya Davoudi Website`. **Zone Resources:** Include → All zones from that account.
6. Create the token and copy it. It's shown once.

## 3. Save the token on this Mac
Create the file below. The token goes in the file, not in the chat.

```bash
mkdir -p ~/.config/nrgtech/clients && nano ~/.config/nrgtech/clients/pouya.env
```

Put these two lines in it (the Account ID is on the new account's overview page, right-hand side):

```
CLOUDFLARE_ACCOUNT_ID=paste-account-id-here
CLOUDFLARE_API_TOKEN=paste-token-here
```

Then lock the file:

```bash
chmod 600 ~/.config/nrgtech/clients/pouya.env
```

## 4. Deploy the draft
```bash
"/Users/roozbeh/NRGTech Website-Code-Claude/NRGTech-Client-Projects/Pouya-Davoudi/site/scripts/deploy.sh"
```

It creates the database and photo storage, deploys, generates the admin password, and runs the smoke test. At the end it prints the private preview address (`https://pouya-site.<something>.workers.dev`). The admin password is saved in the same `pouya.env` file as `ADMIN_PASSWORD`.

The script has been syntax-checked and the build has been dry-run, but it has not run against a real account yet. If any step fails, paste the output to Claude.

## 5. At launch (later)
1. In the new Cloudflare account: **Add a site** → `pouyarealtor.ca` (Free plan). Cloudflare gives you two nameservers.
2. In GoDaddy, set the domain's nameservers to those two.
3. Tell Claude. The remaining steps (connecting the domain to the site, turning off draft mode, lead email records) are done from here.
