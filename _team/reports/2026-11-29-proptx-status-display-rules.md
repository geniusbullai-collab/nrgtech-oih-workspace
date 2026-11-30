# PropTx / CREA display rules by listing status (OIH, ottawaidealhomes.ca)

Research, for Rome. Checked 2026-11-29. Read-only; nothing sent.

**Question:** which non-active statuses, and which of their fields, may ottawaidealhomes.ca show to a visitor who is not signed in, and which must sit behind the VOW sign-in? **Decision it serves:** what the 2026-11-29 public-search hardening has to filter, on top of removing sale fields.

## Answer

PropTx's rule is that nothing from the MLS database may be displayed "except as permitted" by the VOW rules, the VOW Policy, other MLS Rules or the VOW Datafeed Agreement (PropTx Rule 8.18; VOW Policy para 11(f)) [1][2]. So a public field needs a permission, and for a signed-out visitor that permission is our IDX agreement. The VOW Policy names exactly what the VOW feed adds on top of normal listing data: "sold and Pending Sold properties" and "withdrawn, expired, suspended, or terminated" listings (para 15) [1]. Those may only reach consumers who have registered, had their email verified and accepted the Terms of Use (paras 1, 6, 7) [1].

What that means for each part of the brief:
1. **Expired, Terminated, Withdrawn, Suspended and Hold.** These must come off every public path now. Behind the sign-in they are allowed, with list price and days on market.
2. **Leased (closed) rentals.** Treat them exactly like Closed sales, so VOW-only. PropTx reports rentals and leases the same way as sales, and our feed files them as Closed with the lease price in `closePrice`.
3. **Conditional deals (Sold Conditional, Sold Conditional Escape, Leased Conditional).** The listing itself is still live inventory and can stay public. The status label can very likely be public too: OREB says these listings show "as Active on Realtor.ca" [4], and a third-party PropTx developer measured them inside the IDX feed [9]. The agreed price must not be shown anywhere, signed in or not: RECO's 2018 guidance on the TREB ruling says the price of a conditional offer should not be shared, even though a sold price may go on a VOW [11]. The contract or conditional date should not be public either. The rules point the same way: the price is recorded firmly only at the firm sale, and the 2016 Tribunal order's "Pending Sold" class covers only firm deals [2][3][8].

The exact text of the IDX agreement and of the PropTx MLS Rules on IDX scope is behind the PropTx syndication login, and the public copies return 404 or 403. Everything that rests on IDX scope is marked UNVERIFIED below, and there is a short question for PropTx at the end.

Background: OIH holds all three PropTx agreements with SimplyRETS as vendor: DLA #1870159, IDX #1870222 and VOW #1870225, all ACTIVE as of 2026-08-10 (memory `project_ai_search_setup.md`). Our single SimplyRETS feed therefore mixes IDX data and VOW-only data. Each field's public or private status comes from the rules, not from the feed.

## Decision table (status × field)

Key: **Public** = signed-out visitors may see it. **VOW** = only behind the free sign-in (verified email + Terms of Use + 90-day password). **No** = do not show it to consumers at all.

| Status (PropTx → SimplyRETS) | Listing exists, photos, address, description | Status label | List price | Days on market | Agreed / sold / lease price | Contract, conditional or close date | Confidence |
|---|---|---|---|---|---|---|---|
| Active (New, Price Change, Extension) | Public | Public | Public | Public | n/a | n/a | High [1][6] |
| Sold Conditional, Sold Conditional Escape → `Pending` (statusText "Sold Conditional") | Public | Public (or show as Active, as REALTOR.ca does) | Public | Public | **No**, anywhere (RECO [11]) | **VOW** for contract date; **No** for the condition expiry date | Price: high [11]. Public label: medium, UNVERIFIED against PropTx text [4][9][13] |
| Leased Conditional (and Leased Cond. Escape) | Public | Public | Public | Public | **No** | **VOW** / **No**, as above | Medium, UNVERIFIED [9][13] |
| Sold (firm, closed) → `Closed` "Sold" | **VOW** (current OIH behaviour) | VOW | VOW | VOW | VOW | VOW | High [1][5] |
| Leased (closed rental) → `Closed` "Leased" | **VOW** | VOW | VOW | VOW | **VOW** (treat as a sold price) | VOW | Medium-high: rentals and leases are reported like sales [2]; "leased" is not named in para 15 (UNVERIFIED) |
| Expired, Terminated | **VOW** (not public) | VOW | VOW | VOW | n/a | VOW | High: named as VOW data in para 15 [1]; a 2026 vendor guide citing the IDX Data Agreement says IDX sites must drop listings once "sold, leased, terminated, expired or suspended" [13] |
| Suspended; Withdrawn; SimplyRETS `Hold` / `Withdrawn` | **VOW** (not public) | VOW | VOW | VOW | n/a | VOW | High for Suspended/Withdrawn [1]; which PropTx status SimplyRETS maps to `Hold` is UNVERIFIED (probably Suspended) |
| Deal Fell Through (DFT) | As its new status | As its new status | Public if active | Public if active | **No** (PropTx uses DFT to suppress the sold price [4]) | No | High |
| Seller opted out of internet display | **No**, on any page, signed in or not (email or phone to a client is fine) | | | | | | High: para 11(a) [1]; the VOW feed excludes these (para 17) |
| Confidential fields (seller name, broker-only remarks, showing or security notes) | **No** for every status | | | | | | High: para 24 [1] |

