# WhatsApp sender for Ottawa Ideal Homes: owner guide (Twilio + Meta)

> **Update 2026-11-30 (Rome, from Roozbeh's Meta sign-in):** no NRGTech business portfolio is visible to Roozbeh, only "ottawaidealhomes" (plus an old Meta test WABA +1 555-738-7952, ignore it). Use **portfolio = ottawaidealhomes**, choose **"Create a WhatsApp account"** (new WABA), display name **"Ottawa Ideal Homes"**: portfolio and name match, which helps Meta's name review. Where this guide says "NRGTech's verified business", read "ottawaidealhomes". Future tenants: each on their own Twilio subaccount + their own WABA, never this one.

Written 2026-11-30 by Ops for Rome. For: Roozbeh. Decision behind it: "Turn it on now" (Roozbeh, 2026-11-30).

**What this does:** it registers **+1 (343) 459-4450** (OIH's Twilio text number, already live for SMS in NRG Agent) as a WhatsApp Business number. The number goes into a new WhatsApp Business Account under the **verified NRGTech Meta business**, with the display name **Ottawa Ideal Homes**.

**Your time:** about 25 minutes for Part B, plus 5 minutes per template later. Have both of these ready:
- Twilio (info@nrgtech.ca).
- The Facebook login that is an admin of the NRGTech business portfolio.

Use the same browser for everything. Twilio says the Meta pop-up fails if you switch browsers or share its link.

Everything marked **UNVERIFIED** could not be confirmed from Twilio's or Meta's own current documentation. Sources are at the end.

---

## Part A: before you start (2 minutes, nothing to click yet)

1. **Do not install WhatsApp on any phone with this number.** The number must not be registered with the WhatsApp app or the WhatsApp Business app. Registering the number to the platform blocks those apps for it.
2. **Expect one stray text in NRG Agent.** During registration, Meta texts a 6-digit code to the number. The number's SMS webhook already points at NRG Agent, so that text may also show up in Narges's app under Today, Texts, with a push notification. A heads-up to Narges is enough. Rome will list it for cleanup. **UNVERIFIED:** Twilio says it handles the code itself, and it is not documented whether the text also reaches our webhook.
3. **Use the "Text message" option for the code, never "Phone call".** The phone-call route would make you change the number's voice settings to a voicemail-to-email link. There is no reason to touch that.

---

## Part B: register the sender (about 20 minutes)

### Open the WhatsApp senders page

1. Sign in to **console.twilio.com** as info@nrgtech.ca.
2. In the left menu, open **Communications**, then **Numbers & Senders**, then **Overview**, then click the **WhatsApp** tab.
   - If your console looks older, the path is **Messaging**, then **Senders**, then **WhatsApp senders**.
   - Both paths lead to the same page.
3. Click **Create new sender**.

### Pick the number

4. Under "1. Select a phone number to register", choose **Twilio phone number**.
5. In the list, pick **+1 343 459 4450**.
6. Click **Continue**.

### Link the WhatsApp Business Account (Meta pop-up)

7. Under "Link WhatsApp Business Account with your number", click **Continue with Facebook**. A pop-up opens.
   - Keep the Twilio tab open behind it the whole time.
8. In the pop-up, sign in to Facebook, or click **Continue as [your name]**.
9. Read the permissions screen and click **Get started**.
10. **Business portfolio:** pick the existing **NRGTech** portfolio, the verified one. Do **not** create a new portfolio.
11. Check the business details that fill in, and click **Next**.
12. **WhatsApp Business Account:** choose **Create a new WhatsApp Business Account**. Do **not** pick any older or existing one.
    - Twilio warns against WABAs made outside Twilio.
    - A Twilio account can hold only one WABA, so this one will serve every number we add later.
13. Choose **Create a new WhatsApp Business profile**.
14. If the pop-up asks about letting Meta identify order and lead events automatically, leave it **on**, as Twilio's guide does. Click **Next**.
15. **WhatsApp Business account name** (internal, clients never see it): type **NRG Agent**.
    - The name is neutral because later NRG Agent numbers will live in this same account.
16. **Display name** (clients see this): type **Ottawa Ideal Homes**.
    - Type it exactly like that: same capitals, no extra words, no punctuation, no emoji.
17. **Category:** pick **Professional Services**. Meta has no real-estate category; Twilio lets you change this later.
18. Click **Show more options**, then fill in:
    - **Website:** `https://ottawaidealhomes.ca`
    - **Business description:** `Ottawa real estate with Narges Shahsavarani, Sales Representative, Royal LePage Team Realty, Brokerage.`
19. Click **Next**.
20. Do **not** choose **Use a display name only**. Twilio does not support that option.

### Add and verify the phone number

21. Choose **Add a new phone number**.
22. Go back to the Twilio tab. Under "2. Copy the phone number you want to register", click **Copy**.
23. In the Meta pop-up, paste the number and check that it reads **+1 343 459 4450**.
24. For the verification method, pick **Text message**. Click **Next**.
25. Go back to the Twilio tab. Under "3. Verify the selected number with WhatsApp", the 6-digit code appears. Click **Copy**.
26. **If the code does not appear within 2 minutes,** read it from Twilio's message log:
    - Go to **Monitor**, then **Logs**, then **Messaging**.
    - Find the newest **incoming** message **to** +1 343 459 4450. Its body contains the code.
    - (UNVERIFIED: the exact menu names in the current console. Older consoles have this under **Messaging**, then **Logs**.)
    - Second fallback: open NRG Agent on Narges's account, go to **Today**, then **Texts**. The code may be there too (see A2).
27. Paste the code into the Meta pop-up. Click **Next**.

### Finish

28. On **Review Twilio's access request**, click **Confirm**.
29. The pop-up closes by itself. Registration takes a few minutes, then the Twilio page refreshes and the new sender appears.
30. Wait until the sender's status reads **Online**.

### Settings to leave alone today

31. Click the new sender, then **Edit Sender**. Leave **all webhook fields blank** for now (see Part D). Do **not** paste the SMS address there.
32. Leave **Messaging Service** empty.
33. Optional: upload a profile picture. Use the OIH logo, square, at least 640 x 640 px. Design can supply one.
34. Click **Save** only if you changed something. Close the page.

### Tell Rome

35. Send Rome exactly: **"WhatsApp sender live"**. Add the status Twilio shows if it is anything other than "Online".

**What success looks like:** on the WhatsApp senders page, +1 343 459 4450 is listed with the display name Ottawa Ideal Homes and the status Online.

**If something goes wrong:**
- **The pop-up says the number is already registered with WhatsApp:** stop and tell Rome. Someone has put this number on a WhatsApp app.
- **You see an error about a different WABA:** stop and tell Rome. Do not create a second WABA.

---

## Part C: the display name, and will "Ottawa Ideal Homes" pass?

**How Meta checks it:**
- Meta reviews the display name automatically, and it does so when the business first moves up a messaging limit. Meta gives **no review timeframe**.
- Rejection has a cost, per Twilio: the number stays capped at **250 business-started chats per 24 hours**, and Meta may disconnect the sender.

**What Meta looks at:**
- Whether the display name correlates with the portfolio's legal business name (NRGTech).
- Whether the name appears on a working website.
- When the brand and the business differ (an agency, partner or parent company), the relationship "must be evident and clear in both parties' business websites".
- A source note: this rule wording comes from 360dialog's reproduction of Meta's Help Center guidelines. Meta's own Help Center page did not render for us, so treat the exact wording as **UNVERIFIED** from Meta directly. Meta's developer page links to it.

**What is already live (checked today, both 200):**
- ottawaidealhomes.ca: the footer says **"Powered by NRGTech"** with a link to nrgtech.ca.
- nrgtech.ca/case-studies: there is an **"Ottawa Ideal Homes"** card saying it was "built by NRGTech".
- So the relationship is visible on both sites, and "Ottawa Ideal Homes" is exactly the brand on ottawaidealhomes.ca.

**Risk: low to moderate.** The only weak point is the different legal entity. Our case is a vendor and its client, which is not the guidelines' parent-and-subsidiary example.

**Does ottawaidealhomes.ca need to be in the NRGTech portfolio?** Partners say the website must be verified in the business portfolio. Meta's own page does not say so (**UNVERIFIED**). Cheap insurance, a separate task for Ops/Tech, not part of this guide: add ottawaidealhomes.ca as a domain in NRGTech's Business Settings, then Brand safety, then Domains.

**If the name is rejected (fallbacks, in order):**
1. **"Ottawa Ideal Homes by NRGTech"**. This is Meta's own suggested pattern ("X by Company") for a name whose link to the business is not obvious.
   - You change it in WhatsApp Manager: Account tools, then Phone numbers, then the number, then Profile, then Edit display name.
   - Partner docs say there is a 30-day wait between changes after registration (**UNVERIFIED**; Meta's page says 10 changes per 30 days).
2. **Appeal** in WhatsApp Manager. Point to the two web pages above.
3. **Long-term clean fix:** OIH gets its own verified Meta portfolio and joins through NRGTech as a Tech Provider (see Part G). This takes weeks.

Not allowed in any case:
- A person's full name ("Narges Shahsavarani").
- Generic words.
- Anything with "WhatsApp" in it.

---

## Part D: what happens to SMS, and the webhook fields

**Does SMS keep working on the same number?**
- **Expected: yes.** WhatsApp on Twilio is a separate channel on the same number. Inbound WhatsApp arrives addressed as `whatsapp:+13434594450` and has its own webhook, set on the sender.
- Registering does not change the number's SMS webhook, which stays `https://app.nrgtech.ca/api/sms/twilio`.
- Neither Twilio nor Meta states "SMS is unaffected" in so many words, so this is **UNVERIFIED in the docs**.
- **Check after registration:** Roozbeh texts the number from his phone. The text should appear in NRG Agent under Today, Texts, as before. Ops verifies the row and lists it for cleanup.
- Voice is untouched as long as you use the text-message code (step 24).

**Webhook fields on the sender (Edit Sender): leave them BLANK today.**
- Tech's WhatsApp receive route is not deployed yet. If the field pointed at a route that does not exist, the Worker would answer 401 and the messages would be lost.
- Where Twilio sends inbound WhatsApp while the sender webhook is blank is **UNVERIFIED**. Neither Twilio's Senders API page nor its WhatsApp overview says.
- **Never paste the SMS address (`/api/sms/twilio`) into the WhatsApp field.** Today's SMS handler strips everything except digits from the sender's number, so `whatsapp:+1613...` would pass as a normal text. NRG Agent would file the WhatsApp message as an SMS, and Narges's reply would go out as an **SMS**, not WhatsApp. (Code read: `agE164` and `agSmsInbound` in `nrg-ai/src/b0_agent_app.js`, lines 1295 and 1310 to 1336.)

**Proposed URLs for Tech to confirm:**

| Field on the sender | Proposed value | Method |
|---|---|---|
| Webhook URL for incoming messages (`callback_url`) | `https://app.nrgtech.ca/api/whatsapp/twilio` | POST |
| Fallback URL | blank | — |
| Status callback URL (`status_callback_url`) | `https://app.nrgtech.ca/api/whatsapp/status` (optional, for delivered/read/failed) | POST |

**Notes for Tech:**
- Mirror the SMS route. It sits before the sign-in check in the router (around line 3273 of b0). Validate `X-Twilio-Signature` against the exact public URL above. Tenant comes from `To`, after removing the `whatsapp:` prefix.
- Ideally the admin "WhatsApp number" action sets `callback_url` itself through the Senders API, the way the Text-number button sets SmsUrl today. Then Roozbeh never types a URL.
- A one-line guard in `agSmsInbound` (ignore `From` starting with `whatsapp:`) would remove the mis-filing risk above.

---

## Part E: messaging limits and prices

### Limits (Meta, per business portfolio, shared by every number in it)

- The limit counts **unique people you start a chat with** (template messages outside a 24-hour reply window) in any rolling 24 hours. Replies inside an open window do not count.
- New portfolios start at **250**. The steps up are **2,000**, then **10,000**, then **100,000**, then unlimited.
- **Business verification is one of the paths to 2,000.** NRGTech was verified on 2026-11-09, so OIH should start at, or quickly reach, 2,000/day. **UNVERIFIED** until Rome sees it in WhatsApp Manager, under Account tools, Phone numbers, Messaging limit.
- Above 2,000, Meta raises the limit within 6 hours once the portfolio has used half of its limit in 7 days with good quality.
- For Narges's volume (one-to-one client chats) the limit will not bind. It matters later because **every NRG Agent tenant placed in the NRGTech portfolio shares the same pool**.

### Price per message

Meta stopped charging per conversation on 2025-07-01 and now charges **per delivered message from the business**. Messages from clients to the business are free from Meta.

| What Narges sends | Meta fee (USD) | Twilio fee (USD) | Total per message |
|---|---|---|---|
| Reply inside 24 h of the client's last message (service) | **0** for the first **1,000/month per number**, then **$0.0034** | $0.005 | $0.005, then $0.0084 |
| Utility template (appointment, document, follow-up on a deal) | $0.0034 | $0.005 | **$0.0084** |
| Marketing template (newsletter-style, new listing blast) | $0.025 | $0.005 | **$0.030** |
| Authentication template (codes) | $0.0034 | $0.005 | $0.0084 |
| Every message a client sends in | 0 | $0.005 | $0.005 |
| A message that ends "Failed" | 0 | $0.001 | $0.001 |

**What it adds up to for a typical client chat:**
- 1 utility template to reopen the chat, then 4 replies each way: about **$0.05 USD**, roughly **CA$0.07**. The exchange rate is approximate.
- Narges's realistic month (say 40 such chats): under **US$3**.

**Notes:**
- Since **2026-10-01**, utility templates sent inside an open window are no longer free. Service messages are charged beyond 1,000 free per number per month.
- Twilio bills the Meta fee and its own fee from the existing Twilio balance, which is $20 plus auto-recharge. No separate Meta card is needed (as shown on Twilio's pricing page, which lists both fees).

**Source quality:**
- Twilio's $0.005, the $0.001 failed fee, and the $0.0034 utility and service figures come from Twilio's pricing page ("Pricing current as of September 2026").
- The North America marketing rate of $0.025 comes from third-party copies of Meta's 2026-10-01 rate card, not from Meta directly. **UNVERIFIED.** Meta's own pricing page names North America as one region but did not show the figure.
- Meta may change rates only on Jan 1, Apr 1, Jul 1 or Oct 1.

---

## Part F: templates

**Why:** outside 24 hours since the client's last message, Narges can only open a chat with a Meta-approved template.

**Wording:** Content's draft is `_team/reports/2026-11-30-whatsapp-templates.md`. Narges approves the wording first.

**How to submit each template (about 5 minutes each):**
1. In Twilio, go to **Communications**, then **Messaging**, then **Templates**. In the older console: **Messaging**, then **Content Template Builder**.
2. Click **Create new template**.
3. **Template name:** use lowercase letters, numbers and underscores only, e.g. `oih_followup_viewing`. Meta sees this name too.
4. **Language:** English.
5. **Content type:** **Text**.
6. Paste the body from Content's draft. Variables look like `{{1}}`, `{{2}}`.
7. Give every variable a **sample value**, e.g. `{{1}}` = Sarah. Samples are required for WhatsApp approval.
8. **Variable rules:**
   - No variable as the first or last word.
   - No two variables side by side.
   - Number them in order without gaps.
   - At least 2x+1 ordinary words for x variables.
9. Click **Save and submit for WhatsApp approval**.
10. **Category:** **Utility** for transactional follow-ups, **Marketing** for anything promotional. Meta re-categorises a template if it disagrees.
11. **Wait:** Twilio says Meta usually approves within an hour, sometimes up to one business day.
12. Status shows on the Templates list.
13. A submitted template **cannot be edited**. To change wording, create a new one.
14. Submit templates only **after** the sender is Online (Part B). Twilio does not state this order, but it avoids a template with no number to belong to.

When all templates show **Approved**, tell Rome: **"WhatsApp templates approved"**.

---

## Part G: timeline, checks, and one thing to decide later

| Step | Who | How long |
|---|---|---|
| Part B registration | Roozbeh | ~20 min; sender Online within minutes |
| SMS still works check | Roozbeh texts the number; Ops verifies | 2 min |
| Display name review | Meta, automatic | No timeframe published; starts at the first limit step-up |
| Templates | Roozbeh submits, Meta reviews | 5 min each; approval within 1 hour, up to 1 business day |
| WhatsApp receive/send code | Tech (brief H) | in progress, separate |
| Webhook URL set | Tech (preferred, via API) or Roozbeh in Edit Sender | 1 min, after Tech deploys |

**What Ops verifies after Roozbeh says "WhatsApp sender live"** (read-only; Ops needs Roozbeh's OK to use the Twilio key for reads, which today's session could not do):
1. The sender is Online, with display name Ottawa Ideal Homes, and the webhook still blank.
2. The number's SMS webhook is still `https://app.nrgtech.ca/api/sms/twilio`.
3. Roozbeh's test text arrives in NRG Agent.
4. The messaging limit shows in WhatsApp Manager (screenshot from Roozbeh).

**Cleanup list after registration:**
- In Narges's NRG Agent, any client named "Text from (…)" created by the Meta verification text, plus the matching row in `ag_sms`.
- Roozbeh's own test text: the `ag_sms` row (and a client row, if one was created).

**One thing to decide later (it does not block today):**
- Twilio's Self Sign-up guide says independent software vendors "must join Meta's Tech Provider program instead". Twilio also allows only **one WABA per Twilio account**.
- For OIH (our own sister business) on the NRGTech business, Self Sign-up is the practical route today.
- For **paying NRG Agent tenants**, the clean path is the Tech Provider program: each realtor's own Meta business, a Twilio subaccount per tenant, and Meta app approval. Twilio says it "usually take[s] 3-4 weeks".
- Starting it before the first outside tenant asks for WhatsApp avoids putting other brands' names under NRGTech's portfolio.

---

## Sources (checked 2026-11-30)

- Twilio, WhatsApp Self Sign-up: https://www.twilio.com/docs/whatsapp/self-sign-up
- Twilio, Register senders with the API (webhook fields, statuses, SMS code automatic for Twilio numbers): https://www.twilio.com/docs/whatsapp/register-senders-using-api
- Twilio, Tech Provider program (ISV, 3–4 weeks): https://www.twilio.com/docs/whatsapp/isv/tech-provider-program
- Twilio, Content Template Builder: https://www.twilio.com/docs/content/create-templates-with-the-content-template-builder
- Twilio, Content API (approval, no edits after submit): https://www.twilio.com/docs/content/content-api-resources
- Twilio, WhatsApp pricing: https://www.twilio.com/en-us/whatsapp/pricing
- Meta, Pricing (per-message model, Oct 2026 changes, free tier): https://developers.facebook.com/docs/whatsapp/pricing
- Meta, Messaging limits: https://developers.facebook.com/docs/whatsapp/messaging-limits
- Meta, Display names: https://developers.facebook.com/docs/whatsapp/display-names
- Meta, Business profile categories: https://developers.facebook.com/docs/whatsapp/cloud-api/reference/business-profiles
- 360dialog, display name guidelines (reproduces Meta's Help Center rules): https://docs.360dialog.com/docs/waba-management/display-name-guidelines
- Third-party copies of the 2026-10-01 North America rate card: https://blueticks.co/blog/whatsapp-business-pricing-change-2026-per-message, https://nuvia.ai/en/blog/whatsapp-business-api-pricing
