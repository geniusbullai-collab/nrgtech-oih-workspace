# Renovation pages: unsourced resale-return claims, rewritten

2026-11-25 · Content · for Rome → Tech. Drafts only; `worker.js` was not edited.

**Scope.** OIH `worker.js`: `RENOVATION_HUB_CONTENT` (hub, lines ~45612–45680) and the `renovation-hub/*` detail entries (lines ~51684–52140). Greps run: `70–80`, `60–70`, `50–75` (hyphen, en dash, `&ndash;`, `&#8211;`), `recoup`, `return the most`, `ROI`, `resale`, `% of cost`, `highest`, `best`, `most`, `pays for itself`.

**FAQPage JSON-LD.** None on these pages. The only FAQPage block in `worker.js` is `renderFAQPage` (/faq, built from `FAQ_CATEGORIES`), which has no renovation-return figures. The renovation FAQs render as HTML only, so the replacements below cover them fully.

**Count.** 27 required replacements (every unsourced percentage, every most/highest/best return claim, and three lines that point readers to the removed figures). 8 optional softenings (comparatives and non-return superlatives). Every find string below occurs exactly once in `worker.js` (checked by script against the file as of this report).

**Rules applied.** No numbers, no most/highest/best about returns, Canadian spelling, one idea per sentence, lengths within about 25% of the original. New strings contain no backticks, `${` or backslashes. Where the original sits in a backtick template (hub step 1, intros) the `&mdash;` entity style is kept.

## 1. Required replacements

