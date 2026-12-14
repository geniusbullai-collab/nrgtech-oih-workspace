#!/usr/bin/env python3
"""OIH /listings: "Featured Ottawa Listings" from Narges's brokerage (Roozbeh, 2026-12-14).

Narges has no active listing of her own, so /listings showed only an empty note. This adds a second section under
her own listings: active Ottawa homes for sale listed by Royal LePage Team Realty (MLS office id 506800), read live
from the SimplyRETS feed (`brokers=` filter) and cached at the edge for 10 minutes like her own listings (never KV).
Her own listings stay first and are never replaced; when she has one, both sections show.

Safety: a listing whose feed office name is present and is not Royal LePage TEAM REALTY is dropped (Ottawa also has
Royal LePage Integrity and Performance, separate brokerages), so the section can never
fill with other brokerages' homes if the feed ever ignored the office filter. Each card carries the listing
brokerage line ("Listed by ..."), and opens the listing in /search (same deep link the feed cards already use).

Live fix (same day): brokers=506800 found no Team Realty rows in the feed, so the reader falls back to the newest
500 Ottawa listings kept by office name; data-source / data-office-ids on the section say which path ran. The feed carries no numeric
office id for Team Realty (brokerid = the name), so the name path is the one that runs. Rentals filed under
RES/CND are dropped: the section is homes for sale only.

Usage:
  python3 _checks/patch_featured_brokerage_listings.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_featured_brokerage_listings.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_featured_brokerage_listings.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
"""
import sys

M = "FEATURED-BROKERAGE"
HUNKS = []

# 1. Feed reader, placed right after fetchAgentListings.
HUNKS.append(("fetch",
"""// Everything /listings shows: curated listings first (with live facts), then any other active
// listing the feed attributes to Narges (shown with its MLS photo and a link into /search).
""",
"""// FEATURED-BROKERAGE:BEGIN fetch
// "Featured Ottawa Listings" (2026-12-14): active Ottawa homes for sale listed by Narges's brokerage,
// shown under her own listings on /listings. Office ids are the feed's listing-office (broker) ids;
// add more ids here for other Royal LePage Team Realty offices. Statuses and types are REPEATED params
// (a comma list is not a union to SimplyRETS). Edge-cached 10 minutes, never KV.
const FEATURED_BROKER_IDS = ["506800"];
const FEATURED_BROKER_NAME = "Royal LePage Team Realty";
const FEATURED_BROKER_LIMIT = 12;
// 2026-12-14 live: brokers=506800 gave no Team Realty rows (the feed's office ids are not the MLS
// office number), so when the id query finds nothing the newest Ottawa listings are read and kept
// by office NAME. The office ids those rows carry are shown on the section (data-office-ids) so the
// right id can be put in FEATURED_BROKER_IDS later.
const FEATURED_BROKER_RE = /royal\\s*le\\s*page\\s+team\\s+realty/i;
async function fetchBrokerageFeatured(env) {
  if (!env.SIMPLYRETS_API_KEY) return Object.assign([], { source: "none", officeIds: [] });
  const ask = async (extra) => {
    const qs = new URLSearchParams({ status: "Active", counties: "Ottawa", sort: "-listdate" });
    for (const [k, v] of extra) qs.append(k, v);
    ["RES", "CND"].forEach((t) => qs.append("type", t));
    const res = await fetch(`https://api.simplyrets.com/properties?${qs}`, { headers: { Authorization: simplyRetsAuth(env) } });
    if (!res.ok) return [];
    const arr = await res.json();
    return Array.isArray(arr) ? arr : [];
  };
  const keep = (raw) => raw.filter((p) => p && p.mlsId && (!(p.office && p.office.name) || FEATURED_BROKER_RE.test(p.office.name)));
  const data = await edgeCachedJson(`${SITE_URL}/__cache/brokerage-featured-v2`, LISTING_CACHE_TTL, async () => {
    try {
      let source = "office-id", raw = [];
      if (FEATURED_BROKER_IDS.length) raw = keep(await ask([["limit", "48"]].concat(FEATURED_BROKER_IDS.map((b) => ["brokers", b]))));
      if (!raw.length) { source = "office-name"; raw = (await ask([["limit", "500"]])).filter((p) => p && p.mlsId && p.office && FEATURED_BROKER_RE.test(p.office.name || "")).slice(0, 48); }
      const officeIds = Array.from(new Set(raw.map((p) => p.office && p.office.brokerid).filter(Boolean).map(String))).slice(0, 10);
      return { source, officeIds, rows: raw.map(simplifyListing) };
    } catch (err) { return null; }
  });
  const list = (data && data.rows) || [];
  // Homes with a photo first, then newest first (the feed's own order).
  const out = list.filter((l) => looksLikeImageUrl(l.photo)).concat(list.filter((l) => !looksLikeImageUrl(l.photo)));
  return Object.assign(out, { source: (data && data.source) || "error", officeIds: (data && data.officeIds) || [] });
}
function featuredCardHtml(item) {
  return listingCardHtml(item).replace(/<\\/div>\\s*<\\/a>\\s*$/, `<div class="nl-meta" style="margin-top:10px;font-size:12.5px">Listed by ${escapeHtml(FEATURED_BROKER_NAME)}, Brokerage</div>\\n    </div>\\n  </a>`);
}
// FEATURED-BROKERAGE:END fetch
// Everything /listings shows: curated listings first (with live facts), then any other active
// listing the feed attributes to Narges (shown with its MLS photo and a link into /search).
"""))

