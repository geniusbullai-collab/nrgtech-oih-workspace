#!/usr/bin/env python3
"""OIH: three new Community Hub pages (Roozbeh, 2026-12-10).

The Ottawa Guide (/resources/ottawa-guide) has eight neighbourhood tiles; three of them (The Glebe & Old Ottawa South,
Riverside South & Findlay Creek, Stittsville) had no "Learn More" link because no page existed behind them. This patch:

  1. adds three COMMUNITY_DETAIL_PAGES entries (same shape as Kanata/Barrhaven/...):
       /resources/community-hub/glebe, /resources/community-hub/riverside-south, /resources/community-hub/stittsville
     Every map pin was looked up on OpenStreetMap (Nominatim) on 2026-12-10 against the named place; nothing is guessed.
  2. adds a hero animation for each page (RESOURCE_DETAIL_HERO_SCENES, same art as the tile's mosaic graphic) + its CSS;
  3. gives the three Ottawa Guide tiles their detailUrl (the "Learn More" link);
  4. adds the three tiles to the Community Hub tab (COMMUNITY_HUB_CONTENT.mosaic) with hubOnly: true, and makes the
     homepage, which reuses that list, skip hubOnly tiles so the homepage keeps its current eight;
  5. adds two search areas so each page's "Live Listings" block is preset to its own area (Stittsville already exists):
       "Glebe & Old Ottawa South"       = MLS 4401-4404 (4401/4402 Glebe, 4403/4404 Old Ottawa South / Rideau Gardens)
       "Riverside South & Findlay Creek" = MLS 2602, 2603 (Riverside South), 2605 (Blossom Park / Kemp Park / Findlay Creek)
     District numbers and boxes measured from the live feed on 2026-12-10 (/search/api/results). New values only: existing
     keywords ("Glebe", "Riverside South", ...) keep their old behaviour.
  6. lists the three pages as Google Ads landing pages (same as the other eight community pages).
Sitemap, routing and Video Studio pick the pages up from COMMUNITY_DETAIL_PAGES on their own.

Applies on root worker.js (or a copy). The path argument is required.

Usage:
  python3 _checks/patch_community_three_pages.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_community_three_pages.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_community_three_pages.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
"""
import sys, os

MARK = "COMMUNITY-3PAGES"
HUNKS = []

