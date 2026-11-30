# Ideal Buyer Program · Google Ads setup guide

Account: **Ottawa Ideal Homes**, Google Ads customer ID **842-130-1697** (under the manager account 625-458-9305). Sign in at https://ads.google.com with the Google account that owns the OIH accounts and pick the client account, not the manager.

Everything below is copy-paste. Work top to bottom. Each step says where to click in Google Ads and what to paste. The campaign is published paused-free: it starts spending as soon as it clears review, so do Step 0 first and only publish when the rest is in place.

Source of truth for every string: `ad_copy.py` next to this file (run it to re-validate after any change).


## Step 0 · Account hygiene (5 minutes)

1. Tools (wrench icon) → **Recommendations** → top right **Auto-apply** → turn every switch **off** → Save. Google otherwise rewrites keywords and ads on its own.
2. Campaigns → tick the two old test campaigns **Display-1** and **Display 2** → Edit → **Remove**. They are paused and empty; removing them keeps reports clean.
3. Billing → confirm the payments profile is Narges's (2792-7882-2707) and a card is on file. Nothing spends until the campaign is published.


## Step 1 · Create the campaign

Campaigns → blue **+** → **New campaign**.

- Objective: **Website traffic**
- Conversion goals: Google requires at least one, and the account has none. Click **Add goal** (or **+ New conversion action**) and create the two website actions described in Step 9 right here: `IBP guide requested` (Submit lead form) and `IBP consultation click` (Book appointment). When Google asks how to set up the tag, choose **Install manually** / **Set up later** and keep going. Tick only those two goals; untick any account-default goal Google adds.
- Campaign type: **Search**
- Website: `https://ottawaidealhomes.ca/buyers`
- Campaign name: `OIH · Ideal Buyer Program · Search`

Click **Continue**.


## Step 2 · Bidding

- Bid on: **Clicks**
- Tick **Set a maximum cost per click bid limit** → `4.00`
- Leave every "customer acquisition" and "new customers" option unticked.


## Step 3 · Campaign settings

**Networks**: untick **Include Google search partners**. Untick **Include Google Display Network**.

**AI Max / Search term matching / Final URL expansion / Text customization**: if any of these appear (as a card or switches), turn them **off**. They let Google send ads to other pages of the site and invent headlines that would not carry the brokerage line.

**Locations** → **Enter another location** → paste each line, choose the match Google suggests, click **Target**:

```
Ottawa, Ontario, Canada
Clarence-Rockland, Ontario, Canada
Russell, Ontario, Canada
Carleton Place, Ontario, Canada
North Grenville, Ontario, Canada
Arnprior, Ontario, Canada
```
Then paste this one and click **Exclude** (the program covers the Ottawa area in Ontario only):

```
Gatineau, Quebec, Canada
```
Click **Location options** → choose **Presence: people in or regularly in your targeted locations** (not "search interest").

**Languages**: `English`, `French`.

**Audience segments**: skip.

**More settings** → **Start and end dates** → End date: `March 31, 2027` (the last day a Buyer Representation Agreement qualifies; the ad must stop then).

**More settings** → **Campaign URL options** → Final URL suffix, paste exactly:

```
utm_source=google&utm_medium=cpc&utm_campaign=ideal-buyer-program&utm_content={adgroupid}&utm_term={keyword}
```
(The /buyers page stores utm_source / medium / campaign on every lead, so each Google lead shows "google · cpc · ideal-buyer-program" in the admin inbox.)

**EU political ads**: `No`. Click **Continue**.


## Step 4 · Ad groups and keywords

Google shows this as one screen called **Keywords and ads**: at the top is the ad group (name + keywords), below it is that group's ad (URL, paths, headlines, descriptions). So Steps 4 and 5 happen together, once per ad group: set **Ad group name**, paste the keyword block into the **Keywords** box exactly as written (the quotes and square brackets are the match types), scroll down and fill the ad from Step 5 for the same group, then click **+ New ad group** at the bottom and repeat for the next one. Five groups, five ads. Leave "Keyword suggestions" / broad-match offers alone.

### Ad group: `Buyer's agent · Ottawa`

_People already looking for someone to represent them. Highest intent._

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
### Ad group: `First-time buyers · Ottawa`

_The guide and the gift speak directly to first homes. Strong fit for the program's $500,000 minimum in today's Ottawa market._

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
### Ad group: `Buying a home · Ottawa`

_Earlier-stage buyers researching the purchase itself, including people relocating to Ottawa._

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
### Ad group: `REALTOR® · Ottawa`

_Broad agent searches. Lower intent, so phrase match only and the tightest budget share. Watch the search terms report._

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
### Ad group: `Brand · Narges / Ottawa Ideal Homes`

_People who already know the name. Cheapest clicks, exact match only, keeps the top result ours._

