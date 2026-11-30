# OIH facts verification: postcode, CREA membership, degrees

Research → Rome, 2026-11-25. Read-only checks: no sign-ins, no contact with anyone, no CAPTCHAs, nothing downloaded. All checks were made on 2026-11-25.

## Outcome

1. **Postcode = K2A 1C8, not K2A 1C9.** Canada Post's own lookup returns K2A 1C8 for both "1723 Carling Ave" and "1-1723 Carling Ave". A reverse lookup of K2A 1C9 shows that code covers only 1755 to 1779 Carling Ave (7 addresses), which is a different block. Google Business Profile is the odd one out. Narges's choice of K2A 1C9 rests on Google alone, so it should be changed to K2A 1C8 in structured data, profiles and the Google Business Profile itself.
2. **CREA membership: CONFIRMED.** She is listed in OREB's own REALTOR® member search, and OREB states that every OREB member is also a CREA member. Her realtor.ca profile has REALTOR® labels and its data comes from the Ottawa Real Estate Board. RECO shows her as **REGISTERED** Salesperson #5023780, expiring 2027/05/24, with no conditions or discipline history. "REALTOR®" may be used.
3. **Degrees: the PhD wording on the live site is wrong in two places.** Carleton's repository records a **Doctor of Philosophy (Ph.D.)**, discipline **Management**, issued **2015**. The site says "PhD in Information Management, Carleton (2014)", but Carleton does not record "Information Management" as the program or 2014 as the year. No public record of the MBA was found. The 2004 MBA ("Concentration in IT Marketing") appears only in her own realtor.ca bio, so it is self-reported and unverified.

## Verdict table

