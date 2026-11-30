# WhatsApp for Ottawa Ideal Homes on NRG Agent — owner steps (Meta verified 2026-11-09)

Plan already agreed in memory: the WhatsApp number is the existing Twilio number +1 (343) 459-4450, hosted by Twilio
(so SMS and WhatsApp share one number and one webhook pattern), display name "Ottawa Ideal Homes", under the verified
NRGTech Meta business. The code side (webhook, templates, consent rule, inbox) is brief H for the deployment chat; the
steps below are yours and can start now, before the build.

## A. Register the number as a WhatsApp sender (Twilio Console, ~15 minutes + Meta approval)
1. console.twilio.com → Messaging → Senders → **WhatsApp senders** → "Create new sender".
2. Choose the number +1 343 459-4450. Twilio opens Meta's embedded sign-up: log in with the Facebook account that
   owns the verified NRGTech business, pick the **NRGTech** business (not a new one), and let it create a WhatsApp
   Business Account (WABA) named "NRGTech".
3. Display name: **Ottawa Ideal Homes**. Category: Real estate. Description: "Narges Shahsavarani, Royal LePage Team
   Realty. Replies by Narges." Profile photo: the OIH logo. Address: the Royal LePage office address.
4. Finish. The sender shows "Pending" until Meta approves the display name (hours to 2 days). Nothing else to do here.
   If Meta asks for a verification code by SMS or voice on that number, tell the chat: the number is on Twilio, so the
   code arrives in Twilio's Messaging logs (Monitor → Logs → Messaging), not on a phone.

## B. Business profile and policy settings (Meta Business Suite → WhatsApp Manager)
5. business.facebook.com → WhatsApp Manager → Account tools → Phone numbers: confirm +1 343 459-4450 "Connected".
6. Message templates: the deployment chat will write the first three (new-lead first reply, showing confirmation,
   follow-up after 24 h) and you submit them in WhatsApp Manager → Message templates. Template approval takes minutes
   to a day.
7. Payment method: WhatsApp conversations are billed by Meta through Twilio; nothing to add in Meta, Twilio bills it.

## C. When the sender shows "Online" / "Connected"
8. Tell the OIH onboarding chat "WhatsApp sender approved". Brief H then goes to the deployment chat (or it reads it
   from the briefs file), builds the webhook and templates, and hands you the deploy.

## Rules that carry over (from the OIH decisions)
- Narges taps every send; WhatsApp replies are drafts first, like email and SMS.
- Outbound WhatsApp to a client who has not messaged first needs an approved template AND express consent (CASL).
- 24-hour rule: free-form replies only within 24 h of the client's last message; otherwise a template.