# ---------------------------------------------------------------------------------------------------------------------
# 1. The three community pages
# ---------------------------------------------------------------------------------------------------------------------
PAGES = r'''  // COMMUNITY-3PAGES:BEGIN pages
  // Three pages added 2026-12-10 for the Ottawa Guide tiles that had no Learn More link. Every lat/lng was looked up
  // on OpenStreetMap (Nominatim) against the named place on 2026-12-10; places without a confirmed point are left out.
  glebe: {
    slug: "glebe",
    label: "The Glebe & Old Ottawa South",
    seoTitle: "The Glebe & Old Ottawa South, Ottawa — Neighbourhood Guide & Homes for Sale",
    seoDescription: "The Glebe & Old Ottawa South neighbourhood guide — Lansdowne, the Rideau Canal, Bank Street shops and dining, schools and parks, plus live MLS listings for the area.",
    accent: "#30d158",
    heroScene: "glebeCanal",
    heroEyebrow: "COMMUNITY HUB",
    heroTitle: "The Glebe & Old Ottawa South — Canal-Side Character",
    heroSub: "Character homes on tree-lined streets between the Rideau Canal and the Rideau River, with Bank Street and Lansdowne on the doorstep.",
    introHtml: `<p>The Glebe and Old Ottawa South sit side by side just south of downtown, on either side of the Rideau Canal. Bank Street is the main street of both, lined with independent shops, caf&eacute;s and restaurants, and Lansdowne (TD Place, the Aberdeen Pavilion and the farmers' market) sits on the canal at the Glebe's south end. Old Ottawa South continues across the Bank Street bridge to the Rideau River and Carleton University.</p>
    <p>Most homes are older brick detached houses, semis and row houses on narrow, tree-lined streets, with newer condos and townhomes at Lansdowne. Explore the neighbourhoods, schools, and everyday amenities below, or jump straight to real homes for sale in the area.</p>`,
    mapCenter: [45.399, -75.689],
    mapZoom: 14,
    neighbourhoods: [
      { name: "The Glebe", body: "The heart of the area &mdash; early-1900s brick homes on tree-lined streets, with Bank Street's shops and caf&eacute;s a short walk from most doors.", lat: 45.4025, lng: -75.6918 },
      { name: "Lansdowne", body: "Condos and townhomes above shops and restaurants, beside TD Place and the canal.", lat: 45.3992, lng: -75.6843 },
      { name: "Dow's Lake", body: "The area's western edge, where the Rideau Canal widens into Dow's Lake, with the Dow's Lake Pavilion and Commissioners Park.", lat: 45.3946, lng: -75.7016 },
      { name: "Old Ottawa South", body: "A village-like neighbourhood across the Bank Street bridge, between the canal and the Rideau River, with its own stretch of Bank Street and Sunnyside Avenue.", lat: 45.3938, lng: -75.6845 },
      { name: "Rideau Gardens", body: "A quiet pocket of Old Ottawa South along the Rideau River, close to Windsor Park and Brighton Beach Park.", lat: 45.3985, lng: -75.6763 },
    ],
    schools: [
      { name: "Glebe Collegiate Institute", body: "A public secondary school (OCDSB) on Glebe Avenue.", lat: 45.4014, lng: -75.6974, url: "https://glebe.ocdsb.ca/" },
      { name: "Mutchmor Public School", body: "A public elementary school (OCDSB) on Fifth Avenue.", lat: 45.4008, lng: -75.6907, url: "https://www.mutchmorps.ocdsb.ca/" },
      { name: "First Avenue Public School", body: "A public elementary school (OCDSB) on First Avenue.", lat: 45.4064, lng: -75.6854 },
      { name: "Hopewell Avenue Public School", body: "A public elementary school (OCDSB) in Old Ottawa South.", lat: 45.3932, lng: -75.6842 },
      { name: "Corpus Christi School", body: "A Catholic elementary school (OCSB) on Lyon Street South.", lat: 45.4015, lng: -75.6911, url: "https://cch.ocsb.ca/" },
      { name: "Immaculata High School", body: "A Catholic secondary school (OCSB) on Main Street in neighbouring Old Ottawa East.", lat: 45.4104, lng: -75.6801 },
      { name: "Lady Evelyn Alternative School", body: "An OCDSB alternative-program elementary school in neighbouring Old Ottawa East.", lat: 45.412, lng: -75.6783 },
      { name: "Glebe Montessori School", body: "A private Montessori school on Lyon Street South.", lat: 45.4035, lng: -75.6925, url: "https://www.glebemontessori.com/" },
      { name: "Carleton University", body: "A university campus on the Rideau River, just south-west of Old Ottawa South.", lat: 45.3859, lng: -75.695, url: "https://carleton.ca/" },
    ],
    shopping: [
      { name: "Bank Street in the Glebe", body: "The Glebe's main street &mdash; independent boutiques, bookshops, caf&eacute;s and restaurants between the Queensway and the canal.", lat: 45.4033, lng: -75.6885 },
      { name: "Lansdowne shops", body: "Shops and restaurants along March&eacute; Way beside TD Place, including a Whole Foods Market.", lat: 45.4003, lng: -75.6843 },
      { name: "Lansdowne Farmers' Market", body: "Ottawa Farmers' Market at Lansdowne &mdash; local farmers, bakers and makers, on a seasonal schedule.", lat: 45.4005, lng: -75.6831, url: "https://ottawafarmersmarket.ca/" },
      { name: "Metro (Bank Street)", body: "A full-size grocery store on Bank Street in the Glebe.", lat: 45.4034, lng: -75.6889 },
      { name: "Loblaws (Isabella Street)", body: "A large grocery store at the Glebe's north edge, by the Queensway.", lat: 45.4105, lng: -75.6858 },
      { name: "Bank Street in Old Ottawa South", body: "Old Ottawa South's own stretch of Bank Street, with caf&eacute;s, pubs, the Mayfair Theatre and everyday shops.", lat: 45.3922, lng: -75.6821 },
      { name: "Billings Bridge Shopping Centre", body: "An enclosed mall with a Walmart and everyday services just across the Rideau River, with a grocery store next door.", lat: 45.3858, lng: -75.6769 },
    ],
    dining: [
      { name: "The Rowan", body: "A neighbourhood restaurant and bar on Bank Street.", lat: 45.4002, lng: -75.6866, url: "https://therowan.ca/" },
      { name: "Irene's", body: "A long-running Glebe pub with live music.", lat: 45.4007, lng: -75.6869, url: "https://irenespub.ca/" },
      { name: "Erling's Variety", body: "A small restaurant in a former corner store on Strathcona Avenue.", lat: 45.4076, lng: -75.6905, url: "https://www.erlingsvariety.com/" },
      { name: "Ramen Isshin", body: "A ramen shop on Bank Street.", lat: 45.4036, lng: -75.6885, url: "https://www.ramenisshin.com/" },
      { name: "Glebe Central Pub", body: "A pub on Bank Street in the Glebe.", lat: 45.4034, lng: -75.6885, url: "https://www.glebecentralpub.com" },
      { name: "Wild Oat Bakery", body: "A bakery and caf&eacute; on Bank Street.", lat: 45.4025, lng: -75.6879, url: "https://wildoat.ca/" },
      { name: "Happy Goat Coffee (Glebe)", body: "An Ottawa coffee roaster's caf&eacute; on Bank Street.", lat: 45.404, lng: -75.6891, url: "https://www.happygoatcoffee.com/" },
      { name: "Little Victories Coffee", body: "An independent coffee shop on Bank Street.", lat: 45.4028, lng: -75.6881, url: "https://www.lvcoffee.ca/" },
      { name: "Craft Beer Market", body: "A large craft-beer hall and restaurant at Lansdowne.", lat: 45.3985, lng: -75.6853, url: "http://craftbeermarket.ca" },
      { name: "Local Public Eatery", body: "A casual restaurant and bar at Lansdowne.", lat: 45.3999, lng: -75.684 },
      { name: "Canal Ritz", body: "A restaurant right on the Rideau Canal, on Queen Elizabeth Driveway.", lat: 45.4041, lng: -75.6817, url: "http://www.canalritz.com/" },
      { name: "The Belmont", body: "A restaurant on Bank Street in Old Ottawa South.", lat: 45.3924, lng: -75.6819, url: "https://www.belmontottawa.com/" },
      { name: "House of TARG", body: "A pinball-and-arcade bar known for its homemade perogies.", lat: 45.3945, lng: -75.6834, url: "http://www.houseoftarg.com/" },
      { name: "Quinn's Ale House", body: "A pub on Bank Street in Old Ottawa South.", lat: 45.3947, lng: -75.6838 },
      { name: "Patty's Pub", body: "An Irish pub in Old Ottawa South.", lat: 45.3919, lng: -75.6817 },
      { name: "Bridgehead (Old Ottawa South)", body: "An Ottawa coffee house on Bank Street.", lat: 45.3922, lng: -75.6821, url: "https://www.bridgehead.ca" },
    ],
    attractions: [
      { name: "Rideau Canal & Skateway", body: "The UNESCO World Heritage canal borders both neighbourhoods; in winter, when conditions allow, the Skateway runs right past them.", lat: 45.3964, lng: -75.6846, url: "https://ncc-ccn.gc.ca/places/rideau-canal-skateway" },
      { name: "TD Place at Lansdowne", body: "Home of the REDBLACKS (CFL) and the 67's (OHL), with concerts and events through the year.", lat: 45.3984, lng: -75.6835, url: "https://www.tdplace.ca/" },
      { name: "Aberdeen Pavilion", body: "A restored 1898 exhibition hall at Lansdowne, a National Historic Site.", lat: 45.4001, lng: -75.6828 },
      { name: "Dow's Lake Pavilion", body: "Restaurants and seasonal boat rentals on Dow's Lake, beside the canal.", lat: 45.3963, lng: -75.7056 },
      { name: "Commissioners Park", body: "An NCC park on Dow's Lake, known for the Canadian Tulip Festival's tulip beds each May.", lat: 45.3967, lng: -75.7011, url: "https://ncc-ccn.gc.ca/places-to-visit/parks-paths/commissioners-park" },
      { name: "Mayfair Theatre", body: "An independent repertory cinema on Bank Street in Old Ottawa South.", lat: 45.3946, lng: -75.6838, url: "https://mayfairtheatre.ca/" },
      { name: "Brewer Park", body: "A large city park by Carleton University with an outdoor pool, an arena and sports fields.", lat: 45.387, lng: -75.689 },
      { name: "Glebe Community Centre", body: "Classes, programs and events run by the Glebe Neighbourhood Activities Group (GNAG).", lat: 45.4021, lng: -75.6915, url: "https://www.gnag.ca/" },
      { name: "Old Ottawa South Community Centre (The Firehall)", body: "Old Ottawa South's community centre, in the former fire hall on Sunnyside Avenue.", lat: 45.3947, lng: -75.6818 },
      { name: "Ottawa Public Library — Sunnyside Branch", body: "The local public library branch on Bank Street.", lat: 45.3955, lng: -75.6838 },
      { name: "Patterson's Creek Park", body: "A pond and park winding into the Glebe from the canal.", lat: 45.4077, lng: -75.6839 },
      { name: "Windsor Park", body: "A riverside park on the Rideau River in Old Ottawa South.", lat: 45.3944, lng: -75.676 },
    ],
    mlsPreview: {
      eyebrow: "HOMES FOR SALE",
      title: "Live Listings in The Glebe & Old Ottawa South",
      sub: "Real active listings in the Glebe and Old Ottawa South right now — filter by price, size, and property type to find your fit.",
      defaultArea: "Glebe & Old Ottawa South",
      defaultPropertyType: "any",
    },
    haiPrompts: [
      "What's it like to live in the Glebe?",
      "How do home prices in the Glebe and Old Ottawa South compare to the rest of Ottawa?",
    ],
    faqs: {
      eyebrow: "GOOD TO KNOW",
      title: "Common Questions",
      items: [
        { q: "What's the difference between the Glebe and Old Ottawa South?", a: "They sit on either side of the Rideau Canal, joined by the Bank Street bridge. The Glebe, on the downtown side, has the busier stretch of Bank Street and Lansdowne at its south end. Old Ottawa South, between the canal and the Rideau River, is quieter and more village-like, with its own stretch of Bank Street and Carleton University next door.", open: true },
        { q: "What kind of homes are there?", a: "Mostly older detached houses, semis and row houses, many from the first half of the 1900s, plus low-rise apartments and newer condos and townhomes at Lansdowne. Older homes can need updates to wiring, plumbing, insulation or foundations, so a thorough home inspection matters here." },
        { q: "What's the commute like to downtown?", a: "Short. Downtown is just north of the Queensway, so many residents walk or cycle, using the canal pathways, and OC Transpo buses run along Bank Street." },
        { q: "How do home prices compare to the rest of Ottawa?", a: `They are among the city's higher-priced neighbourhoods. Ask ${AGENT_NAME} for current comparable sales on any street, or use <a href="/search?area=Glebe%20%26%20Old%20Ottawa%20South">property search</a> to see what's active right now.` },
      ],
    },
    finalCta: {
      title: "Ready to See What's Available in the Glebe?",
      body: "Book a free consultation with Narges for a guided tour of the Glebe and Old Ottawa South, or ask HAI for current pricing trends in the area.",
      buttons: [
        { label: "Book a Free Consultation", href: "/consultation", style: "primary" },
        { label: "Back to Community Hub", href: "/resources/community-hub", style: "secondary" },
        { label: `Ask ${AGENT_NAME} a Question`, href: "/hai", style: "ghost" },
      ],
    },
  },
  "riverside-south": {
    slug: "riverside-south",
    label: "Riverside South & Findlay Creek",
    seoTitle: "Riverside South & Findlay Creek, Ottawa — Neighbourhood Guide & Homes for Sale",
    seoDescription: "Riverside South & Findlay Creek neighbourhood guide — schools, shopping, parks, the O-Train's Trillium Line and the airport, plus live MLS listings for the area.",
    accent: "#ffd60a",
    heroScene: "riversideSouthGrowth",
    heroEyebrow: "COMMUNITY HUB",
    heroTitle: "Riverside South & Findlay Creek — Growing South End",
    heroSub: "Newer family homes in Ottawa's south end, minutes from the airport, with the O-Train's Trillium Line now reaching Riverside South.",
    introHtml: `<p>Riverside South and Findlay Creek are two of Ottawa's newer south-end communities, on either side of the Ottawa airport. Riverside South runs along the east bank of the Rideau River, across from Barrhaven, and is linked to it by the Vimy Memorial Bridge. Findlay Creek sits a few kilometres east, off Bank Street. Both are mostly detached homes and townhouses built over the last 25 years, with new phases still going up.</p>
    <p>O-Train Line 2 (the Trillium Line) now runs south to Limebank station in Riverside South, with Bowesville and Leitrim stations on the way. Explore the neighbourhoods, schools, and everyday amenities below, or jump straight to real homes for sale in the area.</p>`,
    mapCenter: [45.295, -75.645],
    mapZoom: 12,
    neighbourhoods: [
      { name: "Riverside South", body: "The larger of the two &mdash; family streets along the Rideau River, with schools, parks and plazas around Spratt Road, Limebank Road and Earl Armstrong Road.", lat: 45.2821, lng: -75.6858 },
      { name: "Gloucester Glen", body: "An established pocket at Riverside South's north end, near River Road.", lat: 45.2946, lng: -75.6953 },
      { name: "Honey Gables", body: "A riverside pocket of larger lots off River Road.", lat: 45.2814, lng: -75.6945 },
      { name: "Summerhill Village", body: "A newer community in Riverside South's south end.", lat: 45.2672, lng: -75.6951 },
      { name: "Findlay Creek", body: "A newer community east of the airport off Bank Street, with its own plaza, schools and a boardwalk along the creek.", lat: 45.3138, lng: -75.6073 },
      { name: "Pathways at Findlay Creek", body: "Findlay Creek's newest phase, at its south-east end.", lat: 45.3076, lng: -75.5955 },
      { name: "Leitrim", body: "The historic crossroads just north of Findlay Creek, on Leitrim Road.", lat: 45.331, lng: -75.5998 },
      { name: "Blossom Park", body: "An established neighbourhood north of Findlay Creek; the MLS files it in the same district as Findlay Creek.", lat: 45.3485, lng: -75.6282 },
    ],
    schools: [
      { name: "St. Francis Xavier Catholic High School", body: "A Catholic secondary school (OCSB) on Spratt Road.", lat: 45.2911, lng: -75.6686, url: "https://fxh.ocsb.ca/" },
      { name: "Riverside South Secondary School", body: "A public secondary school (OCDSB) on Earl Armstrong Road.", lat: 45.2713, lng: -75.6867 },
      { name: "Steve MacLean Public School", body: "A public elementary school (OCDSB) on Spratt Road.", lat: 45.2813, lng: -75.6851 },
      { name: "St. Jerome School", body: "A Catholic elementary school (OCSB) on Spratt Road.", lat: 45.2766, lng: -75.6898 },
      { name: "St. Gianna School", body: "A Catholic elementary school (OCSB) in south Riverside South.", lat: 45.2595, lng: -75.6923 },
      { name: "École élémentaire catholique Bernard-Grandmaître", body: "A French-language Catholic elementary school (CECCE) on Spratt Road.", lat: 45.285, lng: -75.6828 },
      { name: "École élémentaire catholique Jonathan-Pitre", body: "A French-language Catholic elementary school (CECCE) on Ralph Hennessy Avenue.", lat: 45.2711, lng: -75.6792 },
      { name: "École élémentaire publique Michel-Dupuis", body: "A French-language public elementary school (CEPEO) on Brian Good Avenue.", lat: 45.2677, lng: -75.6935 },
      { name: "Vimy Ridge Public School", body: "A public elementary school (OCDSB) in Findlay Creek.", lat: 45.3166, lng: -75.602, url: "https://vimyridgeps.ocdsb.ca/" },
      { name: "Mino Mikan Elementary School", body: "A public elementary school (OCDSB) in Findlay Creek.", lat: 45.3106, lng: -75.5946, url: "https://minomikanes.ocdsb.ca/" },
      { name: "St. Veronica School", body: "A Catholic elementary school (OCSB) in Findlay Creek.", lat: 45.3172, lng: -75.604 },
    ],
    shopping: [
      { name: "Armstrong Plaza", body: "Riverside South's main plaza at Earl Armstrong and Limebank, with everyday shops, caf&eacute;s and restaurants.", lat: 45.281, lng: -75.6688 },
      { name: "Your Independent Grocer (River Road)", body: "A grocery store on River Road at Earl Armstrong Road.", lat: 45.2706, lng: -75.6974 },
      { name: "Cowan's Grove Plaza", body: "Findlay Creek's plaza on Shuttleworth Drive, with caf&eacute;s and restaurants.", lat: 45.3185, lng: -75.5917 },
      { name: "FreshCo (Findlay Creek)", body: "A grocery store on Bank Street in Findlay Creek.", lat: 45.3191, lng: -75.5958 },
      { name: "South Keys Shopping Centre", body: "A large outdoor shopping centre with a cinema, a short drive north.", lat: 45.3556, lng: -75.6539 },
    ],
    dining: [
      { name: "Canton Restaurant", body: "A Chinese restaurant on Limebank Road.", lat: 45.2872, lng: -75.6725 },
      { name: "Host India", body: "An Indian restaurant on Limebank Road.", lat: 45.2872, lng: -75.6726 },
      { name: "Broadway Bar & Grill", body: "A bar and grill on Earl Armstrong Road.", lat: 45.2699, lng: -75.6957 },
      { name: "Punjabi Canteen", body: "An Indian restaurant on Earl Armstrong Road.", lat: 45.27, lng: -75.6959 },
      { name: "Anni's Café", body: "A neighbourhood caf&eacute; on Spratt Road.", lat: 45.288, lng: -75.6728 },
      { name: "Hunter's Public House", body: "A pub on Bank Street in Findlay Creek.", lat: 45.3184, lng: -75.5952, url: "https://hunterspublichouse.ca/" },
      { name: "Crust & Crate", body: "A pizza restaurant at Cowan's Grove in Findlay Creek.", lat: 45.3179, lng: -75.5917 },
    ],
    attractions: [
      { name: "Limebank O-Train Station", body: "The southern end of O-Train Line 2 (the Trillium Line), on Limebank Road.", lat: 45.2775, lng: -75.6665 },
      { name: "Leitrim O-Train Station", body: "The Line 2 station closest to Findlay Creek.", lat: 45.3142, lng: -75.6321 },
      { name: "Ottawa Macdonald-Cartier International Airport", body: "Ottawa's airport sits between the two communities; O-Train Line 4 links it to the Trillium Line.", lat: 45.322, lng: -75.6673, url: "https://yow.ca" },
      { name: "Hard Rock Hotel & Casino Ottawa", body: "Casino, hotel, restaurants and concerts, with harness racing at the Rideau Carleton Raceway next door.", lat: 45.2946, lng: -75.6056, url: "https://casino.hardrock.com/ottawa" },
      { name: "Vimy Memorial Bridge", body: "The bridge over the Rideau River linking Riverside South and Barrhaven.", lat: 45.2699, lng: -75.7025 },
      { name: "Claudette Cain Park", body: "A large park on River Road along the Rideau River.", lat: 45.2729, lng: -75.6992 },
      { name: "Rideauview Community Centre", body: "Riverside South's community centre on Shoreline Drive.", lat: 45.2774, lng: -75.6875 },
    ],
    mlsPreview: {
      eyebrow: "HOMES FOR SALE",
      title: "Live Listings in Riverside South & Findlay Creek",
      sub: "Real active listings in Riverside South and Findlay Creek right now. The MLS files Findlay Creek with Blossom Park and Kemp Park, so a few of those homes appear here too.",
      defaultArea: "Riverside South & Findlay Creek",
      defaultPropertyType: "any",
    },
    haiPrompts: [
      "What's it like to live in Riverside South?",
      "How do home prices in Riverside South and Findlay Creek compare to the rest of Ottawa?",
    ],
    faqs: {
      eyebrow: "GOOD TO KNOW",
      title: "Common Questions",
      items: [
        { q: "What's the difference between Riverside South and Findlay Creek?", a: "Riverside South is the larger community, along the Rideau River across from Barrhaven, with the Trillium Line's Limebank station. Findlay Creek is smaller and sits a few kilometres east of the airport, off Bank Street. Both are mostly newer detached homes and townhouses.", open: true },
        { q: "Is there rapid transit?", a: "Yes. O-Train Line 2 (the Trillium Line) runs south to Limebank station in Riverside South, with Bowesville and Leitrim stations on the way; Leitrim is the closest to Findlay Creek. Line 4 connects the Trillium Line to the airport." },
        { q: "Is the airport noisy?", a: "Some streets sit closer to the flight paths than others. Check where a home sits relative to the runways and visit at different times of day before you decide; Narges can help you compare specific streets." },
        { q: "How do home prices compare to the rest of Ottawa?", a: `Ask ${AGENT_NAME} for current comparable sales in Riverside South or Findlay Creek, or use <a href="/search?area=Riverside%20South%20%26%20Findlay%20Creek">property search</a> to see what's active right now.` },
      ],
    },
    finalCta: {
      title: "Ready to See What's Available in Riverside South?",
      body: "Book a free consultation with Narges for a guided tour of Riverside South and Findlay Creek, or ask HAI for current pricing trends in the area.",
      buttons: [
        { label: "Book a Free Consultation", href: "/consultation", style: "primary" },
        { label: "Back to Community Hub", href: "/resources/community-hub", style: "secondary" },
        { label: `Ask ${AGENT_NAME} a Question`, href: "/hai", style: "ghost" },
      ],
    },
  },
  stittsville: {
    slug: "stittsville",
    label: "Stittsville",
    seoTitle: "Stittsville, Ottawa — Neighbourhood Guide & Homes for Sale",
    seoDescription: "Stittsville neighbourhood guide — Main Street, the Trans Canada Trail, schools, shopping and every sub-area from Fairwinds to Potter's Key, plus live MLS listings for the area.",
    accent: "#ff375f",
    heroScene: "stittsvilleMainStreet",
    heroEyebrow: "COMMUNITY HUB",
    heroTitle: "Stittsville — Small-Town Main Street",
    heroSub: "A village main street, the Trans Canada Trail and newer family subdivisions on Ottawa's west edge, next to Kanata.",
    introHtml: `<p>Stittsville began as a village in Goulbourn Township and became part of the City of Ottawa in 2001. Stittsville Main Street is still its heart, with the Trans Canada Trail crossing it on the old railway line, while newer subdivisions such as Fairwinds, Jackson Trails, Fernbank Crossing and Blackstone have grown along Hazeldean Road and Fernbank Road toward Kanata.</p>
    <p>Most homes are detached houses and townhouses, from the village's older streets to new construction. Explore the neighbourhoods, schools, and everyday amenities below, or jump straight to real homes for sale in the area.</p>`,
    mapCenter: [45.268, -75.912],
    mapZoom: 13,
    neighbourhoods: [
      { name: "Stittsville Village", body: "The original village around Main Street and Abbott Street &mdash; older homes, mature lots, and the main street's shops and restaurants.", lat: 45.2585, lng: -75.9206 },
      { name: "Amberwood Village", body: "A community built around the Amberwood Village golf course.", lat: 45.2737, lng: -75.9227 },
      { name: "Jackson Trails", body: "A family subdivision north of the village, near Hazeldean Road.", lat: 45.2727, lng: -75.932 },
      { name: "Potter's Key", body: "A neighbourhood on Stittsville's west side, near Carp Road and Hazeldean Road.", lat: 45.2717, lng: -75.9394 },
      { name: "Fringewood", body: "An established pocket off Hazeldean Road with its own community centre and park.", lat: 45.2774, lng: -75.9117 },
      { name: "Fairwinds", body: "A newer subdivision at Hazeldean Road and Huntmar Drive, beside the Fairwinds shopping area.", lat: 45.2853, lng: -75.9116 },
      { name: "Fernbank Crossing", body: "A newer community off Fernbank Road, on the Kanata side of Stittsville.", lat: 45.2707, lng: -75.8879 },
      { name: "Blackstone", body: "A newer master-planned community between Stittsville and Kanata South.", lat: 45.2767, lng: -75.8833 },
    ],
    schools: [
      { name: "Sacred Heart High School", body: "A Catholic secondary school (OCSB) on Abbott Street East.", lat: 45.2636, lng: -75.9102, url: "https://shh.ocsb.ca/" },
      { name: "École secondaire catholique Paul-Desmarais", body: "A French-language Catholic secondary school (CECCE) on Abbott Street East.", lat: 45.2749, lng: -75.8983 },
      { name: "Goulbourn Middle School", body: "A public middle school (OCDSB) on Huntley Road, south of the village.", lat: 45.2296, lng: -75.9021 },
      { name: "Stittsville Public School", body: "A public elementary school (OCDSB) on Granite Ridge Drive.", lat: 45.2711, lng: -75.9086 },
      { name: "Westwind Public School", body: "A public elementary school (OCDSB) on Hartsmere Drive.", lat: 45.2469, lng: -75.9072 },
      { name: "A. Lorne Cassidy Elementary School", body: "A public elementary school (OCDSB) on Hobin Street.", lat: 45.2627, lng: -75.9333 },
      { name: "Shingwàkons Public School", body: "A public elementary school (OCDSB) on Cope Drive.", lat: 45.2717, lng: -75.88, url: "https://shingwakonsps.ocdsb.ca" },
      { name: "Holy Spirit School", body: "A Catholic elementary school (OCSB) on Stittsville Main Street.", lat: 45.2641, lng: -75.9261, url: "https://spi.ocsb.ca/" },
      { name: "St. Stephen School", body: "A Catholic elementary school (OCSB) on Stittsville Main Street.", lat: 45.2749, lng: -75.9311, url: "https://ste.ocsb.ca/" },
      { name: "Guardian Angels School", body: "A Catholic elementary school (OCSB) on Baywood Drive.", lat: 45.2487, lng: -75.9064 },
      { name: "St. Bernadette Catholic Elementary School", body: "A Catholic elementary school (OCSB) in Fernbank Crossing.", lat: 45.2699, lng: -75.8855 },
      { name: "École élémentaire catholique Jean-Paul II", body: "A French-language Catholic elementary school (CECCE) on Abbott Street East.", lat: 45.2705, lng: -75.9035 },
    ],
    shopping: [
      { name: "Stittsville Main Street", body: "The village main street &mdash; independent shops, caf&eacute;s, restaurants and services.", lat: 45.2586, lng: -75.9201 },
      { name: "Crossing Bridge", body: "A shopping plaza at Main Street and Hazeldean Road.", lat: 45.2684, lng: -75.9314 },
      { name: "Your Independent Grocer (Main Street)", body: "A grocery store on Stittsville Main Street near Hazeldean Road.", lat: 45.269, lng: -75.9285 },
      { name: "The Shoppes at Fairwinds", body: "A large retail area at Hazeldean Road and Huntmar Drive, with a Food Basics, restaurants and big-box stores.", lat: 45.2853, lng: -75.9116 },
      { name: "Farm Boy (Hazeldean Road)", body: "A grocery store at the west end of Hazeldean Road.", lat: 45.2662, lng: -75.9415 },
      { name: "No Frills (Iber Road)", body: "A grocery store on Iber Road.", lat: 45.2808, lng: -75.9127 },
      { name: "Tanger Outlets Ottawa", body: "An outlet mall a few minutes north, at Highway 417 and Palladium Drive.", lat: 45.2981, lng: -75.9377, url: "https://www.tanger.com/ottawa" },
    ],
    dining: [
      { name: "The Jack Ketch", body: "A gastropub on Stittsville Main Street.", lat: 45.2574, lng: -75.9199, url: "https://www.thejackketch.com/" },
      { name: "Ritual on Main", body: "A caf&eacute; on Stittsville Main Street.", lat: 45.2583, lng: -75.9209 },
      { name: "Brews and Blues", body: "A caf&eacute; on Stittsville Main Street.", lat: 45.258, lng: -75.9203 },
      { name: "Main St. Pub", body: "A pub on Stittsville Main Street.", lat: 45.2617, lng: -75.9254 },
      { name: "Napoli's Café", body: "An Italian restaurant on Stittsville Main Street.", lat: 45.266, lng: -75.9303 },
      { name: "Hurley's Grill", body: "A bar and grill on Stittsville Main Street.", lat: 45.2672, lng: -75.9287, url: "https://www.hurleysgrill.com/" },
      { name: "Pocopazzo", body: "An Italian restaurant on Hazeldean Road.", lat: 45.2729, lng: -75.9322, url: "https://www.pocopazzo.com/" },
      { name: "The Glen", body: "A pub on Hazeldean Road.", lat: 45.2732, lng: -75.931, url: "https://theglen.ca/" },
      { name: "The Barley Mow", body: "A pub on Carp Road in Potter's Key.", lat: 45.2682, lng: -75.9404, url: "https://barleymow.com" },
      { name: "The Keg (Kanata-Stittsville)", body: "A steakhouse on Huntmar Drive.", lat: 45.2832, lng: -75.9127, url: "https://thekeg.com/en/locations/kanata-stittsville" },
      { name: "Cabotto's", body: "An Italian restaurant on Hazeldean Road.", lat: 45.2799, lng: -75.9165, url: "http://cabottos.com/" },
      { name: "Amberwood Lounge & Eatery", body: "A restaurant and lounge at the Amberwood Village golf club.", lat: 45.2713, lng: -75.9223, url: "https://aleottawa.ca/" },
      { name: "September Coffee", body: "A coffee shop on Iber Road.", lat: 45.2743, lng: -75.9021, url: "http://September.coffee" },
    ],
    attractions: [
      { name: "Trans Canada Trail", body: "A multi-use trail on the old railway line, crossing Main Street and running east toward Kanata and west toward Carleton Place.", lat: 45.2659, lng: -75.9087 },
      { name: "Village Square Park", body: "A small park on Main Street at the heart of the village.", lat: 45.2586, lng: -75.9201 },
      { name: "Goulbourn Recreation Complex", body: "A city recreation complex on Shea Road with a pool, arenas and a fitness centre.", lat: 45.2631, lng: -75.9079 },
      { name: "Johnny Leroux Stittsville Community Arena", body: "The village's community arena, just off Main Street.", lat: 45.2607, lng: -75.9267 },
      { name: "Amberwood Village Golf and Country Club", body: "A local golf course in Amberwood Village.", lat: 45.2694, lng: -75.9208 },
      { name: "Ottawa Public Library — Stittsville Branch", body: "The local public library branch on Stittsville Main Street.", lat: 45.2542, lng: -75.915 },
      { name: "Goulbourn Museum", body: "A local-history museum of the former Goulbourn Township, on Huntley Road.", lat: 45.2345, lng: -75.9057, url: "https://goulbournmuseum.ca/" },
    ],
    mlsPreview: {
      eyebrow: "HOMES FOR SALE",
      title: "Live Listings in Stittsville",
      sub: "Real active listings in Stittsville right now — filter by price, size, and property type to find your fit.",
      defaultArea: "Stittsville",
      defaultPropertyType: "any",
    },
    haiPrompts: [
      "What's it like to live in Stittsville?",
      "How do home prices in Stittsville compare to Kanata?",
    ],
    faqs: {
      eyebrow: "GOOD TO KNOW",
      title: "Common Questions",
      items: [
        { q: "Is Stittsville part of Ottawa?", a: "Yes. It was a village in Goulbourn Township and became part of the City of Ottawa at amalgamation in 2001. It keeps a small-town feel around its Main Street.", open: true },
        { q: "Stittsville or Kanata?", a: "They are next-door neighbours. Kanata is larger, with the Kanata North tech park and more shopping; Stittsville is smaller and quieter, with a village main street and newer subdivisions. The MLS lists them as separate districts, so searches and price comparisons treat them separately." },
        { q: "What's the commute like to downtown Ottawa?", a: "Highway 417 is a few minutes north and OC Transpo buses connect the area to Kanata and downtown. It is one of the longer drives into downtown, so test the actual trip at rush hour before deciding." },
        { q: "How do home prices compare to the rest of Ottawa?", a: `Ask ${AGENT_NAME} for current comparable sales in any part of Stittsville, or use <a href="/search?area=Stittsville">property search</a> to see what's active right now.` },
      ],
    },
    finalCta: {
      title: "Ready to See What's Available in Stittsville?",
      body: "Book a free consultation with Narges for a guided tour of Stittsville's neighbourhoods, or ask HAI for current pricing trends in the area.",
      buttons: [
        { label: "Book a Free Consultation", href: "/consultation", style: "primary" },
        { label: "Back to Community Hub", href: "/resources/community-hub", style: "secondary" },
        { label: `Ask ${AGENT_NAME} a Question`, href: "/hai", style: "ghost" },
      ],
    },
  },
  // COMMUNITY-3PAGES:END pages
'''
ANCHOR_PAGES = "  },\n};\n\nfunction communityMlsComingSoonHtml(page) {"
HUNKS.append(("pages", ANCHOR_PAGES, "  },\n" + PAGES + "};\n\nfunction communityMlsComingSoonHtml(page) {"))

