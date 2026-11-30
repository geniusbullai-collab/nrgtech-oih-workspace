# WhatsApp message templates for Ottawa Ideal Homes (NRG Agent, Twilio): v1 draft

Drafted 2026-11-30 by Content for Rome. Status: **draft, not submitted.** Roozbeh submits in Twilio; Narges approves the wording first.

- **Sender:** +1 343 459-4450, display name "Ottawa Ideal Homes". It is Twilio-hosted, under the NRGTech WABA.
- **Language:** English (`en`) only. This was the v1 decision.
- **Voice:** OIH. Warm, plain and short. First person, signed "Narges". No prices, no emoji, no links.

## Why templates

WhatsApp lets a business send free-form messages only within 24 hours of the client's last message. Outside that window, the business may only open the conversation with an approved template. Once the client replies, a new 24-hour window opens, and Narges answers normally from NRG Agent.

Every template below is built to do one thing: get a reply, so that Narges is back inside the window.

## Before anything is sent

1. **Consent.** Before any template goes out, the client must have given express consent to hear from Narges on WhatsApp. This is required by both CASL and Meta's opt-in rule (sources below). Consent recorded "not stated" in FUB does not count.
2. **The NRG Agent build is not live yet.** Code brief H adds WhatsApp send and receive in NRG Agent, and it is not built yet (`_team/projects/nrg-agent.md`). These templates can be submitted and approved now. They cannot be sent from NRG Agent until brief H ships.
3. **Narges taps every send.** Templates go out as drafts on her approval card, the same as SMS and email.

## The templates

All names carry an `oih_` prefix. The NRGTech WABA may later host other tenants' numbers, and the prefix keeps the names from colliding.

### 1. `oih_showing_confirmation`: Utility
**Purpose:** confirms a showing the client asked for. The same template doubles as the day-before reminder. Meta rejects near-duplicate templates, so one template is safer than two.

**Content type:** `twilio/quick-reply`

**Body:**
```
Hi {{1}}, this is to confirm your showing at {{2}} (MLS® {{3}}) on {{4}} at {{5}}. If anything changes, just reply here.

Narges
```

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

**Content type:** `twilio/quick-reply`

**Body:**
```
Hi {{1}}, thank you for coming to see {{2}} (MLS® {{3}}) with me. What did you think? If you have any questions about the home, just reply here.

Narges
```

**Samples:**

| Variable | Sample value |
|---|---|
| {{1}} | Sarah |
| {{2}} | 123 Maple Avenue, Kanata |
| {{3}} | X12345678 |

**Buttons:** `I'd like to talk` · `Not the one for me`

### 3. `oih_new_listing_match`: Marketing
**Purpose:** tells a buyer about a new listing that matches the criteria they gave Narges.

**Content type:** `twilio/quick-reply`

**Body:**
```
Hi {{1}}, a new listing matches the search you shared with me: {{2}} (MLS® {{3}}). Would you like the details or a time to see it?

Narges

Reply STOP to opt out.
```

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

**Content type:** `twilio/quick-reply`

**Body:**
```
Hi {{1}}, I've emailed you {{2}} to review. Have a look when you can, and reply here if you'd like to go through it together.

Narges
```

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

**Content type:** `twilio/quick-reply`

**Body:**
```
Hi {{1}}, I have an update on your question about {{2}}. Reply to this message and we can continue our conversation here.

Narges
```

**Samples:**

| Variable | Sample value |
|---|---|
| {{1}} | Sarah |
| {{2}} | condo fees in Westboro |

**Buttons:** `Yes, go ahead`

**Note:** this template is Utility only because it is tied to the client's own open question.
- Do not use it as a general "just checking in" nudge.
- If Meta reclassifies it as Marketing, resubmit it as Marketing with "Reply STOP to opt out." added before the signature.

### 6. `oih_appointment_reschedule`: Utility
**Purpose:** proposes a new time for an existing showing or meeting.

**Content type:** `twilio/quick-reply`

**Body:**
```
Hi {{1}}, our {{2}} on {{3}} needs a new time. Would {{4}} work for you? Reply here and I'll confirm, or suggest a time that suits you better.

Narges
```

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

**Content type:** `twilio/quick-reply`

**Body:**
```
Hi {{1}}, my Ottawa market update for {{2}} is ready, based on the latest monthly figures. Would you like me to send you a copy?

Narges

Reply STOP to opt out.
```

**Samples:**

| Variable | Sample value |
|---|---|
| {{1}} | Sarah |
| {{2}} | November |

**Buttons:** `Yes, send it` · `Not right now`

## Paste table for Twilio's Content Template Builder

Each template is set up the same way in Twilio:
- Console → Messaging → Content Template Builder → Create new.
- Language: English.
- Content type: Quick reply.
- Click "Save and submit for WhatsApp approval", then pick the category shown.

