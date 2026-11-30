#!/usr/bin/env python3
"""VOW gate add-on (2026-11-29): a record with a sale contract date, or a sold/pending/conditional status, is sold.

Why: the live gate (patch_vow_listing_api_gate.py, in a16295bb) treats a record as closed on status "Closed",
statusText Sold/Leased, closePrice or closeDate. A conditionally sold record (mls.status "Pending" or "Sold",
statusText "Sold Conditional") can carry only sales.contractDate, and that date went out signed out (QA finding 4,
harness variants 212/213). Evidence that this does not touch Active listings: on the live site 0 of 746 Active
results carry contractDate (Rome, 2026-11-29).

Rule, server (listingIsClosedRecord) and popup (lmIsClosed) alike: closed if any of the gate's old signals, OR
contractDate is present, OR mls.status is Sold / Pending / Conditional (any case). statusText alone is not used
(an Active listing's text could read "Conditional"). Narges's own sales stay public (vowOwnListing runs before the gate, unchanged).

Applies to root worker.js (a16295bb) on its own and on top of patch_admin_redesign_a_cma_links.py; needs the gate.
Both hunks are one-line substitutions inside the gate's own marker blocks, so if the gate script is ever re-applied
(which rewrites its blocks), re-run this script afterwards; --check then says "absent".

Gate popup follow-up (Rome, 2026-11-29; the gate script itself stays as shipped): Content's final popup wording is
set right after LM_GATE_COPY (popup-copy), a lease date still to come reads "Lease starts {date}" (popup-lease-date),
and one day on market reads "1 day on market" (popup-dom).

Public list answers (QA phase A finding 2, a live leak): /search/api/results (non-sold), /search/api/commercial-
results and HAI's search_listings / search_commercial_listings client payloads lose closePrice, closeDate and
contractDate (strip-*), and HAI's search_listings always queries Active (hai-active-only). The gated sold search and
HAI's VOW-gated search_sold_listings keep them.

HAI get_home_history never treats a conditional record's price as a sale (hai-history), and every VOW sold search
(/search?transactionType=sold and HAI search_sold_listings) returns at most 100 listings from at most 3 feed calls
(sold-cap-*, hai-sold-*; PropTx VOW Policy para 28).

Popup (QA phase A finding 1): a signed-in visitor opening a Pending / Sold Conditional record without a sale price
gets the conditional header (list price, "Conditional", "Conditional sale · {date}"; signed out just "Conditional
sale"), not the sign-in card, with the inquiry button relabelled "Ask about this home" and no showing button or mortgage
calculator (popup-conditional, popup-cond-guard), and such a record never wears the green Active badge (popup-badges).

Usage:
  python3 _checks/patch_vow_contract_date.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_vow_contract_date.py <path/to/worker.js> --remove   original bytes back
  python3 _checks/patch_vow_contract_date.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
"""
import sys

TAG = "VOW-CONTRACT-DATE"
GATE_MARK = "VOW-LISTING-GATE:BEGIN server"

