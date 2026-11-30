# Sonya Schirmacher: remaining items before launch (as of 2026-10-21)

The site is live at **https://sonyaschirmacher.com** in **review mode**: online, hidden from search engines, with a "Preview for your review" banner.

| # | Item | Who | Your time |
|---|---|---|---|
| 1 | Email alerts for new leads (Resend) | You, then Claude | ~15 min |
| 2 | Google key, to show her review texts | You, then Claude | ~10 min |
| 3 | Her own listings | You / Sonya, then Claude | ~5 min |
| 4 | CRM in her admin | Claude | none (review only) |
| 5 | Sonya's review and approval of the content | Sonya, via you | ~30 min of her time |
| 6 | Real end-to-end test | You | ~5 min |
| 7 | Launch: indexing + Google Search Console | You, then Claude | ~5 min |
| 8 | After launch: update her links everywhere | Sonya | ~10 min |
| — | Later phase: text-message (SMS) alerts | Decision needed | — |

---

## 1. Email alerts (Resend): your steps

**What it does:**
- Every form on the site (contact, home evaluation, community requests, abroad, testimonials) emails Sonya at **sonyayouragent@gmail.com**.
- The visitor gets a "Thanks for reaching out" reply.
- Emails come from **Sonya Schirmacher `<hello@sonyaschirmacher.com>`**, a send-only address. Replies go straight to her Gmail.
- Leads are already being saved in her admin; this only adds the emails.

1. Go to **https://resend.com** → **Sign up**. Use an address you control for client accounts, because the free plan allows **one domain per account**, so Sonya needs her own account. The free plan covers 3,000 emails a month (100 a day), far more than she needs.
2. In Resend, go to **Domains → Add Domain** → enter `sonyaschirmacher.com` → region **North America (us-east-1)** → **Add**.
3. Resend shows 3–4 DNS records. **Don't add them yourself.** Tell Claude "Resend domain added", and Claude adds them to her Cloudflare DNS (the token already has DNS access).
4. When Claude says the records are in, click **Verify DNS Records** in Resend. Status turns **Verified**, usually within a few minutes.
5. Go to **API Keys → Create API Key**:
   - Name: `sonya-website`
   - Permission: **Sending access**
   - Domain: `sonyaschirmacher.com`
   - **Copy the key.** It's shown only once.
6. Save the key on this Mac. Run this, then add a new line `RESEND_API_KEY=` followed by the key, and save (⌘S):

   ```bash
   open -e ~/.config/nrgtech/clients/sonya.env
   ```

   **Don't paste the key in the chat.**
7. Tell Claude "Resend key saved". Claude redeploys and sends a test lead to confirm both emails arrive.
8. **Ask Sonya** to open the first alert in Gmail and, if it landed in Spam or Promotions, mark it **Not spam** and add `hello@sonyaschirmacher.com` to her contacts.

---

## 2. Google key (live review texts): your steps

The site already shows her **5.0 rating (6 reviews)** and a **Review Sonya on Google** button. The key adds the actual review texts, which update by themselves.

1. Go to **https://console.cloud.google.com**, signed in with the Google account you use for client keys. You can also use Sonya's own account if she prefers to own it.
2. Top bar → project picker → **New project** → name `Sonya Schirmacher website` → **Create** → select it.
3. **☰ → APIs & Services → Library** → search **Places API (New)** → **Enable**.
   - If Google asks for billing: **Billing → Link a billing account** (card needed). The site calls Google about 4 times a day, well inside the free monthly allowance, so expect **$0**.
4. **APIs & Services → Credentials → + Create credentials → API key**. Copy the key.
5. Click the new key:
   - **API restrictions → Restrict key** → tick **Places API (New)** → **Save**.
   - Leave **Application restrictions** at **None**. The site calls Google from Cloudflare's servers, so a website restriction would block it.
6. Open the site's admin at **https://sonyaschirmacher.com/admin**. The admin password is in the same file; open it with the command below and read the `ADMIN_PASSWORD=` line.

   ```bash
   open -e ~/.config/nrgtech/clients/sonya.env
   ```

