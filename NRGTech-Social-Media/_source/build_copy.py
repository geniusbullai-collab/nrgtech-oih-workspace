#!/usr/bin/env python3
"""Writes ../NRGTech-Social-Copy.md (page descriptions, captions, LinkedIn post) and asserts platform character limits."""
import os
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "NRGTech-Social-Copy.md")

FB_INTRO = "Real Estate's Digital Foundation. Websites, CRM, marketing & AI built for Canadian real estate."
FB_SHORT = ("NRGTech builds the website, CRM, marketing and AI that Canadian real estate agents, teams and brokerages run on "
            "— one connected system, one team. Start with a free 2-minute AI assessment.")
FB_ABOUT = """Real Estate's Digital Foundation.

Most real estate website platforms stop at lead capture. We start there. NRGTech builds what happens after the lead arrives: it's routed to the right person, followed up, marketed to, and measured — all inside one connected system.

What we build for Canadian agents, teams and brokerages:
• Websites with MLS and commercial data feeds
• CRM and marketing automation
• SEO and GEO, so you're found where buyers now ask (including AI search)
• AI in every layer, from our NRG AI assessment to valuation tools and day-to-day operations

We're proven in production. Our founder, Narges Shahsavarani, built the platform first for her own practice, Ottawa Ideal Homes, before opening it to others.

Start with a free 2-minute AI assessment at nrgtech.ca/nrg-ai. You'll get a tailored plan within 24 hours and a live demo — and you pay nothing until you've seen your plan and confirmed it.

Built exclusively for Canadian real estate. Ontario, Canada."""
IG_NAME = "NRGTech | Real Estate Tech"
IG_BIO = ("Real Estate's Digital Foundation\n"
          "Website · CRM · Marketing · AI\n"
          "Built for Canadian real estate\n"
          "Free AI assessment ↓")

assert len(FB_INTRO) <= 101, len(FB_INTRO)
assert len(FB_SHORT) <= 255, len(FB_SHORT)
assert len(FB_ABOUT) <= 2000, len(FB_ABOUT)
assert len(IG_BIO) <= 150, len(IG_BIO)
assert len(IG_NAME) <= 64