# (name, line_key, old, new)
SUBSTS = [
    ("server",
     '  return l.status === "Closed" || st === "sold" || st === "leased" || (l.closePrice != null && l.closePrice !== 0) || l.closeDate != null;',
     "|| l.closeDate != null;",
     '|| l.closeDate != null || vowListingClass(l) !== "active";'),
    ("popup",
     "    return l.status === 'Closed' || st === 'sold' || st === 'leased' || !!l.soldHidden || (l.closePrice != null && l.closePrice !== 0) || l.closeDate != null;",
     "|| l.closeDate != null;",
     "|| l.closeDate != null || l.contractDate != null || String(l.status || '').toLowerCase() === 'sold' || lmIsConditionalRecord(l);"),
    # Gate popup follow-up (Content, 2026-11-29, "Built placeholders"): a lease date still to come reads "Lease starts".
    ("popup-lease-date",
     "      if (day) bits.push((word === LM_GATE_COPY.leased ? LM_GATE_COPY.leased_on : new Date(d).getTime() > Date.now() ? LM_GATE_COPY.closes_on : LM_GATE_COPY.sold_on).split('{date}').join(day));",
     "word === LM_GATE_COPY.leased ? LM_GATE_COPY.leased_on :",
     "word === LM_GATE_COPY.leased ? (new Date(d).getTime() > Date.now() ? LM_GATE_COPY.lease_starts : LM_GATE_COPY.leased_on) :"),
    # ... and "1 day on market" (singular).
    ("popup-dom",
     "      if (l.daysOnMarket) bits.push(LM_GATE_COPY.dom.split('{n}').join(String(l.daysOnMarket)));",
     "bits.push(LM_GATE_COPY.dom.split(",
     "bits.push((l.daysOnMarket === 1 ? LM_GATE_COPY.dom_one : LM_GATE_COPY.dom).split("),
    # QA phase A finding 2: public list answers lose the sale fields.
    ("strip-search",
     '    return new Response(JSON.stringify({ listings, near: listings.nearInfo || null, sold }), { headers: { "content-type": "application/json" } });',
     "JSON.stringify({ listings, near:",
     "JSON.stringify({ listings: sold ? listings.slice(0, VOW_SOLD_MAX_RESULTS) : vowStripSaleFields(listings), near:"),
    ("strip-commercial",
     '    return new Response(JSON.stringify({ listings }), { headers: { "content-type": "application/json" } });',
     "JSON.stringify({ listings })",
     "JSON.stringify({ listings: vowStripSaleFields(listings) })"),
    ("strip-hai",
     "            listingsForClient = listings;",
     "listingsForClient = listings;",
     "listingsForClient = vowStripSaleFields(listings);"),
    ("strip-hai-commercial",
     "            listingsForClient = commListings;",
     "listingsForClient = commListings;",
     "listingsForClient = vowStripSaleFields(commListings);"),
    ("api-photos",
     "    const photos = await fetchListingPhotosGated(request, env, mlsId);",
     "const photos = await fetchListingPhotosGated(request, env, mlsId);",
     'const photos = await vowListingPhotos(request, env, mlsId); if (photos === "not_found") return jsonResponse({ error: "not_found", photos: [] }, 404, VOW_SOLD_NO_STORE);'),
    # HAI get_home_history: a conditional record's price never counts as a sale (it used closed = !!l.closePrice).
    ("hai-history",
     "            try { feed = addr.length >= 5 ? await fetchAddressFeedHistory(env, addr) : []; } catch (e) { feed = []; }",
     "catch (e) { feed = []; }",
     "catch (e) { feed = []; } feed = vowNoAgreedPrices(feed);"),
    # VOW sold searches: 100 results at most, from at most VOW_SOLD_MAX_FEED_CALLS feed pages (para 28).
    ("sold-cap-flag",
     '    criteria.status = "Closed";',
     'criteria.status = "Closed";',
     'criteria.status = "Closed"; criteria.vowCap = true;'),
    ("sold-cap-feed",
     "  const data = await fetchFeedSources(sources, pagesEach, 36);",
     "fetchFeedSources(sources, pagesEach, 36)",
     "fetchFeedSources(sources, criteria.vowCap === true ? 1 : pagesEach, criteria.vowCap === true ? VOW_SOLD_MAX_FEED_CALLS : 36)"),
    ("hai-sold-cap",
     '                soldListings = await fetchSimplyRetsListings(env, { ...(block.input || {}), transactionType: "buy", status: "Closed" });',
     'status: "Closed" });',
     'status: "Closed", vowCap: true });'),
    ("hai-sold-slice",
     "                soldListings = soldListings.filter((l) => l.closePrice != null);",
     "soldListings.filter((l) => l.closePrice != null);",
     "soldListings.filter((l) => l.closePrice != null).slice(0, VOW_SOLD_MAX_RESULTS);"),
    # HAI's search_listings passes the model's tool input straight to the feed query, whose status defaults to Active
    # but honours a status key; a visitor talking the model into status "Closed" must not reach sold records.
    ("hai-active-only",
     "              listings = await fetchSimplyRetsListings(env, block.input || {});",
     "fetchSimplyRetsListings(env, block.input || {})",
     'fetchSimplyRetsListings(env, Object.assign({}, block.input || {}, { status: "Active" }))'),
]

