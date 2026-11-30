# Chat 4 close-out: Ottawa Ideal Homes website + admin (Narges feedback of 2026-11-23)

_Chat 4, 2026-11-25. Everything below is live on ottawaidealhomes.ca and was checked on the live site after each of Roozbeh's deploys. Live version: a9b15f9e05c0a646._

## What shipped (in deploy order)

| # | What | Live since | What it means for Narges |
|---|---|---|---|
| 1 | "Forgot password?" and "Create one" on the sold-prices sign-in (/vow-access) and both Home Evaluation sign-in boxes | 24 Nov | A reset link arrives by email, works once, for 30 minutes. Limited to 3 per hour per address. |
| 2 | Blog: every post on its own page (ottawaidealhomes.ca/blog/…), 12 per page, featured photos, old links redirected, posts listed for search engines | 25 Nov | She keeps publishing from WordPress; each post now has its own shareable address. |
| 3 | CMA and comparison PDFs attached to client emails sent from the admin (reply box and HAIPA drafts) | 25 Nov | The PDF is attached; the link stays in the email too. Another client's report is never attached. |
| 4 | robots.txt: AI-training bots blocked, Google's Gemini crawler allowed, AI assistants may use the pages to answer questions | 25 Nov | Nothing to do. |
| 5 | Admin "Documents" card: website CMAs and NRG Agent documents on each inquiry and contact, with Open and Download | 25 Nov | See test step B below. |
| 6 | The old workers.dev copy of the site now redirects to ottawaidealhomes.ca | 25 Nov | Nothing to do. |
| 7 | Search and AI visibility: the data that tells Google and AI assistants who she is, new share cards and logo, homepage headline "Buying and selling homes in Ottawa, in English and Persian", footer "Narges Shahsavarani, REALTOR® · Royal LePage Team Realty, Brokerage, Independently Owned and Operated", office hours 9 am–7 pm | 25 Nov | Nothing to do. |
| 8 | Wording clean-up on the public pages (55 changes): no "expert"/"trusted" claims about her, no P.Eng. or licence year, "PhD in Management, Carleton University", 23 years in Ottawa and Nepean, more than 17 years of investment experience, PerPalate and Richard Robbins International removed, the unsourced curb-appeal chart bar removed | 25 Nov | Nothing to do. The Gatineau wording on /buyers stays as Roozbeh decided on 20 Nov. |

Also answered: her sign-in failed because there is no sold-prices account under narges@ottawaidealhomes.ca (she registered in September with her Gmail and Royal LePage addresses). Her 50 blog drafts stay in WordPress; content reviewed and fixed 47 drafts in place, and she publishes them herself.

## Test steps for Narges (for her guide; she does these signed in, on her phone)

**A. Create her sold-prices account (2 minutes)**
1. Open ottawaidealhomes.ca/vow-access.
2. Tap "Create Account" (or "No account yet? Create one").
3. Enter her name, narges@ottawaidealhomes.ca and a new password of at least 8 characters, and accept the terms.
4. She is signed in. "See what sold" and Home Evaluation now work for her.
5. Optional check of the reset: sign out, tap "Forgot password?", enter narges@ottawaidealhomes.ca, tap Send. An email from "Ottawa Ideal Homes by Narges" arrives within a few minutes (check Junk). Tap its link, set a new password, and she is signed back in.

**B. See NRG Agent documents in the admin**
1. Sign in at ottawaidealhomes.ca/admin.
2. Open Inbox and tap the 251 Tofino inquiry.
3. Just above "Activity" there is now a "Documents" section. It should list the 251 Tofino CMA made in NRG Agent (badge "NRG Agent"), plus any website CMA (badge "Website"), each with Open and Download.
4. Open Subscribers, then her own contact (narges@ottawaidealhomes.ca): its "Documents" section lists all NRG Agent documents that have no client attached. That is expected.
5. If the section says "NRG Agent is busy" or "did not answer", wait a few minutes and reopen the inquiry. Tell Roozbeh if it says "not connected yet".

**C. Confirm the CMA PDF is attached to emails**
1. In the admin, open Bill Meyer's inquiry (#175, 813 Maplecrest Avenue).
2. Use Edit & Regenerate, then "Draft Email", then Approve & Send, the same way as before; or reply from the inquiry with the report link in the message.
3. The email should arrive with the PDF attached ("OIH Home Evaluation - 813 Maplecrest Avenue.pdf"), and the link still in the text. Its Activity line lists "Attachments:".
4. If the Activity line says "Report NOT attached", it gives the reason (for example, the file is too large for Outlook); the link still went out.

## Waiting on Narges, then a small separate add-on (through Lux and Rome)
- Award wording (options in OIH/Marketing/AI-Visibility/award-options.md).
- Office days for 9 am–7 pm (then openingHours can go in the structured data).
- The Persian page (/fa) and Persian FAQ entries, after she reads the marked lines.
- PerPalate / BB Cafe and Richard Robbins International, if she wants either back.
- Correct the postcode on her Google Business Profile from K2A 1C9 to K2A 1C8.

## For Roozbeh
- Ask Royal LePage for a corrected logo badge: the artwork prints "…, Independently Owned and Operated, Brokerage", which splits the registered name. We do not edit their artwork.
- Three renovation-chart percentages (kitchen, bathroom, basement) have no source: add a source line or remove them.
- Decide whether "appraisal" may stay in blog drafts where it means a lender's appraisal.
- Still open from before: unknown addresses on the site show the HAI chat page with 200 instead of a real "not found" page.

## Files
Patch scripts (all in `_checks/`, each idempotent with `--check` and `--remove`): `patch_blog_pages.py`, `patch_b6_cma_attach.py`, `patch_robots_training.py`, `patch_b5_nrg_docs.py`, `patch_workers_dev_redirect.py`, `patch_vis_ab.py`, `patch_claims_hygiene.py`. Content reports: `_team/reports/2026-11-23-oih-blog-50-review.md`, `_team/reports/2026-11-24-oih-claims-hygiene.md`. Facts: `OIH/Marketing/AI-Visibility/final-facts.md`.
