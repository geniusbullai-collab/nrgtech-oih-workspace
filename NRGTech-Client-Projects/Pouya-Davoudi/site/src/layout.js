// One shared chrome for every page (lesson from OIH: header/footer drift between pages).
import { SITE, isConfirm } from "./config.js";
import { HIT_SCRIPT } from "./analytics.js";

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Renders a value, or a visible "to confirm" marker on the draft site (nothing at all once live).
export function confirm(value, label) {
  if (!isConfirm(value)) return esc(value);
  return SITE.draft ? `<mark class="tbc" title="Waiting on Pouya">${esc(label)}</mark>` : "";
}

// His logo mark, traced from the original file. Inline so it's sharp at any size, has no
// background, and needs no extra request. `tone` picks the colours for light or dark surfaces.
const MARK_ROOF = "776,473 962,658 963,594 1053,594 1053,749 1120,816 1521,816 1603,905 1082,905 776,600 471,905 344,905";
const MARK_GABLE = "M777 719 L963 905 L955 905 Q776.5 735 598 905 L590 905 Z";
export const logoMark = (tone = "color", cls = "logo-mark") => {
  const [roof, gable] = tone === "white" ? ["#FFFFFF", "#A9BCC2"] : [SITE.brand.navy, SITE.brand.slate];
  return `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="344 473 1259 432" aria-hidden="true" focusable="false"><polygon points="${MARK_ROOF}" fill="${roof}"/><path d="${MARK_GABLE}" fill="${gable}"/></svg>`;
};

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