# Content's final popup wording (OIH/Admin-Redesign/copy/2026-11-29-microcopy.md, "Built placeholders 2026-11-29"),
# set right after the live gate's LM_GATE_COPY. Only values that differ from the shipped ones, plus the two new keys.
POPUP_COPY = {
    "loading": {"title": "Loading this home…"},                                  # a.popup.loading
    "error": {"title": "This home couldn’t load right now",                      # a.popup.error.title
              "body": "Check your connection, then try again.",                  # a.popup.error.body
              "secondary": "Close"},                                             # a.popup.error.close
    "listed": "Listed {price}",                                                  # a.popup.listed
    "sold_on": "Sold {date}",                                                    # a.popup.sold_on
    "closes_on": "Closes {date}",                                                # a.popup.closes_on
    "leased_on": "Leased {date}",                                                # a.popup.leased_on
    "lease_starts": "Lease starts {date}",                                       # a.popup.lease_starts (new)
    "dom": "{n} days on market",                                                 # a.popup.dom.other
    "dom_one": "1 day on market",                                                # a.popup.dom.one (new)
    # QA phase A finding 1 (signed-in visitor, record without a sale price: a conditional / pending sale)
    "conditional_on": "Conditional sale · {date}",                               # Rome 2026-11-29 (kept); VOW only
    "conditional": "Conditional sale",                                           # Rome 2026-11-29: signed out, nothing after it
    "badge_conditional": "Conditional",                                          # Rome 2026-11-29 (kept)
    "ask_about": "Ask about this home",                                          # PLACEHOLDER (Rome 2026-11-29; inquiry button on a conditional listing)
    "request_info": "Request Information",                                       # the live label, restored for every other listing
}


def popup_copy_js():
    import json
    out = json.dumps(POPUP_COPY, ensure_ascii=False, separators=(",", ":"))
    assert "\\" not in out and "`" not in out and "${" not in out, "popup copy must not need escapes inside a template literal"
    return ("  (function (u) { for (var k in u) { if (u[k] && typeof u[k] === 'object' && LM_GATE_COPY[k]) { for (var j in u[k]) LM_GATE_COPY[k][j] = u[k][j]; } else { LM_GATE_COPY[k] = u[k]; } } })("
            + out + ");\n"
            + "  function lmIsConditionalRecord(l) {\n"
            + "    if (!l) return false;\n"
            + "    var st = String(l.status || '').toLowerCase().split(' ').join('').split('_').join('');\n"
            + "    var tx = String(l.statusText || '').toLowerCase();\n"
            + "    if (st === 'closed' || tx === 'sold' || tx === 'leased') return false;\n"
            + "    return !!l.conditional || st === 'pending' || st === 'activeundercontract' || st === 'conditional' || tx.indexOf('conditional') !== -1;\n"
            + "  }\n")


# (name, line_prefix, content): inserted after the one line that starts with line_prefix
AFTERS = [
    ("popup-copy", "  var LM_GATE_COPY = {", None),
    # A conditional deal's agreed price is never shown, whatever path the record came from.
    ("popup-cond-guard", "  function lmApplySoldState(l) {", None),
    # QA phase A finding 1: a Pending / Sold / Conditional record never wears the green "Active" badge.
    ("popup-badges", "  function getListingBadges(l) {", None),
]

