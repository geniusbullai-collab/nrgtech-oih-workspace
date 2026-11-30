#!/usr/bin/env python3
"""Visibility A + B (2026-11-24): one site-wide entity JSON-LD graph and first-party share images.
Spec: _team/reports/2026-11-24-oih-ai-visibility-plan.md section 4, items A and B only.

NOT applied to worker.js yet (worker.js is frozen). Apply only when Rome says so, and only with --strict
once every placeholder in VIS_FACTS is filled in.

Usage (the path is required on purpose, so worker.js is never patched by accident):
  python3 _checks/patch_vis_ab.py <path/to/worker.js>             apply (idempotent: re-running = same file)
  python3 _checks/patch_vis_ab.py <path/to/worker.js> --strict    apply, but refuse while any __CONFIRM__ remains
  python3 _checks/patch_vis_ab.py <path/to/worker.js> --remove    take it back out (restores the original bytes)
  python3 _checks/patch_vis_ab.py <path/to/worker.js> --check     exit 0 applied, 1 absent, 2 partial; lists placeholders

Every block sits between "VIS-AB:BEGIN <name>" / "VIS-AB:END <name>" marker lines. Replace blocks keep their
original text in this file, so --remove puts it back byte for byte. A missing or duplicated anchor stops the run.
Independent of patch_blog_pages.py, patch_b5_nrg_docs.py, patch_b6_cma_attach.py and patch_mail_sync_cpu.py
(no shared lines); any order works.

What it changes in worker.js:
  - "head-core" (replaces the OG_IMAGE_URL comment + constant and ogTags()):
      VIS_FACTS (every fact waiting on a person, placeholders start "__CONFIRM__"), VIS_SAME_AS (profiles checked
      2026-11-24), VIS_JSONLD_HTML (Person #narges, RealEstateAgent #business, Organization #brokerage),
      VIS_PROFILE_PAGE_JSONLD (/narges), OG_IMAGE_URL = the first-party 1200x630 card, and ogTags() that sizes
      og:image 1200x630 for the default card (and only states a size for other images when the caller gives one).
  - "strip-ldjson": stripPageSpecificHead() also drops the scraped WordPress JSON-LD (its http:// Organization +
    WebSite graph, whose logo link returns the HTML soft-404).
  - "chrome-fallback", "chrome-live": headExtra (live and fallback chrome) carries VIS_JSONLD_HTML, so every page
    built on the shared chrome gets the same graph once.
  - "narges-head": /narges og:image/twitter:image = the portrait card; ProfilePage JSON-LD with mainEntity #narges.
  - "home-head", "home-hero" (plan item H): homepage <title>/og/twitter/meta description built from VIS_FACTS (no
    "trusted/expert/best", no years claim); H1 = VIS_FACTS.homepageHeadline, intro = VIS_FACTS.homepageIntro.
  - "footer-fallback", "footer-live": the RECO brokerage line (VIS_BROKERAGE_FOOTER_HTML) in the footer of every page.
  - "narges-title", "narges-bio", "faq-who" (+ the /narges meta description in "narges-head"): REALTOR® stays while
    VIS_FACTS.creaMember is "yes"; "no" swaps in her registered title.
  - Claims hygiene rows 22 and 23 live here (their lines are vis's): /narges meta = VIS_NARGES_DESCRIPTION (investment
    years, registration year), bio without "a rare combination", P.Eng. only while VIS_FACTS.pEngLicensed is "yes".
    yearsInvesting / licensedSince / pEngLicensed are shared with patch_claims_hygiene.py, which reads them from here.
  - "badge-label": the Royal LePage badge's alt/aria text stops repeating the brokerage name in the split order.
  - "seed-hashes": registers VIS_FACTS.mediaSeedHashes with the /api/seed-asset route (only real 64-hex hashes),
    so _checks/seed_assets.py can load the Design files into KV after the deploy.
"""
import re
import sys

TAG = "VIS-AB"

