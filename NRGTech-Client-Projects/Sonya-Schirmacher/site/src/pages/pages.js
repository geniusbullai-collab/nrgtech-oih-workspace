import { SITE } from "../config.js";
import { page, esc, confirm, socialIcons } from "../layout.js";
import { leadForm, LEAD_FORM_JS, ctaBand } from "./components.js";
import { reviewsStrip, ownListingCard } from "./extra.js";
import { latestPostsSection } from "./blog.js";
import { COMMUNITY_CONTENT } from "../content/communities.js";
import { MOTIFS, MOTIF_TINT } from "../content/motifs.js";

const A = SITE.agent;
const RLP = SITE.externalListingsUrl;
const portrait = (w = 600) => `<img src="${esc(A.headshot)}" alt="${esc(A.name)}" width="${w}" height="${w}">`;
const community = (slug) => SITE.communities.find((c) => c.slug === slug);
const ic = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONS = {
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M14 9l2 2"/>',
  sign: '<path d="M4 21V4M4 5h14l-3 4 3 4H4"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5.5 5.5"/>',
  arrow: '<path d="M7 17 17 7M9 7h8v8"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
};
const BUDGETS = ["Under $500K", "$500K to $750K", "$750K to $1M", "$1M to $1.5M", "Over $1.5M"];

// Animated community graphic (content/motifs.js) on its soft brand tint.
const motif = (slug) => `<div class="mo" style="background:${MOTIF_TINT[slug]}">${MOTIFS[slug]}</div>`;

