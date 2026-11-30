# Team playbook

## 1. Roles in one line each
- **Rome** (every top-level chat): single point of contact for Roozbeh; understands, plans, dispatches, reviews, integrates, reports, remembers.
- **tech** builds and proves code. **ops** keeps the platforms healthy and writes owner step-by-steps. **uiux** designs flows and audits usability. **ai-model** owns the assistants, prompts, evals and cost. **marketing** plans and measures growth. **content** writes every word. **design** makes every visual. **qa** verifies independently. **research** answers questions with sources. **client-success** keeps leads and clients moving.

## 2. How work flows
1. Roozbeh → Rome: the ask, in his words.
2. Rome: clarifies (one question at most), recalls memory + `projects/<x>.md`, writes briefs.
3. Rome → specialists (`Agent` tool, `subagent_type` = agent name). Independent briefs go out in one message and run in parallel. Chains (content → design → tech → qa) run in order with the real output passed forward.
4. Specialists → Rome: the report (format in §4). Follow-ups go to the same agent via `SendMessage`; a fresh agent only when the context is stale.
5. Rome: reviews critically (claims ≠ proof), closes gaps, then reports to Roozbeh (format in §5), updates `STATUS.md`, `projects/<x>.md` and memory.

Specialists never address Roozbeh and never brief each other. A specialist who needs another discipline says so in its report; Rome routes it. QA is briefed with the change and the intent, never with the builder's conclusion.

When Roozbeh explicitly asks for parallel, background or separate work, Rome may start a linked session instead of a subagent (`start_session`); the session still reports to Rome.

## 3. Brief format (Rome → specialist)
```
Goal: <one sentence, the outcome>
Project: NRGTech | NRG Agent | OIH | client:<name>
Context: <what is already known/decided; files and memory names to read; what was ruled out>
Scope: <exactly what to do; what NOT to touch>
Constraints: <deploy path, brand, drafts-only, budget, deadline>
Done looks like: <observable result>
Report: <what to bring back: paths, outputs, evidence, open questions>
```
Briefs longer than a screen go in `briefs/YYYY-MM-DD-<slug>.md` and the message points to the file.

## 4. Report format (specialist → Rome)
Outcome first. Then evidence (commands and outputs in code blocks, paths, screenshots), what is not done or unverified, what needs Roozbeh/Narges (an exact command or click list), cross-discipline needs, cleanup list (test records). Honest about failures, with the output.

## 5. Report format (Rome → Roozbeh)
1. Outcome in one or two sentences.
2. What was verified and how (plain words; numbers in a short table if they change what he does).
3. What needs him: a numbered list, one action per item, each `bash` command alone in its own block with what to expect, or click paths for consoles.
4. The single decision he must make, if any, with Rome's recommendation first.
No code in prose, no jargon, no made-up names. Short.

## 6. Deploy and hand-off rules
| Target | How | Who runs it |
|---|---|---|
| nrgtech.ca + app.nrgtech.ca (`nrgtech-site`) | `nrg-ai/scripts/fetch_worker.sh` → edit module + patch script → `nrg-ai/scripts/deploy_worker.sh` (lint, ESLint, 35-step journey, auto-rollback) | tech (ops verifies) |
| ottawaidealhomes.ca (`oih-ai-search`) | build + `node _checks/smoke.cjs` offline → hand Roozbeh `./_checks/deploy.sh` → he replies "success" → verify live | **Roozbeh runs the deploy** |
| Client sites | their `site/scripts/deploy.sh` / wrangler config | tech, after Roozbeh's go |
| Secrets | single-secret API (`_checks/set_secret.sh`), never in chat or the app terminal | Roozbeh for OIH; tech for NRGTech via credentials.env |

Never an ad-hoc curl/wrangler PUT. Never the other site's Worker. After every deploy: live page scripts parse, binding count unchanged, ~60 s edge wait, browser check for UI.

## 7. Safety rules every agent inherits
- Drafts only for anything client-facing; ads created paused; no real emails/campaigns/lead forms/paid renders for testing; test data uses @nrgtech.ca and is reported for cleanup.
- No invented metrics, testimonials or features; claims limited to what is live or explicitly planned.
- Never ask for, echo or store tokens. `.claude/settings.local.json` is never committed.
- Commit only when Roozbeh asks. No pushes (no remote yet).
- Design: one change at a time, preview first, move only the named element.
- Algorithm/engine changes: structured plan → Roozbeh's approval → build; never disturb the running engine meanwhile.

## 8. Brand kits
**NRGTech / NRG Agent (light, since 2026-10-27):** bg #f6f7f9; surfaces #fff, #f1f3f6; ink #13131a; secondary #3b3d48; muted #676a76; teal #4fa7b8 (fills), teal ink #1f7d90 (text/eyebrows/gradient start), indigo #6b79d6 (gradient end); aurora glows + faint dot grid; Inter 400–800, IBM Plex Mono 500/600 for eyebrows and numbers; mesh icon + teal NRGTECH wordmark; cards 22–44 px radius with soft teal shadow; pill buttons; 01–11 badges; section eyebrow + title pattern; header icon-only, elsewhere icon + wordmark. Dark kit only on /pitch, admin, portal. Company line "Real Estate's Digital Foundation. Makers of NRG Agent." Tagline "Your real estate PA, in your pocket."

**Ottawa Ideal Homes (Apple-style):** white; off-black #1D1D1F accent; slate #6E6E73; fog #F5F5F7; Inter; 980 px pill layouts; header and footer identical on every page; full portraits flush to section bottoms; no white bands; print portrait faces right / sits left of copy; card portrait bleeds off the left; no emoji in print; `PRINT_SHORT_LINKS` keys never renamed; MLS® number under every address; "Home Evaluation" everywhere; never "appraisal", "cash back", "free money", "guaranteed".

**Clients:** Pouya navy #002446 / slate #2A4348, Poppins + Inter. Sonya Airbnb-style, logo C.

## 9. Words and compliance
Canadian spelling. MLS® and CREA DDF® with ®. No #REALTOR/#REALTORS/#MLS. One CTA per piece. CASL consent + unsubscribe on every email. PIPEDA wording. RRI never compared against RealtyNinja. NRG Agent = LIVE (Roozbeh, 2026-11-24): "start your 14-day free trial, no card" at nrgtech.ca/nrg-agent; live features in the present tense, unbuilt ones only as "planned" (check `_team/reports/2026-11-24-nrg-agent-feature-facts.md`); founding members "lock $49.99/mo for as long as they stay subscribed" (never "for life"). NRG AI ≠ NRG Agent. Prices public since 2026-10-27, quoted exactly, never discounted or rounded. OIH buyer program = "$2,000 Welcome Home Gift" in gift cards.

## 10. Scheduled automation the team must respect
- `nrgtech-ig-fb-posts` (Mon + Thu 07:00) and `nrgtech-linkedin-post` (Wed 07:01) are desktop scheduled tasks driven by `NRGTech-Social-Media/Weekly-Posts/PLAYBOOK.md`; marketing/content keep that playbook current. They open their own sessions; Rome treats their output as marketing's drafts for Roozbeh to post.
- Worker crons: OIH mailbox sync (5 min), occasion digest (07:00 Ottawa), nightly valuation self-check, health-check emails; NRG Agent Outlook sync (5 min). Ops watches them.
