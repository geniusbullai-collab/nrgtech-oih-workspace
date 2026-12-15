#!/usr/bin/env python3
"""OIH Sold Listings > Add by MLS number: find leases and commercial listings, and search by address (Roozbeh, 2026-12-15).

Stacked on MLS-LOOKUP-ALL (_checks/patch_blog_moderation_mls_lookup.py); remove this one first.

X12395983 (leased, 248 Bank Street Unit 1) and X12318059 (leased, 388 Clearpath Private) still said "No listing".
Measured on SimplyRETS (public demo account, 2026-12-15): a search with NO type returns residential classes only:
commercial (CRE/CLE), land, multi-unit and farm records are skipped. A commercial lease needs the type named.
This feed answers commercial to its own names (type=Commercial / CommercialLease, see the commercial hub code).

What it does:
  - By number: as typed, then digits alone; each with (1) every class code RES,CND,RNT,MLF,LND,FRM,CRE,CLE,
    (2) the same classes by the names this feed uses (Commercial, CommercialLease, MultiFamily, Land, Farm),
    (3) no type. Every status. A 400 is retried once without include=compliance.
  - By address (new optional box beside the number): when the number is not matched, the street (HAI's street
    parser: unit dropped, suffix normalised) is searched with and without the house number; an exact MLS match wins,
    else the most recent record at that house number on that street is offered with a note naming the MLS number
    the feed holds for it, so Narges can check it is the right one before adding it.
  - The answer carries `probe` (each feed call: q, types, HTTP status, count, first listing ids); the admin shows it
    under "What the feed returned" on a miss, so a future miss can be explained, not guessed at.
  - A commercial lease (CLE) is added as a lease, like a residential rental.

Usage:
  python3 _checks/patch_mls_lookup_address.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_mls_lookup_address.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_mls_lookup_address.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
"""
import sys

M = "MLS-LOOKUP-ADDR"
HUNKS = []


def hunk(old, new):
    assert M in new, new[:80]
    HUNKS.append((old, new))


hunk(
    r'''async function lookupClosedListingByMls(env, mls) {''',
    r'''async function lookupClosedListingByMls(env, mls, address) { // MLS-LOOKUP-ADDR: address is optional''',
)