// Community card (Airbnb-style card with the animated graphic in place of a photo).
export const communityCard = (c) => {
  const k = COMMUNITY_CONTENT[c.slug] || {};
  return `<a class="acard" href="/communities/${c.slug}">
  <div class="img">${MOTIFS[c.slug] ? motif(c.slug) : `<div class="ph" aria-hidden="true">${esc(c.name.split(" ")[0])}</div>`}
    ${c.home ? `<span class="fav">Sonya's home town</span>` : ""}</div>
  <div class="t">${esc(c.name)}</div><div class="s">${esc(k.card || "")}</div>
</a>`;
};

const propertySearchBand = () => RLP ? `<section><div class="wrap"><div class="band navy">
  <div><div class="eyebrow" style="color:#FF8A97">Property search</div><h2>Search every home for sale in Ottawa</h2>
  <p>Browse all current MLS® listings, with maps, photos and saved searches, on ${esc(A.firstName)}'s free Royal LePage property search. Found one you like? ${esc(A.firstName)} can book the showing.</p></div>
  <div style="display:flex;flex-wrap:wrap;gap:10px"><a class="btn" href="${esc(RLP)}" target="_blank" rel="noopener">Start your search ↗</a><a class="btn btn-ghost" href="/contact">Ask ${esc(A.firstName)}</a></div>
</div></div></section>` : "";

// ---------- Home ----------
export function homePage(_featured, _err, extra = {}) {
  const active = (extra.listings || []).filter((l) => l.status === "active").slice(0, 8);
  const body = `
<section class="hero"><div class="wrap hero-grid">
  <div class="hero-intro">
    <div class="eyebrow">${esc(SITE.brand.tagline)}</div>
    <h1>${esc(A.name)}</h1>
    <p class="hero-role">${confirm(A.title, "Title")} · ${esc(SITE.brokerage.name)}</p>
    <p class="lead">Born and raised in Ottawa and Kanata, ${esc(A.firstName)} lives in Stittsville and helps clients buy and sell across Ottawa's west end, downtown and the Ottawa Valley. After 25 years in client-focused high-tech sales, she listens first and stays with you from the first call to closing day.</p>
  </div>
  <div class="hero-rest">
    <ul class="services">
      <li><a href="/buyers">${ic(ICONS.key)}<span><b>Buying</b>First homes, move-ups, condos and cottages</span></a></li>
      <li><a href="/sellers">${ic(ICONS.sign)}<span><b>Selling</b>Pricing, preparation, marketing and negotiation</span></a></li>
      <li><a href="/home-evaluation">${ic(ICONS.chart)}<span><b>Free home evaluation</b>What your home could sell for today</span></a></li>
      <li><a href="/second-homes-abroad">${ic(ICONS.globe)}<span><b>Second homes abroad</b>Connections in Costa Rica, Mexico and Florida</span></a></li>
    </ul>
    <div class="hero-cta"><a class="btn" href="tel:${A.phoneHref}">Call ${esc(A.phone)}</a><a class="btn btn-ghost" href="/contact">Send a message</a>${RLP ? `<a class="btn btn-ghost" href="${esc(RLP)}" target="_blank" rel="noopener">Browse listings ↗</a>` : ""}</div>
    <p class="meta">${esc(A.languages.join(" and "))} · ${esc(A.hours)}</p>
  </div>
  <div class="hero-photo">${portrait(700)}<span class="tag">Stittsville local · Wir sprechen Deutsch</span></div>
</div></section>

${active.length ? `<section style="padding-top:12px"><div class="wrap">
  <div class="section-head"><h2>${esc(A.firstName)}'s listings</h2><a class="more" href="/listings">Show all</a></div>
  <div class="row scroll">${active.map(ownListingCard).join("")}</div>
</div></section>` : ""}

${propertySearchBand()}

<section><div class="wrap">
  <div class="section-head"><div><h2>Communities ${esc(A.firstName)} knows well</h2><p class="meta" style="margin:4px 0 0">From her home town of Stittsville to the Ottawa River and the Valley.</p></div><a class="more" href="/communities">All communities</a></div>
  <div class="row scroll">${SITE.communities.map(communityCard).join("")}</div>
</div></section>



${reviewsStrip(extra.reviews, extra.testimonials || [])}



<section><div class="wrap"><div class="band red">
  <div><h2>Thinking of selling?</h2><p style="color:var(--ink-2);margin:0">Find out what your home could sell for in today's market. Free, with no obligation.</p></div>
  <div><a class="btn" href="/home-evaluation">Get my home evaluation</a></div>
</div></div></section>

${latestPostsSection(extra.posts || [])}
${ctaBand()}`;
  return page({
    title: "",
    description: `${A.name}, ${A.title} with ${SITE.brokerage.name}. Buy or sell a home in Stittsville, Kanata, Nepean, downtown Ottawa, Arnprior and the Ottawa Valley.`,
    path: "/", body,
  });
}

// ---------- Communities ----------
export function communitiesPage() {
  const body = `
<section class="page-head"><div class="wrap">
  <div class="eyebrow">Communities</div>
  <h1>Where ${esc(A.firstName)} helps clients buy and sell</h1>
  <p class="lead">${esc(A.firstName)} lives in Stittsville and has sold homes across Ottawa's west end, downtown and the Ottawa Valley. She also works in ${esc(SITE.alsoServes.join(", ").replace(/, ([^,]*)$/, " and $1"))}.</p>
</div></section>
<section style="padding-top:8px"><div class="wrap"><div class="row">${SITE.communities.map(communityCard).join("")}</div></div></section>
${propertySearchBand()}
${ctaBand("Not sure where to look?", `Tell ${A.firstName} what matters to you (commute, schools, space, budget) and she'll suggest where to start.`)}`;
  return page({ title: "Communities", path: "/communities", body,
    description: `Ottawa communities ${A.name} knows well: Stittsville, Kanata, Nepean, downtown Ottawa, Arnprior, Pakenham, Constance Bay and White Lake.` });
}

export function communityPage(slug, params = new URLSearchParams()) {
  const c = community(slug), k = COMMUNITY_CONTENT[slug];
  if (!c || !k) return null;
  const others = SITE.communities.filter((o) => o.slug !== slug).slice(0, 4);
  const intent = params.get("intent") === "both" ? "both" : "buy";
  const body = `
<section style="padding-top:28px"><div class="wrap">
  <p class="meta"><a href="/communities">Communities</a> › ${esc(c.name)}</p>
  <h1>Living in ${esc(c.name)}</h1>
  <div class="c-hero">${MOTIFS[slug] ? motif(slug) : `<div class="ph big" aria-hidden="true">${esc(c.name)}</div>`}</div>
</div></section>
<section style="padding-top:28px"><div class="wrap split">
  <div class="prose">
    <p class="lead">${esc(k.intro)}</p>
    ${k.sections.map(([h, p]) => `<h2>${esc(h)}</h2><p>${esc(p)}</p>`).join("")}
    <div class="callout"><strong>${esc(A.firstName)} in ${esc(c.name)}</strong><br>${esc(k.sonya)}</div>
    <h2>Common questions</h2>
    ${k.faqs.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join("")}
    ${RLP ? `<p><a class="btn btn-ghost" href="${esc(RLP)}" target="_blank" rel="noopener">Search homes for sale ↗</a> <a class="btn btn-ghost" href="/home-evaluation?area=${slug}">What's my home worth?</a></p>` : ""}
  </div>
  <aside id="ask"><div class="sticky-card">
    ${leadForm({ kind: "community", heading: `Get ${c.name} listings from ${A.firstName}`, button: "Send me listings",
      hidden: { area: c.name, intent: intent === "both" ? "Buy and sell" : "Buy" },
      extra: `<label>Budget<select name="budget"><option value="">Not sure yet</option>${BUDGETS.map((b) => `<option${params.get("budget") === b ? " selected" : ""}>${b}</option>`).join("")}</select></label>`,
      messageLabel: "What are you looking for? (optional)", messagePlaceholder: "Bedrooms, must-haves, timing…" })}
  </div></aside>
</div></section>
<section class="section-soft"><div class="wrap">
  <div class="section-head"><h2>Other communities</h2><a class="more" href="/communities">All communities</a></div>
  <div class="row scroll">${others.map(communityCard).join("")}</div>
</div></section>
${LEAD_FORM_JS}`;
  return page({ title: `${c.name} Real Estate`, path: `/communities/${slug}`, body,
    description: `Living in ${c.name}: the lifestyle, the homes and what to know before you buy or sell, from ${A.name}, ${SITE.brokerage.name}.`,
    schema: [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: k.faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }] });
}

// ---------- Home evaluation ----------
export function homeEvaluationPage(params = new URLSearchParams()) {
  const area = community(params.get("area"));
  const opt = (v) => `<option>${v}</option>`;
  const body = `
<section class="page-head"><div class="wrap split">
  <div class="prose">
    <div class="eyebrow">Home evaluation</div>
    <h1>What's my home worth?</h1>
    <p class="lead">Get a free, no-obligation evaluation of your home from ${esc(A.firstName)}, based on recent sales of similar homes nearby, not an automated online estimate.</p>
    <h2>How it works</h2>
    <ol><li>Tell ${esc(A.firstName)} about your home using the form.</li><li>She reviews recent comparable sales and current competition in your area.</li><li>She contacts you with a price range and, if you like, visits to fine-tune it.</li></ol>
    <p class="meta">An evaluation is an opinion of market value for planning a sale. It is not an appraisal.</p>
  </div>
  <div><div class="sticky-card">
    ${leadForm({ kind: "home-evaluation", heading: "Tell Sonya about your home", button: "Request my evaluation",
      extra: `<label>Property address<input name="address" required maxlength="200" autocomplete="street-address"></label>
  <div class="two"><label>Area<select name="area"><option value="">Select</option>${SITE.communities.map((c) => `<option${area && area.slug === c.slug ? " selected" : ""}>${esc(c.name)}</option>`).join("")}<option>Other</option></select></label>
  <label>Property type<select name="property_type"><option value="">Select</option>${["Detached", "Semi-detached", "Townhouse", "Condo apartment", "Cottage / waterfront", "Rural / acreage", "Other"].map(opt).join("")}</select></label></div>
  <div class="two"><label>Bedrooms<select name="beds"><option value="">Select</option>${["1", "2", "3", "4", "5+"].map(opt).join("")}</select></label>
  <label>Bathrooms<select name="baths"><option value="">Select</option>${["1", "1.5", "2", "2.5", "3+"].map(opt).join("")}</select></label></div>
  <label>When are you thinking of selling?<select name="timeline"><option value="">Select</option>${["Within 3 months", "3 to 6 months", "6 to 12 months", "Just curious"].map(opt).join("")}</select></label>`,
      messageLabel: "Anything else? (optional)", messagePlaceholder: "Renovations, finished basement, lot size…" })}
  </div></div>
</div></section>${LEAD_FORM_JS}`;
  return page({ title: "What's My Home Worth?", path: "/home-evaluation", body,
    description: `Free, no-obligation home evaluation in Stittsville, Kanata, Nepean and Ottawa from ${A.name}, ${SITE.brokerage.name}.` });
}

// ---------- Second homes abroad ----------
export function abroadPage() {
  const places = [
    ["Costa Rica", "Beach towns and mountain retreats on the Pacific coast and beyond."],
    ["Riviera Maya, Mexico", "Cancún, Tulum and Playa del Carmen on the Caribbean coast."],
    ["Tampa Bay, Florida", "Gulf Coast sunshine, a favourite with Canadian snowbirds."],
  ];
  const body = `
<section class="page-head"><div class="wrap">
  <div class="eyebrow">Second homes abroad</div>
  <h1>Dreaming of a place in the sun?</h1>
  <p class="lead">${esc(A.firstName)} loves to travel and has trusted connections in Costa Rica, Mexico and Florida. If you're thinking about a second home outside Canada, she can introduce you to the right people there.</p>
</div></section>
<section style="padding-top:8px"><div class="wrap"><div class="three">
  ${places.map(([t, s]) => `<div class="tile"><h3 style="margin-top:0">${esc(t)}</h3><p>${esc(s)}</p></div>`).join("")}
</div>
<div class="callout" style="max-width:760px"><strong>How it works.</strong> ${esc(A.firstName)} is registered to trade in real estate in Ontario. For properties outside Canada, she refers you to local professionals she knows and stays in touch to help you through the process. Buying abroad has its own rules on ownership, taxes and financing, so get independent legal and tax advice in both countries.</div>
</div></section>
<section class="section-soft"><div class="wrap">
  ${leadForm({ kind: "abroad", heading: "Tell Sonya where you'd like to be", button: "Send",
    extra: `<label>Destination<select name="destination"><option value="">Select</option>${places.map(([t]) => `<option>${esc(t)}</option>`).join("")}<option>Somewhere else</option></select></label>`,
    messagePlaceholder: "Budget, timing, and how you'd use the home…" })}
</div></section>${LEAD_FORM_JS}`;
  return page({ title: "Second Homes Abroad", path: "/second-homes-abroad", body,
    description: `Thinking of a second home in Costa Rica, Mexico or Florida? ${A.name} can connect you with trusted local professionals.` });
}

// ---------- About ----------
export function aboutPage(extra = {}) {
  // Her own bio, as supplied in her intake (2026-10-19); spelling only.
  const bio = [
    "Sonya was born and raised in Ottawa and Kanata and graduated from the University of Ottawa with a Bachelor of Commerce degree. After 25 successful years in high technology sales and 6 years as a Holistic Nutritionist both at a cancer clinic and her own private clinic, Sonya’s passion for buying real estate drew her into a career as a Realtor.",
    "Her extensive background in client management and customer service as well as her excellent communication and listening skills makes her a trusted advisor in making the right real estate decisions. She is very motivated and dependable under pressure.",
    "Sonya resides in Stittsville and knows the Stittsville and Kanata market well. She also has experience selling in Nepean, Arnprior, Pakenham, White Lake, Crestview, Orléans, Rockland and downtown Ottawa. And if you would like to buy a second home outside Canada, Sonya has connections in Costa Rica, Cancún/Tulum/Playa del Carmen in Mexico and the Tampa Bay area in Florida.",
    "During her leisure time, Sonya loves to travel the world, is an animal sitter and activist and attends Tony Robbins seminars. Please give her a call at 613-327-4512. Thanks!",
  ];
  const body = `
<section class="page-head"><div class="wrap about-grid">
  <div class="portrait-box">${portrait()}</div>
  <div class="prose">
    <div class="eyebrow">About</div>
    <h1>${esc(A.name)}</h1>
    <p class="lead">${confirm(A.title, "Title")} · ${esc(SITE.brokerage.name)}</p>
    ${bio.map((p) => `<p>${esc(p)}</p>`).join("")}
    <div class="facts-row"><span><b>Languages</b> ${esc(A.languages.join(", "))}</span><span><b>Hours</b> ${esc(A.hours)}</span></div>
    <p class="hero-cta"><a class="btn" href="tel:${A.phoneHref}">Call ${esc(A.phone)}</a><a class="btn btn-ghost" href="/contact">Send a message</a></p>
    ${socialIcons()}
  </div>
</div></section>
${reviewsStrip(extra.reviews, extra.testimonials || [])}
${ctaBand()}`;
  return page({ title: "About Sonya", path: "/about", body,
    description: `Meet ${A.name}, ${A.title} with ${SITE.brokerage.name}. Raised in Ottawa and Kanata, lives in Stittsville. English and German.`,
    schema: [{ "@context": "https://schema.org", "@type": "Person", name: A.registeredName, jobTitle: A.title, knowsLanguage: A.languages, worksFor: { "@type": "Organization", name: SITE.brokerage.name } }] });
}

// ---------- Guides ----------
function guide({ path, eyebrow, title, intro, steps, faqs, description, formKind, formHeading }) {
  const body = `
<section class="page-head"><div class="wrap prose">
  <div class="eyebrow">${esc(eyebrow)}</div>
  <h1>${esc(title)}</h1>
  <p class="lead">${intro}</p>
</div></section>
<section style="padding-top:0"><div class="wrap split">
  <div class="prose">
    ${steps.map((s, i) => `<h2><span style="color:var(--red)">${i + 1}.</span> ${esc(s.h)}</h2>${s.body}`).join("")}
    <h2>Common questions</h2>
    ${faqs.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("")}
  </div>
  <aside><div class="sticky-card">${leadForm({ kind: formKind, heading: formHeading, button: "Send" })}</div></aside>
</div></section>
${LEAD_FORM_JS}`;
  return page({ title, description, path, body,
    schema: [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }] });
}

export const buyersPage = () => guide({
  path: "/buyers", eyebrow: "Buying", title: "Buying a Home with Sonya",
  description: `What buying a home in Ottawa involves, step by step, and how ${A.name} helps buyers in Stittsville, Kanata and the Ottawa area.`,
  intro: `Whether it's your first home, a move up or a place by the water, here's what the process looks like and where ${esc(A.firstName)} comes in.`,
  formKind: "buyer-guide", formHeading: "Tell Sonya what you're looking for",
  steps: [
    { h: "Start with a conversation", body: `<p>${esc(A.firstName)} starts by listening: where you want to live, what you need in a home, your timeline and your budget. That shapes everything that follows.</p>` },
    { h: "Know your budget", body: "<p>Speak with a lender or mortgage broker for a pre-approval, so you know your price range and can act quickly. Remember to budget for closing costs as well as your down payment.</p>" },
    { h: "Find the right homes", body: `<p>${RLP ? `Browse every listing on <a href="${esc(RLP)}" target="_blank" rel="noopener">${esc(A.firstName)}'s property search</a>, and tell` : "Tell"} ${esc(A.firstName)} what you like. She'll book showings and point out what the photos don't show.</p>` },
    { h: "Make a strong offer", body: "<p>Together you'll decide on price, deposit, conditions and closing date, based on comparable sales and how much competition there is for the home.</p>" },
    { h: "Conditions and closing", body: "<p>Typical conditions are financing and a home inspection; rural homes add well and septic checks, condos a status certificate review. Once conditions are met, your lawyer handles the closing and you get your keys.</p>" },
  ],
  faqs: [
    { q: "How much should I budget for closing costs?", a: "Plan for Ontario land transfer tax (first-time buyers may qualify for a rebate), legal fees, title insurance, a home inspection and adjustments. Your lawyer can give you an estimate." },
    { q: "How is a buyer's agent paid?", a: "It's set out in the buyer representation agreement you sign with the brokerage, which explains the services you'll receive and how the agent is paid." },
    { q: "Can you help me buy outside Ottawa?", a: "Yes. Sonya also helps buyers in Arnprior, Pakenham, Constance Bay and White Lake, and can connect you with contacts for a second home in Costa Rica, Mexico or Florida." },
  ],
});

export const sellersPage = () => guide({
  path: "/sellers", eyebrow: "Selling", title: "Selling Your Home with Sonya",
  description: `How ${A.name} helps you sell your home in Stittsville, Kanata and the Ottawa area: pricing, preparation, marketing and negotiation.`,
  intro: `Selling well comes down to the right price, a home that shows at its best, and careful negotiation. Here's how ${esc(A.firstName)} handles each step.`,
  formKind: "seller-guide", formHeading: "Ask Sonya about selling",
  steps: [
    { h: "Price it right", body: `<p>${esc(A.firstName)} reviews recent sales of similar homes nearby and today's competition to recommend a price. <a href="/home-evaluation">Request a free home evaluation</a> to get started.</p>` },
    { h: "Prepare to show", body: "<p>A walkthrough to decide what's worth fixing, decluttering or staging, so your home makes a great first impression online and in person.</p>" },
    { h: "Market it widely", body: "<p>Professional photos, a clear MLS® listing, social media and her network of buyers and agents, all ready before you go live.</p>" },
    { h: "Review the offers", body: "<p>She'll go through each offer with you: price, conditions, deposit and closing date. The highest price isn't always the best offer.</p>" },
    { h: "Firm up and close", body: "<p>Once conditions are cleared the sale is firm. Your lawyer takes care of the rest, and you hand over the keys on closing day.</p>" },
  ],
  faqs: [
    { q: "What is my home worth?", a: "It depends on recent comparable sales, your home's condition and current demand. Request a free home evaluation and Sonya will prepare one for your home." },
    { q: "Should I buy first or sell first?", a: "Selling first gives you certainty about your budget; buying first secures your next home. Sonya can talk through both, including matching closing dates." },
    { q: "When is the best time to sell?", a: "Spring is often busy, but the right time depends on your plans and on how many similar homes are for sale. Sonya can show you the current numbers for your area." },
  ],
});