| # | Route | Element (line) | Current text | Replacement |
|---|---|---|---|---|
| H1 | `/resources/renovation-hub` | HAI chat chip (question + label) (L45628) | { q: "Which renovations add the most resale value in Ottawa?", label: "Highest-ROI renovations" } | { q: "Which renovations tend to help resale value in Ottawa?", label: "Renovations & resale value" } |
| H2 | `/resources/renovation-hub` | Intro, paragraph 2 (L45633) | This guide covers which renovations tend to return the most value in Ottawa's market, | This guide covers which renovations Ottawa buyers tend to notice, |
| H3 | `/resources/renovation-hub` | Step 1 (Know Your Renovation ROI), paragraph 1 (L45640) | Kitchen and bathroom updates consistently return the most at resale, followed by curb appeal projects like landscaping and exterior refresh. Basement finishing adds usable square footage at a lower cost per square foot than an addition. | Buyers look closely at kitchens and bathrooms. A tidy exterior sets their first impression. Basement finishing adds usable square footage at a lower cost per square foot than an addition. How much of the cost comes back at sale depends on the home, the street and the quality of the work. |
| H4 | `/resources/renovation-hub` | Step 1, paragraph 2 (L45641) | The renovations that return the least are usually the most personal ones &mdash; a home theatre or a highly specific built-in rarely appeals broadly enough to recoup its cost. | Very personal projects are harder to win back at sale &mdash; a home theatre or a highly specific built-in may not appeal to enough buyers to cover its cost. |
| H5 | `/resources/renovation-hub` | Mosaic card: Kitchen Renovations (L45661) | body: "Consistently the highest-ROI renovation in most Ottawa homes — even a moderate refresh can meaningfully shift buyer interest." | body: "A kitchen sets the tone for the whole home — even a moderate refresh can meaningfully shift buyer interest." |
| H6 | `/resources/renovation-hub` | Mosaic card: Bathroom Updates (L45662) | body: "A modernized bathroom is one of the fastest, most cost-effective ways to freshen an older home." | body: "A modernized bathroom is a fast, practical way to freshen an older home." |
| H7 | `/resources/renovation-hub` | Mosaic card: Basement Finishing (L45663) | than building an addition — a strong value play. | than building an addition — space buyers can actually use. |
| H8 | `/resources/renovation-hub` | Mosaic card: Curb Appeal & Landscaping (L45664) | body: "First impressions start at the curb — landscaping and exterior refresh projects return well relative to their cost." | body: "First impressions start at the curb — landscaping and exterior refresh projects are a low-cost way to make a good one." |
| K1 | `/resources/renovation-hub/kitchen-renovations` | Meta description (seoDescription, also og:description) (L51688) | seoDescription: "Kitchen renovations consistently return the most at resale in Ottawa — what to prioritize, what to skip, and how to budget realistically." | seoDescription: "Planning a kitchen renovation in Ottawa? What buyers notice, what to prioritize, what to skip, and how to budget realistically." |
| K2 | `/resources/renovation-hub/kitchen-renovations` | Hero eyebrow (L51691) | heroEyebrow: "Renovation Hub &middot; Highest ROI" | heroEyebrow: "Renovation Hub &middot; The Heart of the Home" |
| K3 | `/resources/renovation-hub/kitchen-renovations` | Hero title (H1) (L51692) | heroTitle: "The Highest-ROI Renovation in Most Ottawa Homes" | heroTitle: "Plan a Kitchen That Fits Your Home and Street" |
| K4 | `/resources/renovation-hub/kitchen-renovations` | Intro, paragraph 1 (L51694) | Of every renovation an Ottawa homeowner can undertake, the kitchen consistently returns the most at resale &mdash; typically 70&ndash;80% of cost recouped, the highest of any major project. But not every kitchen dollar returns equally: cabinet refacing and countertop upgrades tend to outperform a full gut renovation on a cost-per-dollar-returned basis. | Buyers look closely at the kitchen, and a dated one can colour how they see the whole home. How much of a kitchen renovation's cost comes back at sale depends on the home, the neighbourhood and the quality of the work. Cabinet refacing and countertop upgrades often deliver much of the visual impact of a full gut renovation for far less money. |
| K5 | `/resources/renovation-hub/kitchen-renovations` | Checklist card: Cabinet Refacing or Painting (L51710) | body: "Often the single highest-return kitchen upgrade — a fraction of full replacement cost with most of the visual impact." | body: "Often a smart first upgrade — a fraction of full replacement cost with much of the visual impact." |
| K6 | `/resources/renovation-hub/kitchen-renovations` | FAQ 1 (question + answer, open by default) (L51724) | { q: "What's the average ROI on a kitchen renovation in Ottawa?", a: "Roughly 70–80% of cost recouped at resale, making it the highest-ROI renovation in most Ottawa homes — though the exact figure depends heavily on how well the finish level matches the neighbourhood.", open: true } | { q: "How much of a kitchen renovation's cost comes back at sale?", a: "It depends on the home, the neighbourhood and the quality of the work. A finish level that matches nearby homes usually holds up better at sale than one well above them. Narges can show you recent sales of renovated homes near you.", open: true } |
| B1 | `/resources/renovation-hub/bathroom-updates` | Meta description (seoDescription, also og:description) (L51745) | seoDescription: "A modernized bathroom is one of the fastest, most cost-effective ways to freshen an older Ottawa home — what to update first." | seoDescription: "A modernized bathroom is a fast, practical way to freshen an older Ottawa home — what to update first and what to budget for." |
| B2 | `/resources/renovation-hub/bathroom-updates` | Hero subtitle (L51750) | heroSub: "A modernized bathroom is a fast, cost-effective refresh — roughly 60–70% of cost recouped at resale." | heroSub: "A modernized bathroom is a fast, budget-friendly refresh — here's what to update first." |
| B3 | `/resources/renovation-hub/bathroom-updates` | Intro, paragraph 1 (last sentence) (L51751) | The good news: a bathroom refresh is one of the fastest and most cost-effective renovation projects available, typically returning 60&ndash;70% of cost at resale. | The good news: a bathroom refresh can often be done quickly and in stages. How much of its cost comes back at sale depends on the home and the quality of the work. |
| B4 | `/resources/renovation-hub/bathroom-updates` | Checklist card: Tile & Grout (L51768) | body: "Re-grouting or replacing dated or discoloured tile is one of the most noticeable, cost-effective updates available." | body: "Re-grouting or replacing dated or discoloured tile is a visible update that buyers pick up on right away." |
| B5 | `/resources/renovation-hub/bathroom-updates` | FAQ 1 (question + answer, open by default) (L51781) | { q: "What's the average ROI on a bathroom renovation?", a: "Roughly 60–70% of cost recouped at resale — one of the fastest, most cost-effective refreshes available, especially for an older bathroom that hasn't been touched in years.", open: true } | { q: "How much of a bathroom update's cost comes back at sale?", a: "It depends on the home, the neighbourhood and the quality of the work. A refresh is often a sensible place to start, especially in an older bathroom that hasn't been touched in years.", open: true } |
| Bs1 | `/resources/renovation-hub/basement-finishing` | Intro, paragraph 1 (first sentence) (L51808) | An unfinished basement is one of the most cost-effective ways to add real, usable living space to an Ottawa home &mdash; typically 50&ndash;75% of cost recouped at resale, at a lower cost per square foot than building an addition. | Finishing a basement adds real, usable living space to an Ottawa home at a lower cost per square foot than building an addition. How much of that cost comes back at sale depends on the home and the quality of the work. |
| Bs2 | `/resources/renovation-hub/basement-finishing` | FAQ 1 (question + answer, open by default) (L51838) | { q: "What's the ROI on finishing a basement?", a: "Roughly 50–75% of cost recouped, plus the practical benefit of real usable square footage — often at a lower cost per square foot than building an addition to the home.", open: true } | { q: "How much of a basement project's cost comes back at sale?", a: "It depends on the home, the neighbourhood and the quality of the work. You also gain real usable square footage, often at a lower cost per square foot than an addition.", open: true } |
| C1 | `/resources/renovation-hub/curb-appeal-landscaping` | Meta description (seoDescription, also og:description) (L51859) | seoDescription: "First impressions start at the curb — landscaping and exterior refresh projects return well relative to their cost in Ottawa." | seoDescription: "First impressions start at the curb — low-cost landscaping and exterior projects that help an Ottawa home show well." |
| C2 | `/resources/renovation-hub/curb-appeal-landscaping` | Hero subtitle (L51864) | heroSub: "Landscaping and exterior refresh projects return well relative to their low upfront cost." | heroSub: "Landscaping and exterior refresh projects are a low-cost way to sharpen a buyer's first impression." |
| C3 | `/resources/renovation-hub/curb-appeal-landscaping` | Ask-HAI prompt chip (L51888) | "What curb appeal projects give the best return before selling?" | "Which curb appeal projects are worth doing before selling?" |
| R1 | `/resources/renovation-hub/renovate-or-adjust-price` | Step 1 (title + body); points readers to the ROI figures being removed (L52100) | { title: "Calculate the renovation's likely ROI first", body: "Compare the project's expected cost against its typical resale return (see each renovation category's own ROI figures) before deciding it's worth doing." } | { title: "Weigh the cost against recent sales first", body: "Compare the project's expected cost with what similar homes nearby sold for, renovated and not, before deciding it's worth doing." } |
| R2 | `/resources/renovation-hub/renovate-or-adjust-price` | Checklist card: Renovation ROI (L52110) | body: "Compare the project's cost against its typical resale return before committing — not every renovation pays for itself." | body: "Compare the project's cost with recent sales of similar homes nearby before committing — not every renovation pays for itself." |
| R3 | `/resources/renovation-hub/renovate-or-adjust-price` | FAQ 1 answer (open by default) (L52124) | Compare the project's likely cost against its typical resale return, and weigh that against your timeline — some renovations genuinely pay for themselves, others net more as a straightforward price adjustment. | Compare the project's likely cost with recent sales of similar homes nearby, and weigh that against your timeline — sometimes the renovation makes sense, and sometimes a straightforward price adjustment nets more. |