hunk(
    r'''  // MLS-LOOKUP-ALL:BEGIN search
  // 2. The keyword search for every status the feed knows and NO type filter (2026-12-15: the old RES/CND/RNT list
  //    hid sold multi-units, land, farms and every other class, and an empty answer never retried without it).
  //    The number as typed, then its digits alone; each once more without include=compliance if the feed errors.
  const LOOKUP_STATUSES = ["Active", "ActiveUnderContract", "Pending", "Hold", "Withdrawn", "Closed", "Expired", "Delete", "Incomplete", "ComingSoon"];
  const digitsOnly = wanted.replace(/^[A-Z]+/, "");
  const terms = digitsOnly !== wanted && /^\d{6,}$/.test(digitsOnly) ? [wanted, digitsOnly] : [wanted];
  let feedAnswered = false;
  for (const term of terms) {
    const params = [["q", term], ["limit", "50"], ["include", "compliance"]].concat(LOOKUP_STATUSES.map((s) => ["status", s]));
    for (const shapeParams of [params, params.filter((p) => p[0] !== "include")]) {
      try {
        const r = await simplyRetsRaw(env, "/properties", shapeParams);
        if (!r.ok) continue;
        feedAnswered = true;
        const raw = (Array.isArray(r.data) ? r.data : []).find((p) => listingMatchesMls({ id: p.listingId }, wanted));
        if (raw) return { found: shape(raw, "feed") };
        break; // this term answered; try the next term
      } catch (err) { /* try the next shape */ }
    }
  }
  // MLS-LOOKUP-ALL:END search''',
    r'''  // MLS-LOOKUP-ADDR:BEGIN search
  // 2. Keyword search, every status. A search with no type returns residential classes only (SimplyRETS, measured
  //    2026-12-15), so every class is NAMED: codes first, then the names this feed uses for commercial (the
  //    commercial hub asks type=Commercial / CommercialLease), then no type. Number as typed, then digits alone.
  //    Every feed call is recorded in `probe` for the admin's "What the feed returned".
  const LOOKUP_STATUSES = ["Active", "ActiveUnderContract", "Pending", "Hold", "Withdrawn", "Closed", "Expired", "Delete", "Incomplete", "ComingSoon"];
  const LOOKUP_TYPE_SETS = [["RES", "CND", "RNT", "MLF", "LND", "FRM", "CRE", "CLE"], ["RES", "CND", "RNT", "MultiFamily", "Land", "Farm", "Commercial", "CommercialLease"], []];
  const probe = [];
  let feedAnswered = false;
  const askFeed = async (q, types, limit) => {
    const base = [["q", q], ["limit", String(limit)]].concat(LOOKUP_STATUSES.map((s) => ["status", s]), types.map((t) => ["type", t]));
    for (const params of [base.concat([["include", "compliance"]]), base]) {
      try {
        const r = await simplyRetsRaw(env, "/properties", params);
        const rows = r.ok && Array.isArray(r.data) ? r.data : [];
        probe.push({ q, types: types.length ? types.join(",") : "any", http: r.status, count: rows.length, ids: rows.slice(0, 6).map((p) => p.listingId || null) });
        if (r.ok) { feedAnswered = true; return rows; }
        if (r.status !== 400) return null;
      } catch (err) {
        probe.push({ q, types: types.length ? types.join(",") : "any", http: "network", count: 0, ids: [] });
        return null;
      }
    }
    return null;
  };
  const digitsOnly = wanted.replace(/^[A-Z]+/, "");
  const terms = digitsOnly !== wanted && /^\d{6,}$/.test(digitsOnly) ? [wanted, digitsOnly] : [wanted];
  for (const term of terms) {
    for (const types of LOOKUP_TYPE_SETS) {
      const rows = await askFeed(term, types, 50);
      const raw = (rows || []).find((p) => listingMatchesMls({ id: p.listingId }, wanted));
      if (raw) return { found: shape(raw, "feed"), probe };
    }
  }
  // 2b. By address, when one is given: the street (unit dropped), with and without the house number.
  const street = address ? haiSoldParseStreet(String(address).slice(0, 200)) : null;
  if (street) {
    const streetQ = street.name + (street.suffix ? " " + street.suffix : "");
    const queries = street.number != null ? [street.number + " " + streetQ, streetQ] : [streetQ];
    for (const q of queries) {
      for (const types of LOOKUP_TYPE_SETS.slice(0, 2)) {
        const rows = await askFeed(q, types, 500);
        if (!rows || !rows.length) continue;
        const exact = rows.find((p) => listingMatchesMls({ id: p.listingId }, wanted));
        if (exact) return { found: shape(exact, "feed"), probe };
        const here = rows.filter((p) => {
          const a = haiSoldParseStreet(simplifyListing(p).address || "");
          return a && a.key === street.key && (street.number == null || a.number === street.number);
        });
        if (here.length) {
          const when = (p) => { const l = simplifyListing(p); return new Date(l.closeDate || l.listDate || 0).getTime() || 0; };
          here.sort((x, y) => when(y) - when(x));
          const pick = here[0];
          const others = here.length - 1;
          return { found: shape(pick, "feed-address"), probe, note: "Found by address. The feed holds this one as MLS\u00ae " + (pick.listingId || "(no number)") + (others ? " (" + others + " older record" + (others === 1 ? "" : "s") + " at the same address)" : "") + ". Check it is the right listing before adding it." };
        }
      }
    }
  }
  // MLS-LOOKUP-ADDR:END search''',
)

hunk(
    r'''  return { found: null, reason: feedAnswered ? "not_in_feed" : "feed_error" }; // MLS-LOOKUP-ALL''',
    r'''  return { found: null, reason: feedAnswered ? (street ? "not_in_feed_addr" : "not_in_feed") : "feed_error", probe }; // MLS-LOOKUP-ALL + MLS-LOOKUP-ADDR''',
)

hunk(
    r'''  not_in_feed: "No listing with that MLS\u00ae number in the feed (every property type and status was searched). Check the number; an older or out-of-area sale can still be added by hand below.",''',
    r'''  not_in_feed: "No listing with that MLS\u00ae number in the feed (every property type and status was searched). Type the street address in the second box and look it up again: leases and commercial listings are often easier to find that way. Or add it by hand below.", // MLS-LOOKUP-ADDR
  not_in_feed_addr: "Neither the MLS\u00ae number nor that address was found in the feed (every property type and status was searched). It may be outside the area the feed covers; add it by hand below.", // MLS-LOOKUP-ADDR''',
)

hunk(
    r'''    const result = await lookupClosedListingByMls(env, url.searchParams.get("mls"));
    if (!result.found) return jsonResponse({ ok: false, reason: result.reason, detail: MLS_LOOKUP_MESSAGES[result.reason] || MLS_LOOKUP_MESSAGES.not_in_feed }, 404);''',
    r'''    const result = await lookupClosedListingByMls(env, url.searchParams.get("mls"), url.searchParams.get("address")); // MLS-LOOKUP-ADDR
    if (!result.found) return jsonResponse({ ok: false, reason: result.reason, detail: MLS_LOOKUP_MESSAGES[result.reason] || MLS_LOOKUP_MESSAGES.not_in_feed, probe: result.probe || [] }, 404);''',
)

