---
name: feedback-oih-working-rules
description: Consolidated standing rules for all Ottawa Ideal Homes work (2026-08 → 2026-10): deploy hand-off (user runs deploy.sh/curl with his own token, Claude verifies live), drafts-only sends, no self-triggered external mutations, brand/print rules, one-at-a-time design approval, non-technical user needs step-by-step
metadata:
  type: feedback
---

Rules the user set or confirmed across the Genral, HAI, Backend and 360-marketing chats (merged 2026-10-29; full list in `_claude-backup/chat-merges/2026-10-29-oih/HANDOVER.md` §3).

**Deploys and secrets.** Claude builds and tests offline, then hands over `./_checks/deploy.sh` (or the curl PUT) for the user to run in his own Terminal app with his own token; he replies "success"; Claude verifies live (pages 200, every inline script parses, admin routes 401 signed out, search counts) and updates memory. Never ask for or echo the token; never use the app's terminal pane for it (it is logged). Full deploys use KV+D1-only bindings metadata ([[project-worker-deploy-safety]]); single secrets via the single-secret API; check the binding count (35) after every deploy; wait ~60 s for the edge. Template-literal rule: [[feedback-worker-template-literal-scripts]]; also execute new functions with mock data, not just parse them.

**Nothing client-facing leaves without Narges.** HAIPA drafts only; favourites suggestions, recurring-search results and occasion greetings are drafts she sends; ad campaigns are created paused. Claude never logs into /admin, never creates client accounts, never sends real emails, creates real campaigns, runs paid renders or fires lead forms to test; tests use @nrgtech.ca addresses (Test folder) and every test lead is reported for cleanup. Never claim a visual check that was not done; verify UI in a real browser.

**Brand and content.** OIH = Apple-style kit (white, off-black #1D1D1F, slate #6E6E73, fog #F5F5F7, Inter, 980px pills), never mixed with NRGTech's kit; header and footer identical on every page ([[feedback-header-footer-consistency]]); tool is "Home Evaluation" everywhere; MLS® number under every address ([[project-mls-number-display]]); never "cash back"/"free money"/"guaranteed"; `PRINT_SHORT_LINKS` keys never renamed; `privateRemarks`, lockbox, commission, showing instructions, seller names never reach clients; the word "appraisal" never appears. Print: portrait faces the viewer's right so it sits LEFT of the copy, business card portrait bleeds off the left edge, no emoji in print HTML ([[project-oih-print-kit]]).

**Design workflow.** One item at a time; preview/artifact first, push live only on approval; move only the element the user named (do not restructure a section when asked to move an image); confirm understanding on ambiguous visual complaints; icons instead of scales/text comparisons; community graphics place-specific; official symbols drawn faithfully; full portraits flush with section bottoms; no white bands between sections.

**Working with the user.** He is non-technical for terminals/dashboards: one command at a time with what to expect, step-by-step guides for FUB/Meta/Google/DKIM/Calendly; for algorithm changes show a structured plan and wait for approval, and never let an enhancement interfere with the current engine; he closes subjects explicitly and resumes later by name (e.g. "Sold Data"); update memory at milestones and confirm it; attachments may not arrive, so say so instead of guessing.

**Why:** each rule came from a correction or an incident (secrets wiped by a PATCH, silently broken inline JS, a lost lead, a restructured founder section, a print portrait facing the wrong way).
**How to apply:** treat these as defaults in the merged OIH chat ([[project-oih-chat-group-layout]]); the per-topic memory files hold the details.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