HEAD_CORE_OLD = '''// Default social preview image for every Worker-hosted page — shown when a link is shared over
// WhatsApp, text, Facebook, etc. instead of a bare URL. Uploaded to the WP media library (kept
// deliberately tiny/palette-quantized to survive base64 transcription reliably).
const OG_IMAGE_URL = "https://info7dc9d1b16a5-ruvta.wordpress.com/wp-content/uploads/2026/08/oih-og-image-1.png";

function ogTags({ title, description, path, image }) {
  const url = `${SITE_URL}${path}`;
  const img = image || OG_IMAGE_URL;
  return `<meta property="og:type" content="website" />
<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />
<meta property="og:title" content="${escapeHtml(title)}" />
<meta property="og:description" content="${escapeHtml(description)}" />
<meta property="og:url" content="${url}" />
<link rel="canonical" href="${url}" />
<meta property="og:image" content="${img}" />
<meta property="og:image:width" content="600" />
<meta property="og:image:height" content="315" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${escapeHtml(title)}" />
<meta name="twitter:description" content="${escapeHtml(description)}" />
<meta name="twitter:image" content="${img}" />`;
}
'''

HEAD_CORE_NEW = r'''// --- Visibility A + B (2026-11-24): who Narges is, in machine-readable form -------------------------
// Spec: _team/reports/2026-11-24-oih-ai-visibility-plan.md section 4 (A structured data, B share image).
// One JSON-LD @graph rides in the shared chrome's headExtra on every page: Person #narges, RealEstateAgent
// #business, Organization #brokerage, same @ids everywhere, https only. It replaces the scraped WordPress graph
// (stripPageSpecificHead). No aggregateRating/review markup (the reviews come from the Places API).
//
// VIS_FACTS holds every fact that waits on a person. A value starting "__CONFIRM__" is a placeholder: it is
// rendered as is (so it shows in previews), `patch_vis_ab.py --strict` refuses to apply while one remains, and
// the smoke suite fails on the real worker.js while one is present. Media files live in KV under /media/<name>.
const VIS_FACTS = {
  // Filled 2026-11-25 from OIH/Marketing/AI-Visibility/final-facts.md (chat 6; Narges's answers + Research checks).
  // Persian name, Narges Q1.
  personAlternateName: "نرگس شاهسوارانی",
  // Schema jobTitle only (RECO: registered Salesperson). Public lines say "REALTOR®" beside the brokerage name.
  personJobTitle: "Sales Representative",
  // Canada Post: 1723 Carling Avenue is K2A 1C8, no suite (Google Business Profile shows K2A 1C9; Narges corrects it).
  addressStreet: "1723 Carling Avenue",
  addressPostal: "K2A 1C8",
  // RECO register: trade name ROYAL LEPAGE TEAM REALTY, legal name TEAM REALTY INC.; O. Reg. 567/05 s. 12.1.
  brokerageName: "Royal LePage Team Realty, Brokerage",
  brokerageLegalName: "Team Realty Inc.",
  languagesLine: "English and Persian",
  // Office hours, Narges Q7. No days stated (days still open), so no openingHours in the schema.
  officeHours: "9 am–7 pm",
  // Neutral copy, no "trusted/expert/best", no years claim; {languages} = languagesLine. Also the RealEstateAgent
  // description.
  homepageHeadline: "Buying and selling homes in Ottawa, in {languages}",
  homepageIntro: "Elevate the market with local experience in providing exclusive listings and real estate services, helping you discover Ottawa Ideal Homes.",
  // CREA membership confirmed (OREB REALTOR® member search, 2026-11-25). "no" would swap REALTOR® for personJobTitle.
  creaMember: "yes",
  // SHARED with patch_claims_hygiene.py, which reads these three from this file (one answer feeds both add-ons).
  // Wording from the facts sheet, used as "{yearsInvesting} years of investment experience".
  yearsInvesting: "more than 17",
  // The licence year is not shown anywhere (facts sheet); "" drops every "since ..." clause.
  licensedSince: "",
  // No current PEO licence: P.Eng. / Professional Engineer appear nowhere; education = engineering background.
  pEngLicensed: "no",
  // Awards stay off the site until Narges picks a wording.
  personAward: "",
  // Photo D (Oct 2026 shoot), files in OIH/Marketing/AI-Visibility/images/, served from /media/<same name>.
  portraitSquare: "https://ottawaidealhomes.ca/media/narges-square-1200.jpg",
  portraitCard: "https://ottawaidealhomes.ca/media/narges-share-1200x630.jpg",
  logo: "https://ottawaidealhomes.ca/media/oih-logo-512.png",
  defaultShareImage: "https://ottawaidealhomes.ca/media/oih-share-1200x630.jpg",
  // sha256 of each file, so /api/seed-asset accepts exactly these bytes (_checks/SEED-VIS-ASSETS.md).
  mediaSeedHashes: {
    "narges-square-1200.jpg": "20c2fc2878010b952c7248962f51f762ca3c9a144d846693a54f29deb593a7b3",
    "narges-share-1200x630.jpg": "970c53983d82326447345a420a1ea65c21b1f18a9886004ed232bafbeb052424",
    "oih-logo-512.png": "03df001467c4f8de3096544a9f02d3d6514082be740d1e4c47716f49aa0b7fb9",
    "oih-share-1200x630.jpg": "2400b2da73d2f8dafe8cb757d04bde22601543980dcd646848d1e2a8dc15ac34",
  },
};

// Plan item H (2026-11-24): the neutral tagline replaces "Your Trusted Ottawa Real Estate Expert" (homepage H1 and the
// RealEstateAgent description); "Brokerage" stays next to the registered name; REALTOR® only while creaMember is "yes".
const VIS_TAGLINE = VIS_FACTS.homepageHeadline.split("{languages}").join(VIS_FACTS.languagesLine);
const VIS_IS_REALTOR = VIS_FACTS.creaMember.split("__CONFIRM__").join("") !== "no";
const VIS_BROKERAGE_DISCLOSURE = `${VIS_FACTS.brokerageName}, Independently Owned and Operated`;
const VIS_PENG = VIS_FACTS.pEngLicensed.split("__CONFIRM__").join("").toLowerCase() !== "no";
// Public/visible title (facts sheet): "REALTOR®" right beside "Royal LePage Team Realty, Brokerage"; schema jobTitle stays
// personJobTitle. With creaMember "no" the visible title falls back to personJobTitle too.
const VIS_PUBLIC_TITLE = VIS_IS_REALTOR ? "REALTOR®" : VIS_FACTS.personJobTitle;
// Education, public wording (facts sheet): never P.Eng./Professional Engineer, "PhD in Information Management", "(2014)",
// Sprott; the MBA has no school or year.
const VIS_EDUCATION = `${VIS_PENG ? "a P.Eng., " : "an engineering background, "}an MBA and a PhD in Management from Carleton University`;

// /narges meta description (claims hygiene row 22): investment years and registration year stated separately,
// "REALTOR®" only while creaMember is "yes" (else her registered title).
const VIS_NARGES_DESCRIPTION = (() => {
  const head = `Founder & CEO of Ottawa Ideal Homes, ${VIS_IS_REALTOR ? "REALTOR®" : VIS_FACTS.personJobTitle} with ${VIS_FACTS.brokerageName}`;
  if (VIS_FACTS.yearsInvesting) return `${head} — analytical rigour, genuine warmth, and ${VIS_FACTS.yearsInvesting} years of investment experience in Ottawa.`;
  return `${head}${VIS_FACTS.licensedSince ? ` since ${VIS_FACTS.licensedSince}` : ""} — analytical rigour and genuine warmth.`;
})();

// sameAs exactly as listed on final-facts.md (2026-11-25). Not used: LinkedIn (Narges Q11), @NRGdiaries, workers.dev.
const VIS_SAME_AS = [
  "https://www.instagram.com/ottawaidealhomes/",
  "https://www.youtube.com/@ottawaidealhomes",
  "https://www.facebook.com/Ottawaidealhomes",
  "https://www.royallepage.ca/en/agent/ontario/ottawa/narges-shahsavarani/75007/",
  "https://www.realtor.ca/agent/2135650/narges-shahsavarani-1723-carling-avenue-suite-1-ottawa-ontario-k2a1c8",
  "https://iranianagent.com/agent/narges-shahsavarani",
];

const VIS_ADDRESS = { "@type": "PostalAddress", streetAddress: VIS_FACTS.addressStreet, addressLocality: "Ottawa", addressRegion: "ON", postalCode: VIS_FACTS.addressPostal, addressCountry: "CA" };

function visJsonLdScript(data) {
  return `<script type="application/ld+json">${JSON.stringify(data).split("</").join("<\\/")}</script>`;
}

function visSiteGraph() {
  const person = {
    "@type": "Person",
    "@id": `${SITE_URL}/#narges`,
    name: "Narges Shahsavarani",
    alternateName: [VIS_FACTS.personAlternateName],
    jobTitle: VIS_FACTS.personJobTitle,
    url: `${SITE_URL}/narges`,
    image: [VIS_FACTS.portraitSquare, VIS_FACTS.portraitCard],
    telephone: "+1-613-263-4943",
    email: "narges@ottawaidealhomes.ca",
    knowsLanguage: ["en", "fa"],
    worksFor: { "@id": `${SITE_URL}/#brokerage` },
    sameAs: VIS_SAME_AS,
  };
  if (VIS_FACTS.personAward) person.award = VIS_FACTS.personAward;
  const business = {
    "@type": "RealEstateAgent",
    "@id": `${SITE_URL}/#business`,
    name: "Ottawa Ideal Homes",
    description: VIS_TAGLINE,
    url: `${SITE_URL}/`,
    logo: VIS_FACTS.logo,
    image: VIS_FACTS.defaultShareImage,
    telephone: "+1-613-263-4943",
    founder: { "@id": `${SITE_URL}/#narges` },
    parentOrganization: { "@id": `${SITE_URL}/#brokerage` },
    address: VIS_ADDRESS,
    areaServed: [{ "@type": "City", name: "Ottawa" }].concat(
      ["Kanata", "Barrhaven", "Orléans", "Nepean", "Stittsville", "Riverside South"].map((name) => ({ "@type": "Place", name }))
    ),
    knowsLanguage: ["en", "fa"],
  };
  const brokerage = {
    "@type": "Organization",
    "@id": `${SITE_URL}/#brokerage`,
    name: VIS_FACTS.brokerageName,
    legalName: VIS_FACTS.brokerageLegalName,
    url: "https://www.royallepage.ca/en/office/ontario/ottawa/royal-lepage-team-realty/498/",
    address: VIS_ADDRESS,
  };
  return { "@context": "https://schema.org", "@graph": [person, business, brokerage] };
}

const VIS_JSONLD_HTML = visJsonLdScript(visSiteGraph());

const VIS_PROFILE_PAGE_JSONLD = visJsonLdScript({
  "@context": "https://schema.org",
  "@type": "ProfilePage",
  "@id": `${SITE_URL}/narges#profile`,
  url: `${SITE_URL}/narges`,
  name: "Narges Shahsavarani — Ottawa Ideal Homes",
  inLanguage: "en",
  mainEntity: { "@id": `${SITE_URL}/#narges` },
});

// Homepage head (plan item H): one factual sentence, every fact from VIS_FACTS so the placeholder gate covers it.
const VIS_HOME_TITLE = `${SITE_NAME} | Narges Shahsavarani, Ottawa Real Estate`;
const VIS_HOME_DESCRIPTION = `Narges Shahsavarani, ${VIS_PUBLIC_TITLE} with ${VIS_FACTS.brokerageName}, works with home buyers and sellers across Ottawa in ${VIS_FACTS.languagesLine}.`;

// RECO, O. Reg. 567/05 s. 12.1(1), (3), (4)(a): her registered name and the brokerage's registered name with
// "Brokerage" (kept next to the name: "Royal LePage Team Realty, Brokerage, Independently Owned and Operated", never the
// split "…, Independently Owned and Operated, Brokerage"), clearly and prominently, in every advertisement. One text line in the footer of every page
// (live and fallback chrome), above the Google review button: lower down, at full scroll on a phone, the fixed
// HAI/live-chat buttons cover its right end. The Royal LePage logo badge appears at the footer's bottom-left.
const VIS_BROKERAGE_FOOTER_HTML = `
<p class="oih-ftr-brokerage" style="max-width:820px;margin:6px auto 12px;padding:0 24px;text-align:center;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:13px;line-height:1.55;color:#1d1d1f">Narges Shahsavarani, ${escapeHtml(VIS_PUBLIC_TITLE)} &middot; ${escapeHtml(VIS_BROKERAGE_DISCLOSURE)}<br><span style="color:#6e6e73">${escapeHtml(VIS_FACTS.addressStreet)}, Ottawa, ON ${escapeHtml(VIS_FACTS.addressPostal)}</span></p>`;

// Office hours in the scraped WordPress footer ("Monday to Friday<br>8am to 5pm") become VIS_FACTS.officeHours (no
// days stated until Narges confirms them). Applied to the live footer in getSharedChrome (block "footer-live").
const VIS_OLD_FOOTER_HOURS = ["Monday to Friday<br>8am to 5pm", "Monday to Friday<br />8am to 5pm"];
function visFooterFixes(html) {
  let out = html;
  for (const old of VIS_OLD_FOOTER_HOURS) out = out.split(old).join(escapeHtml(VIS_FACTS.officeHours));
  return out;
}

// The Royal LePage logo badge (ROYAL_LEPAGE_BADGE_HTML, injected on every public page) carried the registered name in
// the split order in its alt and aria-label. The footer line above is now the one text disclosure; the badge keeps a
// plain label so the brokerage name is not stated twice (the logo artwork itself is unchanged).
let visBadgeCache = null;
function visRlpBadgeHtml(html) {
  if (visBadgeCache === null) {
    visBadgeCache = html
      .split("Royal LePage Team Realty, Independently Owned and Operated, Brokerage. View").join("Royal LePage logo. View")
      .split("Royal LePage Team Realty, Independently Owned and Operated, Brokerage").join("Royal LePage Team Realty logo");
  }
  return visBadgeCache;
}

// Default social preview image for every Worker-hosted page: the first-party 1200x630 OIH card in KV
// (/media/), replacing the 600x315 PNG on wordpress.com.
const OG_IMAGE_URL = VIS_FACTS.defaultShareImage;

// image: a page's own share image; imageWidth/imageHeight are stated only when given (the default card is
// always 1200x630).
function ogTags({ title, description, path, image, imageWidth, imageHeight }) {
  const url = `${SITE_URL}${path}`;
  const img = escapeHtml(image || OG_IMAGE_URL);
  const w = image ? imageWidth : 1200;
  const h = image ? imageHeight : 630;
  const size = w && h ? `\n<meta property="og:image:width" content="${w}" />\n<meta property="og:image:height" content="${h}" />` : "";
  return `<meta property="og:type" content="website" />
<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />
<meta property="og:title" content="${escapeHtml(title)}" />
<meta property="og:description" content="${escapeHtml(description)}" />
<meta property="og:url" content="${url}" />
<link rel="canonical" href="${url}" />
<meta property="og:image" content="${img}" />${size}
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${escapeHtml(title)}" />
<meta name="twitter:description" content="${escapeHtml(description)}" />
<meta name="twitter:image" content="${img}" />`;
}
'''

