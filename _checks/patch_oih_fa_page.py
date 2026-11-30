#!/usr/bin/env python3
"""OIH /fa (2026-11-29): Narges's page in Persian at https://ottawaidealhomes.ca/fa, plus the Persian FAQ on /faq.

Copy: OIH/Marketing/AI-Visibility/persian-about-page-final.md and persian-faq-final.md (FINAL, approved by Rome
2026-11-29). The add-on reads two source files generated from them, so the copy is data, never hand-typed here:
  _checks/fa_page_source.html  the <main> of /fa (§2 H1, §3 intro, §4.1-4.4, §5 card, §6 English) + the head meta
  _checks/fa_faq_source.html   the FAQ entries, parsed with _checks/faq_import.py (FaqParser, route checks)

Base: live d145b45b; re-stacked and QA'd on live 1859c544 (2026-11-30; question text wrapped in a <span> so a
<bdi> inside it stays one flex item in the summary row). Independent of _checks/patch_b5b_owner_docs.py, patch_vow_listing_api_gate.py and
patch_oih_cleanup_2026_11_28.py (no shared lines); tested alone and on top of those three. The clean-up add-on's
catch-all (404 + trailing-slash 301) never sees /fa: the route below runs first.

Usage (the worker.js path is required on purpose, so worker.js is never patched by accident):
  python3 _checks/patch_oih_fa_page.py <worker.js>            apply (idempotent)
  python3 _checks/patch_oih_fa_page.py <worker.js> --check    exit 0 applied, 1 absent, 2 partial/stale
  python3 _checks/patch_oih_fa_page.py <worker.js> --remove   restore the original bytes
Smoke: _checks/smoke_fa.cjs (wired from smoke.cjs; SKIPs when this add-on is not applied).
If a source file changes after applying: --remove (it finds every block by its markers), then apply again.
Never re-run _checks/faq_import.py on a worker.js that has this add-on: it rewrites FAQ_CATEGORIES whole.

What it changes (every block between "FA-PAGE:BEGIN <name>" / "FA-PAGE:END <name>" markers):
  page            FA_PAGE (meta + the <main> HTML as a JSON string), renderFaPage(), the Persian FAQ helpers and
                  the /fa JSON-LD (ProfilePage + Person #narges + FAQPage, inLanguage "fa", no birthPlace), above
                  renderNargesPage. RTL page, OIH kit, Vazirmatn for Persian; header and footer are the shared chrome,
                  unchanged, wrapped in dir="ltr". One CTA: the plain consultation URL. No inline script.
  narges-hreflang /narges head: hreflang en -> /narges, fa -> /fa (the same pair /fa carries).
  route           GET/HEAD /fa -> the page; /fa/ -> 301 /fa. Right after the /narges route.
  sitemap         SITEMAP_STATIC_PATHS gets "/fa".
  faq-languages   /faq "What languages do you speak?": answer replaced by entry 1's English answer (question kept).
  faq-en          /faq: five new English entries (2, 3, 5, 6, 7), after the languages entry.
  faq-fa          /faq: the about category gets fa: [...] (entries 1-10, ids fa-1..fa-10).
  faq-render      renderFAQPage: Persian sub-block (lang="fa" dir="rtl") under the about section, Vazirmatn, and
                  the Persian entries in the FAQPage JSON-LD as Question items with inLanguage "fa".
  faq-count-sub, faq-count-desc   "156" -> the new English count in the /faq hero line and meta description.
"""
import html as htmllib
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import faq_import as FI  # noqa: E402  (the importer's parser, link conversion and route checks)

TAG = "OIH-FA-PAGE"
PAGE_SRC = HERE / "fa_page_source.html"
FAQ_SRC = HERE / "fa_faq_source.html"
CONSULT = "https://calendly.com/ottawaidealhomes/consultation"
# External links the Persian copy may carry (anything else aborts).
EXTERNAL_OK = {CONSULT, "https://www.instagram.com/ottawaidealhomes/", "https://www.youtube.com/@ottawaidealhomes"}
LIVE_LANG_Q = "What languages do you speak?"
LIVE_LANG_A = '        a: "We work with clients in English and Farsi (Persian). We also host First-Time Home Buyer seminars in both languages.",\n'
FAQ_SKIP_ON_PAGE = ["fa-9"]  # Ideal Buyer Program: /faq only; the /fa copy (§8) carries no incentive or program offer
OLD_COUNT = 156


