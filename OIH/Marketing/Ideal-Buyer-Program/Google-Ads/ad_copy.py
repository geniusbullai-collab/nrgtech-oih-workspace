#!/usr/bin/env python3
"""Ideal Buyer Program · Google Search campaign — single source of truth.

Every headline, description, keyword, asset and setting for the campaign lives
here. Running the file validates each string against Google's character limits
and the program's wording rules, then writes the two copy-paste guides:

    python3 ad_copy.py            -> validates, writes GOOGLE-ADS-SETUP-GUIDE.md
                                     and guide.html next to this file
    python3 ad_copy.py --check    -> validates only

Wording rules (RECO Registrar's Bulletin 2015-4 + the program's own rules):
  * the brokerage name appears in every ad combination (pinned description 1)
  * wherever the $2,000 is mentioned, the timing ("after closing") is too
  * never "cash back", "free money", "guaranteed", "best", "#1", "top-rated"
"""
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SITE = "https://ottawaidealhomes.ca"

# ---------------------------------------------------------------- campaign
CAMPAIGN = {
    "name": "OIH · Ideal Buyer Program · Search",
    "objective": "Website traffic (Search)",
    "daily_budget_cad": 20,
    "bidding": "Maximize clicks, maximum CPC bid limit CA$4.00",
    "networks": "Google Search only (search partners OFF, Display Network OFF)",
    "locations": [
        "Ottawa, Ontario, Canada",
        "Clarence-Rockland, Ontario, Canada",
        "Russell, Ontario, Canada",
        "Carleton Place, Ontario, Canada",
        "North Grenville, Ontario, Canada",
        "Arnprior, Ontario, Canada",
    ],
    "location_exclusions": ["Gatineau, Quebec, Canada"],
    "location_option": "Presence: people in or regularly in your targeted locations",
    "languages": ["English", "French"],
    "start": "the day you publish",
    "end": "March 31, 2027",
    "final_url": f"{SITE}/buyers",
    "final_url_suffix": "utm_source=google&utm_medium=cpc&utm_campaign=ideal-buyer-program&utm_content={adgroupid}&utm_term={keyword}",
    "eu_political": "No",
}

# ---------------------------------------------------------------- shared RSA pool
# Headlines ≤ 30 characters. Descriptions ≤ 90. One pinned description carries
# the brokerage name + the gift timing so every served combination is compliant.
SHARED_HEADLINES = [
    "Ottawa Buyer Specialist",
    "$2,000 Welcome Home Gift",
    "Narges Shahsavarani, REALTOR®",
    "Expert Buyer Representation",
    "Data-Driven Home Search",
    "Book a Free Consultation",
    "A $2,000 Gift After Closing",
    "Shortlists From Live MLS® Data",
    "Free First-Time Buyer Guide",
    "Offers Priced From Evidence",
    "Royal LePage Team Realty",
    "Gift Card of Your Choice",
]

PINNED_DESCRIPTION = (
    "Royal LePage Team Realty, Brokerage. $2,000 Welcome Home Gift after closing. Terms apply."
)
SHARED_DESCRIPTIONS = [
    "Data-driven buyer representation, then a $2,000 gift card of your choice after closing.",
    "Shortlists from live MLS® data, offers priced from sold comps. Free 30-min consultation.",
]