STRIP_OLD = '''    .replace(/<link[^>]*\\brel=["']canonical["'][^>]*>\\s*/gi, "");
'''
STRIP_NEW = r'''    .replace(/<link[^>]*\brel=["']canonical["'][^>]*>\s*/gi, "")
    // 2026-11-24: WordPress's own JSON-LD (http:// Organization + WebSite, logo link = HTML soft-404) goes;
    // VIS_JSONLD_HTML is the site's one graph.
    .replace(/<script[^>]*application\/ld\+json[^>]*>[\s\S]*?<\/script>\s*/gi, "");
'''

FALLBACK_OLD = '''  headExtra: SITE_ICON_TAGS + CF_WEB_ANALYTICS_SNIPPET,
'''
FALLBACK_NEW = '''  headExtra: SITE_ICON_TAGS + CF_WEB_ANALYTICS_SNIPPET + VIS_JSONLD_HTML,
'''

LIVE_OLD = '''      headExtra: (headMatch ? withoutScrapedSiteIcons(stripPageSpecificHead(absolutizeUrls(headMatch[1]))) : "") + SITE_ICON_TAGS + CF_WEB_ANALYTICS_SNIPPET,
'''
LIVE_NEW = '''      headExtra: (headMatch ? withoutScrapedSiteIcons(stripPageSpecificHead(absolutizeUrls(headMatch[1]))) : "") + SITE_ICON_TAGS + CF_WEB_ANALYTICS_SNIPPET + VIS_JSONLD_HTML,
'''

