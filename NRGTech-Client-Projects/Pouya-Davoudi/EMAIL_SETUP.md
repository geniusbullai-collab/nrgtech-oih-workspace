# Email setup with Resend: your steps (Roozbeh)

## How email works on Pouya's site

| Email | Goes to | Appears from | Replies go to |
|---|---|---|---|
| New lead, new testimonial, new blog comment | **pouya@royallepage.ca** | Pouya Davoudi `<hello@pouyarealtor.ca>` | The visitor |
| "Thanks for reaching out" auto-reply | The visitor | Pouya Davoudi `<hello@pouyarealtor.ca>` | **pouya@royallepage.ca** |
| "Pouya replied to your comment" | The reader | Pouya Davoudi `<hello@pouyarealtor.ca>` | **pouya@royallepage.ca** |

**Why the sender isn't pouya@royallepage.ca:** an email service can only send from a domain we can prove we control, by adding records to that domain's DNS. royallepage.ca belongs to Royal LePage, so we can't. The site sends from his own domain, and every reply still lands in his Royal LePage inbox. `hello@pouyarealtor.ca` is send-only; nobody needs to check it.

**This can only be done after pouyarealtor.ca is registered and added to the project's Cloudflare account.**

## Steps (about 15 minutes)

1. **Create a Resend account for this project** at https://resend.com.
   Resend's free plan covers 3,000 emails a month and **one domain per account**, so this needs its own account rather than NRGTech's. A separate account is also easy to hand over to Pouya later.
2. **Add the domain:** Domains → Add Domain → `pouyarealtor.ca`, region North America.
3. **Resend shows 3–4 DNS records** (an MX and a TXT record on `send`, a TXT record named `resend._domainkey`, and an optional DMARC record). Either:
   - copy them here and Claude adds them to Cloudflare, or
   - add them yourself in Cloudflare → pouyarealtor.ca → DNS, each set to **DNS only** (grey cloud).
4. Back in Resend, click **Verify**. It usually takes a few minutes.
5. **Create an API key:** API Keys → Create → permission **Sending access**, domain `pouyarealtor.ca`. Copy it (shown once).
6. **Save it on this Mac**, in the same file as the Cloudflare token, as a new line:

   ```
   RESEND_API_KEY=paste-key-here
   ```

   The file is `~/.config/nrgtech/clients/pouya.env`. Don't paste the key in the chat.
7. **Run the deploy script again.** It sets the key, the sender name and the lead inbox on the site automatically.

## To change later
Add either of these lines to the same file and re-run the deploy script:
```
MAIL_FROM=Pouya Davoudi <hello@pouyarealtor.ca>
LEAD_TO=pouya@royallepage.ca
```
