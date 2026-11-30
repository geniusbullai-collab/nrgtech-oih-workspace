#!/usr/bin/env python3
"""OIH clean-up 2026-11-28 (SATURDAY-LIST item 16): three small public-site fixes, server only.
Base: live d145b45b57e69136 (visibility add-on 2). Independent of every earlier add-on (no shared lines), and of the
B5b owner-documents add-on (_checks/patch_b5b_owner_docs.py, being built in parallel): either can go first.

Usage (the worker.js path is required on purpose, so worker.js is never patched by accident):
  python3 _checks/patch_oih_cleanup_2026_11_28.py <worker.js>            apply (idempotent)
  python3 _checks/patch_oih_cleanup_2026_11_28.py <worker.js> --check    exit 0 applied, 1 absent, 2 partial/stale
  python3 _checks/patch_oih_cleanup_2026_11_28.py <worker.js> --remove   restore the original bytes
Smoke: _checks/smoke_cleanup_1128.cjs (wired from smoke.cjs; SKIPs when this add-on is not applied).

What it changes:
  5. /services, Renovation card details: "how to sequence work for the best return" (a promise of a result) ->
     the order of the work, plus "no renovation is guaranteed to pay for itself at resale".
  6. Kitchen renovation page, step "Budget a 10-15% contingency" -> 10-20%, the range the renovation hub, the
     financing page, the mistakes page (twice) and the hub FAQ already give. One figure everywhere.
  7. Soft-404. Every address no route claimed used to fall through to the HAI chat page with status 200, so search
     engines saw junk addresses as copies of /hai. The catch-all at the end of handleRequest now calls
     oihFallbackResponse():
       /hai and /hai/ (HAI's only real address, in the sitemap and the nav)  -> the HAI chat page, 200, as before;
       other methods than GET/HEAD (webhooks, form posts to a wrong path)     -> unchanged (HAI page, 200);
       HEAD on the GET-only routes (/, /about, /narges, /downloads/, /watch/,
         /media/, /buyer-guide.pdf), which never reached their handler        -> unchanged (HAI page, 200);
       GET/HEAD /api/<unknown>                                                -> JSON {"error":"not_found"}, 404;
       GET/HEAD <path>/ with a trailing slash                                 -> 301 to the same path without it
                                                                                 (then the real page, or a 404);
       any other GET/HEAD                                                     -> renderNotFoundPage(): OIH chrome
                                                                                 (same header and footer as every
                                                                                 page), noindex, 404, no script.
     Every explicit route and redirect runs before the catch-all and is untouched (/listings/* 302s, /blog/* 404s,
     /resources/*, the WordPress date-permalink 301s, /go/*, the sitemap redirects, COMING_SOON_PAGES, ...).
"""
import sys

TAG = "OIH-CLEANUP-1128"

SERVICES_OLD = ("<p>We help you evaluate which projects are actually worth doing before you sell (and which ones aren't), "
                "realistic cost ranges, and how to sequence work for the best return.</p>")
SERVICES_NEW = ("<p>We help you weigh which projects make sense before you sell (and which may not), look at realistic cost "
                "ranges, and plan a sensible order for the work. No renovation is guaranteed to pay for itself at resale.</p>")

KITCHEN_OLD = '{ title: "Budget a 10–15% contingency", body: "Kitchens frequently reveal surprises'
KITCHEN_NEW = '{ title: "Budget a 10–20% contingency", body: "Kitchens frequently reveal surprises'

FALLBACK_OLD = ('    // BLOG-PAGES:END route-legacy\n'
                '    return new Response(renderChatPage(chrome), { headers: { "content-type": "text/html; charset=utf-8" } });\n'
                '}\n')
FALLBACK_NEW = ('    // BLOG-PAGES:END route-legacy\n'
                '// SOFT404:BEGIN fallback\n'
                '    // Unknown addresses get a real 404 (2026-11-28); /hai keeps the HAI page. See oihFallbackResponse().\n'
                '    return oihFallbackResponse(request, url, chrome);\n'
                '// SOFT404:END fallback\n'
                '}\n')

