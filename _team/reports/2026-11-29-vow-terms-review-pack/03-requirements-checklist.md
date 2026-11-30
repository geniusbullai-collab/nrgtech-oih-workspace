# VOW Policy requirements vs. the current terms

_DRAFT, 2026-11-29, Content. This is a working checklist, not a legal opinion. The brokerage and its counsel decide what the policy requires._

**Source.** PropTx MLS® Policies, Article 8, Virtual Office Website Policy (VOW). PDF dated 2025-01-07, hosted by OREB at https://members.oreb.ca/wp-content/uploads/2025/02/2025-01-10_PropTx_MLSR_Policies.pdf. Content read paras 1–29 directly on 2026-11-29; Research had cited it in `_team/reports/2026-11-29-proptx-status-display-rules.md`. Paragraph numbers below are the policy's own.

**Extraction gap.** In the copy we read, para 7(c)(ix) breaks off after "including the fact that:" and continues straight into 7(d). The list of facts the privacy policy must disclose did not come through. The broker should check that sub-paragraph in the original.

**Facts about the site** come from root `worker.js` (code read 2026-11-29), a read-only GET of live /vow-access, and QA’s `OIH/Admin-Redesign/qa/2026-11-29-contract-date-signoff.md` (cited as "QA finding n").

Key: **Meets** · **Partly** · **No** · **Site**: a requirement on how the website works rather than on the terms text. It is listed so the broker sees the whole picture.

## A. What the Terms of Use must contain (para 7(c))

| Para | Requirement (short) | Current terms | Status | Proposed fix (04) |
|---|---|---|---|---|
| 7(c) intro | Consumer must "affirmatively express agreement" to terms the consumer must **open and review** | /vow-access: full text shown above a required checkbox. Home Evaluation sign-up: a checkbox links to the terms in a new tab and can be ticked without opening them | Partly | Page change P5: show the terms on the Home Evaluation step. **Requires site change, planned** |
| 7(c)(i) | Acknowledges entering a lawful broker-consumer relationship **with the Member** | "establishing a client relationship with Narges Shahsavarani / Ottawa Ideal Homes". It names the salesperson and the trade name, not the Member (the brokerage). Under TRESA, "client" also suggests representation | Partly | Clause 2 |
| 7(c)(ii) | MLS® data for the consumer’s personal, non-commercial use only | "for your personal, non-commercial use only" | Meets | Clause 4 (wording kept, widened from "sold price data" to all MLS® data on the VOW) |
| 7(c)(iii) | Bona fide interest in the purchase, sale **or lease** of real estate **of the type offered** | "a genuine prospective buyer or seller". Lease and "type offered" are missing | Partly | Clause 3 |
| 7(c)(iv) | Won’t copy, redistribute, retransmit or otherwise use the data, except to consider buying, selling or leasing an individual property | "not to copy, redistribute, scrape, resell, or otherwise share". The permitted-use exception and "retransmit" are missing | Partly | Clause 5 |
| 7(c)(v) | Acknowledges **PropTx’s** ownership, proprietary rights and copyright in the MLS® Database, data, System and Listing Information | Missing. The live Privacy Policy §7 says the data is "owned by CREA and its member boards" | No | Clause 6; Privacy Policy fix (P7) |
| 7(c)(vi) | Won’t display, post, disseminate, distribute, publish, broadcast, transfer, sell or sublicense; includes scraping, data mining, and any activity to collect, store, re-organize, summarize or manipulate | Covers "scrape, resell, share". Missing: display, post, publish, broadcast, transfer, sublicense, data mining, and the collect/store/summarize wording | Partly | Clause 5 |
| 7(c)(vii) | A click is enough after opening the terms; terms may **not** impose a financial obligation or create a representation agreement | Click acceptance: yes. No statement that there’s no fee and no representation. "Client relationship" points the other way | Partly | Clause 2 |
| 7(c)(viii) | Terms expressly authorize the Association, other Members and their authorized representatives to access the VOW to verify compliance and monitor display of Members’ listings | Missing | No | Clause 7 |
| 7(c)(ix) | VOW displays a privacy policy that **boldly** informs consumers of all collection, use and disclosure, and **obtains their consent** (see the extraction gap above) | No privacy link on /vow-access (footer only). Consent isn’t asked for. The Privacy Policy omits FormSubmit.co, which emails each registration to Narges. Its §7 says accounts are "confirmed", which isn’t true today (7(a) below) | Partly | Clause 11 + checkbox wording P3 + Privacy Policy fixes P7. **Requires site change, planned** |
| 7(d) | Any agreement creating a fee or representation is separate, prominently labelled, not accepted by click | No such agreement on the site | Meets | Clause 2 states it |