# 2. loadListingsIndex returns the featured list too (a feed failure just leaves it empty).
HUNKS.append(("index",
"""  (await loadAgentSoldRows(env)).map((r) => ({ meta: null, facts: agentSoldRowToFacts(r) })).forEach(take);
  return { active, past };
}""",
"""  (await loadAgentSoldRows(env)).map((r) => ({ meta: null, facts: agentSoldRowToFacts(r) })).forEach(take);
  /* FEATURED-BROKERAGE index */ let featured = [], featuredInfo = { source: "error", officeIds: [] };
  try {
    const mine = new Set(active.map((a) => String(a.facts.mlsId || a.facts.id || "")));
    const got = await fetchBrokerageFeatured(env);
    featuredInfo = { source: got.source, officeIds: got.officeIds };
    featured = got.filter((l) => !mine.has(String(l.mlsId)) && !MY_LISTINGS.some((m) => m.mlsId === l.mlsId))
      .map((l) => ({ meta: null, facts: listingFacts(null, l) })).filter((x) => x.facts.isActive && !x.facts.isLease /* for sale only: the feed files rentals under RES/CND too */).slice(0, FEATURED_BROKER_LIMIT);
  } catch (err) { featured = []; }
  return { active, past, featured, featuredInfo };
}"""))

# 3. renderListingsPage: read the featured list, point the empty note at it, alternate the band colours.
HUNKS.append(("render-head",
"""function renderListingsPage(chrome, data) {
  const active = (data && data.active) || [], past = (data && data.past) || [];
  const activeHtml = active.length
    ? `<div class="nl-grid">${active.map(listingCardHtml).join("\\n")}</div>`
    : `<div class="nl-empty">Narges doesn't have an active listing on the market right now.<br>New ones are added here the day they go live &mdash; in the meantime, <a href="/search" style="color:#1d1d1f;font-weight:600">search every Ottawa listing</a> or set up an alert from the search page.</div>`;
  const pastHtml = past.length ? `<section class="nl-section soft">""",
"""function renderListingsPage(chrome, data) {
  const active = (data && data.active) || [], past = (data && data.past) || [];
  const featured = (data && data.featured) || []; /* FEATURED-BROKERAGE render */
  const fInfo = (data && data.featuredInfo) || {};
  const activeHtml = active.length
    ? `<div class="nl-grid">${active.map(listingCardHtml).join("\\n")}</div>`
    : featured.length
    ? `<div class="nl-empty">Narges doesn't have an active listing on the market right now.<br>New ones are added here the day they go live &mdash; in the meantime, <a href="#featured" style="color:#1d1d1f;font-weight:600">browse featured Ottawa listings</a> from her brokerage below.</div>`
    : `<div class="nl-empty">Narges doesn't have an active listing on the market right now.<br>New ones are added here the day they go live &mdash; in the meantime, <a href="/search" style="color:#1d1d1f;font-weight:600">search every Ottawa listing</a> or set up an alert from the search page.</div>`;
  const featuredHtml = featured.length ? `<section class="nl-section soft" id="featured" data-source="${escapeHtml(fInfo.source || "")}" data-office-ids="${escapeHtml((fInfo.officeIds || []).join(" "))}"><div class="nl-wrap"><p class="nl-eyebrow">From ${escapeHtml(FEATURED_BROKER_NAME)}</p><h2 class="nl-h2">Featured Ottawa Listings</h2><p class="nl-sub">Homes for sale across Ottawa from Royal LePage Team Realty, Narges's brokerage &mdash; updated automatically from the MLS&reg;. Ask Narges about any of them, or book a showing.</p><div class="nl-grid" style="margin-top:28px">${featured.map(featuredCardHtml).join("\\n")}</div><p style="margin:28px 0 0 0"><a class="nl-btn ghost" href="/search">Search every Ottawa listing</a></p></div></section>` : "";
  const pastHtml = past.length ? `<section class="nl-section${featured.length ? "" : " soft"}">"""))

HUNKS.append(("render-body",
"""    <div style="margin-top:36px">${activeHtml}</div>
  </div>
</section>
${pastHtml}""",
"""    <div style="margin-top:36px">${activeHtml}</div>
  </div>
</section>
${featuredHtml}
${pastHtml}"""))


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
        for name, old, new in HUNKS:
            if src.count(new) == 1: src = src.replace(new, old)
        assert M not in src, "marker left after remove"
    else:
        for (name, old, new), (_, done, n_old) in zip(HUNKS, state):
            if done: continue
            if n_old != 1: sys.exit(f"{M}: anchor for hunk '{name}' found {n_old} times (need 1); nothing written")
            src = src.replace(old, new)
    open(path, "w", encoding="utf-8").write(src)
    print(f"{M}: {'removed' if mode == '--remove' else 'applied'} ({len(HUNKS)} hunks)")


if __name__ == "__main__":
    main()