FUNCS_ANCHOR = "async function handleRequest(request, env, ctx) {\n"
FUNCS = r'''// SOFT404:BEGIN functions
// Unknown addresses (2026-11-28, _checks/patch_oih_cleanup_2026_11_28.py). Until then every path no route claimed fell
// through to the HAI chat page with status 200 (a soft 404). The catch-all at the end of handleRequest calls this.
const OIH_HEAD_KEEP_PATHS = ["/", "/about", "/about/", "/narges", "/narges/"];
function oihFallbackResponse(request, url, chrome) {
  const p = url.pathname;
  const m = request.method;
  const htmlHeaders = { "content-type": "text/html; charset=utf-8" };
  if (p === "/hai" || p === "/hai/") return new Response(renderChatPage(chrome), { headers: htmlHeaders });
  // Other methods, and HEAD on routes that only answer GET, keep the old answer so no webhook or monitor sees a new status.
  const headKeep = m === "HEAD" && (OIH_HEAD_KEEP_PATHS.indexOf(p) !== -1 || p === BUYER_GUIDE_PDF_PATH
    || p.startsWith("/downloads/") || p.startsWith("/watch/") || p.startsWith("/media/"));
  if ((m !== "GET" && m !== "HEAD") || headKeep) return new Response(renderChatPage(chrome), { headers: htmlHeaders });
  if (p.startsWith("/api/")) {
    return new Response(JSON.stringify({ error: "not_found" }), { status: 404, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  }
  if (p.length > 1 && p.endsWith("/")) {
    // Old WordPress-style addresses: /services/ -> /services. The target is this site's own origin plus a path.
    let bare = p;
    while (bare.length > 1 && bare.endsWith("/")) bare = bare.slice(0, -1);
    return new Response(null, { status: 301, headers: { location: url.origin + bare + url.search, "cache-control": "public, max-age=300" } });
  }
  return new Response(renderNotFoundPage(chrome), { status: 404, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

function renderNotFoundPage(chrome) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Page not found &mdash; ${SITE_NAME}</title>
<meta name="robots" content="noindex" />
${chrome.headExtra}
<style>
  * { box-sizing: border-box; }
  body { margin:0; background:#ffffff; font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color:#1d1d1f; }
  .nf-wrap { max-width:560px; margin:0 auto; padding:clamp(48px, 8vw, 96px) 24px 120px 24px; text-align:center; }
  .nf-eyebrow { color:#6e6e73; font-size:13px; font-weight:600; letter-spacing:0.08em; margin:0 0 14px 0; }
  .nf-wrap h1 { font-size:clamp(28px, 4vw, 36px); font-weight:600; letter-spacing:-0.01em; line-height:1.15; margin:0; }
  .nf-sub { color:#6e6e73; font-size:17px; line-height:1.6; margin:18px 0 0 0; }
  .nf-cta { display:flex; justify-content:center; gap:12px; margin-top:32px; flex-wrap:wrap; }
  .nf-btn { display:inline-block; border-radius:980px; padding:13px 28px; font-size:15px; font-weight:500; text-decoration:none; white-space:nowrap; }
  .nf-btn.primary { background:#1d1d1f; color:#ffffff; }
  .nf-btn.secondary { background:#ffffff; color:#1d1d1f; border:1px solid #1d1d1f; }
  .nf-more { color:#6e6e73; font-size:15px; line-height:1.8; margin:28px 0 0 0; }
  .nf-more a { color:#1d1d1f; text-decoration:underline; text-underline-offset:3px; }
</style>
</head>
<body>
${chrome.header}
<main class="nf-wrap">
  <p class="nf-eyebrow">PAGE NOT FOUND</p>
  <h1>We couldn&rsquo;t find that page</h1>
  <p class="nf-sub">The address may have changed, or the link may be mistyped.</p>
  <div class="nf-cta">
    <a class="nf-btn primary" href="/">Go to the homepage</a>
    <a class="nf-btn secondary" href="/search">Search Ottawa listings</a>
  </div>
  <p class="nf-more"><a href="/hai">Ask HAI</a> &middot; <a href="/blog">Blog</a> &middot; <a href="/faq">FAQ</a> &middot; <a href="/contact">Contact</a></p>
</main>
${chrome.footer}
</body>
</html>`;
}
// SOFT404:END functions

'''

# (id, item, what, old, new). For an insertion, new contains old; the status logic below allows for that.
UNITS = [
    ("services-return", "5", "/services renovation card: no 'best return' promise", SERVICES_OLD, SERVICES_NEW),
    ("kitchen-contingency", "6", "kitchen page contingency 10-15% -> 10-20%", KITCHEN_OLD, KITCHEN_NEW),
    ("soft404-functions", "7", "oihFallbackResponse + renderNotFoundPage before handleRequest", FUNCS_ANCHOR, FUNCS + FUNCS_ANCHOR),
    ("soft404-fallback", "7", "handleRequest catch-all calls oihFallbackResponse", FALLBACK_OLD, FALLBACK_NEW),
]


def unit_status(s, u):
    _, _, _, old, new = u
    n_old, n_new = s.count(old), s.count(new)
    if n_new == 1 and n_old == (1 if old in new else 0):
        return "applied"
    if n_new == 0 and n_old == 1:
        return "absent"
    return "stale"


def run(s, units, on):
    bad = [u[0] for u in units if unit_status(s, u) == "stale"]
    assert not bad, "refusing: these strings are not exactly once in either form: " + ", ".join(bad)
    for u in (units if on else list(reversed(units))):
        st = unit_status(s, u)
        if on and st == "absent":
            s = s.replace(u[3], u[4], 1)
        elif not on and st == "applied":
            s = s.replace(u[4], u[3], 1)
    after = [u[0] for u in units if unit_status(s, u) != ("applied" if on else "absent")]
    assert not after, "a swap disturbed another one: " + ", ".join(after)
    if on:
        assert s.count("// SOFT404:BEGIN") == 2 and s.count("// SOFT404:END") == 2, "marker count"
        assert "how to sequence work for the best return" not in s and "10–15%" not in s, "old copy left"
    return s


def overall(states):
    if all(x == "applied" for x in states):
        return "applied"
    if all(x == "absent" for x in states):
        return "absent"
    return "partial"


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    if len(args) != 1:
        print(__doc__)
        sys.exit(64)
    path = args[0]
    text = open(path, encoding="utf-8").read()
    if "--check" in flags:
        states = []
        print("unit                 item  status   what")
        for u in UNITS:
            st = unit_status(text, u)
            states.append(st)
            print(f"{u[0]:<20} {u[1]:<5} {st:<8} {u[2]}")
        st = overall(states)
        print(f"{TAG} {st}: {path}")
        sys.exit({"applied": 0, "absent": 1, "partial": 2}[st])
    on = "--remove" not in flags
    out = run(text, UNITS, on)  # every assert passes before anything is written
    if out == text:
        print(f"{TAG} {'apply' if on else 'remove'}: no change: {path}")
    else:
        open(path, "w", encoding="utf-8").write(out)
        print(f"{TAG} {'applied to' if on else 'removed from'} {path}")


if __name__ == "__main__":
    main()