hunk(
    r'''    return jsonResponse({ ok: true, source: result.found.source, active: !facts.isTerminal,''',
    r'''    return jsonResponse({ ok: true, source: result.found.source, note: result.note || null /* MLS-LOOKUP-ADDR */, active: !facts.isTerminal,''',
)

hunk(
    r'''photos: result.found.photos, transaction: l.listingType === "RNT" ? "lease" : "sale" } });''',
    r'''photos: result.found.photos, transaction: l.listingType === "RNT" || l.listingType === "CLE" /* MLS-LOOKUP-ADDR */ ? "lease" : "sale" } });''',
)

# --- admin form: address box, note, "What the feed returned" ----------------------------------------------------
hunk(
    r'''            <input type="text" id="sold-lookup-mls" placeholder="e.g. X13858066" style="flex:1;min-width:200px;border:1px solid #d2d2d7;border-radius:10px;padding:10px 12px;font-size:13.5px;font-family:inherit;" />''',
    r'''            <input type="text" id="sold-lookup-mls" placeholder="e.g. X13858066" style="flex:1;min-width:200px;border:1px solid #d2d2d7;border-radius:10px;padding:10px 12px;font-size:13.5px;font-family:inherit;" />
            <input type="text" id="sold-lookup-address" placeholder="Street address (optional, helps for leases)" aria-label="Street address, optional" data-patch="MLS-LOOKUP-ADDR" style="flex:1.4;min-width:220px;border:1px solid #d2d2d7;border-radius:10px;padding:10px 12px;font-size:13.5px;font-family:inherit;" />''',
)

hunk(
    r'''      fetch('/api/admin/sold-listings/lookup?mls=' + encodeURIComponent(mls)).then(function (r) { return r.json(); }).then(function (d) {
        if (!d || !d.ok) { status.textContent = (d && d.detail) || 'Not found.'; return; }''',
    r'''      var addrEl = document.getElementById('sold-lookup-address'); // MLS-LOOKUP-ADDR
      var addr = addrEl ? addrEl.value.trim() : '';
      fetch('/api/admin/sold-listings/lookup?mls=' + encodeURIComponent(mls) + (addr ? '&address=' + encodeURIComponent(addr) : '')).then(function (r) { return r.json(); }).then(function (d) {
        if (!d || !d.ok) {
          status.textContent = (d && d.detail) || 'Not found.';
          if (d && d.probe && d.probe.length) {
            var det = document.createElement('details');
            det.style.cssText = 'margin-top:6px;font-size:12px;color:#6e6e73;';
            var sum = document.createElement('summary');
            sum.textContent = 'What the feed returned';
            sum.style.cursor = 'pointer';
            det.appendChild(sum);
            d.probe.forEach(function (p) {
              var line = document.createElement('div');
              line.textContent = 'Search "' + p.q + '" (' + p.types + '): ' + (p.http === 200 ? p.count + ' found' + (p.ids && p.ids.length ? ': ' + p.ids.join(', ') : '') : 'feed answered ' + p.http);
              det.appendChild(line);
            });
            status.appendChild(det);
          }
          return;
        }''',
)

hunk(
    r'''        status.textContent = (d.source === 'feed-agent' ? 'Found in the feed, credited to you.' : 'Found in the feed.')''',
    r'''        status.textContent = (d.note ? d.note + ' ' : '') /* MLS-LOOKUP-ADDR */ + (d.source === 'feed-agent' ? 'Found in the feed, credited to you.' : 'Found in the feed.')''',
)


def main():
    if len(sys.argv) < 2:
        print(__doc__); sys.exit(64)
    path, mode = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "--apply")
    src = open(path, encoding="utf-8").read()
    n = sum(1 for _, new in HUNKS if src.count(new) == 1)
    if mode == "--check":
        print(f"{M}: {'applied' if n == len(HUNKS) else ('absent' if n == 0 else f'partial {n}/{len(HUNKS)}')}")
        sys.exit(0 if n == len(HUNKS) else (1 if n == 0 else 2))
    if mode == "--remove":
        for old, new in reversed(HUNKS):
            if src.count(new) == 1:
                src = src.replace(new, old)
        assert M not in src
    else:
        if 0 < n < len(HUNKS):
            sys.exit(f"{M}: partial ({n}/{len(HUNKS)}); remove first; nothing written")
        if n == 0:
            for old, new in HUNKS:
                if src.count(old) != 1:
                    sys.exit(f"{M}: anchor found {src.count(old)} times (need 1): {old[:90]!r}; nothing written")
                src = src.replace(old, new)
    open(path, "w", encoding="utf-8").write(src)
    print(f"{M}: {'removed' if mode == '--remove' else 'applied'} ({len(HUNKS)} hunks)")


if __name__ == "__main__":
    main()
