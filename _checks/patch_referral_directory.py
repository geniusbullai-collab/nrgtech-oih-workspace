#!/usr/bin/env python3
"""OIH: Ottawa Referral Directory in the Resource Hub (Roozbeh, 2026-12-24).

Adds /resources/referral-directory from the design Roozbeh supplied (OIH/Resource-Hub/Referral-Directory/
source-artifact.html): same words, contacts, links and light brand look, inside the shared site header/footer with the
Resource Hub topic switcher on top. The entry in RESOURCE_TOPICS puts the "Referral Directory" pill on every hub page and
the address in the sitemap. The contacts are data (REFERRAL_DIRECTORY), so adding or removing one is a one-line edit.
The photo stays on the WordPress media library, as in the supplied design.

Usage:
  python3 _checks/patch_referral_directory.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_referral_directory.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_referral_directory.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
"""
import sys, os

HUNKS = []

TOPIC_ANCHOR = '''what actually adds resale value in Ottawa.", ready: true },
};
'''
HUNKS.append(("topic", TOPIC_ANCHOR, TOPIC_ANCHOR.replace("};\n", '''  "referral-directory": { label: "Referral Directory", seoTitle: "Ottawa Referral Directory", seoDescription: "Buying, selling or settling into a home in Ottawa? Find the right kind of help for each step, from mortgage professionals, lawyers and inspectors to trades and listing photographers.", ready: true }, // REFERRAL-DIR
};
''')))

