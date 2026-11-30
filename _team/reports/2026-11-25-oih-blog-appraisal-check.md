# OIH blog: "appraisal" check (Content, 2026-11-25)

Read-only. Nothing in WordPress was created, edited, published or deleted. Only `posts-list` and `posts-get` calls were made.

## Rule applied (PLAYBOOK §8)

OIH never calls its own service an "appraisal". The tool is "Home Evaluation"; a realtor's opinion of value is a "home evaluation" or "comparative market analysis (CMA)". "Appraisal" is fine only for the lender's or mortgage appraisal done by an appraiser.

## Outcome

- **Must change: 0.** No post calls OIH's service or a realtor's opinion of value an "appraisal".
- **9 occurrences in 6 posts.** 6 LENDER (fine), 3 UNCLEAR.
- All 3 UNCLEAR ones mean a licensed appraiser hired by someone other than a lender: twice for an estate's date-of-death value, once as a way for a homeowner to find out their value. None of them refers to OIH. They need a ruling on whether the lender-only rule also covers these. I recommend keeping the estate ones (adding "by a licensed appraiser") and rewording the one in post 270 (fixes below).
- **Persian: 0.** «ارزیابی» does not appear anywhere. Post 286 (the Farsi buyer guide, live) was read in full by eye, not only by search.
- **Status changes since the 2026-11-24 review:** posts **225** and **226** are now **published** (live). 225 contains one LENDER use. There are now 46 drafts and 11 published posts, 57 in total.
- **Count differs from the earlier review.** That review counted 10 uses, with 2 in post 238. Post 238 now has only 1 (the "Appraisal" heading). Its last-modified time is 2026-11-24 07:29, the round-2 call-to-action edit. The other 9 match.

## Method

1. Listed every post on site 256551540 with status draft, publish, future, pending or private: 57 posts.
2. Ran WordPress's server-side search for `apprais`, which matches appraisal, appraisals, appraise, appraised and appraiser in the title, content and excerpt. It returned 6 posts: 225, 227, 231, 238, 241 and 270. Searching for «ارزیابی» returned 0 posts.
3. Opened each of the 6 posts (content and excerpt) and read every occurrence in its context. I also read post 286 in full for Persian wording, including «کارشناس ارزیاب».
4. **Not checked:** pages, SEO meta descriptions (only title, content and excerpt are searched), image captions and alt text stored in the media library, and comments.

## Findings

Links: drafts have no public URL yet, so the link is the WordPress `?p=` link. Published posts show their permalink. (Per the 2026-11-24 review, every post path on ottawaidealhomes.ca currently returns the HAI catch-all page; use /blog?post=<id>.)

| # | Post (id) | Status | Where | Sentence (quoted) | Class | Proposed fix |
|---|---|---|---|---|---|---|
| 1 | Why Isn't My Ottawa Home Selling? (225) | **publish** (live) · ottawaidealhomes.ca/2026/11/24/why-isnt-my-ottawa-home-selling/ | "Read the signals" list | "Offers that fall apart: Look at the home inspection results, financing or the appraisal." | LENDER | None needed. Optional: "...financing or the lender's appraisal." |
| 2 | Selling a House in an Estate in Ottawa (227) | draft · ?p=227 | Step 3 | "A Realtor's market evaluation or a formal appraisal can document it." | UNCLEAR (estate's licensed appraiser, not OIH, not lender) | Recommend keep, made explicit: "A Realtor's market evaluation or a formal appraisal by a licensed appraiser can document it." |
| 3 | Does an Estate Pay Capital Gains Tax...? (231) | draft · ?p=231 | "Why a date-of-death value matters" | "A Realtor's market evaluation or an appraisal helps the estate's accountant file correctly." | UNCLEAR (same as #2) | Recommend: "A Realtor's market evaluation or an appraisal by a licensed appraiser helps the estate's accountant file correctly." |
| 4 | What Are the Closing Costs for a First-Time Buyer? (238) | draft · ?p=238 | H3 heading of a closing-cost item | "Appraisal" (heading); body: "Sometimes paid by the lender, sometimes by you: usually a few hundred dollars." | LENDER | None needed. Optional heading: "Lender's appraisal". |
| 5 | Mortgage Pre-Approval in Ottawa (241) | draft · ?p=241 | "Pre-approval vs pre-qualification" | "Even so, final approval depends on the specific property and an appraisal." | LENDER | None needed. Optional: "...and the lender's appraisal." |
| 6 | What Is My Ottawa Home Worth? (270) | draft · ?p=270 | Quick answer | "...a Realtor's comparative market analysis or an appraisal gives the most accurate number." | UNCLEAR (presents an appraisal as a homeowner's route to their value, in the post that leads to Home Evaluation) | **Recommend change:** "...and a Realtor's comparative market analysis (CMA) gives the most reliable number for pricing. If you buy or refinance, your lender will order its own appraisal." |
| 7 | What Is My Ottawa Home Worth? (270) | draft · ?p=270 | "Different numbers" list, bullet label | "Appraisal: A licensed appraiser's opinion of value, usually ordered by a lender." (2 occurrences: "Appraisal", "appraiser's") | LENDER | None needed. Optional label: "Lender's appraisal:". |
| 8 | What Is My Ottawa Home Worth? (270) | draft · ?p=270 | **Excerpt** (shows on /blog cards) | "Online estimates, MPAC assessments and appraisals all give different numbers." | LENDER (refers to the bullet in #7) | None needed. Optional, so the card cannot be misread when it appears without the post: "Online estimates, MPAC assessments, a Realtor's CMA and a lender's appraisal all give different numbers. Here is how your home's market value is actually determined." |

### Totals (by occurrence)

| Class | Count | Posts |
|---|---|---|
| LENDER (fine) | 6 | 225, 238, 241, 270 ×3 (bullet ×2, excerpt) |
| OIH-SERVICE / VALUE-OPINION (must change) | 0 | none |
| UNCLEAR (ruling needed) | 3 | 227, 231, 270 (quick answer) |
| Persian «ارزیابی» | 0 | none |
| **Total** | **9** | **6 posts of 57** |

## Must-change list

None under the rule as written.

Recommended change (UNCLEAR, Rome's call): **270, quick answer**. It is the only use where an appraisal is offered as the homeowner's way to learn their value, in the post whose call to action is Home Evaluation. Replacement wording is in row 6 above. The other two UNCLEAR rows (227, 231) are accurate as they stand, since estates often use a formal appraisal. The "by a licensed appraiser" wording only makes clear that it is not our service.

## Side note (not about "appraisal")

- 225 (live) ends with "Start with a free home evaluation on ottawaidealhomes.ca". The tool name is written in lowercase and the link points to the homepage, not /home-evaluation. Optional fix: "Start with a free [Home Evaluation](https://ottawaidealhomes.ca/home-evaluation) on ottawaidealhomes.ca".

## Open questions

- **Rome/Roozbeh (continues Q1 from the 2026-11-24 review):** does the lender-only rule also allow "appraisal" for a licensed appraiser hired by an estate or a seller (227, 231, 270)? If yes, apply the optional wording only. If no, apply rows 2, 3 and 6 as written.
- Applying any of these edits needs Rome's go-ahead. Six edits are drafts. The 225 edit changes a live post.


## Ruling (Rome, 2026-11-25)
A licensed appraiser hired by an estate or owner is a real third-party appraisal, so "appraisal" stays in posts 227, 231 and 270. The rule is only that OIH's Home Evaluation is never called an appraisal. No edits to make; nothing was changed in WordPress.
