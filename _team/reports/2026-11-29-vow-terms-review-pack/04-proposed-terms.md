# Proposed VOW Terms of Use, with changes marked

_DRAFT, 2026-11-29, Content. For the brokerage’s review. Not legal advice; the brokerage and its counsel decide the final text._

## How to read this

- The proposed text is in the quote blocks. It is written to the visitor, in plain language.
- `[NEW]` marks a clause that isn’t in today’s terms. `[CHANGED]` marks a clause that replaces today’s wording, which is quoted under "Was".
- **Was** quotes today’s text, **Why** gives the reason, with the VOW Policy paragraph (Article 8, PropTx MLS® Policies).
- `[REQUIRES SITE CHANGE, PLANNED: …]` marks a sentence describing something the website doesn’t do yet. It stays out of the published terms until the site does it, and it is checked live before publishing. Everything outside those brackets is true of the site as of 2026-11-29 (checked in `worker.js`, on live /vow-access, and in QA’s 2026-11-29 findings).
- `{braces}` are facts to fill in (see 05).

---

## Title and version

> **Terms of Use: sold and other MLS® data on ottawaidealhomes.ca**
> Version {YYYY-MM-DD}, approved by Royal LePage Team Realty, Brokerage on {date}.

- **[CHANGED] Was:** "DRAFT — PENDING BROKERAGE REVIEW"
- **Why:** final form requested by the brokerage review. The site will record this version on each new account instead of "draft-2026-08-17" (**site change**: version string and date).

## 1. Who operates this service [NEW]

> This sign-in gives you access to a Virtual Office Website (VOW): a password-protected part of ottawaidealhomes.ca where you can search MLS® data, including sold and leased prices. Narges Shahsavarani, REALTOR®, operates it with the consent of, and under the oversight, supervision and accountability of, Royal LePage Team Realty, Brokerage, Independently Owned and Operated, 1723 Carling Avenue, Ottawa, Ontario K2A 1C8 (the "Brokerage"). {If the Brokerage designates an Affiliated VOW Partner: "The website is built and hosted for the Brokerage by {NRGTech}, and listing data is delivered by {SimplyRETS}."}

- **Was:** "…and Narges (as the supervising brokerage) retains oversight and accountability for this access as required by the VOW policy."
- **Why:** para 1 and 1(b). The VOW belongs to the Member (the Brokerage); a salesperson operates one only with the Member’s consent and under its oversight. Today’s text calls Narges the brokerage, which isn’t accurate. The AVP sentence depends on Q3.

## 2. Your relationship with the Brokerage [CHANGED]

> By accepting these terms, you acknowledge that you are entering into a lawful broker-consumer relationship with the Brokerage, through Narges, so that you can search MLS® data on this website.
>
> This is not a representation agreement. Accepting these terms does not make Narges or the Brokerage your representative, and it creates no fee, cost or other financial obligation for you. If you and Narges decide to work together, any representation agreement would be a separate written document, clearly labelled, and never accepted by a click on this website.

- **Was:** "…you confirm you are a genuine prospective buyer or seller and are establishing a client relationship with Narges Shahsavarani / Ottawa Ideal Homes in order to view sold (closed) property listing data, in accordance with the applicable real estate board's Virtual Office Website (VOW) policy."
- **Why:** para 7(c)(i) requires the acknowledgement to be with the **Member**. Paras 7(c)(vii) and 7(d) say the terms may not create a financial obligation or a representation agreement. "Client" reads as representation under TRESA. Whether anything must be disclosed at this point under TRESA is Q4.

## 3. Your interest in real estate [CHANGED]

> You confirm that you have a genuine interest in buying, selling or leasing real estate of the kind shown on this website.

- **Was:** "a genuine prospective buyer or seller" (inside the first paragraph).
- **Why:** para 7(c)(iii) names purchase, sale **or lease**, of the type offered. The VOW shows leased prices too.

## 4. Personal use only [CHANGED]

> All MLS® data you see through this account is for your own personal, non-commercial use.

- **Was:** "Sold price data shown through this account is for your personal, non-commercial use only."
- **Why:** para 7(c)(ii) covers **all** MLS® data obtained from the VOW, not only sold prices.