def js_marks(name):
    return "// FA-PAGE:BEGIN %s\n" % name, "// FA-PAGE:END %s\n" % name


def html_marks(name):
    return "<!-- FA-PAGE:BEGIN %s -->\n" % name, "<!-- FA-PAGE:END %s -->\n" % name


def no_template_breakers(label, s):
    for bad in ("`", "${"):
        if bad in s:
            raise SystemExit("%s: forbidden sequence %r (worker.js template literals)" % (label, bad))


# ---------------------------------------------------------------------------------------------- sources
def load_faq():
    FI.HREFS.clear()
    p = FI.FaqParser()
    p.feed(FAQ_SRC.read_text(encoding="utf-8"))
    cats = {c["id"]: c for c in p.cats}
    assert set(cats) == {"about-en-replace", "about-en-add", "about-fa"}, sorted(cats)
    rep = cats["about-en-replace"]["items"]
    assert len(rep) == 1 and rep[0]["q"] == LIVE_LANG_Q, "about-en-replace must hold the one languages answer"
    en_add, fa = cats["about-en-add"]["items"], cats["about-fa"]["items"]
    ids = [it["id"] for it in en_add + fa]
    assert all(ids) and len(set(ids)) == len(ids), "every entry needs a unique id"
    assert [it["id"] for it in fa] == ["fa-%d" % n for n in range(1, 11)], "Persian entries fa-1..fa-10, in order"
    for it in rep + en_add + fa:
        assert it["q"] and it["a"], it
        no_template_breakers("FAQ " + it["id"], it["q"] + it["a"])
    return {"replace": rep[0], "en": en_add, "fa": fa, "fa_title": cats["about-fa"]["title"], "hrefs": [conv for _orig, conv in FI.HREFS]}


def load_page():
    raw = PAGE_SRC.read_text(encoding="utf-8")
    assert raw.startswith("<!--") and "-->\n" in raw, "page source must start with its comment"
    comment, main = raw.split("-->\n", 1)

    def meta(prefix):
        hits = [ln.strip()[len(prefix):].strip() for ln in comment.split("\n") if ln.strip().startswith(prefix)]
        assert len(hits) == 1, prefix
        return htmllib.unescape(hits[0])
    m = {"title": meta("Meta (§1): title |"), "description": meta("description |"), "ogTitle": meta("og:title |")}
    assert main.count("{{FAQ_ITEMS}}") == 1, "one {{FAQ_ITEMS}} slot"
    assert "<script" not in main.lower() and "<style" not in main.lower(), "no script or style in the page source"
    no_template_breakers("page source", main + json.dumps(m, ensure_ascii=False))
    btns = re.findall(r'<a class="fa-btn" href="([^"]+)"', main)
    assert btns == [CONSULT] and main.count("fa-btn") == 1, "exactly one CTA button, to the plain consultation URL"
    assert len(m["description"]) <= 155, "meta description over 155 characters"
    return m, main


def check_links(hrefs, src):
    bad = []
    for h in hrefs:
        if h.startswith(("tel:", "mailto:")):
            continue
        if h.startswith("/"):
            path, _, frag = h.partition("#")
            if not (FI.route_exists(path, src) or path == "/fa"):
                bad.append(h + " (no route)")
            if frag and ('id="%s"' % frag) not in src:
                bad.append(h + " (no element with that id)")
        elif h not in EXTERNAL_OK:
            bad.append(h + " (external link not on the allowed list)")
    if bad:
        raise SystemExit("unresolved links in the Persian copy: %s" % bad)


# ---------------------------------------------------------------------------------------------- blocks
def js_item(it, with_id):
    lines = ["      {"]
    if with_id:
        lines.append("        id: %s," % json.dumps(it["id"]))
    lines += ["        q: %s," % json.dumps(it["q"], ensure_ascii=False), "        a: %s," % json.dumps(it["a"], ensure_ascii=False), "      },"]
    return "\n".join(lines) + "\n"