# ---------------------------------------------------------------------------------------------------------------------
# 2. Hero scenes (same art as the tiles' mosaic graphics, at hero scale) + CSS
# ---------------------------------------------------------------------------------------------------------------------
LEDGER = '''    <g class="rd-ledger" stroke="#ffffff" stroke-opacity="0.05" stroke-width="1">
      <line x1="0" y1="70" x2="2000" y2="70"/>
      <line x1="0" y1="140" x2="2000" y2="140"/>
      <line x1="0" y1="210" x2="2000" y2="210"/>
      <line x1="0" y1="280" x2="2000" y2="280"/>
      <line x1="0" y1="350" x2="2000" y2="350"/>
    </g>
'''
DOTS = '''    <g class="rd-dots">
      <circle cx="1450" cy="90" r="5" class="d1" style="fill:${accent}"/>
      <circle cx="1920" cy="180" r="5" class="d3" style="fill:${accent}"/>
      <circle cx="1450" cy="350" r="5" class="d5" style="fill:${accent}"/>
    </g>
'''
SCENES = ('''  // COMMUNITY-3PAGES:BEGIN scenes
  // The Glebe & Old Ottawa South / Riverside South & Findlay Creek / Stittsville (2026-12-10): the tile's own mosaic art
  // at hero scale, like Kanata and Barrhaven above.
  glebeCanal: (accent) => `
''' + LEDGER + '''    <g transform="translate(1400,60) scale(2.9)">
      <path class="rd-glebe-line" d="M4 44 L24 44 Q70 10 116 44 L136 44"/>
      <line class="rd-glebe-line" x1="24" y1="44" x2="24" y2="60"/>
      <line class="rd-glebe-line" x1="116" y1="44" x2="116" y2="60"/>
      <path class="rd-glebe-arch" d="M30 60 Q70 22 110 60"/>
      <path class="rd-glebe-house" d="M6 30 L16 20 L26 30 L26 44 L6 44 Z"/>
      <path class="rd-glebe-house" d="M114 30 L124 20 L134 30 L134 44 L114 44 Z"/>
      <rect class="rd-glebe-window" x="13" y="33" width="6" height="6"/>
      <rect class="rd-glebe-window" x="121" y="33" width="6" height="6"/>
      <rect class="rd-glebe-ice" x="4" y="60" width="132" height="22" rx="3"/>
      <path class="rd-glebe-ice-line" d="M12 72 Q40 69 70 72 T128 72"/>
      <g class="rd-glebe-skater rd-glebe-skater-a">
        <circle cx="0" cy="-10" r="2.4" style="fill:${accent}"/>
        <path d="M0 -7.5 L0 -1 M0 -1 L-3 4 M0 -1 L3 4 M-3.5 -5 L3.5 -4" style="stroke:${accent}"/>
      </g>
      <g class="rd-glebe-skater rd-glebe-skater-b">
        <circle cx="0" cy="-10" r="2.4" style="fill:${accent}"/>
        <path d="M0 -7.5 L0 -1 M0 -1 L-3 4 M0 -1 L3 4 M-3.5 -5 L3.5 -4" style="stroke:${accent}"/>
      </g>
    </g>
''' + DOTS + '''  `,
  riversideSouthGrowth: (accent) => `
''' + LEDGER + '''    <g transform="translate(1400,60) scale(2.9)">
      <line class="rd-rsouth-ground" x1="4" y1="80" x2="136" y2="80"/>
      <path class="rd-rsouth-house" d="M10 80 L10 56 L24 44 L38 56 L38 80"/>
      <rect class="rd-rsouth-door" x="20" y="66" width="8" height="14"/>
      <path class="rd-rsouth-house" d="M46 80 L46 56 L60 44 L74 56 L74 80"/>
      <rect class="rd-rsouth-door" x="56" y="66" width="8" height="14"/>
      <path class="rd-rsouth-house rd-rsouth-house-new" d="M82 80 L82 56 L96 44 L110 56 L110 80"/>
      <path class="rd-rsouth-frame" d="M118 80 L118 58 L130 48 L136 53"/>
      <path class="rd-rsouth-frame" d="M118 70 L136 70 M118 62 L134 62"/>
      <path class="rd-rsouth-trail" d="M8 22 Q50 10 92 20 T136 14" style="stroke:${accent}"/>
      <g class="rd-rsouth-plane">
        <path d="M0 0 L14 0 L18 -2 L14 -4 L8 -4 L4 -8 L1 -8 L3 -4 L0 -4 Z" style="fill:${accent}"/>
        <path d="M5 0 L2 4 L5 4 L9 0 Z" style="fill:${accent}"/>
      </g>
    </g>
''' + DOTS + '''  `,
  stittsvilleMainStreet: (accent) => `
''' + LEDGER + '''    <g transform="translate(1400,60) scale(2.9)">
      <path class="rd-stitts-shop" d="M8 64 L8 36 L34 36 L34 64"/>
      <path class="rd-stitts-awning" d="M6 40 L36 40 L34 46 L8 46 Z" style="fill:${accent}"/>
      <rect class="rd-stitts-window" x="13" y="50" width="16" height="10"/>
      <path class="rd-stitts-shop" d="M40 64 L40 30 L52 22 L64 30 L64 64"/>
      <rect class="rd-stitts-window" x="48" y="42" width="8" height="8"/>
      <rect class="rd-stitts-window" x="48" y="54" width="8" height="10"/>
      <path class="rd-stitts-shop" d="M70 64 L70 36 L96 36 L96 64"/>
      <path class="rd-stitts-awning" d="M68 40 L98 40 L96 46 L70 46 Z" style="fill:${accent}"/>
      <rect class="rd-stitts-window" x="75" y="50" width="16" height="10"/>
      <path class="rd-stitts-tree" d="M118 64 L118 48 M118 48 Q106 46 110 36 Q112 26 118 24 Q124 26 126 36 Q130 46 118 48"/>
      <line class="rd-stitts-road" x1="4" y1="66" x2="136" y2="66"/>
      <path class="rd-stitts-trail" d="M4 82 Q40 76 70 82 T136 82"/>
      <g class="rd-stitts-bike">
        <circle cx="0" cy="0" r="5" style="stroke:${accent}"/>
        <circle cx="16" cy="0" r="5" style="stroke:${accent}"/>
        <path d="M0 0 L6 -8 L13 -8 L16 0 M6 -8 L9 0 M8 -8 L7 -12 L10 -12" style="stroke:${accent}"/>
        <circle cx="7" cy="-15" r="2" style="fill:${accent}"/>
      </g>
    </g>
''' + DOTS + '''  `,
  // COMMUNITY-3PAGES:END scenes
''')
ANCHOR_SCENES = "  kanataTechCorridor: (accent) => `\n    <g class=\"rd-ledger\""
HUNKS.append(("scenes", ANCHOR_SCENES, SCENES + ANCHOR_SCENES))

