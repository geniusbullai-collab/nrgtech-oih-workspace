# Seller automations: research brief (F1 showing feedback ask, F2 weekly seller report)

_Research, for Rome. Checked 2026-11-23/24. Read-only: no vendor contact, no sign-ups, no emails sent. Every claim below is tagged **[V]** verified from a cited source, **[I]** my inference, or **[U]** unverified / could not find._

## Outcome (answer first)

Both features are buildable on email parsing alone. ShowingTime has no public API, webhook or Zapier app. Its only structured outlets are notification emails and a per-user ICS calendar-sync link. A real ShowingTime **"Showing Confirmed"** email sent to a listing agent (US, 2022) carries the buyer's agent's **name, brokerage, mobile, office line and email address**. The email address is in a `mailto:` link under a "Buyer's Agent Details" heading, so F1's critical field does exist in at least one real sample **[V]**. Three facts change the design:

1. **ShowingTime already sends its own feedback request** to the showing agent at the end of the showing window, with up to 9 automatic follow-ups that the listing agent configures **[V]**. So F1 is a second ask on top of ShowingTime's. It has to be a short personal note, not another form, and it must be skipped once feedback has arrived.
2. **The email layout is not guaranteed.** A listing-level setting has four levels of buyer's-agent detail sharing (none / company / name+company / all contact details), which may hide the email address **[V]**. Board settings vary **[V]**. The time is printed without a time zone **[V]**. The sender is one of six ShowingTime addresses **[V]**. I found no subject lines **[U]** and no Ontario/OREB sample **[U]**. One or two real samples from Narges's inbox are still required before parsing code is written.
3. **These emails contain one-click login links, and ShowingTime tells members never to forward them [V].** We must read them in place through Graph, never ask Narges to forward them to an NRGTech mailbox, and never store their raw HTML or links.

The OREB/PropTx MLS rules on members' use of data support the compliance side of F2: a private report to the seller (the member's principal) is authorised use, and it is not "Public Marketing" **[V]**. For F1, the CASL position is defensible if the ask stays non-promotional and carries identification and an opt-out.

---

## 1. ShowingTime notification emails (the critical section)

### 1a. What we have verified from a real email
Source: raw HTML of a ShowingTime email posted by a Zoho user who parses them into a CRM [S1], plus his parser code [S2]. US market (ARMLS, Scottsdale), Dec 2022, recipient was the listing agent. **It is the only real sample I found.**

| Field | Present? | How it appears in the HTML |
|---|---|---|
| Status | yes | `<strong>` green text "Showing Confirmed" |
| Listing address | yes | `class="addressLine1"` / `addressLine2` |
| Price, status, listing ID | yes | `addressLine3`: "$379,900 \| ACTIVE \| ID# 6481026" (MLS number labelled "ID#") |
| Showings by this agent / total showings | yes | `<b>` labels "Showings by this Agent:", "Total # of Showings:" (useful for F2) |
| Date | yes | "Monday, December 26, 2022" (row with a `mini/date-26.png` icon) |
| Time | yes | "10:30 AM - 10:45 AM". **No time zone.** Has an end time. |
| Showing agent name + brokerage | yes | unlabelled rows identified only by icon file names, and repeated under the `sectiontitle` "Buyer's Agent Details" |
| Showing agent mobile / office phone | yes | `<a href="tel:…">`, office labelled "(Office Main Line)" |
| **Showing agent email** | **yes** | `<a href="mailto:…">` under "Buyer's Agent Details" |
| Seller (owner/occupant) names + phones | yes | "Listing Contacts" section. This is **seller PII**; do not store it beyond need. |
| Appointment / activity code | yes | "LA BSQ CONF 667662002" **[I]**: "LA" = listing agent, "CONF" = confirmed, number = an appointment ID. That would be a natural de-duplication key, but it is unverified. |
| Links | yes | short links `showingti.me/…` ("More Details", preferences). Images from `imagesapi.showingtime.com` / `img.showingtime.com`. Footer `support@showingtime.com`, Chicago postal address. |
| Feedback text | no | (this is a confirmation, not a feedback email) |