PAGE_JS = r'''// /fa (2026-11-29, _checks/patch_oih_fa_page.py): Narges's page in Persian, hreflang pair with /narges. Copy from
// OIH/Marketing/AI-Visibility/persian-about-page-final.md via _checks/fa_page_source.html (FINAL, Rome). The <main>
// is one JSON string, so no copy ever sits inside a template literal; the page has no inline script. NRGTech is
// not mentioned (bios rule). The Persian FAQ entries come from FAQ_CATEGORIES ("about".fa), the same ones /faq shows.
const FA_PAGE = {
  path: "/fa",
  title: __TITLE__,
  description: __DESCRIPTION__,
  ogTitle: __OGTITLE__,
  // /faq's Persian sub-block heading
  faqTitle: __FAQTITLE__,
  // Entries /faq shows but /fa leaves out: the copy (§8) keeps every incentive, gift or program offer off this page.
  faqSkip: __FAQSKIP__,
  areas: ["Kanata", "Barrhaven", "Orléans", "Nepean", "Centretown", "Stittsville", "Riverside South", "Gloucester", "Manotick", "Greely", "Carp"],
  mainHtml: __MAIN__,
};
const FA_PAGE_HREFLANG_HTML = `<link rel="alternate" hreflang="en" href="${SITE_URL}/narges" />
<link rel="alternate" hreflang="fa" href="${SITE_URL}${FA_PAGE.path}" />`;
const FA_FONT_LINKS = `<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Vazirmatn:wght@400;500;600;700&display=swap" />`;

function faFaqEntries() {
  const about = FAQ_CATEGORIES.find((c) => c.id === "about");
  return about && Array.isArray(about.fa) ? about.fa : [];
}
function faPlain(s) {
  return String(s).replace(/<[^>]+>/g, "").split("&lt;").join("<").split("&gt;").join(">").split("&quot;").join('"').split("&amp;").join("&");
}
function faQuestionLd(item) {
  return { "@type": "Question", name: faPlain(item.q), inLanguage: "fa", acceptedAnswer: { "@type": "Answer", text: faPlain(item.a), inLanguage: "fa" } };
}
// /faq: the Persian entries of a category, as an RTL sub-block under its English list.
function faFaqBlock(c) {
  if (!c || !Array.isArray(c.fa) || !c.fa.length) return "";
  return `
      <div class="faq-fa" id="${c.id}-fa" lang="fa" dir="rtl">
        <h3 class="faq-fa-title">${FA_PAGE.faqTitle}</h3>
        <div class="faq-list">
        ${c.fa.map((item) => `<details class="faq-item" id="${item.id}">
          <summary><span>${item.q}</span><span class="faq-arrow"></span></summary>
          <div class="faq-body"><p>${item.a}</p></div>
        </details>`).join("\n        ")}
        </div>
      </div>`;
}
const FA_FAQ_PAGE_CSS = `
  .faq-fa { margin-top:40px; font-family: Inter, Vazirmatn, -apple-system, BlinkMacSystemFont, "Segoe UI", Tahoma, sans-serif; }
  .faq-fa-title { font-size:18px; font-weight:700; line-height:1.6; margin:0 0 14px 0; }
  .faq-fa .faq-item summary { font-size:16px; line-height:1.8; }
  .faq-fa .faq-body p { font-size:15.5px; line-height:2; }
  .faq-fa bdi { unicode-bidi:isolate; }`;

function faPageJsonLd(items) {
  const person = {
    "@type": "Person",
    "@id": `${SITE_URL}/#narges`,
    name: "Narges Shahsavarani",
    alternateName: VIS_FACTS.personAlternateName,
    jobTitle: VIS_IS_REALTOR ? ["REALTOR®", VIS_FACTS.personJobTitle] : [VIS_FACTS.personJobTitle],
    worksFor: { "@id": `${SITE_URL}/#brokerage` },
    address: VIS_ADDRESS,
    alumniOf: { "@type": "CollegeOrUniversity", name: "Carleton University" },
    knowsLanguage: ["en", "fa"],
    areaServed: [{ "@type": "City", name: "Ottawa" }].concat(FA_PAGE.areas.map((name) => ({ "@type": "Place", name }))),
    telephone: "+1-613-263-4943",
    email: "narges@ottawaidealhomes.ca",
    url: `${SITE_URL}/narges`,
    image: VIS_FACTS.portraitSquare,
    sameAs: VIS_SAME_AS,
  };
  const graph = [
    { "@type": "ProfilePage", "@id": `${SITE_URL}${FA_PAGE.path}#profile`, url: `${SITE_URL}${FA_PAGE.path}`, name: FA_PAGE.title, inLanguage: "fa", mainEntity: { "@id": `${SITE_URL}/#narges` } },
    person,
  ];
  if (items.length) graph.push({ "@type": "FAQPage", "@id": `${SITE_URL}${FA_PAGE.path}#faq`, url: `${SITE_URL}${FA_PAGE.path}`, inLanguage: "fa", mainEntity: items.map(faQuestionLd) });
  return visJsonLdScript({ "@context": "https://schema.org", "@graph": graph });
}

function renderFaPage(chrome) {
  const items = faFaqEntries().filter((it) => FA_PAGE.faqSkip.indexOf(it.id) === -1);
  const faqItems = items.map((it) => `    <details class="fa-q">
      <summary><span>${it.q}</span><span class="fa-arrow" aria-hidden="true"></span></summary>
      <div class="fa-a"><p>${it.a}</p></div>
    </details>`).join("\n");
  let main = FA_PAGE.mainHtml.split("{{FAQ_ITEMS}}").join(faqItems);
  // REALTOR® only while creaMember is "yes" (as on /narges); otherwise her registered title.
  if (!VIS_IS_REALTOR) main = main.split("REALTOR®").join(VIS_FACTS.personJobTitle);
  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(FA_PAGE.title)}</title>
<meta name="description" content="${escapeHtml(FA_PAGE.description)}" />
${ogTags({ title: FA_PAGE.ogTitle, description: FA_PAGE.description, path: FA_PAGE.path, image: VIS_FACTS.portraitCard, imageWidth: 1200, imageHeight: 630 })}
<meta property="og:locale" content="fa_IR" />
<meta property="og:locale:alternate" content="en_CA" />
${FA_PAGE_HREFLANG_HTML}
${faPageJsonLd(items)}
${chrome.headExtra}
${FA_FONT_LINKS}
<style>
  * { box-sizing: border-box; }
  body { margin:0; background:#ffffff; color:#1d1d1f; font-family: Inter, Vazirmatn, -apple-system, BlinkMacSystemFont, "Segoe UI", Tahoma, sans-serif; }
  #oih-lc-widget, #oih-rlp-badge { direction:ltr; }
  .fa-wrap { max-width:760px; margin:0 auto; padding:clamp(32px,6vw,64px) 24px clamp(72px,10vw,112px) 24px; overflow-wrap:break-word; font-family: Inter, Vazirmatn, -apple-system, BlinkMacSystemFont, "Segoe UI", Tahoma, sans-serif; }
  .fa-wrap bdi { unicode-bidi:isolate; }
  .fa-wrap a bdi { overflow-wrap:anywhere; }
  .fa-wrap a[href^="tel:"] bdi, .fa-nw { white-space:nowrap; }
  .fa-hero { text-align:center; }
  .fa-portrait { display:block; width:128px; height:128px; border-radius:50%; object-fit:cover; margin:0 auto 24px auto; background:#f5f5f7; }
  .fa-hero h1 { font-size:clamp(26px,5.2vw,38px); font-weight:700; line-height:1.5; letter-spacing:0; margin:0 0 26px 0; }
  .fa-lead { font-size:18px; line-height:2; color:#3a3a3c; margin:0 0 18px 0; text-align:start; }
  .fa-sec { padding-top:clamp(36px,6vw,52px); margin-top:clamp(36px,6vw,52px); border-top:1px solid #ebebed; }
  .fa-eyebrow { color:#6e6e73; font-size:14px; font-weight:600; margin:0 0 8px 0; }
  .fa-sec h2 { font-size:clamp(21px,4vw,27px); font-weight:700; line-height:1.55; letter-spacing:0; margin:0 0 18px 0; }
  .fa-sec p, .fa-list li { font-size:17px; line-height:2; color:#3a3a3c; margin:0 0 16px 0; }
  .fa-list { margin:0 0 18px 0; padding:0; padding-inline-start:22px; }
  .fa-list li { margin-bottom:10px; }
  .fa-list strong, .fa-note strong { color:#1d1d1f; font-weight:600; }
  .fa-sec p.fa-note { background:#f5f5f7; border-radius:16px; padding:18px 20px; margin-top:8px; }
  .fa-sec p.fa-cta { margin:28px 0; }
  .fa-btn { display:inline-block; background:#1d1d1f; color:#ffffff; border-radius:980px; padding:14px 30px; font-size:16px; font-weight:600; line-height:1.6; text-decoration:none; }
  .fa-wrap a:not(.fa-btn) { color:#1d1d1f; text-decoration:underline; text-underline-offset:3px; }
  .fa-wrap a:focus-visible, .fa-q summary:focus-visible { outline:2px solid #1d1d1f; outline-offset:3px; border-radius:6px; }
  .fa-faq .fa-q { border-bottom:1px solid #ebebed; padding:16px 0; }
  .fa-faq .fa-q:first-child { border-top:1px solid #ebebed; }
  .fa-q summary { display:flex; align-items:center; justify-content:space-between; gap:16px; cursor:pointer; list-style:none; font-size:16.5px; font-weight:600; line-height:1.8; color:#1d1d1f; }
  .fa-q summary::-webkit-details-marker { display:none; }
  .fa-q summary::marker { content:""; }
  .fa-arrow { display:inline-block; width:9px; height:9px; border-left:1.5px solid #6e6e73; border-bottom:1.5px solid #6e6e73; transform:rotate(-45deg); transition:transform .2s ease; flex-shrink:0; }
  .fa-q[open] .fa-arrow { transform:rotate(135deg); }
  .fa-sec .fa-a p { margin:10px 0 0 0; font-size:16px; }
  .fa-card { margin-top:clamp(36px,6vw,52px); background:#f5f5f7; border-radius:20px; padding:28px 22px; text-align:center; }
  .fa-card-name { font-size:19px; font-weight:700; color:#1d1d1f; margin:0 0 6px 0; }
  .fa-card-line { font-size:14.5px; line-height:1.6; color:#6e6e73; margin:0 0 2px 0; }
  .fa-card-list { list-style:none; padding:0; margin:18px 0; }
  .fa-card-list li { font-size:15.5px; line-height:1.9; color:#3a3a3c; }
  .fa-card-disc { font-size:12.5px; line-height:1.6; color:#6e6e73; margin:0; }
  .fa-en { margin-top:clamp(36px,6vw,52px); padding-top:32px; border-top:1px solid #ebebed; text-align:left; font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
  .fa-en h2 { font-size:19px; font-weight:600; letter-spacing:-0.01em; margin:0 0 12px 0; }
  .fa-en p { font-size:15px; line-height:1.7; color:#3a3a3c; margin:0; }
</style>
</head>
<body>
<div class="fa-chrome" dir="ltr" lang="en">
${chrome.header}
</div>
<main class="fa-wrap" id="main">
${main}</main>
<div class="fa-chrome" dir="ltr" lang="en">
${chrome.footer}
</div>
</body>
</html>`;
}
'''

