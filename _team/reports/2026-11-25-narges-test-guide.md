# What we fixed from your list, and how to check it

Hi Narges,

Roozbeh asked the team to work through every point in your "NRG Agent – Issues & Questions for Review" note. Below is what changed, and a short test for each one. Do them in any order and on your phone, whenever you have a few minutes. If something doesn't look right, a screenshot is all we need.

Nothing here sends anything to a client by itself. Every email or text is still a draft until you tap Send.

---

## Part 1 · NRG Agent app

**Before you start:** close the NRG Agent app completely and open it again once. That loads the new version. From now on the app updates itself: when a new version is out, you'll see a bar saying "NRG Agent was updated · Reload".

### 1. Sales count (your bug 2)
1. In Chat, ask: "How many new listings and how many sales on MLS in the last 24 hours?"
2. You should get two numbers, each marked "last 24 h". When we tested, it found 27 sales, against about 28 on Market Watch.
3. Ask about conditional sales. It will say the MLS® feed doesn't carry them reliably and suggest Market Watch. That's intended, so it never shows you a wrong number.

### 2. The 251 Tofino CMA (your bugs 1 and 4)
1. Ask: "Make a CMA for 251 Tofino Private."
2. Check that the area says **Kanata – Bridlewood**, not Orléans, and that **250 Tofino Private** is listed first among the sales.
3. A few minutes later, send the same sentence again. The numbers should be **exactly the same** both times.
4. The result shows as a card with Open and Download, never as a block of code.

### 3. Comparison PDF (your bug 3)
1. Ask: "Compare 108 Escarpment Crescent, 123 Meadowbreeze Drive and 364 Andalusian in a PDF."
2. Open the PDF. Price, bedrooms, bathrooms and property type should be filled in.
3. "[confirm]" now appears only for facts the MLS® feed doesn't have, such as lot size, parking or basement.

### 4. CMA sent as an attachment (your bug 6)
1. On a CMA card, tap **Email it**, or say "Email the 251 Tofino CMA to [a client]".
2. Before you tap Send, the draft should show "Attached: CMA-…pdf".
3. Note: Bill Mayer's email that arrived with only a link was sent from the website admin, not from NRG Agent. That's fixed too, in test 12 below.

### 5. Closing a PDF (your bug 8)
1. Open any PDF in the app.
2. There's now a **Close** button at the top left, and **Share or save** at the top right. Your phone's back gesture also closes it.

### 6. The app refreshing by itself (your bug 9)
1. Leave the app for a minute or two, then come back.
2. New emails, to-dos and drafts should appear without closing and reopening the app.

### 7. Archiving emails (your bug 10)
1. In your inbox, tap **Archive** on any email, without opening it. It also moves to Outlook's Archive folder.
2. Tap **Undo** to bring it back.
3. To archive several at once, tap **Select**, choose the emails, then Archive.

### 8. Your team (your question 1)
Your NRG Agent account is now the team version, with 5 seats.
1. Tap **More**, then **Team**.
2. Tap **Invite**, then type the person's name and email. They get an email to open app.nrgtech.ca, type their email and enter the 6-digit code we send.
3. To fix a name, tap **Manage** next to the person and choose **Rename**. **Remove** takes them off your team, and their clients come back to you.

### 9. Giving a lead to a team member (your question 2)
1. Open the client and tap **Change** next to Owner.
2. Pick the teammate and tap **Hand to them**.
3. The client moves to their list, with their notes, open to-dos and drafts. It shows on their Today as "Assigned to you". Emails stay in the mailbox they arrived in.
4. You still see every teammate's clients: on Clients, tap **Team**.

### 10. Clients in the app vs Subscribers in the admin (your question 3)
They used to be two separate lists. That's why Jack Smith showed in the app but not in the admin, and had no Follow Up Boss tag.
- Now, anyone you add in NRG Agent **with an email or phone number** is also created in your Follow Up Boss, tagged "NRG Agent", and appears under Subscribers in the admin within a few hours.
- They join your Mailchimp newsletter only if they said yes to emails and you tell NRG Agent so.
- You don't need a separate Clients list in the admin.
- **Test:** add a new client in NRG Agent with an email address, then check Follow Up Boss later that day.
- **Jack Smith** has no email or phone saved. If he was a test, ask NRG Agent to delete him. If he's a real lead, tell NRG Agent his email or phone.