The parser [S2] uses the plain-text labels "Showing Confirmed", "ID# ", "Appointment Details", "Buyer's Agent Details" and "(Office Main Line)". It tells buyer-side emails apart because their subjects contain "YOUR" (it skips those). That confirms the listing-side and buyer-side templates have different subjects, though it does not give the full subject strings **[V for the rule, U for exact subjects]**.

### 1b. What ShowingTime documents about its emails
- **Layout [V, S3]:** the help centre says every email has the status, listing photo, address, price, listing status, MLS number, listing agent and appointment details at the top, then action buttons, then "Your Information" and "The other agent's information" at the bottom, then a preferences link in the footer.
- **Do not forward [V, S3]:** "Members are advised to never forward ShowingTime notifications." Some emails contain one-click login links marked "DO NOT forward".
- **Senders [V, S4, S5]:** emails come from one of showings@showingtime.com, callcenter@showingtime.com, callcenter@showingtime.net, support@showingtime.com, support@showingtime.net or noreply@showingtime.com. ShowingTime does not say which address sends which email type. Because every message comes from a shared address, mail clients can show them under one agent's name. Recognise these emails by **sender domain (showingtime.com / showingtime.net) plus body markers**, never by display name.
- **Notification types for listing agents [V, S6]:** showing confirmed/declined (configured per listing), price-change notices, feedback-request status, and seller ("Home by ShowingTime") updates. Delivery is by push, SMS, phone call or email, and **not every event is available by email**. I found no documentation of the listing-side "showing request", "cancelled", "rescheduled" or "feedback received" templates **[U]**. Cancellations and declines exist as statuses **[V, S6, S11]**, but their email bodies are unverified.
- **Buyer's-agent detail sharing [V, S7]:** the Listing Worksheet has four options: "No, do not share", "company only", "name and company", "share all agent contact details" (phone, email, name, company). The page says this applies to "all of the contacts on the listing". It is **unclear whether it also strips details from the listing agent's own email** **[U]**. The help-centre layout [S3] says the listing agent sees "the other agent's information" **[V]**, and the real sample shows full details **[V]**.
- **Board-level variation [V, S8]:** "Your association or board determines certain settings." Expect OREB's template to differ slightly from the Arizona sample.

### 1c. Practical implications **[I]**
- Parse by `mailto:` / `tel:` hrefs and section headings ("Buyer's Agent Details", "Appointment Details", "ID#"), with a Haiku extraction fallback that must return the same JSON. Never rely on row position alone; the agent and office rows carry no label.
- Interpret the time in the listing's zone (America/Toronto). Use the **end** time ("10:45 AM") for the "two hours after" timer.
- If the email address is absent (sharing set to "none" or "company"), F1 drops to "draft for Narges with the agent's name/brokerage, address unknown". Do not guess addresses.
- Never persist raw HTML. Keep only the extracted fields and the Graph message ID. The `showingti.me` links are effectively login tokens.
- **Still needed:** 2–3 real ShowingTime emails from Narges's inbox (a confirmed showing, a cancellation, a feedback-received email). With Graph already connected, Tech can find them with a read-only search (sender domain showingtime.com) rather than by forwarding. Rome should get Roozbeh's go-ahead before anyone reads her mailbox for this.

## 2. ShowingTime's own feedback requests
- **Timing [V, S9]:** buyer's agents get the request by email or push "at the end of their scheduled showing window". Unanswered requests drop out of the app after 90 days.
- **Follow-ups [V, S6, S10]:** the listing agent sets the frequency under My Profile → Listing Agent Preferences: up to **nine** follow-ups, at most **five days** apart. A legacy FAQ said the default was three follow-ups after the first **[V that it said so; may be outdated]**. Agents can resend manually or mark a request "unresponsive" to stop it [S11]. Showing agents can opt out of all feedback requests [S6, S8].
- **Customisation [V, S12, S8]:** Enhanced Feedback allows multiple-choice and free-text questions, per-listing templates, editable request-email text, and a choice of whether feedback goes to the agent only or also to the seller. Basic Feedback is one free-text box. Which tier OREB members have is **[U]**.
- **Feedback to sellers [V, S11]:** publish automatically or hold for review. Owners get feedback through the app or email.
- **Why agents ignore them [I, weak sources]:** a form plus several automatic reminders reads as system noise. Vendor blogs claim much higher response rates within one hour than after four hours (62% vs 28%), attributed to "Realtor.com Agent Insights 2024" [S13]. I could not trace that to a primary source, so **treat the figures as unverified**.