ROUTE_JS = '''    // /fa, Narges's page in Persian (2026-11-29). Explicit, so the catch-all (404 / trailing-slash 301) never sees it.
    if ((request.method === "GET" || request.method === "HEAD") && url.pathname === FA_PAGE.path) {
      return new Response(renderFaPage(chrome), { headers: { "content-type": "text/html; charset=utf-8" } });
    }
    if ((request.method === "GET" || request.method === "HEAD") && url.pathname === FA_PAGE.path + "/") {
      return new Response(null, { status: 301, headers: { location: url.origin + FA_PAGE.path + url.search, "cache-control": "public, max-age=300" } });
    }
'''

A_NARGES_FN = "function renderNargesPage(chrome) {\n"
A_NARGES_HEAD = "${VIS_PROFILE_PAGE_JSONLD}\n<!-- VIS-AB:END narges-head -->\n"
A_ROUTE = ('    if (request.method === "GET" && (url.pathname === "/narges" || url.pathname === "/narges/")) {\n'
           '      return new Response(renderNargesPage(chrome), { headers: { "content-type": "text/html; charset=utf-8" } });\n'
           '    }\n')
A_SITEMAP = '"/buyers", "/buyers/terms", "/buyer-guide",\n];\n'
A_STARTED = '      {\n        q: "How do I get started with Ottawa Ideal Homes?",\n'
A_SEMINAR = ('        a: "Yes. We run free First-Time Home Buyer seminars in English and Farsi, often with a mortgage specialist and a real '
             'estate lawyer. Follow us on Instagram or contact us to reserve a spot at the next one.",\n      },\n    ],\n')
