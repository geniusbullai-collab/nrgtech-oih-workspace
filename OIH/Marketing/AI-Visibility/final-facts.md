# Final facts sheet: Narges Shahsavarani / Ottawa Ideal Homes (for chat 4)

_Chat 6, 2026-11-25. The single source for structured data, page copy and profile text. Built from Narges's own answers (`narges-answers.md`, Narges 2026-11-24), Rome's decisions on them, and Research's checks (`_team/reports/2026-11-25-oih-facts-verification.md`). Anything not on this sheet stays off the site. All facts verified 2026-11-25; screenshots in `screenshots/`._

## Identity
| Field | Use exactly | Source |
|---|---|---|
| Name (English) | Narges Shahsavarani | everywhere |
| Name (Persian), `alternateName` | نرگس شاهسوارانی | Narges Q1 |
| Title | Public line: "REALTOR®, Royal LePage Team Realty, Brokerage". Schema `jobTitle`: "Sales Representative". CREA membership CONFIRMED (OREB REALTOR® member search); RECO: REGISTERED Salesperson #5023780, expires 2027-05-24, no conditions. REALTOR® always with ® and in capitals | Narges Q10 + Research 2026-11-25 |
| Brokerage (registered name, always in full) | Royal LePage Team Realty, Brokerage | RECO rule (O. Reg. 567/05 s. 12.1, TRESA s. 37) |
| Brand | Ottawa Ideal Homes (she is its founder) | live site |
| Languages, `knowsLanguage` | ["en", "fa"]; in words "English and Persian (Farsi)" | live site, realtor.ca |
| Phone | 613-263-4943 (`+1-613-263-4943`) | live site, realtor.ca |
| Email | narges@ottawaidealhomes.ca | live site |
| Office address | **1723 Carling Avenue, Ottawa, ON K2A 1C8** (`streetAddress` "1723 Carling Avenue", `postalCode` "K2A 1C8"), no "Suite 1". Canada Post returns K2A 1C8; K2A 1C9 covers only 1755–1779 Carling. **Google Business Profile wrongly shows K2A 1C9**: Narges corrects it (phone guide). Until she does, schema and Google differ by one character; build with K2A 1C8 anyway | Research 2026-11-25 (overrides Narges Q9, which followed Google) |
| Office hours | Monday to Friday, 9 am–7 pm. Schema `openingHoursSpecification` Mo–Fr 09:00–19:00 (or `openingHours` "Mo-Fr 09:00-19:00") | Narges Q7 + follow-up 2026-11-25 |
| Booking | https://calendly.com/ottawaidealhomes/consultation | live site |

## Background (public wording)
| Fact | Use | Do NOT use |
|---|---|---|
| Years | "Has lived in Ottawa for 23 years, in Nepean throughout" · "more than 17 years of investment experience" | "20 years", "over 20 years of investment experience", "17 years in Nepean" |
| Education | "an engineering background, an MBA and a PhD in Management from Carleton University". Carleton record: Doctor of Philosophy (Ph.D.), Management, 2015, thesis "Social Media for Government Use". Her research area (information systems, social media in government) may be described as such. MBA: self-reported, no public record, so no school or year | "P.Eng.", "Professional Engineer"; "PhD in Information Management"; "(2014)"; "MBA, Sprott (2004)" |
| Licence year | not shown anywhere | "licensed since 2021" |
| NRGTech | "founder of NRGTech" allowed in long bios only | "co-founder" |
| PerPalate | Keep on /narges: PerPalate Inc., the company behind the café **Crema House** | "BB Cafe" |
| Richard Robbins International | leave out | any mention |
| Awards | Option 2 only: "She received a Sales Achievement Award in 2022." Schema `award`: "Sales Achievement Award, Royal LePage (2022)". Given by Royal LePage | The Red Diamond (team) award anywhere; "award-winning" |
| Claims | factual only | "trusted", "expert", "best", "#1", "top"; the old tagline "Your Trusted Ottawa Real Estate Expert" |
| Tagline | "Buying and selling homes in Ottawa, in English and Persian" / «خرید و فروش خانه در اتاوا، به فارسی و انگلیسی» | |

## Photo and images (photo D, Oct 2026 shoot, DSC_7414, 8256 px original)
All in `OIH/Marketing/AI-Visibility/images/`:
| Use | File |
|---|---|
| Person `image`, square | `narges-square-1200.jpg` (1200×1200) |
| og:image / twitter:image on /narges and /fa | `narges-share-1200x630.jpg` |
| CREA / Royal LePage upload (Narges, via office) | `narges-crea-480x640.jpg` |
| Google Business Profile photo (Narges) | `narges-google-square-white.jpg` |
| Site-wide og:image | `oih-share-1200x630.jpg` |
| Business `logo` | `oih-logo-512.png` |
Never a NAIGES/HeyGen frame. Serve all from ottawaidealhomes.ca `/media/`.

## Profile links (`sameAs`)
Use: https://www.instagram.com/ottawaidealhomes/ · https://www.youtube.com/@ottawaidealhomes · https://www.facebook.com/Ottawaidealhomes · https://www.royallepage.ca/en/agent/ontario/ottawa/narges-shahsavarani/75007/ · https://www.realtor.ca/agent/2135650/narges-shahsavarani-1723-carling-avenue-suite-1-ottawa-ontario-k2a1c8 · https://iranianagent.com/agent/narges-shahsavarani
Do not use: LinkedIn (Narges Q11), the dead @NRGdiaries channel, workers.dev URLs.

## Build notes for chat 4
- Spec unchanged otherwise: `_team/reports/2026-11-24-oih-ai-visibility-plan.md` §4 (A structured data, B share image, C /fa page, D FAQ, E answer page, F workers.dev 301, G llms.txt, H copy hygiene).
- Crawler change is live (2026-11-25), so the workers.dev 301 (§4 F) can go now.
- Copy sources, all RECO-checked and through two Persian reviews: `persian-about-page-draft.md`, `persian-faq-draft.md`, `bios-and-name-lines.md`, `review-requests-and-gbp.md`.
- Live text to correct (§4 H): REALTOR® stays (membership confirmed) but always beside "Royal LePage Team Realty, Brokerage"; remove P.Eng.; /narges PhD line ("PhD in Information Management, Carleton (2014)" → "PhD in Management, Carleton University"); "over 20 years" → the two facts above; "17 years"/"20 years in Nepean"; licence year wherever shown; office hours → 9 am–7 pm; the "trusted" tagline in the Organization JSON-LD and head; the footer brokerage line that splits the registered name.

## Still open
| Item | Blocks | Owner |
|---|---|---|
| Google Business Profile postcode K2A 1C9 → K2A 1C8 | nothing on our side; schema uses K2A 1C8 | Narges (phone guide) |
| Persian page and FAQ: her read of the ✎ lines (`narges-persian-lines-note.md`) | the `/fa` page and Persian FAQ block (§4 C, D) | Narges, via Lux |
| MBA school/year | nothing; stated without school or year | — |

_Closed 2026-11-25 (Narges, follow-up): award = option 2, given by Royal LePage; office days Monday to Friday; PerPalate kept as Crema House; Richard Robbins left out; no objection to the facts list or K2A 1C8._
