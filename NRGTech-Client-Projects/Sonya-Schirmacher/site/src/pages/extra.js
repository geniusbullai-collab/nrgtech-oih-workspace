// Testimonials (Google reviews + on-site testimonials) and the agent's own listings.
import { SITE } from "../config.js";
import { page, esc, confirm } from "../layout.js";
import { money } from "../mls.js";
import { leadForm, LEAD_FORM_JS, ctaBand } from "./components.js";
import { TESTIMONIAL_CONSENT } from "../store.js";

const A = SITE.agent;
const stars = (n) => `<span class="stars" role="img" aria-label="${n} out of 5 stars">${"★".repeat(Math.round(n || 0))}<span class="stars-off">${"★".repeat(5 - Math.round(n || 0))}</span></span>`;

const googleCard = (v) => `<figure class="quote">
  <div class="q-head">${v.photo ? `<img src="${esc(v.photo)}" alt="" width="40" height="40" loading="lazy" referrerpolicy="no-referrer">` : ""}
    <div><cite>${esc(v.author)}</cite><div class="q-meta">${stars(v.rating)} ${esc(v.when)}</div></div><span class="g-badge" title="Review posted on Google">Google</span></div>
  <p>${esc(v.text)}</p>
</figure>`;
const siteCard = (t) => `<figure class="quote">
  <div class="q-head"><div><cite>${esc(t.name)}</cite><div class="q-meta">${t.rating ? stars(t.rating) : ""} ${esc(t.relation || "")}</div></div></div>
  <p>${esc(t.body)}</p>
</figure>`;

export const ratingLine = (g) => g.rating
  ? `<p class="g-rating">${stars(Number(g.rating))} <strong>${esc(g.rating)}</strong> from ${esc(g.count)} Google review${Number(g.count) === 1 ? "" : "s"}</p>` : "";