## 2. Optional softenings (recommended, not required)

These carry no number and no most/highest/best return claim, so they can stay. They are listed because they still make a confident return or speed claim without a source, or because the question wording should match the new FAQs.

| # | Route | Element (line) | Current text | Replacement |
|---|---|---|---|---|
| O1 | `/resources/renovation-hub/kitchen-renovations` | Steps section title (L51698) | title: "Planning a Kitchen Renovation That Pays Off" | title: "Planning a Kitchen Renovation That Fits Your Home" |
| O2 | `/resources/renovation-hub/kitchen-renovations` | Step 1 body (comparative return claim) (L51700) | return more per dollar spent than a complete teardown in most cases. | often give you more visible change per dollar than a complete teardown. |
| O3 | `/resources/renovation-hub/kitchen-renovations` | FAQ 2 answer (comparative return claim) (L51725) | For most sellers, updating finishes (cabinets, counters, lighting) returns more per dollar than a full gut renovation | For many sellers, updating finishes (cabinets, counters, lighting) is a better fit than a full gut renovation |
| O4 | `/resources/renovation-hub/bathroom-updates` | Hero title (speed superlative, not a return claim) (L51749) | heroTitle: "One of the Fastest Ways to Freshen an Older Home" | heroTitle: "A Fast Way to Freshen an Older Home" |
| O5 | `/resources/renovation-hub/bathroom-updates` | Step 4 body (comparative return claim) (L51760) | a cosmetic refresh usually returns more per dollar than a full renovation." } | a cosmetic refresh is usually the more sensible spend than a full renovation." } |
| O6 | `/resources/renovation-hub/bathroom-updates` | FAQ 2 answer (comparative return claim) (L51782) | a cosmetic refresh (vanity, fixtures, tile, lighting) usually returns more per dollar than a full renovation. | a cosmetic refresh (vanity, fixtures, tile, lighting) is usually the more sensible spend than a full renovation. |
| O7 | `/resources/renovation-hub/financing-your-renovation` | FAQ: Should I finance a renovation if I'm planning to sell soon? (answer opening) (L52012) | It depends on the project's ROI and your timeline &mdash; some renovations pay for themselves at resale, others don't. | It depends on the project and your timeline &mdash; some renovations recover more of their cost at sale than others, and none is certain to. |
| O8 | `/resources/renovation-hub/curb-appeal-landscaping` | FAQ 1 question + answer tail (question matches the new kitchen/bathroom/basement wording; 'lowest-risk' is a superlative left by claims-hygiene row 30) (L51895) | { q: "What's the ROI on curb appeal and landscaping?", a: "It varies by home and market, and no project is certain to pay for itself. Because these projects are inexpensive, they are usually the lowest-risk way to improve first impressions before you list.", open: true } | { q: "How much of a curb appeal project's cost comes back at sale?", a: "It varies by home and market, and no project is certain to pay for itself. Because these projects are inexpensive, they are usually a low-risk way to improve first impressions before you list.", open: true } |