7. In admin, go to **Settings → Google reviews**. Paste the key into **Google API key**, leave **Place ID** empty (it's already built in) → **Save and test**. The box shows a green **Connected** label with her rating when Google answers.
8. The review texts appear on the home page and the Testimonials page within a minute. Tell Claude and Claude double-checks.

---

## 3. Her own listings: what Claude needs

The Listings page is empty until her listings are added. For each listing she currently has (and any recent sold or leased she'd like shown), send **one** of these:
- the link to the listing on her Royal LePage site, **or**
- the MLS® number.

Also confirm with Sonya:
- that we may use the **listing photos** on her site (she's the listing agent, so normally yes), and
- whether sold or leased listings should be shown as "Sold" or "Leased" (optional).

Claude adds them, with photos, price, beds/baths and description, to the Listings page and the home page row. After launch she can add, edit or mark them sold herself in **admin → Listings**.

---

## 4. CRM in her admin: Claude builds, nothing for you to do

Planned (decision D1: built into her admin, no monthly fee):
- **Contacts:** every form on the site creates or updates a contact automatically, with the CASL consent record.
- **Pipeline:** New → Contacted → Showing / Appointment → Offer → Closed / Lost.
- **Notes and follow-up dates** on each contact; manual **Add contact** (for phone calls and referrals); **CSV export**.
- **No import is needed:** her intake said not to import existing contacts.

When it's built, you get a walkthrough, and Claude writes her **admin guide**.

---

## 5. Sonya's review and approval (send her the link)

Ask her to look at the site (the banner says it's a preview) and confirm, or send changes, on:
1. **Home page intro** (new sentence, written by us): *"Born and raised in Ottawa and Kanata, Sonya lives in Stittsville and helps clients buy and sell across Ottawa's west end, downtown and the Ottawa Valley. After 25 years in client-focused high-tech sales, she listens first and stays with you from the first call to closing day."*
2. **About page:** her bio, as on her Royal LePage page.
3. **The 8 community pages:** written by us from general facts. Please check each one, especially **Constance Bay** (flood note) and **White Lake** (cottage advice).
4. **Buying, Selling, Home evaluation, Second homes abroad** pages.
5. **Testimonials:** her 6 Royal LePage testimonials are shown, with names.
6. **The logo and colours.**
7. Optional: her own **photos** of any of the 8 communities.

---

## 6. Real end-to-end test (after item 1)

1. On your phone, open https://sonyaschirmacher.com/home-evaluation and submit a request with your own email. Tick the marketing box.
2. Check that **Sonya** gets the alert (with the address, type and bedrooms), **you** get the "Thanks" reply, and the lead appears in **admin → Leads**.
3. Tell Claude to mark it as a test so it's kept out of her numbers.

---

## 7. Launch (after Sonya approves)

**Claude:**
- switches the site to **live**: banner removed, open to search engines, sitemap published
- submits it to Bing / Yandex via **IndexNow**

**You, Google Search Console (about 5 minutes):**
1. Go to **https://search.google.com/search-console** → **Add property** → choose **Domain** → enter `sonyaschirmacher.com` → **Continue**.
2. Google shows a **TXT record** (`google-site-verification=…`). Copy it and paste it in the chat. It isn't a secret.
3. Claude adds it to her DNS. Click **Verify** in Search Console.
4. Claude then tells you to submit the sitemap: **Sitemaps → `https://sonyaschirmacher.com/sitemap.xml` → Submit**.
5. Optional: add Sonya as an owner (**Settings → Users and permissions**) so she gets Google's reports too.

---

## 8. After launch: Sonya updates her links (about 10 minutes)

- **Google Business Profile:** Edit profile → **Website** → `https://sonyaschirmacher.com`. This matters most for local search.
- **Instagram** bio link, **Facebook** page website, **YouTube** channel links.
- Her **email signature**.
- **sonyahomes.com** stays as it is (still goes to her Royal LePage page), as decided.

---

## Later phase: text-message (SMS) alerts (decision D2)

Her intake asked for lead alerts by **text** from a local number. We agreed: **email now, texts later**. When you want it:
- Use a Twilio local 613 number (about **US$1.15/month** + about **1¢ per text**), billed to her.
- Claude adds "text Sonya on every new lead" in about an hour.
- Canadian rules require registering the number for business texting first; Claude will walk you through it.