NARGES_OLD = '''${ogTags({ title: `Narges Shahsavarani — ${SITE_NAME}`, description: "Founder & CEO of Ottawa Ideal Homes, Royal LePage REALTOR® — analytical rigor, genuine warmth, and 20 years of Ottawa real estate and investment experience.", path: "/narges" })}
'''
NARGES_NEW = '''${ogTags({ title: `Narges Shahsavarani — ${SITE_NAME}`, description: VIS_NARGES_DESCRIPTION, path: "/narges", image: VIS_FACTS.portraitCard, imageWidth: 1200, imageHeight: 630 })}
${VIS_PROFILE_PAGE_JSONLD}
'''

HOME_HEAD_OLD = """<title>${escapeHtml(SITE_NAME)} &mdash; Your Trusted Ottawa Real Estate Expert</title>
${ogTags({ title: `${SITE_NAME} — Your Trusted Ottawa Real Estate Expert`, description: "Elevate the market with 15 years of local experience in providing exclusive listings and real estate services, helping you discover Ottawa Ideal Homes.", path: "/" })}
"""
HOME_HEAD_NEW = """<title>${escapeHtml(VIS_HOME_TITLE)}</title>
${ogTags({ title: VIS_HOME_TITLE, description: VIS_HOME_DESCRIPTION, path: "/" })}
<meta name="description" content="${escapeHtml(VIS_HOME_DESCRIPTION)}" />
"""

