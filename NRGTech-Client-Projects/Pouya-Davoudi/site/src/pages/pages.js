import { SITE } from "../config.js";
import { page, esc, confirm, socialIcons } from "../layout.js";
import { money } from "../mls.js";
import { listingCard, leadForm, LEAD_FORM_JS, ctaBand } from "./components.js";
import { reviewsStrip, ownListingsSection } from "./extra.js";
import { latestPostsSection } from "./blog.js";

const A = SITE.agent;
const initials = A.name.split(" ").map((w) => w[0]).join("");
const portrait = (cls) => A.headshot
  ? `<img src="${esc(A.headshot)}" alt="${esc(A.name)}" width="480" height="600">`
  : `<span class="${cls}">${initials}</span>`;

// ---------- Home ----------
export function homePage(featured, mlsError, extra = {}) {
  const body = `
<section class="hero"><div class="wrap hero-grid">
  <div>
    <div class="eyebrow">${esc(SITE.brand.tagline)}</div>
    <h1>Find your place in <em>Ottawa</em>.</h1>
    ${SITE.features.mls ? `<p class="lead">Search every home for sale in Ottawa and work with a local agent who gives you straight answers, from first showing to closing day.</p>
    <form class="searchbox" action="/search" role="search">
      <input name="q" placeholder="Neighbourhood, street or MLS® number" aria-label="Search homes">
      <button class="btn" type="submit">Search</button>
    </form>
    <div class="chips">${SITE.areas.slice(0, 7).map((a) => `<a class="chip" href="/search?area=${encodeURIComponent(a)}">${esc(a)}</a>`).join("")}</div>`
    : `<p class="lead">Buying, selling or investing in Ottawa? Work with a full-time agent who gives you straight answers and looks closely at the details, from the first showing to closing day.</p>
    <div class="hero-cta"><a class="btn" href="/contact">Talk to ${esc(A.firstName)}</a><a class="btn btn-ghost" href="/buyers">Buying</a><a class="btn btn-ghost" href="/sellers">Selling</a></div>
    <div class="chips">${["First-time buyers", "Downsizers", "Investors", "Rentals", "Multi-unit", "Commercial"].map((t) => `<span class="chip">${t}</span>`).join("")}</div>`}
  </div>
  <div class="hero-card">
    ${A.headshot ? portrait() : `<div class="portrait">${initials}</div>`}
    <div class="cap"><b>${esc(A.name)}</b>${confirm(A.title, "Title")} · ${esc(SITE.brokerage.name)}${SITE.draft && !A.headshot ? `<br>${confirm(null, "Headshot")}` : ""}</div>
  </div>
</div></section>

${SITE.features.mls ? `<section><div class="wrap">
  <div class="section-head"><div><div class="eyebrow">New on the market</div><h2>Latest Ottawa listings</h2></div><a class="btn btn-ghost btn-sm" href="/search">View all homes</a></div>
  ${mlsError ? `<p class="meta">Listings are temporarily unavailable. <a href="/contact">Ask me directly</a>, and I'll send you what's available.</p>`
    : `<div class="grid">${featured.map(listingCard).join("")}</div>`}
</div></section>` : ""}

<section class="section-soft"><div class="wrap">
  <div class="section-head"><div><div class="eyebrow">How I can help</div><h2>${SITE.features.mls ? "Buying or selling, start here" : "Buying, selling or investing, start here"}</h2></div></div>
  <div class="three">
    <a class="tile" href="/buyers"><div class="num">01 · BUYERS</div><h3>Buy with confidence</h3><p>From pre-approval to keys in hand: the steps, the real costs and what to watch for in Ottawa.</p></a>
    <a class="tile" href="/sellers"><div class="num">02 · SELLERS</div><h3>Sell for the right price</h3><p>Pricing based on real comparable sales, a strong launch, and an offer strategy that protects you.</p></a>
    ${SITE.features.mls ? `<a class="tile" href="/search"><div class="num">03 · SEARCH</div><h3>Every listing, one place</h3><p>Search all Ottawa homes for sale by neighbourhood, price and size, on a map or as a list.</p></a>`
      : `<a class="tile" href="/contact"><div class="num">03 · INVESTORS &amp; RENTALS</div><h3>Invest, rent or go commercial</h3><p>Rental and multi-unit properties, commercial space and leases, assessed with an engineer's eye for the building itself.</p></a>`}
  </div>
</div></section>

<section class="city-band" style="background-image:url('/media/ottawa-skyline.webp')" role="img" aria-label="Ottawa skyline with Parliament Hill, seen across the Ottawa River">
  <div class="wrap"><div class="city-band-text"><div class="eyebrow">Where I work</div><h2>Ottawa, from Westboro to Orléans</h2>
  <p>${esc(SITE.areas.join(" · "))}</p></div></div>
  <span class="photo-credit">Photo: ${esc(SITE.photoCredits[0].author)}, <a href="/terms#photo-credits">${esc(SITE.photoCredits[0].licence)}</a></span>
</section>

<section><div class="wrap about-grid">
  <div class="portrait-box">${portrait("")}</div>
  <div>
    <div class="eyebrow">Meet ${esc(A.firstName)}</div>
    <h2>Local knowledge, honest advice</h2>
    <p class="lead">${esc(A.firstName)} is a full-time ${esc(A.title)} with ${esc(SITE.brokerage.name)} in Ottawa, helping clients buy, sell and rent residential and commercial properties.</p>
    <p>With a background in Civil Engineering, he pays attention to construction and the details that matter when you're evaluating a property. He works in ${esc(A.languages.join(", ").replace(/, ([^,]*)$/, " and $1"))}.</p>
    <a class="btn btn-ghost" href="/about">More about ${esc(A.firstName)}</a>
  </div>
</div></section>

${ownListingsSection(extra.listings || [])}

${reviewsStrip(extra.reviews, extra.testimonials || [])}

${latestPostsSection(extra.posts || [])}

${ctaBand()}`;
  return page({
    title: "",
    description: SITE.features.mls ? `${A.name}, Ottawa real estate. Search every Ottawa home for sale, and get local advice on buying and selling.`
      : `${A.name}, ${A.title} with ${SITE.brokerage.name} in Ottawa. Straightforward guidance for buyers, sellers, renters and investors.`,
    path: "/",
    body,
  });
}

// ---------- Search ----------
export function searchPage(c, result, mlsError) {
  const opt = (v, label, cur) => `<option value="${v}"${String(cur ?? "") === String(v) ? " selected" : ""}>${label}</option>`;
  const prices = [300000, 400000, 500000, 600000, 700000, 800000, 1000000, 1250000, 1500000, 2000000];
  const qs = (over) => {
    const p = new URLSearchParams();
    for (const k of ["q", "area", "type", "minprice", "maxprice", "minbeds", "minbaths", "sort"]) if (c[k]) p.set(k, c[k]);
    for (const [k, v] of Object.entries(over)) p.set(k, v);
    return "/search?" + p;
  };
  const { listings = [], total = 0, pages = 1 } = result || {};
  const pager = pages > 1 ? `<nav class="pager" aria-label="Pages">${c.page > 1 ? `<a href="${qs({ page: c.page - 1 })}">← Prev</a>` : ""}<span>Page ${c.page} of ${pages}</span>${c.page < pages ? `<a href="${qs({ page: c.page + 1 })}">Next →</a>` : ""}</nav>` : "";
  const mapData = listings.filter((l) => l.lat && l.lng).map((l) => ({ id: l.mlsId, lat: l.lat, lng: l.lng, p: money(l.price), a: l.address }));
  const body = `
<section class="page-head" style="padding-bottom:8px"><div class="wrap">
  <div class="eyebrow">MLS® listing search</div>
  <h1 style="font-size:clamp(1.8rem,3.4vw,2.6rem)">Homes for sale in Ottawa</h1>
</div></section>
<section style="padding-top:12px"><div class="wrap">
  <form class="filters" action="/search">
    <label class="q">Search<input name="q" value="${esc(c.q)}" placeholder="Street, neighbourhood or MLS®"></label>
    <label>Area<select name="area">${opt("", "All Ottawa", c.area)}${SITE.areas.map((a) => opt(esc(a), esc(a), c.area)).join("")}</select></label>
    <label>Type<select name="type">${opt("", "Any", c.type)}${opt("RES", "House", c.type)}${opt("CND", "Condo", c.type)}</select></label>
    <label>Min price<select name="minprice">${opt("", "No min", c.minprice)}${prices.map((p) => opt(p, money(p), c.minprice)).join("")}</select></label>
    <label>Max price<select name="maxprice">${opt("", "No max", c.maxprice)}${prices.map((p) => opt(p, money(p), c.maxprice)).join("")}</select></label>
    <label>Beds<select name="minbeds">${opt("", "Any", c.minbeds)}${[1, 2, 3, 4, 5].map((n) => opt(n, n + "+", c.minbeds)).join("")}</select></label>
    <button class="btn" type="submit">Search</button>
  </form>
  ${mlsError ? `<p class="form-msg err">Listing search is temporarily unavailable. Please try again shortly, or <a href="/contact">contact me</a> for current listings.</p>` : `
  <div class="results-bar">
    <strong>${total.toLocaleString("en-CA")} home${total === 1 ? "" : "s"}</strong>
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
      <select aria-label="Sort" onchange="location.href=this.value" style="padding:8px 12px;border:1px solid var(--line);border-radius:999px;font:inherit;background:#fff">
        ${[["newest", "Newest"], ["price-asc", "Price: low to high"], ["price-desc", "Price: high to low"]].map(([v, l]) => `<option value="${qs({ sort: v, page: 1 })}"${c.sort === v ? " selected" : ""}>${l}</option>`).join("")}
      </select>
      <div class="toggle" role="group" aria-label="View"><button type="button" data-view="list" aria-pressed="true">List</button><button type="button" data-view="map" aria-pressed="false">Map</button></div>
    </div>
  </div>
  ${listings.length ? `<div id="list" class="grid">${listings.map(listingCard).join("")}</div><div id="map" hidden></div>` : `<p>No homes match those filters. Try widening the price range or area, or <a href="/contact">tell me what you're looking for</a> and I'll keep an eye out.</p>`}
  ${pager}`}
  <p class="disclaimer">Listing data is provided under the MLS® data licence and is deemed reliable but not guaranteed. Information is for consumers' personal, non-commercial use and may not be used for any purpose other than to identify prospective properties consumers may be interested in purchasing.${SITE.draft ? " " + confirm(null, "Exact PropTx/OREB display disclaimer from the signed data agreement") : ""}</p>
</div></section>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" crossorigin="">
<script>
(function(){
  var data=${JSON.stringify(mapData).replace(/</g, "\\u003c")},map,btns=document.querySelectorAll('.toggle button'),list=document.getElementById('list'),el=document.getElementById('map');
  if(!el)return;
  function show(v){btns.forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.view===v));});list.hidden=v==='map';el.hidden=v!=='map';
    if(v==='map'){if(!map){var s=document.createElement('script');s.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';s.onload=init;document.body.appendChild(s);}else map.invalidateSize();}}
  function init(){map=L.map('map');L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap contributors'}).addTo(map);
    var b=[];data.forEach(function(d){var m=L.marker([d.lat,d.lng]).addTo(map);m.bindPopup('<b>'+d.p+'</b><br>'+d.a.replace(/[<>&]/g,'')+'<br><a href="/listing/'+d.id+'">View home</a>');b.push([d.lat,d.lng]);});
    if(b.length)map.fitBounds(b,{padding:[30,30]});else map.setView([45.4215,-75.6972],11);}
  btns.forEach(function(b){b.addEventListener('click',function(){show(b.dataset.view);});});
})();
</script>`;
  const titleBits = [c.area, c.type === "CND" ? "Condos" : c.type === "RES" ? "Houses" : "Homes"].filter(Boolean);
  return page({
    title: `${titleBits.join(" ")} for Sale in Ottawa`,
    description: `Search ${c.area ? c.area + " " : ""}Ottawa homes for sale on MLS®. Filter by price, bedrooms and property type, with list and map views.`,
    path: "/search",
    body,
    noindex: c.page > 1 || !!c.q, // keep thin/duplicate result pages out of the index
  });
}

// ---------- Listing detail ----------
export function listingPage(l) {
  const facts = [
    ["Price", money(l.price)], ["Bedrooms", l.beds], ["Bathrooms", l.baths], ["Type", l.typeLabel], ["Style", l.style],
    ["Living area", l.sqft && `${l.sqft.toLocaleString("en-CA")} sq ft`], ["Parking", l.parking], ["Year built", l.yearBuilt],
    ["Lot", l.lotSize], ["Heating", l.heating], ["Cooling", l.cooling], ["Exterior", l.construction],
    ["Taxes", l.taxes && `${money(l.taxes)}${l.taxYear ? ` (${l.taxYear})` : ""}`], ["Condo fee", l.hoaFee && `${money(l.hoaFee)}/mo`],
    ["MLS®", l.mlsNumber], ["Area", l.mlsArea],
  ].filter(([, v]) => v != null && v !== "");
  const ph = l.photos || [];
  const body = `
