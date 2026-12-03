---
name: project_oih_subscribers_fix
description: 2026-11-02 OIH admin Subscribers tab — View Details dead on any tab holding a no-email contact (null guard), FUB/Mailchimp lists now KV-cached with stale-while-revalidate + progressive render; where occasion notices surface (badge + Occasions tab only, no email yet)
metadata:
  type: project
---

**The ask (2026-11-02, Roozbeh):** Subscribers tab loads too slowly; View Details does not open; where will an
upcoming-occasion notification come?

**View Details (found by reproducing in a stubbed admin page):** `cbCell` renders a DISABLED checkbox with class
`.sub-select` and no `data-email` for a contact without an email; `wireSubscriberCheckboxes` then threw on
`null.toLowerCase()` and `renderPagedTable` never reached the `[data-view-sub]` click wiring — so on the All and
Follow Up Boss tabs (any tab with one phone-only contact) every View Details button was dead, while Website and
Mailchimp tabs worked. Fix: `if (!email) return;` in the forEach. Smoke pins it.

**Slow load:** `fetchFubContacts` walked every FUB page (100/call, sequential, `fields=allFields`) on every visit,
and the Occasions tab/badge walked it again. Now: `fetchFubPeopleRaw` (the walk) → raw pages cached in **KV**
(`cache:contacts:fub:v1`, 7-day TTL; Mailchimp `cache:contacts:mailchimp:v1`) via `cachedContacts(env, ctx, key,
loader, {fresh})`: served at once; older than 15 min → served stale + refreshed in `ctx.waitUntil`; no ctx (cron,
HAIPA) → foreground refresh. `fubShapePeople` shapes on read so daysUntil is today's. `?fresh=1` bypasses (the
"Refresh now" link). `syncToFollowUpBoss` clears the FUB key after posting a lead. Routes pass `ctx`. KV chosen
over D1 app_state (2 MB value cap vs allFields payload). Admin JS: three independent fetches, each renders on
arrival ("Still loading Follow Up Boss and Mailchimp…"), "Follow Up Boss list as of 10:22 AM (refreshing)".
Also fixed: `occasionWhen` printed a calendar day through fmtDate (midnight UTC → "Nov 4, 7:00 PM" for Nov 5);
now `occasionDay` spells the parts.

**Where occasion notices surface (answer given):** the red count on the Subscribers nav item (occasions within
7 days), the Occasions sub-tab (30 days, with Send email / video), and HAIPA's `upcoming_occasions` tool. There is
NO proactive notification (no email, no cron) as of 2026-11-02 — offered to add a morning email digest.

**Status: DEPLOYED 2026-11-02 (deploy.sh, live hash matched) — verified from outside: /admin 200 (sign-in page when
signed out, 6 inline scripts parse), all five contact routes 401, public pages 200. The dashboard itself needs the
owner's signed-in click-through (first load pays the full FUB walk once, then cached).** Digest email offered, not built.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