CREA DDF and REALTOR.ca: OIH does not use DDF; CREA DDF was rejected earlier in favour of per-client SimplyRETS feeds. For reference, DDF carries current listings only, and anything "no longer current" must be removed at each 24-hour refresh (DDF Rules 5(b)) [6]. Under DDF, none of the non-active statuses above could appear at all. REALTOR.ca shows Sold Conditional and Sold Conditional Escape listings as Active [4].

## Recommendation and trade-offs

1. **Ship now:** drop Expired, Terminated, Withdrawn, Suspended and Hold from every public endpoint: search, `/search/api/listing`, photos, HAI tools, sitemap and listing pages. This is the clearest exposure, and the primary text supports it. Cost: none to consumers, since nobody shops for expired listings.
2. **Ship now:** treat Closed "Leased" exactly like Closed "Sold". The 2026-11-29 gate already does this if it keys on `Closed` and not on statusText "Sold"; Tech or QA should confirm.
3. **Conditional deals:** keep the listing and the "Sold Conditional" label public. Strip the price for everyone, including signed-in users (RECO [11]), and strip the contract date for signed-out visitors. This is the same fix as the parked contract-date leak, and that patch should cover `Pending` and `ActiveUnderContract` as well as `Closed`. If Roozbeh wants zero risk until PropTx answers, show these listings as Active with no label, as REALTOR.ca does. The trade-off is that buyers then chase homes that are already conditionally sold.
4. **Expired, Terminated and Withdrawn behind the sign-in** are allowed but optional. I recommend leaving them out of consumer search entirely: they add little for buyers and they invite solicitation complaints. Keep them in the admin and NRG Agent tools only.

## Risks and unknowns

- **IDX scope (UNVERIFIED).** We have no primary text listing the statuses the PropTx IDX agreement permits. A 2026-11-16 vendor guide that cites the PropTx IDX Data Agreement says IDX covers current listings with no sold prices, and that listings must come off once "sold, leased, terminated, expired or suspended". Conditional deals are not on that removal list [13]. The other evidence that conditional deals are IDX inventory is also secondary: a public developer pull request measured 3,195 Sold Conditional, 816 Sold Conditional Escape, 213 Leased Conditional and 4 Leased Conditional Escape rows in the IDX feed under `Active Under Contract` on 2026-11-03 [9]. Add OREB's line that these listings show as Active on REALTOR.ca [4].
- **Conditional price (UNVERIFIED).** It may not even be in our feed: our feed holds only 2 `Pending` rows, from Dec 2025, per Tech's probe in `2026-11-29-simplyrets-conditional-sales-email.md`.
- **Narges's own sold and leased listings shown publicly with price** (current OIH decision, exempted by her agent ID). The old OREB Rule 3.20(b) allowed extracting "a Member's own active and sold MLS Listings" for the member's website [2]. OREB's 2020 VOW FAQ, though, answers "Can I advertise sold prices now?" with "No", and adds that members remain subject to REBBA (now TRESA) on advertising [5]. Under PropTx that rule maps to the Authorized User Agreement, which I could not read. RECO is explicit on this. A sold-property ad needs the seller's written consent before completion and the buyer's written consent after it. A sold ad that shows the price or terms needs both parties' written dated consent, whichever brokerage advertises (Bulletin 5.4 [12]). RECO also says a VOW sold display is not advertising, but anything shown publicly is [11]. So Narges's own sold listings with price on a public page need those written consents on file for each sale. Otherwise they belong behind the VOW sign-in like everyone else's. This is the one item with a real compliance exposure today. Rome should put it to Roozbeh, and question 4 below asks PropTx.
- **VOW gate mechanics to re-check (Tech or QA, not researched further):**
  - The email must be verified before any VOW data is shown (para 7(a)). The Home Evaluation "fresh signup" path should not reveal sold comps before the confirm link is clicked.
  - Searches are capped at 100 listings per query (para 28).
  - Passwords last 90 days (para 7(b)).
  - The VOW Terms of Use page was tagged "DRAFT, pending brokerage review" in August (memory). Check whether it ever got that review.
- **Our feed's WEST content is unconfirmed.** The NRG Agent feed-test route ignores `status=Expired/Withdrawn/Hold`: it returned Active rows on 2026-11-29. Whether SimplyRETS actually sends WEST records needs a direct check of the OIH worker's own query. The brief says they "may be public" today.
- **Sources I could not open.** The PropTx IDX and VOW Datafeed Agreement terms (login only), TRREB's 2014 VOW Datafeed Agreement (403), the LSTAR-hosted PropTx MLS Rules PDF (404) and the full 2016 Tribunal order (403). The Tribunal's definitions are quoted only from a search summary.

## Draft question for PropTx (Roozbeh or Narges sends; nothing sent)