<section style="padding-top:32px"><div class="wrap">
  <p class="meta"><a href="/search">← Back to search</a></p>
  ${ph.length ? `<div class="gallery${ph.length > 2 ? "" : " single"}"><img src="${esc(ph[0])}" alt="${esc(l.address)}" width="800" height="600">${ph.length > 2 ? `<div class="side"><img src="${esc(ph[1])}" alt="" loading="lazy"><img src="${esc(ph[2])}" alt="" loading="lazy"></div>` : ""}</div>` : ""}
  <div class="detail-grid">
    <div>
      <div class="price" style="font-size:2.2rem">${money(l.price)}</div>
      <h1 style="font-size:clamp(1.5rem,3vw,2.1rem);margin-top:4px">${esc(l.address)}</h1>
      <p class="meta">${esc([l.city, l.state, l.postal].filter(Boolean).join(", "))}${l.mlsNumber ? ` · MLS® ${esc(l.mlsNumber)}` : ""}</p>
      <dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
      ${l.remarks ? `<h2 style="font-size:1.4rem">About this home</h2><p style="color:var(--ink-2)">${esc(l.remarks)}</p>` : ""}
      ${l.virtualTour ? `<p><a class="btn btn-ghost btn-sm" href="${esc(l.virtualTour)}" rel="noopener nofollow" target="_blank">Virtual tour</a></p>` : ""}
      ${ph.length > 3 ? `<div class="gallery-all">${ph.slice(3, 40).map((u) => `<img src="${esc(u)}" alt="" loading="lazy" width="300" height="225">`).join("")}</div>` : ""}
      ${l.office ? `<p class="meta" style="margin-top:24px">Listing courtesy of <strong>${esc(l.office)}</strong>.</p>` : ""}
      <p class="disclaimer">${esc(l.disclaimer || "Information deemed reliable but not guaranteed.")}${l.modified ? ` Last updated ${esc(new Date(l.modified).toLocaleDateString("en-CA"))}.` : ""}</p>
    </div>
    <aside><div class="sticky-card">
      ${leadForm({ kind: "listing", listing: l, heading: `Ask ${A.firstName} about this home`, button: "Request info or a showing", messagePlaceholder: "I'd like to book a showing / know more about…" })}
      <p class="meta" style="margin-top:14px">Or call <a href="tel:${A.phoneHref}">${esc(A.phone)}</a></p>
    </div></aside>
  </div>