CAR_BODY = """Getting a lead is the easy part. What happens next is what we build.

Meet NRGTech: the digital foundation for Canadian real estate. Your website, your CRM, your marketing and AI, connected as one system and run by one team.

Swipe to see:
\u2192 Where most platforms stop, and where we start
\u2192 How the pieces work together as one
\u2192 Where it was built and proven first
\u2192 How to see your plan before you pay anything

Our founder, Narges Shahsavarani, built this platform for her own real estate practice, Ottawa Ideal Homes, before opening it to Canadian agents, teams and brokerages.

Start with a free 2-minute AI assessment. You'll get a tailored plan within 24 hours and a live demo, and you pay nothing until you've seen your plan and confirmed it."""
CAR_IG = CAR_BODY + "\n\nTap the link in our bio to start.\n\n"
CAR_FB = CAR_BODY + "\n\nStart here: https://nrgtech.ca/nrg-ai\n\n#NRGTech #CanadianRealEstate"
TAGS_IG = "#NRGTech #RealEstateTech #CanadianRealEstate #RealEstateMarketing #PropTech #OntarioRealEstate #RealEstateAgents"
POSTS = [
 ("1", "Meet NRGTech", "NRGTech-post-1-meet-NRGTech-1080x1350.png",
  "NRGTech logo mark, three connected nodes in teal and indigo, above the words \"Real Estate's Digital Foundation.\" on a dark background.",
  "Meet NRGTech.\n\nWebsites, CRM, marketing and AI — built exclusively for Canadian real estate, by a team that runs it in production every day.\n\nOne connected system. One team. Real Estate's Digital Foundation.\n\nSee how it fits your business: nrgtech.ca/nrg-ai",
  "Meet NRGTech.\n\nWebsites, CRM, marketing and AI — built exclusively for Canadian real estate, by a team that runs it in production every day.\n\nOne connected system. One team. Real Estate's Digital Foundation.\n\nFree 2-minute AI assessment → link in bio"),
 ("2", "After the lead", "NRGTech-post-2-after-the-lead-1080x1350.png",
  "Five-step vertical flow: Lead arrives, Routed, Followed up, Marketed to, Measured. Headline: Most platforms stop at lead capture. We start there.",
  "Getting a lead is the easy part.\n\nWhat happens next decides whether it becomes a client: who gets it, how fast they follow up, who keeps in touch until the buyer is ready, and whether you can tell what's working.\n\nMost real estate website platforms stop at lead capture. We start there.\n\nnrgtech.ca/nrg-ai",
  "Getting a lead is the easy part.\n\nWhat happens next decides whether it becomes a client: who gets it, how fast they follow up, who keeps in touch until the buyer is ready, and whether you can tell what's working.\n\nMost real estate website platforms stop at lead capture. We start there.\n\nSave this for the next time your website vendor says \"we'll send you the leads.\""),
 ("3", "One team", "NRGTech-post-3-one-team-1080x1350.png",
  "Hub diagram with the NRGTech mark at the centre, linked to Website & IDX Search, CRM & Automation, MLS/DDF Data Feeds, AI Tools & NRG AI, Marketing & Ads, and SEO & GEO.",
  "Your Website. Your CRM. Your Marketing. One Team.\n\nInstead of stitching together five vendors that don't talk to each other, run everything on one connected foundation: website and IDX search, CRM and automation, MLS data, marketing, SEO and AI.\n\nBuilt exclusively for Canadian real estate.\n\nnrgtech.ca",
  "Your Website. Your CRM. Your Marketing. One Team.\n\nInstead of stitching together five vendors that don't talk to each other, run everything on one connected foundation: website and IDX search, CRM and automation, MLS data, marketing, SEO and AI.\n\nBuilt exclusively for Canadian real estate.\n\nTell us what you need → link in bio"),
 ("4", "Built for a real practice first", "NRGTech-post-4-built-for-a-real-practice-1080x1350.png",
  "Card titled Running live today listing an AI valuation assistant, custom CRM and admin hub, MLS and commercial data feeds, and a 60+ article resource library, for Ottawa Ideal Homes.",
  "NRGTech wasn't built in a lab.\n\nOur founder, Narges Shahsavarani, built this platform for her own real estate practice, Ottawa Ideal Homes — then opened it to Canadian agents, teams and brokerages.\n\nRunning live today: an AI valuation assistant, a custom CRM and admin hub, MLS and commercial data feeds, and a 60+ article resource library.\n\nnrgtech.ca/nrg-ai",
  "NRGTech wasn't built in a lab.\n\nOur founder, Narges Shahsavarani, built this platform for her own real estate practice, Ottawa Ideal Homes — then opened it to Canadian agents, teams and brokerages.\n\nRunning live today: an AI valuation assistant, a custom CRM and admin hub, MLS and commercial data feeds, and a 60+ article resource library."),
 ("5", "Start here", "NRGTech-post-5-start-here-1080x1350.png",
  "Headline: See your plan before you pay anything. Three steps: take the free 2-minute AI assessment, get a tailored plan within 24 hours, see it live in a demo. Button: Start your free assessment.",
  "See your plan before you pay anything.\n\n1. Take the free 2-minute AI assessment\n2. Get a tailored plan within 24 hours\n3. See it live in a demo\n\nYou pay nothing until you've seen your plan and confirmed it.\n\nStart here: nrgtech.ca/nrg-ai",
  "See your plan before you pay anything.\n\n1. Take the free 2-minute AI assessment\n2. Get a tailored plan within 24 hours\n3. See it live in a demo\n\nYou pay nothing until you've seen your plan and confirmed it.\n\nStart here → link in bio (nrgtech.ca/nrg-ai)"),
]

LI = """Most real estate websites stop at lead capture. We start there.

Today we're introducing NRGTech, the digital foundation for Canadian real estate.

A lead arriving is the easy part. What happens next is where deals are won or lost. Who gets it? How fast do they hear back? Who stays in touch when the buyer isn't ready for six months? And can you tell what's actually working?

NRGTech builds all of that as one connected system, so agents, teams and brokerages don't have to stitch it together from five vendors:

→ Your website, with MLS and commercial data feeds
→ Your CRM, with routing, follow-up and automation
→ Your marketing, including SEO and GEO, so you're found where buyers now ask, AI search included
→ AI in every layer, from our NRG AI assessment to valuation and daily operations

We're not a slide deck. Our founder, Narges Shahsavarani, built the platform first for her own practice, Ottawa Ideal Homes, where it runs live today: an AI valuation assistant, a custom CRM and admin hub, MLS and commercial data, and a 60+ article resource library.

The best way to see how it fits your business is to start with the free 2-minute AI assessment. You'll get a tailored plan within 24 hours, see it live in a demo, and pay nothing until you've seen the plan and confirmed it.

Start here: nrgtech.ca/nrg-ai

#RealEstateTech #CanadianRealEstate #PropTech #RealEstateMarketing #AI"""
CAR_IG += "#NRGTech #RealEstateTech #CanadianRealEstate #RealEstateMarketing #PropTech #OntarioRealEstate #RealEstateAgents"
assert len(CAR_IG) <= 2200 and CAR_IG.count("#") <= 30
assert len(CAR_IG.split("\n")[0]) < 125
assert len(LI) <= 3000
LI_ALT = "Three connected nodes labelled Your Website, Your CRM and Your Marketing, above the headline: We build what happens after the lead arrives."