# Public list answers never carry sale fields (QA phase A finding 2, live 2026-11-29: signed-out
# /search/api/results?transactionType=rent returned closePrice 3550 / closeDate / contractDate for an Active rental
# with a lease agreed, X14192698). Only the VOW-gated sold search keeps them.
STRIP_HELPER = """// Sale fields stay out of every public list answer (QA 2026-11-29: an Active rental with a lease agreed carried
// closePrice / closeDate / contractDate on the signed-out rental search). Only the VOW-gated sold search keeps them.
function vowStripSaleFields(list) {
  for (const l of Array.isArray(list) ? list : []) {
    if (l && typeof l === "object") { l.closePrice = null; l.closeDate = null; l.contractDate = null; }
  }
  return list;
}
"""
CLASSES = r"""// Listing classes for the VOW gate (PropTx / RECO rules, Research 2026-11-29, _team/reports/2026-11-29-proptx-
// status-display-rules.md):
//   active        public as before
//   conditional   Sold Conditional / Leased Conditional (SimplyRETS Pending, ActiveUnderContract, or an Active record
//                 that already carries sale fields): the listing, list price and days on market stay public; the
//                 contract and close dates are VOW-only; the agreed price is never shown, signed in or not (RECO)
//   closed        Closed sales and leases: VOW-only (the gate), keyed on status Closed or sale fields, never on the
//                 word "Sold"
//   never_public  Expired, Terminated, Withdrawn, Suspended, Hold (and SimplyRETS Cancelled / Delete): "no longer
//                 available" (404) on every public path;
//                 an admin session still sees the record
// Narges's own sales stay public, as live (Roozbeh, 2026-11-29: seller and buyer consent held for each). false here
// gates them like anyone's closed sale.
const VOW_OWN_SALES_PUBLIC = true;
const VOW_NEVER_PUBLIC_STATUSES = ["expired", "terminated", "withdrawn", "suspended", "hold", "cancelled", "canceled", "delete", "deleted"];
const VOW_CONDITIONAL_STATUSES = ["pending", "activeundercontract", "conditional"];
function vowListingClass(l) {
  if (!l) return "active";
  const st = String(l.status || "").toLowerCase().replace(/[\s_-]/g, "");
  const tx = String(l.statusText || "").toLowerCase();
  if (VOW_NEVER_PUBLIC_STATUSES.includes(st) || /expired|terminated|withdrawn|suspended/.test(tx)) return "never_public";
  if (st === "closed" || tx === "sold" || tx === "leased") return "closed";
  if (VOW_CONDITIONAL_STATUSES.includes(st) || tx.includes("conditional")) return "conditional";
  const hasSale = (l.closePrice != null && l.closePrice !== 0) || l.closeDate != null || l.contractDate != null;
  if (st === "active") return hasSale ? "conditional" : "active";
  if (st === "sold") return "closed";
  return hasSale ? "closed" : "active";
}
// RECO: a conditional deal's agreed price is never shared, with anyone. Used wherever feed history reaches HAI.
function vowNoAgreedPrices(list) {
  for (const l of Array.isArray(list) ? list : []) if (l && vowListingClass(l) === "conditional") l.closePrice = null;
  return list;
}
// PropTx VOW Policy para 28: at most 100 sold listings per search (QA finding 4: it returned 1000 over 10 feed calls).
const VOW_SOLD_MAX_RESULTS = 100;
const VOW_SOLD_MAX_FEED_CALLS = 3;
async function vowListingAnswer(request, env, listing, mlsId) {
  const cls = vowListingClass(listing);
  if (cls === "active") return jsonResponse({ listing });
  if (cls === "never_public") {
    if (await getAdminSessionUser(request, env)) return jsonResponse({ listing, notPublic: true }, 200, VOW_SOLD_NO_STORE);
    return jsonResponse({ error: "not_found" }, 404, VOW_SOLD_NO_STORE);
  }
  const own = VOW_OWN_SALES_PUBLIC && (await vowOwnListing(env, listing));
  if (cls === "conditional") {
    // Nothing VOW-only on the record (no sale fields): answer exactly as for an Active listing.
    if (listing.closePrice == null && listing.closeDate == null && listing.contractDate == null) return jsonResponse({ listing });
    listing.closePrice = null;
    listing.conditional = true;
    const access = own ? { ok: true } : await vowSoldListingAccess(request, env);
    if (!access.ok) { listing.contractDate = null; listing.closeDate = null; }
    return jsonResponse({ listing }, 200, VOW_SOLD_NO_STORE);
  }
  if (own) return jsonResponse({ listing });
  return await vowGatedListingResponse(request, env, listing, mlsId);
}
async function vowListingPhotos(request, env, mlsId) {
  const auth = "Basic " + btoa(`${env.SIMPLYRETS_API_KEY}:${env.SIMPLYRETS_API_SECRET}`);
  const res = await fetch(`https://api.simplyrets.com/properties/${encodeURIComponent(mlsId)}?include=compliance`, { headers: { Authorization: auth } });
  if (!res.ok) throw new Error(`SimplyRETS ${res.status}`);
  const data = await res.json();
  const rec = simplifyListingFields(data || {});
  const cls = vowListingClass(rec);
  if (cls === "never_public") return (await getAdminSessionUser(request, env)) ? (data && data.photos) || [] : "not_found";
  if (cls === "closed" && VOW_CLOSED_LISTING_MODE === "sign_in" && !(VOW_OWN_SALES_PUBLIC && (await vowOwnListing(env, rec)))) {
    const access = await vowSoldListingAccess(request, env);
    if (!access.ok) return null;
  }
  return (data && data.photos) || [];
}
"""
BEFORES = [
    ("strip-helper", "async function handleCommercialSearchResults(request, env) {", STRIP_HELPER),
    ("listing-classes", "async function handleCommercialSearchResults(request, env) {", CLASSES),
]

