// One shared chrome for every page. Design benchmark: airbnb.ca (Roozbeh, 2026-10-20).
import { SITE, isConfirm } from "./config.js";
import { MOTIF_CSS } from "./content/motifs.js";
import { HIT_SCRIPT } from "./analytics.js";

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Renders a value, or a visible "to confirm" marker on the draft site (nothing at all once live).
export function confirm(value, label) {
  if (!isConfirm(value)) return esc(value);
  return SITE.draft ? `<mark class="tbc" title="Waiting on the client">${esc(label)}</mark>` : "";
}

// Her logo (concept C, "sonya" with a roof), from brand.js.
import { WORDMARK, LOGO_WHITE, ICON, svg as brandSvg } from "./brand.js";
export const logoMark = (tone = "color", cls = "logo-mark") => brandSvg(tone === "white" ? LOGO_WHITE : WORDMARK, cls);

// Small line icons for the Airbnb-style category tabs.
const TAB_ICON = {
  buy: '<path d="M4 11.5 12 5l8 6.5V20H4z"/><path d="M9.5 20v-5h5v5"/>',
  sell: '<path d="M4 20V10l8-6 8 6v10"/><path d="M8 20v-4h3"/><circle cx="16" cy="15" r="2.5"/><path d="M14.2 16.8 12 19"/>',
  areas: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z"/><circle cx="12" cy="10" r="2.4"/>',
  listings: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M3.5 15l4.5-4 4 3.5 3-2.5 5.5 4.5"/><circle cx="15.5" cy="9" r="1.4"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 20.5 20.5"/>',
  abroad: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.6 2.6 14.4 0 17M12 3.5c-2.6 2.6-2.6 14.4 0 17"/>',
};
const tabIcon = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TAB_ICON[k]}</svg>`;

const SOCIAL_ICON = {
  instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none"/></svg>',
  youtube: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4a2.5 2.5 0 0 0-1.8 1.8C2 8.8 2 12 2 12s0 3.2.4 4.8a2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8c.4-1.6.4-4.8.4-4.8s0-3.2-.4-4.8ZM10 15V9l5.2 3L10 15Z"/></svg>',
  facebook: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 21v-7.5H16l.4-3h-2.9V8.6c0-.9.3-1.5 1.6-1.5h1.5V4.4c-.7-.1-1.5-.2-2.3-.2-2.3 0-3.8 1.4-3.8 3.9v2.4H8v3h2.5V21h3Z"/></svg>',
  linkedin: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.9 8.8H3.8V20h3.1V8.8ZM5.4 4a1.8 1.8 0 1 0 0 3.6A1.8 1.8 0 0 0 5.4 4ZM20.2 13.6c0-3.1-1.7-5-4.3-5-1.5 0-2.5.700-3 1.5V8.8H9.9V20H13v-5.9c0-1.5.800-2.5 2.1-2.5 1.2 0 1.9.900 1.9 2.5V20h3.2v-6.4Z"/></svg>',
  tiktok: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16 3c.3 2.1 1.6 3.6 3.7 3.9v3c-1.4 0-2.6-.4-3.7-1.1v6.1c0 3.3-2.5 5.6-5.6 5.6A5.3 5.3 0 0 1 5 15.2c0-3.2 2.8-5.6 6.2-5.1v3.1c-1.7-.4-3.1.500-3.1 2 0 1.3 1 2.2 2.3 2.2 1.4 0 2.4-.900 2.4-2.6V3H16Z"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.6 4h3l-6.6 7.5L21.7 20h-6l-4.2-5.5L6.6 20h-3l7-8L3.3 4h6.2l3.8 5 4.3-5Zm-1 14.2h1.6L8.5 5.7H6.8l9.8 12.5Z"/></svg>',
  link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
};
// Social profile icons (footer and About page). Each opens in a new tab and has a spoken label.
export const socialIcons = (cls = "socials") => {
  const list = SITE.agent.socials || [];
  return list.length ? `<div class="${cls}">${list.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener me" aria-label="${esc(SITE.agent.name)} on ${esc(s.label)}" title="${esc(s.label)}">${SOCIAL_ICON[s.network] || SOCIAL_ICON.link}</a>`).join("")}</div>` : "";
};

