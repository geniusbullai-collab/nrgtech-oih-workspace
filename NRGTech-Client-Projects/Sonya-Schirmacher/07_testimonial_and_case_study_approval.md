# Sonya: testimonial + case study approval (draft email, for Roozbeh to send)

Status 2026-10-21: her case study, her logo in the "Our Clients" band, her card on the homepage and her slide in the booth pitch deck are live on nrgtech.ca. Her **testimonial is NOT live**: the wording below is a draft that only she can approve. Her slide is built into the homepage testimonial slider (same design as Narges's) but switched off.

## Email to send

**Subject:** Can we feature your new site on NRGTech's website?

Hi Sonya,

We're really pleased with how your site turned out, and we'd like to feature it on nrgtech.ca. Three things, and you decide each one:

1. **A short case study** about your project, linking to sonyaschirmacher.com. It describes what we built and nothing else: no numbers, no claims about results.
2. **Your logo** in the "Our Clients" row on our homepage.
3. **A short testimonial from you**, with your photo, in the "What our clients are saying" section. I've drafted one below. Please change it to say whatever is true for you, or tell us to skip it. We will only publish wording you've approved.

Draft (edit freely):

> "I wanted a website that sounded like me, not like a template. NRGTech gave me a page for every community I serve, a logo to match, and a simple admin area where I can see my leads. They handled the technical side so I can stay with my clients."
> Sonya Schirmacher, sonyaschirmacher.com

Shorter options if you prefer:

> "NRGTech took care of everything: the design, the logo, the community pages and the technical side. I ended up with a site that looks like me and that I can run myself."

> "My web address used to just forward to my brokerage's page. Now I have my own website, my own communities and my own admin area, and I never had to figure out the technical side."

If you'd rather not appear on our site at all, tell us and we'll take it down right away.

(Note for Roozbeh: the site is still in review mode, with its "Preview for your review" banner and hidden from search engines, until you set `SITE_MODE=live`. Visitors who click through from our case study see that banner until then.)

Thank you,
Roozbeh

## Switching it on (internal)

In `nrg-ai/src/worker.js`, `SONYA_TESTIMONIAL`: paste her approved wording into `quote`, set `approved: true`, deploy with `zsh nrg-ai/scripts/deploy_worker.sh`. The homepage slider then gains her slide (portrait already embedded; `who` line is "Sonya Schirmacher, sonyaschirmacher.com"). Pouya's slide is switched on the same way with `POUYA_TESTIMONIAL`; the slider shows Narges first, then Pouya, then Sonya, with one dot per slide.
To take her down instead: remove the `sonya-schirmacher` section on the Case Studies page, the Sonya card on both pages and in the pitch deck's "In The Wild" slide, and the two `aria-label="Sonya Schirmacher"` logo chips (plus the `#sonyaLogoW` symbol).
