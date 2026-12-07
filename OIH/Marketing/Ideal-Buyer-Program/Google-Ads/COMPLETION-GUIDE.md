# Ideal Buyer Program · Google Ads: what is left, then Enable

Account **Ottawa Ideal Homes**, customer ID **842-130-1697** (client account under the manager 625-458-9305). Live state read on 1 December 2026 through the Google Ads API, read-only. Source of truth for every string: `ad_copy.py` (`python3 ad_copy.py completion` rewrites this file and `completion-guide.html`).

## What the account holds today

| Item | Live state | |
|---|---|---|
| Campaign | OIH · Ideal Buyer Program · Search, id 24463414043, PAUSED (paused since 13 Nov; 7 impressions, 1 click, CA$1.78 spent, all from the wrong first-time keywords) | done |
| Type and networks | Search only; search partners off; Display off | done |
| Budget and bidding | CA$20.00/day; Maximize clicks with a CA$4.00 max CPC | done |
| Dates | started 13 Nov 2026 · ends 31 Mar 2027 | done |
| Locations | Ottawa, Clarence-Rockland, Russell, Carleton Place, North Grenville, Arnprior targeted; Gatineau excluded; Presence | done |
| Final URL suffix | the utm_source=google… suffix, exactly as designed | done |
| Ad groups | all five exist and are enabled | done |
| Keywords | 4 of 5 groups match the design exactly (42 keywords). First-time buyers · Ottawa has 10 Google-suggested broad keywords instead of its 9 | **fix** |
| Ads | 5 responsive search ads, all Approved, 15 headlines + 4 descriptions each, final URL /buyers, paths right | done |
| Description 1 pin | NOT pinned in any of the five ads (the brokerage + timing line can drop out of a served combination) | **fix** |
| P.Eng. wording | REALTOR® ad headline + description, one callout and the About Narges sitelink still say P.Eng.; the site now says Engineering, MBA, PhD | **fix** |
| Negative keywords | 78 of 78 at campaign level | done |
| Sitelinks | 6 attached; First-Time Buyer Guide carries the Program Terms description lines by mistake | **fix** |
| Callouts | 8 attached; one reads "Sold-Price Comparable" (singular) | **fix** |
| Structured snippet | Service catalog, 6 values | done |
| Call asset | (613) 263-4943 attached | done |
| Business name + logo | both attached and enabled (name text to be checked for the capital H in Homes) | **fix** |
| Images | 4 ad images attached (2 landscape, 2 square) | done |
| Languages | none set, so all languages; design is English + French | **fix** |
| Conversion goal | campaign goal is Google's default Get directions (its action is already removed); the account has one page-view action "Website traffic" and no IBP guide / consultation / call actions | **missing** |
| Website tag | ottawaidealhomes.ca/buyers carries no Google tag (Worker secret GOOGLE_ADS_CONVERSION_IBP not set) | **missing** |
| Old test campaigns | Display-1 and Display 2 removed | done |
| Other live spend | "Ottawa Buy & Rent Search - CTR" is ENABLED at CA$4/day: 11,106 impressions, 388 clicks, CA$106.46 in the last 30 days, to the homepage, with rental keywords and "Top Ottawa Realtor" copy | **fix** |
| Billing | payments account Ottawa Ideal Homes, approved | done |


## Before you start: a 2-minute look

Sign in at ads.google.com and open the client account Ottawa Ideal Homes (842-130-1697), not the manager. Open Campaigns. You should see:

- OIH · Ideal Buyer Program · Search: Paused, CA$20.00/day.
- Ottawa Buy & Rent Search - CTR: Enabled, CA$4.00/day (Step 1 deals with it).
- HAI - AI Real Estate Assistant (CTR Optimized): Paused.
- No Display-1 / Display 2 (removed).

If any line differs, stop and send me a screenshot of the Campaigns table before going on.

Everything below was checked against the live account on 1 December 2026 through the Google Ads API, read-only. Settings that were already right (budget, bid limit, end date, locations, negatives, 42 of 51 keywords, all five ads, the assets) are not repeated here.


## Step 1 · Stop the old campaign that is spending now