def block(t): return "```\n" + t + "\n```\n"
md = f"""# NRGTech social launch kit

Prepared 2026-09-21. No pricing, no invented statistics, no client testimonials. Every claim comes from the live website.

## 1. Footer links (done, live on nrgtech.ca)
Instagram `@nrgtech.ca` · LinkedIn `/company/nrgtechca` · Facebook page. The Facebook link was shortened to `https://www.facebook.com/people/NRGtech/61550880715941/` (the tracking parameters in the original were removed; the page is the same).

---

## 2. Facebook page description

**Category:** Software Company (alternative: Marketing Agency)

**Intro** ({len(FB_INTRO)}/101 characters):
{block(FB_INTRO)}
**Short description / tagline** ({len(FB_SHORT)}/255 characters):
{block(FB_SHORT)}
**About (long description)** ({len(FB_ABOUT)} characters):
{block(FB_ABOUT)}
**Page details**
- Website: `https://nrgtech.ca`
- Email: `info@nrgtech.ca`
- Location: Ontario, Canada (service area: Canada)
- Action button: **Learn more** → `https://nrgtech.ca/nrg-ai`
- Profile picture: black circle with the icon only (in `NRGTech-Calendly-Branding/1-Profile-Picture`). Cover: 820×312.

---

## 3. Instagram profile

**Name field** (searchable, {len(IG_NAME)}/64):
{block(IG_NAME)}
**Bio** ({len(IG_BIO)}/150 characters, keep the line breaks):
{block(IG_BIO)}
**Link:** `https://nrgtech.ca/nrg-ai`  ·  **Category:** Software Company  ·  **Contact button:** Email `info@nrgtech.ca`

---

## 4. Facebook and Instagram posts (1080×1350, 4:5)

### The carousel caption (use this one: all five images in a single post, in order 1 to 5)

The first line is the only part shown before "more" on Instagram, so it carries the hook.

**Instagram caption** ({len(CAR_IG)}/2,200 characters):
{block(CAR_IG)}
**Facebook caption** ({len(CAR_FB)} characters; Facebook links are clickable, so it links directly):
{block(CAR_FB)}
Post the five images in this order: Meet NRGTech, After the lead, One team, Built for a real practice first, Start here.

### Or: five separate posts, one every two to three days

Five posts that work alone or as one swipeable Instagram carousel (the dots at the bottom show the position in the series). Suggested order: post 1 on launch day, then one every two to three days, ending with post 5. Or publish all five as a single carousel, using post 1's caption.

Image files are in `Facebook-Instagram-Posts/`. Instagram can't make caption links clickable, so the Instagram versions point to the bio link. Facebook can link directly.

"""
for n, name, f, alt, fb, ig in POSTS:
    md += f"### Post {n}: {name}\n`{f}`\n\n**Facebook caption**\n{block(fb)}\n**Instagram caption** (add the hashtags below as the last line or the first comment)\n{block(ig)}\n**Alt text:** {alt}\n\n"
md += f"""**Instagram hashtags** (same set on every post, pick 5–7):
{block(TAGS_IG)}
**Facebook:** no hashtags needed (add #NRGTech at most).

Deliberately avoided: #REALTOR and #MLS as tags (both are trademarked by real estate associations), and any price, offer or "starting at" wording.

---

## 5. LinkedIn: first post (company page)

Image: `LinkedIn-Post/NRGTech-LinkedIn-intro-post-1200x1200.png` (1200×1200). It's a different design from the Facebook/Instagram set, so followers of both don't see the same picture twice. The three nodes of the NRGTech mark carry the three pillars of the platform.

LinkedIn shows roughly the first 200 characters before "see more", so the opening line carries the hook.

**Post text** ({len(LI)}/3,000 characters):
{block(LI)}
**Alt text:** {LI_ALT}

**Tips**
- Post it from the company page, then have Narges, Roozbeh and Sara reshare it from their own profiles with one line each. Personal reshares travel much further than company posts.
- Add the link in the post body, not in a comment.
- Once the page has followers, a good second post is the "after the lead" flow (post 2 above, rewritten for LinkedIn).
"""
open(OUT, "w").write(md)
print("wrote", OUT, "| FB intro", len(FB_INTRO), "| FB short", len(FB_SHORT), "| FB about", len(FB_ABOUT), "| IG bio", len(IG_BIO), "| LI", len(LI))