// Royal LePage Team Realty logo, shown the same way as on ottawaidealhomes.ca: fixed bottom-left,
// transparent, appearing only while the footer is in view, with a white version over dark areas.
// The script has no regular expressions or backslashes because it sits inside a template string.
const rlpBadge = () => `<a id="rlp-badge" href="${esc(SITE.brokerage.profileUrl)}" target="_blank" rel="noopener" aria-label="${esc(SITE.brokerage.name)}, Independently Owned and Operated, Brokerage. View ${esc(SITE.agent.name)}'s Royal LePage profile">
  <img class="rlp-on-light" src="/media/rlp-team-realty.png" alt="" width="143" height="88">
  <img class="rlp-on-dark" src="/media/rlp-team-realty-white.png" alt="" width="143" height="88">
</a>
<script>
(function () {
  var badge = document.getElementById("rlp-badge");
  if (!badge) return;
  function parseRgb(s) {
    if (!s) return null;
    var open = s.indexOf("("), close = s.lastIndexOf(")");
    if (open < 0 || close < open) return null;
    var p = s.slice(open + 1, close).split(",").map(function (v) { return parseFloat(v); });
    if (p.length < 3 || isNaN(p[0])) return null;
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  }
  function behindIsDark() {
    if (!document.elementsFromPoint) return false;
    var rect = badge.getBoundingClientRect();
    var stack = document.elementsFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    for (var i = 0; i < stack.length; i++) {
      var el = stack[i];
      if (el === badge || badge.contains(el)) continue;
      for (var node = el; node && node.nodeType === 1; node = node.parentElement) {
        var c = parseRgb(getComputedStyle(node).backgroundColor);
        if (c && c.a > 0.5) return (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255 < 0.45;
      }
      return false;
    }
    return false;
  }
  function footerInView() {
    var all = document.getElementsByTagName("footer"), footer = all.length ? all[all.length - 1] : null;
    if (footer) { var r = footer.getBoundingClientRect(); return r.height > 0 && r.top < window.innerHeight * 0.9 && r.bottom > 0; }
    return window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 200;
  }
  var queued = false;
  function update() {
    queued = false;
    var show = footerInView();
    badge.classList.toggle("rlp-show", show);
    if (show) badge.classList.toggle("rlp-dark", behindIsDark());
  }
  function schedule() { if (queued) return; queued = true; requestAnimationFrame(update); }
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  window.addEventListener("load", schedule);
  schedule();
})();
</script>`;

// Airbnb-style category tabs (centre of the header) and the round menu for everything else.
const TABS = [
  ["/buyers", "Buy", "buy"],
  ["/sellers", "Sell", "sell"],
  ["/communities", "Communities", "areas"],
  ["/listings", "Listings", "listings"],
  [SITE.externalListingsUrl, "Property search", "search", true],   // her Royal LePage search, new tab
  ["/second-homes-abroad", "Abroad", "abroad"],
];
const MENU = [
  ["/home-evaluation", "What's my home worth?"],
  ["/about", "About Sonya"],
  ["/testimonials", "Client reviews"],
  ["/blog", "Blog", "blog"],
  ["/contact", "Contact"],
];

export function page({ title, description, path, body, schema = [], head = "", noindex = false }) {
  const site = SITE.brand.siteName;
  const fullTitle = !title ? `${site} | ${SITE.brand.tagline}` : `${title} | ${site}`.length <= 62 ? `${title} | ${site}` : title;
  const canonical = (globalThis.__SITE_URL || "") + path; // each page canonicalises to ITSELF
  const a = SITE.agent, b = SITE.brokerage;
  const baseSchema = {
    "@context": "https://schema.org",
    "@type": "RealEstateAgent",
    name: a.registeredName || a.name,
    alternateName: a.name,
    jobTitle: a.title,
    telephone: a.phone,
    email: a.email,
    url: globalThis.__SITE_URL || undefined,
    image: a.headshot ? (globalThis.__SITE_URL || "") + a.headshot : undefined,
    knowsLanguage: a.languages || undefined,
    areaServed: SITE.areas.map((n) => ({ "@type": "Place", name: `${n}, Ontario` })),
    worksFor: { "@type": "RealEstateOrganization", name: b.name, address: b.address },
    sameAs: [...(a.socials || []).map((s) => s.url), a.googleBusinessUrl].filter(Boolean),
  };
  const ld = [baseSchema, ...schema].map((s) => `<script type="application/ld+json">${JSON.stringify(s).replace(/</g, "\\u003c")}</script>`).join("");

  return `<!doctype html>
<html lang="en-CA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
${noindex || SITE.draft || SITE.review ? '<meta name="robots" content="noindex, nofollow">' : ""}
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
${head.includes("og:image") ? "" : `<meta property="og:image" content="${esc((globalThis.__SITE_URL || "") + "/media/og-default.jpg")}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">`}
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="${SITE.brand.navy}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css?v=${STYLE_VERSION}">
${head}
${ld}
</head>
<body>
${SITE.draft ? `<div class="draft-bar">Draft preview for ${esc(SITE.agent.firstName)}. Highlighted items are waiting on your details.${SITE.features.mls ? " Listings shown are sample data." : ""}</div>` : ""}${SITE.review ? `<div class="draft-bar">Preview for your review. This site is not yet visible to search engines.</div>` : ""}
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
  <div class="wrap header-row">
    <a class="logo" href="/" aria-label="${esc(a.name)}, home">${logoMark()}</a>
    <nav class="cats" aria-label="Main">
      ${TABS.filter((t) => t[0]).map(([href, label, ic, ext]) => `<a href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : path === href || path.startsWith(href + "/") ? ' aria-current="page"' : ""}>${tabIcon(ic)}<span>${label}${ext ? '<span class="ext" aria-label="(opens in a new tab)">↗</span>' : ""}</span></a>`).join("")}
    </nav>
    <div class="hdr-right">
      <a class="hdr-phone" href="tel:${a.phoneHref}">${esc(a.phone)}</a>
      <button class="menu-btn" aria-expanded="false" aria-controls="mnav" aria-label="Menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg><img src="${esc(a.headshot)}" alt="" width="30" height="30"></button>
      <nav id="mnav" class="menu-pop" aria-label="More" hidden>
        ${MENU.filter((m) => m[2] !== "blog" || globalThis.__HAS_POSTS).map(([href, label]) => `<a href="${href}">${label}</a>`).join("")}
        <hr><a href="tel:${a.phoneHref}">Call ${esc(a.phone)}</a>
      </nav>
    </div>
  </div>
</header>
<main id="main">
${body}
</main>
${footer()}
<script>
(function(){var b=document.querySelector('.menu-btn'),m=document.getElementById('mnav');if(!b)return;
function set(o){b.setAttribute('aria-expanded',String(o));m.hidden=!o;}
b.addEventListener('click',function(e){e.stopPropagation();set(b.getAttribute('aria-expanded')!=='true');});
document.addEventListener('click',function(e){if(!m.hidden&&!m.contains(e.target))set(false);});
document.addEventListener('keydown',function(e){if(e.key==='Escape')set(false);});})();
</script>
${rlpBadge()}
${noindex && path === "/404" ? "" : HIT_SCRIPT}
</body>
</html>`;
}