"Ottawa Buy & Rent Search - CTR" has been running at CA$4 a day: CA$106.46 and 388 clicks in the last 30 days, sent to the homepage, on rental keywords and copy ("Top Ottawa Realtor") that the program's rules do not allow. Recommendation: pause it, and let the Ideal Buyer Program budget do the work.

1. Campaigns → tick the box next to Ottawa Buy & Rent Search - CTR.
2. Edit (blue bar at the top) → Pause.
3. The status column shows Paused. Nothing is deleted; it can be re-enabled later.

If you would rather keep it, skip this step and tell me; I will fold a cleaned-up version into the plan.


## Step 2 · Pin Description 1 in all five ads

None of the five ads pins its first description, so Google is free to serve combinations without the brokerage name and the gift timing. This is the compliance line (RECO 2015-4), so it must be pinned. Five ads, same two clicks each.

1. Campaigns → OIH · Ideal Buyer Program · Search → Ads (left menu, under Ads & assets).
2. Hover the first ad → pencil icon (Edit).
3. Find the description that reads as below (it is Description 1 in every ad) → click the pin icon to its right → Show in position 1.
4. Save ad. Google may flag Ad strength; ignore it.
5. Repeat until all five ads are done: Buyer's agent · Ottawa, First-time buyers · Ottawa, Buying a home · Ottawa, REALTOR® · Ottawa, Brand · Narges / Ottawa Ideal Homes.

- Description to pin: `Royal LePage Team Realty, Brokerage. $2,000 Welcome Home Gift after closing. Terms apply.`

## Step 3 · Fix the First-time buyers keywords

This ad group holds 10 broad-match keywords Google suggested ("real estate agent", "home search", "property search"…) instead of its 9 designed ones. Its only spend so far came from "home for sale" and "houses for sale near me" searches. Remove the 10, add the 9.

1. Campaigns → OIH · Ideal Buyer Program · Search → Keywords → Search keywords.
2. Filter or sort by ad group; tick every keyword in First-time buyers · Ottawa (10 rows, all Broad match). They are listed below so you can check.
3. Edit → Remove.
4. Blue + → choose ad group First-time buyers · Ottawa → paste the block below into the box, one per line, quotes and brackets included → Save.

Remove these 10 (broad match):

```
property search
real estate broker
real estate agent
home search
residential property sales
home realtors
finding property
real real estate company
exclusive buyer brokerage
need realtor to buy house
```

Add these 9:

```
"first time home buyer ottawa"
"first time buyer ottawa"
"first home buyer ottawa"
"buying first home ottawa"
"first time home buyer realtor ottawa"
"first time home buyer agent ottawa"
"first time home buyer guide ottawa"
"first time home buyer help ottawa"
[first time home buyer ottawa]
```


## Step 4 · Four wording fixes (P.Eng. and two typos)

ottawaidealhomes.ca no longer uses the P.Eng. designation (it says "Engineering, MBA, PhD"), so the ads must not either. Two sitelink/callout slips from 13 November are fixed in the same pass.

4a · REALTOR® · Ottawa ad: Ads → pencil on the REALTOR® · Ottawa ad → replace one headline and one description → Save ad.

- Headline to replace: `P.Eng., MBA, PhD, REALTOR®`
- New headline: `Engineering, MBA, PhD`
- Description to replace: `Narges Shahsavarani, P.Eng., MBA, PhD: an Ottawa REALTOR® who represents buyers with data.`
- New description: `Narges Shahsavarani, MBA, PhD: an Ottawa REALTOR® who represents buyers with data.`

4b · Callouts: Assets (left menu) → filter Callout → hover the text → pencil → change → Save. Two callouts:

- Replace: `P.Eng., MBA, PhD`
- With: `Engineering, MBA, PhD`
- Replace: `Sold-Price Comparable`
- With: `Sold-Price Comparables`

4c · Sitelinks: Assets → filter Sitelink → pencil on each of these two:

- About Narges · Description line 1: `Engineering, MBA, PhD`
- About Narges · Description line 2: `Nepean resident for 20+ years`
- First-Time Buyer Guide · Description line 1: `Free PDF and online guide`
- First-Time Buyer Guide · Description line 2: `Checklist, tracker, condo Qs`