AD_GROUPS = [
    {
        "name": "Buyer's agent · Ottawa",
        "why": "People already looking for someone to represent them. Highest intent.",
        "keywords": [
            '"buyer agent ottawa"', '"buyers agent ottawa"', '"buyer\'s agent ottawa"',
            '"ottawa buyer agent"', '"real estate agent for buyers ottawa"',
            '"realtor for buyers ottawa"', '"buyer representation ottawa"',
            '"buyer specialist ottawa"', '"home buying agent ottawa"',
            '[buyers agent ottawa]', '[buyer agent ottawa]',
        ],
        "headlines": ["Ottawa Buyer's Agent", "Your Buyer's Representative", "Represented From Day One"],
        "descriptions": [
            "A buyer's representative who works from the data: sold prices, analytics, offer strategy.",
        ],
        "paths": ("buyers", "ottawa"),
    },
    {
        "name": "First-time buyers · Ottawa",
        "why": "The guide and the gift speak directly to first homes. Strong fit for the program's $500,000 minimum in today's Ottawa market.",
        "keywords": [
            '"first time home buyer ottawa"', '"first time buyer ottawa"',
            '"first home buyer ottawa"', '"buying first home ottawa"',
            '"first time home buyer realtor ottawa"', '"first time home buyer agent ottawa"',
            '"first time home buyer guide ottawa"', '"first time home buyer help ottawa"',
            '[first time home buyer ottawa]',
        ],
        "headlines": ["First-Time Buyer? Start Here", "Ottawa First-Time Buyer Help", "Free Guide, Then a Free Call"],
        "descriptions": [
            "Buying your first home in Ottawa? Get the free guide, then a free call with Narges.",
        ],
        "paths": ("first-home", "ottawa"),
    },
    {
        "name": "Buying a home · Ottawa",
        "why": "Earlier-stage buyers researching the purchase itself, including people relocating to Ottawa.",
        "keywords": [
            '"buying a house in ottawa"', '"buying a home in ottawa"', '"buy a house in ottawa"',
            '"buy a home in ottawa"', '"how to buy a house in ottawa"', '"ottawa home buying"',
            '"moving to ottawa buying a house"', '"relocating to ottawa real estate agent"',
            '"buying a condo in ottawa"', '"buying a townhouse in ottawa"',
            '"buying a house in kanata"', '"buying a house in barrhaven"',
            '"buying a house in orleans"', '"buying a house in nepean"',
        ],
        "headlines": ["Buying a Home in Ottawa?", "Plan Your Ottawa Purchase", "Kanata, Nepean, Orléans & More"],
        "descriptions": [
            "Buying in Ottawa, Kanata, Nepean, Barrhaven or Orléans? Expert buyer representation.",
        ],
        "paths": ("buying", "ottawa"),
    },
    {
        "name": "REALTOR® · Ottawa",
        "why": "Broad agent searches. Lower intent, so phrase match only and the tightest budget share. Watch the search terms report.",
        "keywords": [
            '"realtor ottawa"', '"ottawa realtor"', '"real estate agent ottawa"',
            '"ottawa real estate agent"', '"realtors in ottawa"', '"real estate agents in ottawa"',
            '"realtor kanata"', '"realtor nepean"', '"realtor barrhaven"', '"realtor orleans"',
            '"royal lepage agent ottawa"',
        ],
        "headlines": ["Ottawa REALTOR® for Buyers", "P.Eng., MBA, PhD, REALTOR®", "20+ Years in Nepean"],
        "descriptions": [
            "Narges Shahsavarani, P.Eng., MBA, PhD: an Ottawa REALTOR® who represents buyers with data.",
        ],
        "paths": ("realtor", "ottawa"),
    },
    {
        "name": "Brand · Narges / Ottawa Ideal Homes",
        "why": "People who already know the name. Cheapest clicks, exact match only, keeps the top result ours.",
        "keywords": [
            "[ottawa ideal homes]", "[narges shahsavarani]", "[narges realtor ottawa]",
            "[narges shahsavarani realtor]", "[ottawa ideal homes narges]", "[ideal buyer program ottawa]",
        ],
        "headlines": ["Ottawa Ideal Homes", "Narges Shahsavarani", "The Ideal Buyer Program"],
        "descriptions": [
            "Ottawa Ideal Homes by Narges Shahsavarani, REALTOR®. The Ideal Buyer Program, explained.",
        ],
        "paths": ("ideal-buyer", "program"),
    },
]

# ---------------------------------------------------------------- assets
SITELINKS = [
    ("How the Program Works", "Three steps, in order", "Consult, sign, close, choose", f"{SITE}/buyers#how-it-works"),
    ("Program Terms", "Twelve points, plain language", "Conditions and exclusions", f"{SITE}/buyers/terms"),
    ("First-Time Buyer Guide", "Free PDF and online guide", "Checklist, tracker, condo Qs", f"{SITE}/buyer-guide"),
    ("About Narges", "P.Eng., MBA, PhD, REALTOR®", "Nepean resident for 20+ years", f"{SITE}/narges"),
    ("Search Ottawa Listings", "Live MLS® listings", "Map, filters, saved searches", f"{SITE}/search"),
    ("Book a Consultation", "Free 30-minute call", "No obligation", "https://calendly.com/ottawaidealhomes/consultation?a1=Ideal%20Buyer%20Program"),
]

CALLOUTS = [
    "Given After Closing", "Gift Card of Your Choice", "Free 30-Min Consultation",
    "Live MLS® Data", "Sold-Price Comparables", "P.Eng., MBA, PhD",
    "Royal LePage Team Realty", "Kanata to Orléans",
]

STRUCTURED_SNIPPET = ("Services", [
    "Buyer representation", "Neighbourhood analytics", "Offer strategy",
    "Condo status reviews", "First-time buyer guide", "Home Evaluation",
])

CALL_ASSET = "(613) 263-4943"
BUSINESS_NAME = "Ottawa Ideal Homes"

NEGATIVE_KEYWORDS = [
    # renting / wrong transaction
    "rent", "rental", "rentals", "for rent", "lease", "rent to own", "sublet",
    # seller intent (this campaign is buyers only)
    "sell", "selling", "sell my house", "sell my home", "list my house", "home evaluation", "what is my home worth",
    # jobs, licensing, education
    "job", "jobs", "career", "careers", "salary", "course", "courses", "license", "licence", "exam", "how to become",
    # other professions people search alongside buying
    "mortgage broker", "mortgage rates", "lawyer", "notary", "home inspector", "home inspection", "appraiser", "appraisal",
    "movers", "moving company", "insurance",
    # government programs and money searches that are not this offer
    "grant", "grants", "cmhc", "fhsa", "rrsp", "hbp", "land transfer tax", "tax credit", "tax rebate", "rebate",
    "cash back", "cashback", "incentive program", "government", "calculator", "affordability",
    # outside the program area
    "gatineau", "quebec", "toronto", "montreal", "kingston", "cornwall", "brockville", "pembroke",
    # listing portals and classifieds
    "realtor.ca", "zillow", "kijiji", "facebook marketplace",
    # transaction types the program excludes
    "commercial", "foreclosure", "power of sale", "auction", "private sale", "for sale by owner", "fsbo", "assignment",
    # noise
    "free", "cheap", "reviews", "complaints", "lawsuit", "news",
]