```
[ottawa ideal homes]
[narges shahsavarani]
[narges realtor ottawa]
[narges shahsavarani realtor]
[ottawa ideal homes narges]
[ideal buyer program ottawa]
```
Click **Continue** when all five exist.


## Step 5 · Ads (one responsive search ad per ad group)

Google opens the ad editor for the first ad group. Paste the fields below, then use the ad group picker at the top of the editor (or go back to Ads after publishing) to do the same for each of the five groups. In every ad:

- Final URL: `https://ottawaidealhomes.ca/buyers`
- Display path: the two words listed under the ad group
- Headlines: click **+ Headline** until you have 15 boxes, paste one line per box. Do **not** pin headlines.
- Descriptions: 4 boxes. Paste in order. On **Description 1 only**, click the pin icon → **Show in position 1**. That description carries the brokerage name and the gift timing, so every served combination is compliant.
- Ignore "Ad strength" nagging about pins; a pinned compliance line is intentional.

### Ad for `Buyer's agent · Ottawa`

Display path: `buyers` / `ottawa`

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
Descriptions (4; pin the first to position 1):

```
Royal LePage Team Realty, Brokerage. $2,000 Welcome Home Gift after closing. Terms apply.
Data-driven buyer representation, then a $2,000 gift card of your choice after closing.
Shortlists from live MLS® data, offers priced from sold comps. Free 30-min consultation.
A buyer's representative who works from the data: sold prices, analytics, offer strategy.
```
### Ad for `First-time buyers · Ottawa`

Display path: `first-home` / `ottawa`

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
Descriptions (4; pin the first to position 1):

```
Royal LePage Team Realty, Brokerage. $2,000 Welcome Home Gift after closing. Terms apply.
Data-driven buyer representation, then a $2,000 gift card of your choice after closing.
Shortlists from live MLS® data, offers priced from sold comps. Free 30-min consultation.
Buying your first home in Ottawa? Get the free guide, then a free call with Narges.
```
### Ad for `Buying a home · Ottawa`

Display path: `buying` / `ottawa`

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
Descriptions (4; pin the first to position 1):

```
Royal LePage Team Realty, Brokerage. $2,000 Welcome Home Gift after closing. Terms apply.
Data-driven buyer representation, then a $2,000 gift card of your choice after closing.
Shortlists from live MLS® data, offers priced from sold comps. Free 30-min consultation.
Buying in Ottawa, Kanata, Nepean, Barrhaven or Orléans? Expert buyer representation.
```
### Ad for `REALTOR® · Ottawa`

