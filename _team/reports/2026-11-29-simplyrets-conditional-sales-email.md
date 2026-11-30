# SimplyRETS email: conditional sales in our feed (draft, 2026-11-29)

**From:** Roozbeh, info@nrgtech.ca (Roozbeh sends it himself; nothing has been sent)
**To:** SimplyRETS support (support@simplyrets.com), or reply on the existing thread with Cody if that is where the account conversation lives
**Subject:** OREB / PropTx feed: are Sold Conditional listings available?

---

Hi SimplyRETS team,

I'm Roozbeh at NRGTech. We use our SimplyRETS Premium feed (OREB / PropTx) for our client, a realtor in Ottawa. This is a new question, separate from my 15 September email about closed records and extra fields.

We query status Active, ActiveUnderContract, Pending and Closed. On 29 November the board's Market Watch showed "Sold Cond 30", but our whole feed holds only 2 Pending or ActiveUnderContract rows, both last changed in December 2025.

1. Does our feed carry the PropTx statuses Sold Conditional, Sold Conditional Escape and Leased Conditional, and under which SimplyRETS status value (Pending, ActiveUnderContract or another)?
2. If not, is that a plan limit we can upgrade, or does the board not send them to IDX/VOW feeds?
3. How quickly do status changes reach the feed?

Thank you,
Roozbeh
NRGTech | info@nrgtech.ca

---

**Facts used**
1. Plan and history: Premium US$99/mo (memory `project_ai_search_setup.md`, addon evaluation); 15 Sep 2026 email to Cody on sold-record reprocessing, extra fields and pricing was sent, reply still pending as of 29 Oct (`project_simplyrets_compliance_upgrade.md`, `project_oih_open_items.md`); the Phase E condo email was never sent (`project_home_facts_location_plan.md`).
2. Statuses queried and returned: lookups use Active, ActiveUnderContract, Pending, Closed (`project_oih_sold_listings_fix.md`; `nrg-ai/src/b0_agent_app.js` lines 510, 767); only 2 Pending/ActiveUnderContract rows in the whole feed, last changed Dec 2025 (`nrg-ai/evals/accuracy-2026-11-23/SPEC.md` B2; probe `b1_b2_probe_after-deploy.txt`: pending, last 24 h = 0).
3. Market Watch "Sold Cond 30", "Sold Cond Esc 0", "Leased Cond 0" on 29 Nov 2026 (`_team/reports/2026-11-29-narges-todo-list/README.md`, screenshot 3); SimplyRETS's pricing page lists "active/under contract/pending" on all plans (`_team/reports/2026-11-23-andrade-vendor-research.md`), so question 2 is a fair ask.

---

## What our feed returns today (Tech, 2026-11-29, read-only probe)

All checks went through NRG Agent's staff feed-test route for tenant 1 (`GET /api/admin/agent/tenants/1/feed/test`), which calls SimplyRETS `/properties` with the tenant's own sealed key. No key or secret was handled outside the Worker. Every query below also carries `counties=Ottawa`.

| Query (SimplyRETS parameters) | What came back |
|---|---|
| `status=Pending&status=ActiveUnderContract`, residential and condo, no date limit, whole Ottawa region | **2 rows in total**, both `mls.status` Pending with `mls.statusText` "Sold Conditional": X12321069 (Manotick, last changed 2025-12-03) and X12556278 (Britannia, last changed 2025-12-01). Nothing newer. |
| `status=Active`, rows listed in the last 7 days, 167 rows read | `statusText` was "New" (165) or "Extension" (2). No "Sold Conditional" row sits under Active. Elsewhere in Active we also saw "Price Change". |
| `status=Closed`, sales reported in the last 1, 2 and 3 days (10, 40 and 68 rows; 50 read) | `statusText` "Sold" on every row. No conditional status is filed under Closed. |
| `status=Closed`, the window Thu 26 Nov 2:56 pm to Fri 27 Nov 2:56 pm (Ottawa time) | 28 sales. That equals Market Watch "Sold (28)", which dates Narges's screenshot to Friday 27 Nov. |
| `type=` RES / CND / RNT / CRE / CLE / LND / FRM, `status=Active` | Rows came back for RES, CND, RNT, CRE and CLE. LND and FRM returned none. Unknown types (MUL, COM, BUS) are ignored and the query answers as RES. |

**Fields on a row:** `mls` holds only `area`, `areaMinor`, `daysOnMarket`, `originalEntryTimestamp`, `originatingSystemName` ("Toronto Regional Real Estate Board"), `status` and `statusText`. No row carries a status-change or price-change timestamp, so "price changes in the last 24 h" can't be counted either. Timestamps end in `Z` and are true UTC (a row's `modified` was minutes before the probe), so time zones are not the cause of any gap.

**Counting:** `count=true` returns an `X-Total-Count` header that respects the filters. We confirmed this on SimplyRETS's public demo account (simplyrets/simplyrets); it is not yet confirmed on our feed. The demo answer did not include `X-SimplyRETS-LastUpdate`.

**Conclusion for questions 1 and 2:** under PropTx, "Sold Conditional" maps to SimplyRETS `Pending`. Our feed does carry that mapping, but has delivered almost nothing under it since December 2025. Market Watch showed 30 in one day. In the email, "On 29 November" should read "On 27 November" (see the 28-sales match above).