# CSS lives inside the detail page's template literal: no backticks, no dollar-brace, no backslashes.
CSS = '''  /* COMMUNITY-3PAGES:BEGIN css */
  .rd-glebe-line { fill:none; stroke:#f5f5f7; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; opacity:0.85; }
  .rd-glebe-arch { fill:none; stroke:#f5f5f7; stroke-width:1.4; stroke-linecap:round; opacity:0.5; }
  .rd-glebe-house { fill:none; stroke:#f5f5f7; stroke-width:1.6; stroke-linejoin:round; opacity:0.7; }
  .rd-glebe-window { fill:#f5f5f7; opacity:0.3; }
  .rd-glebe-ice { fill:#4a90c4; opacity:0.18; }
  .rd-glebe-ice-line { fill:none; stroke:#f5f5f7; stroke-width:1; stroke-linecap:round; opacity:0.25; }
  .rd-glebe-skater path { fill:none; stroke-width:1.6; stroke-linecap:round; stroke-linejoin:round; }
  .rd-glebe-skater-a { animation:rdGlebeGlide 7s ease-in-out infinite; }
  .rd-glebe-skater-b { animation:rdGlebeGlide 7s ease-in-out infinite reverse; animation-delay:-3.5s; }
  @keyframes rdGlebeGlide {
    0%   { transform:translate(18px, 74px); }
    50%  { transform:translate(122px, 72px); }
    100% { transform:translate(18px, 74px); }
  }
  .rd-rsouth-ground { stroke:#f5f5f7; stroke-width:2; stroke-linecap:round; opacity:0.7; }
  .rd-rsouth-house { fill:none; stroke:#f5f5f7; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; opacity:0.85; }
  .rd-rsouth-house-new { stroke-dasharray:4 3; opacity:0.6; }
  .rd-rsouth-door { fill:#f5f5f7; opacity:0.3; }
  .rd-rsouth-frame { fill:none; stroke:#f5f5f7; stroke-width:1.4; stroke-linecap:round; opacity:0.45; }
  .rd-rsouth-trail { fill:none; stroke-width:1.2; stroke-dasharray:3 4; opacity:0.45; }
  .rd-rsouth-plane { animation:rdRsouthClimb 8s linear infinite; }
  @keyframes rdRsouthClimb {
    0%   { transform:translate(-20px, 30px) rotate(-8deg); opacity:0; }
    10%  { opacity:1; }
    90%  { opacity:1; }
    100% { transform:translate(140px, 6px) rotate(-8deg); opacity:0; }
  }
  .rd-stitts-shop { fill:none; stroke:#f5f5f7; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; opacity:0.85; }
  .rd-stitts-awning { opacity:0.8; }
  .rd-stitts-window { fill:#f5f5f7; opacity:0.3; }
  .rd-stitts-tree { fill:none; stroke:#4a9b7a; stroke-width:1.6; stroke-linecap:round; stroke-linejoin:round; opacity:0.8; }
  .rd-stitts-road { stroke:#f5f5f7; stroke-width:2; stroke-linecap:round; opacity:0.7; }
  .rd-stitts-trail { fill:none; stroke:#f5f5f7; stroke-width:1.2; stroke-dasharray:2 4; stroke-linecap:round; opacity:0.4; }
  .rd-stitts-bike circle { fill:none; stroke-width:1.6; }
  .rd-stitts-bike path { fill:none; stroke-width:1.6; stroke-linecap:round; stroke-linejoin:round; }
  .rd-stitts-bike { animation:rdStittsRide 7s linear infinite; }
  @keyframes rdStittsRide {
    0%   { transform:translate(-24px, 77px); }
    100% { transform:translate(150px, 77px); }
  }
  @media (prefers-reduced-motion: reduce) {
    .rd-glebe-skater-a, .rd-glebe-skater-b, .rd-rsouth-plane, .rd-stitts-bike { animation:none !important; }
    .rd-glebe-skater-a { transform:translate(40px, 74px); }
    .rd-glebe-skater-b { transform:translate(100px, 72px); }
    .rd-rsouth-plane { transform:translate(60px, 16px) rotate(-8deg); }
    .rd-stitts-bike { transform:translate(56px, 77px); }
  }
  /* COMMUNITY-3PAGES:END css */
'''
ANCHOR_CSS = "  .rd-kanata-pulse-halo { opacity:0.35; }\n"
HUNKS.append(("css", ANCHOR_CSS, ANCHOR_CSS + CSS))