</div></section>${LEAD_FORM_JS}`;
  return page({
    title: `${l.address}, ${money(l.price)}`,
    description: `${l.beds != null ? l.beds + " bed, " : ""}${l.baths ? l.baths + " bath " : ""}${(l.typeLabel || "home").toLowerCase()} for sale at ${l.address}${l.city ? ", " + l.city : ""}. ${money(l.price)}. MLS® ${l.mlsNumber || ""}`,
    path: `/listing/${l.mlsId}`,
    body,
    head: ph[0] ? `<meta property="og:image" content="${esc(ph[0])}">` : "",
    schema: [{ "@context": "https://schema.org", "@type": "RealEstateListing", name: l.address, url: `${globalThis.__SITE_URL || ""}/listing/${l.mlsId}`, image: ph.slice(0, 5), offers: l.price ? { "@type": "Offer", price: l.price, priceCurrency: "CAD" } : undefined }],
  });
}

// ---------- About ----------
export function aboutPage(extra = {}) {
  const body = `
<section class="page-head"><div class="wrap about-grid">
  <div class="portrait-box">${portrait("")}</div>
  <div class="prose">
    <div class="eyebrow">About</div>
    <h1>${esc(A.name)}</h1>
    <p class="lead">${confirm(A.title, "Title")} · ${esc(SITE.brokerage.name)}</p>
    <p>I'm a full-time real estate ${esc(A.title)} with ${esc(SITE.brokerage.name)} in Ottawa. I help clients buy, sell and rent residential and commercial properties.</p>
    <p>My clients include first-time homebuyers, downsizers and investors, as well as people looking for rental, multi-unit or commercial properties. Whatever you're planning, my goal is the same: personalized, straightforward guidance, so you can make your decision with confidence.</p>
    <p>Before real estate, I studied Civil Engineering. That background gives me a strong interest in homes and construction, and in the details that matter when you're evaluating a property.</p>
    ${A.languages ? `<p><strong>Languages:</strong> ${esc(A.languages.join(", "))}</p>` : ""}
    <p><a class="btn" href="/contact">Work with ${esc(A.firstName)}</a></p>
    ${socialIcons()}
  </div>
