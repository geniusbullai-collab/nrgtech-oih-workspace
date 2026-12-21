# Two emails: "NRG Agent is ready" (Eduardo) and "what the website needs" (Chris)

_Drafted 2026-12-21 for Roozbeh. Not sent. Send from info@nrgtech.ca. Addresses are in Eduardo's Dec 5 email in the proposal thread. Fill in or delete the [brackets] before sending._

---

## Email 1: to Eduardo

**To:** Eduardo · **Cc:** Elisabeth, Narges
**Subject:** Your NRG Agent is ready: onboarding starts after the holidays

Hi Eduardo,

Good news before the holidays: everything we promised for the first phase of your proposal is built, tested and live on NRG Agent. Your team's setup is ready for onboarding as soon as you and Elisabeth are back at work in January.

**What's ready for your team (Phase 1)**

- **Every website lead, handled right away.** Each of the forms on andradehometeam.ca reaches NRG Agent the moment it's submitted. NRG Agent creates the contact, sends it to you or Elisabeth, drafts the first reply and alerts your phone.
- **Automatic lead follow-up.** A follow-up plan for each type of lead (for example, a reply the same day, a text the next day, an email on day 3, a check-in on day 7). It stops as soon as the person replies or opts out. Each step waits for your one-tap OK, unless you choose to let that step go out on its own.
- **Every lead copied to BoldTrail.** New leads are copied into BoldTrail automatically, so your CRM stays complete. This replaces what Supabase does for you today.
- **Calendly bookings become leads.** When someone books with you, they appear in NRG Agent with a to-do at the booking time and on that day's schedule. If they reschedule, the to-do moves. If they cancel, you get a follow-up reminder.
- **Birthdays and home anniversaries.** We import them from your BoldTrail contacts. NRG Agent reminds you a week ahead and drafts a personal greeting.
- **Branded checklists and forms.** Buyer and seller checklists and a "dream home" questionnaire, in your colours, that you can send by email or text. Answers go straight into the client's file, with a completed copy saved in their documents.
- **Emails sent from your own domain.** Follow-up emails go out from @andradehometeam.ca, and replies come back to the mailbox you work from. They're properly authenticated, so they don't land in spam.
- **Anti-spam compliance (CASL), in English and French.** Every marketing message carries your details and an easy way to opt out. If a client texts STOP, or ARRÊT / DÉSABONNER in French, it's recorded and they get a confirmation in French. Nobody is messaged again unless they agree.

**Still to come (as in the proposal)**

- **Phase 2:** your listings, listing pages, sold-prices page and AI home evaluations on your website. These start once the MLS® board approves your data agreement, which usually takes 1 to 3 weeks after we file it.
- **Phase 3:** e-newsletter, texting with clients, and English, French, German and Spanish.
- **Phase 4:** e-signature through SkySlope, Canva and voice. These depend on partners, and we'll confirm each one as we go.

**Next steps after the holidays**

1. **Kickoff meeting (one hour, video or at your Carling office).** Please send us two or three times that suit you and Elisabeth in your first week back. In the meeting we'll:
   - go through a few setup questions (who gets which leads, your Calendly plan, your signature details);
   - sign the service agreement;
   - file your MLS® data agreement together, so the approval clock for Phase 2 starts;
   - look at BoldTrail together to find its lead email address and export your contacts.
2. **Access to NRG Agent.** Right after the kickoff, you and Elisabeth each receive an invitation email. To start using it:
   - Open **app.nrgtech.ca** on your phone and sign in with the email address the invitation went to.
   - Add it to your home screen. On iPhone: Safari → Share → Add to Home Screen. On Android: Chrome → ⋮ → Install app.
   - Allow notifications, so new leads reach you right away.
   - Start on the **Today** screen: your new leads, drafted replies and the day's schedule. Ask NRG Agent anything in plain words.

   We'll do this with you during the kickoff if you like. Your 14-day free trial starts the day you get access.
3. **Connecting your tools (first two weeks, with us).** We'll work with you and Chris to connect:
   - your website forms;
   - your email domain;
   - BoldTrail;
   - Calendly. For this, please don't email us your Calendly token; we'll set it up together on a call.
   - a local 613 number for texting;
   - your contacts, with their birthdays and anniversaries.

   Each connection is tested before it goes live, and nothing on your website changes until you say go.