LIMITS = {"headline": 30, "description": 90, "path": 15, "sitelink_title": 25,
          "sitelink_desc": 35, "callout": 25, "snippet": 25, "business_name": 25}

BANNED = re.compile(r"cash ?back|free money|guarantee|\bbest\b|#1|top[- ]rated|no\.? ?1", re.I)


def check():
    errors = []

    def lim(kind, s):
        if len(s) > LIMITS[kind]:
            errors.append(f"{kind} over {LIMITS[kind]} ({len(s)}): {s!r}")
        if BANNED.search(s):
            errors.append(f"banned wording: {s!r}")
        if "!" in s:
            errors.append(f"exclamation marks are rejected in headlines/descriptions: {s!r}")

    for h in SHARED_HEADLINES:
        lim("headline", h)
    lim("description", PINNED_DESCRIPTION)
    for d in SHARED_DESCRIPTIONS:
        lim("description", d)
    for g in AD_GROUPS:
        for h in g["headlines"]:
            lim("headline", h)
        for d in g["descriptions"]:
            lim("description", d)
        for p in g["paths"]:
            lim("path", p)
        n_h = len(SHARED_HEADLINES) + len(g["headlines"])
        n_d = 1 + len(SHARED_DESCRIPTIONS) + len(g["descriptions"])
        if not 3 <= n_h <= 15:
            errors.append(f"{g['name']}: {n_h} headlines (need 3-15)")
        if not 2 <= n_d <= 4:
            errors.append(f"{g['name']}: {n_d} descriptions (need 2-4)")
        if len(set(SHARED_HEADLINES + g["headlines"])) != n_h:
            errors.append(f"{g['name']}: duplicate headline")
        for k in g["keywords"]:
            if not (k.startswith('"') and k.endswith('"')) and not (k.startswith("[") and k.endswith("]")):
                errors.append(f"keyword must be phrase \"...\" or exact [...]: {k}")
    for t, d1, d2, url in SITELINKS:
        lim("sitelink_title", t); lim("sitelink_desc", d1); lim("sitelink_desc", d2)
    for c in CALLOUTS:
        lim("callout", c)
    for v in STRUCTURED_SNIPPET[1]:
        lim("snippet", v)
    lim("business_name", BUSINESS_NAME)
    # RECO: wherever $2,000 appears in a description, the timing must too
    for d in [PINNED_DESCRIPTION] + SHARED_DESCRIPTIONS + [x for g in AD_GROUPS for x in g["descriptions"]]:
        if "$2,000" in d and "after closing" not in d:
            errors.append(f"$2,000 without timing: {d!r}")
    if "Royal LePage Team Realty" not in PINNED_DESCRIPTION or "after closing" not in PINNED_DESCRIPTION:
        errors.append("pinned description must carry the brokerage name and the timing")
    return errors


# ---------------------------------------------------------------- guide writers
def rsa_for(g):
    return (SHARED_HEADLINES + g["headlines"], [PINNED_DESCRIPTION] + SHARED_DESCRIPTIONS + g["descriptions"])