## 3. Find/replace list for Tech (exact strings)

Apply as literal string replacements (not regex), each exactly once. Same pairs as machine-readable JSON: `_team/reports/2026-11-25-renovation-claims-rewrite.json` (fields `id`, `tier`, `route`, `element`, `find`, `replace`). Quotes inside the strings are the file's own JS quotes; `\'` does not appear anywhere (the apostrophes sit inside double-quoted or backtick JS strings).

### H1 (required) · `/resources/renovation-hub` · HAI chat chip (question + label)

Find:
```text
{ q: "Which renovations add the most resale value in Ottawa?", label: "Highest-ROI renovations" }
```
Replace with:
```text
{ q: "Which renovations tend to help resale value in Ottawa?", label: "Renovations & resale value" }
```

### H2 (required) · `/resources/renovation-hub` · Intro, paragraph 2

Find:
```text
This guide covers which renovations tend to return the most value in Ottawa's market,
```
Replace with:
```text
This guide covers which renovations Ottawa buyers tend to notice,
```

### H3 (required) · `/resources/renovation-hub` · Step 1 (Know Your Renovation ROI), paragraph 1

Find:
```text
Kitchen and bathroom updates consistently return the most at resale, followed by curb appeal projects like landscaping and exterior refresh. Basement finishing adds usable square footage at a lower cost per square foot than an addition.
```
Replace with:
```text
Buyers look closely at kitchens and bathrooms. A tidy exterior sets their first impression. Basement finishing adds usable square footage at a lower cost per square foot than an addition. How much of the cost comes back at sale depends on the home, the street and the quality of the work.
```