(The guide sitelink currently shows the Program Terms lines, "Twelve points, plain language / Conditions and exclusions".)

4d · Business name: Assets → filter Business name → it must read exactly as below, capital H. If Google shows it as "Under review" or asks for Advertiser verification, go to Billing → Advertiser verification and complete it; the ads run without the name and logo until then.

- Business name: `Ottawa Ideal Homes`

## Step 5 · Languages

The campaign has no language set, so it shows to every language. Set the two the page serves.

1. Campaign → Settings → Languages → pencil.
2. Remove "All languages"; type and tick English, then French.
3. Save.

Languages:

```
English
French
```


## Step 6 · Conversion actions (replace Google's "Get directions" goal)

The campaign still bids toward Google's default Get directions goal, whose action is already removed, so Google learns from nothing. The website side is built: /buyers loads the Google tag and fires two conversions as soon as the Worker secret exists. Create the actions, copy two labels, send them to me.

6a · Create the two website actions:

1. Goals (left menu) → Conversions → Summary → + New conversion action. Google opens "Measure conversions on your website": the URL is ottawaidealhomes.ca and Google tag shows "Not installed yet". Leave the tick on Google tag and click Done. Do NOT click Set up: the site adds the tag itself once the labels are in place.
2. On "Choose a category to create conversion actions" tick Submit lead form AND Book appointment (both boxes), then Save and continue.
3. Google then shows one card per category. For each, if it offers a URL or page-load rule, choose the code / manual option instead (wording varies: "Use code", "Set up manually" or "Install the tag yourself").
4. Rename them: Submit lead form = IBP guide requested · Book appointment = IBP consultation click. For both: Value = Don't use a value · Count = One · windows default · Primary. Save.
5. If Google auto-named them and gave no rename box, open each new action afterwards from Goals → Conversions → Summary → Settings → Edit settings and rename it there. Do not paste anything on the website.

The two names, exactly:

```
IBP guide requested
IBP consultation click
```

6b · Copy the two labels: Goals → Conversions → Summary → click IBP guide requested → Tag setup → Install the tag yourself → in the Event snippet, the value after send_to looks like AW-18425567670/AbCdEfGhIjKlMnOp. The part after the slash is the label. Copy it. Do the same for IBP consultation click. Send me both labels (the AW id is already known: AW-18425567670).

6c · Phone-call action: + New conversion action → Done on the website screen → on the category list tick Phone call lead (only that one) → Save and continue → when Google asks which calls to count choose Calls from ads (call assets), not calls to a number on your website → name IBP call from ad → Call length 60 seconds → Count One → Save. Nothing to copy.

- Call action name: `IBP call from ad`

6d · Point the campaign at them: Campaign → Settings → Goals → Use campaign-specific goal settings → tick Submit lead form, Book appointment and Phone call leads; untick Get directions (and Page view if listed) → Save. Make sure each of the three new actions shows Primary under Goals → Conversions → Summary; the old "Website traffic" page-view action can be set to Secondary action (open it → Edit settings → Secondary).

6e · After you send the labels I prepare one line for the Worker secret (AW-18425567670/<guide label>/<consultation label>); you run it with your token; a minute later /buyers carries the tag with no redeploy, and I verify it live. Until then nothing on the site changes.


## Step 7 · Thirty-second settings check, then Enable

Campaign → Settings. Confirm, do not change: Budget CA$20.00/day · Bidding Maximize clicks, max CPC CA$4.00 · Networks Search only, no partners, no Display · Locations the six Ontario areas, Gatineau excluded, Presence · End date March 31, 2027 · Final URL suffix present. All of these were right on 1 December 2026.

Also Tools (wrench) → Recommendations → Auto-apply: every switch off. No subscriptions were found on 1 December 2026; just confirm.

Then enable:

1. Campaigns → tick the box next to OIH · Ideal Buyer Program · Search.
2. Edit (blue bar) → Enable.
3. The status column changes from Paused to Eligible (or Under review for a few hours while Google re-checks the edited ads). Eligible means live.

Tell me when it says Eligible; I pull the first numbers the next morning.


## After enabling: day 1, day 7, day 30

Day 1