# ---------------------------------------------------------------------------------------------------------------------
# 3. Ottawa Guide tiles get their Learn More link
# ---------------------------------------------------------------------------------------------------------------------
for name, old_tail, slug in [
    ("guide-glebe", "among the city's priciest neighbourhoods, and older homes may need updating.\" }", "glebe"),
    ("guide-rsouth", "amenities are still catching up with growth in some pockets.\" }", "riverside-south"),
    ("guide-stitts", "<strong>Watch for:</strong> a longer drive to downtown.\" }", "stittsville"),
]:
    new_tail = old_tail[:-2] + ", detailUrl: \"/resources/community-hub/%s\" /* COMMUNITY-3PAGES */ }" % slug
    HUNKS.append((name, old_tail, new_tail))

# ---------------------------------------------------------------------------------------------------------------------
# 4. Community Hub tab tiles (hubOnly: the homepage keeps its eight)
# ---------------------------------------------------------------------------------------------------------------------
GATINEAU_TILE = '    { icon: "pin", color: "#64d2ff", graphic: "gatineauCrossBorder", title: "Gatineau — Cross-Border Value",'
HUB_TILES = '''    // COMMUNITY-3PAGES:BEGIN hub-tiles (hubOnly: shown on the Community Hub tab, not on the homepage mosaic)
    { icon: "star", color: "#30d158", graphic: "glebeCanal", title: "The Glebe & Old Ottawa South — Canal-Side Character", body: "Character homes on tree-lined streets between the Rideau Canal and the Rideau River, with Bank Street and Lansdowne on the doorstep.", detailUrl: "/resources/community-hub/glebe", hubOnly: true },
    { icon: "roof", color: "#ffd60a", graphic: "riversideSouthGrowth", title: "Riverside South & Findlay Creek — Growing South End", body: "Newer family homes south of the airport, with the O-Train's Trillium Line now reaching Riverside South.", detailUrl: "/resources/community-hub/riverside-south", hubOnly: true },
    { icon: "dining", color: "#ff375f", graphic: "stittsvilleMainStreet", title: "Stittsville — Small-Town Main Street", body: "A village main street, the Trans Canada Trail and newer family subdivisions on Ottawa's west edge, next to Kanata.", detailUrl: "/resources/community-hub/stittsville", hubOnly: true },
    // COMMUNITY-3PAGES:END hub-tiles
'''
HUNKS.append(("hub-tiles", GATINEAU_TILE, HUB_TILES + GATINEAU_TILE))