# Multi-line replacements: (name, old, new). The old text is kept here so --remove restores it.
REPLACES = [
    ("api-answer",
     "    if (!listingIsClosedRecord(listing) || (await vowOwnListing(env, listing))) return jsonResponse({ listing });\n    return await vowGatedListingResponse(request, env, listing, mlsId);\n",
     "    return await vowListingAnswer(request, env, listing, mlsId);\n"),
    # QA phase A finding 1: a signed-in visitor (the server sent the record) whose sold record has no sale price
    # gets the sold header with the contract date, not the sign-in card. The card stays for soldHidden (facts mode).
    ("popup-conditional",
     "      document.getElementById('lm-price').textContent = l.soldHidden ? LM_GATE_COPY.facts_only_price : word;\n      lmShowGate('sign_in', { signInUrl: l.signInUrl, listing: l });\n",
     """      if (l.soldHidden) {
        document.getElementById('lm-price').textContent = LM_GATE_COPY.facts_only_price;
        lmShowGate('sign_in', { signInUrl: l.signInUrl, listing: l });
      } else {
        // Conditional deal: the list price stays public, the agreed price never shows; the date is VOW-only (the
        // server only sends it to a signed-in visitor). A closed record without its price keeps the old header.
        var isCond = lmIsConditionalRecord(l);
        document.getElementById('lm-price').textContent = isCond && l.price ? fmtMoney(l.price) + per : word;
        if (isCond) {
          // Live inventory (Rome, 2026-11-29): the inquiry button stays, relabelled; no showing, no mortgage calculator.
          document.getElementById('lm-status').textContent = LM_GATE_COPY.badge_conditional;
          if (cta) cta.style.display = '';
          if (lmShowBtn) lmShowBtn.style.display = 'none';
          if (lmInfoBtn) lmInfoBtn.textContent = LM_GATE_COPY.ask_about;
        }
        var cbits = [];
        if (l.price && !isCond) cbits.push(LM_GATE_COPY.listed.split('{price}').join(fmtMoney(l.price) + per));
        var cday = lmDay(l.contractDate || l.closeDate);
        cbits.push(cday ? LM_GATE_COPY.conditional_on.split('{date}').join(cday) : LM_GATE_COPY.conditional);
        if (l.daysOnMarket && !isCond) cbits.push((l.daysOnMarket === 1 ? LM_GATE_COPY.dom_one : LM_GATE_COPY.dom).split('{n}').join(String(l.daysOnMarket)));
        if (line) { line.textContent = cbits.join(' · '); line.hidden = false; }
        lmHideGate();
      }
"""),
]


def markers(name, indent):
    return f"{indent}// {TAG}:BEGIN {name}\n", f"{indent}// {TAG}:END {name}\n"


def find_block(s, name):
    b = s.find(f"// {TAG}:BEGIN {name}\n")
    if b == -1:
        return None
    e = s.find(f"// {TAG}:END {name}\n", b)
    assert e != -1, f"{name}: BEGIN without END"
    return s.rfind("\n", 0, b) + 1, e + len(f"// {TAG}:END {name}\n")


BADGES_JS = """    var lmBadgeSt = String(l.status || '').toLowerCase();
    var lmBadgeCond = lmIsConditionalRecord(l);
    if ((lmBadgeCond || lmBadgeSt === 'sold' || lmBadgeSt === 'closed') && l.statusText !== 'Sold' && l.statusText !== 'Leased') {
      var lmBadgeCopy = (typeof LM_GATE_COPY === 'object' && LM_GATE_COPY) || { badge_conditional: 'Conditional', leased: 'Leased', sold: 'Sold' };
      var lmBadgeLabel = lmBadgeCond ? lmBadgeCopy.badge_conditional : ((l.listingType === 'RNT' || l.listingType === 'CLE') ? lmBadgeCopy.leased : lmBadgeCopy.sold);
      return [{ key: 'sold', label: lmBadgeLabel, bg: '#1d1d1f', color: '#ffffff' }];
    }
"""