HOME_HERO_OLD = """    <h1 style="text-align:center;color:#1d1d1f;font-size:clamp(34px,6vw,56px);font-weight:600;letter-spacing:-0.02em;line-height:1.1;margin:0">Your Trusted Ottawa Real Estate Expert</h1>
    <p style="text-align:center;color:#6e6e73;font-size:clamp(16px,2vw,19px);line-height:1.6;margin:20px 0 0 0">Elevate the market with 15 years of local experience in providing exclusive listings and real estate services, helping you discover Ottawa Ideal Homes.</p>
"""
HOME_HERO_NEW = """    <h1 style="text-align:center;color:#1d1d1f;font-size:clamp(34px,6vw,56px);font-weight:600;letter-spacing:-0.02em;line-height:1.1;margin:0">${escapeHtml(VIS_TAGLINE)}</h1>
    <p style="text-align:center;color:#6e6e73;font-size:clamp(16px,2vw,19px);line-height:1.6;margin:20px 0 0 0">${escapeHtml(VIS_FACTS.homepageIntro)}</p>
"""

FOOTER_FALLBACK_OLD = """  footer: `<footer style="text-align:center;padding:32px 24px;color:#6e6e73;font-size:13px;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">${GOOGLE_REVIEW_FOOTER_HTML}<div style="margin-top:18px">${SITE_NAME}</div></footer>`,
"""
FOOTER_FALLBACK_NEW = """  footer: `<footer style="text-align:center;padding:32px 24px;color:#6e6e73;font-size:13px;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">${VIS_BROKERAGE_FOOTER_HTML}${GOOGLE_REVIEW_FOOTER_HTML}<div style="margin-top:18px">${SITE_NAME}</div></footer>`,
"""