# renderFAQPage: end of each section's English list (inside its template literal), the end of the c.items.map() that
# builds the FAQPage mainEntity, and the FAQPage script tag in the head.
A_FAQ_SEC = '    </section>`\n  ).join("\\n\\n");\n\n  const faqJsonLd = JSON.stringify({\n'
A_FAQ_LD = ('        acceptedAnswer: { "@type": "Answer", text: item.a.replace(/<[^>]+>/g, "").replace(/&reg;/g, "®").replace(/&mdash;/g, "—") },\n'
            '      }))\n')
A_FAQ_HEAD = "<script type=\"application/ld+json\">${faqJsonLd}</script>\n"
SUB_OLD = '<p class="sub">Straight answers to %d of the questions' % OLD_COUNT
DESC_OLD = 'description: "Answers to %d common questions' % OLD_COUNT


def build_units(src):
    faq = load_faq()
    meta, main = load_page()
    page_hrefs = re.findall(r'href="([^"]+)"', main)
    new_count = OLD_COUNT + len(faq["en"])
    page = (PAGE_JS
            .replace("__TITLE__", json.dumps(meta["title"], ensure_ascii=False))
            .replace("__DESCRIPTION__", json.dumps(meta["description"], ensure_ascii=False))
            .replace("__OGTITLE__", json.dumps(meta["ogTitle"], ensure_ascii=False))
            .replace("__FAQTITLE__", json.dumps(faq["fa_title"], ensure_ascii=False))
            .replace("__FAQSKIP__", json.dumps(FAQ_SKIP_ON_PAGE))
            .replace("__MAIN__", json.dumps(main, ensure_ascii=False)))
    lang_new = "        a: %s,\n" % json.dumps(faq["replace"]["a"], ensure_ascii=False)
    en_items = "".join(js_item(it, False) for it in faq["en"])
    fa_items = "    fa: [\n" + "".join(js_item(it, True) for it in faq["fa"]) + "    ],\n"
    # (name, marks, kind, anchor, body): kind before|after = insert next to the anchor; replace = the block replaces it.
    units = [
        ("page", js_marks, "before", A_NARGES_FN, page),
        ("narges-hreflang", html_marks, "after", A_NARGES_HEAD, "${FA_PAGE_HREFLANG_HTML}\n"),
        ("route", js_marks, "after", A_ROUTE, ROUTE_JS),
        ("sitemap", js_marks, "after", A_SITEMAP, 'SITEMAP_STATIC_PATHS.push("/fa");\n'),
        ("faq-languages", js_marks, "replace", LIVE_LANG_A, lang_new),
        ("faq-en", js_marks, "before", A_STARTED, en_items),
        ("faq-fa", js_marks, "after", A_SEMINAR, fa_items),
        ("faq-render", html_marks, "before", A_FAQ_SEC, "        ${faFaqBlock(c)}\n"),
        ("faq-ld", js_marks, "after", A_FAQ_LD, "    ).concat(FAQ_CATEGORIES.flatMap((c) => (Array.isArray(c.fa) ? c.fa : []).map(faQuestionLd))\n"),
        ("faq-head", html_marks, "before", A_FAQ_HEAD, "${FA_FONT_LINKS}\n<style>${FA_FAQ_PAGE_CSS}\n</style>\n"),
    ]
    inline = [
        ("faq-count-sub", SUB_OLD, '<p class="sub">Straight answers to %d of the questions' % new_count, r'<p class="sub">Straight answers to \d+ of the questions'),
        ("faq-count-desc", DESC_OLD, 'description: "Answers to %d common questions' % new_count, r'description: "Answers to \d+ common questions'),
    ]
    return units, inline, faq["hrefs"] + page_hrefs


