---
name: project_calendly_single_event
description: 2026-09-18 OIH Calendly moved to the free plan's single event type — all consultation bookings now go to calendly.com/ottawaidealhomes/consultation with the topic pre-filled; NRGTech demo moving to its own free Calendly account
metadata:
  type: project
---

**Why:** Calendly asked the user to upgrade. The OIH account (narges@ottawaidealhomes.ca) had dropped to the **free plan (1 active event type)** and all six per-topic event types (buy-and-sell, rental, commercial, valuation, mortgage, renovation) were silently deactivated. Calendly's booking lookup `https://calendly.com/api/booking/event_types/lookup?event_type_slug=<slug>&profile_slug=ottawaidealhomes` returned `unavailability_reason: event_type_deactivated`, so every Book button on /consultation and /services was dead. The user decided: stay on Calendly free, one OIH event plus a SEPARATE free Calendly account for the NRGTech demo (info@nrgtech.ca). Google Meet was dropped: Calendly needs a Google calendar as the "add events to" calendar for Meet, and OIH's calendar is Outlook.

**Calendly side (done by the user 2026-09-18):** NRGTech event deleted from the OIH account; new event "Consultation with Narges", 30 min, locations phone ("I will call my invitee") + in-person at 1723 Carling Ave, slug `consultation`, first custom question "What would you like to discuss?" (One line, required), second "Anything Narges should know…" (Multiple lines). Old six event types deleted. Outlook calendar stays connected. The OIH `CALENDLY_TOKEN` is unchanged (the API works on free; webhooks do not).

**Site side (DEPLOYED + verified live 2026-09-18):**
- `OIH_CONSULTATION_URL` + `consultationBookingUrl(topic)` (defined just before `SERVICES`, `?a1=<topic>` pre-fills question 1). All 13 links (6 `SERVICES`, 7 `CONSULTATIONS`) use it, keyed by entry id.
- The two popup click handlers (`.modal-cta` on /services, `.panel-book` on /consultation) appended `'?utm_source=…'`; they now join with `?` or `&` (otherwise the link would have had two `?`).
- Admin "Book a Meeting" (`/api/admin/panel-config` → `calendlyUrl`) is now `OIH_CONSULTATION_URL`, not the Calendly profile page; `fetchCalendlySchedulingUrl()` was removed. The Calendar tab's "Follow-up Session" link uses it too, with `a1=Follow-up session`.
- /consultation panel badge "1 hr · Free" → "30 min · Free" to match the event.
- Verified live in a real browser: choosing Residential Sell and clicking Book Now opened the Calendly popup at `…/consultation?…&a1=Residential%20Sell&utm_source=oih-website…`, showing "Consultation with Narges · 30 min".

**NRGTech side is handled in the NRGTech → General chat (user's decision 2026-09-18), not in the OIH backend chat.** For reference: the user is creating the NRGTech free account (`calendly.com/nrgtech/demo` suggested), and its demo link belongs on the NRGTech site (separate Worker/repo, see [[project_nrgtech_admin_panel]], [[project_nrgtech_pitch_deck]]). Calendly free sends no reminder emails; an admin-panel reminder was offered, not built.

Related: [[project_admin_crm_panel]], [[project_haipa_admin_assistant]] (get_calendar / cancel drafts use the same token, unaffected).

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
