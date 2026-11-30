# Current VOW Terms of Use, exactly as live

_Extracted 2026-11-29 by a read-only GET of https://ottawaidealhomes.ca/vow-access, checked against `renderVowAccessPage()` in root `worker.js`. The two match word for word. Typography is reproduced as served: em dashes, straight apostrophes, title case._

## Where the terms appear

| Surface | How the terms are shown | Acceptance |
|---|---|---|
| /vow-access, "Create Free Account" tab | Full text in a box above the checkboxes | Checkbox "I have read and agree to the terms above." (required) |
| Home Evaluation, "Create your free account" step (two copies of the widget in `worker.js`) | Not shown on the step. The checkbox links to /vow-access in a new tab | Checkbox "I agree to the account terms for verified sold-price access." (required). The visitor can tick it without opening the link |

On every path, sign-up records `termsVersion: "draft-2026-08-17"` and `termsAgreedAt` on the account (`handleVowRegister`).

## Page text around the terms (/vow-access)

> VERIFIED SOLD PRICES
>
> **Unlock Sold Price Data**
>
> Ontario real estate rules require a free, password-protected account before sold (closed) prices can be shown — this is what makes Home Evaluation and HAI's comps meaningfully more accurate.

Password field hint:

> At least 8 characters. Ontario VOW rules require this password to be reset every 90 days.

## The terms box (verbatim)

> DRAFT — PENDING BROKERAGE REVIEW
>
> By creating this account, you confirm you are a genuine prospective buyer or seller and are establishing a client relationship with Narges Shahsavarani / Ottawa Ideal Homes in order to view sold (closed) property listing data, in accordance with the applicable real estate board's Virtual Office Website (VOW) policy.
>
> Sold price data shown through this account is for your personal, non-commercial use only. You agree not to copy, redistribute, scrape, resell, or otherwise share this data with any third party or system.
>
> Only historic sold prices are shown — never pending or in-progress sale prices. Data is believed accurate but not warranted and should not be relied on as a substitute for a formal appraisal.
>
> Your account access and password will expire periodically per board rules, and Narges (as the supervising brokerage) retains oversight and accountability for this access as required by the VOW policy.

## Checkboxes and button under the terms (verbatim)

> ☐ I have read and agree to the terms above.
>
> ☐ Also send me occasional Ottawa real estate market updates and tips by email (optional — unchecked by default, unsubscribe anytime).
>
> [Create Account & Continue]

## Related live text, for reference

- Expired-password note on the Sign In tab: "Your sold-data access has expired and needs to be renewed (Ontario VOW rules require this periodically). Your account itself is fine — enter your current password below along with a new one to continue."
- The /vow-access page body has no link to the Privacy Policy. The site footer links to /privacy-policy.
- Privacy Policy §7 (live): "Sold-price data is made available only to visitors who register for and confirm a password-protected account … owned by the Canadian Real Estate Association (CREA) and its member boards." See 03, rows 7(a) and 7(c)(v): both claims are inaccurate today.
