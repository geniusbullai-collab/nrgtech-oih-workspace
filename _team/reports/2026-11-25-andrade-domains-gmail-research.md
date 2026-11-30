# Andrade Home Team: domains, custom hostnames, Gmail and Twilio opt-outs

Research brief for Rome, 2026-11-25. Read-only: no sign-ups and no vendor contact. All sources were checked on 2026-11-25.

**Question:** what do PropTx, Cloudflare, Google and Twilio allow? **Decision it serves:** where Andrade's listing and VOW pages live, and how NRG Agent sends and receives their email at launch.

---

## 1. PropTx IDX and VOW agreements: domains

**Short answer:**
- **Every URL that shows the feed is named on the agreement.** The member enters the website URLs when signing. PropTx declines URLs that are unreachable, "coming soon" or parked. The list can be updated later. [S1][S2]
- **Up to 3 URLs per agreement.** Guides say "1 to 3 per agreement" and "up to 3." Enter the top-level homepage, not a sub-page. [S1][S2][S3]
- **A URL can be active in only one agreement at a time,** even across different vendors. Any URL already on RealtyNinja's agreement must come off it, or that agreement must end, before ours can name it. [S1][S2]
- **Who signs:** the member signs in the PropTx portal (syndication.ampre.ca, the same one Narges used for OIH). The vendor then updates the agreement, the Broker of Record approves it, and PropTx processes it. [S1][S2]
- **A vendor-hosted page can count.** PropTx MLS® Policies, Article 8, s.1(a)–(b): a member, or a salesperson with the brokerage's consent, may have a VOW run "on the Member's behalf" by an Affiliated VOW Partner (AVP). No source says the domain must be owned by the member. **UNVERIFIED:** no source addresses vendor domains or sub-domains directly. [S4]
- **Sub-domains:** a named `homes.andradehometeam.ca` should be fine because it is its own top-level URL, but no source says so outright. **UNVERIFIED.**
- **Inference (not stated anywhere):** because of the one-agreement rule, a shared URL such as `app.nrgtech.ca` probably cannot appear on several clients' agreements. Each client therefore needs its own hostname.

## 2. Cloudflare for SaaS (custom hostnames)

**Short answer:**
- **Price:** 100 custom hostnames are included on every self-serve plan (Free, Pro, Business). Each extra one is US$0.10/month. This is a per-zone feature, separate from Workers Paid. Hostnames count toward billing from the moment they are created, including while still pending, until deleted. [S5][S6]
- **Cost for Andrade:** US$0.
- **Unknown:** whether enabling it asks for a payment method on file.

**Setup on our side (nrgtech.ca zone):** [S7][S8]
1. Enable Custom Hostnames.
2. Create a fallback-origin record with no real server behind it, e.g. `saas-origin.nrgtech.ca AAAA 100::` (proxied), and set it as the fallback origin.
3. Create a CNAME target, e.g. `customers.nrgtech.ca` (proxied), pointing to the fallback origin.
4. Add the custom hostname `homes.andradehometeam.ca`. Use HTTP validation, or TXT pre-validation if the hostname must be live before the cut-over.
5. Add a Worker route `homes.andradehometeam.ca/*` to the nrgtech Worker. The Worker picks the tenant from the `Host` header.
6. The hostname is ready when both its status and its SSL status show "active".

This is a route and DNS change, so it goes to Ops, outside `deploy_worker.sh`.

**Their side:** one record in GoDaddy DNS (their nameservers are ns21/ns22.domaincontrol.com): `homes CNAME customers.nrgtech.ca`. Add a TXT record only if we choose pre-validation. Using a sub-domain avoids the apex problem: pointing an A record at the root domain is not supported by default. [S7]

## 3. Gmail integration

**Short answer:**

