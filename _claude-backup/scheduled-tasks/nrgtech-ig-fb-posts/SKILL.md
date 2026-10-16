---
name: nrgtech-ig-fb-posts
description: Designs one new, unique NRGTech Instagram/Facebook post (image + captions) every Monday and Thursday morning
---

Create ONE new, ready-to-publish Instagram + Facebook post for NRGTech (a Canadian digital-services company for real estate: websites, MLS®/IDX, CRM, marketing, AI; site nrgtech.ca). Do not publish anything. Only produce the files for the user to post.

Working folder: `/Users/roozbeh/NRGTech Website-Code-Claude/NRGTech-Social-Media/`

1. Read `Weekly-Posts/PLAYBOOK.md` in full. It has the brand kit, the voice rules, the verified claims list, the topic bank and the post log. Follow its rules exactly: no prices, no invented stats or testimonials, only verified claims, one CTA, no #REALTOR/#MLS hashtags.
2. Choose a topic whose core message is NOT already in the post log, on any channel. Rotate the type across runs: feature spotlight, problem→solution, myth vs. fact, checklist/tips, founder/proof (Ottawa Ideal Homes), or audience-specific (solo / team / brokerage). Don't reuse the format of the previous IG/FB post. It's fine to invent a new topic, as long as every claim is on the verified list.
3. Design the image: 1080×1350 PNG in the NRGTech brand (black background, teal #4fa7b8 / indigo #7c8ce0 glow, Inter + IBM Plex Mono, the mesh-icon + wordmark lockup at top, nrgtech.ca at bottom). Reuse the helpers in `_source/build_posts.py` (CSS, icon(), lockup(), page(), shot()) by importing from it. Write a new script, `Weekly-Posts/<YYYY-MM-DD>-igfb-<short-slug>/build.py`, that renders with headless Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`) the same way. Asset paths are relative to `_source/`, so write the HTML into `_source/` or copy `assets/` + `fonts/` as needed. Make it visually distinct from the recent posts in the log: a different layout or graphic (e.g. a big-type statement, numbered steps, a before/after split, a checklist card, a UI-style mockup card, a diagram). Keep text large and legible on a phone, with a maximum of about 25 words on the image. A 2–5 slide carousel is allowed when the format suits it (checklists, steps).
4. Open the rendered PNG(s) with the Read tool and check them: nothing clipped or overlapping, no blank edge strips, fonts loaded (Inter, not a fallback serif). Fix and re-render until clean.
5. Write `caption.md` in the same folder with: the Instagram caption (hook in the first line, short paragraphs, CTA "link in bio", then 5–8 hashtags), the Facebook caption (same message adapted, direct link nrgtech.ca/nrg-ai or a relevant nrgtech.ca page, 0–3 hashtags), alt text, and a one-line suggested posting time.
6. Append a row to the Post log table in PLAYBOOK.md: date | IG/FB | topic / core message | folder.
7. Send the PNG(s) and caption.md to the user with SendUserFile (status: proactive, display: render for the images), with a one-line caption naming the topic. End with a two-line summary.