def md_guide():
    c = CAMPAIGN
    L = []
    w = L.append
    w("# Ideal Buyer Program · Google Ads setup guide\n")
    w("Account: **Ottawa Ideal Homes**, Google Ads customer ID **842-130-1697** (under the manager account 625-458-9305). "
      "Sign in at https://ads.google.com with the Google account that owns the OIH accounts and pick the client account, not the manager.\n")
    w("Everything below is copy-paste. Work top to bottom. Each step says where to click in Google Ads and what to paste. "
      "The campaign is published paused-free: it starts spending as soon as it clears review, so do Step 0 first and only publish when the rest is in place.\n")
    w("Source of truth for every string: `ad_copy.py` next to this file (run it to re-validate after any change).\n")

    w("\n## Step 0 · Account hygiene (5 minutes)\n")
    w("1. Tools (wrench icon) → **Recommendations** → top right **Auto-apply** → turn every switch **off** → Save. Google otherwise rewrites keywords and ads on its own.")
    w("2. Campaigns → tick the two old test campaigns **Display-1** and **Display 2** → Edit → **Remove**. They are paused and empty; removing them keeps reports clean.")
    w("3. Billing → confirm the payments profile is Narges's (2792-7882-2707) and a card is on file. Nothing spends until the campaign is published.\n")

    w("\n## Step 1 · Create the campaign\n")
    w("Campaigns → blue **+** → **New campaign**.\n")
    w(f"- Objective: **Website traffic**")
    w("- Conversion goals: Google requires at least one, and the account has none. Click **Add goal** (or **+ New conversion action**) and create the two website actions "
      "described in Step 9 right here: `IBP guide requested` (Submit lead form) and `IBP consultation click` (Book appointment). "
      "When Google asks how to set up the tag, choose **Install manually** / **Set up later** and keep going. Tick only those two goals; untick any account-default goal Google adds.")
    w("- Campaign type: **Search**")
    w(f"- Website: `{c['final_url']}`")
    w(f"- Campaign name: `{c['name']}`\n")
    w("Click **Continue**.\n")

    w("\n## Step 2 · Bidding\n")
    w("- Bid on: **Clicks**")
    w("- Tick **Set a maximum cost per click bid limit** → `4.00`")
    w("- Leave every \"customer acquisition\" and \"new customers\" option unticked.\n")

    w("\n## Step 3 · Campaign settings\n")
    w("**Networks**: untick **Include Google search partners**. Untick **Include Google Display Network**.\n")
    w("**AI Max / Search term matching / Final URL expansion / Text customization**: if any of these appear (as a card or switches), turn them **off**. "
      "They let Google send ads to other pages of the site and invent headlines that would not carry the brokerage line.\n")
    w("**Locations** → **Enter another location** → paste each line, choose the match Google suggests, click **Target**:\n")
    w("```")
    for loc in c["locations"]:
        w(loc)
    w("```")
    w("Then paste this one and click **Exclude** (the program covers the Ottawa area in Ontario only):\n")
    w("```")
    for loc in c["location_exclusions"]:
        w(loc)
    w("```")
    w(f"Click **Location options** → choose **{c['location_option']}** (not \"search interest\").\n")
    w(f"**Languages**: `{'`, `'.join(c['languages'])}`.\n")
    w("**Audience segments**: skip.\n")
    w("**More settings** → **Start and end dates** → End date: `March 31, 2027` (the last day a Buyer Representation Agreement qualifies; the ad must stop then).\n")
    w("**More settings** → **Campaign URL options** → Final URL suffix, paste exactly:\n")
    w("```")
    w(c["final_url_suffix"])
    w("```")
    w("(The /buyers page stores utm_source / medium / campaign on every lead, so each Google lead shows \"google · cpc · ideal-buyer-program\" in the admin inbox.)\n")
    w("**EU political ads**: `No`. Click **Continue**.\n")

    w("\n## Step 4 · Ad groups and keywords\n")
    w("Google shows this as one screen called **Keywords and ads**: at the top is the ad group (name + keywords), below it is that group's ad (URL, paths, headlines, descriptions). "
      "So Steps 4 and 5 happen together, once per ad group: set **Ad group name**, paste the keyword block into the **Keywords** box exactly as written "
      "(the quotes and square brackets are the match types), scroll down and fill the ad from Step 5 for the same group, then click **+ New ad group** at the bottom and repeat for the next one. "
      "Five groups, five ads. Leave \"Keyword suggestions\" / broad-match offers alone.\n")
    for g in AD_GROUPS:
        w(f"### Ad group: `{g['name']}`\n")
        w(f"_{g['why']}_\n")
        w("```")
        for k in g["keywords"]:
            w(k)
        w("```")
    w("Click **Continue** when all five exist.\n")

    w("\n## Step 5 · Ads (one responsive search ad per ad group)\n")
    w("Google opens the ad editor for the first ad group. Paste the fields below, then use the ad group picker at the top of the editor "
      "(or go back to Ads after publishing) to do the same for each of the five groups. In every ad:\n")
    w(f"- Final URL: `{c['final_url']}`")
    w("- Display path: the two words listed under the ad group")
    w("- Headlines: click **+ Headline** until you have 15 boxes, paste one line per box. Do **not** pin headlines.")
    w("- Descriptions: 4 boxes. Paste in order. On **Description 1 only**, click the pin icon → **Show in position 1**. "
      "That description carries the brokerage name and the gift timing, so every served combination is compliant.")
    w("- Ignore \"Ad strength\" nagging about pins; a pinned compliance line is intentional.\n")
    for g in AD_GROUPS:
        hs, ds = rsa_for(g)
        w(f"### Ad for `{g['name']}`\n")
        w(f"Display path: `{g['paths'][0]}` / `{g['paths'][1]}`\n")
        w("Headlines (15):\n")
        w("```")
        for h in hs:
            w(h)
        w("```")
        w("Descriptions (4; pin the first to position 1):\n")
        w("```")
        for d in ds:
            w(d)
        w("```")

    w("\n## Step 6 · Assets (shown under the ad; set once at campaign level)\n")
    w("On the ad page scroll to **Assets**, or after publishing: Campaign → **Assets** → **+**. Use **Campaign** as the level.\n")
    w("### Sitelinks (add all six; Sitelink text / Description line 1 / Description line 2 / Final URL)\n")
    w("```")
    for t, d1, d2, url in SITELINKS:
        w(f"{t} | {d1} | {d2} | {url}")
    w("```")
    w("### Callouts (one per box)\n")
    w("```")
    for cl in CALLOUTS:
        w(cl)
    w("```")
    w(f"### Structured snippet · Header: `{STRUCTURED_SNIPPET[0]}` · Values:\n")
    w("```")
    for v in STRUCTURED_SNIPPET[1]:
        w(v)
    w("```")
    w(f"### Call asset · Phone: `{CALL_ASSET}` · Country: Canada · Call reporting: On. This is the footer number on ottawaidealhomes.ca; confirm it is the line Narges wants ringing from ads.\n")
    w(f"### Business name: `{BUSINESS_NAME}` and **Business logo**: `assets/logo-square-1200.png`. "
      "Google only accepts these after **Advertiser verification** (Billing → Advertiser verification). If it refuses, skip and come back later.\n")
    w("### Images (Assets → Image → Upload): the four files in `assets/`: two landscape 1200×628 and two square 1200×1200, cut from the October brand shoot, no text on them.\n")

    w("\n## Step 7 · Budget and review\n")
    w(f"- Daily budget: `{c['daily_budget_cad']}` (CA$ per day, about CA$600 a month; the proposal's Phase 3 allowance)")
    w("- Review page: check Search only, Ottawa presence, English + French, end date March 31 2027, five ad groups, five ads, assets attached.")
    w("- Click **Publish campaign**. It goes into policy review (usually hours, up to a day). Status \"Eligible\" means live.\n")

    w("\n## Step 8 · Negative keywords (right after publishing)\n")
    w("Campaign → **Keywords** → **Negative keywords** → **+** → **Add negative keywords** → level: **Campaign** → paste the block → Save. "
      "Each line blocks searches that contain it (renters, sellers, job seekers, government programs, other cities).\n")
    w("```")
    for n in NEGATIVE_KEYWORDS:
        w(n)
    w("```")

    w("\n## Step 9 · Conversion tracking (the website side is already built)\n")
    w("Without conversions Google optimizes for clicks only. Two leads matter: a guide request on /buyers and a click on \"Book a free consultation\" (Calendly). "
      "The /buyers page already carries the hook (worker.js, 2026-11-13): it loads Google's tag and fires the two conversions only once the Worker secret "
      "`GOOGLE_ADS_CONVERSION_IBP` exists, so nothing changes on the live page until Step 9.3.\n")
    w("1. Goals → **Conversions** → **+ New conversion action** → **Website** → enter `ottawaidealhomes.ca` → Scan → **+ Add a conversion action manually**:")
    w("   - Goal: **Submit lead form** · Name: `IBP guide requested` · Value: don't use a value · Count: **One** · Primary.")
    w("   - Add a second one: Goal: **Book appointment** · Name: `IBP consultation click` · Count: **One** · Primary.")
    w("2. On each action's page open **Tag setup** → **Use Google tag manager / Install the tag yourself** and copy the **Conversion ID** and **Conversion label** "
      "(they look like `AW-123456789` and `AbCdEfGhIj`). Send both pairs to me.")
    w("3. I give you the one-line secret command: `GOOGLE_ADS_CONVERSION_IBP` = `AW-<id>/<guide label>/<consultation label>`. You run it with your token; the tag is live on /buyers a minute later, no redeploy. I verify live.")
    w("4. Two weeks after the first 15–30 conversions: Campaign → Settings → Bidding → change to **Maximize conversions**. Until then leave Maximize clicks.\n")
    w("Also: Goals → Conversions → **+ New** → **Phone calls** → **Calls from ads using call assets** → name `IBP call from ad`, call length 60 seconds. No website change needed.\n")

    w("\n## Step 10 · First 30 days\n")
    w("- Day 2: Campaign → Ads → each ad should show **Eligible**. \"Limited\" or \"Disapproved\" → open it and send me the reason text.")
    w("- Weekly: Campaign → Keywords → **Search terms** → add anything irrelevant as a negative (Google surfaces new ones every week). Send me the CSV and I return the negatives.")
    w("- Weekly: admin panel → Inbox → Ideal Buyer Program tab → leads with Source `google` are this campaign.")
    w("- Day 14: if CPC sits above CA$4 and impressions are low, raise the bid limit to 5.00. If spend is reaching CA$20 every day by noon, consider CA$30.")
    w("- Never accept Google's \"Apply all recommendations\" prompts.")
    w("- The admin panel's Google Ads tab shows this campaign's impressions, clicks and cost once it is live.\n")
    return "\n".join(L) + "\n"


