# Revised December 2026 social calendar for Ottawa Ideal Homes (written 2026-12-08 from the executive's draft
# Content_calendar_2026_December_revised.xlsx + market research). Seeded into D1 social_posts the first time the
# calendar page loads with an empty table. Dates before Dec 8 are left out on purpose (audit, not backfill).
#
# Market facts used (verify before filming; sources in OIH/Marketing/Social-Calendar/2026-12-revised-plan.md):
#  - OREB November 2026: 852 sales (-3.5% y/y), average $668,321 (-1.7%), single-family avg $799,655, 4,009 active
#    listings (+5.8%, 2nd-highest November in a decade), median 34 days on market (27 a year ago), YTD 12,185 (-7%).
#  - Bank of Canada decision Wed Dec 9 2026 (policy rate 2.50% after the Oct 28 hike, first since 2023; markets ~84%
#    for a hike to 2.75%). Next decision late January 2027.
#  - Ontario 2027 rent increase guideline 1.9% (2.1% in 2026). Ottawa Rental Renovation Licence by-law in force Jan 1 2027.
#  - Federal first-time-buyer GST rebate on new homes: up to $50,000, 100% up to $1M, phased to $1.5M; CRA accepting.
#  - CREA 2027: national price +1.1%, sales +2.1%. CMHC: Ottawa starts flat 2027-28. Royal LePage city forecast mid-Dec.
#  - OIH live assets: Ideal Buyer Program ($2,000 Welcome Home Gift, $500k min, BRA by Mar 31 2027), Home Evaluation,
#    HAI, Ottawa Guide, Buyer Guide + 7 checklists, mortgage / net-proceeds / pre-approval calculators, Google reviews.

U = "?utm_source={p}&utm_medium=social&utm_campaign=dec2026"
IG_FB = ["instagram", "facebook"]
ALL4 = ["instagram", "facebook", "tiktok", "youtube"]
VERT = ["instagram", "tiktok", "youtube"]

def post(date, time, platforms, pillar, title, fmt, hook, caption, cta, link, kpi, why, how, lang="en", boost=None, category="Educational", stories=None):
    return {"date": date, "time": time, "platforms": platforms, "pillar": pillar, "category": category, "title": title, "format": fmt,
            "hook": hook, "caption": caption, "cta": cta, "link": link, "kpi": kpi, "why": why, "how": how, "lang": lang,
            "boost": boost or {"suggested": False}, "stories": stories or ""}