| Template name | Category | Lang | Body | Variable samples | Quick-reply buttons |
|---|---|---|---|---|---|
| oih_showing_confirmation | Utility | en | Hi {{1}}, this is to confirm your showing at {{2}} (MLS® {{3}}) on {{4}} at {{5}}. If anything changes, just reply here.⏎⏎Narges | 1=Sarah; 2=123 Maple Avenue, Kanata; 3=X12345678; 4=Saturday, December 6; 5=2:30 p.m. | See you then / I need a new time |
| oih_showing_follow_up | Utility | en | Hi {{1}}, thank you for coming to see {{2}} (MLS® {{3}}) with me. What did you think? If you have any questions about the home, just reply here.⏎⏎Narges | 1=Sarah; 2=123 Maple Avenue, Kanata; 3=X12345678 | I'd like to talk / Not the one for me |
| oih_new_listing_match | Marketing | en | Hi {{1}}, a new listing matches the search you shared with me: {{2}} (MLS® {{3}}). Would you like the details or a time to see it?⏎⏎Narges⏎⏎Reply STOP to opt out. | 1=Sarah; 2=45 Birch Crescent, Orléans; 3=X12345679 | Send me the details / Book a showing |
| oih_document_ready | Utility | en | Hi {{1}}, I've emailed you {{2}} to review. Have a look when you can, and reply here if you'd like to go through it together.⏎⏎Narges | 1=Sarah; 2=the updated offer | Got it, thanks / Let's go through it |
| oih_conversation_check_in | Utility | en | Hi {{1}}, I have an update on your question about {{2}}. Reply to this message and we can continue our conversation here.⏎⏎Narges | 1=Sarah; 2=condo fees in Westboro | Yes, go ahead |
| oih_appointment_reschedule | Utility | en | Hi {{1}}, our {{2}} on {{3}} needs a new time. Would {{4}} work for you? Reply here and I'll confirm, or suggest a time that suits you better.⏎⏎Narges | 1=Sarah; 2=consultation; 3=Tuesday, December 9; 4=Wednesday, December 10 at 6 p.m. | That works / Suggest another time |
| oih_market_update | Marketing | en | Hi {{1}}, my Ottawa market update for {{2}} is ready, based on the latest monthly figures. Would you like me to send you a copy?⏎⏎Narges⏎⏎Reply STOP to opt out. | 1=Sarah; 2=November | Yes, send it / Not right now |

⏎ means "press Enter" (a line break). The sample names and addresses are fictional placeholders, as Meta's review requires.

## Rule check (every template)

| Rule | Result |
|---|---|
| No variable at the start or end of the body | Pass. Every body starts with "Hi" and ends with "Narges" or the STOP line. |
| No adjacent variables | Pass. Every pair of variables is separated by words, for example "{{4}} at {{5}}". |
| Variables numbered in order, no gaps | Pass |
| At least 2x+1 fixed words for x variables (Twilio's rule) | Pass. The tightest template is #1: 5 variables need 11 fixed words, and it has 22. |
| Quick-reply labels of 25 characters or fewer | Pass. The longest, "Suggest another time", is 20. |
| No URLs, no shorteners, no wa.me links | Pass. There are no links at all. |
| Marketing templates carry an opt-out | Pass. #3 and #7 say "Reply STOP to opt out." |
| No emoji, no prices, no guarantees | Pass |
| Canadian spelling, MLS® with every address, no client-sensitive fields | Pass. #1, #2 and #3 put the MLS® number after the address. |

## Category and price notes

**Utility.** Utility must meet two conditions:
- it is non-promotional, with no promotional or persuasive intent;
- it is specific to, or requested by, the user (or essential to them).

Any mixed or unclear content becomes Marketing, and Meta may override the category Narges picks.

That gives 5 Utility templates and 2 Marketing ones:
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
- **Twilio content types:** https://www.twilio.com/docs/content/content-types-overview
  - `twilio/text` and `twilio/quick-reply` need approval for messages sent outside the window.
  - Quick-reply labels can be up to 25 characters on WhatsApp.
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
  - The footer is limited to 60 characters.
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

## Appendix: new-lead first reply (not in the v1 set)

Brief H planned a "new-lead first reply" template. It is not one of the seven above. If Roozbeh wants it, here is a draft:

**Name:** `oih_new_lead_reply`

**Category:** Utility. It answers the client's own website inquiry.

**Body:**
```
Hi {{1}}, thank you for reaching out about {{2}}. This is Narges from Ottawa Ideal Homes. When is a good time for a quick call?
```

**Samples:**

| Variable | Sample value |
|---|---|
| {{1}} | Sarah |
| {{2}} | your Home Evaluation |

**Buttons:** `Today works` · `Later this week`

This template is safe to send only when the inquiry form captured WhatsApp consent.