</div></section>
${reviewsStrip(extra.reviews, extra.testimonials || [])}
${ctaBand()}`;
  return page({ title: "About", description: `Meet ${A.name}, ${A.title} with ${SITE.brokerage.name} in Ottawa. Civil Engineering background. English, Persian (Farsi) and Azeri.`, path: "/about", body,
    schema: [{ "@context": "https://schema.org", "@type": "Person", name: A.registeredName, alternateName: A.name, jobTitle: A.title, knowsLanguage: A.languages, worksFor: { "@type": "Organization", name: SITE.brokerage.name } }] });
}

// ---------- Guides ----------
function guide({ path, eyebrow, title, intro, steps, faqs, description, formKind, formHeading }) {
  const body = `
<section class="page-head"><div class="wrap prose">
  <div class="eyebrow">${esc(eyebrow)}</div>
  <h1>${esc(title)}</h1>
  <p class="lead">${intro}</p>
</div></section>
<section style="padding-top:0"><div class="wrap prose">
  ${steps.map((s, i) => `<h2><span style="color:var(--teal)">${String(i + 1).padStart(2, "0")}</span> ${esc(s.h)}</h2>${s.body}`).join("")}
  <h2>Common questions</h2>
  ${faqs.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("")}
</div></section>
<section class="section-soft"><div class="wrap">${leadForm({ kind: formKind, heading: formHeading, button: "Send" })}</div></section>
${LEAD_FORM_JS}`;
  return page({
    title, description, path, body,
    schema: [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }],
  });
}

export const buyersPage = () => guide({
  path: "/buyers", eyebrow: "Buyer's guide", title: "Buying a Home in Ottawa",
  description: "A step-by-step guide to buying a home in Ottawa: pre-approval, searching, offers, conditions, closing costs and moving in.",
  intro: "Here's how buying in Ottawa works from start to finish, what it really costs, and where I come in.",
  formKind: "buyer-guide", formHeading: "Tell me what you're looking for",
  steps: [
    { h: "Get pre-approved", body: "<p>Before you start viewing homes, talk to a lender or mortgage broker. A pre-approval tells you what you can borrow and holds a rate for a period of time. Lenders will qualify you at a higher \"stress test\" rate than your actual mortgage rate, so the number may be lower than you expect.</p><p>Down payment minimums: 5% on the first $500,000, 10% on the portion from $500,000 to $1.5 million, and 20% on homes over $1.5 million.</p>" },
    { h: "Sign on with your agent", body: "<p>In Ontario, you'll sign a buyer representation agreement with your agent's brokerage. It sets out what services you'll receive and how your agent is paid. You'll also receive RECO's Information Guide, which explains your rights as a buyer. Read both, and ask me anything.</p>" },
    { h: "Search and view homes", body: (SITE.features.mls ? "<p>Use the <a href=\"/search\">listing search</a> to browse, and tell me what matters most to you." : "<p>Tell me what matters most to you, and I'll send you matching homes as soon as they're listed.") + " I'll flag what the listing photos don't show: traffic, layout issues, signs of deferred maintenance, and how the price compares to recent sales nearby.</p>" },
    { h: "Make an offer", body: "<p>We'll decide on price, deposit, closing date and conditions together, based on the home and the competition. In multiple-offer situations, I'll walk you through the risks of going firm before you decide.</p>" },
    { h: "Clear your conditions", body: "<p>Common conditions are financing and a home inspection. For condos, a lawyer also reviews the status certificate. Once every condition is satisfied, the deal is firm.</p>" },
    { h: "Close and move in", body: "<p>Your lawyer handles the funds, title and registration. Budget for land transfer tax (first-time buyers may get up to $4,000 back), legal fees, title insurance and adjustments. <a href=\"/blog/first-home-ottawa-costs-beyond-down-payment\">See the full breakdown of closing costs</a>.</p>" },
  ],
  faqs: [
    { q: "How much do I need for closing costs?", a: "Plan for land transfer tax plus roughly a few thousand dollars for legal fees, title insurance, inspection and adjustments. Ottawa has no municipal land transfer tax, only the provincial one." },
    { q: "Do I pay my agent as a buyer?", a: "How your agent is paid is set out in your buyer representation agreement. Often it's covered from the seller's side of the transaction, but the agreement spells out exactly what happens in every case." },
    { q: "How long does it take to buy a home?", a: "With a pre-approval in hand, many buyers find a home within a few weeks to a few months. Closing is usually 30 to 90 days after a firm deal." },
  ],
});

export const sellersPage = () => guide({
  path: "/sellers", eyebrow: "Seller's guide", title: "Selling Your Home in Ottawa",
  description: "How to sell your Ottawa home for the right price: pricing on real comparable sales, preparation, marketing, offers and closing.",
  intro: "Selling well comes down to accurate pricing, a strong launch and careful negotiation. Here's how I approach each one.",
  formKind: "seller-guide", formHeading: "Ask for a no-obligation pricing review",
  steps: [
    { h: "Price on real evidence", body: "<p>I'll prepare a comparative market analysis based on recent sales of similar homes nearby, adjusted for condition, size and features, not on online estimates. Price it right from day one: overpriced homes sit, and stale listings sell for less.</p>" },
    { h: "Prepare the home", body: "<p>We'll walk through together and decide what's worth fixing, what to declutter, and whether staging or a pre-listing inspection makes sense. <a href=\"/blog/preparing-to-sell-ottawa-home-30-days\">See my 30-day prep plan</a>.</p>" },
    { h: "Launch strongly", body: "<p>Professional photography, a floor plan, a well-written MLS® listing, and promotion to buyers and agents. The first week on the market matters most, so everything is ready before we go live.</p>" },
    { h: "Showings and offers", body: "<p>We'll agree on a showing schedule and an offer strategy upfront. When offers come in, I'll go through each one with you: price, conditions, deposit and closing date. The highest number isn't always the best offer.</p>" },
    { h: "Firm up and close", body: "<p>Once the buyer's conditions are cleared, the sale is firm. Your lawyer handles the payout of your mortgage and the transfer on closing day. Then you hand over the keys.</p>" },
  ],
  faqs: [
    { q: "What is my home worth?", a: "It depends on recent comparable sales, your home's condition and current demand in your neighbourhood. Ask for a pricing review and I'll put together a written analysis for your home." },
    { q: "Should I buy first or sell first?", a: "It depends on your finances and on the market. Selling first gives you certainty on your budget, and buying first secures your next home. We can talk through the options, including bridge financing and closing dates that line up." },
    { q: "Do I need to stage my home?", a: "Not always. Many homes do well with decluttering, small repairs and good photos. Staging helps most with vacant homes and higher price points." },
  ],
});

// ---------- Contact ----------
export function contactPage(sent = false, error = false) {
  const body = `