// Home + About: a short strip that leads to the full page.
export function reviewsStrip(g, site) {
  const cards = [...g.reviews.slice(0, 3).map(googleCard), ...site.slice(0, 3).map(siteCard)].slice(0, 3);
  if (!cards.length && !g.rating) return "";
  return `<section><div class="wrap">
  <div class="section-head"><div><div class="eyebrow">Client stories</div><h2>What clients say</h2></div><div class="hero-cta" style="margin:0"><a class="btn btn-sm" href="${esc(g.writeUrl)}" target="_blank" rel="noopener">Review ${esc(A.firstName)} on Google</a><a class="btn btn-ghost btn-sm" href="/testimonials">All reviews</a></div></div>
  ${ratingLine(g)}
  ${cards.length ? `<div class="three">${cards.join("")}</div>` : `<p>Read what ${esc(A.firstName)}'s clients say on <a href="${esc(g.mapsUrl)}" target="_blank" rel="noopener">Google</a>, or <a href="/testimonials">share your own experience</a>.</p>`}
</div></section>`;
}

export function testimonialsPage(g, site, state = {}) {
  const body = `
<section class="page-head"><div class="wrap">
  <div class="eyebrow">Testimonials</div>
  <h1>What clients say about working with ${esc(A.firstName)}</h1>
  ${ratingLine(g)}
  <p class="hero-cta" style="margin:8px 0 0"><a class="btn" href="${esc(g.writeUrl)}" target="_blank" rel="noopener">Review ${esc(A.firstName)} on Google</a><a class="btn btn-ghost" href="#share">Share your experience here</a></p>
</div></section>

<section style="padding-top:8px"><div class="wrap">
  <div class="section-head"><h2>Google reviews</h2>${g.mapsUrl ? `<a class="btn btn-ghost btn-sm" href="${esc(g.mapsUrl)}" target="_blank" rel="noopener">See all on Google</a>` : ""}</div>
  ${g.reviews.length ? `<div class="three">${g.reviews.map(googleCard).join("")}</div>`
    : `<p>Read ${esc(A.firstName)}'s reviews on <a href="${esc(g.mapsUrl)}" target="_blank" rel="noopener">her Google profile</a>, or leave one with the button above.</p>`}
</div></section>

${site.length ? `<section class="section-soft"><div class="wrap">
  <div class="section-head"><h2>From ${esc(A.firstName)}'s clients</h2>${SITE.brokerage.testimonialsUrl ? `<a class="btn btn-ghost btn-sm" href="${esc(SITE.brokerage.testimonialsUrl)}" target="_blank" rel="noopener">More on Royal LePage ↗</a>` : ""}</div>
  <div class="three">${site.map(siteCard).join("")}</div>
</div></section>` : ""}

<section id="share"><div class="wrap about-grid" style="grid-template-columns:1fr 1fr">
  <div>
    <div class="eyebrow">Your turn</div>
    <h2>Worked with ${esc(A.firstName)}? Share your experience</h2>
    <p class="lead">A Google review helps other buyers and sellers find ${esc(A.firstName)}. If you'd rather not use Google, leave your testimonial here instead.</p>
    <p><a class="btn" href="${esc(g.writeUrl)}" target="_blank" rel="noopener">Write a Google review</a></p>
    <p class="meta">Testimonials left here are reviewed before they appear on the site.</p>
  </div>
  <div>
    ${state.sent ? `<p class="form-msg ok">Thank you! Your testimonial has been received and will appear once it's reviewed.</p>` : ""}
    ${state.error ? `<p class="form-msg err">${esc(state.error)}</p>` : ""}
    <form class="form" method="post" action="/testimonials">
      <label>Your name<input name="name" required maxlength="80" autocomplete="name" placeholder="e.g. Sarah K."></label>
      <label>Email (not published)<input name="email" type="email" required maxlength="160" autocomplete="email"></label>
      <label>How did ${esc(A.firstName)} help you? (optional)<input name="relation" maxlength="80" placeholder="e.g. Bought our first home in Stittsville"></label>
      <label>Rating<select name="rating"><option value="5">★★★★★ Excellent</option><option value="4">★★★★ Very good</option><option value="3">★★★ Good</option><option value="2">★★ Fair</option><option value="1">★ Poor</option></select></label>
      <label>Your testimonial<textarea name="body" required minlength="20" maxlength="1500"></textarea></label>
      <label class="hp" aria-hidden="true">Leave empty<input name="website" tabindex="-1" autocomplete="off"></label>
      <label class="check"><input type="checkbox" name="consent" value="1" required> <span>${esc(TESTIMONIAL_CONSENT)}</span></label>
      ${globalThis.__TURNSTILE_SITEKEY ? `<div class="cf-turnstile" data-sitekey="${esc(globalThis.__TURNSTILE_SITEKEY)}"></div>` : ""}
      <button class="btn" type="submit">Submit testimonial</button>
    </form>
  </div>
</div></section>${LEAD_FORM_JS}`;
  return page({
    title: "Testimonials", path: "/testimonials", body,
    description: `Client reviews and testimonials for ${A.name}, ${A.title} with ${SITE.brokerage.name} in Ottawa.`,
  });
}

// ---------- Listings ----------
const STATUS_LABEL = { active: "", sold: "Sold", leased: "Leased" };
export const listingPrice = (l) => (l.price == null ? "Contact for price" : money(l.price) + (l.deal === "lease" ? "/month" : ""));
const listingMeta = (l) => [l.beds != null && `${l.beds} bed`, l.baths != null && `${l.baths} bath`, l.sqft && `${Number(l.sqft).toLocaleString("en-CA")} sq ft`, l.type].filter(Boolean).join(" · ");

export const ownListingCard = (l) => `<a class="card" href="/listings/${esc(l.slug)}">
  <div class="card-img">${l.photos[0] ? `<img src="${esc(l.photos[0])}" alt="${esc(l.address)}" loading="lazy" width="400" height="300">` : `<div class="no-photo">Photos coming soon</div>`}
    ${STATUS_LABEL[l.status] ? `<span class="badge">${STATUS_LABEL[l.status]}</span>` : l.deal === "lease" ? `<span class="badge badge-soft">For lease</span>` : ""}</div>
  <div class="card-body">
    <div class="price">${listingPrice(l)}</div>
    <div class="addr">${esc(l.address)}</div>
    <div class="meta">${esc(listingMeta(l))}${l.city ? ` · ${esc(l.city)}` : ""}</div>
    ${l.mls_number ? `<div class="mlsno">MLS® ${esc(l.mls_number)}</div>` : ""}
  </div>
</a>`;

export function ownListingsSection(listings) {
  const active = listings.filter((l) => l.status === "active").slice(0, 3);
  if (!active.length) return "";
  return `<section><div class="wrap">
  <div class="section-head"><div><div class="eyebrow">For sale &amp; for lease</div><h2>${esc(A.firstName)}'s listings</h2></div><a class="btn btn-ghost btn-sm" href="/listings">All listings</a></div>
  <div class="grid">${active.map(ownListingCard).join("")}</div>
</div></section>`;
}

export function ownListingsPage(listings) {
  const active = listings.filter((l) => l.status === "active"), past = listings.filter((l) => l.status !== "active");
  const body = `
<section class="page-head"><div class="wrap">
  <div class="eyebrow">Listings</div>
  <h1>${esc(A.firstName)}'s listings</h1>
  <p class="lead">Properties currently listed by ${esc(A.name)} with ${esc(SITE.brokerage.name)}.</p>
</div></section>
<section style="padding-top:8px"><div class="wrap">
  ${active.length ? `<div class="grid">${active.map(ownListingCard).join("")}</div>`
    : `<div class="callout"><strong>No active listings right now.</strong> New listings appear here as soon as they come to market. Looking for something specific? <a href="/contact">Tell ${esc(A.firstName)} what you need</a> and she'll send you matching properties.</div>`}
  ${SITE.externalListingsUrl ? `<p style="margin-top:28px"><a class="btn btn-ghost" href="${esc(SITE.externalListingsUrl)}" target="_blank" rel="noopener">Search all Ottawa listings on ${esc(A.firstName)}'s Royal LePage page</a></p>` : ""}
</div></section>
${past.length ? `<section class="section-soft"><div class="wrap"><div class="section-head"><h2>Recently sold &amp; leased</h2></div><div class="grid">${past.map(ownListingCard).join("")}</div></div></section>` : ""}
${ctaBand("Thinking of selling?", `Find out how ${A.firstName} would price and market your property.`)}`;
  return page({ title: "Listings", path: "/listings", body, description: `Properties for sale and for lease listed by ${A.name}, ${SITE.brokerage.name}, Ottawa.` });
}

export function ownListingPage(l) {
  const facts = [["Price", listingPrice(l)], ["Status", l.status === "active" ? (l.deal === "lease" ? "For lease" : "For sale") : STATUS_LABEL[l.status]], ["Bedrooms", l.beds], ["Bathrooms", l.baths],
    ["Type", l.type], ["Living area", l.sqft && `${Number(l.sqft).toLocaleString("en-CA")} sq ft`], ["MLS®", l.mls_number]].filter(([, v]) => v != null && v !== "");
  const ph = l.photos;
  const where = [l.city, "ON", l.postal].filter(Boolean).join(", ");
  const body = `
<section style="padding-top:32px"><div class="wrap">
  <p class="meta"><a href="/listings">← All listings</a></p>
  ${ph.length ? `<div class="gallery${ph.length > 2 ? "" : " single"}"><img src="${esc(ph[0])}" alt="${esc(l.address)}" width="800" height="600">${ph.length > 2 ? `<div class="side"><img src="${esc(ph[1])}" alt="" loading="lazy"><img src="${esc(ph[2])}" alt="" loading="lazy"></div>` : ""}</div>` : ""}
  <div class="detail-grid">
    <div>
      <div class="price" style="font-size:2.2rem">${listingPrice(l)}</div>
      <h1 style="font-size:clamp(1.5rem,3vw,2.1rem);margin-top:4px">${esc(l.address)}</h1>
      <p class="meta">${esc(where)}</p>
      <dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
      ${l.description ? `<h2 style="font-size:1.4rem">About this property</h2>${esc(l.description).split(/\n\s*\n/).map((p) => `<p style="color:var(--ink-2)">${p.replace(/\n/g, "<br>")}</p>`).join("")}` : ""}
      ${l.external_url ? `<p><a class="btn btn-ghost btn-sm" href="${esc(l.external_url)}" target="_blank" rel="noopener">Full listing details and all photos</a></p>` : ""}
      ${ph.length > 3 ? `<div class="gallery-all">${ph.slice(3).map((u) => `<img src="${esc(u)}" alt="" loading="lazy" width="300" height="225">`).join("")}</div>` : ""}
      <p class="meta" style="margin-top:24px">Listed by ${esc(A.registeredName || A.name)}, ${esc(A.title)}, ${esc(SITE.brokerage.name)}, Brokerage.</p>
      <p class="disclaimer">Information is believed to be accurate but is not guaranteed and should be independently verified.</p>
    </div>
    <aside><div class="sticky-card">
      ${leadForm({ kind: "listing", listing: { mlsNumber: l.mls_number, address: l.address }, heading: `Ask ${A.firstName} about this property`, button: "Request info or a showing", messagePlaceholder: "I'd like to book a showing / know more about…" })}
      <p class="meta" style="margin-top:14px">Or call <a href="tel:${A.phoneHref}">${esc(A.phone)}</a></p>
    </div></aside>
  </div>
</div></section>${LEAD_FORM_JS}`;
  return page({
    title: `${l.address}, ${l.city || "Ottawa"}`, path: `/listings/${l.slug}`, body,
    description: `${listingMeta(l)} ${l.deal === "lease" ? "for lease" : "for sale"} at ${l.address}, ${l.city || "Ottawa"}. ${listingPrice(l)}. Listed by ${A.name}, ${SITE.brokerage.name}.`,
    head: ph[0] ? `<meta property="og:image" content="${esc(ph[0].startsWith("/") ? (globalThis.__SITE_URL || "") + ph[0] : ph[0])}">` : "",
    schema: [{ "@context": "https://schema.org", "@type": "RealEstateListing", name: l.address, url: `${globalThis.__SITE_URL || ""}/listings/${l.slug}`, image: ph.slice(0, 5), offers: l.price ? { "@type": "Offer", price: l.price, priceCurrency: "CAD" } : undefined }],
  });
}