HUNKS.append(("home-filter",
    "  const homepageMosaicHtml = COMMUNITY_HUB_CONTENT.mosaic.map(",
    "  const homepageMosaicHtml = COMMUNITY_HUB_CONTENT.mosaic.filter((m) => !m.hubOnly /* COMMUNITY-3PAGES */).map("))

# ---------------------------------------------------------------------------------------------------------------------
# 5. Search areas
# ---------------------------------------------------------------------------------------------------------------------
ORLEANS_DEF = "  { re: /^orleans$/i, name: \"Orleans\","
AREA_DEFS = '''  // COMMUNITY-3PAGES:BEGIN area-defs (2026-12-10, measured from the live feed: Glebe 4401/4402, Old Ottawa South 4403,
  // Old Ottawa South/Rideau Gardens 4404; Riverside South 2602/2603, Blossom Park/Kemp Park/Findlay Creek 2605)
  { re: /^glebe & old ottawa south$/i, name: "The Glebe & Old Ottawa South", test: (l) => /^440[1-4]\\b/.test(l.mlsArea || ""), box: { north: 45.425, south: 45.375, west: -75.72, east: -75.66 } },
  { re: /^riverside south & findlay creek$/i, name: "Riverside South & Findlay Creek", test: (l) => /^(2602|2603|2605)\\b/.test(l.mlsArea || ""), box: { north: 45.365, south: 45.245, west: -75.72, east: -75.57 } },
  // COMMUNITY-3PAGES:END area-defs
'''
HUNKS.append(("area-defs", ORLEANS_DEF, AREA_DEFS + ORLEANS_DEF))

