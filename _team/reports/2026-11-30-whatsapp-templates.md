# WhatsApp message templates for Ottawa Ideal Homes (NRG Agent, Twilio): v2 draft (CASL identification added)

Drafted 2026-11-30 by Content for Rome; revised the same day after QA's CASL finding (v2: sender identification on all 8 templates, Twilio content type changed to Card for the footer). Status: **APPROVED by Narges 2026-12-01 (via Lux): wording as written, title REALTOR®, phone 613-263-4943 confirmed. SUBMITTED to Meta via the Twilio Content API by Rome on 2026-12-01 (Roozbeh's yes); see "Submitted" below.**

- **Sender:** +1 343 459-4450, display name "Ottawa Ideal Homes". It is Twilio-hosted, under the NRGTech WABA.
- **Language:** English (`en`) only. This was the v1 decision.
- **Voice:** OIH. Warm, plain and short. First person. No prices, no emoji, no links.
- **Sign-off and footer:** every template ends with the same two-line sign-off and the same footer (see "Sender identification" below).

## Why templates

WhatsApp lets a business send free-form messages only within 24 hours of the client's last message. Outside that window, the business may only open the conversation with an approved template. Once the client replies, a new 24-hour window opens, and Narges answers normally from NRG Agent.

Every template below is built to do one thing: get a reply, so that Narges is back inside the window.

## Before anything is sent

1. **Consent.** Before any template goes out, the client must have given express consent to hear from Narges on WhatsApp. This is required by both CASL and Meta's opt-in rule (sources below). Consent recorded "not stated" in FUB does not count.
2. **The NRG Agent build is not live yet.** Code brief H adds WhatsApp send and receive in NRG Agent, and it is not built yet (`_team/projects/nrg-agent.md`). These templates can be submitted and approved now. They cannot be sent from NRG Agent until brief H ships.
3. **Narges taps every send.** Templates go out as drafts on her approval card, the same as SMS and email.

## Sender identification (CASL), on every template

NRG Agent sends a template exactly as Meta approved it and adds nothing at send time (`nrg-ai/src/b0_whatsapp.js`). So the identification CASL requires (s.6(2) and the Electronic Commerce Protection Regulations) has to be written into each template:
- the sender's name and the business she acts for;
- a mailing address plus one more contact method;
- an unsubscribe mechanism: "Reply STOP to opt out." on ALL 8 templates (Rome decision 2026-11-30; s.6(6) waives consent, not the unsubscribe).

Our rule since r3 puts the identification on every new message, so the Utility templates carry it too.

**Sign-off (last lines of every body, before the STOP line on Marketing):**
```
Narges Shahsavarani, REALTOR®, Ottawa Ideal Homes
Royal LePage Team Realty, Brokerage
```