### H4 (required) · `/resources/renovation-hub` · Step 1, paragraph 2

Find:
```text
The renovations that return the least are usually the most personal ones &mdash; a home theatre or a highly specific built-in rarely appeals broadly enough to recoup its cost.
```
Replace with:
```text
Very personal projects are harder to win back at sale &mdash; a home theatre or a highly specific built-in may not appeal to enough buyers to cover its cost.
```

### H5 (required) · `/resources/renovation-hub` · Mosaic card: Kitchen Renovations

Find:
```text
body: "Consistently the highest-ROI renovation in most Ottawa homes — even a moderate refresh can meaningfully shift buyer interest."
```
Replace with:
```text
body: "A kitchen sets the tone for the whole home — even a moderate refresh can meaningfully shift buyer interest."
```

### H6 (required) · `/resources/renovation-hub` · Mosaic card: Bathroom Updates

Find:
```text
body: "A modernized bathroom is one of the fastest, most cost-effective ways to freshen an older home."
```
Replace with:
```text
body: "A modernized bathroom is a fast, practical way to freshen an older home."
```

### H7 (required) · `/resources/renovation-hub` · Mosaic card: Basement Finishing

Find:
```text
than building an addition — a strong value play.
```
Replace with:
```text
than building an addition — space buyers can actually use.
```

### H8 (required) · `/resources/renovation-hub` · Mosaic card: Curb Appeal & Landscaping

Find:
```text
body: "First impressions start at the curb — landscaping and exterior refresh projects return well relative to their cost."
```
Replace with:
```text
body: "First impressions start at the curb — landscaping and exterior refresh projects are a low-cost way to make a good one."
```

### K1 (required) · `/resources/renovation-hub/kitchen-renovations` · Meta description (seoDescription, also og:description)

Find:
```text
seoDescription: "Kitchen renovations consistently return the most at resale in Ottawa — what to prioritize, what to skip, and how to budget realistically."
```
Replace with:
```text
seoDescription: "Planning a kitchen renovation in Ottawa? What buyers notice, what to prioritize, what to skip, and how to budget realistically."
```

### K2 (required) · `/resources/renovation-hub/kitchen-renovations` · Hero eyebrow

Find:
```text
heroEyebrow: "Renovation Hub &middot; Highest ROI"
```
Replace with:
```text
heroEyebrow: "Renovation Hub &middot; The Heart of the Home"
```

### K3 (required) · `/resources/renovation-hub/kitchen-renovations` · Hero title (H1)

Find:
```text
heroTitle: "The Highest-ROI Renovation in Most Ottawa Homes"
```
Replace with:
```text
heroTitle: "Plan a Kitchen That Fits Your Home and Street"
```

### K4 (required) · `/resources/renovation-hub/kitchen-renovations` · Intro, paragraph 1

Find:
```text
Of every renovation an Ottawa homeowner can undertake, the kitchen consistently returns the most at resale &mdash; typically 70&ndash;80% of cost recouped, the highest of any major project. But not every kitchen dollar returns equally: cabinet refacing and countertop upgrades tend to outperform a full gut renovation on a cost-per-dollar-returned basis.
```
Replace with:
```text
Buyers look closely at the kitchen, and a dated one can colour how they see the whole home. How much of a kitchen renovation's cost comes back at sale depends on the home, the neighbourhood and the quality of the work. Cabinet refacing and countertop upgrades often deliver much of the visual impact of a full gut renovation for far less money.
```

### K5 (required) · `/resources/renovation-hub/kitchen-renovations` · Checklist card: Cabinet Refacing or Painting

