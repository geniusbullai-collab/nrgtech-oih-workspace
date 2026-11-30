# Narges's feedback of 2026-11-23 — master list and coordination

_Source: `narges-feedback-2026-11-23.pdf` (7 pages, with screenshots `page1..7.png`) and the text extract next to it. Narges wrote it for Roozbeh; Roozbeh handed it to Rome on 2026-11-23 and asked for one task chat per category. Each chat may ask Roozbeh questions directly in its own chat._

## Item → chat map
| # | Item (Narges's words, shortened) | Chat |
|---|---|---|
| B1 | CMA for 251 Tofino Private wrong: Orleans used instead of Bridlewood, missed a sold on the same street, two runs minutes apart gave median $638K vs $739K | 1 Accuracy |
| B2 | "Sold count says zero": new listings right (56+), sales none; MLS Market Watch showed 28 sold + 23 sold conditional in 24 h | 1 Accuracy |
| B3 | Comparison PDF (108 Escarpment, 123 Meadowbreeze, 364 Andalusian) came out with every field `[confirm]` although two listings were shown with prices in the same chat | 1 Accuracy |
| B4 | CMA error Monday night; next day it generated; chat showed a block of raw code instead of the Open/Download card while saying the card was there | 1 Accuracy |
| B5 | The 251 Tofino CMA made in NRG Agent does not appear in the admin panel | 1 Accuracy (NRG side) + 4 OIH (admin side) |
| B6 | Bill Mayer's CMA re-done and replied through the agent: email had only a link to the PDF, no attachment | 1 Accuracy |
| B7 | Website sign-in for sold prices: "Email or password is incorrect" and no way to reset the password | 4 OIH |
| B8 | Can't close PDFs on the phone: no close button, must close the whole app | 2 App experience |
| B9 | App doesn't refresh by itself; must close and reopen to see updates | 2 App experience |
| B10 | No archive option for unread emails without opening each | 2 App experience |
| F1 | ShowingTime feedback request → auto-write a personalised email to the showing agent 2 h after the showing | 3 Seller automations |
| F2 | Weekly report per seller client: showings + feedback, market update for their area, new competing listings, recent sales nearby | 3 Seller automations |
| F3 | Forms and offers section in the admin panel (categories, brokerage templates, ask main info, generate the package); spec artifact "AI Forms & Offer Module" | 5 Admin specs |
| F4 | Admin dashboard mockups (artifacts) | 5 Admin specs |
| Q1 | How do I add or edit a team member in the dashboard? | 2 App experience |
| Q2 | Can we assign a new lead to a team member? | 2 App experience |
| Q3 | Clients (app) vs Subscribers (admin): Jack Smith added in NRG Agent shows under Clients, not in the admin, no FUB tag; should leads also go to the admin and FUB; do we need a Clients/Leads list in the admin? | 2 App experience |
| Q4 | 50 blog drafts in WordPress over 15 weeks: are we still on WordPress, can she publish from there? | 4 OIH |
| Q5 | What is ElevenLabs for now that her voice is cloned in HeyGen? | 6 Visibility |
| Q6 | ChatGPT/Claude/Gemini don't show her (or show a wrong picture) for Farsi-speaking / Ottawa realtor asks | 6 Visibility |
| R1 | FAQ with 156 questions ready to publish | DONE: live since 2026-11-20 (Rome answers) |
| R2 | "Deals Pipeline Module" spec artifact ready for review | 5 Admin specs |

## Artifacts Narges refers to
- AI Forms & Offer Module – Feature Spec: https://claude.ai/artifact/MqppBoifw4kcxopGXhS5NJ
- Deals Pipeline Module – Feature Spec: https://claude.ai/artifact/QEAW4wyXTHDV6QDvWiTMxH
- Ottawa Ideal Homes Admin — Dashboard Redesign: https://claude.ai/artifact/7AUEWv9hz1v1HdizrGrBXC
- OIH Admin Redesign: https://claude.ai/artifact/2Z2Eo9TJu7TsfmA17NF4ZN
- Bugs: https://claude.ai/artifact/B6eKuojHXkEXF58RQ3TgUV
- 15-Week Blog Posting Schedule: https://claude.ai/artifact/AY44WEzE9bKmW3RP3j7kKf
- FAQ (already imported and live): https://claude.ai/artifact/KFb2aqG424uvrUriTM8Xtu
Read them with the Artifact tool (`action: read`), never by web fetch.

## The six chats and who owns which files
| Chat | Team | Owns (may edit) | Must not edit |
|---|---|---|---|
| 1 NRG Agent — accuracy (MLS, CMA, documents) | ai-model, tech, qa | `nrg-ai/src/b0_docs.js`; the MLS/CMA/document tools and the chat-card rendering of documents in `b0_agent_app.js`; `patch_b0_agent.py` for those blocks | `b0_agent_client.js` UI shell, OIH `worker.js` |
| 2 NRG Agent — app experience, leads, team | uiux, tech, qa, client-success | `nrg-ai/src/b0_agent_client.js`; PWA shell, inbox/Today/Clients screens; clients/leads data model + admin Customers (`a5_admin.js`) | `b0_docs.js`, tool prompts, OIH `worker.js` |
| 3 NRG Agent — seller automations | research, ai-model, uiux, tech, content, qa | Spec + plan first (reports only). Code only after Roozbeh approves AND chat 1 has shipped; then new module/blocks of its own | anything until approved |
| 4 OIH website + admin | tech, ops, content, qa | OIH `worker.js` (VOW/client-portal auth, admin CMA/documents view, blog), `_checks/` | `nrg-ai/src/*` |
| 5 OIH admin specs review | uiux, research, tech (read-only), ai-model, design | `_team/reports/` only | all code |
| 6 OIH visibility + voice | marketing, research, content, ai-model, ops | `_team/reports/`, `OIH/Marketing/`, `OIH/NAIGES/` docs; OIH `worker.js` schema/GEO changes ONLY through Rome → chat 4 | code |

Rules for all six: `_team/DEPLOY-LOCK.md` before any deploy; the forms/e-sign program (another Rome chat) is also editing `nrg-ai/src` (deal record, `ag_deals`) — fetch live and diff first; nothing client-facing leaves without Narges or Roozbeh; test records use @nrgtech.ca and are listed for cleanup; questions for Roozbeh are asked in the chat's own conversation, one short question at a time, and the chat keeps working on what does not depend on the answer. Each chat logs its state as one row in `_team/STATUS.md` (In flight) and a short entry in `_team/briefs/2026-11-23-narges-feedback/PROGRESS.md` when something ships. Cross-chat needs go to Rome, not to the other chat.
