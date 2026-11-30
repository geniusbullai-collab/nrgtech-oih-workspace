# Seller automations — email templates, PDF headings and app microcopy

_Content, 2026-11-23, for Rome (chat 3, NRG Agent seller automations, Phase A). Words only: nothing here is wired or sent. Tenant 1 = Ottawa Ideal Homes; the sender is Narges's own Outlook address and her existing signature (name, REALTOR®, Royal LePage Team Realty, Brokerage, 1723 Carling Avenue, phone, email, site) is appended automatically, so no template below carries a signature block._

## How to read this file
- Merge fields are `{curly_braces}`. Anything in a field is deterministic data from the showing log, the listing record or the MLS® feed. The model writes only `{feedback_summary}`, `{market_paragraph}` and `{agent_note}`, and only from numbers it is given.
- Voice rules applied: OIH (calm, plain, first person from Narges), Canadian spelling, MLS® with the ®, never "appraisal", "cash back", "free money", "guaranteed", no emoji, no exclamation marks, one call to action per email.
- Word counts are of fixed copy only (merge fields counted as one word each).

---

## 1. F1 — Feedback ask to the showing agent

**Who gets it.** The buyer's agent (a fellow REALTOR®) who showed one of Narges's listings about two hours earlier, parsed from the ShowingTime confirmation or feedback-request email. Agent to agent, no pitch, no pressure, no pricing opinion from our side.

**When it does NOT go out** (for Tech/AI Model): feedback already arrived through ShowingTime before the two-hour mark; the showing was cancelled or marked no-show; the agent has replied "no thanks" to any earlier ask (per-agent flag, permanent); the agent is Narges herself or a team member; more than one showing by the same agent on the same day (one email covering both, listing both times).

### 1a. First ask

Subject line options (pick one as default; all three are under 45 characters):

```text
1. Your thoughts on {address}?
2. Thanks for showing {address}
3. {address}: a quick word from your buyers?
```

Body (83 words including the opt-out line):

```text
Subject: Your thoughts on {address}?

Hi {agent_first_name},

Thank you for showing {address} at {showing_time_local}. When you have a moment, I would value your clients' honest take:

- Their overall impression of the home
- How they felt about the price
- Whether there is any interest in a second look or an offer

A line or two is plenty, and it helps my sellers make good decisions. Listing details: {listing_link}

I share your comments with my sellers, along with your name and brokerage. If you'd rather not get these notes from me, reply "no thanks" and I won't follow up again.
```

Notes:
- `{seller_first_name}` is deliberately not used. The buyer's agent gains nothing from it, and keeping seller names out of outbound automation is the OIH rule.
- `{showing_time_local}` renders as "2:00 pm today" or "6:30 pm yesterday" (Ottawa time), never a bare timestamp, so a late-evening showing whose email crosses midnight still reads right.
- The last line is the opt-out. It reads as courtesy rather than legal text, and "no thanks" is a two-word reply that the parser can match (also accept "unsubscribe", "stop", "no feedback").

### 1b. Gentle reminder, two days later, no reply

Send as a reply in the same thread (subject becomes "Re: Your thoughts on {address}?") so the agent sees the first note underneath. 47 words.

```text
Subject: Re: Your thoughts on {address}?

Hi {agent_first_name},

A quick follow-up on {address} ({showing_time_local}). Even a one-line impression from your clients, on the home or the price, would help my sellers. If they have moved on, that is useful to know too.

Reply "no thanks" and this is my last note on it.
```

Only one reminder, ever, per showing. No third message.

### 1c. Thank-you when feedback arrives (optional, two lines)

