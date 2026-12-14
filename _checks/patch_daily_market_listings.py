#!/usr/bin/env python3
"""OIH /listings: "New Listings" (today) and "Price Decrease" (today) sections (Roozbeh, 2026-12-14).

Stacked on FEATURED-BROKERAGE (and CARD-NO-ROOMS). The page then has, in order: Narges's listings, Featured Ottawa
Listings (Royal LePage Team Realty), New Listings, Price Decrease, then her past listings and the closing band.
The two new sections cover ALL active Ottawa homes for sale on the MLS (any brokerage), from one feed read:

  * one SimplyRETS read, status=Active, counties=Ottawa, type=RES + CND, sort=-modified, 500 a page, paged (max 3)
    until the oldest row was last changed before today (Ottawa); edge-cached 10 minutes per Ottawa day, never KV;
  * New Listings  = mls.originalEntryTimestamp (enteredAt) falls on today's Ottawa date;
  * Price Decrease = last MLS event is "Price Change" (statusText), the listing was updated today (modified, Ottawa
    date), and its price is now below the original list price; the card says "Was $X" and the drop;
  * rentals the feed files under RES/CND are dropped (homes for sale, like the Featured section); Narges's own
    active listings are not repeated; photo-first, newest first, 12 cards each, the heading gives today's count;
  * each card names the listing brokerage ("Listed by ..."), as the board requires for other brokerages' listings;
  * an empty day shows a short note; a feed failure hides both sections; section bands alternate soft/white.

Stack order: remove DAILY-MARKET before FEATURED-BROKERAGE (its render hunks sit on lines that patch wrote;
FEATURED-BROKERAGE --check reads partial while this is applied).

Limit (said on the page and in memory): the feed has no price-change date, so "today" for a price drop means
"last event is a price change and the listing was updated today".

Usage:
  python3 _checks/patch_daily_market_listings.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_daily_market_listings.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_daily_market_listings.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
"""
import sys

M = "DAILY-MARKET"
HUNKS = []

HUNKS.append(("fetch",
"""// FEATURED-BROKERAGE:END fetch
""",
"""// FEATURED-BROKERAGE:END fetch
// DAILY-MARKET:BEGIN fetch
// "New Listings" and "Price Decrease" on /listings (2026-12-14): all active Ottawa homes for sale,
// any brokerage, read once by last change (newest first) and split by what happened today.
const DAILY_MARKET_LIMIT = 12;
async function fetchDailyMarket(env, now) {
  if (!env.SIMPLYRETS_API_KEY) return null;
  const today = ottawaDayKey(now || new Date());
  const dayOf = (iso) => { const t = iso ? Date.parse(iso) : NaN; return Number.isFinite(t) ? ottawaDayKey(new Date(t)) : ""; };
  return edgeCachedJson(`${SITE_URL}/__cache/daily-market-v1-${today}`, LISTING_CACHE_TTL, async () => {
    try {
      const rows = [];
      for (let page = 0; page < 3; page++) {
        const qs = new URLSearchParams({ status: "Active", counties: "Ottawa", sort: "-modified", limit: "500", offset: String(page * 500) });
        ["RES", "CND"].forEach((t) => qs.append("type", t));
        const res = await fetch(`https://api.simplyrets.com/properties?${qs}`, { headers: { Authorization: simplyRetsAuth(env) } });
        const arr = res.ok ? await res.json() : null;
        if (!Array.isArray(arr)) { if (page) break; return null; }
        rows.push(...arr.map(simplifyListing));
        const last = arr[arr.length - 1];
        if (arr.length < 500 || !last || dayOf(last.modified) < today) break;
      }
      const sale = rows.filter((l) => l && l.mlsId && l.listingType !== "RNT");
      const fresh = sale.filter((l) => dayOf(l.enteredAt) === today);
      const drops = sale.filter((l) => l.statusText === "Price Change" && dayOf(l.modified) === today && l.originalListPrice && l.price && l.price < l.originalListPrice);
      const firstPhoto = (list) => list.filter((l) => looksLikeImageUrl(l.photo)).concat(list.filter((l) => !looksLikeImageUrl(l.photo)));
      return { day: today, newCount: fresh.length, dropCount: drops.length, fresh: firstPhoto(fresh).slice(0, 24), drops: firstPhoto(drops).slice(0, 24) };
    } catch (err) { return null; }
  });
}
// "ROYAL LEPAGE TEAM REALTY" -> "Royal LePage Team Realty"; "RE/MAX HALLMARK REALTY GROUP" -> "RE/MAX Hallmark Realty Group".
function tidyOfficeName(name) {
  const s = String(name || "").trim();
  if (!s || s !== s.toUpperCase()) return s;
  return s.split(/\\s+/).map((w) => {
    if (/\\//.test(w) || /^[A-Z]{1,3}$/.test(w)) return w;
    if (w === "LEPAGE") return "LePage";
    return w.charAt(0) + w.slice(1).toLowerCase();
  }).join(" ");
}
function dailyCardHtml(item, withDrop) {
  const f = item.facts;
  const lines = [];
  if (withDrop && f.originalListPrice && f.price && f.originalListPrice > f.price) {
    const off = f.originalListPrice - f.price;
    lines.push(`<div class="nl-meta" style="margin-top:8px"><span style="text-decoration:line-through">Was ${escapeHtml(fmtCad(f.originalListPrice))}</span> &middot; <b style="color:#1d1d1f">${escapeHtml(fmtCad(off))} less</b> (${Math.round((off / f.originalListPrice) * 1000) / 10}%)</div>`);
  }
  if (f.officeName) lines.push(`<div class="nl-meta" style="margin-top:10px;font-size:12.5px">Listed by ${escapeHtml(tidyOfficeName(f.officeName))}, Brokerage</div>`);
  if (!lines.length) return listingCardHtml(item);
  return listingCardHtml(item).replace(/<\\/div>\\s*<\\/a>\\s*$/, `${lines.join("")}\\n    </div>\\n  </a>`);
}
// One band colour per section, alternating soft / white down the page after the white top section.
function dailyBands(sections) {
  let soft = true;
  return sections.filter(Boolean).map((html) => {
    const out = html.replace(/^<section class="nl-section( soft)?"/, `<section class="nl-section${soft ? " soft" : ""}"`);
    soft = !soft;
    return out;
  }).join("\\n");
}
// DAILY-MARKET:END fetch
"""))