COND_GUARD_JS = """    if (l && lmIsConditionalRecord(l) && l.closePrice != null) l = Object.assign({}, l, { closePrice: null });
    var lmShowBtn = document.getElementById('lm-btn-showing');
    var lmInfoBtn = document.getElementById('lm-btn-info');
    if (lmShowBtn) lmShowBtn.style.display = '';
    if (lmInfoBtn) lmInfoBtn.textContent = LM_GATE_COPY.request_info;
"""


def after_content(name):
    if name == "popup-copy":
        return popup_copy_js()
    if name == "popup-cond-guard":
        return COND_GUARD_JS
    if name == "popup-badges":
        return BADGES_JS
    return ""


def after_indent(name):
    return "    " if name in ("popup-badges", "popup-cond-guard") else "  "


def remove(s):
    for name, _, _ in AFTERS + BEFORES:
        loc = find_block(s, name)
        if loc:
            s = s[: loc[0]] + s[loc[1]:]
    for name, old, new in REPLACES:
        loc = find_block(s, name)
        if loc:
            s = s[: loc[0]] + old + s[loc[1]:]
    for name, key, old, new in SUBSTS:
        loc = find_block(s, name)
        if loc:
            body = s[s.find("\n", loc[0]) + 1: s.rfind("\n", loc[0], loc[1] - 1) + 1]
            assert body.count(new) == 1, f"{name}: changed line not found inside its markers"
            s = s[: loc[0]] + body.replace(new, old, 1) + s[loc[1]:]
    return s


def apply(s):
    assert GATE_MARK in s, "the VOW listing gate is not in this worker.js"
    s = remove(s)
    for name, key, old, new in SUBSTS:
        lines = s.split("\n")
        hits = [i for i, l in enumerate(lines) if l == key]
        assert len(hits) == 1, f"{name}: line found {len(hits)} times (expected 1)"
        i = hits[0]
        indent = lines[i][: len(lines[i]) - len(lines[i].lstrip())]
        b, e = markers(name, indent)
        assert lines[i].count(old) == 1, f"{name}: text to change found {lines[i].count(old)} times on its line"
        lines[i] = b + lines[i].replace(old, new, 1) + "\n" + e.rstrip("\n")
        s = "\n".join(lines)
    for name, prefix, _ in AFTERS:
        lines = s.split("\n")
        hits = [i for i, l in enumerate(lines) if l.startswith(prefix)]
        assert len(hits) == 1, f"{name}: line found {len(hits)} times (expected 1)"
        i = hits[0]
        b, e = markers(name, after_indent(name))
        lines[i] = lines[i] + "\n" + b + after_content(name) + e.rstrip("\n")
        s = "\n".join(lines)
    for name, line, content in BEFORES:
        n = s.count(line + "\n")
        assert n == 1, f"{name}: line found {n} times (expected 1)"
        at = s.index(line + "\n")
        assert s.rfind("\n", 0, at) + 1 == at, f"{name}: anchor does not start a line"
        b, e = markers(name, "")
        s = s[:at] + b + content + e + s[at:]
    for name, old, new in REPLACES:
        n = s.count(old)
        assert n == 1, f"{name}: text found {n} times (expected 1)"
        at = s.index(old)
        indent = old[: len(old) - len(old.lstrip())]
        b, e = markers(name, indent)
        s = s[:at] + b + new + e + s[at + len(old):]
    return s


def status(s):
    found = [find_block(s, n) is not None for n, _, _, _ in SUBSTS] + [find_block(s, n) is not None for n, _, _ in AFTERS + BEFORES + REPLACES]
    return "applied" if all(found) else ("absent" if not any(found) else "partial")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    if len(args) != 1:
        print(__doc__)
        sys.exit(64)
    path = args[0]
    s = open(path, encoding="utf-8").read()
    if "--check" in flags:
        st = status(s)
        print(f"{TAG} {st}: {path}")
        sys.exit({"applied": 0, "absent": 1, "partial": 2}[st])
    out = remove(s) if "--remove" in flags else apply(s)
    if out == s:
        print(f"{TAG} {'remove' if '--remove' in flags else 'apply'}: no change ({status(s)}): {path}")
        return
    open(path, "w", encoding="utf-8").write(out)
    print(f"{TAG} {'removed from' if '--remove' in flags else 'applied to'} {path} ({status(out)})")


if __name__ == "__main__":
    main()
