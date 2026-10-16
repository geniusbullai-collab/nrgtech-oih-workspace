---
name: nrgtech-linkedin-post
description: Designs one new, unique NRGTech LinkedIn company-page post (image + post text) every Wednesday morning
---

Create ONE new, ready-to-publish LinkedIn company-page post for NRGTech (a Canadian digital-services company for real estate: websites, MLS®/IDX, CRM, marketing, AI; site nrgtech.ca; LinkedIn /company/nrgtechca/). Do not publish anything. Only produce the files for the user to post.

Working folder: `/Users/roozbeh/NRGTech Website-Code-Claude/NRGTech-Social-Media/`

1. Read `Weekly-Posts/PLAYBOOK.md` in full. It has the brand kit, the voice rules, the verified claims list, the topic bank and the post log. Follow its rules exactly: no prices, no invented stats or testimonials, only verified claims, one CTA, no #REALTOR/#MLS hashtags.
2. Choose a topic whose core message is NOT already in the post log, on any channel. LinkedIn suits a professional, insight-led angle aimed at agents, team leads and brokers: industry problem → how NRGTech solves it, compliance (CASL/PIPEDA), ROI/measurement, AI search/GEO, operations lessons from running it live at Ottawa Ideal Homes, and the founder perspective (Narges Shahsavarani). Vary the angle from the previous LinkedIn post in the log.
3. Design the image: a 1200×1200 PNG in the NRGTech brand (black background, teal #4fa7b8 / indigo #7c8ce0 glow, Inter + IBM Plex Mono, the mesh-icon + wordmark lockup, nrgtech.ca). Reuse the helpers in `_source/build_posts.py` (CSS, icon(), lockup(), page(), shot()) by importing from it. Write a new script, `Weekly-Posts/<YYYY-MM-DD>-linkedin-<short-slug>/build.py`, that renders with headless Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`) the same way. Asset paths are relative to `_source/`, so write the HTML into `_source/` or copy `assets/` + `fonts/` as needed. Use a layout distinct from the recent posts: a diagram, a numbered framework, a stat-free comparison table, a quote card from the founder's perspective (no fabricated quotes; phrase it as the company's view), etc. Keep it to a maximum of about 30 words on the image.
4. Open the rendered PNG with the Read tool and check it: nothing clipped or overlapping, no blank edge strips, fonts loaded. Fix and re-render until clean.
5. Write `post.md` in the same folder with: the LinkedIn post text (a strong hook in the first ~200 characters before "see more", short paragraphs, → bullets where useful, 900–1,800 characters, one CTA with the link in the body, usually nrgtech.ca/nrg-ai, then 3–5 hashtags), the character count, alt text, a suggested posting time (Wed mid-morning), and a one-line suggested reshare comment for team members' personal profiles.
6. Append a row to the Post log table in PLAYBOOK.md: date | LinkedIn | topic / core message | folder.
7. Send the PNG and post.md to the user with SendUserFile (status: proactive, display: render for the image), with a one-line caption naming the topic. End with a two-line summary.