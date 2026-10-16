# Automatic listings through CREA's DDF feed: findings and plan

> **ON HOLD (Roozbeh, 2026-10-09).** Pouya did not ask for this. There is no MLS integration and no property search in this phase; the site shows only his own listings, added by hand in his admin. Nothing below should be raised with Pouya or built until Roozbeh reopens it. Kept for reference.

Researched 2026-10-07. Sources: CREA's DDF Policy and Rules (January 2024), CREA's technology provider pricing notice, and a step-by-step REALTOR Link setup guide. Links are at the end.

## What it is

CREA's **Data Distribution Facility (DDF)** is the official way for a REALTOR to send their listings to their own website. The option that fits Pouya is called **"Member Website Feed – My Listings"**: a feed of only his own listings. A new listing would appear on pouyarealtor.ca on its own, and a sold or expired one would come off.

- **Cost to Pouya:** none. DDF is included in his CREA membership.
- **Different from what he declined:** no PropTx agreement, no SimplyRETS subscription, no listings from other agents.

## The three rules that shape our plan

1. **His brokerage must allow it.** A salesperson can only take part if Royal LePage Team Realty participates in DDF and has given him permission.
2. **He may not give his feed login to anyone.** The rules say participants "may not share or disclose their DDF credentials… to a Technology Provider or any other party." So he must never send them to NRGTech.
3. **A company that runs a member's website on their behalf counts as a "Technology Provider"** and needs its own agreement with CREA. New providers pay a **$1,500 onboarding fee**, plus quarterly fees based on how many feeds they run. I could not read the per-feed amounts (the price table is an image); they need to be requested from CREA.

## Two ways to do it

| | Route A: Pouya runs his own feed | Route B: NRGTech becomes a CREA Technology Provider |
|---|---|---|
| How | He creates the feed and picks "I will not be engaging a third-party Technology Provider". He pastes the login into his own admin page (Settings), where it's stored encrypted. NRGTech never sees it. | NRGTech applies to CREA, signs the data access agreement, and Pouya selects NRGTech as his provider in the wizard. |
| Cost | $0 | $1,500 once + quarterly per-feed fees |
| Timing | Days | CREA says it reviews applications within about a week, then onboarding |
| Catch | While the site sits on NRGTech's Cloudflare account, CREA could view NRGTech as the one operating it. It is cleanly "his own website" once the site and domain are handed over to him. | Only worth it if NRGTech plans to offer DDF listings to many clients. |

**Recommendation:** Route A, switched on **at handover**, when the site and domain move into Pouya's hands. Launch on October 23 with manual listings (already built), then turn the feed on. If NRGTech wants DDF as a product for other clients (Mike Assad asked for listing search too), Route B becomes a business decision worth making separately.

One email to CREA would settle the catch in Route A before any build work: ask whether a member-operated feed is acceptable while the developer hosts the site during the build.

## What we need from Pouya

1. **Ask his broker of record or office manager:** "Does Royal LePage Team Realty participate in CREA's DDF, and do I have permission to set up a Member Website Feed for my own website?"
2. **Create the feed** (about 10 minutes, once the answer is yes):
   1. Sign in at https://realtorlink.ca and click the **Data Feed** icon.
   2. Click **Add a Data Feed**.
   3. Feed type: **Member Website Feed – My Listings**.
   4. Operator: **I will not be engaging a third-party Technology Provider to operate my Data Feed**.
   5. Technical contact: his own name and email (the login is emailed there).
   6. Website URL: `https://pouyarealtor.ca`
   7. Review, read the Terms of Use, and click **Click Here to Agree to the Terms of Use and Save your Data Feed**.
3. **Paste the feed login into his admin page** (Settings → Listing feed), not into an email to us.
4. **Send us his brokerage's logo files** and any Royal LePage rules for using them. DDF requires the brokerage logo on every page.

## What we build (about 12–14 hours, after launch)

- A sync that reads his feed at least once a day (the rules require a refresh every 24 hours) and adds, updates and removes listings. Manual listings stay untouched.
- A "Sync now" button in the admin.
- The display rules CREA requires:
  - a "Powered by REALTOR.ca" logo on each listing, linking to that listing on REALTOR.ca
  - the listing brokerage's name shown with each listing
  - CREA's watermarks left on photos
  - the brokerage logo and the MLS®/REALTOR® trademark statement on every page (the statement is already there)
- CREA's analytics reporting, which the rules require for member websites.
- A "Listing feed" section in the admin Settings page for his login.

## Still to confirm

- The quarterly per-feed fees for technology providers (only matters for Route B).
- The exact sign-in details for the feed's programming interface. CREA's documentation is at https://ddfapi-docs.realtor.ca and will be checked when we build.
- CREA's answer on hosting during the build (the Route A catch).

## Sources

- CREA DDF Policy and Rules, January 2024: https://www.crea.ca/files/technology/english/DDFR-Policy-and-Rules-February-2024-ENG.pdf
- Technology provider pricing notice: https://crea.vanillacommunity.com/discussion/73/technology-provider-pricing-tiers
- REALTOR Link feed setup steps: https://realtypress.ca/setup-crea-ddf-feed-realtorlink/
- DDF technology providers page: https://www.realtor.ca/ddf/technology-providers