Find:
```text
body: "Often the single highest-return kitchen upgrade — a fraction of full replacement cost with most of the visual impact."
```
Replace with:
```text
body: "Often a smart first upgrade — a fraction of full replacement cost with much of the visual impact."
```

### K6 (required) · `/resources/renovation-hub/kitchen-renovations` · FAQ 1 (question + answer, open by default)

Find:
```text
{ q: "What's the average ROI on a kitchen renovation in Ottawa?", a: "Roughly 70–80% of cost recouped at resale, making it the highest-ROI renovation in most Ottawa homes — though the exact figure depends heavily on how well the finish level matches the neighbourhood.", open: true }
```
Replace with:
```text
{ q: "How much of a kitchen renovation's cost comes back at sale?", a: "It depends on the home, the neighbourhood and the quality of the work. A finish level that matches nearby homes usually holds up better at sale than one well above them. Narges can show you recent sales of renovated homes near you.", open: true }
```

### B1 (required) · `/resources/renovation-hub/bathroom-updates` · Meta description (seoDescription, also og:description)

Find:
```text
seoDescription: "A modernized bathroom is one of the fastest, most cost-effective ways to freshen an older Ottawa home — what to update first."
```
Replace with:
```text
seoDescription: "A modernized bathroom is a fast, practical way to freshen an older Ottawa home — what to update first and what to budget for."
```

### B2 (required) · `/resources/renovation-hub/bathroom-updates` · Hero subtitle

Find:
```text
heroSub: "A modernized bathroom is a fast, cost-effective refresh — roughly 60–70% of cost recouped at resale."
```
Replace with:
```text
heroSub: "A modernized bathroom is a fast, budget-friendly refresh — here's what to update first."
```

### B3 (required) · `/resources/renovation-hub/bathroom-updates` · Intro, paragraph 1 (last sentence)

Find:
```text
The good news: a bathroom refresh is one of the fastest and most cost-effective renovation projects available, typically returning 60&ndash;70% of cost at resale.
```
Replace with:
```text
The good news: a bathroom refresh can often be done quickly and in stages. How much of its cost comes back at sale depends on the home and the quality of the work.
```

### B4 (required) · `/resources/renovation-hub/bathroom-updates` · Checklist card: Tile & Grout

Find:
```text
body: "Re-grouting or replacing dated or discoloured tile is one of the most noticeable, cost-effective updates available."
```
Replace with:
```text
body: "Re-grouting or replacing dated or discoloured tile is a visible update that buyers pick up on right away."
```

### B5 (required) · `/resources/renovation-hub/bathroom-updates` · FAQ 1 (question + answer, open by default)

Find:
```text
{ q: "What's the average ROI on a bathroom renovation?", a: "Roughly 60–70% of cost recouped at resale — one of the fastest, most cost-effective refreshes available, especially for an older bathroom that hasn't been touched in years.", open: true }
```
Replace with:
```text
{ q: "How much of a bathroom update's cost comes back at sale?", a: "It depends on the home, the neighbourhood and the quality of the work. A refresh is often a sensible place to start, especially in an older bathroom that hasn't been touched in years.", open: true }
```

### Bs1 (required) · `/resources/renovation-hub/basement-finishing` · Intro, paragraph 1 (first sentence)

Find:
```text
An unfinished basement is one of the most cost-effective ways to add real, usable living space to an Ottawa home &mdash; typically 50&ndash;75% of cost recouped at resale, at a lower cost per square foot than building an addition.
```
Replace with:
```text
Finishing a basement adds real, usable living space to an Ottawa home at a lower cost per square foot than building an addition. How much of that cost comes back at sale depends on the home and the quality of the work.
```

### Bs2 (required) · `/resources/renovation-hub/basement-finishing` · FAQ 1 (question + answer, open by default)

Find:
```text
{ q: "What's the ROI on finishing a basement?", a: "Roughly 50–75% of cost recouped, plus the practical benefit of real usable square footage — often at a lower cost per square foot than building an addition to the home.", open: true }
```
Replace with:
```text
{ q: "How much of a basement project's cost comes back at sale?", a: "It depends on the home, the neighbourhood and the quality of the work. You also gain real usable square footage, often at a lower cost per square foot than an addition.", open: true }
```

