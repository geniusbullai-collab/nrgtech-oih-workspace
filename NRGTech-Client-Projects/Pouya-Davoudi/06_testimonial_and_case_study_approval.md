# Pouya: testimonial + case study approval (draft email, for Roozbeh to send)

Status 2026-10-14: the case study and Pouya's logo are live on nrgtech.ca. His **testimonial is NOT live**: the wording below is a draft that only he can approve. It is built into the homepage but switched off.

## Email to send

**Subject:** Can we feature your new site on NRGTech's website?

Hi Pouya,

We're very proud of how your site turned out, and we'd like to feature it on nrgtech.ca. Three things, and you decide each one:

1. **A short case study** about your project, linking to pouyarealtor.ca (it's already up on our Case Studies page). It describes what we built and nothing else: no numbers, no claims about results.
2. **Your logo mark** in the "Our Clients" row on our homepage.
3. **A short testimonial from you**, with your photo, next to the one from Narges. I've drafted one below. Please change it to say whatever is true for you, or tell us to skip it. We will only publish wording you've approved.

Draft (edit freely):

> "I wanted a site that was clearly mine, and NRGTech built exactly that: my own domain, a blog, a reviews page and a simple admin area I can run myself. They wrote the content with me and handled the technical side, so I could stay focused on my clients."
> Pouya Davoudi, pouyarealtor.ca

Shorter options if you prefer:

> "NRGTech took care of everything: the domain, the design, the writing and the technical side. I ended up with a site that looks like me and that I can update myself."

> "I had a page on my brokerage's platform. Now I have my own website, my own blog and my own reviews page, and I can manage all of it without calling a developer."

If you'd rather not appear on our site at all, tell us and we'll take it down right away.

Thank you,
Roozbeh

## Switching it on (internal)

In `nrg-ai/src/worker.js`, `POUYA_TESTIMONIAL`: paste his approved wording into `quote`, set `approved: true`, deploy with `zsh nrg-ai/scripts/deploy_worker.sh`. The "What our clients are saying" section then becomes a two-slide slider, Narges first and Pouya second, with the same portrait design (his headshot is already embedded; `who` line is "Pouya Davoudi, pouyarealtor.ca"). Dots, swipe and 9-second auto-advance are already built; with one slide it looks exactly as before. To take his name, logo and case study down instead: remove the `pouya-davoudi` section on the Case Studies page, the second case card on both pages, and the two `aria-label="Pouya Davoudi"` logo chips.

## Before the case study links to his site

pouyarealtor.ca is still in **review mode** (small "Preview for your review" banner, blocked from search engines) until `SITE_MODE=live`. Visitors who click "Visit pouyarealtor.ca" from our site see that banner until launch (target 2026-10-23).