**Footer (Meta's footer field, identical on all 8):**
```
1723 Carling Avenue, Ottawa, ON K2A 1C8 · 613-263-4943
```

Where each fact comes from:

| Fact | Value | Source |
|---|---|---|
| Name and title | Narges Shahsavarani, REALTOR® (her choice 2026-12-01; RECO-registered title is Salesperson) | RECO public register, registration 5023780 (`_team/reports/2026-11-24-broker-letter-facts.md` §1) |
| Business | Ottawa Ideal Homes | OIH email signature (`emailSignatureHtml()` in `worker.js`) |
| Brokerage | Royal LePage Team Realty, Brokerage (Team Realty Inc.) | RECO register; `brokerageName` in `worker.js` |
| Mailing address | 1723 Carling Avenue, Ottawa, ON K2A 1C8 (the brokerage office) | RECO register; `worker.js` contact constants. Canada Post: no suite, K2A 1C8 (Google Business Profile shows K2A 1C9, which is wrong) |
| Second contact | 613-263-4943 (Narges's phone, text and WhatsApp) | OIH site contact card and email signature |

Why it is split this way:
- **The footer holds 60 characters and no variables.** The full identification does not fit in 60, so the name and brokerage go in the body sign-off and the address and phone go in the footer. The footer above is 54 characters.
- **Why the phone, not the email.** The address plus narges@ottawaidealhomes.ca is 64 characters, over the limit. The phone fits, and it reaches Narges or her voicemail.
- **Content type is now `twilio/card`, not `twilio/quick-reply`.** Twilio's quick-reply type has only a body and buttons, with no footer field. On WhatsApp, `twilio/card` maps `title` to the body, `subtitle` to the footer (60 characters, no variables) and takes the same `QUICK_REPLY` buttons. Sending does not change: NRG Agent sends by ContentSid either way.
- **Keep it valid.** CASL requires the address and phone to stay valid for at least 60 days after a message is sent. If Narges changes brokerage or number, these templates must be replaced first.

## The templates

All names carry an `oih_` prefix. The NRGTech WABA may later host other tenants' numbers, and the prefix keeps the names from colliding.

### 1. `oih_showing_confirmation`: Utility
**Purpose:** confirms a showing the client asked for. The same template doubles as the day-before reminder. Meta rejects near-duplicate templates, so one template is safer than two.

**Content type:** `twilio/card` (body in `title`, footer in `subtitle`, quick-reply buttons)

**Body:**
```
Hi {{1}}, this is to confirm your showing at {{2}} (MLS® {{3}}) on {{4}} at {{5}}. If anything changes, just reply here.

Narges Shahsavarani, REALTOR®, Ottawa Ideal Homes
Royal LePage Team Realty, Brokerage

Reply STOP to opt out.
```

**Footer:** `1723 Carling Avenue, Ottawa, ON K2A 1C8 · 613-263-4943`

**Samples:**

| Variable | Sample value |
|---|---|
| {{1}} | Sarah |
| {{2}} | 123 Maple Avenue, Kanata |
| {{3}} | X12345678 |
| {{4}} | Saturday, December 6 |
| {{5}} | 2:30 p.m. |

**Buttons:** `See you then` · `I need a new time`

### 2. `oih_showing_follow_up`: Utility
**Purpose:** asks for the client's reaction after a showing they attended.

**Content type:** `twilio/card` (body in `title`, footer in `subtitle`, quick-reply buttons)

**Body:**
```
Hi {{1}}, thank you for coming to see {{2}} (MLS® {{3}}) with me. What did you think? If you have any questions about the home, just reply here.

Narges Shahsavarani, REALTOR®, Ottawa Ideal Homes
Royal LePage Team Realty, Brokerage

Reply STOP to opt out.
```

**Footer:** `1723 Carling Avenue, Ottawa, ON K2A 1C8 · 613-263-4943`

**Samples:**

| Variable | Sample value |
|---|---|
| {{1}} | Sarah |
| {{2}} | 123 Maple Avenue, Kanata |
| {{3}} | X12345678 |

**Buttons:** `I'd like to talk` · `Not the one for me`

### 3. `oih_new_listing_match`: Marketing
**Purpose:** tells a buyer about a new listing that matches the criteria they gave Narges.

**Content type:** `twilio/card` (body in `title`, footer in `subtitle`, quick-reply buttons)

**Body:**
```
Hi {{1}}, a new listing matches the search you shared with me: {{2}} (MLS® {{3}}). Would you like the details or a time to see it?

Narges Shahsavarani, REALTOR®, Ottawa Ideal Homes
Royal LePage Team Realty, Brokerage

Reply STOP to opt out.
```

**Footer:** `1723 Carling Avenue, Ottawa, ON K2A 1C8 · 613-263-4943`

**Samples:**

| Variable | Sample value |
|---|---|
| {{1}} | Sarah |
| {{2}} | 45 Birch Crescent, Orléans |
| {{3}} | X12345679 |

**Buttons:** `Send me the details` · `Book a showing`

**Why Marketing:** this message promotes a property for sale. Even when the buyer asked for alerts, Meta treats any persuasive or mixed content as Marketing.

### 4. `oih_document_ready`: Utility
**Purpose:** tells the client a document or an offer update is waiting in their email.

**Content type:** `twilio/card` (body in `title`, footer in `subtitle`, quick-reply buttons)

**Body:**
```
Hi {{1}}, I've emailed you {{2}} to review. Have a look when you can, and reply here if you'd like to go through it together.

Narges Shahsavarani, REALTOR®, Ottawa Ideal Homes
Royal LePage Team Realty, Brokerage

Reply STOP to opt out.
```

**Footer:** `1723 Carling Avenue, Ottawa, ON K2A 1C8 · 613-263-4943`

**Samples:**

| Variable | Sample value |
|---|---|
| {{1}} | Sarah |
| {{2}} | the updated offer |

Other values for {{2}}: "your Buyer Representation Agreement", "the signed agreement".

**Buttons:** `Got it, thanks` · `Let's go through it`

**Rule for {{2}}:** name the document only. Never put an offer price, a condition or seller details in it. That information stays in the email or document.

### 5. `oih_conversation_check_in`: Utility (see the note)
**Purpose:** reopens the conversation when Narges has an answer to a question the client asked more than 24 hours ago.

**Content type:** `twilio/card` (body in `title`, footer in `subtitle`, quick-reply buttons)

**Body:**
```
Hi {{1}}, I have an update on your question about {{2}}. Reply to this message and we can continue our conversation here.

Narges Shahsavarani, REALTOR®, Ottawa Ideal Homes
Royal LePage Team Realty, Brokerage

Reply STOP to opt out.
```

**Footer:** `1723 Carling Avenue, Ottawa, ON K2A 1C8 · 613-263-4943`

**Samples:**

| Variable | Sample value |
|---|---|
| {{1}} | Sarah |
| {{2}} | condo fees in Westboro |

**Buttons:** `Yes, go ahead`

**Note:** this template is Utility only because it is tied to the client's own open question.
- Do not use it as a general "just checking in" nudge.
- If Meta reclassifies it as Marketing, resubmit it as Marketing with "Reply STOP to opt out." added after the sign-off.

### 6. `oih_appointment_reschedule`: Utility
**Purpose:** proposes a new time for an existing showing or meeting.

**Content type:** `twilio/card` (body in `title`, footer in `subtitle`, quick-reply buttons)

**Body:**
```
Hi {{1}}, our {{2}} on {{3}} needs a new time. Would {{4}} work for you? Reply here and I'll confirm, or suggest a time that suits you better.

Narges Shahsavarani, REALTOR®, Ottawa Ideal Homes
Royal LePage Team Realty, Brokerage

Reply STOP to opt out.
```

**Footer:** `1723 Carling Avenue, Ottawa, ON K2A 1C8 · 613-263-4943`

**Samples:**

| Variable | Sample value |
|---|---|
| {{1}} | Sarah |
| {{2}} | consultation |
| {{3}} | Tuesday, December 9 |
| {{4}} | Wednesday, December 10 at 6 p.m. |

**Buttons:** `That works` · `Suggest another time`

**Rule for {{2}}:** use "showing", "consultation" or "meeting". If an address is needed, use `oih_showing_confirmation` for the new time instead, so the MLS® number goes with the address.

### 7. `oih_market_update`: Marketing (optional)
**Purpose:** offers past clients and subscribers Narges's monthly Ottawa market update.

**Content type:** `twilio/card` (body in `title`, footer in `subtitle`, quick-reply buttons)

**Body:**
```
Hi {{1}}, my Ottawa market update for {{2}} is ready, based on the latest monthly figures. Would you like me to send you a copy?

Narges Shahsavarani, REALTOR®, Ottawa Ideal Homes
Royal LePage Team Realty, Brokerage

Reply STOP to opt out.
```

**Footer:** `1723 Carling Avenue, Ottawa, ON K2A 1C8 · 613-263-4943`

**Samples:**

| Variable | Sample value |
|---|---|
| {{1}} | Sarah |
| {{2}} | November |

**Buttons:** `Yes, send it` · `Not right now`

### 8. `oih_new_lead_reply`: Utility
**Purpose:** first reply to a client's own website inquiry (planned in brief H; already listed in NRG Agent's template list).

**Content type:** `twilio/card` (body in `title`, footer in `subtitle`, quick-reply buttons)

**Body:**
```
Hi {{1}}, thank you for reaching out about {{2}}. When is a good time for a quick call?

Narges Shahsavarani, REALTOR®, Ottawa Ideal Homes
Royal LePage Team Realty, Brokerage

Reply STOP to opt out.
```

**Footer:** `1723 Carling Avenue, Ottawa, ON K2A 1C8 · 613-263-4943`

**Samples:**

| Variable | Sample value |
|---|---|
| {{1}} | Sarah |
| {{2}} | your Home Evaluation |

**Buttons:** `Today works` · `Later this week`

**Changed in v2:** the line "This is Narges from Ottawa Ideal Homes." came out of the body, because the sign-off now says it in full.

**Rule:** send it only when the inquiry form captured WhatsApp consent.

## Paste table for Twilio's Content Template Builder

Each template is set up the same way in Twilio:
- Console → Messaging → Content Template Builder → Create new.
- Language: English.
- Content type: **Card** (not Quick reply, which has no footer).
- Card title = the Body column. Card subtitle = the Footer column. Add each button as a Quick reply button. No media, no URL or phone buttons.
- Click "Save and submit for WhatsApp approval", then pick the category shown.

| Template name | Category | Lang | Body (card title) | Footer (card subtitle) | Variable samples | Quick-reply buttons |
|---|---|---|---|---|---|---|
| oih_showing_confirmation | Utility | en | Hi {{1}}, this is to confirm your showing at {{2}} (MLS® {{3}}) on {{4}} at {{5}}. If anything changes, just reply here.⏎⏎Narges Shahsavarani, REALTOR®, Ottawa Ideal Homes⏎Royal LePage Team Realty, Brokerage⏎⏎Reply STOP to opt out. | 1723 Carling Avenue, Ottawa, ON K2A 1C8 · 613-263-4943 | 1=Sarah; 2=123 Maple Avenue, Kanata; 3=X12345678; 4=Saturday, December 6; 5=2:30 p.m. | See you then / I need a new time |
| oih_showing_follow_up | Utility | en | Hi {{1}}, thank you for coming to see {{2}} (MLS® {{3}}) with me. What did you think? If you have any questions about the home, just reply here.⏎⏎Narges Shahsavarani, REALTOR®, Ottawa Ideal Homes⏎Royal LePage Team Realty, Brokerage⏎⏎Reply STOP to opt out. | 1723 Carling Avenue, Ottawa, ON K2A 1C8 · 613-263-4943 | 1=Sarah; 2=123 Maple Avenue, Kanata; 3=X12345678 | I'd like to talk / Not the one for me |
| oih_new_listing_match | Marketing | en | Hi {{1}}, a new listing matches the search you shared with me: {{2}} (MLS® {{3}}). Would you like the details or a time to see it?⏎⏎Narges Shahsavarani, REALTOR®, Ottawa Ideal Homes⏎Royal LePage Team Realty, Brokerage⏎⏎Reply STOP to opt out. | 1723 Carling Avenue, Ottawa, ON K2A 1C8 · 613-263-4943 | 1=Sarah; 2=45 Birch Crescent, Orléans; 3=X12345679 | Send me the details / Book a showing |
| oih_document_ready | Utility | en | Hi {{1}}, I've emailed you {{2}} to review. Have a look when you can, and reply here if you'd like to go through it together.⏎⏎Narges Shahsavarani, REALTOR®, Ottawa Ideal Homes⏎Royal LePage Team Realty, Brokerage⏎⏎Reply STOP to opt out. | 1723 Carling Avenue, Ottawa, ON K2A 1C8 · 613-263-4943 | 1=Sarah; 2=the updated offer | Got it, thanks / Let's go through it |
| oih_conversation_check_in | Utility | en | Hi {{1}}, I have an update on your question about {{2}}. Reply to this message and we can continue our conversation here.⏎⏎Narges Shahsavarani, REALTOR®, Ottawa Ideal Homes⏎Royal LePage Team Realty, Brokerage⏎⏎Reply STOP to opt out. | 1723 Carling Avenue, Ottawa, ON K2A 1C8 · 613-263-4943 | 1=Sarah; 2=condo fees in Westboro | Yes, go ahead |
| oih_appointment_reschedule | Utility | en | Hi {{1}}, our {{2}} on {{3}} needs a new time. Would {{4}} work for you? Reply here and I'll confirm, or suggest a time that suits you better.⏎⏎Narges Shahsavarani, REALTOR®, Ottawa Ideal Homes⏎Royal LePage Team Realty, Brokerage⏎⏎Reply STOP to opt out. | 1723 Carling Avenue, Ottawa, ON K2A 1C8 · 613-263-4943 | 1=Sarah; 2=consultation; 3=Tuesday, December 9; 4=Wednesday, December 10 at 6 p.m. | That works / Suggest another time |
| oih_market_update | Marketing | en | Hi {{1}}, my Ottawa market update for {{2}} is ready, based on the latest monthly figures. Would you like me to send you a copy?⏎⏎Narges Shahsavarani, REALTOR®, Ottawa Ideal Homes⏎Royal LePage Team Realty, Brokerage⏎⏎Reply STOP to opt out. | 1723 Carling Avenue, Ottawa, ON K2A 1C8 · 613-263-4943 | 1=Sarah; 2=November | Yes, send it / Not right now |
| oih_new_lead_reply | Utility | en | Hi {{1}}, thank you for reaching out about {{2}}. When is a good time for a quick call?⏎⏎Narges Shahsavarani, REALTOR®, Ottawa Ideal Homes⏎Royal LePage Team Realty, Brokerage⏎⏎Reply STOP to opt out. | 1723 Carling Avenue, Ottawa, ON K2A 1C8 · 613-263-4943 | 1=Sarah; 2=your Home Evaluation | Today works / Later this week |

⏎ means "press Enter" (a line break). The sample names and addresses are fictional placeholders, as Meta's review requires. The footer is the same on all 8: paste it exactly, with the middle dot.

## Rule check (every template)

| Rule | Result |
|---|---|
| CASL identification: name, business, brokerage | Pass. The sign-off on all 8 names Narges Shahsavarani, REALTOR®, Ottawa Ideal Homes, Royal LePage Team Realty, Brokerage. |
| CASL identification: mailing address plus one more contact | Pass. The footer on all 8 has 1723 Carling Avenue, Ottawa, ON K2A 1C8 and 613-263-4943 (the address on file; nothing invented). |
| CASL unsubscribe on every template (Rome 2026-11-30: all 8) | Pass. All 8 end with "Reply STOP to opt out." (Utility added 2026-11-30, compliance first; Meta may reclassify, pennies). Previously #3 and #7 ended with "Reply STOP to opt out." NRG Agent's webhook honours STOP replies (`b0_whatsapp.js`). |
| Footer of 60 characters or fewer, plain text, no variables | Pass. The footer is 54 characters, fixed text, no emoji. |
| No variable at the start or end of the body | Pass. Every body starts with "Hi" and ends with the STOP line. |
| No adjacent variables | Pass. Every pair of variables is separated by words, for example "{{4}} at {{5}}". |
| Variables numbered in order, no gaps | Pass |
| At least 2x+1 fixed words for x variables (Twilio's rule) | Pass, with more room than v1. The sign-off adds 11 fixed words to every body, so the variable ratio improves. The tightest template is still #1: 5 variables need 11 fixed words, and it now has 28 (17 in the message plus 11 in the sign-off). The footer is not counted, since the ratio is checked on the body. |
| Body under 1,024 characters | Pass. The longest (#3 with the STOP line) is under 300. |
| Quick-reply labels of 20 characters or fewer (Twilio's card and quick-reply limit) | Pass. The longest, "Suggest another time", is exactly 20. v1 cited 25 (Meta's limit); Twilio's own limit is 20. |
| No URLs, no shorteners, no wa.me links | Pass. There are no links at all. |
| No emoji, no prices, no guarantees | Pass |
| Canadian spelling, MLS® with every address, no client-sensitive fields | Pass. #1, #2 and #3 put the MLS® number after the address. |

## Category and price notes

**Utility.** Utility must meet two conditions:
- it is non-promotional, with no promotional or persuasive intent;
- it is specific to, or requested by, the user (or essential to them).

Any mixed or unclear content becomes Marketing, and Meta may override the category Narges picks.

That gives 6 Utility templates (including #8) and 2 Marketing ones:
- #2 (follow-up) and #5 (check-in) are the two most likely to be reclassified.
- If either is reclassified, resubmit it as Marketing with the STOP line added.

**Pricing.** Meta has charged per delivered template message since 2025-07-01. The rate depends on category and country, and Canada is priced in the "North America" market. Approximate rates per message:

| Message type | Meta rate (USD) | Twilio fee (USD) |
|---|---|---|
| Marketing | about $0.025 | $0.005 (inbound or outbound) |
| Utility | about $0.0034 | $0.005 (inbound or outbound) |

Caveats on these rates:
- **The Meta rates are not verified.** They come from third-party summaries of Meta's rate card; Meta's own page did not show the figures when fetched. Confirm them on Meta's rate card before budgeting.
- **Marketing costs several times more than Utility** at these rates. That is a reason to keep the Utility templates strictly transactional.
- **Changes from 2026-10-01.** Meta's pricing page says:
  - Utility templates sent inside an open 24-hour window are now charged.
  - Each number gets 1,000 free service messages a month.

## Sources (checked 2026-11-30)

- **Twilio Content Template Builder:** https://www.twilio.com/docs/content/create-templates-with-the-content-template-builder
  - Variables are numbered in sequence and must not sit next to each other.
  - Variables must not open or close the body.
  - Templates need 2x+1 fixed words for x variables.
  - Samples are required.
  - Approval usually takes under an hour and at most one business day.
- **Twilio card (rechecked 2026-11-30 for v2):** https://www.twilio.com/docs/content/twiliocard
  - "WhatsApp footers map to subtitles in `twilio/card`." Subtitle maximum 60 characters, and it does not take variables.
  - On WhatsApp all text goes in `title` (up to 1,024 characters); `body` is RCS only.
  - Up to 10 quick-reply buttons; button titles are limited to 20 characters.
- **Twilio quick reply (rechecked 2026-11-30):** https://www.twilio.com/docs/content/twilio-quick-reply
  - Only `body` and `actions`: no footer field, which is why v2 uses the card type.
  - Button titles: 20 characters maximum.
- **Twilio content types:** https://www.twilio.com/docs/content/content-types-overview
  - `twilio/text` and `twilio/quick-reply` need approval for messages sent outside the window.
  - v1 read quick-reply labels as up to 25 characters on WhatsApp; the per-type pages above say 20, and 20 is what we design to.
- **Twilio template approvals:** https://www.twilio.com/docs/whatsapp/tutorial/message-template-approvals-statuses
  - Lists the rejection reasons for start/end and adjacent variables.
  - A wa.me link is rejected.
  - Anything that is not clearly Utility is Marketing.
  - A rejected template name cannot be reused for 30 days.
- **Meta template review:** https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-review
  - "The message template cannot start or end with a parameter."
  - Too many parameters relative to the message length is a rejection reason.
- **Meta template categorization:** https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization
  - Defines the Utility, Marketing and Authentication categories.
- **Meta template components:** https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components
  - The body is limited to 1,024 characters.
  - A template can have up to 10 quick replies, each 25 characters at most.
  - Footers are optional, text-only, one per template, 60 characters at most. The syntax has only `type` and `text`, with no example field, so no variables.
  - The page sets no fixed variable-to-text ratio; the ratio rule is the review page's "too many parameters" reason and Twilio's 2x+1.
- **Meta opt-in:** https://developers.facebook.com/documentation/business-messaging/whatsapp/getting-opt-in
  - Opt-in is required before sending templates outside the window.
  - Businesses must give clear opt-out instructions and honour them.
- **Meta pricing:** https://developers.facebook.com/docs/whatsapp/pricing
  - Per-message model and the 2026-10-01 changes.
- **Twilio WhatsApp pricing:** https://www.twilio.com/en-us/whatsapp/pricing
  - US$0.005 per message.
- **Not confirmed on an official page:**
  - **URL shorteners.** The no-shortener rule is reported only by providers such as Telnyx (https://support.telnyx.com/en/articles/13986483-whatsapp-message-templates-guide). We use no links, so it does not affect these templates.
  - **STOP keyword on WhatsApp.** Twilio's support article on WhatsApp opt-out returned 403, so it is not verified. Per search summaries, Twilio's account-wide STOP handling does not cover WhatsApp senders unless Advanced Opt-Out is on.


## Submitted 2026-12-01 (Twilio ContentSids)

Sender whatsapp:+13434594450 (ONLINE, "Ottawa Ideal Homes"). Content type twilio/card; status as of submission.

| Template | Category | ContentSid | Status |
|---|---|---|---|
| oih_showing_confirmation | Utility | HXd8b1d7eec9e1fb1194582bb5e6aef3af | APPROVED 2026-12-01; SID saved in Admin |
| oih_showing_follow_up | Utility | HX72826cfbd0b84eaf0509e8bf3d0f2875 | APPROVED 2026-12-01; SID saved in Admin |
| oih_new_listing_match | Marketing | HX690164a9bd9bbafff8ba8c14a73e4bba | APPROVED 2026-12-01; SID saved in Admin |
| oih_document_ready | Utility | HX0f6053a6cd987797a1cbcd70b091a925 | APPROVED 2026-12-01, Meta re-categorised it as Marketing (about $0.030/msg instead of $0.0084); SID saved in Admin |
| oih_conversation_check_in | Utility | HXd1c41a3f932fed8a3f0c41cbf53673cf | APPROVED 2026-12-01; SID saved in Admin |
| oih_appointment_reschedule | Utility | HX34b9baf52354bfa2d729a945840550cd | APPROVED 2026-12-01; SID saved in Admin |
| oih_market_update | Marketing | HX78131aca587cbda5f6ae2e88d1522b03 | APPROVED 2026-12-01; SID saved in Admin |
| oih_new_lead_reply | Utility | HXe9c2b0dfd779fd87fa3b3c5595ad81a6 | APPROVED 2026-12-01; SID saved in Admin |