function footer() {
  const a = SITE.agent, b = SITE.brokerage, year = new Date().getFullYear();
  return `<footer class="site-footer">
  <div class="wrap footer-grid">
    <div class="f-brand">
      ${logoMark("color", "f-mark")}
      <div class="f-name">${esc(a.registeredName || a.name)}</div>
      <div class="f-title">${confirm(a.title, "Title")} · ${esc(b.name)}, Brokerage</div>
      <div class="f-addr">${esc(b.address)}${b.phone ? ` · Office ${esc(b.phone)}` : ""}</div>
      ${socialIcons("socials f-socials")}
    </div>
    <div>
      <div class="f-head">Find a home</div>
      <a href="/listings">Sonya's listings</a>
      <a href="/communities">Communities</a>
      <a href="/buyers">Buying with Sonya</a>
      ${SITE.externalListingsUrl ? `<a href="${esc(SITE.externalListingsUrl)}" target="_blank" rel="noopener">Property search ↗</a>` : ""}
      <a href="/second-homes-abroad">Second homes abroad</a>
    </div>
    <div>
      <div class="f-head">Sell</div>
      <a href="/home-evaluation">What's my home worth?</a>
      <a href="/sellers">Selling with Sonya</a>
      <a href="/testimonials">Client reviews</a>
      ${a.googlePlaceId ? `<a href="https://search.google.com/local/writereview?placeid=${esc(a.googlePlaceId)}" target="_blank" rel="noopener">Review Sonya on Google ↗</a>` : ""}
    </div>
    <div>
      <div class="f-head">Contact</div>
      <a href="tel:${a.phoneHref}">${esc(a.phone)}</a>
      <a href="mailto:${esc(a.email)}">${esc(a.email)}</a>
      <span class="f-muted">${esc(a.hours)}</span>
      <a href="/contact">Send a message</a>
    </div>
  </div>
  <div class="wrap legal">
    <p>${esc(b.name)}, Brokerage. ${esc(b.franchiseLine)} Not intended to solicit buyers or sellers currently under contract with a brokerage.</p>
    <p>The trademarks MLS®, Multiple Listing Service® and the associated logos are owned by The Canadian Real Estate Association (CREA) and identify the quality of services provided by real estate professionals who are members of CREA. The trademarks REALTOR®, REALTORS® and the REALTOR® logo are controlled by CREA and identify real estate professionals who are members of CREA.</p>
    <div class="legal-row"><span>© ${year} ${esc(a.registeredName || a.name)} · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></span>
    <span class="powered">Powered by <a href="https://nrgtech.ca" target="_blank" rel="noopener"><img src="/media/nrgtech-logo.png" alt="NRGTECH" width="81" height="15"></a></span></div>
  </div>
</footer>`;
}

export const STYLE_VERSION = "9";

