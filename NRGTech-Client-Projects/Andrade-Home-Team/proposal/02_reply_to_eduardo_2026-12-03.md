# Reply to Eduardo Andrade (draft, from Narges) — 2026-12-03

**To:** Eduardo Andrade (reply in his thread; eduardoa@royallepage.ca)
**Cc (suggested):** Elisabeth Andrade (elisabeth.andrade@royallepage.ca)
**From:** Narges
**Subject:** Re: (keep Eduardo's subject line)
**Attach:** nothing (the proposal is already with him)

---

Hi Eduardo,

That's wonderful news, thank you both, and welcome aboard. Enjoy your vacation.

January is a good time to start the build, and we agree. What we'd suggest is one setup meeting when you're back, before the holidays. A few pieces run on other people's calendars (the board's approval of your MLS® data feed, your website developer), and if we get them moving in December, January starts with everything ready instead of waiting. Nothing in the proposal changes with a January start, and we'll hold your 14-day free trial so it begins when you're actually using NRG Agent, not over the holidays.

**Meeting.** Could you and Elisabeth do **Friday, December 19** or **Monday, December 22**? About an hour, at your office on Carling or by video, whichever you prefer. If neither works, Tuesday the 23rd is open too. Reply with the day and a morning or afternoon preference and we'll send the invite.

**Before we meet (no rush, a few minutes whenever it suits you):**

1. **Your website and domain.** Who looks after andradehometeam.ca today (the site runs on Vercel), and who manages the domain's DNS records (they're at GoDaddy)? An email introduction is all we need. We'll send them the exact changes, and nothing on your live site changes until you say go.
2. **Your email.** Do you mainly work from your @royallepage.ca mailboxes or from @andradehometeam.ca? Both run on Google, and the answer decides how we connect your inbox and calendar.
3. **Your brand files.** Logo (the original vector file if you have it), colours, fonts, headshots and the details you want in your email signature. We build your brand kit and signatures from these.
4. **RealtyNinja and Supabase.** Your renewal dates, so we time the switch-over and you never pay for two tools longer than needed.

**At the meeting we will:**

- Go through the eight kickoff questions from the proposal (page 13) and sign the service agreement.
- Prepare your MLS® data agreement (PropTx IDX/VOW, naming andradehometeam.ca) for your signatures and your Broker of Record's approval. The board usually takes one to three weeks, so filing in December means your feed is ready when we start.
- Look at BoldTrail together to find its lead address (Lead Dropbox) or Zapier option, and export your contacts with birthdays and anniversaries.
- Put NRG Agent on both your phones so you can look around before January.

**Then, in January:** we start your free trial and Phase 1 in the first week (lead follow-up by email and text, every lead copied to BoldTrail, Calendly bookings, birthdays and anniversaries, your branded checklists), live about three weeks later. Phase 2, your own listings and sold-prices pages, follows as soon as the board approves the feed, and RealtyNinja and Supabase can go once their replacements are running.

Have a great trip, and we'll see you in a couple of weeks.

Warm regards,

Narges Shahsavarani
Founder, NRGTech
info@nrgtech.ca · nrgtech.ca

---

## Notes for Roozbeh and Narges (not part of the email)

**Dates.** Eduardo is away until Wednesday, December 17. The email offers Fri Dec 19, Mon Dec 22 and Tue Dec 23. Check Narges's calendar before sending and swap any day she can't do. The proposal is valid until December 24, so a signing on any of those days falls inside it; if it slips to January, confirm in writing that the price and terms still stand.

**What this reply asks of him, and why** (all from the proposal's Onboarding page and the research report `_team/reports/2026-11-25-andrade-domains-gmail-research.md`):
- Website + DNS contact: we need (a) a forward from their contact function `/api/contact` to NRG Agent and our listings script on the listings and sold pages (Vercel/GitHub side), and (b) one CNAME at GoDaddy for `homes.andradehometeam.ca` (Cloudflare for SaaS, free) plus three DNS records later for authenticated newsletter sending (Resend DKIM/SPF; their DMARC is already p=quarantine, so verify before the first send).
- Mailbox: both andradehometeam.ca and royallepage.ca are on Google Workspace (MX checked 2026-11-25; Royal LePage is the admin of royallepage.ca). NRG Agent connects Microsoft 365 today; our Google app is still in Testing (7-day tokens) and Gmail restricted scopes need Google review. The research recommendation is: send from their andradehometeam.ca address through Resend, receive by a Gmail forward to a per-tenant inbound address. **Decision for Roozbeh before the meeting:** commit to that approach for Phase 1 or decide otherwise; the email deliberately promises only "we connect your inbox and calendar", not a Gmail integration.
- Brand files: needed for the brand kit and signatures (proposal, week 0).
- RealtyNinja + Supabase renewal dates: sets the cut-over deadline; Supabase must be exported before cancelling (end of Phase 1), RealtyNinja at the end of Phase 2.

**Open items on our side before the meeting:**
1. "To confirm with NRGTech" box (proposal page 12): if it was not cleared before the PDF went out, the service agreement signed at the meeting must settle the seven items (billing starts day 15 after the trial, 12-month minimum, fair use 1,000 SMS segments + 5,000 newsletter contacts, 2 agents, call-in voice priced later, hosted pages on homes.andradehometeam.ca, dates are targets). Write that agreement.
2. Prepare the PropTx IDX/VOW agreement paperwork naming andradehometeam.ca and homes.andradehometeam.ca, with SimplyRETS as the vendor (we told him "we prepare the paperwork").
3. Create the customer record in nrgtech.ca/admin (Customers) and the NRG Agent tenant for Andrade Home Team (tenant 2), two users, so the phones can be set up at the meeting. Trial access row only when we start the trial in January.
4. Bring the eight kickoff questions and the client question list (`00-requirements.md` §3) as the meeting agenda.

**Not changed by this email:** price ($250/month + HST, 2 agents, French included), the four-phase rollout, the honest limits (NexOne, wake word, OREA via SkySlope, BoldTrail).