### 11. Seller updates (your feature ideas 1 and 2)
NRG Agent now drafts a feedback request to each showing agent, and a **weekly report** for each seller you switch on. Nothing goes out until you tap Send.
1. In Chat, type: "Turn on seller updates for [address], MLS® [number], seller [name]." A card confirms it's on.
2. To pick the report day, type: "Send the [address] report on Fridays at 9 am." Otherwise it's ready Monday by 7 am.
3. To see this week's report early, type: "Show me this week's report for [address]."
4. To log a showing yourself, type: "Showing at [address] today at 3 pm, [agent name], [agent email]." A feedback note is drafted two hours after the showing ends, never between 9 pm and 8 am.
- Showings that arrive by **ShowingTime email** are recorded and counted in the report for now, but don't get a note yet. We'll switch that on once we've seen a few of your real ShowingTime emails.
- Agents who reply "no thanks", and sellers who reply "stop reports", get nothing more. You'll see a line on Today.

---

## Part 2 · Your website admin (ottawaidealhomes.ca/admin)

### 12. CMA attached to client emails (your bug 6)
1. Open Bill Meyer's inquiry (813 Maplecrest Avenue).
2. Use **Edit & Regenerate**, then **Draft Email**, then **Approve & Send**, as you did before. You can send it to yourself first if you prefer.
3. The email should arrive with the PDF **attached**, and the link still in the text. The inquiry's Activity shows "Attachments:".
4. If a report is too large for Outlook, it goes as a link, and Activity says why.

### 13. NRG Agent CMAs inside the admin (your bug 5)
1. Open the **251 Tofino** inquiry.
2. Just above **Activity** there's a new **Documents** section. It should list the 251 Tofino CMA made in NRG Agent (marked "NRG Agent"), with **Open** and **Download**, plus any website CMA (marked "Website").
3. On your own contact, under Subscribers, Documents lists all your NRG Agent documents that aren't attached to a client. That's expected.
4. If it says "NRG Agent is busy", wait a few minutes and reopen. If it says "not connected yet", tell Roozbeh.

---

## Part 3 · Your public website

### 14. Your sold-prices account (your bug 7)
The sign-in failed because there's **no account under narges@ottawaidealhomes.ca**. Your password wasn't wrong. You registered in September with your Gmail and Royal LePage addresses.
1. Open ottawaidealhomes.ca/vow-access and tap **Create one**.
2. Enter your name, narges@ottawaidealhomes.ca and a new password of at least 8 characters, then accept the terms. You're signed in, and "See what sold" and Home Evaluation work for you.
3. Optional: sign out, tap **Forgot password?** and enter the same email. A reset email arrives within a few minutes (check Junk). Its link works once, for 30 minutes.

### 15. Your blog (your question 4)
- Yes, keep publishing from WordPress. The website shows your posts automatically.
- Each post now has **its own web page and address**, which is better for Google and for sharing.
- The team reviewed your drafts and fixed a few facts and compliance lines in place. They're still drafts, so you publish them on your schedule.

### 16. What else changed on your website, nothing to test
- The pages now tell Google and AI assistants clearly who you are: your name in English and Persian, your title, your brokerage, and your new photo (the cream blazer).
- The footer reads "Narges Shahsavarani, REALTOR® · Royal LePage Team Realty, Brokerage", and office hours show **9 am–7 pm**.
- Your education reads "an engineering background, an MBA and a PhD in Management from Carleton University". P.Eng. and the licence year are gone, and the experience lines say 23 years in Ottawa and more than 17 years of investment experience.
- "Expert" and "trusted" claims were removed, because the real estate rules don't allow claims we can't prove.
- Your FAQ with 156 questions has been live since 20 November.

---

## Part 4 · Your other questions

**ElevenLabs vs HeyGen (your question 5).** ElevenLabs is the **voice** in every Video Studio video, in English and Persian. HeyGen only moves your face and lips to that voice. HeyGen made its own copy of your voice from about 40 seconds of audio, but we've never used it, and it doesn't say it can speak Persian. So we keep ElevenLabs. If you'd like to try without it, a blind listening test costs about US$6.

**AI assistants not showing you (your question 6).** Asked "who is Narges Shahsavarani", the assistants already answer correctly. The problem was the "Persian-speaking realtor in Ottawa" question and the wrong photos. We fixed your website so AI assistants can read it and know exactly who you are, and we opened it to Google's Gemini and to Perplexity. Results improve as they re-read the site over the next weeks, and we'll measure again around 9 December.

Two things only you can do help a lot. Lux can walk you through either one:
- **Fix the postcode on your Google Business Profile** to **K2A 1C8**. Google shows 1C9, which is wrong per Canada Post. If Google asks you to verify the business again, stop and call Roozbeh.
- **Ask a few happy past clients for a Google review**, in English or Persian. Ready-to-send messages are prepared.

---

**Still coming, after your answers:** your award wording, which days the 9–7 hours apply to, your Persian page and Persian FAQ, and whether PerPalate / BB Cafe and Richard Robbins should go back on your page. Lux has those questions for you.

Thank you for the detailed list. It made all of this possible.