// Airbnb-style system in Sonya's colours: white space, one family (Plus Jakarta Sans), navy text,
// red used sparingly (logo, primary buttons, search), 12 px photo cards, light grey footer.
export const CSS = `
:root{--ink:${SITE.brand.navy};--ink-2:#3F465C;--muted:#6A6A6A;--line:#DDDDDD;--line-2:#EBEBEB;--bg:#FFFFFF;--card:#FFFFFF;--soft:#F7F7F7;
--red:${SITE.brand.red};--red-dark:${SITE.brand.redDark};--accent:${SITE.brand.red};--accent-ink:#fff;--teal:${SITE.brand.red};--radius:12px;--wrap:1280px;
--serif:"Plus Jakarta Sans",system-ui,-apple-system,"Segoe UI",sans-serif;--sans:"Plus Jakarta Sans",system-ui,-apple-system,"Segoe UI",sans-serif;
--shadow:0 6px 16px rgba(0,0,0,.12);--shadow-sm:0 1px 2px rgba(0,0,0,.08),0 4px 12px rgba(0,0,0,.05)}
*{box-sizing:border-box}[hidden]{display:none!important}html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 var(--sans);-webkit-font-smoothing:antialiased}
img{max-width:100%;height:auto;display:block}a{color:inherit}
h1,h2,h3{font-family:var(--sans);font-weight:700;line-height:1.15;letter-spacing:-.02em;margin:0 0 .5em;color:var(--ink)}
h1{font-size:clamp(2rem,4.2vw,3.25rem);font-weight:800}h2{font-size:clamp(1.4rem,2.4vw,1.9rem)}h3{font-size:1.1rem;letter-spacing:-.01em}
p{margin:0 0 1em}.wrap{max-width:var(--wrap);margin:0 auto;padding:0 24px}
@media(max-width:744px){.wrap{padding:0 20px}}
.skip{position:absolute;left:-999px}.skip:focus{left:12px;top:12px;background:#fff;padding:8px 12px;z-index:99}
.draft-bar{background:#FFF4C2;color:#5A4500;font-size:.85rem;text-align:center;padding:6px 16px}
mark.tbc{background:#FFE58A;color:#5A4500;border-radius:4px;padding:0 6px;font-size:.85em;font-weight:600}
/* buttons */
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;background:var(--red);color:#fff;border:0;border-radius:8px;
padding:14px 24px;font:600 1rem var(--sans);text-decoration:none;cursor:pointer;transition:background .15s,transform .1s}
.btn:hover{background:var(--red-dark)}.btn:active{transform:scale(.98)}.btn-sm{padding:10px 16px;font-size:.9rem}
.btn-ghost{background:#fff;color:var(--ink);box-shadow:inset 0 0 0 1px var(--ink)}.btn-ghost:hover{background:var(--soft)}
.btn-dark{background:var(--ink)}.btn-dark:hover{background:#1A2033}
.eyebrow{font:600 .8rem var(--sans);letter-spacing:.06em;text-transform:uppercase;color:var(--red);margin-bottom:10px}
.lead{font-size:1.12rem;color:var(--ink-2);max-width:62ch}.meta{color:var(--muted);font-size:.9rem}
/* header */
.site-header{position:sticky;top:0;z-index:30;background:#fff;border-bottom:1px solid var(--line-2)}
.header-row{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;height:80px;gap:16px}
.logo{display:flex;align-items:center;text-decoration:none}.logo-mark{height:38px;width:auto}
.cats{display:flex;gap:26px;justify-content:center}
.cats a{display:flex;flex-direction:column;align-items:center;gap:4px;text-decoration:none;color:var(--muted);font-size:.78rem;font-weight:600;padding:6px 2px 8px;border-bottom:2px solid transparent;transition:color .15s}
.cats a svg{width:26px;height:26px}.cats a:hover{color:var(--ink);border-bottom-color:var(--line)}.cats a[aria-current]{color:var(--ink);border-bottom-color:var(--ink)}
.cats .ext{font-size:.7em;margin-left:2px}
.hdr-right{display:flex;align-items:center;justify-content:flex-end;gap:14px;position:relative}
.hdr-phone{font-weight:600;font-size:.9rem;text-decoration:none;padding:10px 12px;border-radius:999px}.hdr-phone:hover{background:var(--soft)}
.menu-btn{display:flex;align-items:center;gap:10px;border:1px solid var(--line);background:#fff;border-radius:999px;padding:5px 5px 5px 12px;cursor:pointer;transition:box-shadow .2s}
.menu-btn:hover{box-shadow:var(--shadow-sm)}.menu-btn svg{width:16px;height:16px;color:var(--ink)}.menu-btn img{width:30px;height:30px;border-radius:50%;object-fit:cover}
.menu-pop{position:absolute;right:0;top:54px;background:#fff;border-radius:12px;box-shadow:0 2px 16px rgba(0,0,0,.14);padding:8px 0;min-width:230px;display:flex;flex-direction:column;z-index:40}
.menu-pop a{padding:11px 18px;text-decoration:none;font-size:.92rem}.menu-pop a:hover{background:var(--soft)}.menu-pop hr{border:0;border-top:1px solid var(--line-2);margin:6px 0}
@media(max-width:1080px){.hdr-phone{display:none}}
@media(max-width:900px){.header-row{grid-template-columns:auto 1fr;height:auto;padding-top:12px;padding-bottom:0;row-gap:4px}
 .cats{grid-column:1/-1;grid-row:2;justify-content:flex-start;overflow-x:auto;scrollbar-width:none;gap:22px;margin:0 -20px;padding:0 20px}
 .cats::-webkit-scrollbar{display:none}.cats a{flex:none}.logo-mark{height:32px}}
/* hero + pill search (Airbnb) */
.hero{padding:44px 0 36px}
.hero-grid{display:grid;grid-template-columns:1.15fr .85fr;gap:48px;align-items:center}
.hero h1 em{font-style:normal;color:var(--red)}.hero h1{margin-bottom:.2em}
.hero-role{font-weight:600;color:var(--ink-2);margin:0 0 18px}
.services{list-style:none;padding:0;margin:24px 0 8px;display:grid;grid-template-columns:1fr 1fr;gap:10px}
.services a{display:flex;gap:12px;align-items:flex-start;padding:14px;border:1px solid var(--line);border-radius:14px;text-decoration:none;background:#fff;transition:box-shadow .2s,border-color .2s;height:100%}
.services a:hover{box-shadow:var(--shadow-sm);border-color:var(--ink)}
.services svg{flex:none;width:34px;height:34px;padding:7px;border-radius:10px;background:#FDECEE;color:var(--red)}
.services span{display:flex;flex-direction:column;font-size:.86rem;color:var(--muted);line-height:1.35}.services b{color:var(--ink);font-size:.95rem;margin-bottom:2px}
@media(max-width:560px){.services{grid-template-columns:1fr}}
.hero-photo{position:relative;aspect-ratio:1/1;border-radius:24px;overflow:hidden;background:var(--soft)}
.hero-photo img{width:100%;height:100%;object-fit:cover;object-position:50% 20%}
.hero-photo .tag{position:absolute;left:16px;bottom:16px;background:#fff;border-radius:999px;padding:8px 14px;font-weight:600;font-size:.85rem;box-shadow:var(--shadow-sm)}
/* Phones/tablets: keep the photo square (her headshot is square) so nothing is cropped, centred. */
/* Desktop: intro + services/buttons on the left, portrait on the right spanning both rows. */
.hero-grid{grid-template-areas:"intro photo" "rest photo";grid-template-rows:auto 1fr;row-gap:0}
.hero-intro{grid-area:intro;align-self:end}.hero-rest{grid-area:rest;align-self:start}.hero-grid>.hero-photo{grid-area:photo;align-self:center}
/* Phones/tablets (after OIH's "Meet the founder"): one framed portrait card; her square headshot sits at
   the top and the frosted name/title/intro panel is laid INSIDE the frame over the lower part of the
   photo (her jacket, never her face). Photo and panel share one grid cell; the panel's top margin
   (62% of the frame width) reserves the face. Services + buttons follow below, outside the frame. */
@media(max-width:900px){.hero{padding-top:20px}
 .hero-grid{grid-template-columns:minmax(0,1fr);grid-template-areas:"stack" "rest";gap:0}
 .hero-grid>.hero-photo{grid-area:stack;align-self:stretch;justify-self:center;width:100%;max-width:440px;aspect-ratio:auto;margin:0;
  background:#fff;border:1px solid var(--line-2);border-radius:24px;box-shadow:var(--shadow-sm)}
 .hero-grid>.hero-photo img{height:auto;aspect-ratio:1/1;object-position:50% 0}
 .hero-photo .tag{display:none}
 .hero-intro{grid-area:stack;align-self:end;justify-self:center;position:relative;z-index:2;
  width:calc(min(100%,440px) - 24px);margin:calc(min(100%,440px) * .62) 0 12px;
  background:rgba(255,255,255,.93);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);
  border-radius:18px;padding:18px 18px 20px;box-shadow:0 8px 30px rgba(40,48,72,.16)}
 .hero-intro .eyebrow{margin-bottom:6px}.hero-intro h1{font-size:1.85rem}.hero-intro .lead{font-size:.98rem;margin:0}.hero-intro .hero-role{margin-bottom:10px;font-size:.95rem}
 .hero-rest{padding-top:8px}}
.pill{display:flex;align-items:center;border:1px solid var(--line);border-radius:999px;box-shadow:var(--shadow);background:#fff;margin:26px 0 14px;max-width:760px}
.pill label{flex:1;display:flex;flex-direction:column;padding:12px 24px;border-radius:999px;cursor:pointer;min-width:0}
.pill label:hover{background:var(--soft)}.pill label+label{border-left:1px solid var(--line-2)}
.pill b{font-size:.75rem;font-weight:700}.pill select{border:0;background:transparent;font:500 .92rem var(--sans);color:var(--muted);padding:0;appearance:none;cursor:pointer;outline:0;width:100%}
.pill .go{flex:none;width:52px;height:52px;margin:6px;border-radius:50%;border:0;background:var(--red);color:#fff;display:grid;place-items:center;cursor:pointer}
.pill .go:hover{background:var(--red-dark)}.pill .go svg{width:18px;height:18px}
@media(max-width:744px){.pill{flex-direction:column;align-items:stretch;border-radius:20px;padding:6px}.pill label{border-radius:14px}.pill label+label{border-left:0;border-top:1px solid var(--line-2)}.pill .go{width:auto;border-radius:12px;height:48px}}
/* sections & rows */
section{padding:48px 0}.section-soft{background:var(--soft)}
.section-head{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;margin-bottom:22px;flex-wrap:wrap}.section-head h2{margin:0}
.section-head .more{font-weight:600;text-decoration:underline;font-size:.95rem}
.row,.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:32px 22px}
@media(max-width:744px){.row.scroll{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;gap:16px;margin:0 -20px;padding:0 20px 8px;scrollbar-width:none}
 .row.scroll::-webkit-scrollbar{display:none}.row.scroll>*{flex:0 0 78%;scroll-snap-align:start}}
/* Airbnb cards: image on top, no box, quiet text */
.card,.acard{text-decoration:none;display:flex;flex-direction:column;gap:2px;color:var(--ink)}
.card-img,.acard .img{position:relative;aspect-ratio:1/1;border-radius:var(--radius);overflow:hidden;background:var(--soft);margin-bottom:10px}
.card-img img,.acard .img img{width:100%;height:100%;object-fit:cover;transition:transform .4s}
.card:hover .card-img img,.acard:hover .img img{transform:scale(1.03)}
.card-body{display:flex;flex-direction:column;gap:2px}
.price{font-weight:700;font-size:1rem}.addr{font-weight:600}.mlsno{color:var(--muted);font-size:.8rem}.office{color:var(--muted);font-size:.78rem}
.badge,.fav{position:absolute;top:12px;left:12px;background:#fff;color:var(--ink);font-size:.78rem;font-weight:700;padding:5px 11px;border-radius:999px;box-shadow:var(--shadow-sm)}
.badge-soft{background:#fff}.no-photo{height:100%;display:grid;place-items:center;color:var(--muted);font-size:.85rem}
.heart{position:absolute;top:12px;right:12px;width:26px;height:26px;color:#fff;filter:drop-shadow(0 1px 2px rgba(0,0,0,.4))}
.ph{width:100%;height:100%;display:grid;place-items:center;background:linear-gradient(135deg,var(--ink),#3E4A6B);color:#fff;font:800 1.6rem var(--sans);letter-spacing:-.02em}.ph.big{font-size:clamp(2rem,6vw,4rem)}
.acard .t{font-weight:700}.acard .s{color:var(--muted);font-size:.92rem}
/* feature tiles */
.three{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}@media(max-width:900px){.three{grid-template-columns:1fr}}
.tile{background:#fff;border:1px solid var(--line);border-radius:16px;padding:26px;text-decoration:none;display:block;transition:box-shadow .2s}
.tile:hover{box-shadow:var(--shadow)}.tile .num{display:none}.tile h3{margin:12px 0 6px}.tile p{color:var(--ink-2);margin:0}
.tile .ic{width:40px;height:40px;border-radius:10px;background:#FDECEE;color:var(--red);display:grid;place-items:center}.tile .ic svg{width:22px;height:22px}
/* bands */
.band{border-radius:24px;padding:44px;display:grid;grid-template-columns:1.4fr 1fr;gap:28px;align-items:center}
.band.navy{background:var(--ink);color:#fff}.band.navy h2{color:#fff}.band.navy p{color:#D3D6E0}
.band.red{background:#FDECEE}
@media(max-width:900px){.band{grid-template-columns:1fr;padding:30px}}
.cta-band{background:var(--ink);color:#fff;border-radius:24px;padding:44px;display:flex;justify-content:space-between;align-items:center;gap:24px;flex-wrap:wrap}
.cta-band h2{margin:0;color:#fff}.cta-band p{color:#D3D6E0;margin:6px 0 0}.cta-band .btn{background:var(--red)}
/* prose pages */
.page-head{padding:44px 0 18px}.prose{max-width:760px}.prose h2{margin-top:1.6em}.prose li{margin-bottom:.5em}.prose p,.prose li{color:var(--ink-2)}
.prose img{border-radius:12px;margin:18px 0}.prose blockquote{border-left:3px solid var(--red);margin:18px 0;padding:4px 18px;color:var(--ink-2)}
.callout{background:var(--soft);border-radius:12px;padding:18px 22px;margin:24px 0}
.chips{display:flex;flex-wrap:wrap;gap:8px}.chip{font-size:.88rem;padding:8px 14px;border-radius:999px;border:1px solid var(--line);text-decoration:none;background:#fff;color:var(--ink)}
a.chip:hover{border-color:var(--ink)}.chip-on{background:var(--ink);color:#fff;border-color:var(--ink)}
.hero-cta{display:flex;flex-wrap:wrap;gap:10px;margin:22px 0 14px}
.facts-row{display:flex;flex-wrap:wrap;gap:10px 22px;margin:14px 0;color:var(--ink-2);font-size:.95rem}.facts-row b{color:var(--ink)}
/* community page */
.c-hero{position:relative;border-radius:24px;overflow:hidden;aspect-ratio:21/8;background:var(--soft);margin-top:24px}
.c-hero img{width:100%;height:100%;object-fit:cover}.c-hero .photo-credit{position:absolute;right:12px;bottom:8px;font-size:.68rem;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.7)}
.c-hero .photo-credit a{color:inherit}@media(max-width:744px){.c-hero{aspect-ratio:4/3}}
.split{display:grid;grid-template-columns:1.6fr 1fr;gap:48px;align-items:start}@media(max-width:900px){.split{grid-template-columns:1fr}}
.sticky-card{position:sticky;top:104px;background:#fff;border:1px solid var(--line);border-radius:16px;padding:24px;box-shadow:var(--shadow)}
/* forms */
.form{display:grid;gap:14px;max-width:560px}.form label{font-weight:600;font-size:.88rem;display:grid;gap:6px}
.form input,.form textarea,.form select{font:inherit;font-weight:400;padding:13px 14px;border:1px solid #B0B0B0;border-radius:8px;background:#fff;width:100%;color:var(--ink)}
.form input:focus,.form textarea:focus,.form select:focus{outline:2px solid var(--ink);outline-offset:0;border-color:transparent}
.form textarea{min-height:120px;resize:vertical}.form .two{display:grid;grid-template-columns:1fr 1fr;gap:12px}@media(max-width:600px){.form .two{grid-template-columns:1fr}}
.form .check{display:flex;gap:10px;align-items:flex-start;font-weight:400;font-size:.85rem;color:var(--ink-2)}.form .check input{width:auto;margin-top:4px}
.form-msg{padding:12px 16px;border-radius:10px;font-size:.92rem}.form-msg.ok{background:#E6F4EA;color:#1D5B2E}.form-msg.err{background:#FDECEA;color:#8A1F11}
.hp{position:absolute;left:-5000px}
/* about */
.about-grid{display:grid;grid-template-columns:.85fr 1.15fr;gap:48px;align-items:start}@media(max-width:900px){.about-grid{grid-template-columns:1fr}}
.portrait-box{aspect-ratio:1/1;border-radius:24px;background:var(--soft);overflow:hidden}.portrait-box img{width:100%;height:100%;object-fit:cover}
/* reviews */
.quote{background:#fff;border:1px solid var(--line);border-radius:16px;padding:24px;margin:0}
.quote p{font:400 .98rem/1.6 var(--sans);color:var(--ink-2);margin:0}.quote cite{font-style:normal;font-weight:700;color:var(--ink);font-size:.95rem}
.q-head{display:flex;gap:12px;align-items:center;margin-bottom:12px}.q-head img{border-radius:50%}.q-meta{font-size:.8rem;color:var(--muted)}
.g-badge{margin-left:auto;font-size:.7rem;font-weight:700;color:var(--muted);border:1px solid var(--line);border-radius:999px;padding:2px 9px}
.g-rating{font-size:1.05rem;margin:0 0 20px}.stars{color:var(--ink);letter-spacing:1px}.stars-off{color:#DDD}
/* listings detail (shared with the listings engine) */
.gallery{display:grid;grid-template-columns:2fr 1fr;gap:8px;border-radius:16px;overflow:hidden;max-height:520px}
.gallery img{width:100%;height:100%;object-fit:cover;aspect-ratio:4/3}.gallery .side{display:grid;grid-template-rows:1fr 1fr;gap:8px}
.gallery.single{grid-template-columns:1fr}.gallery.single img{aspect-ratio:16/9}@media(max-width:760px){.gallery{grid-template-columns:1fr}.gallery .side{display:none}}
.detail-grid{display:grid;grid-template-columns:1.6fr 1fr;gap:48px;margin-top:32px}@media(max-width:900px){.detail-grid{grid-template-columns:1fr}}
.facts{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:1px;background:var(--line);border:1px solid var(--line);border-radius:12px;overflow:hidden;margin:20px 0}
.facts div{background:#fff;padding:12px 14px}.facts dt{font-size:.75rem;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}.facts dd{margin:2px 0 0;font-weight:600}
.gallery-all{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px;margin-top:24px}.gallery-all img{border-radius:8px;aspect-ratio:4/3;object-fit:cover;width:100%}
.disclaimer{font-size:.75rem;color:var(--muted);margin-top:28px}
/* blog */
.post-card{background:#fff;border:1px solid var(--line);border-radius:16px;padding:24px;text-decoration:none;display:flex;flex-direction:column;gap:8px}
.post-card .date{color:var(--muted);font-size:.82rem}.post-card .date b{color:var(--red);font-weight:700}
.post-card.has-cover{padding:0;overflow:hidden}.post-card.has-cover>:not(img){margin-left:24px;margin-right:24px}.post-card.has-cover .date{margin-top:18px}.post-card.has-cover p{margin-bottom:22px}
.post-cover{width:100%;aspect-ratio:16/9;object-fit:cover}.post-hero{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:16px;margin-bottom:28px}
.like-btn{display:inline-flex;align-items:center;gap:8px;border:1px solid var(--line);background:#fff;border-radius:999px;padding:9px 18px;font:600 .9rem var(--sans);color:var(--ink);cursor:pointer}
.like-btn .heart{position:static;width:auto;height:auto;filter:none;color:#C7CFD8;font-size:1.05rem}.like-btn.liked{border-color:var(--red)}.like-btn.liked .heart{color:var(--red)}
.comment{background:#fff;border:1px solid var(--line);border-radius:14px;padding:18px 20px;margin-bottom:12px}.comment p{margin:6px 0 0;color:var(--ink-2)}
.comment-head .meta{margin-left:6px}.reply{margin-top:14px;padding:12px 16px;background:var(--soft);border-left:3px solid var(--red);border-radius:8px}
.reply-tag{font-size:.68rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;background:var(--ink);color:#fff;border-radius:999px;padding:2px 8px;margin-left:4px}
/* footer: Airbnb light grey */
.site-footer{background:var(--soft);border-top:1px solid var(--line-2);padding:48px 0 104px;margin-top:48px;font-size:.92rem}
.footer-grid{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;gap:32px}@media(max-width:900px){.footer-grid{grid-template-columns:1fr 1fr}}@media(max-width:560px){.footer-grid{grid-template-columns:1fr}}
.footer-grid a{display:block;text-decoration:none;padding:3px 0;color:var(--ink)}.footer-grid a:hover{text-decoration:underline}
.f-mark{height:34px;width:auto;margin-bottom:14px}.f-name{font-weight:700}.f-title,.f-addr,.f-muted{color:var(--muted);font-size:.88rem}.f-head{font-weight:700;margin-bottom:8px}
.socials{display:flex;gap:10px;margin-top:14px}.socials a{display:grid!important;place-items:center;width:38px;height:38px;border-radius:50%;border:1px solid var(--line);color:var(--ink);background:#fff;padding:0!important}
.socials a:hover{border-color:var(--ink)}.socials svg{width:18px;height:18px}
.legal{border-top:1px solid var(--line);margin-top:32px;padding-top:20px;font-size:.75rem;color:var(--muted)}.legal p{margin:0 0 .7em}.legal a{color:var(--muted)}
.legal-row{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-top:6px}
.powered{display:inline-flex;align-items:center;gap:4px}.powered img{height:15px;width:auto;display:inline-block}
#rlp-badge{position:fixed;left:20px;bottom:26px;z-index:20;display:block;line-height:0;opacity:0;visibility:hidden;pointer-events:none;transform:translateY(8px);transition:opacity .25s ease,transform .25s ease,visibility 0s linear .25s}
#rlp-badge.rlp-show{opacity:1;visibility:visible;pointer-events:auto;transform:none;transition:opacity .25s ease,transform .25s ease,visibility 0s linear 0s}
#rlp-badge img{display:block;height:44px;width:auto;max-width:none}#rlp-badge .rlp-on-dark{display:none}
#rlp-badge.rlp-dark .rlp-on-light{display:none}#rlp-badge.rlp-dark .rlp-on-dark{display:block}#rlp-badge.rlp-show:hover{opacity:.82}
@media(max-width:480px){#rlp-badge{left:16px;bottom:29px}#rlp-badge img{height:38px}}
@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}#rlp-badge,#rlp-badge.rlp-show{transition:none;transform:none}.card:hover .card-img img,.acard:hover .img img{transform:none}}
@media print{#rlp-badge,.site-header,.site-footer{display:none}}
/* Community banner: the whole graphic must fit. Sized by width (Safari ignores height-sizing on SVG):
   desktop banner is 21:8 and the graphic 200:140, so 46% width = ~86% of the banner height. */
.c-hero .mo{position:absolute;inset:0}.c-hero .mo-svg{width:46%;height:auto}
@media(max-width:744px){.c-hero .mo-svg{width:86%}}
${MOTIF_CSS}`;
