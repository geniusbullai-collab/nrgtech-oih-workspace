# Domain setup: sonyaschirmacher.com

**sonyahomes.com is NOT part of this** (decided 2026-10-20): it stays at GoDaddy, forwarding to her Royal LePage page. Nothing changes on it.

Checked 2026-10-20:
- sonyaschirmacher.com is at GoDaddy and expires **9 February 2027**.
- It currently forwards to her Royal LePage page through GoDaddy forwarding.
- It has no email (no MX records), so nothing about email can break.
- DNSSEC is off, so there is nothing to switch off first.

How it fits together:
- **Cloudflare (Sonya's account, run by NRGTech)** handles DNS and hosts the site.
- **GoDaddy** only needs to point the domain at Cloudflare. It stays the registrar, and she keeps paying the renewal there.

---

## Part A: Roozbeh (Cloudflare, about 5 minutes, BEFORE Sonya starts)

Her API token can't add new domains, so this one step is done in the dashboard.

1. Sign in at **dash.cloudflare.com** with **info@nrgtech.ca** and open **Sonya's account** (the one the website runs in).
2. Click **+ Add** (top right) → **Connect a domain**.
3. Type `sonyaschirmacher.com` → leave **Quick scan for DNS records** selected → **Continue**.
4. Choose the **Free** plan → **Continue**.
5. The DNS records page shows the records Cloudflare copied from GoDaddy (two A records). **Leave them**; the deploy script removes them. Click **Continue to activation**.
6. Cloudflare shows **two nameservers**, for example `xxxx.ns.cloudflare.com` and `yyyy.ns.cloudflare.com`. **Copy both.**
7. Paste the nameservers into the message in Part B and send it to Sonya.

**Shortcut:** if Sonya would rather not do Part B herself, she can give us access instead. In GoDaddy she goes to **Account Settings → Delegate Access → Invite to Access**, enters info@nrgtech.ca and chooses **Products & Domains**. Then you do Part B from your login.

---

## Part B: Sonya (GoDaddy, about 10 minutes): message to send

> Hi Sonya,
>
> Your new website is ready to connect to your domain. Please make these changes in GoDaddy (about 10 minutes). Nothing changes for your email, because the domain has no email set up. Your other domain, sonyahomes.com, stays exactly as it is.
>
> **For sonyaschirmacher.com**
> 1. Sign in at **godaddy.com** → click your name (top right) → **My Products**.
> 2. Under **Domains**, find **sonyaschirmacher.com** and click **DNS** (or the three dots ⋯ → **Manage DNS**).
> 3. Open the **Forwarding** tab. Next to the forwarding to sonyaschirmacher.royallepage.ca, click the **trash can / Delete**, then confirm.
> 4. Open the **Nameservers** tab → **Change Nameservers** → choose **I'll use my own nameservers**.
> 5. Delete what's in the boxes and enter these two (exactly as written):
>    - `PASTE NAMESERVER 1`
>    - `PASTE NAMESERVER 2`
> 6. Click **Save**. If GoDaddy shows a warning, tick **"I understand…"** and click **Continue**.
>
> **Please also check:** on the domain's **Settings** page, make sure **Auto-renew** is **ON**. sonyaschirmacher.com expires 9 February 2027, and if it lapses, the website goes down with it.
>
> Text me when it's done. It can take from a few minutes up to 24 hours to take effect. During that time your old link keeps working.
>
> Thanks!

---

## Part C: after Sonya's change (Roozbeh tells Claude, Claude does the rest)

1. Cloudflare emails info@nrgtech.ca when the domain is **Active**. You can also check the account's Domains list.
2. Claude runs the deploy, which:
   - removes the old GoDaddy forwarding records
   - connects **sonyaschirmacher.com** and **www.sonyaschirmacher.com** to the website (free HTTPS certificate included)
   - runs the full check on the real domain
3. The site stays in **review mode** (hidden from Google) until you and Sonya approve it. After that, Claude switches it to live and submits it to the search engines.

**Not affected:** sonyahomes.com (still forwards to her Royal LePage page), her Royal LePage page, her Gmail (sonyayouragent@gmail.com) and her phone.

---

## Part D: Google reviews on the site (optional now, recommended before launch)

The site already shows her Google rating (5.0 from 6 reviews) and a **Review Sonya on Google** button that opens Google's review window for her profile directly. To also show the **review texts**, live from Google, the site needs a free Google Maps Platform key:

1. Go to **console.cloud.google.com**, signed in with the Google account NRGTech uses for client keys, and create a project named **Sonya Schirmacher website**.
2. Go to **APIs & Services → Library**, search **Places API (New)** and click **Enable**. Google asks for a billing account; usage stays well inside the free monthly allowance (the site calls Google about 4 times a day).
3. Go to **APIs & Services → Credentials → + Create credentials → API key**.
4. Click the key → **API restrictions → Restrict key → Places API (New)** → **Save**.
5. Sign in to **her site's admin → Settings**, paste the key into **Google Places API key** and click **Save**. Her Place ID is already built into the site.

The reviews then appear on the home page and the Testimonials page within a minute.