Reply in the same thread. Send only if the feedback came by email reply (not through ShowingTime's own form, which has its own acknowledgement).

```text
Subject: Re: Your thoughts on {address}?

Thank you, {agent_first_name}, that is helpful and I have passed it along to my sellers. If your clients' plans change, I am a call away.
```

### 1d. Compliance line for F1 (business-to-business)

Narges's identification (name, brokerage, mailing address, phone, email) is already in the appended signature, which covers the CASL identification requirement. The natural-language opt-out line in 1a and 1b is the unsubscribe mechanism; it must actually work (a "no thanks" reply flips a permanent per-agent flag, and the thank-you in 1c is still allowed because it is a reply to their message, not a new ask). Research is confirming the CASL position for agent-to-agent feedback requests; the templates are written to be compliant either way, so nothing changes if the answer is "exempt".

---

## 2. F2 — Weekly seller report email

**Who gets it.** Each seller client with an active listing agreement who is opted in (per-seller toggle, default on at listing start, Narges confirms). Monday morning Ottawa time by default; the week covered is the previous Monday to Sunday. The PDF (section 3) is attached. One call to action: reply to the email.

**Why this section order.** The seller's first question is "did anyone come and what did they say", so showings and feedback lead. The market and competition sections answer the second question, "why", and Narges's note turns both into "so what we do next". I kept the brief's order and added one optional line, "at a glance", under the opener, because days on market, showings to date and list price are the three numbers sellers quote to each other and they belong above the fold. Drop it if Rome prefers the exact brief.

Merge fields: `{seller_first_name}` (both first names joined with "and" when there are two sellers), `{address}`, `{mls_number}`, `{week_label}` (e.g. "17–23 November"), `{showing_count}`, `{showings_to_date}`, `{days_on_market}`, `{list_price}`, `{showing_rows}`, `{feedback_summary}`, `{market_paragraph}`, `{area}`, `{competing_list}`, `{sales_list}`, `{agent_note}`, `{next_step}`, `{unsubscribe_link}`.

Subject (primary, plus an alternative):

```text
Primary:     {address}: your weekly update, {week_label}
Alternative: Your week at {address} ({week_label})
Preheader:   {showing_count} showings this week, {feedback_count} with feedback. Full report attached.
```

### 2a. Standard week (about 140 words of fixed copy, excluding the indented build notes)

```text
Subject: {address}: your weekly update, {week_label}

Hi {seller_first_name},

Here is how {address} did this week, what buyers said, and what is moving around you. The full report is attached as a PDF, and I am one reply away if anything in it raises a question.

At a glance: day {days_on_market} on the market, {showings_to_date} showings so far, listed at {list_price}.

THIS WEEK'S SHOWINGS ({showing_count})
{showing_rows}
   Each row: {day}, {time} — {agent_brokerage}: "{feedback_quote}"  |  or  — No feedback yet

WHAT BUYERS SAID
{feedback_summary}
   (Two or three plain sentences the assistant writes from the quotes above and nothing else. When no feedback has come in: "No feedback has reached me yet for this week's showings. I have asked each agent and will pass along what they say.")

YOUR MARKET THIS WEEK
{market_paragraph}
   (Shape: "In {area} this week, {area_new_listings} homes came on the market and {area_sales} sold. Homes that sold took an average of {area_avg_dom} days to sell, and the median sale price was {area_median_price}. Across Ottawa, the Ottawa Real Estate Board's {oreb_month} report puts the median at {oreb_median} with {oreb_median_dom} median days on market." Numbers come from the MLS® feed and the saved OREB month; the assistant does not predict or advise here.)

NEW COMPETING LISTINGS
{competing_list}
   Each row: {address}, MLS® {mls_number} — listed at {list_price}, {beds} bed, {baths} bath, {dom} days on market
   When empty: "No comparable homes came on the market near you this week."

RECENT SALES NEARBY
{sales_list}
   Each row: {address}, MLS® {mls_number} — sold {sold_price} on {sold_date}, {dom} days on market
   When empty: "No comparable homes sold near you this week."

A NOTE FROM ME
{agent_note}
   (One paragraph the assistant drafts from this week's data for Narges to edit: what the numbers suggest and what she recommends, in her voice. Never a price promise, never "guaranteed".)

NEXT STEP
{next_step}
   (One sentence, e.g. "Let's talk on Tuesday about the feedback on the kitchen." or "No change this week; we hold course.")

Reply to this email with any question, or to tell me if you would like something handled differently.

You're receiving this weekly report because {address} (MLS® {mls_number}) is listed with me at Ottawa Ideal Homes, Royal LePage Team Realty. To stop the reports, reply "stop reports" or use this link: {unsubscribe_link}. Your listing is not affected.
```

Formatting notes for Design/Tech: the section labels above are shown in the OIH email shell as small-caps slate (#6E6E73) eyebrows over off-black text, matching `brandedEmailShell`; the MLS® line sits under every address, as on the site; sold prices appear only in this email and PDF to the seller client under agreement, never in anything forwardable from the public site.

### 2b. Variant: no showings this week

Replace the opener's second half and the first two sections; everything else as 2a.

```text
Hi {seller_first_name},

A quieter week at {address}: no showings between {week_start} and {week_end}. That happens, and the rest of this report shows what moved around you so we can read it together. The full report is attached as a PDF.

At a glance: day {days_on_market} on the market, {showings_to_date} showings so far, listed at {list_price}.

THIS WEEK'S SHOWINGS (0)
No showings were booked this week.

WHAT BUYERS SAID
Nothing new this week. Earlier feedback is summarised in the attached report.
```

The `{agent_note}` for this variant should say plainly what Narges proposes (fresh photos, a price conversation, a weekend open house) or that she recommends holding course; the assistant drafts, she decides.

### 2c. Variant: first report after the listing goes live

Replace the opener; the "at a glance" line and the sections stay.

```text
Hi {seller_first_name},

Welcome to your first weekly update for {address}. Every Monday I will send you this: who came through, what their agents told me, what is happening in {area}, and what I suggest we do next. The full report is attached as a PDF each time, so you always have the history in one place.
```

Add under NEXT STEP, once: "If you would prefer a different day, or no email at all, just reply and I will change it."

### 2d. Variant: an offer came in this week

One line inserted directly under the opener, before "at a glance". The rest of the report still goes out so the seller has the context.

```text
First, the news you already know: an offer was received on {offer_date}. We are handling it together outside this report, and nothing below changes that conversation.
```

If the listing is sold firm or conditionally sold, the weekly report stops (status change, not a variant); Narges's own note or a personal email takes over.

### 2e. CASL position for F2 (for the record)

The seller is an existing client under a written listing agreement, so this is a message about that service relationship. The identification is in the appended signature; the final paragraph of 2a is the unsubscribe sentence in OIH's wording (mirrors the site's "You're receiving this because ..." footer). Both the reply keyword and the link must work, and stopping the report must never touch the listing or any other email she sends them.

---

## 3. PDF report — cover and section headings

Built by the same document engine as the CMA (`cma_report` in `nrg-ai/src/b0_docs.js`), so the headings follow its register: short noun phrases, sentence case, "At a glance" first, "Method and notes" last.

```text
Cover
  Title:     Weekly Seller Report
  Subtitle:  {address}
  Line 3:    MLS® {mls_number}
  Client:    Prepared for {seller_full_names}
  Date line: Week of {week_label} · prepared {report_date}
  Footer:    Narges Shahsavarani, REALTOR® · Ottawa Ideal Homes · Royal LePage Team Realty, Brokerage

Sections (in order)
  1. At a glance
       KPIs: Showings this week · Showings to date · Days on market · List price
  2. This week's showings
       Table: Day · Time · Brokerage · Feedback
  3. What buyers said
       {feedback_summary}; below it a short "Themes so far" list when three or more pieces of feedback exist across the listing's life
  4. Your market this week
       KPIs for {area}: New listings · Sales · Average days on market · Median sale price
       Paragraph {market_paragraph}; Ottawa-wide OREB figures as a second KPI row labelled "Ottawa, {oreb_month} (OREB)"
  5. New competing listings
       Table: Address (MLS® number beneath) · List price · Beds · Baths · DOM · Listed on
  6. Recent sales nearby
       Table: Address (MLS® number beneath) · Sold price · List price · DOM · Sold on
       Optional bar chart "Sold prices" as in the CMA
  7. A note from Narges
       {agent_note}
  8. Next steps
       Bullets from {next_step} plus up to two standing items
  9. Method and notes
       Note 1: "Showings and feedback come from ShowingTime notifications received by Narges Shahsavarani and from agents' replies, as of {report_date}. Market figures come from her MLS® feed for {area} over the seven days to {week_end}, and city-wide figures from the Ottawa Real Estate Board's {oreb_month} report. Where the feed withholds a sold price, the list price is shown and marked."
       Note 2: "This report is prepared for the seller of {address} under their listing agreement with Royal LePage Team Realty, Brokerage, and is for their use. It is a summary of market activity, not an opinion of value and not an appraisal. Information is believed accurate but should be verified; MLS® is a trademark of The Canadian Real Estate Association."
```

Note 2 keeps "not an appraisal" exactly as the CMA does and avoids "guaranteed" (the CMA's "not guaranteed" phrasing is fine there but tripped the banned-word scan on OIH pages before, so this wording sidesteps it).

---

## 4. App microcopy (what Narges sees)

All labels are under 40 characters; card bodies may run longer. Button vocabulary matches the app's existing Send / Dismiss pattern.

### 4a. Today cards

```text
F1 card
  Title:     Feedback ask ready: {short_address}          (e.g. "Feedback ask ready: 251 Tofino")
  Sub:       To {agent_name}, {agent_brokerage} · showed {showing_time_local}
  Buttons:   Send · Edit · Skip
  After Send:   Sent {time} · waiting on a reply
  Reply in:     Feedback in from {agent_first_name}       (tap opens the quote + Thank button)
  Reminder due: Reminder ready: {short_address}           (buttons Send · Skip)
  Opted out:    {agent_first_name} asked for no follow-ups (no buttons; informational, dismissable)

F2 card
  Title:     Weekly report: {short_address}
  Sub:       For {seller_first_names} · {week_label} · {showing_count} showings
  Buttons:   Preview · Send · Skip
  After Send:   Sent {day} {time} · PDF attached
  Offer week:   Weekly report: {short_address} (offer week)
  No showings:  Weekly report: {short_address} · 0 showings

Autopilot on (either card)
  Title stays; sub gains "Sends by itself at {time} unless you skip"; buttons become Edit · Skip.
```

### 4b. Push notifications (title is always "NRG Agent")

```text
F1 ready:        Feedback ask for {short_address} is ready to send.
F1 autopilot:    Feedback ask for {short_address} went to {agent_first_name}.
F1 reply:        {agent_first_name} sent feedback on {short_address}.
F1 reminder:     Two days, no reply on {short_address}. Reminder is ready.
F2 ready:        Weekly report for {short_address} is ready to preview.
F2 autopilot:    Weekly report for {short_address} went to {seller_first_names}.
F2 bounced:      Weekly report for {short_address} didn't deliver. Tap to check.
```

### 4c. Settings (new "Seller automations" group under the existing Autopilot section)

```text
Group heading:   Seller automations

Feedback emails                      toggle  (sub: "Ask the buyer's agent for feedback two hours after each showing.")
  Reminder after two days            toggle  (sub: "One gentle follow-up if there is no reply. Never more than one.")
  Thank the agent when feedback lands toggle (sub: "Two lines, only when they replied by email.")
Autopilot                            choice  Ask me first · Send by itself
                                             (sub for Send by itself: "Each email still appears on Today for a few minutes so you can skip it.")

Weekly report                        toggle  (sub: "One email and PDF per seller every week: showings, feedback, their market, competing listings and recent sales.")
  Report day                         choice  Monday · Tuesday · Wednesday · Thursday · Friday · Saturday · Sunday   (default Monday)
  Report time                        choice  7:00 am · 8:00 am · 9:00 am   (Ottawa time; default 7:00 am)
  Autopilot                          choice  Preview first · Send by itself
  Per listing (on each seller client's page):
     Weekly report for {short_address}   toggle (default on)
     Pause until {date}                  link   (for holidays or an offer in progress)

Empty state (no active listings):   "No active listings yet. Reports start the week after a listing goes live."
```

### 4d. Short confirmations and errors

```text
Sent to {agent_first_name}.                   Skipped. It won't come back.
Report sent to {seller_first_names}.          Preview opens as PDF.
Couldn't send: Outlook isn't connected.       Couldn't build the report: no market data for {area} yet.
```

---

## 5. Persian (not written; what a variant would involve)

A Persian version is only relevant for F2, since F1 goes to Ottawa agents in the language of the listing and ShowingTime (English). For F2 it would mean: a per-seller language setting (Narges chooses at listing start), Persian versions of the 2a opener, the eight section labels, the four variant paragraphs, the next-step and unsubscribe sentences, and Persian instructions to the model for `{feedback_summary}`, `{market_paragraph}` and `{agent_note}` (feedback quotes from agents stay in English, quoted, with a one-line Persian lead-in); numbers, addresses and MLS® numbers stay in Latin digits and English; dates in the Gregorian calendar with Persian month names. The PDF would need right-to-left paragraphs, a Persian-capable font embedded in the document engine (Vazirmatn or similar; Inter has no Arabic script), mirrored table alignment, and left-to-right islands for addresses, prices and the MLS® line. The email shell is table-based and would need `dir="rtl"` on the body cells only, keeping the signature left-to-right. Roughly: half a day of content once the English is final, and a Design/Tech piece for the RTL PDF that should be sized separately. Rome should ask Roozbeh whether Narges wants this for her Persian-speaking sellers before anyone builds it.

---

## 6. Facts relied on and where they were checked
- OIH voice, banned words and footer wording: `_team/PLAYBOOK.md` §8–9; `brandedEmailShell` and `emailSignatureHtml` in the root `worker.js` (lines ~1376–1460), which append name, REALTOR®, Royal LePage Team Realty, Brokerage, 1723 Carling Avenue, phone, email and site; the shell's existing "You're receiving this because ..." footer is the model for 2a's last paragraph.
- Market-update tone and which OREB figures exist: `OTTAWA_MARKET_DEFAULT`, `MARKET_UPDATE_TEXT_FIELDS` and `MARKET_UPDATE_SYSTEM_PROMPT` in `worker.js` (~44138–44330); the HAIPA `get_market_update` tool returns month label, headline, summary, buyer/seller takeaways and the figures (median, average, HPI, sales, new listings, active, months of inventory, median DOM, sale-to-list, benchmarks). No figures are quoted in the templates.
- CMA heading register: `agCmaCreate` spec in `nrg-ai/src/b0_docs.js` (~619–634): "At a glance", "Subject property", "Sold comparables", "Active competition", "Pricing recommendation", "Next steps", "Method and notes", and its "not an appraisal" note.
- Existing app vocabulary: Autopilot card and ladder text, Send/Dismiss buttons in `nrg-ai/src/b0_agent_client.js` (~789–796); push title "NRG Agent" in `b0_agent_app.js` (~1923).
- Narges's own ask: `_team/briefs/2026-11-23-narges-feedback/narges-feedback-2026-11-23.txt` lines 56–66 (two hours after the showing; showings + feedback, market update for their area, competing listings, recent sales).
- Occasion-greeting voice (first person, "All the best, Narges", no pitch): `openOccasionGreeting` in `worker.js` (~28826).

## 7. Open questions
For Roozbeh: (1) Persian variant for F2, yes or no (section 5). (2) Should the seller report show the buyer agent's name or only their brokerage in the showings table? Templates default to brokerage only; ShowingTime's own seller reports show the name. (3) Keep the optional "at a glance" line, or follow the brief's order exactly? (4) Default autopilot for F1: the app's rule is "asks first for anything a client would see"; a buyer's agent is not her client, so F1 could reasonably default to "send by itself" once she has approved the first few. Her call.
For Narges (through Rome): (5) Her preferred report day and time (templates assume Monday 7:00 am). (6) Whether she wants the two-day reminder on by default.
For Research: (7) Confirm the CASL position on agent-to-agent feedback requests; the templates already carry identification and a working opt-out either way.

## 8. What the next disciplines need
- **UI/UX:** cards, buttons and settings in section 4 are proposed labels; fit them to the Today and Settings layouts and the per-client page.
- **Design:** the PDF cover and section styling (section 3) in the CMA's visual family; the email keeps `brandedEmailShell` and needs only the eyebrow style for section labels and a compact two-column KPI row for "at a glance".
- **AI Model:** the three model-written fields and their guardrails (section 2a notes; no numbers the model was not given, no predictions, no banned words), plus the "when it does NOT go out" rules in section 1.
- **Tech:** merge fields listed in section 2 are the data contract; the opt-out keywords ("no thanks", "stop reports") and `{unsubscribe_link}` must flip real flags in D1; `{showing_time_local}` is a relative Ottawa-time phrase, not a timestamp.


_2026-11-25 (Roozbeh): F1 first note adds the disclosure sentence "I share your comments with my sellers, along with your name and brokerage." before the opt-out line._