def unit_texts(u):
    name, marks, kind, anchor, body = u
    b, e = marks(name)
    block = b + body + e
    if kind == "before":
        return anchor, block + anchor, block
    if kind == "after":
        return anchor, anchor + block, block
    return anchor, block, block


def block_re(u):
    name, marks = u[0], u[1]
    b, e = marks(name)
    return re.compile(re.escape(b) + r".*?" + re.escape(e), re.S)


def unit_status(s, u):
    old, new, _ = unit_texts(u)
    marked = len(block_re(u).findall(s))
    if marked == 1 and s.count(new) == 1:
        return "applied"
    if marked == 1:
        return "changed"  # markers in place but the content differs from the sources: --remove, then apply
    if marked == 0 and s.count(old) == 1:
        return "absent"
    return "stale"


def inline_status(s, u):
    _, old, new, _ = u
    if s.count(new) == 1 and s.count(old) == 0:
        return "applied"
    if s.count(old) == 1 and s.count(new) == 0:
        return "absent"
    return "changed" if s.count(old) == 0 and len(re.findall(u[3], s)) == 1 else "stale"


def apply(s, units, inline):
    st = [unit_status(s, u) for u in units] + [inline_status(s, u) for u in inline]
    bad = [n for n, x in zip([u[0] for u in units + inline], st) if x in ("stale", "changed")]
    if bad:
        raise SystemExit("refusing to apply: %s (stale = anchor not exactly once; changed = applied from other sources: run --remove first)" % ", ".join(bad))
    for u in units:
        if unit_status(s, u) == "absent":
            old, new, _ = unit_texts(u)
            s = s.replace(old, new, 1)
    for u in inline:
        if inline_status(s, u) == "absent":
            s = s.replace(u[1], u[2], 1)
    after = [u[0] for u in units if unit_status(s, u) != "applied"] + [u[0] for u in inline if inline_status(s, u) != "applied"]
    assert not after, "a swap disturbed another one: " + ", ".join(after)
    assert s.count("FA-PAGE:BEGIN") == len(units) and s.count("FA-PAGE:END") == len(units), "marker count"
    return s