**Design consequence [I]:** F1's value is a human, personal one-line ask from Narges, not a second form. Suggested rule: if a ShowingTime "feedback received" email has already arrived for that appointment, do not send. Consider asking Narges whether to reduce ShowingTime's automatic follow-ups so the showing agent isn't chased twice.

## 3. Programmatic access
| Route | Status | Realistic for NRGTech? |
|---|---|---|
| Public REST API / webhooks | none found; a 2023 user says ShowingTime "does not have API" [S1-thread]; Zapier lists no ShowingTime app [S14] **[V]** | no |
| Partner API | ShowingTime lists a "Real-Time Availability API" for MLSs/associations, and one US brokerage site has a custom integration [S14]. Terms are not public **[U]** | not now; partner/MLS-level |
| Bridge Interactive (Zillow) RESO Web API | listing data only, not showings [S14] **[V]** | no for showings |
| **Calendar Sync (ICS/webcal)** | per-user link under Profile → Calendar Sync; all or confirmed-only appointments, optional past ones; works in Outlook/Google; Google can lag 12 h [S15] **[V]**. **Event fields not documented [U].** | **yes, as a secondary source**: NRG Agent could fetch the ICS URL server-side (no Google lag) for times/cancellations. Narges would paste her link into settings. Needs one real feed to see whether events carry the agent's email. |
| Email parsing (Outlook/Graph) | proven pattern: Zoho user [S1], Airparser/Zapier templates [S16], and **Beacon (Apr 2026)** gives each agent a forwarding address added in ShowingTime+ notification settings, to auto-build seller reports [S17] **[V]** | **yes, primary.** We already have Graph read access; no forwarding needed. |

Note: Beacon's model (a dedicated address added in ShowingTime's notification settings) is cleaner than mailbox scanning, and it is what a competitor shipped in 2026. It would need an NRGTech inbound address per tenant, and it runs into ShowingTime's do-not-forward warning for login-link emails. Worth a note in the plan, not v1 **[I]**.

## 4. Ottawa context: ShowingTime or BrokerBay?
- OREB rolled out **ShowingTime for the MLS** to all members on Matrix from 19 June 2019, included in MLS fees [S18, OREB MemNews 2019-04-24; seen as a search excerpt only, the page refused connection] **[V-weak]**.
- OREB moved its 4,000+ members to the **PropTx MLS System on 25 Nov 2024** [S19] **[V]**. PropTx boards enter listings in REALM, and Matrix remains a search front end [S20] **[V-secondary]**. PropTx says its members "continue to have access" to BrokerBay, GeoWarehouse and SentriLock (from a search excerpt; proptx.ca returned 403) **[V-weak]**.
- ShowingTime exhibited at the OREB trade show in 2024 and Oct 2026 [S21] **[V]**. That shows presence, not a board contract.
- **Unverified:** which system OREB members are on today, or whether both run side by side. Narges says ShowingTime, so treat it as primary. Ask Narges one question: "When an agent books a showing on your listing, which app sends you the email: ShowingTime or BrokerBay?" Design the parser so a BrokerBay adapter can be added later.
- **BrokerBay emails:** BrokerBay notifies sellers by email/SMS on each booking action (new, confirmed, cancelled, denied) [S22] **[V]**. I found nothing on listing-agent email templates or sender addresses **[U]**.