const NAV = [
  ...(SITE.features.mls ? [["/search", "Search Homes"]] : []),
  ["/buyers", "Buying"],
  ["/sellers", "Selling"],
  ["/listings", "Listings"],
  ["/testimonials", "Testimonials"],
  ["/blog", "Insights"],
  ["/about", "About"],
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
    areaServed: SITE.areas.map((n) => ({ "@type": "Place", name: `${n}, Ottawa, ON` })),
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
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@500;600;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css?v=${STYLE_VERSION}">
${head}
${ld}
</head>
<body>
${SITE.draft ? `<div class="draft-bar">Draft preview for Pouya. Highlighted items are waiting on your details.${SITE.features.mls ? " Listings shown are sample data." : ""}</div>` : ""}${SITE.review ? `<div class="draft-bar">Preview for your review. This site is not yet visible to search engines.</div>` : ""}
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
  <div class="wrap header-row">
    <a class="logo" href="/" aria-label="${esc(a.name)}, home">
      ${logoMark()}
      <span class="logo-text"><span class="logo-name">${esc(a.name)}</span>
      <span class="logo-sub">${esc(b.name)}</span></span>
    </a>
    <nav class="nav" aria-label="Main">
      ${NAV.map(([href, label]) => `<a href="${href}"${path.startsWith(href) ? ' aria-current="page"' : ""}>${label}</a>`).join("")}
    </nav>
    <a class="btn btn-sm header-cta" href="/contact">Contact</a>
    <button class="menu-btn" aria-expanded="false" aria-controls="mnav" aria-label="Menu"><span></span><span></span></button>
  </div>
  <nav id="mnav" class="mnav" aria-label="Mobile" hidden>
    ${NAV.map(([href, label]) => `<a href="${href}">${label}</a>`).join("")}
    <a href="/contact">Contact</a>
    <a href="tel:${a.phoneHref}">Call ${esc(a.phone)}</a>
  </nav>
</header>
<main id="main">
${body}
</main>
${footer()}
<script>
(function(){var b=document.querySelector('.menu-btn'),m=document.getElementById('mnav');if(!b)return;
b.addEventListener('click',function(){var o=b.getAttribute('aria-expanded')==='true';b.setAttribute('aria-expanded',String(!o));m.hidden=o;});})();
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
    <div>
      ${logoMark("white", "f-mark")}
      <div class="f-name">${esc(a.registeredName || a.name)}</div>
      <div class="f-title">${confirm(a.title, "Title")}</div>
      <div class="f-brok">${esc(b.name)}, Brokerage</div>
      <div>${esc(b.address)}</div>
      ${b.phone || SITE.draft ? `<div>Office: ${confirm(b.phone, "Office phone")}</div>` : ""}
    </div>
    <div>
      <div class="f-head">Contact</div>
      <a href="tel:${a.phoneHref}">${esc(a.phone)}</a><br>
      <a href="mailto:${esc(a.email)}">${esc(a.email)}</a>
      ${socialIcons("socials f-socials")}
    </div>
    <div>
      <div class="f-head">Explore</div>
      ${SITE.features.mls ? `<a href="/search">Search homes</a><br>` : ""}<a href="/listings">Listings</a><br>
      <a href="/testimonials">Testimonials</a><br>
      <a href="/buyers">Buyer's guide</a><br>
      <a href="/sellers">Seller's guide</a><br>
      <a href="/blog">Market insights</a>
    </div>
  </div>
  <div class="wrap legal">
    <p>${esc(b.name)}, Brokerage. ${esc(b.franchiseLine)} Not intended to solicit buyers or sellers currently under contract with a brokerage.</p>
    <p>The trademarks MLS®, Multiple Listing Service® and the associated logos are owned by The Canadian Real Estate Association (CREA) and identify the quality of services provided by real estate professionals who are members of CREA. The trademarks REALTOR®, REALTORS® and the REALTOR® logo are controlled by CREA and identify real estate professionals who are members of CREA.</p>
    <p>© ${year} ${esc(a.registeredName || a.name)} · <a href="/privacy">Privacy</a> · <a href="/terms">Terms of use</a></p>
  </div>
  <p class="powered">Powered by <a href="https://nrgtech.ca" target="_blank" rel="noopener"><img src="/media/nrgtech-logo.png" alt="NRGTECH" width="81" height="15"></a></p>
</footer>`;
}

export const STYLE_VERSION = "11";

export const CSS = `
:root{--ink:${SITE.brand.navy};--ink-2:#33475B;--muted:#667685;--line:#DCE3EA;--bg:#FAFBFC;--card:#FFFFFF;--soft:#EEF2F5;
--accent:${SITE.brand.accent};--accent-ink:#fff;--slate:${SITE.brand.slate};--teal:${SITE.brand.teal};--radius:14px;--wrap:1160px;
--serif:"Poppins",system-ui,-apple-system,"Segoe UI",sans-serif;--sans:"Inter",system-ui,-apple-system,"Segoe UI",sans-serif}
*{box-sizing:border-box}[hidden]{display:none!important}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 var(--sans)}
img{max-width:100%;height:auto;display:block}
a{color:inherit}
h1,h2,h3{font-family:var(--serif);font-weight:600;line-height:1.16;letter-spacing:-.02em;margin:0 0 .5em}
h1{font-size:clamp(2rem,4.3vw,3.3rem)}h2{font-size:clamp(1.5rem,2.8vw,2.1rem)}h3{font-size:1.18rem;letter-spacing:-.01em}
p{margin:0 0 1em}
.wrap{max-width:var(--wrap);margin:0 auto;padding:0 20px}
.skip{position:absolute;left:-999px}.skip:focus{left:12px;top:12px;background:#fff;padding:8px 12px;z-index:99}
.draft-bar{background:#FFF4C2;color:#5A4500;font-size:.85rem;text-align:center;padding:6px 16px}
mark.tbc{background:#FFE58A;color:#5A4500;border-radius:4px;padding:0 6px;font-size:.85em;font-weight:500}
.btn{display:inline-flex;align-items:center;gap:8px;background:var(--accent);color:var(--accent-ink);border:0;border-radius:999px;
padding:13px 24px;font:600 .95rem var(--sans);text-decoration:none;cursor:pointer;transition:transform .15s,filter .15s}
.btn:hover{filter:brightness(1.07);transform:translateY(-1px)}.btn-sm{padding:9px 18px;font-size:.88rem}
.btn-ghost{background:transparent;color:var(--ink);box-shadow:inset 0 0 0 1.5px var(--ink)}
.eyebrow{font:500 .74rem var(--serif);letter-spacing:.22em;text-transform:uppercase;color:var(--teal);margin-bottom:12px}
.lead{font-size:1.15rem;color:var(--ink-2);max-width:62ch}
/* header */
.site-header{position:sticky;top:0;z-index:20;background:rgba(251,250,247,.92);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
.header-row{display:flex;align-items:center;gap:28px;height:72px}
.logo{text-decoration:none;display:flex;align-items:center;gap:12px;line-height:1.1;margin-right:auto}
.logo-mark{height:34px;width:auto;flex:none}.logo-text{display:flex;flex-direction:column;gap:3px}
.logo-name{font:700 1.02rem var(--serif);letter-spacing:.11em;text-transform:uppercase}.logo-sub{font:500 .62rem var(--serif);letter-spacing:.2em;text-transform:uppercase;color:var(--slate)}
.f-mark{height:34px;width:auto;margin-bottom:14px;display:block}
@media(max-width:420px){.logo-mark{height:24px}.logo-name{font-size:.9rem}.logo-sub{font-size:.55rem;letter-spacing:.14em}}
.nav{display:flex;gap:22px}.nav a{text-decoration:none;font-weight:500;font-size:.93rem;color:var(--ink-2)}
.nav a:hover,.nav a[aria-current]{color:var(--ink);text-decoration:underline;text-underline-offset:6px;text-decoration-color:var(--teal)}
.menu-btn{display:none;background:none;border:0;width:40px;height:40px;cursor:pointer;flex-direction:column;justify-content:center;gap:6px;align-items:center}
.menu-btn span{display:block;width:22px;height:2px;background:var(--ink)}
.mnav{border-top:1px solid var(--line);padding:8px 20px 16px;display:flex;flex-direction:column}
.mnav[hidden]{display:none}.mnav a{padding:12px 0;text-decoration:none;font-weight:500;border-bottom:1px solid var(--line)}
@media(max-width:1040px){.nav,.header-cta{display:none}.menu-btn{display:flex}}
/* sections */
section{padding:72px 0}.section-soft{background:var(--soft)}
.section-head{display:flex;justify-content:space-between;align-items:end;gap:20px;margin-bottom:28px;flex-wrap:wrap}
.section-head h2{margin:0}
/* hero */
.hero{padding:76px 0 64px;background:radial-gradient(1200px 500px at 85% -10%,#E1EAF1 0,transparent 60%),var(--bg)}
.hero-grid{display:grid;grid-template-columns:1.25fr .75fr;gap:48px;align-items:center}
.hero h1 em{font-style:normal;color:var(--teal)}
.hero-card{background:var(--ink);color:#fff;border-radius:22px;padding:28px;position:relative;overflow:hidden;min-height:340px;display:flex;flex-direction:column;justify-content:flex-end}
.hero-card .portrait{position:absolute;inset:0;display:grid;place-items:center;font:600 5rem var(--serif);color:rgba(255,255,255,.12)}
.hero-card img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.hero-card .cap{position:relative;background:linear-gradient(transparent,rgba(0,0,0,.35));margin:-28px;padding:28px}
.hero-card .cap b{display:block;font:600 1.3rem var(--serif)}
@media(max-width:860px){.hero-grid{grid-template-columns:1fr}.hero-card{min-height:240px}}
/* search box */
.searchbox{display:flex;gap:8px;background:#fff;border:1px solid var(--line);border-radius:999px;padding:7px;margin:28px 0 18px;max-width:620px;box-shadow:0 10px 30px rgba(22,32,46,.07)}
.searchbox input{flex:1;border:0;outline:0;font:inherit;padding:0 16px;background:transparent;min-width:0}
.hero-cta{display:flex;flex-wrap:wrap;gap:10px;margin:28px 0 20px}span.chip{color:var(--ink-2)}span.chip:hover{border-color:var(--line)}
.g-rating{font-size:1.05rem;margin:0 0 20px}.stars{color:#E0A100;letter-spacing:1px}.stars-off{color:#DDD8CE}
.q-head{display:flex;gap:12px;align-items:center;margin-bottom:12px}.q-head img{border-radius:50%}.q-head cite{font-weight:600;color:var(--ink);font-size:.95rem}
.q-meta{font-size:.8rem;color:var(--muted)}.g-badge{margin-left:auto;font-size:.7rem;font-weight:600;color:var(--muted);border:1px solid var(--line);border-radius:999px;padding:2px 9px}
.quote p{font:400 .98rem/1.6 var(--sans);color:var(--ink-2);margin:0}
.card-img{position:relative}.badge{position:absolute;top:12px;left:12px;background:var(--ink);color:#fff;font-size:.72rem;font-weight:600;letter-spacing:.06em;text-transform:uppercase;padding:4px 10px;border-radius:999px}
.badge-soft{background:#fff;color:var(--ink)}.no-photo{height:100%;display:grid;place-items:center;color:var(--muted);font-size:.85rem}
.hero-card img,.portrait-box img{object-position:center top}
.hero-card:has(img){aspect-ratio:4/5;min-height:0;max-height:560px;width:100%;justify-self:end}
.hero-card:has(img) .cap{background:linear-gradient(transparent,rgba(10,16,26,.82) 55%);padding-top:64px}
@media(max-width:860px){.hero-card:has(img){max-width:420px;justify-self:start}}
.chips{display:flex;flex-wrap:wrap;gap:8px}.chip{font-size:.85rem;padding:6px 14px;border-radius:999px;border:1px solid var(--line);text-decoration:none;background:#fff}
.chip:hover{border-color:var(--ink)}
/* listing cards */
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:22px}
.card{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);overflow:hidden;text-decoration:none;display:flex;flex-direction:column;transition:box-shadow .2s,transform .2s}
.card:hover{box-shadow:0 14px 34px rgba(22,32,46,.10);transform:translateY(-2px)}
.card-img{aspect-ratio:4/3;background:var(--soft);overflow:hidden}.card-img img{width:100%;height:100%;object-fit:cover}
.card-body{padding:16px 18px 18px;display:flex;flex-direction:column;gap:4px;flex:1}
.price{font:600 1.35rem var(--serif)}.addr{font-weight:500}.meta{color:var(--muted);font-size:.88rem}
.mlsno{color:var(--muted);font-size:.78rem}.office{color:var(--muted);font-size:.75rem;margin-top:auto;padding-top:8px;border-top:1px solid var(--line)}
/* features */
.three{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}
@media(max-width:860px){.three{grid-template-columns:1fr}}
.tile{background:#fff;border:1px solid var(--line);border-radius:var(--radius);padding:28px;text-decoration:none;display:block}
.tile .num{font:500 .74rem var(--serif);color:var(--teal);letter-spacing:.16em}
.tile h3{margin-top:8px}.tile p{color:var(--ink-2);margin:0}
/* prose pages */
.prose{max-width:740px}.prose h2{margin-top:1.8em}.prose li{margin-bottom:.5em}.prose p,.prose li{color:var(--ink-2)}
.page-head{padding:64px 0 24px}
.callout{background:var(--soft);border-left:4px solid var(--teal);border-radius:8px;padding:18px 22px;margin:24px 0}
/* forms */
.form{display:grid;gap:14px;max-width:560px}
.form label{font-weight:500;font-size:.9rem;display:grid;gap:6px}
.form input,.form textarea,.form select,.filters select,.filters input{font:inherit;padding:12px 14px;border:1px solid var(--line);border-radius:10px;background:#fff;width:100%}
.form textarea{min-height:120px;resize:vertical}
.form .check{display:flex;gap:10px;align-items:flex-start;font-weight:400;font-size:.85rem;color:var(--ink-2)}
.form .check input{width:auto;margin-top:4px}
.form-msg{padding:12px 16px;border-radius:10px;font-size:.92rem}.form-msg.ok{background:#E6F4EA;color:#1D5B2E}.form-msg.err{background:#FDECEA;color:#8A1F11}
.hp{position:absolute;left:-5000px}
/* search page */
.filters{display:grid;grid-template-columns:2fr repeat(5,1fr) auto;gap:10px;align-items:end;margin-bottom:22px}
.filters label{font-size:.75rem;font-weight:600;color:var(--muted);display:grid;gap:4px;text-transform:uppercase;letter-spacing:.06em}
@media(max-width:980px){.filters{grid-template-columns:1fr 1fr}.filters .q{grid-column:1/-1}}
.results-bar{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:16px;flex-wrap:wrap}
.toggle{display:inline-flex;border:1px solid var(--line);border-radius:999px;overflow:hidden}
.toggle button{border:0;background:#fff;padding:8px 16px;font:500 .85rem var(--sans);cursor:pointer}.toggle button[aria-pressed=true]{background:var(--ink);color:#fff}
#map{height:560px;border-radius:var(--radius);border:1px solid var(--line)}
.pager{display:flex;gap:8px;justify-content:center;margin-top:32px;flex-wrap:wrap}
.pager a,.pager span{padding:8px 14px;border:1px solid var(--line);border-radius:8px;text-decoration:none;background:#fff}
.pager span{background:var(--ink);color:#fff}
.disclaimer{font-size:.75rem;color:var(--muted);margin-top:28px}
/* listing detail */
.gallery{display:grid;grid-template-columns:2fr 1fr;gap:8px;border-radius:var(--radius);overflow:hidden;max-height:520px}
.gallery img{width:100%;height:100%;object-fit:cover;aspect-ratio:4/3}
.gallery.single{grid-template-columns:1fr}.gallery.single img{aspect-ratio:16/9}
.gallery .side{display:grid;grid-template-rows:1fr 1fr;gap:8px}
@media(max-width:760px){.gallery{grid-template-columns:1fr}.gallery .side{display:none}}
.detail-grid{display:grid;grid-template-columns:1.6fr 1fr;gap:40px;margin-top:32px}
@media(max-width:900px){.detail-grid{grid-template-columns:1fr}}
.facts{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:1px;background:var(--line);border:1px solid var(--line);border-radius:12px;overflow:hidden;margin:20px 0}
.facts div{background:#fff;padding:12px 14px}.facts dt{font-size:.75rem;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}.facts dd{margin:2px 0 0;font-weight:500}
.sticky-card{position:sticky;top:96px;background:#fff;border:1px solid var(--line);border-radius:var(--radius);padding:24px}
.gallery-all{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px;margin-top:24px}
.gallery-all img{border-radius:8px;aspect-ratio:4/3;object-fit:cover;width:100%}
/* testimonials, about */
.quote{background:#fff;border:1px solid var(--line);border-radius:var(--radius);padding:26px}
.quote p{font:500 1.08rem/1.5 var(--serif);color:var(--ink)}.quote cite{font-style:normal;color:var(--muted);font-size:.88rem}
.about-grid{display:grid;grid-template-columns:.8fr 1.2fr;gap:48px;align-items:start}
@media(max-width:860px){.about-grid{grid-template-columns:1fr}}
.portrait-box{aspect-ratio:4/5;border-radius:22px;background:var(--ink);display:grid;place-items:center;color:rgba(255,255,255,.15);font:600 6rem var(--serif);overflow:hidden}
.portrait-box img{width:100%;height:100%;object-fit:cover}
/* blog */
.post-card{background:#fff;border:1px solid var(--line);border-radius:var(--radius);padding:26px;text-decoration:none;display:flex;flex-direction:column;gap:8px}
.post-card .date{color:var(--muted);font-size:.82rem}.post-card .date b{color:var(--teal);font-weight:600}
.post-card.has-cover{padding:0;overflow:hidden}.post-card.has-cover>:not(img){margin-left:26px;margin-right:26px}.post-card.has-cover .date{margin-top:20px}.post-card.has-cover p{margin-bottom:24px}
.post-cover{width:100%;aspect-ratio:16/9;object-fit:cover}.post-hero{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:var(--radius);margin-bottom:28px}
.prose img{border-radius:10px;margin:18px 0}.prose blockquote{border-left:3px solid var(--teal);margin:18px 0;padding:4px 18px;color:var(--ink-2)}
.chip-on{background:var(--ink);color:#fff;border-color:var(--ink)}
.like-btn{display:inline-flex;align-items:center;gap:8px;border:1.5px solid var(--line);background:#fff;border-radius:999px;padding:9px 18px;font:500 .9rem var(--sans);color:var(--ink);cursor:pointer}
.like-btn .heart{color:#C7CFD8;font-size:1.05rem}.like-btn.liked{border-color:#D6455D}.like-btn.liked .heart{color:#D6455D}
.comment{background:#fff;border:1px solid var(--line);border-radius:var(--radius);padding:18px 20px;margin-bottom:12px}.comment p{margin:6px 0 0;color:var(--ink-2)}
.comment-head .meta{margin-left:6px}.reply{margin-top:14px;padding:12px 16px;background:var(--soft);border-left:3px solid var(--teal);border-radius:8px}
.reply-tag{font-size:.68rem;font-weight:600;letter-spacing:.06em;text-transform:uppercase;background:var(--ink);color:#fff;border-radius:999px;padding:2px 8px;margin-left:4px}
.cta-band{background:var(--ink);color:#fff;border-radius:22px;padding:48px;display:flex;justify-content:space-between;align-items:center;gap:24px;flex-wrap:wrap}
.cta-band .btn{background:#fff;color:var(--ink)}
.cta-band h2{margin:0;color:#fff}.cta-band p{color:#C9CED6;margin:6px 0 0}
/* footer */
.site-footer{background:var(--ink);color:#C9CED6;padding:56px 0 28px;margin-top:40px;font-size:.92rem}
.site-footer a{color:#fff;text-decoration:none}.site-footer a:hover{text-decoration:underline}
.footer-grid{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:32px}
@media(max-width:760px){.footer-grid{grid-template-columns:1fr}}
.f-name{font:600 1.3rem var(--serif);color:#fff}.f-brok{margin-top:8px;color:#fff}.f-head{color:#fff;font-weight:600;margin-bottom:8px}
.city-band{position:relative;padding:0;min-height:420px;background-size:cover;background-position:center 35%;display:flex;align-items:flex-end}
.city-band::before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,36,70,0) 30%,rgba(0,36,70,.86) 100%)}
.city-band .wrap{position:relative;width:100%}.city-band-text{padding:0 0 44px;color:#fff;max-width:760px}.city-band-text h2{color:#fff;margin-bottom:.3em}
.city-band-text .eyebrow{color:#C9DCE2}.city-band-text p{margin:0;color:#DCE6EC;font-size:.95rem;line-height:1.9}
.photo-credit{position:absolute;right:14px;bottom:8px;font-size:.68rem;color:rgba(255,255,255,.75)}.photo-credit a{color:inherit}
@media(max-width:700px){.city-band{min-height:360px}.photo-credit{position:static;display:block;padding:0 20px 10px;background:var(--ink);width:100%}.city-band{flex-direction:column;justify-content:flex-end}}
.socials{display:flex;gap:10px;margin-top:14px}.socials a{display:grid;place-items:center;width:38px;height:38px;border-radius:50%;border:1.5px solid var(--line);color:var(--ink);transition:background .15s,color .15s,border-color .15s}
.socials a:hover{background:var(--ink);color:#fff;border-color:var(--ink);text-decoration:none}.socials svg{width:18px;height:18px}
.f-socials a{border-color:rgba(255,255,255,.3);color:#fff}.f-socials a:hover{background:#fff;color:var(--ink);border-color:#fff}
.powered{text-align:center;font-size:.8rem;color:#8E96A3;margin:26px 0 0;padding:0 20px}.powered a{display:inline-flex;align-items:center;vertical-align:middle}
.powered img{height:15px;width:auto;display:inline-block;vertical-align:middle;margin-left:4px}
.site-footer{padding-bottom:104px}
#rlp-badge{position:fixed;left:20px;bottom:26px;z-index:90;display:block;line-height:0;opacity:0;visibility:hidden;pointer-events:none;transform:translateY(8px);transition:opacity .25s ease,transform .25s ease,visibility 0s linear .25s}
#rlp-badge.rlp-show{opacity:1;visibility:visible;pointer-events:auto;transform:none;transition:opacity .25s ease,transform .25s ease,visibility 0s linear 0s}
#rlp-badge img{display:block;height:44px;width:auto;max-width:none}#rlp-badge .rlp-on-dark{display:none}
#rlp-badge.rlp-dark .rlp-on-light{display:none}#rlp-badge.rlp-dark .rlp-on-dark{display:block}#rlp-badge.rlp-show:hover{opacity:.82}
@media(max-width:480px){#rlp-badge{left:16px;bottom:29px}#rlp-badge img{height:38px}}
@media(prefers-reduced-motion:reduce){#rlp-badge,#rlp-badge.rlp-show{transition:none;transform:none}}
@media print{#rlp-badge{display:none}}
.legal{border-top:1px solid rgba(255,255,255,.12);margin-top:36px;padding-top:20px;font-size:.75rem;color:#8E96A3}
.legal p{margin:0 0 .7em}
`;