HUNKS.append(("index",
"""  return { active, past, featured, featuredInfo };
}""",
"""  /* DAILY-MARKET index */ let daily = null;
  try {
    const d = await fetchDailyMarket(env);
    if (d) {
      const mineIds = new Set(active.map((a) => String(a.facts.mlsId || "")));
      const shape = (list) => list.filter((l) => !mineIds.has(String(l.mlsId))).map((l) => ({ meta: null, facts: listingFacts(null, l) })).filter((x) => x.facts.isActive && !x.facts.isLease).slice(0, DAILY_MARKET_LIMIT);
      daily = { day: d.day, newCount: d.newCount, dropCount: d.dropCount, fresh: shape(d.fresh), drops: shape(d.drops) };
    }
  } catch (err) { daily = null; }
  return { active, past, featured, featuredInfo, daily };
}"""))

HUNKS.append(("render-sections",
"""  const pastHtml = past.length ? `<section class="nl-section${featured.length ? "" : " soft"}">""",
"""  const daily = (data && data.daily) || null; /* DAILY-MARKET render */
  const dailySection = (id, eyebrow, title, count, items, withDrop, sub, emptyText) => daily ? `<section class="nl-section" id="${id}"><div class="nl-wrap"><p class="nl-eyebrow">${eyebrow}</p><h2 class="nl-h2">${title}</h2><p class="nl-sub">${sub}${count > items.length && items.length ? ` Showing ${items.length} of ${count} today.` : ""}</p>${items.length ? `<div class="nl-grid" style="margin-top:28px">${items.map((it) => dailyCardHtml(it, withDrop)).join("\\n")}</div>` : `<div class="nl-empty" style="margin-top:28px">${emptyText}</div>`}<p style="margin:28px 0 0 0"><a class="nl-btn ghost" href="/search">Search every Ottawa listing</a></p></div></section>` : "";
  const newHtml = daily ? dailySection("new-today", "Across the Ottawa MLS&reg;", "New Listings", daily.newCount, daily.fresh, false,
    `Homes for sale that came on the market in Ottawa today${daily.newCount ? ` &mdash; ${daily.newCount} so far` : ""}, from every brokerage. Updated automatically through the day.`,
    "No new Ottawa listings yet today. New ones show up here as soon as they hit the MLS&reg; &mdash; check back later today.") : "";
  const dropHtml = daily ? dailySection("price-decrease", "Across the Ottawa MLS&reg;", "Price Decrease", daily.dropCount, daily.drops, true,
    `Ottawa homes for sale whose latest MLS&reg; update today is a price change, now below their original list price${daily.dropCount ? ` &mdash; ${daily.dropCount} so far` : ""}. Updated automatically through the day.`,
    "No price decreases on Ottawa listings yet today &mdash; check back later today.") : "";
  const pastHtml = past.length ? `<section class="nl-section${featured.length ? "" : " soft"}">"""))

HUNKS.append(("render-body",
"""${featuredHtml}
${pastHtml}""",
"""${dailyBands([featuredHtml, newHtml, dropHtml, pastHtml]) /* DAILY-MARKET bands */}"""))


def main():
    if len(sys.argv) < 2:
        print(__doc__); sys.exit(64)
    path, mode = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "--apply")
    src = open(path, encoding="utf-8").read()
    state = [(name, src.count(new) == 1, src.count(old)) for name, old, new in HUNKS]
    applied = sum(1 for _, a, _ in state if a)
    if mode == "--check":
        print(f"{M}: {applied}/{len(HUNKS)} hunks applied")
        sys.exit(0 if applied == len(HUNKS) else (1 if applied == 0 else 2))
    if mode == "--remove":
        for name, old, new in reversed(HUNKS):
            if src.count(new) == 1: src = src.replace(new, old)
        assert M not in src, "marker left after remove"
    else:
        if "FEATURED-BROKERAGE" not in src: sys.exit(f"{M}: needs FEATURED-BROKERAGE applied first; nothing written")
        for (name, old, new), (_, done, n_old) in zip(HUNKS, state):
            if done: continue
            if n_old != 1: sys.exit(f"{M}: anchor for hunk '{name}' found {n_old} times (need 1); nothing written")
            src = src.replace(old, new)
    open(path, "w", encoding="utf-8").write(src)
    print(f"{M}: {'removed' if mode == '--remove' else 'applied'} ({len(HUNKS)} hunks)")


if __name__ == "__main__":
    main()
