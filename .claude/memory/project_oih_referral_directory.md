---
name: project_oih_referral_directory
description: OIH 2026-12-24: Ottawa Referral Directory hub page (/resources/referral-directory) from Roozbeh's supplied HTML; approved, on root, waiting for his deploy
metadata:
  type: project
---

**Asked (Roozbeh, 2026-12-24):** add the supplied `Ottawa_Referral_Directory_brand.html` to the OIH Resource Hub (copy kept in `OIH/Resource-Hub/Referral-Directory/source-artifact.html`).

**Built:** `_checks/patch_referral_directory.py` (marker REFERRAL-DIR, --check/--remove, remove restores original bytes), checks `_checks/smoke_referral_directory.cjs` (word-for-word and link-for-link against the supplied file).
- A light page of its own (`renderReferralDirectoryPage`), not the dark hub template; shared header/footer plus the topic switcher in light colours. The RESOURCE_TOPICS entry gives the ninth "Referral Directory" pill on every hub page and the sitemap line.
- Contacts are data (`REFERRAL_DIRECTORY`): add one = one line; no `url` = "Ask Narges for an introduction".
- The photo is the WordPress media file from the supplied design (no KV seed needed).

**Pitfall:** pills widen when Inter loads, so a switcher scroll position set before `document.fonts.ready` clips the last pill.

**Content findings, not changed (Roozbeh/Narges to decide):** Jeffrey Meyer's linked page says its portfolio is "coming soon" and describes commercial photography, not interiors; the ESA link's #find-or-verify section was not found in ESA's page HTML, so it opens the top of their contact page. FSRA and Law Society links answer 403 to automated checks (bot wall), not opened.

**State:** smoke 441/441 on `_checks/build/worker.referral.js`, 439/439 on root (not applied there). Preview `_checks/preview/hub-referral-ref1224.html`, checked in the browser at 1280 and 375. Approved 2026-12-24 and applied to root (e0f723163f47f46f, smoke 441/441); waiting for Roozbeh's deploy.sh, then verify live.

Related: [[project_resource_hub_detail_pages]], [[project_oih_ottawa_guide]], [[feedback_build_on_copy_not_root]].