def html_guide():
    import html as H
    c = CAMPAIGN

    def block(lines, label=None):
        text = "\n".join(lines)
        lab = f'<span class="lbl">{H.escape(label)}</span>' if label else ""
        return (f'<div class="cp">{lab}<button class="copy" type="button" data-copy="{H.escape(text, quote=True)}">Copy</button>'
                f'<pre>{H.escape(text)}</pre></div>')

    def field(label, value):
        return (f'<div class="fld"><span class="k">{H.escape(label)}</span>'
                f'<code>{H.escape(value)}</code><button class="copy sm" type="button" data-copy="{H.escape(value, quote=True)}">Copy</button></div>')

    S = []
    w = S.append
    w("""<title>Ideal Buyer Program Google Ads</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
/* layout: one reading column, numbered steps, every pasteable string in a copy box */
:root{--bg:#ffffff;--fg:#1d1d1f;--mute:#6e6e73;--fog:#f5f5f7;--line:#d2d2d7;--acc:#1d1d1f;--ok:#2f7d4f;--warn:#9a6b00;--code:#f0f0f3;
--font:Inter,"Helvetica Neue",Arial,sans-serif;--mono:"SF Mono",Menlo,Consolas,monospace}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#111113;--fg:#f5f5f7;--mute:#a1a1a6;--fog:#1c1c1f;--line:#3a3a3f;--acc:#f5f5f7;--ok:#6fcf97;--warn:#e0b84a;--code:#1c1c1f;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#111113;--fg:#f5f5f7;--mute:#a1a1a6;--fog:#1c1c1f;--line:#3a3a3f;--acc:#f5f5f7;--ok:#6fcf97;--warn:#e0b84a;--code:#1c1c1f;color-scheme:dark}
body{background:var(--bg);color:var(--fg);font-family:var(--font);font-size:17px;line-height:1.55;margin:0;
padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));padding-block:32px 80px}
main{max-width:760px;margin:0 auto}
h1{font-size:36px;line-height:1.15;font-weight:600;margin:0 0 8px;text-wrap:balance}
h2{font-size:24px;font-weight:600;margin:48px 0 12px;padding-top:24px;border-top:1px solid var(--line);text-wrap:balance}
h3{font-size:18px;font-weight:600;margin:28px 0 8px}
p{margin:0 0 12px}.lead{color:var(--mute);font-size:18px}
.eyebrow{font-size:13px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--mute)}
ol,ul{padding-left:22px;margin:0 0 12px}li{margin:4px 0}
.note{background:var(--fog);border-radius:12px;padding:14px 18px;margin:14px 0}
.note.warn{border-left:4px solid var(--warn)}
.cp{position:relative;background:var(--code);border:1px solid var(--line);border-radius:12px;margin:12px 0;padding:12px 14px 12px}
.cp pre{margin:0;white-space:pre-wrap;word-break:break-word;font-family:var(--mono);font-size:14px;line-height:1.5;min-width:0}
.cp .lbl{display:block;font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--mute);margin-bottom:6px}
.copy{position:absolute;top:10px;right:10px;background:var(--acc);color:var(--bg);border:0;border-radius:999px;padding:5px 12px;font:600 13px var(--font);cursor:pointer}
.copy:focus-visible{outline:2px solid var(--mute);outline-offset:2px}.copy.done{background:var(--ok)}
.fld{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:8px 0;border-bottom:1px solid var(--line)}
.fld .k{min-width:150px;color:var(--mute);font-size:15px}.fld code{font-family:var(--mono);font-size:14px;background:var(--code);padding:3px 8px;border-radius:6px;min-width:0;word-break:break-all}
.copy.sm{position:static;padding:3px 10px;font-size:12px}
.why{color:var(--mute);font-size:15px;font-style:italic}
kbd{font-family:var(--font);font-weight:600}
.tbl{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:15px}td,th{text-align:left;padding:8px 10px;border-bottom:1px solid var(--line);vertical-align:top}th{color:var(--mute);font-weight:600}
@media (prefers-reduced-motion:no-preference){.copy{transition:background .2s}}
</style>
<main>
<p class="eyebrow">Ottawa Ideal Homes · Google Ads · 13 November 2026</p>
<h1>Ideal Buyer Program: Search campaign setup</h1>
<p class="lead">One Search campaign, five ad groups, five ads, assets, negatives and conversion tracking. Every string below has a Copy button and has been checked against Google's limits and the program's wording rules.</p>
""")
    w('<div class="note"><b>Account:</b> Ottawa Ideal Homes, customer ID <code>842-130-1697</code>, under the manager 625-458-9305. Sign in at ads.google.com and open the client account, not the manager. Nothing spends until Step 7, Publish.</div>')
    w('<div class="note warn"><b>Do not accept</b> any "Apply recommendations", "Upgrade to broad match", "Turn on AI Max" or "Add Display" prompt Google shows along the way. Each one would let Google change the words or the page the ad sends people to, and the brokerage line must stay on every ad.</div>')

    w('<h2>Step 0 · Account hygiene</h2><ol>')
    w('<li><kbd>Tools</kbd> (wrench) → <kbd>Recommendations</kbd> → <kbd>Auto-apply</kbd> (top right) → every switch <b>off</b> → Save.</li>')
    w('<li><kbd>Campaigns</kbd> → tick the old test campaigns <b>Display-1</b> and <b>Display 2</b> → <kbd>Edit</kbd> → <kbd>Remove</kbd>. Both are paused and empty.</li>')
    w('<li><kbd>Billing</kbd> → confirm the payments profile is Narges\'s and a card is on file.</li></ol>')

    w('<h2>Step 1 · Create the campaign</h2>')
    w('<p><kbd>Campaigns</kbd> → blue <kbd>+</kbd> → <kbd>New campaign</kbd>.</p>')
    w('<ul><li>Objective: <b>Website traffic</b>.</li>')
    w('<li>Conversion goals: Google requires at least one and the account has none. Click <kbd>Add goal</kbd> (or <kbd>+ New conversion action</kbd>) and create the two website actions from Step 9 right here: '
      '<code>IBP guide requested</code> (Submit lead form) and <code>IBP consultation click</code> (Book appointment). When Google asks how to set up the tag, choose <b>Install manually</b> / <b>Set up later</b> and keep going. Tick only those two goals; untick any account-default goal Google adds.</li>')
    w('<li>Campaign type: <b>Search</b>.</li></ul>')
    w(field("Website", c["final_url"]))
    w(field("Campaign name", c["name"]))
    w('<p style="margin-top:10px">Click <kbd>Continue</kbd>.</p>')

    w('<h2>Step 2 · Bidding</h2><ul><li>Bid on: <b>Clicks</b>.</li><li>Tick <b>Set a maximum cost per click bid limit</b> and enter <code>4.00</code>.</li><li>Leave the customer-acquisition options unticked.</li></ul>')

    w('<h2>Step 3 · Campaign settings</h2>')
    w('<h3>Networks</h3><p>Untick <b>Include Google search partners</b>. Untick <b>Include Google Display Network</b>.</p>')
    w('<h3>AI Max, Search term matching, Final URL expansion, Text customization</h3><p>If any of these appear as a card or switch, turn them <b>off</b>. They let Google send clicks to other pages of the site and write headlines without the brokerage line.</p>')
    w('<h3>Locations</h3><p>Click <kbd>Enter another location</kbd>, paste one line at a time, choose the match Google suggests, click <kbd>Target</kbd>.</p>')
    w(block(c["locations"], "Target"))
    w('<p>Paste this one and click <kbd>Exclude</kbd>. The program covers the Ottawa area in Ontario only.</p>')
    w(block(c["location_exclusions"], "Exclude"))
    w(f'<p><kbd>Location options</kbd> → <b>{H.escape(c["location_option"])}</b>. Not "search interest".</p>')
    w('<h3>Languages</h3>' + block(c["languages"]))
    w('<h3>More settings</h3><ul>')
    w('<li><b>Start and end dates</b> → End date <code>March 31, 2027</code>. That is the last day a Buyer Representation Agreement qualifies, so the ad must stop then.</li>')
    w('<li><b>Campaign URL options</b> → <b>Final URL suffix</b>, paste exactly:</li></ul>')
    w(block([c["final_url_suffix"]], "Final URL suffix"))
    w('<p class="why">The /buyers page saves utm_source, utm_medium and utm_campaign on every lead, so each Google lead shows "google · cpc · ideal-buyer-program" in the admin inbox.</p>')
    w('<p><b>EU political ads:</b> No. Click <kbd>Continue</kbd>.</p>')

    w('<h2>Step 4 · Ad groups and keywords</h2>')
    w('<div class="note">Google shows this as one screen called <b>Keywords and ads</b>: the ad group (name + keywords) at the top, that group\'s ad (URL, paths, headlines, descriptions) below it. So Steps 4 and 5 happen together, once per ad group.</div>')
    w('<p>For each of the five groups: set the <b>Ad group name</b>, paste the keyword block into the <b>Keywords</b> box exactly as written (quotes and brackets are the match types), scroll down and fill the ad from Step 5 for the same group, then <kbd>+ New ad group</kbd> at the bottom and repeat. Ignore keyword suggestions and broad-match offers.</p>')
    for g in AD_GROUPS:
        w(f'<h3>Ad group {AD_GROUPS.index(g)+1} of 5</h3>')
        w(field("Ad group name", g["name"]))
        w(f'<p class="why">{H.escape(g["why"])}</p>')
        w(block(g["keywords"], "Keywords"))
    w('<p>Click <kbd>Continue</kbd> when all five exist.</p>')

    w('<h2>Step 5 · Ads: one responsive search ad per ad group</h2>')
    w('<p>Google opens the ad editor on the first ad group. For each of the five groups (switch with the ad group picker at the top, or add the rest from <kbd>Ads</kbd> after publishing):</p><ul>')
    w(f'<li>Final URL: <code>{H.escape(c["final_url"])}</code></li>')
    w('<li>Display path: the two words shown under the ad.</li>')
    w('<li>Headlines: click <kbd>+ Headline</kbd> until there are 15 boxes, paste one line per box. Do <b>not</b> pin headlines.</li>')
    w('<li>Descriptions: 4 boxes, in order. On <b>Description 1 only</b>, click the pin icon → <b>Show in position 1</b>. That line carries the brokerage name and the gift timing, so every combination Google serves is compliant.</li>')
    w('<li>Ignore "Ad strength" complaints about the pin.</li></ul>')
    for g in AD_GROUPS:
        hs, ds = rsa_for(g)
        w(f'<h3>Ad for: {H.escape(g["name"])}</h3>')
        w(field("Display path 1", g["paths"][0]))
        w(field("Display path 2", g["paths"][1]))
        w(block(hs, "Headlines, 15, one per box"))
        w(block(ds, "Descriptions, 4; pin the first to position 1"))

    w('<h2>Step 6 · Assets</h2>')
    w('<p>On the ad page scroll to <b>Assets</b>, or after publishing: Campaign → <kbd>Assets</kbd> → <kbd>+</kbd>. Level: <b>Campaign</b>.</p>')
    w('<h3>Sitelinks (six)</h3><div class="tbl"><table><tr><th>Sitelink text</th><th>Description line 1</th><th>Description line 2</th><th>Final URL</th></tr>')
    for t, d1, d2, url in SITELINKS:
        w(f'<tr><td>{H.escape(t)}</td><td>{H.escape(d1)}</td><td>{H.escape(d2)}</td><td><code>{H.escape(url)}</code></td></tr>')
    w('</table></div>')
    w(block([f"{t} | {d1} | {d2} | {url}" for t, d1, d2, url in SITELINKS], "Same six, one line each"))
    w('<h3>Callouts (eight)</h3>' + block(CALLOUTS))
    w(f'<h3>Structured snippet</h3>' + field("Header", STRUCTURED_SNIPPET[0]) + block(STRUCTURED_SNIPPET[1], "Values"))
    w('<h3>Call asset</h3>' + field("Phone", CALL_ASSET) + '<p class="why">Country Canada, call reporting on. This is the footer number on the site; confirm it is the line Narges wants ringing from ads.</p>')
    w('<h3>Business name and logo</h3>' + field("Business name", BUSINESS_NAME) + '<p>Logo: <code>assets/logo-square-1200.png</code>. Google accepts these only after <b>Advertiser verification</b> (Billing → Advertiser verification). If it refuses, skip and return later.</p>')
    w('<h3>Images</h3><p><kbd>Assets</kbd> → <kbd>Image</kbd> → <kbd>Upload</kbd>: the four files in the <code>assets</code> folder (two 1200×628, two 1200×1200), cut from the October brand shoot, no text on them.</p>')

    w('<h2>Step 7 · Budget, review, publish</h2><ul>')
    w(f'<li>Daily budget: <code>{c["daily_budget_cad"]}</code> CA$ per day, about CA$600 a month.</li>')
    w('<li>Review page: Search only · Ottawa, presence · English + French · end date March 31, 2027 · five ad groups · five ads · assets attached.</li>')
    w('<li><kbd>Publish campaign</kbd>. Policy review usually takes hours, up to a day. "Eligible" means live.</li></ul>')

    w('<h2>Step 8 · Negative keywords, right after publishing</h2>')
    w('<p>Campaign → <kbd>Keywords</kbd> → <kbd>Negative keywords</kbd> → <kbd>+</kbd> → level <b>Campaign</b> → paste → Save. Each line blocks searches containing it: renters, sellers, job seekers, government programs, other cities.</p>')
    w(block(NEGATIVE_KEYWORDS, "Negative keywords, campaign level"))

    w('<h2>Step 9 · Conversion tracking</h2>')
    w('<p>Without conversions Google optimizes for clicks only. Two leads matter: a guide request on /buyers, and a click on "Book a free consultation" (Calendly). The website side is already built: /buyers loads Google\'s tag and fires both conversions only once the Worker secret <code>GOOGLE_ADS_CONVERSION_IBP</code> exists. Until then the live page is unchanged.</p><ol>')
    w('<li><kbd>Goals</kbd> → <kbd>Conversions</kbd> → <kbd>+ New conversion action</kbd> → <b>Website</b> → enter <code>ottawaidealhomes.ca</code> → Scan → <b>+ Add a conversion action manually</b>.</li>')
    w('<li>First action: goal <b>Submit lead form</b>, name <code>IBP guide requested</code>, no value, count <b>One</b>, primary.</li>')
    w('<li>Second action: goal <b>Book appointment</b>, name <code>IBP consultation click</code>, count <b>One</b>, primary.</li>')
    w('<li>On each action open <b>Tag setup</b> → <b>Install the tag yourself</b>, copy the <b>Conversion ID</b> (AW-…) and <b>Conversion label</b>. Send me both pairs.</li>')
    w('<li>I give you the one-line secret command: <code>GOOGLE_ADS_CONVERSION_IBP</code> = <code>AW-&lt;id&gt;/&lt;guide label&gt;/&lt;consultation label&gt;</code>. You run it with your token; the tag is live on /buyers a minute later, no redeploy. I verify live.</li>')
    w('<li>Also add <kbd>+ New</kbd> → <b>Phone calls</b> → <b>Calls from ads using call assets</b>, name <code>IBP call from ad</code>, 60 seconds. No website change needed.</li>')
    w('<li>After the first 15–30 conversions (about two weeks): Campaign → Settings → Bidding → <b>Maximize conversions</b>. Until then keep Maximize clicks.</li></ol>')

    w('<h2>Step 10 · First 30 days</h2><ul>')
    w('<li>Day 2: Campaign → Ads: each ad shows <b>Eligible</b>. "Limited" or "Disapproved": open it and send me the reason text.</li>')
    w('<li>Weekly: Campaign → Keywords → <b>Search terms</b>. Download the CSV and send it to me; I return the negatives to add.</li>')
    w('<li>Weekly: admin panel → Inbox → Ideal Buyer Program tab. Leads with Source <code>google</code> are this campaign.</li>')
    w('<li>Day 14: CPC above CA$4 with few impressions → raise the bid limit to 5.00. Spending the full CA$20 by noon every day → consider CA$30.</li>')
    w('<li>Never click "Apply all recommendations".</li>')
    w('<li>The admin panel\'s Google Ads tab shows this campaign\'s impressions, clicks and cost once it is live.</li></ul>')

    w("""<script>
document.querySelectorAll('button.copy').forEach(function(b){
  b.addEventListener('click',function(){
    var t=b.getAttribute('data-copy');
    function done(){b.textContent='Copied';b.classList.add('done');setTimeout(function(){b.textContent='Copy';b.classList.remove('done')},1500)}
    function fallback(){var el=b.parentElement.querySelector('pre,code');if(!el)return;var r=document.createRange();r.selectNodeContents(el);var s=window.getSelection();s.removeAllRanges();s.addRange(r);b.textContent='Selected';setTimeout(function(){b.textContent='Copy'},1500)}
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(done,fallback)}else{fallback()}
  });
});
</script>
</main>
""")
    return "".join(S)


if __name__ == "__main__":
    errs = check()
    if errs:
        print("VALIDATION FAILED")
        for e in errs:
            print(" -", e)
        sys.exit(1)
    n_kw = sum(len(g["keywords"]) for g in AD_GROUPS)
    print(f"OK: {len(AD_GROUPS)} ad groups, {n_kw} keywords, {len(NEGATIVE_KEYWORDS)} negatives, "
          f"{len(SITELINKS)} sitelinks, {len(CALLOUTS)} callouts; all strings within limits.")
    if "--check" not in sys.argv:
        (HERE / "GOOGLE-ADS-SETUP-GUIDE.md").write_text(md_guide(), encoding="utf-8")
        (HERE / "guide.html").write_text(html_guide(), encoding="utf-8")
        print("wrote GOOGLE-ADS-SETUP-GUIDE.md and guide.html")