// ---------- Contact ----------
export function contactPage(sent = false, error = false) {
  const body = `
<section class="page-head"><div class="wrap split">
  <div>
    <div class="eyebrow">Contact</div>
    <h1>Let's talk</h1>
    <p class="lead">Call, text or send a message. ${esc(A.firstName)} replies seven days a week.</p>
    <dl class="facts" style="max-width:520px">
      <div><dt>Phone or text</dt><dd><a href="tel:${A.phoneHref}">${esc(A.phone)}</a></dd></div>
      <div><dt>Email</dt><dd><a href="mailto:${esc(A.email)}">${esc(A.email)}</a></dd></div>
      <div><dt>Hours</dt><dd>${esc(A.hours)}</dd></div>
      <div><dt>Office</dt><dd>${esc(SITE.brokerage.name)}<br>${esc(SITE.brokerage.address)}</dd></div>
    </dl>
    ${socialIcons()}
  </div>
  <div><div class="sticky-card">${sent ? '<p class="form-msg ok">Thanks! Your message is on its way.</p>' : ""}${error ? `<p class="form-msg err">Your message couldn't be sent. Please call ${esc(A.phone)} or email ${esc(A.email)}.</p>` : ""}
  ${leadForm({ kind: "contact", heading: "Send a message", button: "Send message", messagePlaceholder: "Tell Sonya a little about what you're planning…" })}</div></div>
</div></section>${LEAD_FORM_JS}`;
  return page({ title: "Contact", description: `Contact ${A.name}, ${SITE.brokerage.name}. Call or text ${A.phone}, ${A.hours}.`, path: "/contact", body });
}

// ---------- Legal ----------
export function privacyPage() {
  const body = `<section class="page-head"><div class="wrap prose"><h1>Privacy Policy</h1>
  <p>This website is operated by ${esc(A.registeredName)}, ${esc(A.title)}, ${esc(SITE.brokerage.name)}, Brokerage. We respect your privacy and handle personal information in line with Canada's <em>Personal Information Protection and Electronic Documents Act</em> (PIPEDA).</p>
  <h2>What we collect</h2><p>When you submit a form, we collect the details you provide (such as your name, email, phone, property details and message) and technical information such as your IP address and browser type, which helps us prevent spam.</p>
  <h2>How we use it</h2><p>To respond to your request and provide the real estate services you ask for. If you tick the marketing box, we'll also send you market updates and listings. You can unsubscribe at any time, and we keep a record of your consent as required by Canada's Anti-Spam Legislation (CASL).</p>
  <h2>Sharing</h2><p>We don't sell your information. It's stored with service providers that help us run this website and deliver email, and shared with ${esc(SITE.brokerage.name)} where required for brokerage records.</p>
  <h2>Your choices</h2><p>To access, correct or delete your information, or to withdraw consent, email <a href="mailto:${esc(A.email)}">${esc(A.email)}</a>.</p>
  <h2>Visit statistics</h2><p>We count visits to our pages ourselves, to see which content is useful. This uses no cookies, and we don't store your IP address or anything that identifies you. Google reviews shown on this site are loaded from Google. The Property search link takes you to a Royal LePage website, which has its own privacy policy.</p>
  </div></section>`;
  return page({ title: "Privacy Policy", description: "How this website collects and uses personal information.", path: "/privacy", body });
}

export function termsPage() {
  const body = `<section class="page-head"><div class="wrap prose"><h1>Terms of Use</h1>
  <p>Content on this website is for general information only and isn't legal, tax or financial advice. Community descriptions are general and may change; please verify details that matter to your decision.</p>
  <h2>Trademarks</h2><p>MLS®, Multiple Listing Service®, REALTOR® and the associated logos are trademarks of The Canadian Real Estate Association.</p>
  <h2 id="photo-credits">Photo credits</h2>
  ${SITE.photoCredits.length ? `<ul>${SITE.photoCredits.map((c) => `<li><a href="${esc(c.source)}" target="_blank" rel="noopener">${esc(c.title)}</a> by ${esc(c.author)}, licensed under <a href="${esc(c.licenceUrl)}" target="_blank" rel="noopener">${esc(c.licence)}</a>${c.changes ? ` (${esc(c.changes)})` : ""}.</li>`).join("")}</ul>` : ""}
  <p>Photographs are provided by ${esc(A.name)}. The community illustrations were created for this website.</p>
  </div></section>`;
  return page({ title: "Terms of Use", description: `Terms of use for the website of ${A.name}, ${SITE.brokerage.name}, including trademarks and photo credits.`, path: "/terms", body });
}

export function notFoundPage() {
  const body = `<section class="page-head"><div class="wrap prose"><div class="eyebrow">404</div><h1>That page isn't here</h1>
  <p class="lead">It may have moved.</p><p class="hero-cta"><a class="btn" href="/">Home</a> <a class="btn btn-ghost" href="/contact">Contact ${esc(A.firstName)}</a></p></div></section>`;
  return page({ title: "Page not found", description: "Page not found.", path: "/404", body, noindex: true });
}

// MLS search is off for Sonya (no IDX); kept as stubs so the shared router compiles.
export const searchPage = () => notFoundPage();
export const listingPage = () => notFoundPage();