### C1 (required) · `/resources/renovation-hub/curb-appeal-landscaping` · Meta description (seoDescription, also og:description)

Find:
```text
seoDescription: "First impressions start at the curb — landscaping and exterior refresh projects return well relative to their cost in Ottawa."
```
Replace with:
```text
seoDescription: "First impressions start at the curb — low-cost landscaping and exterior projects that help an Ottawa home show well."
```

### C2 (required) · `/resources/renovation-hub/curb-appeal-landscaping` · Hero subtitle

Find:
```text
heroSub: "Landscaping and exterior refresh projects return well relative to their low upfront cost."
```
Replace with:
```text
heroSub: "Landscaping and exterior refresh projects are a low-cost way to sharpen a buyer's first impression."
```

### C3 (required) · `/resources/renovation-hub/curb-appeal-landscaping` · Ask-HAI prompt chip

Find:
```text
"What curb appeal projects give the best return before selling?"
```
Replace with:
```text
"Which curb appeal projects are worth doing before selling?"
```

### R1 (required) · `/resources/renovation-hub/renovate-or-adjust-price` · Step 1 (title + body); points readers to the ROI figures being removed

Find:
```text
{ title: "Calculate the renovation's likely ROI first", body: "Compare the project's expected cost against its typical resale return (see each renovation category's own ROI figures) before deciding it's worth doing." }
```
Replace with:
```text
{ title: "Weigh the cost against recent sales first", body: "Compare the project's expected cost with what similar homes nearby sold for, renovated and not, before deciding it's worth doing." }
```

### R2 (required) · `/resources/renovation-hub/renovate-or-adjust-price` · Checklist card: Renovation ROI

Find:
```text
body: "Compare the project's cost against its typical resale return before committing — not every renovation pays for itself."
```
Replace with:
```text
body: "Compare the project's cost with recent sales of similar homes nearby before committing — not every renovation pays for itself."
```

### R3 (required) · `/resources/renovation-hub/renovate-or-adjust-price` · FAQ 1 answer (open by default)

Find:
```text
Compare the project's likely cost against its typical resale return, and weigh that against your timeline — some renovations genuinely pay for themselves, others net more as a straightforward price adjustment.
```
Replace with:
```text
Compare the project's likely cost with recent sales of similar homes nearby, and weigh that against your timeline — sometimes the renovation makes sense, and sometimes a straightforward price adjustment nets more.
```

### O1 (optional) · `/resources/renovation-hub/kitchen-renovations` · Steps section title

Find:
```text
title: "Planning a Kitchen Renovation That Pays Off"
```
Replace with:
```text
title: "Planning a Kitchen Renovation That Fits Your Home"
```

### O2 (optional) · `/resources/renovation-hub/kitchen-renovations` · Step 1 body (comparative return claim)

Find:
```text
return more per dollar spent than a complete teardown in most cases.
```
Replace with:
```text
often give you more visible change per dollar than a complete teardown.
```

### O3 (optional) · `/resources/renovation-hub/kitchen-renovations` · FAQ 2 answer (comparative return claim)

Find:
```text
For most sellers, updating finishes (cabinets, counters, lighting) returns more per dollar than a full gut renovation
```
Replace with:
```text
For many sellers, updating finishes (cabinets, counters, lighting) is a better fit than a full gut renovation
```

### O4 (optional) · `/resources/renovation-hub/bathroom-updates` · Hero title (speed superlative, not a return claim)

Find:
```text
heroTitle: "One of the Fastest Ways to Freshen an Older Home"
```
Replace with:
```text
heroTitle: "A Fast Way to Freshen an Older Home"
```

### O5 (optional) · `/resources/renovation-hub/bathroom-updates` · Step 4 body (comparative return claim)