FN = "function renderResourceHubPage(chrome, slug, extra = {}) {\n"
PAGE = r'''// REFERRAL-DIR:BEGIN page (2026-12-24): /resources/referral-directory. A light page (not the dark hub template), from
// the design in OIH/Resource-Hub/Referral-Directory/. To add a contact, add a line to that card's `contacts`:
// { name, role, url } for a business website, or { name, role } for "Ask Narges for an introduction".
// A card's `link` is its bottom link; `ask: true` makes that "Ask Narges" (contact page).
const REFERRAL_DIRECTORY = [
  { id: "plan", title: "Buying & closing", sub: "Build your team before offer day.", cards: [
    { title: "Mortgage professionals", body: "Compare financing options and ask about pre-approval, penalties and timelines.", contacts: [
      { name: "Maziar Hedayati", role: "Mortgage professional · Maziar Mortgages", url: "https://maziarmortgages.ca/about" },
      { name: "York Polk", role: "Mortgage professional · Mortgage Alliance", url: "https://www.mortgagealliance.com/en/mortgage-broker/YorkPolk1/" },
    ], link: { label: "Check FSRA’s mortgage resources", url: "https://www.fsrao.ca/consumers/mortgage-brokering/working-mortgage-professional" } },
    { title: "Real estate lawyers", body: "Ask about closing timelines, condo document reviews and what the quote covers.", contacts: [
      { name: "Martin Robertson", role: "Real estate lawyer · Sicotte Guilbault", url: "https://www.sicotte.ca/about/martin-robertson" },
      { name: "Michael Nehme", role: "Real estate lawyer · Kelly Santini LLP", url: "https://kellysantini.com/team/michael-nehme/" },
    ], link: { label: "Open the Law Society directory", url: "https://lsodirectory.lso.ca/en-US/" } },
    { title: "Home inspectors", body: "Ask what the inspection covers, how soon you’ll get the report and what it costs.", contacts: [
      { name: "Mike Holmes Inspections", role: "Ottawa home inspection team", url: "https://mikeholmesinspections.com/home-inspection-in-ottawa/" },
    ], link: { label: "Browse Ottawa inspectors", url: "https://www.oahi.com/ontario-home-inspection/eastern/ottawa/" } },
    { title: "Home insurance", body: "Compare coverage before closing and check any lender or condo requirements.", ask: true },
  ] },
  { id: "move", title: "Moving & getting settled", sub: "Sort out the details for move-in day.", cards: [
    { title: "Movers", body: "Compare written estimates and ask about stairs, packing, insurance and condo elevator bookings.", ask: true },
    { title: "Cleaning services", body: "Book a move-in or move-out clean and confirm what’s included, from appliances to windows.", ask: true },
    { title: "New to Ottawa", body: "Get oriented before you move. Explore the Ottawa Ideal Homes guide for newcomers.", link: { label: "Read the newcomer guide", url: "/resources/newcomers" } },
  ] },
  { id: "maintain", title: "Repairs & maintenance", sub: "Find the right help when something needs fixing.", cards: [
    { title: "Electricians", body: "Verify the contractor’s Ontario licence before hiring for electrical work.", link: { label: "Find or verify a contractor through ESA", url: "https://esasafe.com/contact/#find-or-verify-a-license-electrical-contractor" } },
    { title: "Plumbers", body: "For leaks and fixture replacements, ask about call-out charges and when someone can be there.", ask: true },
    { title: "Heating & cooling", body: "Confirm the technician services your equipment and ask what the estimate includes.", ask: true },
    { title: "Contractors & painters", body: "Get a written scope and ask how changes, cleanup and warranties are handled.", contacts: [
      { name: "Adam Cimermanis", role: "Painting and contractor contact" },
    ] },
  ] },
  { id: "sell", title: "Preparing to sell", sub: "Get the property ready for photos and showings.", cards: [
    { title: "Staging & design", body: "Get help deciding what to move, keep or bring in before photography.", ask: true },
    { title: "Real estate photography", body: "Ask about turnaround, usage rights and whether floor plans or video are included.", contacts: [
      { name: "Shannon Duncan", role: "Listing photography · Level Up Photography", url: "https://www.levelupphotography.ca/re" },
      { name: "Jeffrey Meyer", role: "Interiors and architectural photography · Jeffrey Meyer Photography", url: "https://www.jeffreymeyerphotography.ca/ottawa-interior-design-photographer/" },
    ] },
    { title: "Decluttering & organizing", body: "Create a simple plan for what to pack, donate or put into storage.", ask: true },
  ] },
];

function renderReferralDirectoryPage(chrome, slug, dropdownLinks) {
  const topic = RESOURCE_TOPICS[slug];
  const photo = `${WP_ORIGIN}/wp-content/uploads/2026/12/narges-shahsavarani-client-consultation.jpg?w=1024`;
  const anchor = (cls, url, label, aria) => `<a class="${cls}" href="${escapeHtml(url)}"${aria ? ` aria-label="${escapeHtml(aria)}"` : ""}${url.startsWith("http") ? ' target="_blank" rel="noopener"' : ""}>${escapeHtml(label)}</a>`;
  const contactHtml = (c) => `<div role="listitem" class="rd-contact">
              <strong>${escapeHtml(c.name)}</strong>
              <span>${escapeHtml(c.role)}</span>
              ${c.url ? anchor("rd-link rd-link-sm", c.url, "Business website", `Visit business website for ${c.name}`) : anchor("rd-link rd-link-sm", "/contact", "Ask Narges for an introduction", `Ask Narges about ${c.name}`)}
            </div>`;
  const cardHtml = (c) => `<article class="rd-card">
          <h3>${escapeHtml(c.title)}</h3>
          <p>${escapeHtml(c.body)}</p>
          ${c.contacts ? `<div role="list" aria-label="${escapeHtml(c.title)} contacts" class="rd-providers">
            ${c.contacts.map(contactHtml).join("\n            ")}
          </div>` : ""}
          ${c.ask ? anchor("rd-link rd-card-link", "/contact", "Ask Narges", `Ask Narges about ${c.title.toLowerCase()}`) : c.link ? anchor("rd-link rd-card-link", c.link.url, c.link.label) : ""}
        </article>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(topic.seoTitle)} &mdash; ${SITE_NAME}</title>
${ogTags({ title: `${topic.seoTitle} — ${SITE_NAME}`, description: topic.seoDescription, path: `/resources/${slug}` })}
${chrome.headExtra}
<style>
  * { box-sizing:border-box; }
  html { scroll-behavior:smooth; }
  @media (prefers-reduced-motion: reduce) { html { scroll-behavior:auto; } }
  body { margin:0; background:#ffffff; color:#1d1d1f; font-family:Inter, "Helvetica Neue", Arial, sans-serif; }
  /* Same one-row topic switcher as the dark hub pages, in this page's light colours. */
  .rh-switcher { position:sticky; top:0; z-index:500; background:rgba(255,255,255,0.96); backdrop-filter:blur(10px); border-bottom:1px solid #d2d2d7; padding:13px 24px; }
  .rh-switcher-panel { position:relative; max-width:1120px; margin:0 auto; display:flex; flex-wrap:nowrap; align-items:center; gap:8px; overflow-x:auto; -webkit-overflow-scrolling:touch; scrollbar-width:none; }
  .rh-switcher-panel::-webkit-scrollbar { display:none; }
  .rh-switcher-panel a { flex:0 0 auto; border:1px solid #d2d2d7; border-radius:980px; padding:7px 16px; font-size:13px; text-decoration:none; color:#1d1d1f; white-space:nowrap; line-height:1.4; }
  .rh-switcher-panel a:hover { background:#f5f5f7; }
  .rh-switcher-panel a.active { background:#1d1d1f; border-color:#1d1d1f; color:#ffffff; font-weight:600; }

  .oih-rd { background:#ffffff; color:#1d1d1f; font-size:17px; line-height:1.5; }
  .oih-rd h1, .oih-rd h2, .oih-rd h3, .oih-rd p { font-family:inherit; }
  .oih-rd .rd-wrap { width:min(1120px, calc(100% - 2rem)); margin-left:auto; margin-right:auto; }
  .oih-rd .rd-hero { padding:clamp(2.5rem,7vw,6rem) 0 3rem; background:#f5f5f7; border-bottom:1px solid #d2d2d7; }
  .oih-rd .rd-hero-in { display:flex; flex-wrap:wrap; align-items:center; gap:2rem; }
  .oih-rd .rd-hero-copy { flex:1 1 340px; min-width:0; }
  .oih-rd .rd-kicker { margin:0 0 .8rem; font-size:13px; font-weight:600; line-height:1.2; letter-spacing:.08em; text-transform:uppercase; color:#6e6e73; }
  .oih-rd h1 { margin:0; max-width:14ch; font-size:clamp(36px,5vw,56px); font-weight:600; line-height:1.1; letter-spacing:-.02em; color:#1d1d1f; }
  .oih-rd .rd-deck { margin:1.2rem 0 0; max-width:47ch; font-size:17px; color:#6e6e73; }
  .oih-rd .rd-hero-photo { flex:1 1 340px; min-width:0; width:100%; max-width:560px; height:auto; display:block; border-radius:16px; }
  .oih-rd .rd-actions { display:flex; flex-wrap:wrap; gap:.7rem; margin-top:1.5rem; }
  .oih-rd .rd-button { display:inline-flex; align-items:center; justify-content:center; min-height:46px; padding:.7rem 1.3rem; border-radius:980px; border:1px solid #1d1d1f; background:#ffffff; color:#1d1d1f; font-size:16px; font-weight:500; line-height:1; text-decoration:none; }
  .oih-rd .rd-button.rd-primary { background:#1d1d1f; color:#ffffff; }
  .oih-rd .rd-nav { padding:1.5rem 0 0; display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr)); gap:.7rem; scroll-margin-top:4rem; }
  .oih-rd .rd-nav a { display:flex; align-items:center; min-height:52px; padding:.65rem .9rem; background:#ffffff; border:1px solid #d2d2d7; border-radius:12px; font-size:16px; font-weight:500; color:#1d1d1f; text-decoration:none; }
  .oih-rd .rd-nav a:hover { border-color:#1d1d1f; }
  .oih-rd .rd-group { padding:2.75rem 0 0; scroll-margin-top:3rem; }
  .oih-rd .rd-group-title { margin-bottom:1rem; }
  .oih-rd h2 { margin:0; font-size:clamp(28px,3.5vw,36px); font-weight:600; line-height:1.15; color:#1d1d1f; }
  .oih-rd .rd-group-title p { margin:.35rem 0 0; color:#6e6e73; }
  .oih-rd .rd-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr)); gap:.75rem; }
  .oih-rd .rd-card { display:flex; flex-direction:column; align-items:flex-start; border:1px solid #d2d2d7; border-radius:16px; background:#f5f5f7; padding:1.25rem; }
  .oih-rd h3 { margin:0; font-size:clamp(20px,2vw,22px); font-weight:500; line-height:1.2; color:#1d1d1f; }
  .oih-rd .rd-card > p { margin:.55rem 0; color:#6e6e73; font-size:16px; line-height:1.5; }
  .oih-rd .rd-providers { margin:.45rem 0 .75rem; width:100%; }
  .oih-rd .rd-contact { padding:.6rem 0; border-top:1px solid #d2d2d7; }
  .oih-rd .rd-contact strong { display:block; font-weight:500; color:#1d1d1f; }
  .oih-rd .rd-contact span { display:block; color:#6e6e73; font-size:14px; line-height:1.4; }
  .oih-rd .rd-link { font-weight:500; color:#1d1d1f; text-decoration:underline; text-decoration-color:#d2d2d7; text-underline-offset:.22em; }
  .oih-rd .rd-link:hover { text-decoration-color:#1d1d1f; }
  .oih-rd .rd-link-sm { display:inline-block; margin-top:.2rem; font-size:14px; }
  .oih-rd .rd-card-link { margin-top:auto; padding-top:.6rem; font-size:16px; }
  .oih-rd a:focus-visible, .rh-switcher-panel a:focus-visible { outline:2px solid #1d1d1f; outline-offset:2px; }
  .oih-rd .rd-end { margin-top:3rem; padding:clamp(1.25rem,4vw,2rem); border-radius:16px; background:#1d1d1f; color:#f5f5f7; display:flex; justify-content:space-between; align-items:center; gap:1rem; flex-wrap:wrap; }
  .oih-rd .rd-end h2 { color:#ffffff; }
  .oih-rd .rd-end p { margin:.4rem 0 0; max-width:62ch; color:#d2d2d7; }
  .oih-rd .rd-end .rd-button { border-color:#ffffff; }
  .oih-rd .rd-end a:focus-visible { outline-color:#ffffff; }
  .oih-rd .rd-fine { margin:0; padding:1.25rem 0 2.4rem; color:#6e6e73; font-size:14px; line-height:1.4; max-width:80ch; }
</style>
</head>
<body>
${chrome.header}

<nav class="rh-switcher" id="rh-top" aria-label="Resource Hub topics">
  <div class="rh-switcher-panel">
    ${dropdownLinks}
  </div>
</nav>
<script>
(function () {
  // This topic is the last pill, so bring it into view when the row is wider than the screen.
  var panel = document.querySelector(".rh-switcher-panel"), on = panel && panel.querySelector("a.active");
  if (!on) return;
  function show() { panel.scrollLeft = on.offsetLeft - (panel.clientWidth - on.offsetWidth) / 2; }
  show();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(show); // pills widen when Inter loads
  window.addEventListener("load", show);
})();
</script>

<main class="oih-rd">
  <section class="rd-hero" aria-labelledby="oih-referral-title">
    <div class="rd-wrap rd-hero-in">
      <div class="rd-hero-copy">
        <p class="rd-kicker">Ottawa Ideal Homes · Resource Hub</p>
        <h1 id="oih-referral-title">Ottawa Referral Directory</h1>
        <p class="rd-deck">Buying, selling or settling into a home? Find the right kind of help for each step, from your first mortgage conversation to your first repair.</p>
        <div class="rd-actions"><a class="rd-button rd-primary" href="#oih-referral-categories">Browse services</a><a class="rd-button" href="/contact">Ask Narges for a referral</a></div>
      </div>
      <img class="rd-hero-photo" src="${photo}" width="1024" height="683" alt="Narges Shahsavarani reviewing options with a client on a laptop" />
    </div>
  </section>
  <div class="rd-wrap">
    <nav class="rd-nav" id="oih-referral-categories" aria-label="Browse referral categories">
      ${REFERRAL_DIRECTORY.map((g) => `<a href="#oih-${g.id}"><span>${escapeHtml(g.title)}</span></a>`).join("\n      ")}
    </nav>
    ${REFERRAL_DIRECTORY.map((g) => `<section class="rd-group" id="oih-${g.id}" aria-labelledby="oih-${g.id}-name">
      <div class="rd-group-title"><h2 id="oih-${g.id}-name">${escapeHtml(g.title)}</h2><p>${escapeHtml(g.sub)}</p></div>
      <div class="rd-grid">
        ${g.cards.map(cardHtml).join("\n        ")}
      </div>
    </section>`).join("\n    ")}
    <aside class="rd-end">
      <div><h2>Not sure who to call?</h2><p>Tell me what you need, where you are and when you need it. I’m happy to help you find a starting point in English or Persian.</p></div>
      <a class="rd-button" href="/contact">Contact Narges</a>
    </aside>
    <p class="rd-fine">These contacts and public directories are starting points. You’re free to choose any provider. Confirm credentials where applicable, insurance, pricing and availability before hiring.</p>
  </div>
</main>

${chrome.footer}
</body>
</html>`;
}
// REFERRAL-DIR:END page

'''
HUNKS.append(("page", FN + "  const topic = RESOURCE_TOPICS[slug];\n", PAGE + FN + "  const topic = RESOURCE_TOPICS[slug];\n"))