## 5. No copying, sharing or scraping [CHANGED]

> You will not copy, redistribute, retransmit or otherwise use any of the data or listing information, except to consider buying, selling or leasing an individual property.
>
> You will not, directly or indirectly, display, post, share, distribute, publish, broadcast, transfer, sell or sublicense any listing information to any other person or organization. This includes "scraping" (screen or database scraping), "data mining", and any other activity meant to collect, store, re-organize, summarize or manipulate listing information or related data.

- **Was:** "You agree not to copy, redistribute, scrape, resell, or otherwise share this data with any third party or system."
- **Why:** paras 7(c)(iv) and 7(c)(vi) list these uses one by one. Following the list closely leaves less room for argument.

## 6. Who owns the data [NEW]

> You acknowledge that PropTx owns the MLS® database, the MLS® data, the PropTx MLS® System and the listing information, and holds the proprietary rights and copyright in them.

- **Why:** para 7(c)(v). It is missing today, and the live Privacy Policy wrongly names CREA as the owner (P7).

## 7. Compliance checks by the board [NEW]

> You authorize {the Association: the Ottawa Real Estate Board / PropTx, Brokerage to confirm}, its other Members, and their authorized representatives to access this VOW to check that it complies with the MLS® Rules and Policies (including the VOW Rules) and to monitor how Members’ listings are displayed.

- **Why:** para 7(c)(viii). The name of the Association is Q2.

## 8. What you will see, and accuracy [CHANGED]

> Through this account you can see sold and leased prices and dates for properties in the MLS® data available to this website. [REQUIRES SITE CHANGE, PLANNED: Prices agreed on conditional sales or leases are not shown.]
>
> MLS® data is deemed reliable but is not guaranteed accurate by {the Association}. Please verify any detail that matters to your decision. Estimates on this website, including Home Evaluation, are opinions based on market data. They are not appraisals.

- **Was:** "Only historic sold prices are shown — never pending or in-progress sale prices. Data is believed accurate but not warranted and should not be relied on as a substitute for a formal appraisal."
- **Why:**
  - The "never pending" statement isn’t true today: QA finding 2 shows agreed prices on conditional deals reaching signed-in users. It goes back in, bracketed, once the fix ships and is checked live.
  - Leased prices are shown, so the terms say so.
  - The accuracy line takes the wording of para 26.
  - "Not appraisals" keeps the existing caution and applies it to the Home Evaluation tool, which is the main reason people sign up.

## 9. Your account and password [CHANGED]

> You give us your name and a valid email address. Your email address is your username, and it can be linked to one account only. [REQUIRES SITE CHANGE, PLANNED: We will email you to confirm your address and that you accepted these terms. Sold data unlocks after you click the link in that email.]
>
> Your password is valid for up to 90 days. After that, you will be asked to renew it before you can see sold data again. Keep it private; it is for your use only.
>
> As board rules require, we keep a record of your name, email address and account details for at least 180 days after your password expires. We give it to the board if the board asks during a compliance or security review. Your password is stored only in a protected (hashed) form, never as readable text. [REQUIRES SITE CHANGE, PLANNED: We also keep a record of your searches on this account for the same purpose.]

- **Was:** "Your account access and password will expire periodically per board rules…"
- **Why:**
  - Para 7(a): the confirmation email and verification before access aren’t built yet (QA finding 3), so they stay bracketed.
  - Para 7(b): one account per email and the 90-day password are enforced today. The 180-day records are kept, since no deletion routine exists.
  - Para 19: no activity log was found in the code, so the audit-trail sentence stays bracketed until Tech confirms or builds it.
  - The hashed-password question is Q6.

## 10. Ending access [NEW]

> We may suspend or close your account if these terms are not followed, or if the board or the Brokerage requires it. You can close your account at any time by contacting Narges.

- **Why:** gives a clear remedy for breaches of clauses 4 and 5, and matches the Privacy Policy, which already offers account deletion on request. The broker may prefer other wording.

## 11. Privacy [NEW]

> We collect your name, email address, phone number (if you give it) and password to run this account, and we use them as described in our Privacy Policy at ottawaidealhomes.ca/privacy-policy. When you register, your details are emailed to Narges and saved in her client records and her client relationship system (Follow Up Boss), so she can answer your questions about listings.
>
> By accepting these terms, you consent to that collection, use and disclosure. Signing up for market-update emails is a separate, optional choice, and you can unsubscribe at any time.

