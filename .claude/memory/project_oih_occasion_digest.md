---
name: project_oih_occasion_digest
description: 2026-11-02 OIH morning occasion digest — cron tick runOccasionDigestTick sends ONE email at 7 am Ottawa when a FUB contact has a birthday/home anniversary in the next 7 days; recipient + on/off + "Send me a test" on the Occasions tab; deep link #subscribers/occasions; AWAITING deploy
metadata:
  type: project
---

**Why:** occasions only surfaced as the Subscribers badge + Occasions tab (see [[project_oih_subscribers_fix]]);
Roozbeh asked for a notification and said "Yes, build it" to a morning email digest (2026-11-02).

**What (worker.js, smoke 63/63):**
- `runOccasionDigestTick(env, {now, force, to})` on the 5-minute cron: skips before `OCCASION_DIGEST_HOUR` (7,
  Ottawa, via `getOttawaHour`), once per Ottawa day (`app_state occasions:digest_sent` = `ottawaDayKey`, 36 h TTL; a
  day with NO occasions is marked too so FUB is not re-read all day), `occasions:digest` settings `{to, enabled}`
  (default `narges@ottawaidealhomes.ca`, on). Reads `fubUpcomingOccasions(withinDays 7)` through the contact cache.
  Only marks the day when Resend said OK (`sendBrandedEmail` now RETURNS `{ok,error}` — all other callers ignore it).
- `buildOccasionDigest(occasions)` (pure): subject "Jane Doe: birthday today" / "3 client occasions in the next 7
  days (1 today)", table name / what (turning N, N years in their home) / when, CTA → `/admin#subscribers/occasions`.
- Admin: `GET/POST /api/admin/occasions/digest` (save `{to, enabled}`; `send_test` sends to the SIGNED-IN admin's own
  email, never marks the day). Occasions tab line: recipient input, "switched on", Save, "Send me a test now",
  "last checked <day>". Admin JS opens `#subscribers/occasions` on load (the email's button).
- Nothing goes to clients; greetings stay drafts ([[project_oih_crm_features_2026_10]]).

**Verified in the stubbed admin page:** deep link lands on the Occasions tab, test → "Sent to … (1 occasion)", save
posts `{action:'save', to, enabled}`. Email rendered in brandedEmailShell and looked at.
**Status: DEPLOYED 2026-11-02 (deploy.sh, live hash matched); live: GET + POST /api/admin/occasions/digest 401 signed out, public pages 200. First real send = the first morning after 7 am with an occasion in the next 7 days.** After deploy the owner should press "Send me a test now" once (goes to his own
login email) and, if Narges should receive it at another address, change the recipient and Save.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
