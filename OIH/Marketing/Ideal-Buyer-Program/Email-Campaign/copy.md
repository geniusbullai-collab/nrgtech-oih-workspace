# Ideal Buyer Program · launch email · copy

Draft for Design (Brief E) and Roozbeh's Mailchimp send. Nothing here is sent or published.
Written 2026-12-01 by Content from the live pages https://ottawaidealhomes.ca/buyers and https://ottawaidealhomes.ca/buyers/terms (fetched 2026-12-01). Every fact is in the table at the end.

Voice: Narges, first person, warm and plain. Audience: her whole contact base (past clients, leads, subscribers). Most are not buying right now, so the email is written to be forwarded.

---

## 1. Envelope

| Field | Value |
|---|---|
| From name | Narges Shahsavarani |
| From address | narges@ottawaidealhomes.ca |
| Reply-to | narges@ottawaidealhomes.ca |
| Subject A | A $2,000 Welcome Home Gift, from Narges |
| Subject B | Buying a home in Ottawa in 2027? |
| Preview text | After closing, $2,000 in gift cards for the sofa, the paint or the movers. |

Subject A = 39 characters, Subject B = 32, preview = 73. No "free", no exclamation marks.
A/B note: A leads with the gift (warm, from her); B leads with the reader's situation (forwardable). Same body for both.

---

## 2. Links and UTM scheme

Base UTM on every link: `utm_source=mailchimp&utm_medium=email&utm_campaign=ibp-launch-2026-12&utm_content=<position>`

| Position (`utm_content`) | Destination |
|---|---|
| `hero-cta` | https://calendly.com/ottawaidealhomes/consultation?a1=Ideal%20Buyer%20Program (primary CTA; the exact Calendly link on /buyers, including the `a1` topic prefill) |
| `gift-terms` | https://ottawaidealhomes.ca/buyers/terms |
| `steps-cta` | same Calendly link as `hero-cta` |
| `guide-cta` | https://ottawaidealhomes.ca/buyer-guide (secondary CTA; returns 200) |
| `program-page` | https://ottawaidealhomes.ca/buyers |
| `footer-terms` | https://ottawaidealhomes.ca/buyers/terms |

Calendly note for Design: Calendly ignores unknown query parameters, so appending the UTM parameters after `a1=...` is safe; keep `a1` first. Example: `https://calendly.com/ottawaidealhomes/consultation?a1=Ideal%20Buyer%20Program&utm_source=mailchimp&utm_medium=email&utm_campaign=ibp-launch-2026-12&utm_content=hero-cta`

Primary CTA (used twice, hero and after the steps): **Book a free consultation**
Secondary CTA (once, after the forward block): **Get the First-Time Buyer Guide**

---

## 3. Body, by section

Each section has one design note in italics. Merge tag `*|FNAME|*` needs a Mailchimp default of "there" (so "Hello there,") for contacts without a first name.

### 3.1 Hero
*Design: full-width photo, headline over a soft white band or below the photo, one 980px-style pill button. Eyebrow "Ideal Buyer Program" in slate.*

Eyebrow: Ideal Buyer Program

Headline: **Your ideal home. Plus $2,000 to make it yours.**

Sub-line: A $2,000 Welcome Home Gift, in gift cards, after closing.

Button: Book a free consultation → `hero-cta`

### 3.2 A note from Narges
*Design: plain text block, generous line height, no card.*

Hello *|FNAME|*,

I have something new to share. When you buy a home with me as your buyer's representative, I now give you a $2,000 Welcome Home Gift after closing, in gift cards from the retailer you choose. I fund it personally, from my share of the commission.

It is for the part that comes after the keys: the sofa, the paint, the movers, the first proper clean. That is when a house starts to feel like yours.