## B. Identity, verification and records (paras 1, 6, 7(a), 7(b))

| Para | Requirement (short) | Site today | Status | Proposed fix |
|---|---|---|---|---|
| 1, 1(b) | VOW is the Member’s. A salesperson may operate one **with the Member’s consent**, under the Member’s oversight, supervision and accountability | Terms say "Narges (as the supervising brokerage) retains oversight". Narges is a REALTOR® with the brokerage, not the brokerage. Whether written consent exists is unknown | No | Clause 1; open question Q1 |
| 1(a) | Member may designate an Affiliated VOW Partner (AVP) to operate the VOW | NRGTech builds and hosts the site; SimplyRETS delivers the data. Whether either is designated as an AVP is unknown | Unknown | Open question Q3 |
| 6 | Relationship established first, including any disclosure required by provincial law | The site gives no RECO disclosure at sign-up. Whether TRESA requires one at this point is for the brokerage | Unknown | Open question Q4 |
| 7(a) | Name + valid email; **email confirming agreement to the terms**; access only **after** the email is verified | Name and email are collected. No email is sent. The session is created in the same response and sold data shows at once (QA finding 3; `handleVowRegister`) | No | Clause 9 bracketed. **Requires site change, planned** |
| 7(b) | Unique username/password; one account per email | Email is the username; a second sign-up with the same email is refused (`account_exists`) | Meets | Clause 9 |
| 7(b) | Password valid up to 90 days, then renewed | Enforced at every sold-data call (QA finding 8). Gap: a voluntary change accepts the same password again | Meets, minor gap | Clause 9; site fix suggested (QA) |
| 7(b) | Keep name, email, username and current password ≥ 180 days after the password expires; give them to the Association on request | Account records are kept with no deletion routine found. The password is stored only as a one-way hash, by design | Meets in practice | Clause 9; open question Q6 (is a hash an acceptable "record of the current password"?) |

## C. Website requirements outside the terms text

| Para | Requirement (short) | Site today | Status |
|---|---|---|---|
| 8 | Copyright notice as provided by the Association | Footer carries CREA trademark notices. No PropTx copyright notice found | Open question Q5 |
| 9 | Prominent email, phone or chat to reach the Member | Site header and footer carry Narges’s contact details | Meets (site); Clause 12 repeats them |
| 10 | Reasonable efforts to monitor for and prevent scraping | Not checked in this pack | Tech to confirm |
| 11(f) | No MLS® data beyond what is permitted | QA findings 1–2: Expired/Withdrawn records were public by ID, and conditional-sale prices reached signed-in users. Fixes are in progress | No, fix in progress |
| 12 | Written notice to the Association; VOW accessible to the Association and all Members | Unknown | Open question Q2 |
| 19 | Audit trail of consumers’ VOW activity, available to the Association | No VOW activity log found in `worker.js` | Tech to confirm; likely **requires site change** |
| 26 | Notice on all MLS® data: "deemed reliable but is not guaranteed accurate by the Association" | Listing popup: "Listing information is believed accurate but not guaranteed". It doesn’t name the Association. Narges’s own listing pages use "deemed reliable but is not guaranteed" | Partly |
| 28 | At most 100 listings per search | Not capped: a sold search returned 1,000 (QA finding 4) | No. **Requires site change, planned** |

## D. Statements in today’s terms that aren’t accurate

| Current statement | Why it doesn’t hold | Proposed |
|---|---|---|
| "Narges (as the supervising brokerage)" | Narges is a REALTOR® registered with Royal LePage Team Realty, Brokerage. The brokerage is the Member | Clause 1 |
| "Only historic sold prices are shown — never pending or in-progress sale prices." | QA finding 2: agreed prices on conditional deals reach signed-in users through the listing API and popup. Leased prices are also shown, and the terms don’t mention them | Clause 8. The "never conditional" sentence is published only after the fix ships |
| "establishing a client relationship" | Under TRESA, "client" means a represented person. Para 7(c)(vii) says the terms may not create representation | Clause 2 |
| Page subline "Ontario real estate rules require…" and the password hint "Ontario VOW rules…" | The rule is the board’s (PropTx VOW Policy), not provincial law | P1, P2 |