FOOTER_LIVE_OLD = """      ? absFooter.replace(poweredByAnchor, `${GOOGLE_REVIEW_FOOTER_HTML}${poweredByAnchor}`)
      : absFooter.replace("</footer>", `${GOOGLE_REVIEW_FOOTER_HTML}</footer>`);
"""
FOOTER_LIVE_NEW = """      ? visFooterFixes(absFooter).replace(poweredByAnchor, `${VIS_BROKERAGE_FOOTER_HTML}${GOOGLE_REVIEW_FOOTER_HTML}${poweredByAnchor}`)
      : visFooterFixes(absFooter).replace("</footer>", `${VIS_BROKERAGE_FOOTER_HTML}${GOOGLE_REVIEW_FOOTER_HTML}</footer>`);
"""

NARGES_TITLE_OLD = """    <p style="color:rgba(255,255,255,0.85);font-size:clamp(14px,1.8vw,17px);font-weight:500;line-height:1.5;margin:0">Founder &amp; CEO, Ottawa Ideal Homes<br>Royal LePage REALTOR&reg;</p>
"""
NARGES_TITLE_NEW = """    <p style="color:rgba(255,255,255,0.85);font-size:clamp(14px,1.8vw,17px);font-weight:500;line-height:1.5;margin:0">Founder &amp; CEO, Ottawa Ideal Homes<br>${escapeHtml(VIS_PUBLIC_TITLE + ", " + VIS_FACTS.brokerageName)}</p>
"""