SEED = [
post("2026-12-08", "17:00", VERT + ["facebook"], "Market & rates", "Rate-watch eve: what tomorrow's Bank of Canada decision means for a $600k Ottawa purchase",
     "Reel (30-40 s) + Story poll", "Tomorrow at 9:45 the Bank of Canada decides. Here is what a hold vs a hike does to a $600k Ottawa purchase.",
     "A quarter point is about $14 a month per $100,000 borrowed on a 25-year amortization. On a $480k mortgage that is roughly $65 a month either way. The headline is not your budget; your pre-approval and your stress-test rate are. Tomorrow I'll post the real number.",
     "Try the mortgage calculator (link in bio) or DM RATE for a lender introduction.", "/mortgage-calculator" + U.format(p="{platform}"),
     "Saves, DM RATE replies, calculator sessions",
     "The Oct 28 hike was the first since 2023 and markets price ~84% odds of another on Dec 9. Rate anxiety is the single biggest buyer question this week; posting the eve sets up tomorrow's reaction reel and the Story poll (fixed / variable / renting) tells us who follows us.",
     "HAIPA: write the 35-second script + a 'stat' graphic (per $100k figure). Record on phone or render with NAIGES EN voice in Video Studio. Story poll: 'Fixed / Variable / Renting?'",
     stories="Story poll 19:00: Fixed / Variable / Renting? + countdown sticker to 9:45 tomorrow"),

post("2026-12-09", "12:00", ALL4, "Market & rates", "Bank of Canada decision day: the real monthly change for Ottawa buyers and renewers",
     "Reel EN (40 s) + FA Short cutdown + FB carousel version", "The Bank of Canada just [held at 2.50% / moved to 2.75%]. Here is what changed for you by lunchtime.",
     "Film AFTER the 9:45 release. Three people: a buyer with a $600k budget, a homeowner renewing in 2027, a renter deciding whether 2027 is the year. One number each. Close with: a rate decision changes the payment, not the plan.",
     "DM RATE and I'll connect you with a lender for a real pre-approval. Mortgage calculator in bio.", "/mortgage-calculator" + U.format(p="{platform}"),
     "Views, DM RATE, calculator sessions, pre-approval estimator forms",
     "Decision lands 9:45 ET Dec 9; press conference 10:30. Same-day reaction content is what the draft calendar planned for Dec 9 and it is right. The FA cutdown serves the Persian audience the YouTube/TikTok sheets target.",
     "HAIPA: after the release, paste the headline; it writes EN script + FA translation + the per-$100k figures. Video Studio renders EN + FA versions (NAIGES). Carousel: 'stat' template x3 slides for Facebook.",
     lang="en+fa", boost={"suggested": True, "daily": 10, "days": 3, "objective": "engagement", "reason": "Timely, high-save content; a small boost extends the 48-hour news window to Ottawa renters and renewers."},
     category="News", stories="Story at 10:00: screenshot of the decision + 'DM RATE' sticker"),

post("2026-12-10", "11:00", IG_FB + ["gbp"], "Ideal Buyer Program", "Ideal Buyer Program explainer #1: the $2,000 Welcome Home Gift, how it works",
     "Carousel (6 slides) + Google Business post", "Buying in Ottawa in 2027? There is a $2,000 Welcome Home Gift waiting at closing. Here is exactly how it works.",
     "Slide 1 hook. Slide 2: what it is (gift cards, never cash). Slide 3: who qualifies ($500k+ purchase, buyer representation agreement signed by Mar 31 2027). Slide 4: what you also get (Buyer Guide, Home Evaluation of your current home, HAI search). Slide 5: how to start (free consultation). Slide 6: terms link + Narges + brokerage line.",
     "Read the program and book a free consultation at ottawaidealhomes.ca/buyers", "/buyers" + U.format(p="{platform}"),
     "Link taps to /buyers, Buyer Guide downloads, consultations booked",
     "The draft calendar never mentions OIH's live flagship offer. The program has a hard Mar 31 2027 deadline, so December (when spring buyers plan) is the month to put it in front of people three times. Google Business posts also feed AI-search answers about Narges.",
     "HAIPA: 'design_carousel' with the 'announcement' template; copy comes from the live /buyers page. GBP post: summary + Learn more button to /buyers.",
     boost={"suggested": True, "daily": 15, "days": 5, "objective": "traffic", "reason": "The one offer with a deadline and a landing page; the best candidate for paid reach (Housing category, Ottawa 25 km)."},
     category="Program"),

post("2026-12-11", "12:00", ALL4, "Market & rates", "November Ottawa market in 60 seconds: 852 sales, $668k average, 4,009 listings, 34 days",
     "Reel EN + FA Short + FB carousel", "Ottawa buyers held the edge in November. Four numbers explain why.",
     "852 homes sold (down 3.5% from last year). Average price $668,321 (down 1.7%). 4,009 active listings, the second-highest November in a decade. Median 34 days to sell, up from 27. Translation: sellers need sharper pricing; buyers have choice and time. Source: Ottawa Real Estate Board, December 3.",
     "Selling in 2027? Get a free Home Evaluation (link in bio). Buying? Ask HAI what is available today.", "/home-evaluation" + U.format(p="{platform}"),
     "Home Evaluation starts, HAI sessions, saves",
     "OREB released November figures on Dec 3; the executive's sheet had no market-stats post until Dec 28. Monthly numbers are the most shared realtor content format and position Narges as the local source. Use the admin Market Update tab figures (same source) so the website and social agree.",
     "HAIPA: 'get_market_snapshot' then 'stat' graphics (4 slides) + 35-second script. FA version through Video Studio.",
     lang="en+fa", category="News"),

post("2026-12-12", "10:00", VERT, "Lifestyle Ottawa", "15-minute neighbourhood test: Wellington West / Hintonburg without a car",
     "Reel (b-roll walk, 25-35 s) + Story set", "Could you do a whole Saturday here without driving? Wellington West, timed.",
     "Coffee, groceries, the library, a park and the LRT, all inside 15 minutes on foot. Filmed Saturday morning. Which neighbourhood should I test next?",
     "DM AREA and I'll send you the Ottawa Guide with every neighbourhood profile.", "/resources/ottawa-guide" + U.format(p="{platform}"),
     "Comments naming neighbourhoods, DM AREA, Ottawa Guide downloads",
     "Lifestyle content is the follow-driver and it is the weak spot in OIH's feed. The Ottawa Guide PDF (gated form) is the natural conversion. Rotate neighbourhoods not covered in November.",
     "Phone b-roll (consent for faces). HAIPA writes on-screen text + caption; no AI avatar needed.",
     category="Lifestyle", stories="3 frames: timer start, coffee + grocery, LRT. Poll: 'Would you live car-free in Ottawa?'"),

post("2026-12-13", "18:00", ["instagram"], "Relationship", "Sunday question box: what is stopping your 2027 move?",
     "Story (question sticker)", "Honest question for Sunday: what is stopping your move in 2027? Rates, prices, timing, something else?",
     "Replies stay private. I'll answer the common ones this week (no names).",
     "Reply with one word; the answers become this week's posts.", "", "Replies, DM conversations",
     "Low-effort warm-audience touch that feeds content. Replies become objections to answer on Dec 22, 23 and 28.",
     "No production. Executive collects replies into the post notes for HAIPA.", category="Engagement"),

post("2026-12-14", "12:00", ALL4, "Seller education", "Selling in spring 2027? Pick your list date and work backwards",
     "Reel (timeline, 40 s) + checklist carousel", "Want to list in April? Your first task is this week, not March.",
     "Count back from the list date: photos and staging 2 weeks before, repairs and paint 6 weeks, declutter 8 weeks, pricing and a Home Evaluation 10 weeks, which is now. With a median 34 days on market, pricing right at launch matters more than it did a year ago.",
     "Start with a free Home Evaluation: a real comparable-sales report for your home, not a guess. Link in bio.", "/home-evaluation" + U.format(p="{platform}"),
     "Home Evaluation starts, carousel saves, DM SPRING",
     "The draft had 'choose a listing date backwards' on Dec 23; moving it to Dec 14 gives spring sellers a realistic head start and routes to OIH's strongest seller lead magnet (the CMA PDF) instead of a DM.",
     "HAIPA: 'checklist' carousel template (8 weeks countdown) + script. Narges on camera or NAIGES EN.",
     boost={"suggested": True, "daily": 10, "days": 4, "objective": "traffic", "reason": "Seller lead magnet with a measurable conversion (Home Evaluation form)."}),

post("2026-12-15", "12:00", ALL4, "Market & rates", "What Royal LePage / CREA expect for Ottawa in 2027 (published this week)",
     "Reel EN + FA Short", "The 2027 forecasts are out. Here is the Ottawa line, and what I'd actually do with it.",
     "Royal LePage publishes its Market Survey Forecast around Dec 10-15 and CREA's national numbers (price +1.1%, sales +2.1% for 2027) are already public. Quote the Ottawa figure once it is out, then say what a flat year means: no rush premium for buyers, pricing discipline for sellers. If the RLP release slips, run CREA's December 15 stats instead.",
     "Want a plan for a flat year? Book a free 20-minute consultation.", "/consultation" + U.format(p="{platform}"),
     "Views, consultation bookings, saves",
     "Forecast-reaction posts rank well for 'Ottawa real estate 2027' searches and the Persian audience asks for exactly this. Verify the Ottawa number against the actual release before filming; never invent a figure.",
     "HAIPA: web_search the release on the day, then script. Video Studio EN + FA.", lang="en+fa", category="News"),

post("2026-12-16", "11:00", IG_FB, "Buyer education", "Deposit vs down payment: the visual timeline buyers mix up",
     "Carousel (5 slides)", "These two payments are not the same, and the first one is due within 24 hours.",
     "Deposit: part of your offer, paid to the listing brokerage trust account within 24 hours of acceptance, usually 2-5% in Ottawa. Down payment: paid at closing, deposit counts toward it. Where the money sits, when it moves, what happens if the deal falls through. Lawyer and lender both need the paper trail.",
     "Get the free Buyer Guide with the full closing timeline (link in bio).", "/buyer-guide" + U.format(p="{platform}"),
     "Saves, Buyer Guide downloads",
     "Kept from the draft (good idea, high intent). Moved to midweek and pointed at the gated Buyer Guide so the lead is captured on the website, not only in a DM.",
     "HAIPA: 'checklist' or 'stat' carousel template. No video needed."),

post("2026-12-17", "12:00", ALL4, "Buyer education", "Condo week: status certificate questions + why Ottawa condos trade differently right now",
     "Reel EN (status certificate) + FA Short (condo market)", "Before you fall for the condo, ask your lawyer these five questions.",
     "Reserve fund balance and last study, special assessments, insurance deductible, pending litigation, rules on rentals and pets. In November condo (apartment) sales fell while single-family rose, so condo buyers have leverage: use the certificate review period.",
     "DM CONDO for the one-page condo document checklist.", "/resources/buyers-guide" + U.format(p="{platform}"),
     "DM CONDO, checklist downloads, saves",
     "The draft had two condo posts (Dec 17 and Dec 28); merging into one 'condo week' with an EN legal angle and an FA market angle avoids repetition. Apartment sales down y/y is the hook.",
     "HAIPA: script EN + FA; 'checklist' graphic for the five questions. Video Studio renders.", lang="en+fa"),

post("2026-12-18", "11:00", IG_FB, "Ideal Buyer Program", "Ideal Buyer Program #2: who qualifies, who doesn't, and what people get wrong",
     "Reel (Q&A, 45 s) + Google review spotlight on Facebook", "Is the $2,000 gift real? Yes. Is it cash? No. Does everyone qualify? No. Let me clear it up.",
     "Five quick answers: gift cards at closing, $500k+ purchase, buyer representation agreement by Mar 31 2027, works with any lender, and you still get the full service (Home Evaluation of your current home, HAI search, negotiation). Pair with one real Google review on Facebook (quote, first name, with permission).",
     "Terms and sign-up: ottawaidealhomes.ca/buyers", "/buyers" + U.format(p="{platform}"),
     "Link taps, Buyer Guide downloads, consultations",
     "Second IBP touch, objection-handling format. Reviews are the proof layer the draft lacked; /testimonials already renders live Google reviews so the quote can be verified.",
     "HAIPA: 'get_google_reviews' to pick a review, then script. Narges on camera preferred (trust).",
     boost={"suggested": True, "daily": 15, "days": 5, "objective": "traffic", "reason": "Second flight on the program before the holiday lull; retargets viewers of the Dec 10 carousel."}, category="Program"),

post("2026-12-19", "10:00", VERT, "Lifestyle Ottawa", "Holiday lights drive: Taffy Lane and two more streets worth the detour",
     "Reel (b-roll, 25 s) + Story set", "Three Ottawa streets that go all-in on lights every December. Save for the weekend.",
     "Taffy Lane (Orléans) and two neighbourhood picks. Soft brand presence, no sales pitch. Ask followers for their street.",
     "Tag the street you'd add.", "", "Shares, comments, follows",
     "Seasonal lifestyle content is the most shared December format in local accounts. Verify the streets are still decorated this year before filming.",
     "Phone b-roll in the evening; HAIPA writes caption + on-screen text.", category="Lifestyle",
     stories="3 frames of lights + 'Your street?' question sticker"),

post("2026-12-20", "18:00", ["instagram"], "Market & rates", "Two weeks to January: rent guideline 1.9% and the new Ottawa renovation licence (teaser)",
     "Story (3 frames)", "Two things change for Ottawa renters on January 1. Tomorrow I'll explain both in 60 seconds.",
     "Frame 1: 1.9% guideline. Frame 2: renovation licence by-law. Frame 3: 'tomorrow 12:00' countdown.",
     "Turn on reminders.", "", "Story completion, replies",
     "Sets up Monday's news post; Stories are cheap and keep the account active on a Sunday.", "HAIPA 'story' template, 3 frames.", category="News"),

post("2026-12-21", "12:00", ALL4, "Market & rates", "January 1 changes: Ontario 1.9% rent guideline + Ottawa's Rental Renovation Licence by-law",
     "Reel EN + FA Short + FA long-form (5-7 min, YouTube)", "Renting in Ottawa? Two rules change on January 1. One protects you, one caps your increase.",
     "Rent increase guideline for 2027 is 1.9% (down from 2.1%), with 90 days' written notice on the LTB form. Ottawa's Rental Renovation Licence by-law takes effect Jan 1: a landlord who issues an N13 for renovations must apply to the City for a licence within 7 days, hold a building permit first, and give tenants the City's rights guide. Then the honest question: at 1.9% increases, is 2027 your year to buy or to stay?",
     "DM PLAN for a rent-vs-buy conversation, no pressure.", "/consultation" + U.format(p="{platform}"),
     "Views, DM PLAN, FA long-form watch time",
     "Both facts are confirmed (ontario.ca; City of Ottawa council, July 15 2026, in force Jan 1 2027). The draft calendar had 'rent reduction eligibility' which is not a January 2027 rule; this replaces it with what actually changes. Persian long-form on YouTube is the draft's own plan and this topic suits it.",
     "HAIPA: EN + FA scripts (short + long). Video Studio renders FA long-form with NAIGES; add the AI-disclosure line.", lang="en+fa", category="News"),

post("2026-12-22", "12:00", ALL4, "Buyer education", "Lease ends in June? Your buying timeline starts in January",
     "Reel (timeline, 35 s)", "Your lease ends in June. The day you should start is not in May.",
     "Pre-approval in January (rates can move again on Jan 28). Search and showings February-March. Offer by April for a June closing (30-60 days). Notice to your landlord 60 days before the end of the term. Book the movers early; June is the busiest month.",
     "DM LEASE and I'll send a one-page timeline for your date.", "/consultation" + U.format(p="{platform}"),
     "DM LEASE, consultations booked",
     "Kept from the draft (spring pipeline). Dec 13 question-box replies feed the examples.",
     "HAIPA: 'timeline' carousel + script. Narges or NAIGES EN."),

post("2026-12-23", "12:00", ALL4, "Seller education", "Your sale price is not your take-home: a $700k Ottawa closing statement, line by line",
     "Reel (40 s) + stat carousel", "Sold for $700,000? Here is what actually lands in your account.",
     "Illustrative only: mortgage payoff, commission + HST, legal fees, discharge fee, adjustments for taxes and utilities, moving. Then the net. Every figure is an example, not a promise.",
     "Run your own numbers on the Net Proceeds Calculator (link in bio).", "/net-proceeds-calculator" + U.format(p="{platform}"),
     "Calculator sessions, saves, Home Evaluation starts",
     "OIH already has a Net Proceeds Calculator; the draft sent this topic to a DM worksheet. Owned-tool CTAs are measurable and feed the inbox.",
     "HAIPA: 'stat' carousel with the illustrative statement; script. Compliance: say 'illustrative', no guaranteed figures."),

post("2026-12-24", "10:00", ALL4, "Relationship", "Christmas Eve greeting from Narges (no sales)",
     "Reel (15 s, Narges on camera) + Story", "Merry Christmas from our family to yours.",
     "Thank-you to clients, colleagues and followers for 2026. Office closed Dec 24-27; back Dec 28. Persian line at the end for the Persian community.",
     "None.", "", "Comments, shares", "Relationship touch; real face, no avatar, no pitch. Both the IG and TikTok drafts planned this.",
     "Narges films on her phone; HAIPA writes the EN + FA caption only.", lang="en+fa", category="Holiday"),

post("2026-12-25", "09:00", ["instagram", "facebook"], "Relationship", "Christmas Day: one graphic, no post in feed",
     "Story only", "Merry Christmas, Ottawa.", "Single branded Story frame. Nothing in the feed today.", "None.", "", "n/a",
     "Quiet day by design; a feed post on Dec 25 reads as scheduled filler.", "HAIPA 'story' template.", category="Holiday"),

post("2026-12-26", "11:00", IG_FB, "Buyer education", "Boxing Day: what $650,000 buys in three Ottawa neighbourhoods today",
     "Carousel (live listings, 4 slides) + Story poll", "Boxing Day browsing: three real homes, three neighbourhoods, same $650k.",
     "Pull three active listings around $650k (Kanata, Barrhaven, Orléans or similar) from the live feed. Each slide: price, beds/baths, neighbourhood, MLS number and listing brokerage (required). Close with the garage-vs-extra-room poll in Stories.",
     "See every listing with HAI at ottawaidealhomes.ca/search", "/search" + U.format(p="{platform}"),
     "Link taps, HAI sessions, poll replies",
     "Boxing Day has high scroll time. Using live MLS data keeps it real; the draft's 'wishlist poll' becomes the Story companion. Compliance: show MLS number and listing brokerage on every slide; no sold prices without VOW.",
     "HAIPA: 'search_mls_listings' then 'design_carousel' with the 'listing' template; executive checks brokerage attribution.",
     stories="Poll: Garage or extra room?"),

post("2026-12-27", "18:00", ["instagram"], "Relationship", "Sunday question: buying first or selling first in 2027?",
     "Story (poll + question)", "Own a home and need to move in 2027? Which comes first for you?",
     "Poll: Buy first / Sell first / Not sure. Question sticker for the why.", "Reply; tomorrow's post answers the common cases.", "", "Poll votes, replies",
     "Feeds Monday's decision-tree post with real situations.", "No production.", category="Engagement"),

post("2026-12-28", "12:00", ALL4, "Seller education", "Buy first or sell first? The Ottawa decision tree for 2027 movers",
     "Reel (45 s) + carousel", "Own a home and need to move? Start here, not with a listing.",
     "Branches: equity and bridge-financing room, market speed (34 days median), conditional-on-sale offers in a balanced market, rental-back possession. One rule: know your number (Home Evaluation) before either path.",
     "DM MOVE for the sequence plan, or start with a free Home Evaluation.", "/home-evaluation" + U.format(p="{platform}"),
     "DM MOVE, Home Evaluation starts, saves",
     "Kept from the draft; moved after the Sunday poll so the examples are real. Balanced-market data makes conditional offers a real option this year.",
     "HAIPA: 'checklist' carousel as a decision tree + script."),

post("2026-12-29", "12:00", ALL4, "Market & rates", "2026 in review: Ottawa's year in five numbers, and what matters for your 2027 decision",
     "Carousel EN (6 slides) + FA long-form (YouTube) + Reel", "2026 is almost over. Five numbers explain the Ottawa market, and one of them matters for you.",
     "YTD sales 12,185 (down 7%), average price flat-to-down, inventory the highest in years, days on market up, two rate hikes in Q4 (confirm after Dec 9). Then the 2027 view: CREA national +1.1% price, CMHC flat construction, so plan on a steady, choice-rich market. Verify December figures after OREB's early-January release; this uses January-November data and says so.",
     "Ask HAI anything about 2027, or book a free consultation.", "/hai" + U.format(p="{platform}"),
     "Saves, HAI sessions, FA long-form watch time, consultations",
     "Year-end data posts are evergreen for January searches and the FA long-form version serves the YouTube plan. Boost into the first days of January when people plan.",
     "HAIPA: 'get_market_snapshot' + 'stat' carousel; EN + FA scripts; Video Studio for FA long-form.",
     lang="en+fa", boost={"suggested": True, "daily": 12, "days": 5, "objective": "engagement", "reason": "Runs Dec 29-Jan 2, the week people decide; strongest save-and-share format."}, category="News"),

post("2026-12-30", "12:00", ALL4, "Ideal Buyer Program", "First-time buyers: the federal GST rebate on new homes + the Ideal Buyer Program, stacked",
     "Reel EN + FA Short", "First-time buyer in Ottawa? Two programs can stack in 2027, and one has a March deadline.",
     "Federal first-time-buyer GST rebate: up to $50,000 on a new build, 100% of the GST up to $1M, phased out by $1.5M, law since March 2026 and CRA is paying claims; paid after closing unless the builder credits it, so get that in writing. Then the Ideal Buyer Program's $2,000 Welcome Home Gift on any $500k+ purchase with a buyer agreement by Mar 31 2027.",
     "Program details and the free Buyer Guide: ottawaidealhomes.ca/buyers", "/buyers" + U.format(p="{platform}"),
     "Link taps, Buyer Guide downloads, DM GST",
     "Third IBP touch, paired with a government program that is confirmed and widely misunderstood (new builds only; resale does not qualify). FA version for the Persian first-time-buyer audience.",
     "HAIPA: EN + FA scripts; 'stat' graphic for the rebate thresholds. Verify thresholds on canada.ca before posting.", lang="en+fa", category="Program"),

post("2026-12-31", "11:00", ALL4, "Relationship", "One small action before January + Happy New Year",
     "Reel (30 s) + Story countdown", "One small action before January, then go enjoy tonight.",
     "Three choices: book a January consultation, run a Home Evaluation, or get a pre-approval estimate. Pick one, 5 minutes. Then: thank you for 2026, see you in 2027. Persian greeting at the end.",
     "Book your January consultation (link in bio).", "/consultation" + U.format(p="{platform}"),
     "Consultations booked for January, Home Evaluation starts",
     "The draft ended on this note (Dec 31 'choose your first action'); it is the right close and the only year-end sales touch.",
     "HAIPA: script + 'announcement' graphic. Narges on camera for the greeting.", lang="en+fa", category="Holiday",
     stories="Countdown sticker to midnight + 'Book January' link sticker"),
]
