---
name: feedback-worker-template-literal-scripts
description: "Gotcha (2026-09-03): JS placed inside worker.js page templates (backtick template literals) has its backslashes consumed, so regex escapes like \\/ and \\. silently become / and . and break the whole inline script; JSC-checking worker.js does NOT catch it. Always run scripts/check_live_page.py after deploy."
metadata:
  type: feedback
---

**What happened:** a Phase 2 frontend change added `/^https:\/\/calendly\.com\//.test(url)` inside `renderNrgAiChatContent`'s template literal. The template literal turned `\/` into `/` and `\.` into `.`, producing `/^https://calendly.com//` in the served page: a SyntaxError that killed the entire inline chat script. The consent checkbox no longer enabled "Start My Assessment"; nrgtech.ca/nrg-ai was unusable in browsers for ~2.5 hours (API probes kept passing because they bypass the page). User found it.

**Why:** the JavaScriptCore syntax check in `deploy_worker.sh` validates worker.js as a whole, where the template literal is just a string; the broken JS only exists after rendering.

**How to apply:** inside any backtick template in worker.js, never write regex literals with backslash escapes (use `indexOf`/`startsWith`, or double the backslashes). After every deploy run `nrg-ai/scripts/check_live_page.py <url>` (now wired into `deploy_worker.sh` for /nrg-ai and /), which fetches the live page and JSC-parses every inline `<script>`. Verify UI changes with a browser click-through, not only API probes. See [[project-nrg-ai-enhancement]].

**Related verification gotcha (2026-09-14):** when checking UI in the Claude Browser pane, confirm `document.visibilityState` first — if "hidden", requestAnimationFrame never runs and screenshots are blank, so rAF/animation-driven behaviour cannot be observed directly. Re-run the page's script with rAF swapped for setTimeout (see [[project_footer_email_rlp_badge]]) instead of concluding the feature is broken.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