NARGES_BIO_OLD = """  <p style="color:#3a3a3c;font-size:17px;line-height:1.7;margin:0 0 20px 0">Narges brings a rare combination of analytical rigor and genuine warmth to Ottawa real estate. Alongside her REALTOR&reg; designation with Royal LePage, she holds a P.Eng., an MBA from Carleton University's Sprott School of Business (2004, concentration in IT Marketing), and a PhD in Information Management, also from Carleton (2014) &mdash; her doctoral research examined how government departments use social media to connect with the public.</p>
"""
# Claims hygiene row 23 (moved here): no "rare combination"; P.Eng. only while pEngLicensed is "yes"; REALTOR® per creaMember.
NARGES_BIO_NEW = """  <p style="color:#3a3a3c;font-size:17px;line-height:1.7;margin:0 0 20px 0">Narges brings analytical rigour and genuine warmth to Ottawa real estate. Alongside her work as a ${escapeHtml(VIS_PUBLIC_TITLE)} with ${escapeHtml(VIS_FACTS.brokerageName)}, she has ${escapeHtml(VIS_EDUCATION)} &mdash; her doctoral research examined how government departments use social media to connect with the public.</p>
"""

FAQ_WHO_OLD = r"""        a: "Narges is a REALTOR® with Royal LePage Team Realty, Brokerage. She holds an MBA and a PhD in Information Management and is a member of Richard Robbins International. Read her full background on the <a href=\"/narges\">Meet Narges</a> page.",
"""
FAQ_WHO_NEW = r"""        a: "Narges is a " + VIS_PUBLIC_TITLE + " with " + VIS_FACTS.brokerageName + ". She has " + VIS_EDUCATION + ", and is a member of Richard Robbins International. Read her full background on the <a href=\"/narges\">Meet Narges</a> page.",
"""

BADGE_OLD = """  const badge = ROYAL_LEPAGE_BADGE_HTML; // Royal LePage logo on every public page; it reveals itself once the footer is in view
"""
BADGE_NEW = """  const badge = visRlpBadgeHtml(ROYAL_LEPAGE_BADGE_HTML); // Royal LePage logo on every public page; it reveals itself once the footer is in view
"""

SEED_ANCHOR = "async function handleSeedAsset(request, env, name) {\n"
SEED_NEW = r'''// Visibility A + B: the Design files named in VIS_FACTS.mediaSeedHashes become seedable once a real hash is set.
for (const [visMediaName, visMediaHash] of Object.entries(VIS_FACTS.mediaSeedHashes)) {
  if (/^[0-9a-f]{64}$/.test(visMediaHash)) LISTING_MEDIA_SEED_HASHES[visMediaName] = visMediaHash;
}
'''

# (name, kind, original-or-anchor, content). "replace": original (exactly once) swapped for the marked block;
# "insert": the marked block goes directly ABOVE the anchor (exactly once).
BLOCKS = [
    ("head-core", "replace", HEAD_CORE_OLD, HEAD_CORE_NEW),
    ("strip-ldjson", "replace", STRIP_OLD, STRIP_NEW),
    ("chrome-fallback", "replace", FALLBACK_OLD, FALLBACK_NEW),
    ("chrome-live", "replace", LIVE_OLD, LIVE_NEW),
    ("narges-head", "replace", NARGES_OLD, NARGES_NEW),
    ("seed-hashes", "insert", SEED_ANCHOR, SEED_NEW),
    ("home-head", "replace", HOME_HEAD_OLD, HOME_HEAD_NEW),
    ("home-hero", "replace", HOME_HERO_OLD, HOME_HERO_NEW),
    ("footer-fallback", "replace", FOOTER_FALLBACK_OLD, FOOTER_FALLBACK_NEW),
    ("footer-live", "replace", FOOTER_LIVE_OLD, FOOTER_LIVE_NEW),
    ("narges-title", "replace", NARGES_TITLE_OLD, NARGES_TITLE_NEW),
    ("narges-bio", "replace", NARGES_BIO_OLD, NARGES_BIO_NEW),
    ("faq-who", "replace", FAQ_WHO_OLD, FAQ_WHO_NEW),
    ("badge-label", "replace", BADGE_OLD, BADGE_NEW),
]


# Blocks that sit inside an HTML template literal get HTML-comment markers: a "//" marker there would be
# rendered as visible text on the page (found 2026-11-24 in the /narges and homepage blocks).
HTML_BLOCKS = {"narges-head", "home-head", "home-hero", "narges-title", "narges-bio"}


