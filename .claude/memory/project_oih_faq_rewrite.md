---
name: project_oih_faq_rewrite
description: "OIH /faq rewritten 2026-11-20 to 156 Q&As / 16 topics from Roozbeh's artifact; importer script; LIVE 2026-11-20; subject closed"
metadata:
  node_type: memory
  type: project
  originSessionId: dd751f46-8217-42be-98d0-5fd16aad5db6
  modified: 2026-11-20T16:50:12.620Z
---

2026-11-20: Ottawa Ideal Homes `/faq` content replaced (same markup/CSS/chrome) with the 156-question, 16-topic FAQ Roozbeh supplied as a claude.ai artifact (KFb2aqG424uvrUriTM8Xtu). Data lives in `FAQ_CATEGORIES` in worker.js; importer `_checks/faq_import.py` re-parses the saved artifact HTML, converts site links to relative paths and checks routes. Offline smoke 76/76. Built by Tech, reviewed by Rome in the preview browser. LIVE 2026-11-20: Roozbeh ran deploy.sh (76/76, hash match); live check passed (156 items, JSON-LD 156, 11 inline scripts OK, browser click-through).

**Why:** The old FAQ had 34 questions in 7 sections; the new copy is Narges's fuller answer set and the FAQPage JSON-LD now carries all 156 for SEO.

**How to apply:** Edit FAQ content via the array (or re-run the importer on a new artifact); never restyle. Old anchors `#working-with-narges`, `#website-tools`, `#fees-financing` no longer exist. Gatineau wording: the FAQ says Quebec buyers are referred out while /contact lists Gatineau; Roozbeh decided 2026-11-20 to leave it as written. Subject closed; do not reopen unless he names it. See [[feedback_oih_working_rules]] for the deploy hand-off rule.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