- Campaign → Ads: all five ads Eligible. Anything "Limited" or "Disapproved": open it and send me the reason text.
- Campaign → Assets: sitelinks, callouts, call, images show Eligible; business name/logo may still say Pending verification.
- Google search on your phone for "buyer agent ottawa" once (do not click the ad); the ad should show the brokerage line.

Day 7

- Campaign → Keywords → Search terms → Download CSV → send it to me; I return the negatives to add.
- Spend: around CA$140 for the week. Below CA$70 with CPC near the CA$4 cap: raise the max CPC to 5.00. Budget gone by noon every day: tell me before raising it.
- Admin panel → Inbox → Ideal Buyer Program: leads with Source google · cpc · ideal-buyer-program are this campaign.
- Goals → Conversions: IBP guide requested and IBP consultation click show Recording conversions (only after the secret is set).

Day 30

- Spend about CA$600; clicks, CTR and conversions by ad group (I send the scorecard).
- 15 or more conversions recorded: Campaign → Settings → Bidding → change to Maximize conversions. Fewer: stay on Maximize clicks another month.
- Pause any ad group with 300+ clicks and no guide request or consultation click; REALTOR® · Ottawa is the usual candidate.
- Second search-terms CSV to me; refresh negatives.
- Never accept "Apply all recommendations", broad-match upgrades or AI Max prompts.


## Reference · the five ads as they should read

Only for comparison or repair. On 1 December 2026 every headline and description below was already in the account, except the two REALTOR® changes in Step 4.

### Buyer's agent · Ottawa

- Display path: `buyers / ottawa`

Keywords:

```
"buyer agent ottawa"
"buyers agent ottawa"
"buyer's agent ottawa"
"ottawa buyer agent"
"real estate agent for buyers ottawa"
"realtor for buyers ottawa"
"buyer representation ottawa"
"buyer specialist ottawa"
"home buying agent ottawa"
[buyers agent ottawa]
[buyer agent ottawa]
```

Headlines (15):

```
Ottawa Buyer Specialist
$2,000 Welcome Home Gift
Narges Shahsavarani, REALTOR®
Expert Buyer Representation
Data-Driven Home Search
Book a Free Consultation
A $2,000 Gift After Closing
Shortlists From Live MLS® Data
Free First-Time Buyer Guide
Offers Priced From Evidence
Royal LePage Team Realty
Gift Card of Your Choice
Ottawa Buyer's Agent
Your Buyer's Representative
Represented From Day One
```

Descriptions (4; first pinned to position 1):

```
Royal LePage Team Realty, Brokerage. $2,000 Welcome Home Gift after closing. Terms apply.
Data-driven buyer representation, then a $2,000 gift card of your choice after closing.
Shortlists from live MLS® data, offers priced from sold comps. Free 30-min consultation.
A buyer's representative who works from the data: sold prices, analytics, offer strategy.
```

### First-time buyers · Ottawa

- Display path: `first-home / ottawa`

Keywords:

```
"first time home buyer ottawa"
"first time buyer ottawa"
"first home buyer ottawa"
"buying first home ottawa"
"first time home buyer realtor ottawa"
"first time home buyer agent ottawa"
"first time home buyer guide ottawa"
"first time home buyer help ottawa"
[first time home buyer ottawa]
```

Headlines (15):

```
Ottawa Buyer Specialist
$2,000 Welcome Home Gift
Narges Shahsavarani, REALTOR®
Expert Buyer Representation
Data-Driven Home Search
Book a Free Consultation
A $2,000 Gift After Closing
Shortlists From Live MLS® Data
Free First-Time Buyer Guide
Offers Priced From Evidence
Royal LePage Team Realty
Gift Card of Your Choice
First-Time Buyer? Start Here
Ottawa First-Time Buyer Help
Free Guide, Then a Free Call
```

Descriptions (4; first pinned to position 1):

```
Royal LePage Team Realty, Brokerage. $2,000 Welcome Home Gift after closing. Terms apply.
Data-driven buyer representation, then a $2,000 gift card of your choice after closing.
Shortlists from live MLS® data, offers priced from sold comps. Free 30-min consultation.
Buying your first home in Ottawa? Get the free guide, then a free call with Narges.
```