def remove(s, units, inline):
    # By markers, so a block applied from older sources still comes out byte-exact.
    for u in reversed(units):
        rx = block_re(u)
        n = len(rx.findall(s))
        if n == 0:
            continue
        assert n == 1, u[0] + ": markers found more than once"
        old, _, _ = unit_texts(u)
        kind = u[2]
        s = rx.sub(lambda m: (old if kind == "replace" else ""), s, count=1)
    for name, old, new, rx in inline:
        if s.count(old) == 0:
            hits = re.findall(rx, s)
            assert len(hits) == 1, name + ": cannot find the count to restore"
            s = s.replace(hits[0], old, 1)
    assert "FA-PAGE:" not in s, "markers left after remove"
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
    units, inline, hrefs = build_units(text)
    if "--check" in flags:
        states = []
        print("unit              status    anchor")
        for u in units:
            st = unit_status(text, u); states.append(st)
            print("%-17s %-9s %s" % (u[0], st, u[2]))
        for u in inline:
            st = inline_status(text, u); states.append(st)
            print("%-17s %-9s inline" % (u[0], st))
        st = overall(states)
        print("%s %s: %s" % (TAG, st, path))
        sys.exit({"applied": 0, "absent": 1, "partial": 2}[st])
    if "--remove" in flags:
        out = remove(text, units, inline)
    else:
        out = apply(text, units, inline)
        check_links(hrefs, out)
    if out == text:
        print("%s %s: no change: %s" % (TAG, "remove" if "--remove" in flags else "apply", path))
    else:
        open(path, "w", encoding="utf-8").write(out)
        print("%s %s %s" % (TAG, "removed from" if "--remove" in flags else "applied to", path))


if __name__ == "__main__":
    main()