## 5. Competitor seller reports
| Product | Cadence | Sections / numbers |
|---|---|---|
| ShowingTime Listing Activity Report [S23, S24] **[V]** | scheduled from the listing's Email Report tab (weekly/bi-weekly/monthly on Mondays per a search excerpt) | Snapshot (ID, address, price, status, total appointments split by type); Property views across major sites (where licensed); Appointment graph per month (also per week); Feedback pie charts; Feedback responses (with buyer's agent info); Listing activity detail (status/price changes, appointments); lockbox access. Homeowner version hides unpublished feedback; sections can be hidden or reordered. |
| kvCORE / BoldTrail [S25] **[V-secondary]** | weekly, Mondays; several listings in one email | views on the agent's site + Zillow/Trulia views (broker-purchased); showings, online activity, open houses (ShowingTime-fed, with published feedback comments); "Agent Comments" from the listing timeline when toggled. A market report is a separate 30-day product. |
| Lofty [S26] **[V-secondary]** | email + landing page | traffic overview, listing page views, favourites, potential buyers, last 5 activities |
| ListTrac / Flexmls [S26] **[V-secondary]** | weekly Mondays while Active | views, saves/hides on portals |
| RealScout [S26] **[V-secondary]** | bi-weekly / monthly market activity alerts | market activity, home-value alerts, matching buyers |
| Rechat [S26] | on demand, PDF | marketing activity (email opens/clicks) |
| Follow Up Boss, Cloze, Homesnap, realtor.ca stats, Ottawa brokerages | — | **[U]** nothing found |