LINKS = '''${escapeHtml(RESOURCE_TOPICS[key].label)}</a>`
  ).join("\\n        ");

  const heroSection = content
'''
HUNKS.append(("dispatch", LINKS, LINKS.replace("\n  const heroSection", '  if (slug === "referral-directory") return renderReferralDirectoryPage(chrome, slug, dropdownLinks); // REFERRAL-DIR\n\n  const heroSection')))


def state(src):
    present = [n for n, _o, new in HUNKS if new in src]
    if len(present) == len(HUNKS): return "applied"
    if not present: return "absent"
    return "partial:" + ",".join(present)


def main():
    if len(sys.argv) < 2 or sys.argv[1].startswith("--"):
        print(__doc__); sys.exit(2)
    path = sys.argv[1]; mode = sys.argv[2] if len(sys.argv) > 2 else "--apply"
    src = open(path, encoding="utf-8", newline="").read()
    st = state(src)
    if mode == "--check":
        print(st); sys.exit(0 if st == "applied" else 2 if st.startswith("partial") else 1)
    if mode == "--remove":
        if st == "absent": print("nothing to remove"); return
        for name, old, new in reversed(HUNKS):
            if new in src: src = src.replace(new, old, 1); print("removed", name)
        open(path, "w", encoding="utf-8", newline="").write(src); print("state:", state(src)); return
    if st == "applied": print("already applied"); return
    for name, old, new in HUNKS:
        if new in src: print("kept", name); continue
        if src.count(old) != 1: print("ANCHOR for %s found %d times — not patching" % (name, src.count(old))); sys.exit(1)
        src = src.replace(old, new, 1); print("applied", name)
    open(path, "w", encoding="utf-8", newline="").write(src)
    print("state:", state(src), "->", os.path.relpath(path))


if __name__ == "__main__":
    main()
