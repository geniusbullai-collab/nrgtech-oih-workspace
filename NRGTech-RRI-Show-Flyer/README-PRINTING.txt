NRGTech — Richard Robbins International show flyer
=====================================================

NRGTech-rri-show-flyer-5.5x8.5-PRINT.pdf         5.5" x 8.5" trim, +0.125" bleed (5.75" x 8.75" page), 2 pages (front + back)
NRGTech-rri-show-flyer-5.5x8.5-NO-BLEED-trim-size.pdf   same artwork cut to the exact finished size, for printers who don't want bleed
preview-flyer-p1.png / preview-flyer-p2.png      quick-review PNGs (trim size)

Send the "-PRINT.pdf" (with bleed) unless your printer asks for exact trim size — then send the "-NO-BLEED" one.
Fonts embedded (Inter + IBM Plex Mono). QR verified: decodes to
https://nrgtech.ca/nrg-ai?promo=RRI15&from=/print/rri-show-flyer (opens the free NRG AI assessment; the
"from" tag makes NRG AI greet the visitor as arriving from this flyer, and both tags are visible to Narges/the
team in the assessment record — there's no separate discount-redemption system yet, so the code still has to be
honored manually when a proposal is drafted).

WHY THESE NUMBERS ARE ON THIS PIECE (read before reprinting or reusing elsewhere)
----------------------------------------------------------------------------------
Per your instruction, this is print-only. Nothing here was added to nrgtech.ca, nrgtech.ca/packages, or NRG AI's
pricing rules — the site still shows no dollar figures and NRG AI still won't quote one in chat.

- "Website + CRM — starting from $99/mo" is charm-priced $1 below your REAL catalog price (Solo Starter's
  monthly fee is $100 in PRICING_CATALOG) — a deliberate, explicit choice, not an error; the internal catalog
  itself is unchanged, so if someone signs up off this flyer, honor $99/mo for that booking or update the
  catalog to match. "AI Visibility (GEO) — starting from $199/mo" is the REAL, unmodified standalone GEO
  add-on price.
- Competitor match, from the two research files you shared: the closest real "done-for-you" competitors are
  AgentLocator (website + CRM platform, $249/mo entry) and AvenueHQ (done-for-you site + marketing, $189/mo
  Build tier, $299/mo Grow tier which is the one that sells AI/GEO visibility). Budget DIY builders
  (RealtyNinja $89/mo, myRealPage $69.99/mo, Jumptools, InCom) were treated as NOT the relevant competitor —
  they're a self-serve website subscription, not a team that builds and runs everything for you — matching
  both research files' own conclusion ("don't compete on price with the DIY tools; compete on outcomes").
  - $99/mo vs AgentLocator $249/mo = 60% lower. vs AvenueHQ Build $189/mo = 48% lower.
  - $199/mo (GEO) vs AvenueHQ's own AI-visibility tier, Grow at $299/mo = 33% lower.
  Both clear your "at least 20% lower than the relevant competitor" bar comfortably.
- The one number that does NOT beat competitors: the $3,600 Solo Starter SETUP fee is the highest of every
  vendor in the comparison (most are $0–$2,200; only Luxury Presence's US$2,500–3,500 is close). Cutting it
  20% below AgentLocator's $899 setup would mean charging about $720 — far under what the real build work
  costs, so I did not force that number onto the flyer. Instead, the flyer leads with the monthly price (where
  you genuinely win) and gives the setup fee a real, sustainable 15% show discount instead of a fabricated
  "beats everyone" number:
- "15% off your setup" — code RRI15 — is a genuine 15% off the real $3,600 setup fee ($3,600 -> $3,060), your
  standing show-discount ask. It is intentionally NOT framed as "20% below competitors," because that claim
  wouldn't be true for the setup fee specifically.

Both research files are in your Downloads/Drive as Google Sheets; a local copy of the numbers used is not
duplicated here to avoid drift — re-check nrgtech.ca's live PRICING_CATALOG (nrg-ai/src/worker.js) before
reusing these two figures anywhere else, in case the catalog changes.

DESIGN
------
Front: hook headline built for this specific audience — "Ask ChatGPT who the best agent in your city is. Is it
you?" — a direct echo of Richard Robbins International's own "AI Positioning Playbook" topic (from the research
file's Trade Show Plan tab), so it lands with agents who've already sat through that training. Three value
bullets, the two starting prices, a one-line "not six vendors" close.
Back: the 15% show offer + code, the QR (see above), a paraphrased line from Narges (not a verbatim quote —
flag me if you'd like an exact quote reviewed and approved word-for-word before print), and contact info.
No event name, date, or booth number, matching the roll-up banner/brochure/card so this piece can be reprinted
and reused at any future RRI (or other) show without going stale. The 15% code has a rolling "30 days from
today" validity instead of a fixed date, for the same reason.

Rebuild: python3 _source/build.py (needs Google Chrome + PyMuPDF; the QR was generated once with segno into
_source/assets/qr-rri-flyer.svg — regenerate only if the destination URL changes).