<section class="page-head"><div class="wrap about-grid" style="grid-template-columns:1fr 1fr">
  <div>
    <div class="eyebrow">Contact</div>
    <h1>Let's talk</h1>
    <p class="lead">Whether you're ready to move or just exploring, send me a note and I'll get back to you promptly.</p>
    <p><strong>Phone:</strong> <a href="tel:${A.phoneHref}">${esc(A.phone)}</a><br>
    <strong>Email:</strong> <a href="mailto:${esc(A.email)}">${esc(A.email)}</a><br>
    <strong>Office:</strong> ${esc(SITE.brokerage.name)}, ${esc(SITE.brokerage.address)}</p>
  </div>
  <div>${sent ? '<p class="form-msg ok">Thanks! Your message is on its way. Expect a reply soon.</p>' : ""}${error ? `<p class="form-msg err">Your message couldn't be sent. Please call ${esc(A.phone)} or email ${esc(A.email)}.</p>` : ""}
  ${leadForm({ kind: "contact", button: "Send message", messagePlaceholder: "Tell me a little about what you're planning…" })}</div>
</div></section>${LEAD_FORM_JS}`;
  return page({ title: "Contact", description: `Contact ${A.name}, Ottawa real estate. Call ${A.phone} or send a message.`, path: "/contact", body });
}

// ---------- Legal ----------
export function privacyPage() {
  const body = `<section class="page-head"><div class="wrap prose"><h1>Privacy Policy</h1>
  <p>This website is operated by ${esc(A.registeredName)}, ${esc(A.title)}, ${esc(SITE.brokerage.name)}, Brokerage. We respect your privacy and handle personal information in line with Canada's <em>Personal Information Protection and Electronic Documents Act</em> (PIPEDA).</p>
  <h2>What we collect</h2><p>When you submit a form, we collect the details you provide (name, email, phone and message), the listing you asked about, and technical information such as your IP address and browser type, which helps us prevent spam.</p>
  <h2>How we use it</h2><p>To respond to your inquiry and provide real estate services you request. If you tick the marketing box, we'll also send you market updates and listings. You can unsubscribe at any time, and we keep a record of your consent as required by Canada's Anti-Spam Legislation (CASL).</p>
  <h2>Sharing</h2><p>We don't sell your information. It's stored with service providers that help us run this website and deliver email, and it's shared with ${esc(SITE.brokerage.name)} where required for brokerage records.</p>
  <h2>Your choices</h2><p>To access, correct or delete your information, or to withdraw consent, email <a href="mailto:${esc(A.email)}">${esc(A.email)}</a>.</p>
  <h2>Visit statistics</h2><p>We count visits to our pages ourselves, to see which content is useful. This uses no cookies, and we don't store your IP address or anything that identifies you. If the site shows Google reviews, those are loaded from Google.</p>
  </div></section>`;
  return page({ title: "Privacy Policy", description: "How this website collects and uses personal information.", path: "/privacy", body });
}

export function termsPage() {
  const body = `<section class="page-head"><div class="wrap prose"><h1>Terms of Use</h1>
  <p>Content on this website is for general information only and isn't legal, tax or financial advice.</p>
  ${SITE.features.mls ? `<h2>Listing information</h2><p>Listing data is provided under licence through the MLS® System. It's deemed reliable but not guaranteed, and is for consumers' personal, non-commercial use to identify properties they may be interested in purchasing. Listings may be held by brokerages other than ${esc(SITE.brokerage.name)}. The listing brokerage is shown on each listing.</p>` : ""}
  <h2>Trademarks</h2><p>MLS®, Multiple Listing Service®, REALTOR® and the associated logos are trademarks of The Canadian Real Estate Association.</p>
  <h2 id="photo-credits">Photo credits</h2>
  <ul>${SITE.photoCredits.map((c) => `<li><a href="${esc(c.source)}" target="_blank" rel="noopener">${esc(c.title)}</a> by ${esc(c.author)}, licensed under <a href="${esc(c.licenceUrl)}" target="_blank" rel="noopener">${esc(c.licence)}</a> (${esc(c.changes)}).</li>`).join("")}</ul>
  <p>All other photographs are provided by ${esc(A.name)}.</p>
  </div></section>`;
  return page({ title: "Terms of Use", description: `Terms of use for the website of ${A.name}, ${A.title} with ${SITE.brokerage.name} in Ottawa, including trademarks and photo credits.`, path: "/terms", body });
}

export function notFoundPage() {
  const body = `<section class="page-head"><div class="wrap prose"><div class="eyebrow">404</div><h1>That page isn't here</h1>
  <p class="lead">It may have moved.</p><p><a class="btn" href="/">Home</a> <a class="btn btn-ghost" href="/contact">Contact ${esc(A.firstName)}</a></p></div></section>`;
  return page({ title: "Page not found", description: "Page not found.", path: "/404", body, noindex: true });
}