4. **Supabase and RealtyNinja.** Please let both renew as usual for now. We'll tell you in writing the exact day each one can be cancelled:
   - Supabase: once leads have been flowing into BoldTrail without a problem for a full week (about the end of January);
   - RealtyNinja: once your new listings pages are live.

I'm also sending Chris a short note today, so he knows what we'll need on the website in January. You're copied on it.

Happy holidays to you, Elisabeth and your families. We're looking forward to getting started.

Roozbeh
NRGTech · info@nrgtech.ca · nrgtech.ca

---

## Email 2: to Chris (website)

**To:** Chris · **Cc:** Eduardo
**Subject:** andradehometeam.ca + NRG Agent: what we'll need on the website in January

Hi Chris,

Thanks for helping Eduardo and Elisabeth with this. NRG Agent is ready for their team, and we'll start connecting it in January, right after the holidays. Here is everything we'll need on the website, so nothing comes as a surprise.

Each step comes with exact instructions, can be tested before it goes live, and is easy to undo. Nothing changes on the live site until Eduardo says go, and we'll be available by phone while you do it.

**1. Website forms → NRG Agent (first week of January, about 30 minutes)**

- **What it does:** every form submission on the site also sends a copy to NRG Agent. The site's current behaviour (the email, Supabase, BoldTrail) stays exactly as it is. The copy is sent after the existing work, it times out after 4 seconds, and it can never make a form fail.
- **What you'll do:**
  1. In Vercel, add one environment variable, `NRG_AGENT_LEAD_KEY`. We'll send its value in a separate message; please don't forward it by email.
  2. Paste one small function (about 30 lines, which we'll send you) at the end of the `/api/contact` handler, and call it once.
  3. Deploy to a **preview** first and submit each form once with a test address we give you. We'll confirm on our side that each one arrived, then you promote it to production.
- **To undo:** delete the environment variable.

**2. Email sending records at GoDaddy (first week of January, about 10 minutes)**

- **What it does:** lets the team's follow-up emails go out from @andradehometeam.ca, properly authenticated, so they don't go to spam.
- **What you'll do:** add three records, which we'll send as a table:
  - one DKIM TXT record;
  - one MX record and one SPF TXT record, both on a `send.` sub-domain.
- **What it doesn't touch:** their Google mail, the root domain's MX and SPF, and the existing DMARC.
- **When it's done:** we tell you once the records show as verified. Nothing is sent before then.
- **To undo:** delete the three records.

**3. Listings sub-domain (one record, January; the page swap comes later)**

- **The record:** one CNAME, `homes` → `customers.nrgtech.ca`. This will serve their listings and sold-prices pages at homes.andradehometeam.ca. We'd like it in early, because the MLS® data agreement names this address and the board checks that it loads.
- **Later (Phase 2, after the board approves, likely February):**
  - replace the RealtyNinja embed and the sold-prices link with ours (one line of script, which we'll send then);
  - point the menu and listing pages to the new pages.
- **Until then:** RealtyNinja stays in place, and it's only cancelled once the new pages are live and checked.

**4. Supabase (end of January)**

- **When:** once NRG Agent has copied every new lead into BoldTrail correctly for a full week.
- **What we'll ask you to do:**
  1. Export the Supabase lead tables to CSV for us, so we can import the history.
  2. Remove the Supabase calls from `/api/contact`.
  3. Cancel the Pro plan.

**Four quick questions, whenever you have a minute (before January is perfect)**

1. Do you manage the GoDaddy DNS for andradehometeam.ca as well as the Vercel project? If not, who does?
2. What does Supabase do today: which forms or tools write to it, and how do leads get from it into BoldTrail (an email address, Zapier, or an API)? We want NRG Agent to do exactly the same.
3. Could you send the field names each form posts to `/api/contact` (or one sample submission per form)? Then the function we send you will match them exactly.
4. Are you available in the first week or two of January for a 30-minute call while you make changes 1 to 3?

Thanks, and happy holidays.

Roozbeh
NRGTech · info@nrgtech.ca · nrgtech.ca