**Recommended sections for ours [I]** (every number computed deterministically from data; the model writes only the note and the summary of feedback themes):
1. **Agent's note** (2–3 sentences, drafted, Narges approves).
2. **This week at a glance:** showings this week / to date, feedback received this week, days on market, current list price, and any price or status change.
3. **Showings and feedback:** date, time, buyer's brokerage (see §7c on names), and the answers. Feedback themes summarised (price, condition, layout, location), plus a tally of the showing agents' price opinions where asked.
4. **New competing listings:** same area/sub-district and type, ±10–15% price band, similar beds. Each with price, beds/baths, MLS number and DOM.
5. **Recent sales nearby:** last 30–90 days, same filters, with sold price, % of list and DOM. This depends on chat 1's sold-search fix.
6. **Your area this month:** OREB monthly figures we already hold for the Market Update (median price, sales, new listings, months of inventory), labelled with the OREB month.
7. **What we recommend next** (Narges's words; empty is allowed).
8. Footer: identification, unsubscribe, data source line ("Source: OREB MLS® System, data deemed reliable but not guaranteed").

Leave out portal view counts. We do not have realtor.ca or Zillow view data, and we must not invent it. Add OIH website listing-page views later only if we actually track them.

## 6. Compliance (not legal advice; plain reading of primary texts)

### 6a. CASL: F1 feedback request to the showing agent
- **Is it a CEM?** A CEM is a message one of whose purposes is to encourage participation in a commercial activity [S27, s.1(2)] **[V]**. A pure "how did the showing go?" ask is arguably not a CEM **[I]**. Adding "your buyer might like a second look / price improved" makes it one.
- **If it is a CEM, available bases:**
  - s.10(9)(c) implied consent: the recipient disclosed their address to the sender (here, through the showing booking), didn't say no, and the message relates to their business role [S27] **[V text; I applied]**. **This is the strongest basis.**
  - s.10(9)(b) conspicuous publication (brokerage or realtor.ca profiles), where the message is relevant to their role [S27] **[V]**. The sender bears the burden of proof, and the CRTC says this is a higher bar than "publicly available" [S28] **[V-secondary]**.
  - s.6(5)(b) message consisting solely of an inquiry related to the recipient's commercial activity [S27] **[V]**. A feedback question fits naturally if it stays solely an inquiry **[I]**.
  - B2B exemption, Regs s.3(a)(ii): needs an organisation-to-organisation relationship and must concern the recipient organisation's activities [S29] **[V]**. The Federal Court of Appeal (CompuFinder, 2020) read it narrowly [S30] **[V]**. Two brokerages that merely co-operate on one showing is a **weak** basis; do not rely on it.
- **What to include anyway [recommendation]:** sender name, brokerage (Royal LePage Team Realty), mailing address, phone/email, and a one-line opt-out ("Reply 'no more' and I won't ask about future showings"). Honour opt-outs per showing agent, per tenant. Keep the ask free of promotion. Log the basis (appointment ID, date) for proof.
- **OREB rule 3.4 [V, S31]:** the member roster may be used only to help represent a client in a trade; compiling or reusing it for other purposes is prohibited. **Never reuse showing-agent addresses for NRG Agent marketing, newsletters or cross-tenant lists [I].**

### 6b. CASL + MLS rules: F2 weekly report to the seller client
- **CASL:** there is a listing agreement, so an existing business relationship (contract) exists [S27, s.10(10)] **[V]**. A factual report about the service under that contract is close to s.6(6) (messages needing only identification and unsubscribe) **[I]**. Include identification and unsubscribe regardless, and make the report per-seller opt-in.
- **MLS data use:** OREB/PropTx rule 3.20(a) authorises "extraction of data… necessary to represent their Principals" [S31] **[V]**. A seller under a listing agreement is the Principal. "Public Marketing" expressly excludes one-to-one communication with another REALTOR®, and covers flyers, websites, email blasts and newsletters [S31] **[V]**. A private report to one client is not public display **[I, well-founded]**. PropTx VOW rule 8.14 expressly allows a VOW member to give consumers MLS® listings "via other delivery mechanisms, such as email" [S31] **[V]**.
- **Sold prices:** RECO Bulletin 5.4 requires written consent from both buyer and seller before **advertising** a sold price, before or after completion [S32] **[V]**. It addresses advertising only and says nothing about private disclosure to one's own client [S32] **[V]**. Giving a seller nearby sold prices is the normal CMA practice **[I]**. **Unverified:** whether OIH's SimplyRETS/PropTx data-feed agreement (a VOW feed; the site gates sold data behind VOW accounts) restricts sold data to on-VOW display. Ask Tech to check the feed licence terms, or draft a one-line question to SimplyRETS/PropTx for Rome. To be safe: show sold data only after the sale is firm (as the feed reports it), never include buyer names, and keep the report private (no public link).

### 6c. PIPEDA: naming the showing agent and quoting feedback
- PIPEDA s.4.01 exempts business contact information (name, title, work address, phone, email) **only when used solely to communicate** with the person about their work [S33] **[V]**. Putting an agent's name next to their candid feedback in a report to a third party (the seller) goes beyond "solely to communicate" **[I]**.
- ShowingTime itself lets the listing agent pick how much buyer's-agent detail sellers see (none / company / name+company / all) [S7] **[V]**. That is the market norm to copy.
- **Recommendation:** in the seller report show **brokerage only** by default (e.g. "agent from RE/MAX Hallmark"), with a per-tenant setting for name + brokerage. Never show phone or email. Never mention the buyer. Quote feedback verbatim only when the ask told the agent ("Your comments may be shared with my seller without your contact details"); otherwise paraphrase. Store the showing log in D1 under the tenant, exportable and deletable.

## 7. Other things Rome should know
- **Time zones [I]:** the email time has no zone. Store as America/Toronto local and convert to UTC for the D1 schedule; Workers cron is UTC. Handle DST (e.g. 1 Nov 2026 fall-back). Send at end time + 2 h, but **not after ~8 pm or before ~8 am Ottawa time**. If the slot falls in quiet hours, roll to 9 am next day. Reschedule and cancel emails must update or kill the queued send. Key on the appointment code if confirmed, otherwise address + date + agent email.
- **De-duplication [I]:** ShowingTime can send several notifications for one appointment [S34, title only]. Make the showing record idempotent.
- **Ottawa feedback norms [U]:** I found no Ottawa- or Canada-specific data on response speed. General practice (vendor sources, weak): ask soon after the showing, keep it short, include the house photo and address to jog memory, and send one reminder only (about 48 h) [S13].
- **Typical feedback questions [I, from common templates; ShowingTime does not publish its defaults in text]:** overall interest (1–5); price opinion (too high / about right / good value); condition; layout/size fit; would the buyer consider an offer / second showing; any concerns. For a personal email: two questions max ("What did your buyers think?" and "How did they feel about the price?").
- **Seller-side counts:** the confirmation email carries "Total # of Showings" [V, S1]. That gives F2 a ShowingTime-sourced cross-check of our own count.
- **Security:** treat ShowingTime emails as sensitive. They hold seller phone numbers and login links [S1, S3].

## Open questions for Rome
1. Can Tech run a read-only Graph search of Narges's mailbox for sender domain `showingtime.com` (last 90 days) to get real Ottawa samples, instead of asking her to forward them (ShowingTime warns against forwarding)? Needs Roozbeh's OK.
2. Ask Narges: ShowingTime or BrokerBay sends her showing emails? Enhanced or Basic feedback? Does she want ShowingTime's automatic follow-ups reduced so agents aren't asked twice?
3. Default for showing-agent identity in the seller report: brokerage only (recommended) or name + brokerage?
4. Tech/Research follow-up: confirm the SimplyRETS/PropTx VOW feed terms allow sold data in an emailed PDF to a registered client. I can draft the vendor question.
5. Optional v1.1: ask Narges for her ShowingTime Calendar Sync link so Tech can inspect one real ICS feed for event fields.

## Sources (all accessed 2026-11-23 or 2026-11-24)
- S1. Real ShowingTime "Showing Confirmed" listing-agent email, raw HTML, posted by a Zoho user (Dec 2022): https://pastebin.com/raw/1mTzCwNV ; thread: https://help.zoho.com/portal/en/community/topic/parsing-showingtime-emails and https://help.zoho.com/portal/en/community/topic/parsing-showingtime-emails-5-1-2023
- S2. The same user's parser code: https://pastebin.com/raw/PCAFbGuC
- S3. ShowingTime help, "Email Notifications": https://apptcenter.uservoice.com/knowledgebase/articles/1158169
- S4. ShowingTime help, "Email Troubleshooting" (sender list): https://apptcenter.uservoice.com/knowledgebase/articles/1899583
- S5. SmartMLS showings help, "All ShowingTime messages come from the same person": https://showings.smartmls.com/hc/en-us/articles/13119861052571-All-ShowingTime-messages-come-from-the-same-person
- S6. ShowingTime blog, "Know Your Notifications with ShowingTime" (22 Feb 2021): https://showingtime.com/resources/blog/know-your-notifications-with-showingtime
- S7. ShowingTime help, sharing buyer's agent details with listing contacts: https://apptcenter.uservoice.com/knowledgebase/articles/431155
- S8. ShowingTime for the MLS, "Feedback FAQ": https://showingtimemls.uservoice.com/knowledgebase/articles/1162072
- S9. ShowingTime for the MLS, "Submitting Feedback (Enhanced Feedback)": https://showingtimemls.uservoice.com/knowledgebase/articles/498677
- S10. Search excerpts on Listing Agent Preferences and the legacy 3-follow-up default: https://realcomp.moveinmichigan.com/News-Events/Feature-2018/March-2018/ShowingTime_FAQ ; https://showingtimemls.uservoice.com/knowledgebase/articles/1990072-why-are-so-many-feedback-requests-sent-to-me
- S11. ShowingTime blog, "3 Ways to Easily Share Feedback with Sellers" (19 Oct 2018): https://showingtime.com/resources/blog/3-ways-to-easily-share-feedback-with-sellers
- S12. ShowingTime help, "How do I customize my feedback template": https://apptcenter.uservoice.com/knowledgebase/articles/1858672-how-do-i-customize-my-feedback-template
- S13. Vendor blog (weak; statistics not traceable): https://ustechautomations.com/resources/blog/how-to-collect-listing-feedback-from-showing-agents-2026
- S14. API landscape (search results): https://showingtime.com/mls-and-associations ; https://showingtime.com/solutions/data-distribution ; https://showingtime.com/resources/blog/west-and-main-homes-real-time-availability ; Zapier app page https://zapier.com/apps/showingtime/integrations (404 on fetch; search excerpt says no integration built)
- S15. ShowingTime help, "How do I link (or synchronize) appointments to my calendar?": https://help.home.showingtime.com/knowledgebase/articles/1881913-how-do-i-link-or-synchronize-appointments-to-my
- S16. Airparser, parsing real-estate showing emails: https://blog1.airparser.com/blog/parse-real-estate-emails/ ; Zapier templates https://zapier.com/templates/details/create-showing-events-from-confirmation-emails-for-listings
- S17. RISMedia, "Beacon launches feedback feature with ShowingTime and Aligned Showings integrations" (2 Apr 2026): https://rismedia.com/2026/04/02/beacon-launches-feedback-feature-with-showingtime-and-aligned-showings-integrations/
- S18. OREB MemNews 2019-04-24 (search excerpt; page refused connection): http://orebweb1.oreb.ca/memweb/memnews_w/20190424.html
- S19. OREB, "Ottawa Real Estate Board Launches New PropTx MLS® System" (24 Feb 2025): https://www.oreb.ca/newsroom/ottawa-real-estate-board-launches-new-proptx-mls-system/
- S20. Listing Launchpad, "Matrix vs Realm": https://www.listinglaunchpad.com/blog/matrix-vs-realm-ontario-listing-entry ; Real Estate Magazine, PropTx boards: https://realestatemagazine.ca/centralized-mls-database-for-ontario-takes-shape-as-most-boards-move-to-proptx/
- S21. OREB trade show pages: https://www.oreb.ca/oreb-trade-show/ ; https://content.oreb.ca/oreb_tradeshow/
- S22. BrokerBay seller features: https://www.brokerbay.com/mls/seller-features
- S23. ShowingTime for the MLS, "Listing Activity Report": https://showingtimemls.uservoice.com/knowledgebase/articles/500508
- S24. ShowingTime help, "Scheduling Listing Activity Report Emails": https://apptcenter.uservoice.com/knowledgebase/articles/520485-scheduling-listing-activity-report-emails
- S25. kvCORE seller report (search excerpts; the help page 404'd on fetch): https://help.insiderealestate.com/en/articles/3330215-kvcore-seller-report-overview ; https://help.insiderealestate.com/en/articles/4413542-boldtrail-listing-timeline-overview
- S26. Search excerpts: Lofty https://help.lofty.com/hc/en-us/articles/7600441568411 ; ListTrac https://trreb.ca/hlfiles/pdf/ListTrac-FAQ-150223.pdf ; Flexmls https://help.flexmls.com/en/listing-activity-report.html ; RealScout https://support.realscout.com/en/articles/14695199 ; Rechat https://help.rechat.com/guides/marketing/marketing-center/seller-report
- S27. CASL, S.C. 2010 c.23 (ss.1(2), 6, 10(9), 10(10)): https://laws-lois.justice.gc.ca/eng/acts/E-1.6/FullText.html
- S28. CRTC implied-consent guidance (403 on fetch; via commentary): https://crtc.gc.ca/eng/com500/guide.htm ; https://www.bennettjones.com/Insights/Blogs/2016/11/CRTC-Assesses-Conspicuous-Publication-Basis-of-Implied-Consent-in-CASL-Enforcement-Decision
- S29. Electronic Commerce Protection Regulations, SOR/2013-221 s.3: https://laws-lois.justice.gc.ca/eng/regulations/SOR-2013-221/FullText.html
- S30. Torys, "FCA confirms CASL is constitutional, but limits business communications exemption" (June 2020): https://www.torys.com/insights/publications/2020/06/fca-confirms-casl-is-constitutional-but-limits-business-communications-exemption
- S31. OREB, "Table of Concordance – OREB MLS® Rules and PropTx MLS® Rules" (Nov 2024), rules 3.4, 3.11, 3.20–3.21, "Public Marketing" definition, VOW s.13 / PropTx 8.14: https://members.oreb.ca/wp-content/uploads/2024/11/TableOfConcordance_OREBandPropTx.pdf
- S32. RECO Bulletin 5.4, "Advertising sold property": https://reco.on.ca/agents-and-brokerages/reco-bulletins/reco-bulletin-5-4-advertising-sold-property
- S33. PIPEDA s.4.01 and OPC guidance: https://laws-lois.justice.gc.ca/eng/acts/p-8.6/FullText.html ; https://www.priv.gc.ca/en/privacy-topics/privacy-laws-in-canada/the-personal-information-protection-and-electronic-documents-act-pipeda/pipeda_brief/
- S34. ShowingTime help, "Why do I get multiple notifications about the same…" (title only): https://help.home.showingtime.com/knowledgebase/articles/1935703-why-do-i-get-multiple-notifications-about-the-same