**To:** standards@oreb.ca, cc proptx@oreb.ca (OREB's listed contacts for rule and PropTx questions) [7]
**Subject:** IDX vs VOW display by listing status (IDX #1870222, VOW #1870225, Member ID 9647621)

> Hello, our website ottawaidealhomes.ca (vendor SimplyRETS) shows active listings publicly under our IDX agreement and sold data behind a registered VOW sign-in. Could you confirm:
> 1. On the public IDX display, may we show Sold Conditional, Sold Conditional Escape and Leased Conditional listings with that status label? May the conditional price or the conditional/contract date be shown publicly, or to VOW users?
> 2. Expired, Terminated and Suspended listings: VOW users only, never public? May VOW users see list price and days on market?
> 3. Closed leases: is the lease price and date treated like a sold price (VOW users only)?
> 4. May a member show her own sold and leased listings, with the price, on her public website without registration?
> 5. Could you send the current IDX Agreement and VOW Datafeed Agreement terms, or the PropTx MLS® Rules section on IDX, for our records?
> Thank you, Narges Shahsavarani (Royal LePage Team Realty) / Roozbeh, NRGTech (website provider)

(Check the exact brokerage name before sending.)

## Sources (all checked 2026-11-29)

1. PropTx MLS® Policies, Article 8 VOW Policy (file dated 2025-01-07, hosted by OREB): paras 1, 6, 7, 11(a)(f), 15, 17, 24, 28. https://members.oreb.ca/wp-content/uploads/2025/02/2025-01-10_PropTx_MLSR_Policies.pdf
2. OREB, Table of Concordance: OREB and PropTx MLS® Rules (Nov 2024): PropTx 8.18, 4.02, "Public Marketing" includes "IDX and VOW", OREB 3.20(b), 9.6. https://members.oreb.ca/wp-content/uploads/2024/11/TableOfConcordance_OREBandPropTx.pdf
3. OREB, Highlights: PropTx MLS® Rules Changes (Nov 2024): Rule 4.02, a commercial price is reported at the firm transaction. https://members.oreb.ca/wp-content/uploads/2024/11/HighlightedPropTxRuleChanges.pdf
4. OREB, Explainers on PropTx FAQs (Apr 2025): status list; SC/SCE "appear as Active on Realtor.ca"; DFT suppresses the sold price. https://members.oreb.ca/wp-content/uploads/2025/04/20250409_PropTxFAQ_Explainers.pdf
5. OREB, VOW FAQs (Feb 2020, pre-PropTx): data only via a password-protected VOW; "Can I advertise sold prices now? No"; a DDF opt-out still flows to VOWs. https://members.oreb.ca/wp-content/uploads/2021/08/VOW-FAQs_Feb20.pdf
6. CREA, REALTOR.ca DDF® Policy and Rules (revised June 2026): Rule 5(b), non-current content removed. https://support.crea.ca/Areas/DDF/Content/DDF(R)%20Policy%20and%20Rules%20June%202026%20ENG.pdf
7. OREB bulletin, PropTx new resources and rules (2024-12-02): contacts proptx@oreb.ca and standards@oreb.ca. https://members.oreb.ca/wp-content/uploads/2025/02/20241202_PropTx_NewResourcesRules.html
8. Competition Bureau, TREB abuse-of-dominance backgrounder (Aug 2018). https://www.canada.ca/en/competition-bureau/news/2018/08/backgrounder-abuse-of-dominance-by-the-toronto-real-estate-board.html. Tribunal order (2016), "Disputed Data" and "Pending Sold" = firm deal, from a search summary only (page 403): https://decisions.ct-tc.gc.ca/ct-tc/cdo/en/462955/1/document.do (UNVERIFIED wording)
9. Secondary: GitHub blackj2493/realestate PR #656 (2026-11-03) and PR #655 (2026-11-01), a developer's measurement of the PropTx IDX feed. https://github.com/blackj2493/realestate/pull/656
10. Internal: memory `project_ai_search_setup.md` (agreement IDs); read-only feed probe 2026-11-29 through the NRG Agent tenant-1 feed-test route (Closed "Leased" rows carry `closePrice` = lease price, `contractDate`, `closeDate`); `_team/reports/2026-11-29-simplyrets-conditional-sales-email.md` (Pending = "Sold Conditional", 2 rows).
11. RECO, "Supreme Court declines to hear TREB's appeal... what it means for compliance with REBBA" (2018-08-28): a VOW sold display is not advertising; a conditional offer's price should not be shared; advertising still needs the parties' written consent. https://www.reco.on.ca/news/supreme-court-declines-to-hear-trebs-appeal-against-the-competition-bureau-what-it-means-for-compliance-with-rebba/
12. RECO Bulletin 5.4, Advertising sold property (no date on the page; search listing says issued 2024-01-09): consent table. https://reco.on.ca/agents-and-brokerages/reco-bulletins/reco-bulletin-5-4-advertising-sold-property
13. Secondary: Doctor X, "PropTx and TRREB feeds on WordPress: IDX vs VOW" (2026-11-16): cites the PropTx IDX Data Agreement and the VOW Datafeed Agreement. https://www.doctorx.ca/2026/11/16/proptx-trreb-feed-wordpress/