### 3.3 What the gift is
*Design: fog (#F5F5F7) card; "$2,000" large; four small icon tiles for furniture, home improvement, moving, cleaning.*

Heading: **$2,000, in gift cards, within 30 days of closing**

One $2,000 gift card from one retailer, or two $1,000 gift cards from two. Leon's, The Brick, Home Depot, RONA, a moving company or a cleaning service. Any retailer that sells gift cards can qualify. Full details are in the [program terms](https://ottawaidealhomes.ca/buyers/terms) → `gift-terms`.

### 3.4 Who qualifies
*Design: three short rows with a thin divider, no icons; keep the text on one line each on desktop.*

Heading: **Who qualifies**

- You sign an exclusive Buyer Representation Agreement with Royal LePage Team Realty naming me, with the program schedule attached, before any offer and by March 31, 2027.
- Your purchase is a residential home in the Ottawa area at $500,000 or more.
- Your lender permits it; I give you a one-page note to share with them.

### 3.5 How it works
*Design: numbered 1-2-3, stacked on mobile, side by side on desktop; the second pill button sits under step 3.*

Heading: **Three steps, in the order they happen**

1. **Book a free consultation.** Thirty minutes about your budget, timeline and neighbourhoods. No obligation.
2. **Sign the agreement.** The Buyer Representation Agreement, with the Ideal Buyer Program schedule attached.
3. **Close, then choose your gift.** Within 30 days, I buy the gift card and bring it to you.

Button: Book a free consultation → `steps-cta`

### 3.6 Know someone buying?
*Design: quiet band, slate text, a text link rather than a button for the forward line; the secondary CTA sits here as a text-style button.*

Heading: **Know someone buying?**

Many of you are happily settled. If a friend or family member is planning to buy in Ottawa, please forward this email. I would be glad to help them the same way, and the First-Time Buyer Guide is a good place to start.

Secondary button: Get the First-Time Buyer Guide → `guide-cta`

### 3.7 Sign-off
*Design: small round avatar left, four text lines right.*

Warmly,

**Narges Shahsavarani**
REALTOR®, Royal LePage Team Realty, Brokerage
(613) 263 4943 · narges@ottawaidealhomes.ca
[ottawaidealhomes.ca/buyers](https://ottawaidealhomes.ca/buyers) → `program-page`

### 3.8 Legal footer
*Design: 12px slate on white, centred, the two Mailchimp tags on their own lines.*

$2,000 Welcome Home Gift given after closing as a gift card from the retailer of your choice, on qualifying residential purchases of $500,000 or more in the Ottawa area, under an exclusive Buyer Representation Agreement signed before your offer and by March 31, 2027. Subject to lender approval. Not combinable with other offers. Never given as cash. Full terms at [ottawaidealhomes.ca/buyers/terms](https://ottawaidealhomes.ca/buyers/terms) → `footer-terms`.

Not intended to solicit buyers or sellers currently under contract with another brokerage. Royal LePage Team Realty, Brokerage, independently owned and operated.

You are receiving this email because you have worked with Narges, asked about a home, or subscribed at ottawaidealhomes.ca. Your details are kept by Ottawa Ideal Homes and are never sold.

Unsubscribe → link text "Unsubscribe", href `*|UNSUB|*` (HTML; the plain-text file keeps `Unsubscribe: *|UNSUB|*`. Rome/QA 2026-12-01: the tag as visible text expanded to a 125-char URL and widened the email on phones)
Ottawa Ideal Homes · *|LIST:ADDRESSLINE|*

---

## 4. Optional Persian P.S. (for a Persian-speaking segment only; clearly marked, Design builds it as a separate block under the sign-off, right-to-left)

پ.ن. برای دوستان فارسی‌زبان: اگر در حال خرید خانه در اتاوا هستید، در برنامهٔ Ideal Buyer یک هدیهٔ ۲٬۰۰۰ دلاری «به خانه خوش آمدید» به‌صورت کارت هدیه، پس از انتقال سند، به شما می‌دهم.
شرط آن قرارداد نمایندگی خریدار با من تا ۳۱ مارس ۲۰۲۷ و خرید خانهٔ مسکونی ۵۰۰٬۰۰۰ دلار به بالا در منطقهٔ اتاوا است؛ شرایط کامل در ottawaidealhomes.ca/buyers/terms.
خوشحال می‌شوم به فارسی هم صحبت کنیم؛ کافی است به همین ایمیل پاسخ دهید.

English gloss for review: (1) P.S. for Persian-speaking friends: if you are buying a home in Ottawa, under the Ideal Buyer Program I give you a $2,000 Welcome Home Gift in gift cards after closing. (2) The condition is a Buyer Representation Agreement with me by March 31, 2027 and a residential purchase of $500,000 or more in the Ottawa area; full terms at ottawaidealhomes.ca/buyers/terms. (3) I am happy to talk in Persian too; just reply to this email.

---

## 5. Image suggestions (existing files only, `OIH/Photos/2026-10-brand-shoot/`)

| Slot | File | Why |
|---|---|---|
| Hero (desktop) | `narges-hero-kitchen.jpg` (or `narges-hero-kitchen-v2.jpg`) | The /narges hero photo: bright kitchen, Narges at ease, reads "home" |
| Hero (mobile crop) | `narges-hero-kitchen-m.jpg` | Existing portrait crop of the same frame |
| "What the gift is" card, optional | `narges-sofa-with-dog.jpg` | Sofa and a lived-in room match the furniture / settling-in message |
| Sign-off avatar | `narges-avatar-2026.jpg` | Already the site avatar; small round crop |
| Alternative hero | `narges-home-founder.jpg` / `narges-home-founder-m.jpg` | The homepage founder photo if Design wants the same image as the site |

Do not use `_avatar_preview.jpg`, `_compare_before_after.jpg` (working files) or `og.png` (social card) in the email. Images must be hosted on ottawaidealhomes.ca (existing live URLs where they already exist); the email must read correctly with images off.

---

## 6. Plain-text version

```
Ideal Buyer Program
Your ideal home. Plus $2,000 to make it yours.

Hello *|FNAME|*,

I have something new to share. When you buy a home with me as your buyer's representative, I now give you a $2,000 Welcome Home Gift after closing, in gift cards from the retailer you choose. I fund it personally, from my share of the commission.

It is for the part that comes after the keys: the sofa, the paint, the movers, the first proper clean. That is when a house starts to feel like yours.

$2,000, IN GIFT CARDS, WITHIN 30 DAYS OF CLOSING
One $2,000 gift card from one retailer, or two $1,000 gift cards from two. Leon's, The Brick, Home Depot, RONA, a moving company or a cleaning service. Any retailer that sells gift cards can qualify. Full details: https://ottawaidealhomes.ca/buyers/terms?utm_source=mailchimp&utm_medium=email&utm_campaign=ibp-launch-2026-12&utm_content=gift-terms

WHO QUALIFIES
- You sign an exclusive Buyer Representation Agreement with Royal LePage Team Realty naming me, with the program schedule attached, before any offer and by March 31, 2027.
- Your purchase is a residential home in the Ottawa area at $500,000 or more.
- Your lender permits it; I give you a one-page note to share with them.

THREE STEPS, IN THE ORDER THEY HAPPEN
1. Book a free consultation. Thirty minutes about your budget, timeline and neighbourhoods. No obligation.
2. Sign the agreement. The Buyer Representation Agreement, with the Ideal Buyer Program schedule attached.
3. Close, then choose your gift. Within 30 days, I buy the gift card and bring it to you.

Book a free consultation: https://calendly.com/ottawaidealhomes/consultation?a1=Ideal%20Buyer%20Program&utm_source=mailchimp&utm_medium=email&utm_campaign=ibp-launch-2026-12&utm_content=steps-cta

KNOW SOMEONE BUYING?
Many of you are happily settled. If a friend or family member is planning to buy in Ottawa, please forward this email. I would be glad to help them the same way, and the First-Time Buyer Guide is a good place to start.

Get the First-Time Buyer Guide: https://ottawaidealhomes.ca/buyer-guide?utm_source=mailchimp&utm_medium=email&utm_campaign=ibp-launch-2026-12&utm_content=guide-cta

Warmly,
Narges Shahsavarani
REALTOR®, Royal LePage Team Realty, Brokerage
(613) 263 4943 · narges@ottawaidealhomes.ca
https://ottawaidealhomes.ca/buyers?utm_source=mailchimp&utm_medium=email&utm_campaign=ibp-launch-2026-12&utm_content=program-page

--
$2,000 Welcome Home Gift given after closing as a gift card from the retailer of your choice, on qualifying residential purchases of $500,000 or more in the Ottawa area, under an exclusive Buyer Representation Agreement signed before your offer and by March 31, 2027. Subject to lender approval. Not combinable with other offers. Never given as cash. Full terms: https://ottawaidealhomes.ca/buyers/terms?utm_source=mailchimp&utm_medium=email&utm_campaign=ibp-launch-2026-12&utm_content=footer-terms

Not intended to solicit buyers or sellers currently under contract with another brokerage. Royal LePage Team Realty, Brokerage, independently owned and operated.

You are receiving this email because you have worked with Narges, asked about a home, or subscribed at ottawaidealhomes.ca. Your details are kept by Ottawa Ideal Homes and are never sold.

Unsubscribe: *|UNSUB|*
Ottawa Ideal Homes · *|LIST:ADDRESSLINE|*
```

---

## 7. Facts table (claim → source line)

| Claim in the email | Source (live page, 2026-12-01) |
|---|---|
| "Your ideal home. Plus $2,000 to make it yours." | /buyers hero headline, same words |
| $2,000 Welcome Home Gift, in gift cards, after closing | /buyers hero: "after closing, a $2,000 Welcome Home Gift: a gift card for the furniture, home-improvement, moving or cleaning company you choose" |
| Funded by Narges personally, from her share of the commission | /buyers "Who pays for it?": "Narges Shahsavarani does, personally, from her share of the commission"; /buyers/terms point 3 |
| Within 30 days of closing | /buyers/terms point 3: "within 30 days after the later of your closing date and the date she receives her commission" (email says "within 30 days of closing"; the footer and terms link carry the full condition) |
| One $2,000 card or two $1,000 cards | /buyers/terms point 2: "one $2,000 gift card from one retailer, or two $1,000 gift cards from two retailers" |
| Leon's, The Brick, Home Depot, RONA, moving company, cleaning service; any retailer that sells gift cards can qualify | /buyers "Which retailers can I choose?"; /buyers/terms point 4 |
| Exclusive Buyer Representation Agreement with Royal LePage Team Realty naming Narges, schedule attached, before any offer, by March 31, 2027 | /buyers/terms point 1, first two bullets |
| Residential, Ottawa area, $500,000 or more | /buyers/terms point 1 last paragraph and point 5 |
| Lender must permit it; one-page lender disclosure note; tell the lender before the mortgage is finalized | /buyers/terms point 8; /buyers "Does it change my mortgage..." |
| 30-minute free consultation, no obligation | /buyers "How it works" step 1: "A 30-minute call or meeting ... No obligation." |
| Gift card delivered by hand or email | /buyers/terms point 3: "delivers them by hand or by email" (email says "bring it to you"; plain-text identical) |
| Not combinable with other offers; never given as cash; subject to lender approval | /buyers/terms footer line, same words |
| "Not intended to solicit buyers or sellers currently under contract with another brokerage. Royal LePage Team Realty, Brokerage, independently owned and operated." | /buyers footer, same words |
| Narges Shahsavarani, REALTOR®, Royal LePage Team Realty, Brokerage | /buyers footer signature line |
| (613) 263 4943 · narges@ottawaidealhomes.ca | /buyers Contact block |
| Calendly link with `a1=Ideal%20Buyer%20Program` | /buyers "Book a free consultation" href |
| First-Time Buyer Guide at /buyer-guide | /buyers "Free resource" block; URL returns 200 |

Not used on purpose: any years-in-business or biography number (the brief says 17 years in Ottawa; /buyers says "has lived in Nepean for 23 years"; the two do not match, so neither appears), degrees, service areas list, taxes, testimonials, statistics.

## 8. Wording checks

- Body (hero through sign-off, sections 3.1–3.7, excluding buttons' UTM slugs and design notes): 339 words on 2026-12-01; target 250–350.
- The brief's banned words (the four OIH words plus "best") do not appear in the email. "Never given as cash" appears only in the legal footer, copied from the live terms footer.
- Every gift mention says "in gift cards" / "gift card" or sits in a sentence that links to the terms.
- $500,000 minimum and March 31, 2027 appear once in the body (section 3.4) and once in the legal footer.
- One primary CTA (Book a free consultation, repeated twice to the same link), one secondary (the guide).
- Canadian spelling: neighbourhoods. REALTOR® with the symbol.