HUNKS.append(("search-areas",
    '  { label: "Manotick", value: "Manotick" },\n  { label: "Gatineau", value: "Gatineau" },\n];',
    '  { label: "Manotick", value: "Manotick" },\n'
    '  { label: "The Glebe & Old Ottawa South", value: "Glebe & Old Ottawa South" }, // COMMUNITY-3PAGES\n'
    '  { label: "Riverside South & Findlay Creek", value: "Riverside South & Findlay Creek" }, // COMMUNITY-3PAGES\n'
    '  { label: "Gatineau", value: "Gatineau" },\n];'))

# ---------------------------------------------------------------------------------------------------------------------
# 6. Google Ads landing pages (same list the other community pages are in)
# ---------------------------------------------------------------------------------------------------------------------
HUNKS.append(("ads-landing",
    '  "/resources/community-hub/gatineau": "Gatineau Community Guide",\n};',
    '  "/resources/community-hub/gatineau": "Gatineau Community Guide",\n'
    '  "/resources/community-hub/glebe": "Glebe & Old Ottawa South Community Guide", // COMMUNITY-3PAGES\n'
    '  "/resources/community-hub/riverside-south": "Riverside South & Findlay Creek Community Guide", // COMMUNITY-3PAGES\n'
    '  "/resources/community-hub/stittsville": "Stittsville Community Guide", // COMMUNITY-3PAGES\n};'))
