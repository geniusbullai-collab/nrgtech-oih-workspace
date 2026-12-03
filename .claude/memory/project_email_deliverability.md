---
name: project_email_deliverability
description: 2026-09-18 investigation of a 4-hour admin-panel email delay to Hotmail — our side took 1 s; cause is post-Microsoft delivery; DKIM for Microsoft 365 not set up (fix pending user action)
metadata:
  type: project
---

**Report (2026-09-18):** email sent from the admin panel Sep 17 4:18 PM EDT reached the client after 8 PM.

**Measured from D1 (read via the D1 query API with the same Cloudflare token the deploys use; this works):**
- `inquiry_activity` #108 draft_sent to `jesse_mark15@hotmail.com` logged 4:18:16 PM EDT (sent by info@nrgtech.ca via the Reply composer).
- `mailbox_messages` #52 folder `sentitems` for the same message: Microsoft's sentDateTime 4:18:17 PM EDT.
- **Our side = 1 second.** No queue or retry exists in `sendContactEmail()` (Graph sendMail directly; Resend only as fallback or for >2.7 MB attachments). The ~4 h delay happened between Microsoft 365 and Hotmail/Outlook.com.

**Domain email auth (ottawaidealhomes.ca), checked 2026-09-18:**
- DNS on Cloudflare (NS camilo/marissa). MX = Microsoft 365 (`ottawaidealhomes-ca.mail.protection.outlook.com`); tenant is **GoDaddy-federated** Microsoft 365 (sign-in via sso.godaddy.com).
- SPF `v=spf1 include:spf.em.secureserver.net include:secureserver.net -all` → GoDaddy's `spf-0.secureserver.net` includes `spf.protection.outlook.com`, so **SPF passes** for Microsoft 365 mail (4 of 10 lookups).
- **DKIM for Microsoft 365 is NOT set up**: `selector1/selector2._domainkey` absent. Microsoft signs with the onmicrosoft domain, so there is no aligned DKIM. Consumer Outlook.com/Hotmail is the provider most likely to defer or junk such mail from a low-volume domain. Resend DKIM (`resend._domainkey`) is present, so the Resend path is aligned.
- DMARC `p=none; rua=mailto:dmarc_rua@onsecureserver.net`.

**Fix path (pending user):** enable DKIM in the Microsoft 365 Defender portal (security.microsoft.com/dkimv2, reached through GoDaddy's Microsoft 365 admin) → it shows two CNAME values → Claude adds them to Cloudflare DNS → user clicks Enable. Optional: Exchange message trace on the Jesse email to confirm a Hotmail deferral vs a Junk-folder placement.

**Side notes:** the Reply composer's default subject is "Re: your inquiry to Ottawa Ideal Homes" even when there is no earlier thread (a mild spam signal on first contact; change offered, not made). HAIPA draft #22 for Jesse was still pending (the user sent a manual reply instead).

**Progress 2026-09-18:** user clicked "Create DKIM keys" in Defender (tenant `NETORG8722703.onmicrosoft.com`; new-format targets `selectorN-ottawaidealhomes-ca._domainkey.NETORG8722703.q-v1.dkim.mail.microsoft`). The deploy token can see the Cloudflare zone but gets "Authentication error" on DNS records (no DNS permission), so **the user added both CNAMEs in the Cloudflare dashboard themselves**. Verified: identical to Microsoft's values, grey-cloud DNS only, resolving on 1.1.1.1 / 8.8.8.8 / 9.9.9.9. At that time Microsoft had not yet published the key TXT behind the targets (normal delay); a background poll was left watching for `v=DKIM1`. **Next:** once published, the user sets "Sign messages for this domain with DKIM signatures" to Enabled; then send a test from the admin panel and read the received headers for `dkim=pass header.d=ottawaidealhomes.ca`. Later step (not done): tighten DMARC from p=none after reports show Microsoft + Resend both aligned.

**DKIM ENABLED 2026-09-18.** Microsoft published both 2048-bit keys (selector1 + selector2 TXT `v=DKIM1;k=rsa` via the CNAME chain) and the user switched signing to Enabled in Defender (accepted, "may take several minutes to synchronize"). **Remaining:** confirm with a real test email's headers (`dkim=pass header.d=ottawaidealhomes.ca`); asked the user to send a test from the admin panel (info@nrgtech.ca can be read through the connected mailbox). DMARC tightening deferred ~2 weeks.

Related: [[project_m365_mailbox_sync]], [[project_haipa_admin_assistant]], [[project_admin_crm_panel]].

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