### Buying a home · Ottawa

- Display path: `buying / ottawa`

Keywords:

```
"buying a house in ottawa"
"buying a home in ottawa"
"buy a house in ottawa"
"buy a home in ottawa"
"how to buy a house in ottawa"
"ottawa home buying"
"moving to ottawa buying a house"
"relocating to ottawa real estate agent"
"buying a condo in ottawa"
"buying a townhouse in ottawa"
"buying a house in kanata"
"buying a house in barrhaven"
"buying a house in orleans"
"buying a house in nepean"
```

Headlines (15):

```
Ottawa Buyer Specialist
$2,000 Welcome Home Gift
Narges Shahsavarani, REALTOR®
Expert Buyer Representation
Data-Driven Home Search
Book a Free Consultation
A $2,000 Gift After Closing
Shortlists From Live MLS® Data
Free First-Time Buyer Guide
Offers Priced From Evidence
Royal LePage Team Realty
Gift Card of Your Choice
Buying a Home in Ottawa?
Plan Your Ottawa Purchase
Kanata, Nepean, Orléans & More
```

Descriptions (4; first pinned to position 1):

```
Royal LePage Team Realty, Brokerage. $2,000 Welcome Home Gift after closing. Terms apply.
Data-driven buyer representation, then a $2,000 gift card of your choice after closing.
Shortlists from live MLS® data, offers priced from sold comps. Free 30-min consultation.
Buying in Ottawa, Kanata, Nepean, Barrhaven or Orléans? Expert buyer representation.
```

### REALTOR® · Ottawa

- Display path: `realtor / ottawa`

Keywords:

```
"realtor ottawa"
"ottawa realtor"
"real estate agent ottawa"
"ottawa real estate agent"
"realtors in ottawa"
"real estate agents in ottawa"
"realtor kanata"
"realtor nepean"
"realtor barrhaven"
"realtor orleans"
"royal lepage agent ottawa"
```

Headlines (15):

```
Ottawa Buyer Specialist
$2,000 Welcome Home Gift
Narges Shahsavarani, REALTOR®
Expert Buyer Representation
Data-Driven Home Search
Book a Free Consultation
A $2,000 Gift After Closing
Shortlists From Live MLS® Data
Free First-Time Buyer Guide
Offers Priced From Evidence
Royal LePage Team Realty
Gift Card of Your Choice
Ottawa REALTOR® for Buyers
Engineering, MBA, PhD
20+ Years in Nepean
```

Descriptions (4; first pinned to position 1):

```
Royal LePage Team Realty, Brokerage. $2,000 Welcome Home Gift after closing. Terms apply.
Data-driven buyer representation, then a $2,000 gift card of your choice after closing.
Shortlists from live MLS® data, offers priced from sold comps. Free 30-min consultation.
Narges Shahsavarani, MBA, PhD: an Ottawa REALTOR® who represents buyers with data.
```

### Brand · Narges / Ottawa Ideal Homes

- Display path: `ideal-buyer / program`

Keywords:

```
[ottawa ideal homes]
[narges shahsavarani]
[narges realtor ottawa]
[narges shahsavarani realtor]
[ottawa ideal homes narges]
[ideal buyer program ottawa]
```

Headlines (15):

```
Ottawa Buyer Specialist
$2,000 Welcome Home Gift
Narges Shahsavarani, REALTOR®
Expert Buyer Representation
Data-Driven Home Search
Book a Free Consultation
A $2,000 Gift After Closing
Shortlists From Live MLS® Data
Free First-Time Buyer Guide
Offers Priced From Evidence
Royal LePage Team Realty
Gift Card of Your Choice
Ottawa Ideal Homes
Narges Shahsavarani
The Ideal Buyer Program
```

Descriptions (4; first pinned to position 1):

```
Royal LePage Team Realty, Brokerage. $2,000 Welcome Home Gift after closing. Terms apply.
Data-driven buyer representation, then a $2,000 gift card of your choice after closing.
Shortlists from live MLS® data, offers priced from sold comps. Free 30-min consultation.
Ottawa Ideal Homes by Narges Shahsavarani, REALTOR®. The Ideal Buyer Program, explained.
```