- **Why:**
  - Para 7(c)(ix) requires the privacy policy to be displayed boldly and consent to be obtained.
  - These facts were checked in code: `handleVowRegister` emails the registration to Narges through FormSubmit.co and records it as an inquiry, which syncs to Follow Up Boss.
  - The marketing opt-in stays a separate, unticked box, as it is today (CASL).
  - Showing the policy on the form is **a site change** (P3); fixing the Privacy Policy itself is P7.

## 12. Questions [NEW]

> For questions about any listing on this website, contact Narges Shahsavarani, REALTOR®, at narges@ottawaidealhomes.ca or (613) 263 4943.

- **Why:** para 9 requires a contact route on the VOW, and para 11(d) a means to receive comments on data accuracy. The details are as live in the site footer.

## 13. Changes to these terms [NEW]

> If these terms change, we will ask you to accept the new version the next time you sign in.

- **Why:** each account records the version it accepted. Asking again on change keeps the record meaningful. **Requires site change, planned**: a re-acceptance prompt keyed on the version.

---

## Page copy around the terms (not part of the terms, for consistency)

| # | Where | Now | Proposed | Why |
|---|---|---|---|---|
| P1 | /vow-access subline | Ontario real estate rules require a free, password-protected account before sold (closed) prices can be shown — this is what makes Home Evaluation and HAI's comps meaningfully more accurate. | Real estate board rules let us show sold and leased prices only to visitors with a free, password-protected account. Signing in also gives Home Evaluation and HAI real sold prices to work from. | It’s a board rule, not provincial law; covers leases; no em dash |
| P2 | Password hint | At least 8 characters. Ontario VOW rules require this password to be reset every 90 days. | At least 8 characters. Board rules require you to renew it every 90 days. | Same reason |
| P3 | Terms checkbox (/vow-access) | I have read and agree to the terms above. | I have read and agree to the Terms of Use above, and I consent to the use of my information as described in them and in the Privacy Policy. (with a link) | Para 7(c)(ix) consent. **Site change** |
| P4 | Expired note | Your sold-data access has expired and needs to be renewed (Ontario VOW rules require this periodically)… | Your sold-data access needs a new password. Board rules ask for one every 90 days. Your account itself is fine: enter your current password and a new one to continue. | Same reason; no em dash |
| P5 | Home Evaluation sign-up step | I agree to the account terms for verified sold-price access. (link opens /vow-access) | Show the Terms of Use on the step (an expandable panel the visitor opens), then: "I have read and agree to the Terms of Use, and I consent to the use of my information as described in them and in the Privacy Policy." | Para 7(c) "open and review". **Requires site change, planned** |
| P6 | Account record | `termsVersion: "draft-2026-08-17"` | The approved version string | Record which terms each person accepted. **Site change** |
| P7 | Privacy Policy §7 and §6 | "…register for and confirm a password-protected account…"; data "owned by the Canadian Real Estate Association (CREA) and its member boards"; FormSubmit.co not listed among providers | Drop "and confirm" until 7(a) is built; name PropTx as owner of the MLS® data (CREA owns the trademarks); add FormSubmit.co to §6 | Accuracy; para 7(c)(v) and (ix) |

## Changes to the website that these terms depend on

These are for Tech (via Rome). None goes into the published terms before it’s live and checked:
1. Confirmation email and verified email before any VOW data (para 7(a); QA finding 3).
2. Terms shown on the Home Evaluation sign-up step (para 7(c); P5).
3. Privacy Policy link and consent at sign-up (para 7(c)(ix); P3), and the Privacy Policy fixes (P7).
4. No conditional-sale or conditional-lease prices to anyone (QA finding 2; clause 8).
5. A 100-listing cap per search (para 28; QA finding 4).
6. A VOW activity log, if Tech confirms there is none (para 19; clause 9).
7. Terms version recorded and re-acceptance on change (P6; clause 13).
8. Removal of the "DRAFT — PENDING BROKERAGE REVIEW" tag, only after the broker approves.
