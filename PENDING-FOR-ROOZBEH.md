# Pending on Roozbeh — compiled 2026-10-16

Everything in memory that is waiting on you (not on Claude, a client or a vendor), grouped by urgency. Each item says what to do and where. Items Claude can finish once you act are marked "then Claude".

## A. Ideal Buyer Program (soft launch 1 Dec 2026, paid push 5 Jan 2027)

1. **Broker of Record sign-off + the 19 terms placeholders.** /buyers/terms shows them as dashed brackets: effective date, Narges's registered title, approval date, minimum commission $[X], optional price floor $[Y], extra exclusions, lawyer-in-trust option, accountant confirmation date, broker name. Get the written approval and the numbers, then send them to Claude → the page is updated and the BRA Schedule B + lender note (OIH/Marketing/Ideal-Buyer-Program/) are finalised. Must be done before the first agreement, ideally before 1 Dec.
2. **Send the vendor quote pack.** `OIH/Marketing/Ideal-Buyer-Program/Vendor-Quote-Requests.md` has 10 ready-to-send requests (Pattison/OC Transpo, Branded Cities, Kitchissippi Times, Glebe Report, Manor Park Chronicle, Riverview Park Review, CKCU sponsorship, Ottawa Home + Garden Show, Neighbourhood Mail printer, call-tracking number). Send them yourself or ask Claude for Gmail drafts. **Booking deadline for February media: 10 Jan 2027.**
3. **Pick a tracking phone number** for radio and transit (any call-tracking vendor; CallRail-style). Give Claude the number → it goes on the creative and the "How did you hear" roll-up.
4. **Decide the six 360-plan questions** from `Ideal-Buyer-Program-360-Plan.html`: tier (Core chosen), channels to quote, radio station/voice, Persian outreach via CKCU Namaashoum, tracking number, home show.
5. **Look at the guide email once.** Submit the form on ottawaidealhomes.ca/buyers with your own address and check the PDF opens in your mail client; move the inquiry to the Test folder in the admin inbox afterwards. Nobody has seen the email render yet.
6. **Clean up test leads** #151 and #152 (test+ibp@nrgtech.ca) in Follow Up Boss and Mailchimp if you do not want them there (they are already in the admin Test folder).
7. **Admin inbox click-through signed in**: open the "Ideal Buyer Program" tab, open #152, confirm the detail labels, the guide-email line and the activity note read well.

## B. Accounts and settings only you can touch

8. **Google My Business legacy API** (reviews, replies, posts, photos in the admin Google Business tab). Sign in as the project owner and enable: https://console.developers.google.com/apis/api/mybusiness.googleapis.com/overview?project=118310257966. Then Claude re-tests the tab.
9. **Mailchimp domain authentication for nrgtech.ca** (before the ~4,000-agent campaign). Mailchimp → Website → Domains → Authenticate nrgtech.ca; it shows two CNAMEs (k2/k3._domainkey). Checked today: neither exists yet. Paste the values to Claude → added in Cloudflare → click Verify. Also confirm where the 4,000 addresses came from (CASL permission) and that the audience has a mailing address set.
10. **Microsoft 365 DKIM header test.** DKIM is enabled (selector1 CNAME verified live today). Send one email from narges@ottawaidealhomes.ca to a Gmail address, open "Show original", confirm `dkim=pass`. Optional: raise DMARC from p=none to p=quarantine afterwards.
11. **Google Search Console**: add ottawaidealhomes.ca (DNS TXT or the HTML tag → Claude adds either) and submit https://ottawaidealhomes.ca/sitemap.xml. Same for https://pouyarealtor.ca (sitemap has 13 URLs, IndexNow already submitted).
12. **Cloudflare Workers Paid plan** ($5/mo) for the OIH account: lifts the KV free-tier 1,000 writes/day that broke Google Ads once. dash.cloudflare.com → Workers & Pages → Plans.
13. **Calendly for NRGTech demos**: decide whether NRGTech gets its own Calendly (the OIH account is on the free plan with one event type).

## C. Click-throughs waiting on a signed-in person (you or Narges)

14. **Google Ads campaign Edit / Delete** in the admin Ads tab (built 2026-09-08, never run against Google by a person). Try one edit on a paused campaign; watch for errors.
15. **Meta Ads tab** (create/edit/pause/delete, image upload) and the HAIPA "draft Meta campaign" card: one real click-through.
16. **HAIPA with attachments and long input** (PDF/images/docx, 500K-char input, auto-continue): Narges's signed-in test.
17. **Admin panel on a real phone**: open /admin on Narges's phone, run through inbox, an inquiry sheet, Send Email, the blog editor. (Desktop-emulated 390/360 px was clean.)
18. **Client Portal + Home Evaluation gate**: create a real VOW account through /home-evaluation with a throwaway email, confirm the 48-hour link email and that /client-portal shows the evaluation. Then re-test one evaluation for a sane estimate (clamp fix from 2026-09-02).
19. **Video Studio step 1** (NAIGES): open the admin "Video Studio" tab, submit a brief, approve a script. Then: HeyGen + ElevenLabs accounts per `OIH/NAIGES/ACCOUNT-SETUP.md`, and Narges's recording session using the recording guide you sent her.

## D. Client projects

20. **Pouya (#14)**: Google Search Console verify (item 11), one real email test through his contact form, 93 Beaver Ridge listing details and his Google Places key, and his OK on the testimonial wording (held back as approved:false). Hand him the GoDaddy account with the domain after delivery.
21. **Mike (#15)**: NDA unsigned and intake pending since 10-06. Open his inquiry in the NRGTech admin, click "Write reminder" on the Waiting-on-the-client card (NDA + intake draft loads into Send Email), send.

## E. Smaller decisions

22. **Brand videos placement**: pick from the 2026-10-09 recommendations (door clip behind the homepage Book band, greeting clip in the /narges hero, etc.); clips are already seeded and live at /media/v-*.mp4.
23. **Trade-show print kit**: order a hard proof of the roll-up, tri-fold and card; send the printer's spec sheet to Claude if sizes or bleed differ from the files in NRGTech-Trade-Show-Print/.
24. **RRI show flyer**: confirm the printer and quantity (prices and code RRI15 are already on it).
25. **OG images** for /buyers, /buyer-guide and nrgtech.ca/pitch: say the word and Claude generates them (the site's current og:image is 600x315, too small for ads too).
26. **Pitch deck**: nrgtech.ca/pitch still has no OG image; any copy changes you want before sharing it.