| Fact | Verdict | Evidence (URL · what it shows) | Checked |
|---|---|---|---|
| Postcode, 1723 Carling Ave | **K2A 1C8** (verified at the primary source) | Canada Post Find a Postal Code, https://www.canadapost-postescanada.ca/cpc/en/tools/find-a-postal-code.page · "1723 CARLING AVE / OTTAWA ON K2A 1C8" (screenshot `canadapost-1723-carling.png`). Typing "1-1723 Carling Ave" (the Suite 1 form) suggests "1-1723 Carling Ave Ottawa, ON, K2A 1C8" | 2026-11-25 |
| (same) | K2A 1C9 is the wrong code | Same tool, reverse search "K2A 1C9" · "Carling Ave, Ottawa - 7 Addresses": 1755, 1765, 1767, 1769, 1771, 1775, 1779 Carling Ave. 1723 is not one of them (screenshot `canadapost-k2a-1c9-reverse.png`) | 2026-11-25 |
| (same) | supports K2A 1C8 | RECO register, https://registrantsearch.reco.on.ca/ (RECO ID 5023780) · brokerage address "1723 CARLING AVE OTTAWA, ON K2A 1C8" | 2026-11-25 |
| (same) | supports K2A 1C8 | OREB member search, https://www.oreb.ca/find-a-realtor/ · "1723 CARLING AVENUE, SUITE 1, OTTAWA, Ontario, K2A 1C8" | 2026-11-25 |
| (same) | supports K2A 1C8 | realtor.ca profile, https://www.realtor.ca/agent/2135650/narges-shahsavarani-1723-carling-avenue-suite-1-ottawa-ontario-k2a1c8 · "1723 CARLING AVENUE, SUITE 1 / OTTAWA, Ontario K2A1C8" | 2026-11-25 |
| (same) | supports K2A 1C8 | royallepage.ca, as quoted in the brief · "1723 CARLING AVE. … K2A 1C8" (not re-opened today) | per brief |
| (same) | outlier | Google Business Profile · K2A 1C9 (per brief and Narges's answer Q9). Google's code does not match Canada Post | per brief |
| Suite 1 | Optional. It does not change the postcode | Canada Post returns K2A 1C8 with or without unit 1. OREB and realtor.ca include "Suite 1". RECO and Canada Post's civic result omit it. Using "1723 Carling Ave, Suite 1" or "Unit 1" is correct but not required. Keep one form everywhere (NAP consistency) | 2026-11-25 |
| CREA membership / REALTOR® | **CONFIRMED** | OREB REALTOR® Search Tool, https://www.oreb.ca/find-a-realtor/ · search "Shahsavarani" returns "Narges Shahsavarani, Salesperson, ROYAL LEPAGE TEAM REALTY, http://www.ottawaidealhomes.ca". The page says the directory "is updated monthly to reflect Member and brokerage changes" (screenshot `oreb-member-search.png`) | 2026-11-25 |
| (same) | rule linking OREB to CREA | OREB FAQ, https://www.oreb.ca/faq/realtors-and-the-mls-system/ · "Every member of the Ottawa Real Estate Board is also a Member of CREA." | 2026-11-25 |
| (same) | supporting | realtor.ca profile (URL above) · labels "REALTOR® Website" and "REALTOR® Profile", footer "Data provided by: Ottawa Real Estate Board". The site footer says the REALTOR® marks "identify real estate professionals who are members of CREA". CREA tells consumers to check membership with REALTOR.ca's Find a REALTOR®: https://www.crea.ca/cafe/the-difference-between-a-realtor-and-a-real-estate-agent/ (screenshot `realtorca-crea-check.png`) | 2026-11-25 |
| (same) | not found | CREA does not publish, on any page I found, an explicit rule that only CREA members get a realtor.ca profile. So realtor.ca alone is strong but indirect evidence. The OREB listing plus the OREB rule is what makes this confirmed | 2026-11-25 |
| RECO registration | **REGISTERED** | RECO Registrant Search, https://registrantsearch.reco.on.ca/ (search by RECO ID 5023780) · Legal Name Narges Shahsavarani; Category Salesperson; Registration Number 5023780; Status REGISTERED; Expiry 2027/05/24; Brokerage Name TEAM REALTY INC.; Trade Name ROYAL LEPAGE TEAM REALTY; Conditions and Discipline History: None (screenshot `reco-register.png`) | 2026-11-25 |
| PhD | **Exists, but the site wording is wrong** | Carleton institutional repository (CURVE, now on Scholaris), https://carleton.scholaris.ca/items/7554a72f-b7d7-43fb-b6ec-d2a995277beb/full (old CURVE and repository.library.carleton.ca links 301-redirect here) · title "Social Media for Government Use"; author Shahsavarani, Narges; dc.date.issued 2015; thesis.degree.name "Doctor of Philosophy (Ph.D.)"; thesis.degree.level Doctoral; thesis.degree.discipline "Management"; publisher Carleton University; DOI 10.22215/etd/2015-10754; handle https://hdl.handle.net/20.500.14718/32124 (screenshot `carleton-thesis-record.png`) | 2026-11-25 |
| (same) | program context | Sprott School of Business, https://sprott.carleton.ca/phd-in-management · Carleton's PhD in Management is a Sprott program, with Information Systems as one of its research areas. So "information management/systems" fits as her **research area**, not as the degree name | 2026-11-25 |
| MBA | **Unverified (self-reported)** | Her realtor.ca bio (URL above) · "graduating from Carleton University with a MBA Degree (Concentration in IT Marketing) in 2004". Web search found no Carleton record (MBAs usually have no thesis in the repository) | 2026-11-25 |
| P.Eng. | Do not use | Narges confirms she has no P.Eng. (narges-answers.md Q5). ChatGPT and AI Overviews still repeat "P.Eng." from an older bio (2026-11-23 baseline) | n/a |

All screenshots are in `/Users/roozbeh/NRGTech Website-Code-Claude/OIH/Marketing/AI-Visibility/screenshots/`.

## Recommended wording for the site and schema

- **Address:** `1723 Carling Ave, Suite 1, Ottawa, ON K2A 1C8` (or the same without "Suite 1", but use one form everywhere). In schema: `postalCode: "K2A 1C8"`.
- **Brokerage:** RECO's registered names are "TEAM REALTY INC." (legal) and "ROYAL LEPAGE TEAM REALTY" (trade name). The current "Royal LePage Team Realty, Brokerage" is consistent with the trade name and with realtor.ca.
- **Title:** "Narges Shahsavarani, REALTOR®, Salesperson, Royal LePage Team Realty, Brokerage" is supported.
- **PhD:** "PhD in Management, Carleton University (Sprott School of Business), 2015". Her research topic (government use of social media and digital information) can be described in the bio as research, for example "doctoral research on how governments use social media". Do not call the degree "PhD in Information Management" and do not use 2014.
- **MBA:** keep "MBA, Carleton University (Sprott School of Business), 2004" only as her own claim, or drop the year and concentration from structured data until she confirms with a document. `alumniOf: Carleton University` is safe because the PhD is verified.

## Not done / unresolved

- **PhD year 2014 vs 2015.** The repository says "issued 2015". The thesis title page may show a 2014 submission month. I did not open the thesis PDF because that counts as a download needing approval. If Rome wants the exact title-page wording ("Doctor of Philosophy in Management", submission date), approve opening `shahsavarani-socialmediaforgovernmentuse.pdf` (1.54 MB, carleton.scholaris.ca), or ask Narges for her convocation year.
- **MBA** cannot be verified from public records. Only Narges (diploma or transcript) or Carleton's degree-verification service (which needs her consent) can confirm it. No contact was made.
- **Google Business Profile postcode** (K2A 1C9) needs Narges to edit the GBP address to K2A 1C8. This is an owner step, so route it to Ops for a phone guide. Google may also be geocoding to the wrong block. Check that the map pin still sits on 1723.
- royallepage.ca and teamrealty.ca were not re-opened today. Their values come from the brief.

## Cross-discipline

- **Content/Tech:** fix /narges ("PhD in Information Management, Carleton (2014)" becomes "PhD in Management, Carleton University, 2015") and the schema postcode. The decision Narges made on Q9 (K2A 1C9) should be reversed with her. Tell her that Canada Post assigns K2A 1C9 to 1755 to 1779 Carling, not to her office.
- **Ops:** guide Narges to correct the GBP address.