def markers(name, indent):
    if name in HTML_BLOCKS:
        return f"{indent}<!-- {TAG}:BEGIN {name} -->\n", f"{indent}<!-- {TAG}:END {name} -->\n"
    return f"{indent}// {TAG}:BEGIN {name}\n", f"{indent}// {TAG}:END {name}\n"


# Earlier versions of "narges-bio" replaced only the start of its line, so a copy patched with them still holds the
# rest of that line right after the END marker. apply/remove absorb it (upgrade = fresh apply, remove = exact bytes).
LEGACY_TAILS = {
    "narges-bio": " a P.Eng., an MBA from Carleton University's Sprott School of Business (2004, concentration in IT Marketing), and a PhD in Information Management, also from Carleton (2014) &mdash; her doctoral research examined how government departments use social media to connect with the public.</p>\n",
}


def find_block(s, name):
    b = s.find(f"{TAG}:BEGIN {name} -->\n") if name in HTML_BLOCKS else -1
    if b == -1:
        b = s.find(f"{TAG}:BEGIN {name}\n")
    if b == -1:
        return None
    e = s.find(f"{TAG}:END {name}", b)
    assert e != -1, f"{name}: BEGIN without END"
    start = s.rfind("\n", 0, b) + 1
    end = s.find("\n", e) + 1
    tail = LEGACY_TAILS.get(name)
    if tail and s.startswith(tail, end):
        end += len(tail)
    return start, end


def indent_of(text):
    first = text.split("\n", 1)[0]
    return first[: len(first) - len(first.lstrip())]


def apply(s):
    for name, kind, orig, content in BLOCKS:
        loc = find_block(s, name)
        if loc:
            start, end = loc
            b, e = markers(name, indent_of(s[start:end]))
            s = s[:start] + b + content + e + s[end:]
            continue
        n = s.count(orig)
        assert n == 1, f"{name}: anchor found {n} times (expected 1): {orig[:100]!r}"
        at = s.index(orig)
        assert s.rfind("\n", 0, at) + 1 == at, f"{name}: anchor does not start a line"
        b, e = markers(name, indent_of(orig))
        if kind == "replace":
            s = s[:at] + b + content + e + s[at + len(orig):]
        else:
            s = s[:at] + b + content + e + s[at:]
    return s


def remove(s):
    for name, kind, orig, _ in BLOCKS:
        loc = find_block(s, name)
        if loc:
            s = s[: loc[0]] + (orig if kind == "replace" else "") + s[loc[1]:]
    return s


def status(s):
    found = [find_block(s, n) is not None for n, _, _, _ in BLOCKS]
    return "applied" if all(found) else ("absent" if not any(found) else "partial")


def placeholders():
    # values only (key: "__CONFIRM__..."), not the comments that explain the convention
    return re.findall(r'^\s*"?([A-Za-z0-9_.-]+)"?\s*:\s*"__CONFIRM__', HEAD_CORE_NEW, re.M)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    if len(args) != 1:
        print(__doc__)
        sys.exit(64)
    path = args[0]
    s = open(path, encoding="utf-8").read()
    todo = placeholders()
    if "--check" in flags:
        st = status(s)
        print(f"VIS-AB {st}: {path}")
        print(f"placeholders in this patch ({len(todo)}): {', '.join(todo) if todo else 'none'}")
        sys.exit({"applied": 0, "absent": 1, "partial": 2}[st])
    if "--strict" in flags and todo and "--remove" not in flags:
        print(f"VIS-AB --strict: refusing to apply, {len(todo)} placeholder(s) still start __CONFIRM__: {', '.join(todo)}")
        sys.exit(3)
    out = remove(s) if "--remove" in flags else apply(s)
    if out == s:
        print(f"VIS-AB {'remove' if '--remove' in flags else 'apply'}: no change ({status(s)}): {path}")
        return
    open(path, "w", encoding="utf-8").write(out)
    print(f"VIS-AB {'removed from' if '--remove' in flags else 'applied to'} {path} ({status(out)})")
    if todo and "--remove" not in flags:
        print(f"WARNING: {len(todo)} placeholder(s) still start __CONFIRM__; smoke fails on the real worker.js until they are filled.")


if __name__ == "__main__":
    main()