HUNKS.append(("ads-enum",
    '"/resources/community-hub/manotick", "/resources/community-hub/gatineau"],',
    '"/resources/community-hub/manotick", "/resources/community-hub/gatineau", "/resources/community-hub/glebe", "/resources/community-hub/riverside-south", "/resources/community-hub/stittsville" /* COMMUNITY-3PAGES */],'))


def state(src):
    present = [n for n, _o, new in HUNKS if new in src]
    if len(present) == len(HUNKS): return "applied"
    if not present: return "absent"
    return "partial:" + ",".join(present)


def main():
    if len(sys.argv) < 2 or sys.argv[1].startswith("--"):
        print(__doc__); sys.exit(2)
    path = sys.argv[1]; mode = sys.argv[2] if len(sys.argv) > 2 else "--apply"
    src = open(path, encoding="utf-8").read()
    st = state(src)
    if mode == "--check":
        print(st); sys.exit(0 if st == "applied" else 2 if st.startswith("partial") else 1)
    if mode == "--remove":
        if st == "absent": print("nothing to remove"); return
        for name, old, new in reversed(HUNKS):
            if new in src: src = src.replace(new, old, 1); print("removed", name)
        open(path, "w", encoding="utf-8").write(src); print("state:", state(src)); return
    if st == "applied": print("already applied"); return
    for name, old, new in HUNKS:
        if new in src: print("kept", name); continue
        if src.count(old) != 1: print("ANCHOR for %s found %d times — not patching" % (name, src.count(old))); sys.exit(1)
        src = src.replace(old, new, 1); print("applied", name)
    open(path, "w", encoding="utf-8").write(src)
    print("state:", state(src), "->", os.path.relpath(path))


if __name__ == "__main__":
    main()