Find:
```text
a cosmetic refresh usually returns more per dollar than a full renovation." }
```
Replace with:
```text
a cosmetic refresh is usually the more sensible spend than a full renovation." }
```

### O6 (optional) · `/resources/renovation-hub/bathroom-updates` · FAQ 2 answer (comparative return claim)

Find:
```text
a cosmetic refresh (vanity, fixtures, tile, lighting) usually returns more per dollar than a full renovation.
```
Replace with:
```text
a cosmetic refresh (vanity, fixtures, tile, lighting) is usually the more sensible spend than a full renovation.
```

### O7 (optional) · `/resources/renovation-hub/financing-your-renovation` · FAQ: Should I finance a renovation if I'm planning to sell soon? (answer opening)

Find:
```text
It depends on the project's ROI and your timeline &mdash; some renovations pay for themselves at resale, others don't.
```
Replace with:
```text
It depends on the project and your timeline &mdash; some renovations recover more of their cost at sale than others, and none is certain to.
```

### O8 (optional) · `/resources/renovation-hub/curb-appeal-landscaping` · FAQ 1 question + answer tail (question matches the new kitchen/bathroom/basement wording; 'lowest-risk' is a superlative left by claims-hygiene row 30)

Find:
```text
{ q: "What's the ROI on curb appeal and landscaping?", a: "It varies by home and market, and no project is certain to pay for itself. Because these projects are inexpensive, they are usually the lowest-risk way to improve first impressions before you list.", open: true }
```
Replace with:
```text
{ q: "How much of a curb appeal project's cost comes back at sale?", a: "It varies by home and market, and no project is certain to pay for itself. Because these projects are inexpensive, they are usually a low-risk way to improve first impressions before you list.", open: true }
```

## 4. Seen and deliberately left alone

- Contingency ranges (10–20% hub/financing/mistakes, 10–15% kitchen step): budgeting advice, not return claims. Note the kitchen page says 10–15% while every other page says 10–20%; worth aligning, but outside this brief.
- "rarely returns its full cost" (kitchen layout card L51713, mistakes L52042 and L52051): qualitative caution, no figure.
- Four `seoTitle`s "… — ROI & Planning Guide", hub step title "Know Your Renovation ROI", hub `heroSub` "ROI-focused renovation planning — what pays off at resale…", hub `seoDescription` "Renovation ROI, planning, and what actually adds resale value in Ottawa." (L43481): the word ROI with no number. Can stay; if Roozbeh wants the word gone, change them as one SEO decision rather than piecemeal.
- Mistakes page title "The Mistakes That Cost Renovators the Most" (L52034): about mistakes, not returns.
- Hub `roi: []` array and the `roi` section renderer (L54039): already out of the layout, renders nothing.
- Outside these pages: `/services` renovation card (L205–206) says projects "add real value" and "how to sequence work for the best return". No figure; flagged only.

## 5. Notes for Tech

- `_checks/smoke_vis_addon.cjs` L106 already asserts the hub text has no `70–80%`, `60–70%`, `50–75%`. It reads the hub only; consider extending it to the three detail routes (kitchen, bathroom, basement) so the figures cannot come back.
- `_checks/patch_vis_addon.py` L75–77 still holds the old ROI bar notes with the percentages. If that patch is ever re-run it would only touch the removed `roi` array, but do not reuse its strings.
- Claims-hygiene row 30 (`HYGIENE` const, L265, generated by `_checks/patch_claims_hygiene.py`) owns the curb FAQ answer that O8 touches. `_checks/smoke_hygiene.cjs` L54 fails if a row's `after` text is no longer in the source, so O8 needs row 30's `after` updated in both places (or O8 dropped). No other replacement here overlaps a HYGIENE row.


## Rome-chat-6 decision (2026-11-25)
Apply all 27 required pairs and optional O1–O7. Drop O8 (it would change claims-hygiene row 30, which smoke_hygiene pins). Keep the word "ROI" in seoTitles and the hub subtitle where no number is attached. /services "best return" line: out of scope for this add-on, flagged to Rome.