**Scope classes** (from Google's scope table) [S9]:

| Scope | Class |
|---|---|
| gmail.send | Sensitive |
| gmail.labels | Non-sensitive |
| gmail.readonly | Restricted |
| gmail.modify | Restricted |
| gmail.compose | Restricted |
| gmail.metadata | Restricted |
| mail.google.com | Restricted |

**Verification for restricted scopes** [S10][S11]:
- A privacy policy on the app's own domain, linked from the consent screen.
- Limited Use compliance.
- An unlisted YouTube demo video showing each scope in use.
- A security assessment if restricted data is stored on or passes through our servers. NRG Agent does both, so it would need one.
- Re-verification and reassessment at least every 12 months after the assessor's Letter of Assessment.

**gmail.send alone:** Sensitive. It needs app verification but no CASA assessment. Google publishes no review time. [S9][S12]

**CASA security assessment:**
- Google sets the assessment level (AL1 or AL2) by risk, user count and scopes, and requires revalidation every year. Google publishes no price or timeline. [S11]
- Third-party figures:
  - TAC Security (Google's preferred lab), Tier 2: **US$540 per app** (includes 2 revalidation cycles), Premium about US$720–855 (unlimited revalidation), Enterprise US$1,800. [S13][S14]
  - Other labs, Tier 2: US$800–1,500+. [S13]
  - Tier 3 (lab penetration test): about US$4,500–8,000+. [S13]
  - Time: 1–3 weeks for Tier 2, plus Google's own review before and after. [S13]
- **ESTIMATE** for budgeting: US$540–1,800 per year plus about 2–6 weeks the first time.

**Can a Workspace admin allow the app to skip verification?**
- **Internal app: yes.** An app with user type Internal, owned by the client's own Workspace or Cloud Identity organisation, is exempt from verification. That means Andrade would create the Google Cloud project and OAuth client in their own organisation and give the credentials to NRG Agent. It covers andradehometeam.ca users only. [S10][S15]
- **"Trusted" setting on our app: partly.** An admin can mark our unverified app as Trusted in API controls, and its users can then install it. Google says unverified apps that read Gmail and have **more than 100 users worldwide** are restricted, and unverified apps get "100 new users in total". [S15][S16][S17]
- **Policy limit:** Google still says a public user-facing app must be verified before launch. Trusting the app is a way to pilot under the cap, not a compliant product. [S17]
- **Testing mode:** refresh tokens expire after 7 days, which does not work for a background mail assistant. [S18]
- **royallepage.ca mailboxes:** their Workspace admin is Royal LePage itself, MX confirmed Google [S22]. Neither exemption would come from the team.

**Alternative: send through Resend from andradehometeam.ca**
- Records to add in GoDaddy (exact values are generated per domain in Resend) [S19][S20]:
  - `resend._domainkey` TXT (DKIM public key)
  - `send` MX `feedback-smtp.us-east-1.amazonses.com` (priority 10)
  - `send` TXT `v=spf1 include:amazonses.com ~all`
- These do not touch their Google MX or SPF on the root domain.
- **Their DMARC is already `p=quarantine`** (relaxed alignment) [S22]. Mail must not go out until Resend DKIM is verified; after that, DKIM is aligned and passes.
- Sends go out `From: eduardo@andradehometeam.ca`, `Reply-To:` the same Gmail address, so replies land in their Gmail.
- **Limit:** sent mail does not appear in their Gmail Sent folder. Use Bcc-to-self or the NRG Agent log.
- **royallepage.ca:** we cannot send as royallepage.ca, because we have no DNS control and it would fail DMARC.
- **Cost:** Resend Pro allows 10 domains; another 100 domains cost US$20/month. Received email is included on every plan and counts toward the quota. [S20]
- **Receiving without Gmail scopes:** each agent sets a Gmail forward, or a filter-based forward, to a per-tenant NRG Agent inbound address on a sub-domain of nrgtech.ca, using Resend receiving (MX on that sub-domain, then a webhook) [S21][S23].
  - Gmail sends a confirmation to the forwarding address. Our inbound handler can capture it.
  - Workspace allows automatic forwarding by default; an admin can turn it off. [S24]
  - This gives triage on forwarded copies only. NRG Agent cannot label, archive or mark mail as read inside Gmail.

## 4. Twilio opt-outs on a Canadian long code

**Short answer: yes, by default, with no Advanced Opt-Out needed.**
- Twilio handles STOP, STOPALL, UNSUBSCRIBE, CANCEL, END, QUIT, REVOKE and OPTOUT on long codes (REVOKE and OPTOUT were added 2025-05-13). START re-subscribes the number. [S25][S26]
- The default list is English only, and **ARRET is not in it.** For French replies, either:
  - turn on Advanced Opt-Out on a Messaging Service with a Canada override (it is off by default and only support can turn it off again), or
  - handle ARRET in our own inbound code. [S25]
- **API sends:** after an opt-out, Twilio blocks later messages to that number with error 21610. The error page describes blocked sends to the "To" number, which is the API's parameter, so this applies to API messages. That last step is an inference from the error docs. [S27]
- Keep our own CASL record in step with the 21610 error.

---

## Recommendation

**(a) Listing and VOW pages:**
- Serve them from our Worker at **`homes.andradehometeam.ca`**, using a Cloudflare for SaaS custom hostname (US$0, one CNAME at GoDaddy).
- Name that URL, plus `andradehometeam.ca` if our widget is embedded there, on Andrade's PropTx IDX and VOW agreements naming SimplyRETS.
- Trade-offs:
  - Their own brand and SEO, and a first-party cookie for the VOW login.
  - It avoids sharing `app.nrgtech.ca` across clients' agreements.
  - It needs the cut-over with RealtyNinja planned, because a URL can sit on only one agreement.
- Fallback if their DNS step stalls: `andrade.nrgtech.ca`, which is in our zone and free, but is not their brand.

**(b) Email at launch:**
- **Sending:** Resend on andradehometeam.ca, verified before the first send because of their quarantine DMARC. Use their own address as From and Reply-To. Cost CA$0 extra.
- **Receiving:** Gmail auto-forward to an NRG Agent inbound address.
- Do not use Gmail API restricted scopes at launch.
- If they insist on true inbox triage at launch, the compliant CA$0 route is an **Internal OAuth app in their own Workspace** (andradehometeam.ca only).
- Budget verification plus CASA (about US$540–1,800 per year) only when several Gmail tenants justify it.
- gmail.send alone is an option later; it needs verification but no CASA.

## Risks and unknowns

- **Not confirmed by PropTx:** sub-domains, whether a vendor-domain page counts, and the 3-URL limit (vendor guides only). Draft question for PropTx or the Broker of Record: "May an IDX/VOW agreement name a sub-domain (homes.andradehometeam.ca) hosted by our AVP, alongside the root domain, while andradehometeam.ca is still on another vendor's agreement?"
- Which URLs are on RealtyNinja's current agreement.
- Who administers andradehometeam.ca Workspace, and whether forwarding is allowed there.
- CASA prices are third-party and partly dated 2024.
- Whether Cloudflare asks for a payment method to enable SaaS.
- Whether Twilio's default handling covers ARRET.

## Sources (all checked 2026-11-25)

1. Repliers, How to initiate and complete the TRREB/PropTx data agreement: https://help.repliers.com/en/article/how-to-initiate-and-complete-the-trrebproptx-data-agreement-61hop5/
2. myRealPage, How to fill out the PropTx data agreements (© 2025): https://knowledge.myrealpage.com/how-to-fill-out-the-proptx-data-agreements
3. RealtyNinja, How to fill out the PropTx data agreement: https://support.realtyninja.com/article/156-how-to-fill-out-the-propttx-data-agreement ; InCom: https://help.incomrealestate.com/portal/en/kb/articles/completing-your-trreb-agreements
4. PropTx MLS® Policies (OREB members site, file dated 2025-01-07), Article 8 VOW Policy, s.1, 12, 13: https://members.oreb.ca/wp-content/uploads/2025/02/2025-01-10_PropTx_MLSR_Policies.pdf
5. Cloudflare for SaaS plans (modified 2026-08-14): https://developers.cloudflare.com/cloudflare-for-platforms/cloudflare-for-saas/plans/
6. Cloudflare for SaaS quotas and billing: https://developers.cloudflare.com/cloudflare-for-platforms/cloudflare-for-saas/quotas-and-billing/
7. Cloudflare for SaaS getting started (updated 2026-06-19): https://developers.cloudflare.com/cloudflare-for-platforms/cloudflare-for-saas/start/getting-started/
8. Cloudflare, Workers as your fallback origin (updated 2026-11-08): https://developers.cloudflare.com/cloudflare-for-platforms/cloudflare-for-saas/start/advanced-settings/worker-as-origin/
9. Google, Gmail API scopes: https://developers.google.com/workspace/gmail/api/auth/scopes
10. Google, Restricted scope verification: https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification
11. Google Cloud Help, Security assessment: https://support.google.com/cloud/answer/13465431
12. Nylas, Google verification and security assessment guide (secondary): https://developer.nylas.com/docs/provider-guides/google/google-verification-security-assessment-guide/
13. Switch Labs, CASA Tier 2/3 providers and pricing ("as of 2024"): https://www.switchlabs.dev/post/casa-tier-2-tier-3-security-review-providers-pricing-and-the-cheapest-option
14. TAC Security CASA pages (direct page returned 403; figures via search snippets): https://tacsecurity.com/google-casa-cloud-application-security-assessment/ ; DEV write-up: https://dev.to/rem4ik4ever/my-saas-passed-casa-tier-2-assessment-and-yours-can-to-here-is-how-1b20
15. Google Workspace Admin, Control which apps access Workspace data (updated 2026-11-24): https://knowledge.workspace.google.com/admin/apps/control-which-apps-access-google-workspace-data
16. Google Workspace Admin, Authorize unverified third-party apps (updated 2026-11-10): https://knowledge.workspace.google.com/admin/apps/authorize-unverified-third-party-apps
17. Google Cloud Help, Unverified apps: https://support.google.com/cloud/answer/7454865
18. Google, Using OAuth 2.0 (refresh token expiry): https://developers.google.com/identity/protocols/oauth2
19. Resend, Create domain API (record examples): https://resend.com/docs/api-reference/domains/create-domain ; Domains intro: https://resend.com/docs/dashboard/domains/introduction
20. Resend pricing: https://resend.com/pricing
21. Resend, Receiving emails: https://resend.com/docs/dashboard/receiving/introduction
22. Public DNS via dns.google, 2026-11-25:
    - andradehometeam.ca: MX Google; SPF `include:_spf.google.com ~all`; google._domainkey present; `_dmarc` p=quarantine; NS GoDaddy.
    - royallepage.ca: MX Google.
23. Resend, Receiving with custom domains: https://resend.com/docs/dashboard/receiving/custom-domains
24. Google Workspace Admin, Let users automatically forward their Gmail: https://knowledge.workspace.google.com/admin/gmail/let-users-automatically-forward-their-own-gmail-emails
25. Twilio, Advanced Opt-Out (updated 2026-09-25): https://www.twilio.com/docs/messaging/tutorials/advanced-opt-out
26. Twilio changelog, Opt-out keywords added (2025-05-13): https://www.twilio.com/en-us/changelog/opt-out-additional-keywords-added-per-fcc-ruling
27. Twilio, Error 21610: https://www.twilio.com/docs/api/errors/21610