Display path: `realtor` / `ottawa`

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
P.Eng., MBA, PhD, REALTOR®
20+ Years in Nepean
```
Descriptions (4; pin the first to position 1):

```
Royal LePage Team Realty, Brokerage. $2,000 Welcome Home Gift after closing. Terms apply.
Data-driven buyer representation, then a $2,000 gift card of your choice after closing.
Shortlists from live MLS® data, offers priced from sold comps. Free 30-min consultation.
Narges Shahsavarani, P.Eng., MBA, PhD: an Ottawa REALTOR® who represents buyers with data.
```
### Ad for `Brand · Narges / Ottawa Ideal Homes`

Display path: `ideal-buyer` / `program`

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
Descriptions (4; pin the first to position 1):

```
Royal LePage Team Realty, Brokerage. $2,000 Welcome Home Gift after closing. Terms apply.
Data-driven buyer representation, then a $2,000 gift card of your choice after closing.
Shortlists from live MLS® data, offers priced from sold comps. Free 30-min consultation.
Ottawa Ideal Homes by Narges Shahsavarani, REALTOR®. The Ideal Buyer Program, explained.
```

## Step 6 · Assets (shown under the ad; set once at campaign level)

On the ad page scroll to **Assets**, or after publishing: Campaign → **Assets** → **+**. Use **Campaign** as the level.

### Sitelinks (add all six; Sitelink text / Description line 1 / Description line 2 / Final URL)

```
How the Program Works | Three steps, in order | Consult, sign, close, choose | https://ottawaidealhomes.ca/buyers#how-it-works
Program Terms | Twelve points, plain language | Conditions and exclusions | https://ottawaidealhomes.ca/buyers/terms
First-Time Buyer Guide | Free PDF and online guide | Checklist, tracker, condo Qs | https://ottawaidealhomes.ca/buyer-guide
About Narges | P.Eng., MBA, PhD, REALTOR® | Nepean resident for 20+ years | https://ottawaidealhomes.ca/narges
Search Ottawa Listings | Live MLS® listings | Map, filters, saved searches | https://ottawaidealhomes.ca/search
Book a Consultation | Free 30-minute call | No obligation | https://calendly.com/ottawaidealhomes/consultation?a1=Ideal%20Buyer%20Program
```
### Callouts (one per box)

```
Given After Closing
Gift Card of Your Choice
Free 30-Min Consultation
Live MLS® Data
Sold-Price Comparables
P.Eng., MBA, PhD
Royal LePage Team Realty
Kanata to Orléans
```
### Structured snippet · Header: `Services` · Values:

```
Buyer representation
Neighbourhood analytics
Offer strategy
Condo status reviews
First-time buyer guide
Home Evaluation
```
### Call asset · Phone: `(613) 263-4943` · Country: Canada · Call reporting: On. This is the footer number on ottawaidealhomes.ca; confirm it is the line Narges wants ringing from ads.

### Business name: `Ottawa Ideal Homes` and **Business logo**: `assets/logo-square-1200.png`. Google only accepts these after **Advertiser verification** (Billing → Advertiser verification). If it refuses, skip and come back later.

### Images (Assets → Image → Upload): the four files in `assets/`: two landscape 1200×628 and two square 1200×1200, cut from the October brand shoot, no text on them.


## Step 7 · Budget and review

- Daily budget: `20` (CA$ per day, about CA$600 a month; the proposal's Phase 3 allowance)
- Review page: check Search only, Ottawa presence, English + French, end date March 31 2027, five ad groups, five ads, assets attached.
- Click **Publish campaign**. It goes into policy review (usually hours, up to a day). Status "Eligible" means live.


## Step 8 · Negative keywords (right after publishing)

Campaign → **Keywords** → **Negative keywords** → **+** → **Add negative keywords** → level: **Campaign** → paste the block → Save. Each line blocks searches that contain it (renters, sellers, job seekers, government programs, other cities).

```
rent
rental
rentals
for rent
lease
rent to own
sublet
sell
selling
sell my house
sell my home
list my house
home evaluation
what is my home worth
job
jobs
career
careers
salary
course
courses
license
licence
exam
how to become
mortgage broker
mortgage rates
lawyer
notary
home inspector
home inspection
appraiser
appraisal
movers
moving company
insurance
grant
grants
cmhc
fhsa
rrsp
hbp
land transfer tax
tax credit
tax rebate
rebate
cash back
cashback
incentive program
government
calculator
affordability
gatineau
quebec
toronto
montreal
kingston
cornwall
brockville
pembroke
realtor.ca
zillow
kijiji
facebook marketplace
commercial
foreclosure
power of sale
auction
private sale
for sale by owner
fsbo
assignment
free
cheap
reviews
complaints
lawsuit
news
```

## Step 9 · Conversion tracking (the website side is already built)

Without conversions Google optimizes for clicks only. Two leads matter: a guide request on /buyers and a click on "Book a free consultation" (Calendly). The /buyers page already carries the hook (worker.js, 2026-11-13): it loads Google's tag and fires the two conversions only once the Worker secret `GOOGLE_ADS_CONVERSION_IBP` exists, so nothing changes on the live page until Step 9.3.

1. Goals → **Conversions** → **+ New conversion action** → **Website** → enter `ottawaidealhomes.ca` → Scan → **+ Add a conversion action manually**:
   - Goal: **Submit lead form** · Name: `IBP guide requested` · Value: don't use a value · Count: **One** · Primary.
   - Add a second one: Goal: **Book appointment** · Name: `IBP consultation click` · Count: **One** · Primary.
2. On each action's page open **Tag setup** → **Use Google tag manager / Install the tag yourself** and copy the **Conversion ID** and **Conversion label** (they look like `AW-123456789` and `AbCdEfGhIj`). Send both pairs to me.
3. I give you the one-line secret command: `GOOGLE_ADS_CONVERSION_IBP` = `AW-<id>/<guide label>/<consultation label>`. You run it with your token; the tag is live on /buyers a minute later, no redeploy. I verify live.
4. Two weeks after the first 15–30 conversions: Campaign → Settings → Bidding → change to **Maximize conversions**. Until then leave Maximize clicks.

Also: Goals → Conversions → **+ New** → **Phone calls** → **Calls from ads using call assets** → name `IBP call from ad`, call length 60 seconds. No website change needed.


## Step 10 · First 30 days

- Day 2: Campaign → Ads → each ad should show **Eligible**. "Limited" or "Disapproved" → open it and send me the reason text.
- Weekly: Campaign → Keywords → **Search terms** → add anything irrelevant as a negative (Google surfaces new ones every week). Send me the CSV and I return the negatives.
- Weekly: admin panel → Inbox → Ideal Buyer Program tab → leads with Source `google` are this campaign.
- Day 14: if CPC sits above CA$4 and impressions are low, raise the bid limit to 5.00. If spend is reaching CA$20 every day by noon, consider CA$30.
- Never accept Google's "Apply all recommendations" prompts.
- The admin panel's Google Ads tab shows this campaign's impressions, clicks and cost once it is live.

