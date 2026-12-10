/* A2 website (2026-10-27): NRG Agent + Digital Foundation site. Prices come only from OFFER_2027.
   Served at /preview/* (noindex, unlinked) until A2_LIVE is switched on. Source: nrg-ai/src/a2_site.js,
   inserted by scripts/patch_a2_site.py. No backslashes inside the page templates (template-literal gotcha). */
const A2_LIVE = true; /* switched on 2026-10-27 after the user approved the previews */
const A2_PAGES = ["/", "/nrg-agent", "/digital-foundation", "/pricing", "/teams-and-brokerages"];

function a2Href(p, pv) {
  if (!pv) return p;
  const hash = p.indexOf("#") >= 0 ? p.slice(p.indexOf("#")) : "";
  const q = p.indexOf("?") >= 0 ? p.slice(p.indexOf("?"), hash ? p.indexOf("#") : undefined) : "";
  const base = p.split("#")[0].split("?")[0] || "/";
  if (A2_PAGES.indexOf(base) < 0) return p;
  return (base === "/" ? "/preview/home" : "/preview" + base) + q + hash;
}

function a2Money(x) { return offerMoney(Math.round(Number(x) * 100) / 100); }

/* Monthly and annual prices for a line, MLS® data included. CSS shows one of the two. */
function a2PriceHtml(monthly, annual, mlsMonthly, opts) {
  const o = opts || {};
  const mls = Number(mlsMonthly) || 0;
  const m = Number(monthly) + mls;
  const a = Number(annual) + mls * OFFER_2027.mlsData.billedMonthsPerYear;
  const unit = o.unit || "mo";
  return `<span class="a2-pm">${a2Money(m)}<small>/${unit}</small></span><span class="a2-pa">${a2Money(a)}<small>/yr</small></span>`;
}

function a2Mls(seg) { return OFFER_2027.mlsData.monthly[offerSegment(seg)]; }

function a2MlsNote(seg) {
  return `Includes the ${a2Money(a2Mls(seg))}/mo MLS® data connection, billed every month.`;
}

const A2_CATEGORIES = [
  { key: "website", short: "Websites", name: "Website Design & Development", blurb: "Mobile-first agent, team and office sites on our real estate framework, hosted and secured." },
  { key: "mls", short: "MLS® integration", name: "MLS® & Data Integrations", blurb: "MLS® listing search on your site through your own feed, with sold data where your board's feed provides it, plus e-sign, booking and payment connections." },
  { key: "crm", short: "CRM & automation", name: "CRM Build & Automation", blurb: "A CRM built for real estate, with pipelines, CASL consent records and automated nurture." },
  { key: "seo", short: "SEO & GEO", name: "SEO, GEO & Technical Optimization", blurb: "Local SEO, Google Business Profile, and GEO so AI answer engines can find and cite you." },
  { key: "content", short: "Content & marketing", name: "Content & Marketing", blurb: "Blog posts, social, newsletters, market reports and reels, written in your voice." },
  { key: "ads", short: "Digital advertising", name: "Digital Advertising", blurb: "Google and Meta campaigns and listing boosts, with ad spend passed through at cost." },
  { key: "branding", short: "Branding & creative", name: "Branding & Creative", blurb: "Logo, palette and templates, plus a creative studio for flyers and presentations." },
  { key: "ai_tools", short: "AI tools", name: "AI Tools for Real Estate", blurb: "Website chat concierge, instant home evaluation and AI drafting, for your site and your content." },
  { key: "compliance", short: "Compliance", name: "Compliance & Data Handling", blurb: "CASL and PIPEDA built in: consent, unsubscribe handling, policies and audits." },
  { key: "analytics", short: "Analytics", name: "Analytics & Reporting", blurb: "One dashboard for traffic, leads, sources and ad results, with a monthly report." },
  { key: "support", short: "Support", name: "Ongoing Support & Maintenance", blurb: "Care and Priority plans for updates, health checks and strategy." }
];

function a2CategoryServices(key) { return OFFER_2027.services.filter(function(s) { return s.categoryKey === key; }); }
function a2CategoryFrom(key, seg) {
  const prices = a2CategoryServices(key).map(function(s) { return offerServicePrice(s.id, seg); });
  return prices.length ? Math.min.apply(null, prices) : null;
}

const A2_TIER_POINTS = {
  "solo-assist": ["Drafts first replies to new leads from your site and lead emails", "A morning brief: today's showings, follow-ups and new leads", "Drafts emails and texts in your voice, sent with one tap", "Works with Follow Up Boss and your calendar"],
  "solo-pro": ["Everything in Assist", "Live MLS® search, and sold data where your board's feed provides it", "Valuations with a CMA report, in minutes", "New-listing alerts matched to your buyers"],
  "team": ["NRG Agent Pro for 5 agents", "Invite your agents from the app", "Lead routing with a 15-minute no-reply hand-off", "Team Today, leaderboard, goals and GCI", "Shared team facts in every agent's assistant", "Extra agents " + offerMoney(OFFER_2027.segments.team.extraSeat) + "/mo each, up to " + OFFER_2027.segments.team.maxAgents],
  "brokerage": ["NRG Agent Pro for 15 agents", "Teams inside the office, each with a team lead", "Office Today with a compliance review queue", "Audit log, office report and routing by team", "Extra agents " + offerMoney(OFFER_2027.segments.brokerage.extraSeat) + "/mo each, up to " + OFFER_2027.segments.brokerage.maxAgents]
};

/* R2 (2026-11-25, Roozbeh): Team and Brokerage NRG Agent (plans and the packages that include it) are sold through a demo until both are
   fully deployed: their cards show the price and a "Book a demo" button (CALENDLY_EVENT_URL), never Subscribe or the trial. Solo unchanged. */
function a2DemoOnly(segment) { void segment; return false; } /* 2026-12-04: every NRG Agent plan is built and sells again (Team 2026-12-03, Brokerage 2026-12-04); a demo stays an option, never a gate */
function a2DemoHref(calendly) { return calendly || "/nrg-ai"; }
function a2TierCard(t, pv, opts) {
  const o = opts || {};
  const mls = t.mls ? a2Mls(t.segment) : 0;
  const points = (A2_TIER_POINTS[t.id] || []).map(a2Li).join("");
  const fine = t.mls ? a2MlsNote(t.segment) : "No MLS® data. Add it any time by moving to Pro.";
  const summary = String(t.summary).split("MLS®").join("MLS").split("MLS").join("MLS®");
  return `<div class="a2-card${o.featured ? " featured" : ""}">
      ${o.featured ? '<span class="a2-badge">Full service</span>' : '<span class="a2-badge a2-badge-quiet">' + escapeHtml(OFFER_2027.segments[t.segment].label) + "</span>"}
      <h3 class="a2-card-title">${escapeHtml(t.name)}</h3>
      <p class="a2-card-sub">${escapeHtml(summary)}</p>
      <div class="a2-price">${a2PriceHtml(t.monthly, t.annual, mls)}</div>
      <div class="a2-fine">${escapeHtml(fine)}</div>
      <ul class="a2-list">${points}</ul>
      ${a2DemoOnly(t.segment)
        ? `<a class="btn ${o.featured ? "btn-primary" : "btn-ghost"} a2-card-cta" href="${escapeHtml(a2DemoHref(o.calendly))}">Book a demo</a>
      <div class="a2-cta-note">Plus tax. ${escapeHtml(OFFER_2027.segments[t.segment].label)} plans start with a 30-minute demo; we set the account up with your agents.</div>`
        : `<form method="post" action="/checkout" class="a2-buy">
        <input type="hidden" name="segment" value="${t.segment}"><input type="hidden" name="agent" value="${t.id}"><input type="hidden" name="billing" value="monthly" class="a2-bill-input">
        <button type="submit" class="btn ${o.featured ? "btn-primary" : "btn-ghost"} a2-card-cta">Subscribe</button>
      </form>
      <div class="a2-cta-note">Plus tax. Or <a href="${a2Href("/nrg-agent#waitlist", pv)}">start the ${OFFER_2027.terms.trialDays}-day free trial</a> first.</div>`}
    </div>`;
}

/* 2026-11-28 claims clean-up: a "Planned:" bullet gets a muted open-circle marker and muted text, never the live tick. */
function a2Li(text) {
  const s = String(text == null ? "" : text);
  return (s.indexOf("Planned:") === 0 ? '<li class="a2-planned">' : "<li>") + escapeHtml(s) + "</li>";
}

function a2EnterpriseCard(pv, calendly) {
  return `<div class="a2-card">
      <span class="a2-badge a2-badge-quiet">Enterprise</span>
      <h3 class="a2-card-title">NRG Agent Enterprise</h3>
      <p class="a2-card-sub">More than ${OFFER_2027.segments.brokerage.maxAgents} agents, several offices, or integrations built for you.</p>
      <div class="a2-price"><span class="a2-custom">Custom</span></div>
      <div class="a2-fine">Priced on agents, offices and integrations.</div>
      <ul class="a2-list"><li>Everything in Brokerage</li><li class="a2-planned">Planned: multi-office routing and reporting</li><li>Custom integrations and data exports</li><li>Named account manager</li></ul>
      <a class="btn btn-ghost a2-card-cta" href="${escapeHtml(calendly || "/nrg-ai")}">Talk to us</a>
    </div>`;
}

function a2PackageCard(p, pv, calendly) {
  const mls = p.usesMls ? a2Mls(p.segment) : 0;
  const hl = p.highlights.map(a2Li).join("");
  const featured = p.id.slice(-6) === "growth";
  return `<div class="a2-card a2-pkg${featured ? " featured" : ""}">
      <div class="a2-pkg-top">${p.agent ? '<span class="a2-badge">+ NRG Agent</span>' : '<span class="a2-badge a2-badge-quiet">Foundation only</span>'}</div>
      <h3 class="a2-card-title">${escapeHtml(p.displayName)}</h3>
      <p class="a2-card-sub"><b>${escapeHtml(p.tagline)}.</b> ${escapeHtml(p.description)}</p>
      <div class="a2-price">${a2PriceHtml(p.monthly, p.annual, mls)}</div>
      <div class="a2-fine">${p.usesMls ? escapeHtml(a2MlsNote(p.segment)) : "No MLS® data needed."}</div>
      <ul class="a2-list">${hl}</ul>
      ${p.agent && a2DemoOnly(p.segment)
        ? `<a class="btn ${featured ? "btn-primary" : "btn-ghost"} a2-card-cta" href="${escapeHtml(a2DemoHref(calendly))}">Book a demo</a>
      <div class="a2-cta-note">Plus tax. Starts with a 30-minute demo; we set the bundle up with your team. <a href="/nrg-ai?package=${encodeURIComponent(p.id)}">Ask NRG AI</a></div>`
        : p.agent
        ? `<a class="btn ${featured ? "btn-primary" : "btn-ghost"} a2-card-cta" href="${a2Href("/nrg-agent#waitlist", pv)}">Start free trial</a>
      <div class="a2-cta-note">Start with the NRG Agent trial; we set the bundle up with you after. <a href="/nrg-ai?package=${encodeURIComponent(p.id)}">Ask NRG AI</a></div>`
        : `<form method="post" action="/checkout" class="a2-buy">
        <input type="hidden" name="segment" value="${p.segment}"><input type="hidden" name="package" value="${p.id}"><input type="hidden" name="billing" value="monthly" class="a2-bill-input">
        <button type="submit" class="btn ${featured ? "btn-primary" : "btn-ghost"} a2-card-cta">Subscribe</button>
      </form>
      <div class="a2-cta-note">Plus tax. <a href="/nrg-ai?package=${encodeURIComponent(p.id)}">Questions? Ask NRG AI</a></div>`}
    </div>`;
}

function a2ServiceRows(seg) {
  return A2_CATEGORIES.map(function(c, i) {
    const rows = a2CategoryServices(c.key).map(function(s) {
      const price = offerServicePrice(s.id, seg);
      const tags = [];
      if (s.includedWithWebsiteOrCrm) tags.push("Free with a website or CRM");
      if (s.minimumMonths) tags.push(s.minimumMonths + "-month minimum on monthly billing");
      const tagHtml = tags.map(function(t) { return '<span class="a2-tag">' + escapeHtml(t) + "</span>"; }).join("");
      return `<div class="a2-svc">
          <div><label class="a2-add"><input type="checkbox" name="service" value="${s.id}"><span class="a2-svc-name">${escapeHtml(s.name)}</span></label><div class="a2-svc-inc">${escapeHtml(s.includes)}</div>${tagHtml ? '<div class="a2-tags">' + tagHtml + "</div>" : ""}</div>
          <div class="a2-svc-price">${a2PriceHtml(price, offerAnnual(price), 0, { unit: s.perUnit ? "listing/mo" : "mo" })}</div>
        </div>`;
    }).join("");
    const mlsRow = c.key !== "mls" ? "" : `<div class="a2-svc">
          <div><div class="a2-svc-name a2-svc-auto">MLS® data connection (${escapeHtml(OFFER_2027.mlsData.provider)})</div><div class="a2-svc-inc">Added automatically with Listing Search. Your own feed, shared by NRG Agent and your website. One per account. Billed every month; the annual discount does not apply.</div></div>
          <div class="a2-svc-price"><span class="a2-pm">${a2Money(a2Mls(seg))}<small>/mo</small></span><span class="a2-pa">${a2Money(a2Mls(seg) * OFFER_2027.mlsData.billedMonthsPerYear)}<small>/yr</small></span></div>
        </div>`;
    return `<div class="a2-svc-group" id="svc-${c.key}">
        <div class="a2-svc-head"><span class="a2-num">${String(i + 1).padStart(2, "0")}</span><h3>${escapeHtml(c.name)}</h3></div>
        ${rows}${mlsRow}
      </div>`;
  }).join("");
}

/* ---------- icons ---------- */
const A2_ICONS = {
  website: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/>',
  crm: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9" r="2.4"/><path d="M15.8 14.2c2.3.2 4 1.8 4.7 4.8"/>',
  mls: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5h4v5"/>',
  email: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
  sms: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 10h8M8 13h5"/>',
  whatsapp: '<path d="M4.5 19.5 5.6 16A8 8 0 1 1 8.4 18.6z"/><path d="M9.3 8.8c.3 2.6 2.4 4.8 5 5.4l1.1-1.2-1.8-1-1 .7c-1-.5-1.8-1.3-2.2-2.3l.7-.9-.9-1.8z"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  chat: '<path d="M12 3.5l1.7 4.3 4.3 1.7-4.3 1.7L12 15.5l-1.7-4.3L6 9.5l4.3-1.7z"/><path d="M18.5 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
  shield: '<path d="M12 3 4.5 6v6c0 4.4 3.2 7.8 7.5 9 4.3-1.2 7.5-4.6 7.5-9V6z"/><path d="m8.8 12 2.2 2.2 4.4-4.4"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  leaf: '<path d="M12 3c3 3.2 4.5 6.2 4.5 9a4.5 4.5 0 0 1-9 0C7.5 9.2 9 6.2 12 3z"/><path d="M12 21v-7"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>'
};
function a2Icon(name) {
  return `<svg class="a2-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${A2_ICONS[name] || ""}</svg>`;
}

/* ---------- shared sections ---------- */
function a2ShotsHtml() {
  const shots = [
    ["shot-chat.webp", "Chat", "Tell it about a client, ask for a to-do, a draft or the land transfer tax. It keeps the record."],
    ["shot-today.webp", "Today", "Your calendar, what's overdue, what's waiting for your tap, and the texts and emails that came in."],
    ["shot-setup.webp", "Set up", "Connect your mail, calendar, CRM and texting number yourself, a step each."]
  ];
  return '<div class="a2-shots">' + shots.map(function(s) { return '<figure class="a2-shot"><img src="/assets/' + s[0] + '" width="375" height="812" loading="lazy" alt="NRG Agent ' + s[1] + ' screen"><figcaption><b>' + s[1] + '</b> ' + escapeHtml(s[2]) + '</figcaption></figure>'; }).join("") + '</div>';
}
function a2PhoneHtml() {
  return `<div class="a2-phone" aria-label="Example NRG Agent conversation" role="img">
    <div class="a2-screen">
      <div class="a2-app-top">${MESH_ICON_SVG}<span>NRG Agent</span><em>now</em></div>
      <div class="a2-bub ai" style="--d:.2s"><b>Good morning.</b> Three showings today, the first at 10:30. Two new leads came in overnight, and I drafted a reply to each.</div>
      <div class="a2-bub ai" style="--d:.9s">The Hendersons emailed asking for a second viewing. Want me to draft a reply?</div>
      <div class="a2-bub me" style="--d:1.6s">Yes. And pull comps for 42 Maple, 3 bed semi.</div>
      <div class="a2-bub ai" style="--d:2.4s">Six sales nearby in the last 90 days. Your CMA draft is ready to review.</div>
      <div class="a2-chips" style="--d:3.1s"><span>Send replies</span><span>Open CMA</span><span>Today's route</span></div>
      <div class="a2-input">Message NRG Agent</div>
    </div>
  </div>`;
}

const A2_DAY = [
  ["7:30", "Morning brief", "Showings, follow-ups due and replies waiting for your tap, before your coffee."],
  ["9:10", "New website lead", "A buyer asks about a listing. NRG Agent saves the client, adds a to‑do and drafts a reply to send."],
  ["11:45", "Between showings", "Ask for sold comps on the street you're standing on (Pro, where your board's feed has them). A CMA draft is waiting when you're back in the car."],
  ["14:00", "Follow-ups", "Clients who went quiet show up on Today. Ask, and a friendly nudge is drafted in your voice."],
  ["18:30", "Text from a buyer", "A buyer texts about condo fees or offer dates. Tap Reply and a draft from your notes is ready to send."],
  ["21:00", "Day wrap", "What got done, what's waiting on you, and tomorrow's first move."]
];
function a2DayHtml() {
  return `<div class="a2-day">${A2_DAY.map(function(d) {
    return `<div class="a2-day-item"><div class="a2-time">${d[0]}</div><h3>${escapeHtml(d[1])}</h3><p>${escapeHtml(d[2])}</p></div>`;
  }).join("")}</div>`;
}

const A2_INTEGRATIONS = [
  ["website", "Your website", "Leads from your site's forms"],
  ["crm", "Your CRM", "Follow Up Boss, with others to follow"],
  ["mls", "MLS® data", "Your own feed via " + OFFER_2027.mlsData.provider],
  ["email", "Email", "Outlook today, Gmail sending coming soon"],
  ["sms", "Text messages", "Two-way texting"],
  ["whatsapp", "WhatsApp", "Planned, after Meta approval"],
  ["calendar", "Calendar", "Google and Outlook calendars"],
  ["shield", "Mailchimp", "Newsletter consent, kept in sync"]
];
function a2IntegrationsHtml() {
  return `<div class="a2-int">${A2_INTEGRATIONS.map(function(x) {
    return `<div class="a2-int-tile">${a2Icon(x[0])}<div><b>${escapeHtml(x[1])}</b><span>${escapeHtml(x[2])}</span></div></div>`;
  }).join("")}</div>
  <p class="a2-note">Live today, except WhatsApp, which is planned, and sending from Gmail, which is coming soon. Founding members help decide what comes next.</p>`;
}

const A2_PILLARS = [
  ["shield", "CASL built in", "Every contact carries a consent record, and nothing goes to a client who has opted out."],
  ["lock", "PIPEDA-minded", "Client data is used for your business only, and you can export it any time."],
  ["mls", "Your own MLS® feed", "Listing data comes through your own board-approved feed, never scraped."],
  ["leaf", "Made in Ottawa", "Built by a Canadian team, priced in Canadian dollars, with no setup fees."]
];
function a2PillarsHtml() {
  return `<div class="a2-pillars">${A2_PILLARS.map(function(p) {
    return `<div class="a2-pillar">${a2Icon(p[0])}<h3>${escapeHtml(p[1])}</h3><p>${escapeHtml(p[2])}</p></div>`;
  }).join("")}</div>`;
}

function a2DfGridHtml(pv) {
  const tiles = A2_CATEGORIES.map(function(c, i) {
    const from = a2CategoryFrom(c.key, "solo");
    return `<a class="a2-df-tile" href="${a2Href("/digital-foundation#" + c.key, pv)}">
        <span class="a2-num">${String(i + 1).padStart(2, "0")}</span>
        <h3>${escapeHtml(c.name)}</h3>
        <p>${escapeHtml(c.blurb)}</p>
        ${from !== null ? '<span class="a2-from">From ' + a2Money(from) + "/mo</span>" : ""}
      </a>`;
  }).join("");
  return `<div class="a2-df-grid">${tiles}
      <a class="a2-df-tile a2-df-all" href="${a2Href("/pricing?tab=packages", pv)}">
        <span class="a2-num">All</span>
        <h3>Or let us run all of it</h3>
        <p>Packages bundle NRG Agent with the solutions you need, in one monthly price.</p>
        <span class="a2-from">See packages</span>
      </a>
    </div>`;
}

function a2Section(eyebrow, title, lede, inner, cls) {
  return `<section class="${cls || ""}">
  <div class="wrap">
    <div class="section-head">
      <div class="eyebrow">${eyebrow}</div>
      <h2>${title}</h2>
      ${lede ? "<p>" + lede + "</p>" : ""}
    </div>
    ${inner}
  </div>
</section>`;
}

function a2FinalCta(title, text, href, label) {
  return `<section class="final-cta a2-final">
  <div class="wrap"><div class="a2-final-box">
    <h2>${title}</h2>
    <p>${text}</p>
    <a href="${href}" class="btn btn-primary">${label}</a>
  </div></div>
</section>`;
}

function a2Faq(items) {
  return `<div class="a2-faq">${items.map(function(q) {
    return `<details><summary>${escapeHtml(q[0])}</summary><p>${escapeHtml(q[1])}</p></details>`;
  }).join("")}</div>`;
}

/* ---------- chrome ---------- */
function a2Header(pv) {
  const dd = A2_CATEGORIES.map(function(c) { return `<a href="${a2Href("/digital-foundation#" + c.key, pv)}">${escapeHtml(c.name)}</a>`; }).join("");
  const items = [
    [a2Href("/nrg-agent", pv), 'NRG Agent <span class="a2-new">New</span>', ""],
    [a2Href("/pricing", pv), "Pricing", ""],
    [a2Href("/teams-and-brokerages", pv), "Teams &amp; Brokerages", ""],
    ["/case-studies", "Case Studies", ""],
    ["/about", "About", ""],
    ["/blog", "Blog", ""]
  ];
  const nav = items.map(function(x, i) {
    const link = `<a href="${x[0]}">${x[1]}</a>`;
    if (i !== 0) return link;
    return link + `<div class="a2-dd"><a href="${a2Href("/digital-foundation", pv)}">Digital Foundation <svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></a><div class="a2-dd-menu"><div class="a2-dd-panel">${dd}</div></div></div>`;
  }).join("\n      ");
  const mobile = [[a2Href("/", pv), "Home"], [a2Href("/nrg-agent", pv), "NRG Agent"], [a2Href("/digital-foundation", pv), "Digital Foundation"], [a2Href("/pricing", pv), "Pricing"], [a2Href("/teams-and-brokerages", pv), "Teams &amp; Brokerages"], ["/case-studies", "Case Studies"], ["/about", "About"], ["/blog", "Blog"], [a2Href("/nrg-agent#waitlist", pv), "Start your free NRG Agent trial"]]
    .map(function(x) { return `<a href="${x[0]}">${x[1]}</a>`; }).join("\n    ");
  return `<header class="site a2-header">
  <div class="wrap header-row">
    <a href="${a2Href("/", pv)}" class="logo logo-combo a2-lockup" aria-label="NRGTech home">
      ${MESH_ICON_SVG}
      <img class="logo-wordmark" src="data:image/png;base64,${A2_WORDMARK_TEAL_B64}" alt="NRGTech">
    </a>
    <nav class="primary" id="primaryNav">
      ${nav}
    </nav>
    <div class="header-actions">
      <a href="${a2Href("/nrg-agent#waitlist", pv)}" class="btn btn-primary btn-sm a2-wl-btn">Start free trial</a>
      <button class="hamburger" id="hamburgerBtn" aria-label="Open menu" aria-expanded="false">
        <span></span><span></span><span></span>
      </button>
    </div>
  </div>
  <nav class="mobile-nav" id="mobileNav">
    ${mobile}
  </nav>
</header>`;
}

function a2FooterBits() {
  const s = FOOTER_HTML;
  const socialStart = s.indexOf('<div class="footer-social">');
  const socialEnd = socialStart >= 0 ? s.indexOf("</div>", socialStart) + 6 : -1;
  return {
    social: socialStart >= 0 ? s.slice(socialStart, socialEnd) : "",
    script: s.indexOf("<script>") >= 0 ? s.slice(s.indexOf("<script>")) : ""
  };
}

function a2Footer(pv, light) {
  const bits = a2FooterBits();
  const df = A2_CATEGORIES.slice(0, 6).map(function(c) { return `<a href="${a2Href("/digital-foundation#" + c.key, pv)}">${escapeHtml(c.short)}</a>`; }).join("");
  const wordmark = light ? "data:image/png;base64," + A2_WORDMARK_TEAL_B64 : "data:image/png;base64," + NRGTECH_LOGO_B64;
  return `<footer class="site a2-footer">
  <div class="wrap">
    <div class="footer-top">
      <a href="${a2Href("/", pv)}" class="logo logo-combo" aria-label="NRGTech">
        ${MESH_ICON_SVG}
        <img class="logo-wordmark" src="${wordmark}" alt="NRGTech">
      </a>
      <div class="footer-tagline">${escapeHtml(OFFER_2027.tagline)}</div>
    </div>
    <div class="footer-cols">
      <div class="footer-col">
        <h4>NRG Agent</h4>
        <a href="${a2Href("/nrg-agent", pv)}">Overview</a>
        <a href="${a2Href("/pricing", pv)}">Plans &amp; pricing</a>
        <a href="${a2Href("/teams-and-brokerages", pv)}">Teams &amp; Brokerages</a>
        <a href="${a2Href("/nrg-agent#waitlist", pv)}">Start free trial</a>
      </div>
      <div class="footer-col">
        <h4>Digital Foundation</h4>
        ${df}
        <a href="${a2Href("/digital-foundation", pv)}">All 11 solutions</a>
      </div>
      <div class="footer-col">
        <h4>Company</h4>
        <a href="/case-studies">Case Studies</a>
        <a href="/about">About</a>
        <a href="/blog">Blog</a>
        <a href="/nrg-ai">Ask NRG AI</a>
        <a href="/contact">Contact Us</a>
      </div>
      <div class="footer-col footer-newsletter">
        <h4>Contact</h4>
        <span>info@nrgtech.ca</span>
        <span>Ontario, Canada</span>
        ${bits.social}
        <h4 class="footer-social-h">Newsletter</h4>
        <form class="footer-newsletter-form" id="footerNewsletterForm">
          <input type="email" id="footerNewsletterEmail" placeholder="Your email address" required>
          <button type="submit" id="footerNewsletterBtn">Subscribe</button>
        </form>
        <div class="footer-newsletter-msg" id="footerNewsletterMsg"></div>
      </div>
    </div>
    <p class="a2-mls-legal">The trademarks MLS®, Multiple Listing Service® and the associated logos are owned by The Canadian Real Estate Association (CREA) and identify the quality of services provided by real estate professionals who are members of CREA.</p>
    <div class="footer-bottom">© 2026 NRGTech. NRG Agent is a product of NRGTech. &nbsp;·&nbsp; <a href="/privacy">Privacy Policy</a> &nbsp;·&nbsp; <a href="/terms">Terms of Service</a></div>
  </div>
</footer>
${bits.script}`;
}

/* Ad attribution (go-live step 5): remember how a visitor first arrived (utm_*, gclid, fbclid, ref, landing page, referrer) for 90 days and hand it
   to the trial form and every /checkout form, so each sign-up and subscription says which ad brought it. Nothing personal is stored. */
function a2AttribClient() {
  var window = globalThis, document = window.document;
  var KEY = "a2_attrib";
  function read() { try { var v = JSON.parse(window.localStorage.getItem(KEY) || "null"); return v && v.ts && Date.now() - v.ts < 90 * 86400000 ? v : null; } catch (e) { return null; } }
  var cur = read();
  var p = new URLSearchParams(window.location.search), touch = {};
  ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "fbclid", "ref"].forEach(function(k) { var v = p.get(k); if (v) touch[k] = String(v).slice(0, 120); });
  if (!cur && (Object.keys(touch).length || document.referrer)) {
    cur = { ts: Date.now(), landing: window.location.pathname.slice(0, 120), referrer: (document.referrer || "").slice(0, 200) };
    Object.keys(touch).forEach(function(k) { cur[k] = touch[k]; });
    try { window.localStorage.setItem(KEY, JSON.stringify(cur)); } catch (e) { /* private mode */ }
  } else if (cur && Object.keys(touch).length && !cur.utm_source && !cur.gclid && !cur.fbclid) {
    Object.keys(touch).forEach(function(k) { cur[k] = touch[k]; }); try { window.localStorage.setItem(KEY, JSON.stringify(cur)); } catch (e) { /* ignore */ }
  }
  window.a2Attrib = function() { var v = read(); return v ? JSON.stringify(v).slice(0, 600) : ""; };
  var val = window.a2Attrib();
  if (val) document.querySelectorAll('form[action="/checkout"]').forEach(function(f) { if (!f.elements.attrib) { var i = document.createElement("input"); i.type = "hidden"; i.name = "attrib"; i.value = val; f.appendChild(i); } });
}
function a2Chrome(title, description, body, opts) {
  const o = opts || {};
  const pv = !!o.preview;
  o.light = true; /* 2026-10-27: the whole NRGTech site uses the light booth-slide look */
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
${pv ? '<meta name="robots" content="noindex, nofollow">' : (o.path ? '<link rel="canonical" href="https://nrgtech.ca' + o.path + '">' : "")}
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
<link rel="apple-touch-icon" sizes="180x180" href="/favicon-180.png">
<title>${title}</title>
<meta name="description" content="${description}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="NRGTech">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
${o.path ? '<meta property="og:url" content="https://nrgtech.ca' + o.path + '">' : ""}
<meta property="og:image" content="https://nrgtech.ca/assets/${o.image || "og-nrgtech.png"}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://nrgtech.ca/assets/${o.image || "og-nrgtech.png"}">
${o.head || ""}
<meta name="theme-color" content="${o.light ? "#f6f7f9" : "#000000"}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@500;600&display=swap" rel="stylesheet">
<style>${SITE_CSS}${A2_CSS}</style>
</head>
<body class="a2${o.light ? " a2-light" : ""}">
${pv ? '<div class="preview-banner"><b>Preview</b> · The new NRGTech site, not public yet. Pages: <a href="/preview/home">Home</a> · <a href="/preview/nrg-agent">NRG Agent</a> · <a href="/preview/digital-foundation">Digital Foundation</a> · <a href="/preview/pricing">Pricing</a> · <a href="/preview/teams-and-brokerages">Teams &amp; Brokerages</a></div>' : ""}
${a2Header(pv)}
${body}
${a2Footer(pv, o.light)}
${HEADER_SCRIPT}
<script>(${a2AttribClient.toString()})();</script>
${String(title).indexOf("NRG AI") === 0 ? "" : NRG_AI_LAUNCHER_HTML}
</body>
</html>`;
}

/* ---------- pages ---------- */
function renderA2HomePage(pv) {
  const solo = OFFER_2027.agentTiers.filter(function(t) { return t.segment === "solo"; });
  const tierCards = solo.map(function(t) { return a2TierCard(t, pv, { featured: t.mls }); }).join("");
  const pkgCards = OFFER_2027.packages.solo.map(function(p) { return a2PackageCard(p, pv); }).join("");
  const quotes = [POUYA_TESTIMONIAL, SONYA_TESTIMONIAL].filter(function(t) { return t.approved; }).map(function(t) {
    const who = String(t.who).replace(/^—\s*/, "");
    return `<figure class="a2-quote"><blockquote>${escapeHtml(t.quote)}</blockquote><figcaption>${escapeHtml(who)}</figcaption></figure>`;
  }).join("");
  const body = `<section class="hero a2-hero">
  <div class="hero-aurora"></div>
  <div class="wrap a2-hero-grid">
    <div>
      <div class="eyebrow">NRGTech · Makers of NRG Agent</div>
      <h1 class="a2-h1">Meet <span class="a2-accent">NRG Agent</span>, your real estate assistant on the move.</h1>
      <p class="a2-lede">NRG Agent drafts replies to your leads, briefs you every morning, writes your follow-ups and pulls live MLS® data, all from your phone. Underneath it sits the digital foundation we build and run for Canadian agents, teams and brokerages.</p>
      <div class="a2-ctas">
        <a class="btn btn-primary" href="${a2Href("/nrg-agent#waitlist", pv)}">Start your free trial</a>
        <a class="btn btn-ghost" href="${a2Href("/pricing", pv)}">See pricing</a>
      </div>
      <p class="a2-trust">${OFFER_2027.terms.trialDays}-day free trial, no card needed · From ${a2Money(OFFER_2027.agentTiers[0].monthly)}/mo · Priced in CAD</p>
    </div>
    ${a2PhoneHtml()}
  </div>
</section>
${a2Section("A day with NRG Agent", "It works your day with you.", "From the morning brief to the last text of the night, NRG Agent does the busywork and leaves the decisions to you.", a2DayHtml())}
${a2Section("Integrations", "Connected to the tools you already use.", "One assistant across your website, CRM, MLS® data, inbox and phone.", a2IntegrationsHtml())}
${a2Section("Canadian by design", "Built for how real estate works here.", "", a2PillarsHtml())}
${a2Section("Plans", "Start with NRG Agent.", "Assist works without MLS® data. Pro adds live listings and valuations through your own feed, plus sold data where your board's feed provides it.", '<div class="a2-grid a2-grid-2 a2-narrow">' + tierCards + '</div><p class="a2-note"><a href="' + a2Href("/nrg-agent/solo-demo", pv) + '">Watch the four-minute demo</a> · <a href="' + a2Href("/teams-and-brokerages", pv) + '">Team and brokerage plans</a> · <a href="' + a2Href("/pricing", pv) + '">Full pricing</a></p>')}
${a2Section("Digital Foundation", "Real Estate's Digital Foundation.", "Eleven solutions, run by our team, that NRG Agent plugs into. Take one, or let us run all of it.", a2DfGridHtml(pv))}
${a2Section("Packages", "NRG Agent and your foundation, one monthly price.", "Solo agent prices shown. Team and brokerage packages are on the pricing page.", '<div class="a2-grid a2-grid-5">' + pkgCards + "</div>")}
${quotes ? a2Section("Proof", "Agents who already run on NRGTech.", "", '<div class="a2-grid a2-grid-2">' + quotes + '</div><p class="a2-note"><a href="/case-studies">Read the case studies</a></p>') : ""}
${a2FinalCta("Your real estate PA, in your pocket.", "Founding members lock " + a2Money(OFFER_2027.terms.foundingMembers.lockedPrice) + "/mo for as long as they stay. " + OFFER_2027.terms.foundingMembers.seats + " solo seats.", a2Href("/nrg-agent#waitlist", pv), "Start your free trial")}`;
  return a2Chrome("NRGTech · Makers of NRG Agent", "NRG Agent is the AI real estate PA in your pocket, built on NRGTech's Digital Foundation for Canadian agents, teams and brokerages.", body, { preview: pv, path: "/" });
}

/* The page a new trial lands on: next steps + the ad platforms' conversion hooks (set GOOGLE_ADS_CONVERSION "AW-xxxx/label" and/or META_PIXEL_ID as Worker secrets; nothing fires until they exist). */
function renderA2TrialStartedPage(env, seg) {
  const segment = OFFER_2027.segments[seg] ? seg : "solo";
  const gads = String((env && env.GOOGLE_ADS_CONVERSION) || "").trim(), pixel = String((env && env.META_PIXEL_ID) || "").replace(/\D/g, "");
  const tagId = gads.split("/")[0];
  let head = '<meta name="robots" content="noindex, nofollow">';
  head += '<script>window.dataLayer = window.dataLayer || []; window.dataLayer.push({ event: "trial_started", segment: "' + segment + '" });</script>';
  if (/^AW-\d+\/[A-Za-z0-9_-]+$/.test(gads)) head += '<script async src="https://www.googletagmanager.com/gtag/js?id=' + escapeHtml(tagId) + '"></script><script>function gtag(){dataLayer.push(arguments);} gtag("js", new Date()); gtag("config", "' + escapeHtml(tagId) + '"); gtag("event", "conversion", { send_to: "' + escapeHtml(gads) + '" });</script>';
  if (pixel) head += '<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version="2.0";n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,"script","https://connect.facebook.net/en_US/fbevents.js");fbq("init","' + pixel + '");fbq("track","PageView");fbq("track","StartTrial");</script>';
  const steps = [
    ["Check your email", "Your welcome email is on its way (look in Junk the first time). It has everything below in case you lose this page."],
    ["Open the app", "Go to <a href=\"https://app.nrgtech.ca\">app.nrgtech.ca</a> on your phone, enter the email you just used, and type the 6-digit code we send you."],
    ["Add it to your home screen", "iPhone: tap Share, then Add to Home Screen. Android: menu, then Install app. Then turn on notifications from the More tab so your 7:30 brief arrives."],
    ["Say something", "Try: \"Met Priya Shah at the open house, buyer in Kanata, 600 to 700K.\" A client record appears. Then connect your calendar in More."]
  ].map(function(s, i) { return '<div class="a2-step"><span class="a2-num">0' + (i + 1) + '</span><h3>' + s[0] + '</h3><p>' + s[1] + '</p></div>'; }).join("");
  const body = `<section class="hero a2-hero" style="padding-bottom:20px">
  <div class="hero-aurora"></div>
  <div class="wrap" style="max-width:860px">
    <div class="eyebrow">NRG Agent · Free ${OFFER_2027.terms.trialDays}-day trial</div>
    <h1 class="a2-h1">Your trial <span class="a2-accent">has started.</span></h1>
    <p class="a2-lede">No card, nothing to install from an app store. Four small steps and your PA is working.</p>
    <div class="a2-steps a2-steps-4" style="margin-top:28px">${steps}</div>
    <div class="a2-ctas" style="margin-top:28px"><a class="btn btn-primary" href="https://app.nrgtech.ca">Open NRG Agent</a><a class="btn btn-ghost" href="/nrg-agent">Back to NRG Agent</a></div>
    <p class="a2-trust">Questions? Reply to the welcome email or write to info@nrgtech.ca; a person answers.</p>
  </div>
</section>`;
  return a2Chrome("Your NRG Agent trial has started — NRGTech", "Next steps for your free NRG Agent trial: open app.nrgtech.ca, sign in with your email, add it to your home screen.", body, { light: true, head: head, image: "og-nrg-agent.png" });
}
function renderA2NrgAgentPage(pv, env) {
  const calendly = (env && env.CALENDLY_EVENT_URL) || "";
  const tiers = OFFER_2027.agentTiers.map(function(t) { return a2TierCard(t, pv, { featured: t.id === "solo-pro", calendly: calendly }); }).join("");
  const steps = [
    ["Connect", "Link your email, calendar, CRM and, on Pro, your own MLS® feed. We help with the board approval for the feed."],
    ["Set your voice", "Tell it how you write, which areas you cover and what it may never say. It remembers what you tell it."],
    ["Approve and go", "Every message is a draft you approve with one tap. Optional: overnight first replies to new leads."]
  ].map(function(s, i) { return `<div class="a2-step"><span class="a2-num">0${i + 1}</span><h3>${s[0]}</h3><p>${escapeHtml(s[1])}</p></div>`; }).join("");
  const faq = a2Faq([
    ["When can I use NRG Agent?", "Now. Start the " + OFFER_2027.terms.trialDays + "-day free trial and you are in within minutes, no card needed. The first " + OFFER_2027.terms.foundingMembers.seats + " solo agents lock " + a2Money(OFFER_2027.terms.foundingMembers.lockedPrice) + "/mo for as long as they stay subscribed."],
    ["Do I need MLS® data?", "No. Assist works without it. Pro adds live listings and valuations through your own " + OFFER_2027.mlsData.provider + " feed, plus sold data where your board's feed provides it. The feed costs " + a2Money(a2Mls("solo")) + "/mo and is already in the Pro price."],
    ["Is there a contract?", "NRG Agent is month to month, with a " + OFFER_2027.terms.trialDays + "-day free trial and no card needed. Pay yearly and you get 2 months free on our part of the price."],
    ["Will it send messages without me?", "Only if you switch on autopilot, and then only the first reply to a new lead overnight. Everything else is a draft you approve."],
    ["Does it take phone calls?", "Not in the first version. Voice is planned as a later add-on."],
    ["Who owns my data?", OFFER_2027.terms.ownership]
  ]);
  const body = `<section class="hero a2-hero">
  <div class="hero-aurora"></div>
  <div class="wrap a2-hero-grid">
    <div>
      <div class="eyebrow">NRG Agent · New from NRGTech</div>
      <h1 class="a2-h1">Your real estate <span class="a2-accent">PA</span>, in your pocket.</h1>
      <p class="a2-lede">NRG Agent is an AI assistant for realtors on the move. It drafts replies to new leads, briefs you every morning, writes your follow-ups by email and text, and pulls live MLS® data while you're between showings.</p>
      <div class="a2-ctas">
        <a class="btn btn-primary" href="#waitlist">Start your free trial</a>
        <a class="btn btn-ghost" href="${a2Href("/pricing", pv)}">See plans</a>
      </div>
      <p class="a2-trust">From ${a2Money(OFFER_2027.agentTiers[0].monthly)}/mo · ${OFFER_2027.terms.trialDays}-day free trial, no card · Made in Canada</p>
    </div>
    ${a2PhoneHtml()}
  </div>
</section>
${a2Section("A day with NRG Agent", "Your PA, from 7:30 to 9 pm.", "", a2DayHtml())}
${a2Section("See it", "The real app, not a mock-up.", "Three screens from NRG Agent as it runs today.", a2ShotsHtml())}
${a2Section("How it works", "Three steps, then it works with you.", "", '<div class="a2-steps">' + steps + "</div>")}
${a2Section("Integrations", "Connected to everything you work in.", "", a2IntegrationsHtml())}
${a2Section("Canadian by design", "Grounded in Canadian rules and real local data.", "Not a generic chatbot.", a2PillarsHtml())}
${a2Section("Plans", "Pick your NRG Agent.", "Prices in CAD. MLS® data is included in the price wherever a plan uses it.", '<div class="a2-grid a2-grid-4">' + tiers + '</div><p class="a2-note">Need the website, CRM or marketing too? <a href="' + a2Href("/pricing?tab=packages", pv) + '">See packages</a>.</p>')}
${a2Section("Questions", "Good to know.", "", faq)}
<section id="waitlist" class="a2-wl-section">
  <div class="wrap">
    <div class="a2-wl">
      <div>
        <div class="eyebrow">Founding members</div>
        <h2>Start your free ${OFFER_2027.terms.trialDays}-day trial.</h2>
        <p>The first ${OFFER_2027.terms.foundingMembers.seats} solo agents lock ${a2Money(OFFER_2027.terms.foundingMembers.lockedPrice)}/mo for as long as they stay subscribed, and help shape what NRG Agent learns next.</p>
      </div>
      <form id="a2Waitlist" class="a2-form" novalidate>
        <label>Your name<input name="name" autocomplete="name" maxlength="120" required></label>
        <label>Email<input name="email" type="email" autocomplete="email" maxlength="200" required></label>
        <label>I am
          <select name="segment"><option value="solo">A solo agent</option><option value="team">On a team</option><option value="brokerage">A broker or brokerage</option></select>
        </label>
        <label><span>Brokerage or team <em>(optional)</em></span><input name="company" autocomplete="organization" maxlength="160"></label>
        <label class="a2-hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
        <label class="a2-check"><input type="checkbox" name="consent" value="yes"> ${escapeHtml(A2_CONSENT_TEXT)}</label>
        <button type="submit" class="btn btn-primary">Start free trial</button>
        <div class="a2-form-msg" id="a2WaitlistMsg" role="status"></div>
      </form>
    </div>
  </div>
</section>
<script>(${a2WaitlistClient.toString()})();</script>`;
  return a2Chrome("NRG Agent · Your real estate PA, in your pocket", "NRG Agent is the AI assistant for Canadian realtors on the move: lead replies, morning briefs, follow-ups and live MLS® data from your phone.", body, { preview: pv, light: true, path: "/nrg-agent", image: "og-nrg-agent.png" });
}

function renderA2DigitalFoundationPage(pv) {
  const groups = A2_CATEGORIES.map(function(c, i) {
    const svcs = a2CategoryServices(c.key).map(function(s) {
      const p = offerServicePrice(s.id, "solo");
      return `<li><b>${escapeHtml(s.name)}</b><span>${escapeHtml(s.includes)}</span><em>${a2Money(p)}/${s.perUnit ? "listing/mo" : "mo"}</em></li>`;
    }).join("");
    return `<div class="a2-df-row" id="${c.key}">
        <div class="a2-df-row-head"><span class="a2-num">${String(i + 1).padStart(2, "0")}</span><h3>${escapeHtml(c.name)}</h3><p>${escapeHtml(c.blurb)}</p></div>
        <ul class="a2-df-svcs">${svcs}</ul>
      </div>`;
  }).join("");
  const body = `<section class="page-header">
  <div class="hero-aurora"></div>
  <div class="wrap page-header-inner">
    <div class="eyebrow page-header-eyebrow">Digital Foundation</div>
    <h1>Real Estate's <span class="a2-accent">Digital Foundation</span>.</h1>
    <p class="lede">Eleven solutions, run by our team, that every NRG Agent plan can plug into. Take one, or let us run all of it.</p>
  </div>
</section>
${a2Section("The 11 solutions", "Everything under your business, built and run for you.", "Solo agent prices shown, in CAD per month. Team and brokerage prices are on the pricing page.", groups ? '<div class="a2-df-rows">' + groups + "</div>" : "")}
${a2Section("Packages", "Rather have it all in one price?", "", '<div class="a2-grid a2-grid-5">' + OFFER_2027.packages.solo.map(function(p) { return a2PackageCard(p, pv); }).join("") + '</div><p class="a2-note"><a href="' + a2Href("/pricing?tab=services", pv) + '">Every service, every segment</a></p>')}
${a2FinalCta("Not sure where to start?", "Tell NRG AI about your business and it will recommend the right mix, with prices.", "/nrg-ai", "Ask NRG AI")}`;
  return a2Chrome("Digital Foundation · NRGTech", "NRGTech's 11 Digital Foundation solutions for Canadian real estate: websites, MLS® integration, CRM, SEO and GEO, content, ads, branding, AI tools, compliance, analytics and support.", body, { preview: pv, path: "/digital-foundation" });
}

function a2Pick(v, allowed, dflt) { return allowed.indexOf(v) >= 0 ? v : dflt; }

/* Who the pricing is for: label, one-line caption, icon. The caption is what makes the choice obvious. */
const A2_SEG_OPTIONS = [
  { id: "solo", label: "Solo agent", caption: "Just you. One licence.", icon: "person" },
  { id: "team", label: "Team", caption: OFFER_2027.segments.team.seatsIncluded + " agents included, up to " + OFFER_2027.segments.team.maxAgents + ".", icon: "people" },
  { id: "brokerage", label: "Brokerage", caption: OFFER_2027.segments.brokerage.seatsIncluded + " agents included, up to " + OFFER_2027.segments.brokerage.maxAgents + ", with the broker console.", icon: "office" }
];
/* What is being priced: the three tabs, each with a plain description of what it shows. Ids stay (links use ?tab=). */
const A2_TAB_OPTIONS = [
  { id: "agent", label: "NRG Agent only", caption: "The AI assistant on its own. Add it to the website and CRM you already have.", icon: "spark" },
  { id: "packages", label: "Packages", caption: "Ready-made bundles: NRG Agent plus the website, CRM and marketing under it, one monthly price.", icon: "stack" },
  { id: "services", label: "Build your own", caption: "Pick one service, or any mix, from the 11 Digital Foundation solutions. Your total updates as you tick.", icon: "sliders" }
];
const A2_PICK_ICONS = {
  person: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c.8-4 3.8-6.2 7.5-6.2s6.7 2.2 7.5 6.2"/>',
  people: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9" r="2.4"/><path d="M15.8 14.2c2.3.2 4 1.8 4.7 4.8"/>',
  office: '<path d="M4 20V5.5L12 3l8 2.5V20M4 20h16M9 9h2M13 9h2M9 13h2M13 13h2M10 20v-3h4v3"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM5 17l.9 2.1L8 20l-2.1.9L5 23l-.9-2.1L2 20l2.1-.9z"/>',
  stack: '<path d="M12 4l8 4-8 4-8-4 8-4zM4 12l8 4 8-4M4 16l8 4 8-4"/>',
  sliders: '<path d="M5 6h14M5 12h14M5 18h14"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>'
};
function a2PickIcon(name) {
  return '<svg class="a2-pick-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (A2_PICK_ICONS[name] || "") + "</svg>";
}
function a2PickOptions(key, options, current) {
  return options.map(function(o) {
    const on = o.id === current;
    return `<button type="button" data-set-${key}="${o.id}" data-label="${escapeHtml(o.label)}" class="a2-pick-opt${on ? " on" : ""}" aria-pressed="${on}">
        ${a2PickIcon(o.icon)}<span class="a2-pick-text"><b>${escapeHtml(o.label)}</b><span>${escapeHtml(o.caption)}</span></span><span class="a2-pick-check" aria-hidden="true"></span>
      </button>`;
  }).join("");
}
/* Heading shown at the top of each panel, so the page always says what is on screen. */
function a2PanelHead(seg, tab) {
  const segName = { solo: "a solo agent", team: "a team", brokerage: "a brokerage" }[seg];
  const segs = OFFER_2027.segments[seg];
  const copy = {
    agent: {
      solo: ["NRG Agent on its own, for " + segName + ".", "Just the AI assistant, nothing else bundled. Pro includes your own MLS® data connection. Need a website or CRM too? See Packages or Build your own."],
      team: ["NRG Agent on its own, for " + segName + ".", "NRG Agent for " + segs.seatsIncluded + " agents on one account, with lead routing, a team leaderboard and shared team facts. Extra agents " + a2Money(segs.extraSeat) + "/mo each. No website or CRM included; add those under Packages or Build your own."],
      brokerage: ["NRG Agent on its own, for " + segName + ".", "NRG Agent for " + segs.seatsIncluded + " agents on one account, with teams, a broker console, a compliance review queue and an audit log. Extra agents " + a2Money(segs.extraSeat) + "/mo each. No website or CRM included; add those under Packages or Build your own."]
    },
    packages: ["Ready-made packages for " + segName + ".", "Each package bundles the website, CRM and marketing under one monthly price. Packages marked \"+ NRG Agent\" include the assistant: start its free trial and we set the bundle up with you after; Launch and Presence have no NRG Agent and can be bought today."],
    services: ["Build your own, " + segName.replace(/^an? /, "") + " prices.", "Pick one service or any mix from the 11 Digital Foundation solutions. Tick what you want and the total updates below. NRG Agent itself is not on this list; add it from the NRG Agent only tab or a package."]
  };
  const c = tab === "agent" ? copy.agent[seg] : copy[tab];
  return `<div class="a2-panel-head"><h2>${escapeHtml(c[0])}</h2><p>${escapeHtml(c[1])}</p></div>`;
}

function renderA2PricingPage(pv, url, calendly) {
  const seg = a2Pick(url.searchParams.get("seg"), ["solo", "team", "brokerage"], "solo");
  const tab = a2Pick(url.searchParams.get("tab"), ["agent", "packages", "services"], "agent");
  const bill = a2Pick(url.searchParams.get("bill"), ["monthly", "annual"], "monthly");
  const panels = ["solo", "team", "brokerage"].map(function(s) {
    const tiers = OFFER_2027.agentTiers.filter(function(t) { return t.segment === s; });
    let agentCards = tiers.map(function(t) { return a2TierCard(t, pv, { featured: t.mls, calendly: calendly }); }).join("");
    if (s === "brokerage") agentCards += a2EnterpriseCard(pv, calendly);
    const seats = OFFER_2027.segments[s];
    const seatNote = s === "solo"
      ? "Founding members: the first " + OFFER_2027.terms.foundingMembers.seats + " solo agents lock " + a2Money(OFFER_2027.terms.foundingMembers.lockedPrice) + "/mo for as long as they stay."
      : seats.seatsIncluded + " agents included. Extra agents " + a2Money(seats.extraSeat) + "/mo each, up to " + seats.maxAgents + ".";
    const pkgs = OFFER_2027.packages[s].map(function(p) { return a2PackageCard(p, pv, calendly); }).join("");
    return `<div class="a2-seg" data-seg="${s}">
      <div class="a2-tab" data-tab="agent">
        ${a2PanelHead(s, "agent")}
        <div class="a2-callout">${a2DemoOnly(s) ? "NRG Agent is live. " + escapeHtml(OFFER_2027.segments[s].label) + " plans start with a 30-minute demo: we walk your agents through it and set the account up with you." : "NRG Agent is live. Start the free " + OFFER_2027.terms.trialDays + "-day trial, no card needed, or subscribe today; founding members lock their price for as long as they stay."}</div>
        <div class="a2-grid ${tiers.length + (s === "brokerage" ? 1 : 0) > 1 ? "a2-grid-2" : "a2-grid-1"} a2-narrow">${agentCards}</div>
        <p class="a2-note">${escapeHtml(seatNote)}</p>
      </div>
      <div class="a2-tab" data-tab="packages">
        ${a2PanelHead(s, "packages")}
        <div class="a2-grid a2-grid-5">${pkgs}</div>
        <p class="a2-note">Package prices include the MLS® data connection wherever a package uses listings.</p>
      </div>
      <div class="a2-tab" data-tab="services">
        ${a2PanelHead(s, "services")}
        <form method="post" action="/checkout" class="a2-cart" data-seg="${s}">
          <input type="hidden" name="segment" value="${s}"><input type="hidden" name="billing" value="${bill}" class="a2-bill-input">
          ${a2ServiceRows(s)}
          <div class="a2-cart-bar"><span class="a2-cart-sum">Tick services to see your total.</span><button type="submit" class="btn btn-primary btn-sm" disabled>Check out</button></div>
        </form>
      </div>
    </div>`;
  }).join("");
  const t = OFFER_2027.terms;
  const terms = [
    ["No setup fees", "We build your site, CRM and brand as part of the subscription."],
    ["2 months free yearly", "Pay annually and you are charged for 10 months of our services. The MLS® data connection is billed for all 12."],
    ["Month to month", "NRG Agent, marketing and ads are month to month. Website, branding and CRM have a " + t.minimumMonthsOnMonthlyBilling.website + "-month minimum on monthly billing."],
    [t.trialDays + "-day free trial", "Every plan starts with " + t.trialDays + " days free. No card needed. Teams and brokerages get their seats from day one."],
    ["Passed through at cost", OFFER_2027.passThrough.map(function(x, i) { return i ? x.charAt(0).toLowerCase() + x.slice(1) : x; }).join(", ") + "."],
    ["You own your business", t.ownership]
  ].map(function(x) { return `<div class="a2-term"><h3>${escapeHtml(x[0])}</h3><p>${escapeHtml(x[1])}</p></div>`; }).join("");
  const segLabel = A2_SEG_OPTIONS.filter(function(o) { return o.id === seg; })[0].label;
  const tabLabel = A2_TAB_OPTIONS.filter(function(o) { return o.id === tab; })[0].label;
  const billBtns = [["monthly", "Monthly"], ["annual", "Yearly · 2 months free"]].map(function(x) { return `<button type="button" data-set-bill="${x[0]}" class="${x[0] === bill ? "on" : ""}" aria-pressed="${x[0] === bill}">${x[1]}</button>`; }).join("");
  const body = `<section class="page-header">
  <div class="hero-aurora"></div>
  <div class="wrap page-header-inner">
    <div class="eyebrow page-header-eyebrow">Pricing</div>
    <h1>Simple, <span class="a2-accent">public</span> pricing.</h1>
    <p class="lede">Two quick choices and you see your prices: who it is for, then what you want to price. Every price in Canadian dollars, plus applicable tax. No setup fees.</p>
  </div>
</section>
<section class="a2-pricing-section">
  <div class="wrap">
    <div class="a2-pricing" id="a2Pricing" data-seg="${seg}" data-tab="${tab}" data-bill="${bill}">
      <div class="a2-pick">
        <div class="a2-pick-head"><span class="a2-num">1</span><div><h2>Who is this pricing for?</h2><p>Prices change with the size of your business. Pick one; you can switch any time.</p></div></div>
        <div class="a2-pick-opts a2-pick-seg" role="group" aria-label="Who is it for">${a2PickOptions("seg", A2_SEG_OPTIONS, seg)}</div>
      </div>
      <div class="a2-pick">
        <div class="a2-pick-head"><span class="a2-num">2</span><div><h2>What do you want to price?</h2><p>Three ways to buy from NRGTech. Each one shows something different.</p></div></div>
        <div class="a2-pick-opts a2-pick-tab" role="group" aria-label="What to show">${a2PickOptions("tab", A2_TAB_OPTIONS, tab)}</div>
      </div>
      <div class="a2-showing">
        <div class="a2-showing-text">Showing <b data-show="seg">${escapeHtml(segLabel)}</b> · <b data-show="tab">${escapeHtml(tabLabel)}</b></div>
        <div class="a2-showing-bill"><span>Billing</span><div class="a2-switch a2-switch-small" role="group" aria-label="Billing">${billBtns}</div></div>
      </div>
      ${panels}
    </div>
  </div>
</section>
${a2Section("Terms", "The fine print, in plain words.", "", '<div class="a2-terms">' + terms + "</div>")}
${a2FinalCta("Not sure which fits?", "Tell NRG AI about your business and it will recommend a plan, with the exact price.", "/nrg-ai", "Ask NRG AI")}
<script>(${a2PricingClient.toString()})();</script>`;
  return a2Chrome("Pricing · NRGTech", "Public pricing for NRG Agent, packages and Digital Foundation services, for solo agents, teams and brokerages. In CAD, no setup fees.", body, { preview: pv, path: "/pricing" });
}

function renderA2TeamsPage(pv, calendly) {
  const team = OFFER_2027.agentTiers.filter(function(t) { return t.segment === "team"; })[0];
  const brk = OFFER_2027.agentTiers.filter(function(t) { return t.segment === "brokerage"; })[0];
  const pk = function(seg) { return '<div class="a2-grid a2-grid-5">' + OFFER_2027.packages[seg].map(function(p) { return a2PackageCard(p, pv, calendly); }).join("") + "</div>"; };
  const onboarding = [
    ["MLS® feed", "We set up your " + OFFER_2027.mlsData.provider + " feed and walk you through your board's IDX and VOW approval."],
    ["Import", "Contacts, consent records and pipelines come over from spreadsheets or your old CRM."],
    ["Train", "A live session for your agents, and a playbook for every new hire."],
    ["Review", "A monthly look at how leads were handled, response times and what to change."]
  ].map(function(s, i) { return `<div class="a2-step"><span class="a2-num">0${i + 1}</span><h3>${s[0]}</h3><p>${escapeHtml(s[1])}</p></div>`; }).join("");
  const body = `<section class="page-header">
  <div class="hero-aurora"></div>
  <div class="wrap page-header-inner">
    <div class="eyebrow page-header-eyebrow">Teams &amp; Brokerages</div>
    <h1>NRG Agent for the <span class="a2-accent">whole office</span>.</h1>
    <p class="lede">NRG Agent for every agent on one account: lead routing, a team Today with the leaderboard, goals and GCI, and shared team facts. Brokerages add teams with team leads, an Office Today with the compliance review queue, and an audit log.</p>
    <div class="a2-ctas a2-ctas-center">
      <a class="btn btn-primary" href="${escapeHtml(calendly || "/nrg-ai")}">Book a demo</a>
      <a class="btn btn-ghost" href="${a2Href("/pricing?seg=team", pv)}">See team pricing</a>
    </div>
  </div>
</section>
${a2Section("Plans", "Built for teams and offices.", "MLS® data is included in every price below.", '<div class="a2-grid a2-grid-3">' + a2TierCard(team, pv, { featured: true, calendly: calendly }) + a2TierCard(brk, pv, { calendly: calendly }) + a2EnterpriseCard(pv, calendly) + '</div><p class="a2-note">Watch the four-minute demos: <a href="' + a2Href("/nrg-agent/team-demo", pv) + '">a real estate team on NRG Agent</a> · <a href="' + a2Href("/nrg-agent/brokerage-demo", pv) + '">a brokerage on NRG Agent</a></p>')}
${a2Section("Team packages", "NRG Agent Team with the foundation under it.", "", pk("team"))}
${a2Section("Brokerage packages", "Every agent equipped, the broker in control.", "", pk("brokerage"))}
${a2Section("Onboarding", "We set it up with you.", "", '<div class="a2-steps a2-steps-4">' + onboarding + "</div>")}
${a2FinalCta("See NRG Agent with your own listings.", "A 30-minute walk-through with your team's real workflow.", escapeHtml(calendly || "/nrg-ai"), "Book a demo")}`;
  return a2Chrome("Teams & Brokerages · NRGTech", "NRG Agent and Digital Foundation packages for Canadian real estate teams and brokerages: a seat for every agent, setup help, compliance and public pricing.", body, { preview: pv, path: "/teams-and-brokerages" });
}

/* ---------- browser code (injected with toString) ---------- */
function a2PricingClient() {
  var window = globalThis, document = window.document;
  var root = document.getElementById("a2Pricing");
  if (!root) return;
  function set(k, v) {
    root.setAttribute("data-" + k, v);
    root.querySelectorAll("[data-set-" + k + "]").forEach(function(b) {
      var on = b.getAttribute("data-set-" + k) === v;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
      if (on && b.hasAttribute("data-label")) root.querySelectorAll("[data-show=" + k + "]").forEach(function(el) { el.textContent = b.getAttribute("data-label"); });
    });
    try {
      var u = new URL(window.location.href);
      u.searchParams.set(k, v);
      window.history.replaceState(null, "", u.toString());
    } catch (e) { /* ignore */ }
  }
  function bill() { return root.getAttribute("data-bill") || "monthly"; }
  function syncBill() {
    document.querySelectorAll("input.a2-bill-input").forEach(function(i) { i.value = bill(); });
    root.querySelectorAll("form.a2-cart").forEach(refresh);
  }
  function refresh(form) {
    var picked = Array.prototype.slice.call(form.querySelectorAll("input[name=service]:checked")).map(function(i) { return i.value; });
    var sum = form.querySelector(".a2-cart-sum"), btn = form.querySelector(".a2-cart-bar button");
    form.classList.toggle("has-items", picked.length > 0);
    document.body.classList.toggle("a2-cart-active", !!root.querySelector("form.a2-cart input[name=service]:checked"));
    if (!picked.length) { sum.textContent = "Tick services to see your total."; btn.disabled = true; return; }
    var qs = "seg=" + encodeURIComponent(form.getAttribute("data-seg")) + "&bill=" + bill() + picked.map(function(id) { return "&service=" + encodeURIComponent(id); }).join("");
    sum.textContent = "Calculating...";
    fetch("/api/checkout/quote?" + qs).then(function(r) { return r.json(); }).then(function(d) {
      if (!d.ok) { sum.textContent = d.error || "Couldn't price that."; btn.disabled = true; return; }
      var extra = d.lines.length > picked.length ? " (includes the MLS® data connection)" : "";
      sum.textContent = picked.length + " service" + (picked.length === 1 ? "" : "s") + " · " + d.total + "/" + d.per + " plus tax" + extra;
      btn.disabled = false;
    }).catch(function() { sum.textContent = "Couldn't reach the server. Try again."; btn.disabled = true; });
  }
  root.addEventListener("change", function(e) { var f = e.target.closest("form.a2-cart"); if (f) refresh(f); });
  root.addEventListener("click", function(e) {
    var b = e.target.closest("button[data-set-seg],button[data-set-tab],button[data-set-bill]");
    if (!b) return;
    ["seg", "tab", "bill"].forEach(function(k) { var v = b.getAttribute("data-set-" + k); if (v) set(k, v); });
    if (b.hasAttribute("data-set-bill")) syncBill();
    if (b.hasAttribute("data-set-tab") && window.innerWidth < 860) {
      var showing = root.querySelector(".a2-showing");
      if (showing && showing.scrollIntoView) showing.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
  syncBill();
}

function a2WaitlistClient() {
  var window = globalThis, document = window.document;
  var form = document.getElementById("a2Waitlist");
  if (!form) return;
  var msg = document.getElementById("a2WaitlistMsg");
  form.addEventListener("submit", function(e) {
    e.preventDefault();
    var btn = form.querySelector("button[type=submit]");
    var data = {
      name: form.elements.name.value.trim(),
      email: form.elements.email.value.trim(),
      segment: form.elements.segment.value,
      company: form.elements.company.value.trim(),
      website: form.elements.website ? form.elements.website.value : "",
      consent: form.elements.consent.checked,
      source: window.location.pathname,
      attrib: window.a2Attrib ? window.a2Attrib() : ""
    };
    msg.className = "a2-form-msg";
    if (!data.name || !data.email) { msg.textContent = "Please add your name and email."; msg.className = "a2-form-msg error"; return; }
    if (!data.consent) { msg.textContent = "Please tick the box so we can email you your sign-in details."; msg.className = "a2-form-msg error"; return; }
    btn.disabled = true;
    msg.textContent = "Starting your trial...";
    fetch("/api/nrg-agent/trial", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) })
      .then(function(r) { return r.json().catch(function() { return {}; }).then(function(d) { return { ok: r.ok, d: d }; }); })
      .then(function(res) {
        btn.disabled = false;
        if (res.ok && res.d.ok && res.d.demo) {
          msg.textContent = (res.d.message || "Thanks. Pick a time for a walk-through:") + " ";
          var a = document.createElement("a"); a.href = res.d.demo_url || "/nrg-ai"; a.textContent = "Book a demo"; a.className = "btn btn-primary btn-sm"; msg.appendChild(a);
          msg.className = "a2-form-msg success";
          return;
        }
        if (res.ok && res.d.ok && !res.d.already) { window.location.href = "/nrg-agent/started?seg=" + encodeURIComponent(data.segment); return; }
        if (res.ok && res.d.ok) {
          msg.textContent = res.d.converted ? "You already have an NRG Agent subscription. Open app.nrgtech.ca and sign in with this email." : res.d.already ? "Your trial is already running. Open app.nrgtech.ca and sign in with this email; we've re-sent nothing, your code arrives when you ask for it there." : "Your trial has started. Check your email, then open app.nrgtech.ca on your phone and sign in with this address.";
          msg.className = "a2-form-msg success";
          form.reset();
        } else {
          msg.textContent = (res.d && res.d.error) || "Something went wrong. Please try again, or email info@nrgtech.ca.";
          msg.className = "a2-form-msg error";
        }
      })
      .catch(function() {
        btn.disabled = false;
        msg.textContent = "Something went wrong. Please try again, or email info@nrgtech.ca.";
        msg.className = "a2-form-msg error";
      });
  });
}

/* ---------- waitlist API ---------- */
const A2_CONSENT_TEXT = "Yes, NRGTech may email me about my NRG Agent trial, tips and founding-member pricing. I can unsubscribe at any time.";
/* Go-live (2026-11-05): the 14-day no-card trial. A trial row lives in nrg_agent_waitlist with status "trial" and trial_ends; the app's
   gate (agAccess) lets it in until then. Converting (Stripe webhook) flips the row to "converted" with the plan. */
async function ensureNrgAgentTrialColumns(env) {
  await ensureNrgAgentWaitlistTable(env);
  for (const col of [["trial_ends", "TEXT"], ["plan", "TEXT"], ["reminder_json", "TEXT"], ["ip_hash", "TEXT"], ["utm_json", "TEXT"]]) { try { await env.DB.prepare("ALTER TABLE nrg_agent_waitlist ADD COLUMN " + col[0] + " " + col[1]).run(); } catch (e) { /* already there */ } }
}
async function startNrgAgentTrial(env, ctx, input) {
  const name = String(input.name || "").trim().slice(0, 120), email = String(input.email || "").trim().toLowerCase().slice(0, 200);
  const segment = OFFER_2027.segments[input.segment] ? input.segment : "solo", company = String(input.company || "").trim().slice(0, 160);
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Please add your name and a valid email address." };
  if (!env.DB) return { ok: false, error: "Sign-up isn't available right now.", status: 503 };
  const now = new Date().toISOString(), isTest = email === "journey-test@nrgtech.ca";
  await ensureNrgAgentTrialColumns(env);
  const ipHash = input.ip ? (await agSha256("trial:" + input.ip)).slice(0, 32) : null;
  if (ipHash && !isTest) {
    const recent = await env.DB.prepare("SELECT COUNT(*) AS c FROM nrg_agent_waitlist WHERE ip_hash = ? AND created_at > ? AND email <> ?").bind(ipHash, new Date(Date.now() - 86400 * 1000).toISOString(), email).first();
    if (recent && recent.c >= 3) return { ok: false, status: 429, error: "Too many sign-ups from this connection today. Email info@nrgtech.ca and we set you up by hand." };
  }
  const ends = new Date(Date.now() + OFFER_2027.terms.trialDays * 86400 * 1000).toISOString();
  let attrib = null; try { attrib = input.attrib ? JSON.parse(String(input.attrib).slice(0, 600)) : null; if (attrib && typeof attrib !== "object") attrib = null; } catch (e) { attrib = null; }
  const utmJson = attrib ? JSON.stringify(attrib).slice(0, 600) : null;
  const source = (attrib && (attrib.utm_source ? attrib.utm_source + (attrib.utm_campaign ? " / " + attrib.utm_campaign : "") : attrib.gclid ? "google ads" : attrib.fbclid ? "meta ads" : attrib.ref ? "ref " + attrib.ref : null)) || String(input.source || "").slice(0, 120) || null;
  const existing = await env.DB.prepare("SELECT id, status, trial_ends FROM nrg_agent_waitlist WHERE email = ?").bind(email).first();
  if (existing && existing.status === "converted") return { ok: true, already: true, converted: true, app_url: "https://app.nrgtech.ca" };
  if (existing && existing.status === "trial" && existing.trial_ends && existing.trial_ends > now) return { ok: true, already: true, app_url: "https://app.nrgtech.ca", trial_ends: existing.trial_ends };
  if (existing && existing.status === "trial") return { ok: false, status: 409, error: "Your free trial has already run. Pick a plan at nrgtech.ca/pricing and you're back in within minutes." };
  if (existing) await env.DB.prepare("UPDATE nrg_agent_waitlist SET updated_at = ?, name = ?, segment = ?, company = COALESCE(?, company), consent_text = ?, consent_at = ?, status = ?, trial_ends = ?, plan = 'trial', reminder_json = NULL, utm_json = COALESCE(?, utm_json) WHERE id = ?").bind(now, name, segment, company || null, A2_CONSENT_TEXT, now, isTest ? "test" : "trial", ends, utmJson, existing.id).run();
  else await env.DB.prepare("INSERT INTO nrg_agent_waitlist (created_at, updated_at, email, name, segment, company, source, consent_text, consent_at, country, status, trial_ends, plan, ip_hash, utm_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(now, now, email, name, segment, company || null, source, A2_CONSENT_TEXT, now, String(input.country || "").slice(0, 8) || null, isTest ? "test" : "trial", ends, "trial", ipHash, utmJson).run();
  if (!isTest && env.RESEND_API_KEY) {
    const first = name.split(/\s+/)[0];
    const send = function(to, subject, html, from) { return fetch("https://api.resend.com/emails", { method: "POST", headers: { "content-type": "application/json", "Authorization": "Bearer " + env.RESEND_API_KEY }, body: JSON.stringify({ from: from, to: [to], subject: subject, html: html, reply_to: "info@nrgtech.ca" }) }).catch(function() {}); };
    const html = "<div style=\"font-family:Inter,Arial,sans-serif;font-size:15px;line-height:1.6;color:#13131a;max-width:560px\"><p>Hi " + escapeHtml(first) + ",</p>" +
      "<p>Your NRG Agent trial has started. You have " + OFFER_2027.terms.trialDays + " days, no card needed.</p>" +
      "<p><b>Open it on your phone:</b> go to <a href=\"https://app.nrgtech.ca\">app.nrgtech.ca</a>, enter this email address, and we send you a 6-digit code. On iPhone, tap Share, then Add to Home Screen, and turn on notifications from the More tab so the morning brief and reminders reach you.</p>" +
      "<p><b>Three things to try first:</b><br>1. Tell it about a client: \"Met Priya Shah at the open house, buyer in Kanata, 600 to 700K.\"<br>2. Ask for a to-do: \"Remind me to call the Hendersons Friday at 10.\"<br>3. Connect your Outlook or Google calendar in More, and the morning brief starts tomorrow at 7:30.</p>" +
      "<p>Every message to a client stays a draft until you tap Send. Reply to this email with any question; a person answers.</p><p style=\"color:#676a76\">NRG Agent by NRGTech · Ottawa</p></div>";
    const work = Promise.all([
      send(email, "Your NRG Agent trial has started", html, env.RESEND_FROM_VISITOR || "NRGTech <hello@send.nrgtech.ca>"),
      send(env.NOTIFY_EMAIL || "info@nrgtech.ca", "NRG Agent trial: " + name + " (" + OFFER_2027.segments[segment].label + ")", "<p><b>" + escapeHtml(name) + "</b> started a " + OFFER_2027.terms.trialDays + "-day NRG Agent trial.</p><p>Email: " + escapeHtml(email) + "<br>Segment: " + escapeHtml(OFFER_2027.segments[segment].label) + (company ? "<br>Brokerage: " + escapeHtml(company) : "") + "<br>Ends: " + ends.slice(0, 10) + "</p>", env.RESEND_FROM_INTERNAL || "NRG AI <ai@send.nrgtech.ca>")
    ]);
    if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(work); else await work;
  }
  return { ok: true, already: false, app_url: "https://app.nrgtech.ca", trial_ends: ends };
}
async function handleNrgAgentTrial(request, env, ctx) {
  const json = function(obj, status) { return new Response(JSON.stringify(obj), { status: status || 200, headers: { "content-type": "application/json", "cache-control": "no-store" } }); };
  let body; try { body = await request.json(); } catch (e) { return json({ ok: false, error: "Invalid request." }, 400); }
  if (body.consent !== true) return json({ ok: false, error: "Please tick the consent box so we can email you your sign-in details." }, 400);
  /* honeypot: the hidden "website" field is filled only by bots; answer success and do nothing */
  if (String(body.website || "").trim()) return json({ ok: true, already: false, app_url: "https://app.nrgtech.ca" });
  const segIn = String(body.segment || "").trim().toLowerCase();
  if (a2DemoOnly(segIn)) {
    /* R2: teams and brokerages start with a demo, not the self-serve trial. Keep the lead (waitlist row + info@ note) and hand back the demo link. */
    const w = await addNrgAgentWaitlistEntry(env, ctx, { name: body.name, email: body.email, segment: segIn, company: body.company, source: "trial form, " + segIn + " (demo)", consentText: A2_CONSENT_TEXT, country: request.headers.get("cf-ipcountry") || null });
    if (!w.ok) return json({ ok: false, error: w.error }, w.status || 400);
    return json({ ok: true, demo: true, demo_url: a2DemoHref(env.CALENDLY_EVENT_URL || ""), message: "Thanks. " + OFFER_2027.segments[segIn].label + " plans start with a 30-minute demo, so we can set NRG Agent up for your agents. Pick a time that suits you:" });
  }
  const r = await startNrgAgentTrial(env, ctx, { name: body.name, email: body.email, segment: body.segment, company: body.company, source: body.source, attrib: body.attrib, country: request.headers.get("cf-ipcountry") || "", ip: request.headers.get("cf-connecting-ip") || "" });
  return r.ok ? json(r) : json({ ok: false, error: r.error }, r.status || 400);
}

async function ensureNrgAgentWaitlistTable(env) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS nrg_agent_waitlist (id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, email TEXT NOT NULL UNIQUE, name TEXT, segment TEXT, company TEXT, source TEXT, consent_text TEXT, consent_at TEXT, country TEXT, status TEXT NOT NULL DEFAULT 'waiting', notes TEXT)").run();
}

/* Shared by the waitlist form and the NRG AI chat (join_waitlist tool). fields: name, email, segment, company, source, consentText. */
async function addNrgAgentWaitlistEntry(env, ctx, fields) {
  const clip = function(v, n) { return String(v == null ? "" : v).trim().slice(0, n); };
  const email = clip(fields.email, 200).toLowerCase();
  const name = clip(fields.name, 120);
  const company = clip(fields.company, 160);
  const segment = ["solo", "team", "brokerage"].indexOf(fields.segment) >= 0 ? fields.segment : "solo";
  const source = clip(fields.source, 120);
  const consentText = clip(fields.consentText || A2_CONSENT_TEXT, 600);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, status: 400, error: "Enter a valid email address." };
  if (!name) return { ok: false, status: 400, error: "Please add your name." };
  if (!env.DB) return { ok: false, status: 503, error: "The waitlist is not available right now. Please email info@nrgtech.ca." };
  const now = new Date().toISOString();
  const country = fields.country || null;
  const isTest = email === "journey-test@nrgtech.ca";
  await ensureNrgAgentWaitlistTable(env);
  const existing = await env.DB.prepare("SELECT id FROM nrg_agent_waitlist WHERE email = ?").bind(email).first();
  if (existing) {
    await env.DB.prepare("UPDATE nrg_agent_waitlist SET updated_at = ?, name = ?, segment = ?, company = COALESCE(?, company), consent_text = ?, consent_at = ? WHERE id = ?")
      .bind(now, name, segment, company || null, consentText, now, existing.id).run();
    return { ok: true, already: true };
  }
  await env.DB.prepare("INSERT INTO nrg_agent_waitlist (created_at, updated_at, email, name, segment, company, source, consent_text, consent_at, country, status) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
    .bind(now, now, email, name, segment, company || null, source || null, consentText, now, country, isTest ? "test" : "waiting").run();
  if (!isTest && env.RESEND_API_KEY) {
    const work = fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "content-type": "application/json", "Authorization": "Bearer " + env.RESEND_API_KEY },
      body: JSON.stringify({
        from: env.RESEND_FROM_INTERNAL || "NRG AI <ai@send.nrgtech.ca>",
        to: [env.NOTIFY_EMAIL || "info@nrgtech.ca"],
        subject: "NRG Agent waitlist: " + name + " (" + OFFER_2027.segments[segment].label + ")",
        html: "<p><b>" + escapeHtml(name) + "</b> joined the NRG Agent waitlist.</p><p>Email: " + escapeHtml(email) + "<br>Segment: " + escapeHtml(OFFER_2027.segments[segment].label) + "<br>Brokerage or team: " + escapeHtml(company || "not given") + "<br>From: " + escapeHtml(source || "unknown") + "<br>Country: " + escapeHtml(country || "unknown") + "</p><p>Consent recorded " + escapeHtml(now) + ": " + escapeHtml(consentText) + "</p>"
      })
    }).catch(function() {});
    if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(work); else await work;
  }
  return { ok: true, already: false };
}

async function handleNrgAgentWaitlist(request, env, ctx) {
  const json = function(obj, status) { return new Response(JSON.stringify(obj), { status: status || 200, headers: { "content-type": "application/json", "cache-control": "no-store" } }); };
  let body;
  try { body = await request.json(); } catch (e) { return json({ ok: false, error: "Invalid request." }, 400); }
  if (body.consent !== true) return json({ ok: false, error: "Please tick the consent box so we can email you." }, 400);
  const r = await addNrgAgentWaitlistEntry(env, ctx, { name: body.name, email: body.email, segment: body.segment, company: body.company, source: body.source, consentText: A2_CONSENT_TEXT, country: (request.cf && request.cf.country) || null });
  return r.ok ? json({ ok: true, already: !!r.already }) : json({ ok: false, error: r.error }, r.status || 400);
}

async function a2SitemapXml(env) {
  const urls = ["/", "/nrg-agent", "/digital-foundation", "/pricing", "/teams-and-brokerages", "/nrg-agent/solo-demo", "/nrg-agent/team-demo", "/nrg-agent/brokerage-demo", "/case-studies", "/about", "/blog", "/contact", "/nrg-ai", "/privacy", "/terms"];
  try {
    if (env.DB) {
      const rows = await env.DB.prepare("SELECT slug FROM blog_posts WHERE status = 'published' ORDER BY id DESC LIMIT 500").all();
      (rows.results || []).forEach(function(r) { if (r.slug) urls.push("/blog/" + r.slug); });
    }
  } catch (e) { /* blog table shape differs: sitemap still lists the main pages */ }
  return '<?xml version="1.0" encoding="UTF-8"?>' + "\n" + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    urls.map(function(u) { return "<url><loc>https://nrgtech.ca" + encodeURI(u) + "</loc></url>"; }).join("") + "</urlset>";
}

/* Router for the new site. Returns a Response, or null to fall through. */
async function routeA2Site(request, env, ctx, url) {
  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (path === "/api/nrg-agent/waitlist" && request.method === "POST") return handleNrgAgentWaitlist(request, env, ctx);
  if (path === "/api/nrg-agent/trial" && request.method === "POST") return handleNrgAgentTrial(request, env, ctx);
  /* Microsoft publisher-domain verification (Entra → Branding → Publisher domain → nrgtech.ca); the app id comes from the Worker secret, never from source. */
  if (path === "/.well-known/microsoft-identity-association.json") return new Response(JSON.stringify({ associatedApplications: [{ applicationId: String(env.MS_CLIENT_ID || "") }] }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=3600" } });
  if (path === "/api/admin/demo-asset" && request.method === "POST") return handleA2DemoAssetUpload(request, env, url);
  const demoRoute = a2DemoRoute(path.indexOf("/preview/") === 0 ? path.slice("/preview".length) : path);
  if (demoRoute && demoRoute.part === "/video.mp4" && (request.method === "GET" || request.method === "HEAD")) return handleA2DemoVideo(demoRoute.demo, request, env);
  const calendly = env.CALENDLY_EVENT_URL || "";
  const html = function(s, pv) {
    const h = { "content-type": "text/html; charset=UTF-8" };
    if (pv) { h["X-Robots-Tag"] = "noindex, nofollow"; h["cache-control"] = "no-store"; }
    return new Response(s, { headers: h });
  };
  if (path === "/nrg-agent/started") return html(renderA2TrialStartedPage(env, url.searchParams.get("seg") || "solo"));
  const asset = path.match(/^\/assets\/([a-z0-9][a-z0-9._-]{0,80})$/i);
  if (asset && request.method === "GET") {
    if (!env.FILES) return new Response("Not found", { status: 404 });
    const obj = await env.FILES.get("assets/" + asset[1]);
    if (!obj) return new Response("Not found", { status: 404 });
    const ext = asset[1].split(".").pop().toLowerCase();
    const type = (obj.httpMetadata && obj.httpMetadata.contentType) || ({ png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", svg: "image/svg+xml", gif: "image/gif", mp4: "video/mp4", pdf: "application/pdf" }[ext] || "application/octet-stream");
    return new Response(obj.body, { headers: { "content-type": type, "cache-control": "public, max-age=86400, stale-while-revalidate=604800", "etag": obj.httpEtag || "" } });
  }
  if (path === "/preview") return Response.redirect(url.origin + "/preview/home", 302);
  if (path.indexOf("/preview/") === 0) {
    const sub = path.slice("/preview".length);
    if (sub === "/home") return html(renderA2HomePage(true), true);
    if (sub === "/nrg-agent") return html(renderA2NrgAgentPage(true), true);
    if (sub === "/digital-foundation") return html(renderA2DigitalFoundationPage(true), true);
    if (sub === "/pricing") return html(renderA2PricingPage(true, url, calendly), true);
    if (sub === "/teams-and-brokerages") return html(renderA2TeamsPage(true, calendly), true);
    if (demoRoute && demoRoute.part === "") return html(renderA2DemoPage(demoRoute.demo, true, env, calendly), true);
    if (demoRoute && demoRoute.part === "/deck") return html(renderA2DeckPage(demoRoute.demo, url.searchParams.get("embed") === "1"), true);
    return null;
  }
  if (!A2_LIVE) return null;
  if (path === "/robots.txt") return new Response("User-agent: *\nDisallow: /admin\nDisallow: /portal\nDisallow: /preview/\nDisallow: /api/\nDisallow: /checkout\nDisallow: /welcome\nSitemap: https://nrgtech.ca/sitemap.xml\n", { headers: { "content-type": "text/plain; charset=UTF-8" } });
  if (path === "/sitemap.xml") return new Response(await a2SitemapXml(env), { headers: { "content-type": "application/xml; charset=UTF-8", "cache-control": "public, max-age=3600" } });
  if (path === "/") return html(renderA2HomePage(false));
  if (path === "/nrg-agent") return html(renderA2NrgAgentPage(false, env));
  if (path === "/digital-foundation") return html(renderA2DigitalFoundationPage(false));
  if (path === "/pricing") return html(renderA2PricingPage(false, url, calendly));
  if (path === "/teams-and-brokerages") return html(renderA2TeamsPage(false, calendly));
  if (demoRoute && demoRoute.part === "") return html(renderA2DemoPage(demoRoute.demo, false, env, calendly));
  if (demoRoute && demoRoute.part === "/deck") return html(renderA2DeckPage(demoRoute.demo, url.searchParams.get("embed") === "1"));
  const moved = { "/platform": "/nrg-agent", "/solutions": "/digital-foundation", "/packages": "/pricing?tab=packages", "/solutions/solo-agents": "/pricing", "/solutions/growing-teams": "/teams-and-brokerages", "/solutions/brokerages": "/teams-and-brokerages" }[path];
  if (moved) return Response.redirect(url.origin + moved, 301);
  return null;
}

const A2_CSS = `
  /* ---------- A2: light theme (NRG Agent, booth slide 2026-10-22) ---------- */
  body.a2-light {
    --bg: #f6f7f9; --bg-raised: #eef0f3; --surface: #ffffff; --surface-2: #f1f3f6;
    --border: rgba(19,19,26,.09); --border-strong: rgba(19,19,26,.18);
    --text: #13131a; --text-secondary: #3b3d48; --text-muted: #676a76;
    --accent: #1f7d90; --accent-hover: #23899d; --accent-soft: rgba(79,167,184,.15);
    --accent-2: #6b79d6; --accent-2-soft: rgba(107,121,214,.12);
  }
  html:has(body.a2-light) { background: #f6f7f9; }
  body.a2-light { background: transparent; }
  body.a2-light::before {
    content: ""; position: fixed; inset: -10%; z-index: -1; pointer-events: none;
    background:
      radial-gradient(ellipse 50% 60% at 12% 10%, rgba(79,167,184,.20), rgba(246,247,249,0) 62%),
      radial-gradient(ellipse 45% 55% at 88% 88%, rgba(107,121,214,.17), rgba(246,247,249,0) 62%),
      radial-gradient(ellipse 40% 45% at 72% 16%, rgba(79,167,184,.10), rgba(246,247,249,0) 62%),
      #f6f7f9;
  }
  body.a2-light .hero-aurora { display: none; }
  body.a2-light .page-header, body.a2-light .a2-hero { overflow: visible; }
  body.a2-light .eyebrow { font-family: var(--font-mono); font-size: 12px; font-weight: 600; letter-spacing: 3px; }
  .a2-accent { color: var(--accent); }
  .a2-lockup .logo-wordmark { height: 22px; animation: none; }
  .a2-lockup .mesh-logo-svg { height: 24px; width: 24px; }
  @media (max-width: 640px) { .a2-lockup .logo-wordmark { height: 17px; } .a2-lockup .mesh-logo-svg { height: 19px; width: 19px; } }
  body.a2-light .a2-dd-panel { box-shadow: 0 18px 50px rgba(19,19,26,.14); }
  body.a2-light footer.site { background: rgba(255,255,255,.55); }
  body.a2-light .preview-banner { background: rgba(255,255,255,.7); }
  body.a2-light .a2-final-box { padding: 56px 28px; border-radius: 28px; background: linear-gradient(135deg, rgba(79,167,184,.16), rgba(107,121,214,.14)); border: 1px solid var(--border); }
  body.a2-light .a2-num { display: inline-flex; align-items: center; justify-content: center; min-width: 30px; height: 30px; padding: 0 8px; border-radius: 999px; background: rgba(79,167,184,.14); }
  body.a2-light .a2-df-all .a2-num { background: #fff; }
  /* older pages: dark built-in graphics, recoloured for the light theme */
  body.a2-light .case-card.c1, body.a2-light .case-card.c2, body.a2-light .case-card.c3, body.a2-light .case-card.c4, body.a2-light .case-card.c5 { background: linear-gradient(155deg, #ffffff, #eef4f6); border-color: var(--border); box-shadow: 0 1px 2px rgba(19,19,26,.04), 0 8px 24px rgba(19,19,26,.05); }
  body.a2-light svg [fill="#0d0d10"], body.a2-light svg [fill="#0e0e10"] { fill: #ffffff; }
  body.a2-light svg [fill="#141417"] { fill: #eef4f6; }
  body.a2-light svg [stroke="#232327"], body.a2-light svg [stroke="#1c1c21"] { stroke: rgba(19,19,26,.10); }
  body.a2-light svg [stroke="#3a3a40"], body.a2-light svg [stroke="#4a4a52"] { stroke: #b4bec5; }
  body.a2-light svg [fill="#a1a1a6"] { fill: #676a76; }
  body.a2-light .team-card-graphic { background: linear-gradient(160deg, #ffffff, #eef4f6); }
  body.a2-light .site-preview-chrome { background: #e9edf0; }
  body.a2-light header.site { background: rgba(246,247,249,.82); }
  body.a2-light .mobile-nav { background: rgba(246,247,249,.97); }
  body.a2-light .mobile-nav a.active { background: rgba(19,19,26,.05); }
  body.a2-light .hero-aurora {
    background:
      radial-gradient(ellipse 50% 60% at 12% 10%, rgba(79,167,184,.20), rgba(246,247,249,0) 62%),
      radial-gradient(ellipse 45% 55% at 88% 60%, rgba(107,121,214,.15), rgba(246,247,249,0) 62%);
  }
  body.a2-light .a2-card, body.a2-light .a2-day-item, body.a2-light .a2-int-tile, body.a2-light .a2-pillar, body.a2-light .a2-step { box-shadow: 0 1px 2px rgba(19,19,26,.04), 0 8px 24px rgba(19,19,26,.05); }
  body.a2-light .a2-phone { box-shadow: 0 30px 60px -10px rgba(19,19,26,.28), 0 10px 24px rgba(19,19,26,.08); }
  body.a2-light .footer-newsletter-form button { color: #fff; }
  body.a2-light .preview-banner a, body.a2 .preview-banner a { color: var(--accent); }

  /* ---------- A2: header ---------- */
  .a2-header nav.primary { gap: 24px; }
  .a2-new { display: inline-block; font-size: 9.5px; font-weight: 700; letter-spacing: .8px; text-transform: uppercase; padding: 2px 6px; border-radius: 6px; background: var(--accent-soft); color: var(--accent); vertical-align: 2px; margin-left: 3px; }
  .a2-dd { position: relative; display: flex; align-items: center; }
  .a2-dd > a { display: inline-flex; align-items: center; gap: 6px; }
  .a2-dd-menu { position: absolute; top: 100%; left: -18px; padding-top: 14px; display: none; z-index: 60; }
  .a2-dd:hover .a2-dd-menu, .a2-dd:focus-within .a2-dd-menu { display: block; }
  .a2-dd-panel { display: grid; grid-template-columns: 1fr 1fr; gap: 2px; width: 520px; padding: 10px; background: var(--surface); border: 1px solid var(--border-strong); border-radius: 16px; box-shadow: 0 24px 60px rgba(0,0,0,.35); }
  nav.primary .a2-dd-panel a { padding: 9px 12px; border-radius: 10px; font-size: 13.5px; white-space: normal; }
  nav.primary .a2-dd-panel a:hover { background: var(--surface-2); }
  nav.primary .a2-dd-panel a.active::after { display: none; }
  @media (max-width: 1120px) { .a2-header nav.primary { display: none; } .a2-header .hamburger { display: flex; } }
  @media (max-width: 420px) { .a2-wl-btn { padding: 8px 12px; font-size: 12.5px; } }
  .a2-header .mobile-nav a:last-child { color: var(--accent); font-weight: 600; }

  /* ---------- A2: hero ---------- */
  .a2-hero { padding: 84px 0 40px; }
  .a2 .hero-aurora { height: 100%; -webkit-mask-image: linear-gradient(#000 55%, transparent); mask-image: linear-gradient(#000 55%, transparent); }
  .a2-hero-grid { position: relative; z-index: 1; display: grid; grid-template-columns: 1.15fr .85fr; gap: 56px; align-items: center; }
  .a2-h1 { font-size: clamp(38px, 5.2vw, 62px); font-weight: 800; line-height: 1.04; letter-spacing: -1.6px; }
  .a2-lede { margin-top: 22px; font-size: 18.5px; line-height: 1.6; color: var(--text-secondary); max-width: 580px; }
  .a2-ctas { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 32px; }
  .a2-ctas-center { justify-content: center; }
  .a2-trust { margin-top: 18px; font-size: 13.5px; color: var(--text-muted); }
  @media (max-width: 900px) { .a2-hero-grid { grid-template-columns: 1fr; gap: 44px; } .a2-hero { padding-top: 56px; } }

  /* ---------- A2: phone mockup ---------- */
  .a2-shots { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 28px; align-items: start; }
  .a2-shot { margin: 0; text-align: center; }
  .a2-shot img { width: 100%; max-width: 300px; height: auto; border-radius: 34px; border: 8px solid #0b0b0e; background: #0b0b0e; box-shadow: 0 24px 50px -14px rgba(19,19,26,.35); }
  .a2-shot figcaption { margin-top: 14px; font-size: 14.5px; color: var(--text-secondary); line-height: 1.5; }
  .a2-shot figcaption b { color: var(--text); display: block; margin-bottom: 2px; }
  @media (max-width: 760px) { .a2-shots { grid-template-columns: 1fr; gap: 36px; } }
  .a2-phone { justify-self: center; width: 310px; max-width: 100%; border-radius: 46px; background: #0b0b0e; padding: 11px; border: 1px solid rgba(255,255,255,.12); box-shadow: 0 30px 80px rgba(0,0,0,.55); }
  .a2-screen { position: relative; border-radius: 36px; background: var(--surface); min-height: 580px; padding: 50px 14px 14px; display: flex; flex-direction: column; gap: 10px; overflow: hidden; }
  .a2-screen::before { content: ""; position: absolute; top: 12px; left: 50%; width: 92px; height: 26px; margin-left: -46px; border-radius: 16px; background: #0b0b0e; }
  .a2-app-top { display: flex; align-items: center; gap: 8px; font-size: 13.5px; font-weight: 700; padding: 0 4px 8px; border-bottom: 1px solid var(--border); margin-bottom: 4px; }
  .a2-app-top .mesh-logo-svg { width: 20px; height: 20px; }
  .a2-app-top em { margin-left: auto; font-style: normal; font-weight: 500; font-size: 11.5px; color: var(--text-muted); }
  .a2-bub { max-width: 86%; padding: 10px 13px; border-radius: 17px; font-size: 13px; line-height: 1.45; opacity: 0; transform: translateY(8px); animation: a2In .5s ease forwards; animation-delay: var(--d, 0s); }
  .a2-bub.ai { background: var(--surface-2); border: 1px solid var(--border); border-bottom-left-radius: 5px; color: var(--text); }
  .a2-bub.me { align-self: flex-end; background: var(--accent); color: #fff; border-bottom-right-radius: 5px; }
  .a2-chips { display: flex; flex-wrap: wrap; gap: 6px; opacity: 0; animation: a2In .5s ease forwards; animation-delay: var(--d, 0s); }
  .a2-chips span { font-size: 11.5px; font-weight: 600; padding: 6px 10px; border-radius: 999px; border: 1px solid var(--accent); color: var(--accent); }
  .a2-input { margin-top: auto; border: 1px solid var(--border-strong); border-radius: 999px; padding: 10px 14px; font-size: 12.5px; color: var(--text-muted); }
  @keyframes a2In { to { opacity: 1; transform: none; } }
  @media (prefers-reduced-motion: reduce) { .a2-bub, .a2-chips { animation: none; opacity: 1; transform: none; } }
  @media (max-width: 640px) { .a2-phone { width: 280px; } .a2-screen { min-height: 520px; } }

  /* ---------- A2: cards and grids ---------- */
  .a2-grid { display: grid; gap: 18px; }
  .a2-grid-1 { grid-template-columns: minmax(0, 460px); justify-content: center; }
  .a2-grid-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .a2-grid-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .a2-grid-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .a2-grid-5 { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .a2-narrow { max-width: 860px; }
  @media (max-width: 1100px) { .a2-grid-5 { grid-template-columns: repeat(3, minmax(0, 1fr)); } .a2-grid-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 860px) { .a2-grid-3, .a2-grid-5 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 640px) { .a2-grid-2, .a2-grid-3, .a2-grid-4, .a2-grid-5 { grid-template-columns: 1fr; } }
  .a2-card { position: relative; display: flex; flex-direction: column; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-lg); padding: 26px; }
  .a2-card.featured { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }
  .a2-badge { align-self: flex-start; white-space: nowrap; font-size: 10.5px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; padding: 4px 10px; border-radius: 999px; background: var(--accent-soft); color: var(--accent); }
  .a2-badge-quiet { background: var(--surface-2); color: var(--text-muted); }
  .a2-card-title { font-size: 20px; font-weight: 700; margin-top: 14px; letter-spacing: -.2px; }
  .a2-card-sub { font-size: 14px; line-height: 1.55; color: var(--text-secondary); margin-top: 8px; }
  .a2-card-sub b { color: var(--text); font-weight: 600; }
  .a2-price { font-family: var(--font-mono); font-size: 32px; font-weight: 600; margin-top: 18px; font-variant-numeric: tabular-nums; letter-spacing: -.5px; }
  .a2-price small, .a2-svc-price small { font-family: var(--font-sans); font-size: 13.5px; font-weight: 500; color: var(--text-muted); letter-spacing: 0; margin-left: 2px; }
  .a2-custom { font-family: var(--font-sans); font-weight: 700; }
  .a2-fine { font-size: 12.5px; line-height: 1.5; color: var(--text-muted); margin-top: 6px; }
  .a2-list { list-style: none; padding: 0; margin: 18px 0 0; display: flex; flex-direction: column; gap: 10px; flex: 1; }
  .a2-list li { position: relative; padding-left: 22px; font-size: 14px; line-height: 1.5; color: var(--text-secondary); }
  .a2-list li::before { content: ""; position: absolute; left: 1px; top: 6px; width: 10px; height: 5px; border-left: 2px solid var(--accent); border-bottom: 2px solid var(--accent); transform: rotate(-45deg); }
  .a2-list li.a2-planned { color: var(--text-muted); }
  .a2-list li.a2-planned::before { left: 2px; top: 5px; width: 9px; height: 9px; box-sizing: border-box; border: 1.5px solid var(--text-muted); border-radius: 50%; transform: none; opacity: .75; }
  .a2-card-cta { margin-top: 22px; width: 100%; }
  .a2-pkg .a2-price { font-size: 27px; }
  .a2-pkg .a2-card-title { font-size: 18px; }
  .a2-note { margin-top: 22px; font-size: 14px; color: var(--text-muted); }
  .a2-note a, .a2-callout a { color: var(--accent); font-weight: 600; }
  .a2-note-top { margin: 0 0 8px; }
  .a2-callout { margin-bottom: 22px; padding: 14px 18px; border-radius: 14px; background: var(--accent-soft); color: var(--text); font-size: 14.5px; line-height: 1.5; max-width: 860px; }
  .a2-num { font-family: var(--font-mono); font-size: 12.5px; font-weight: 600; color: var(--accent); }
  .a2-ico { width: 26px; height: 26px; color: var(--accent); flex: none; }

  /* monthly / yearly prices: one of the two is shown */
  .a2-pa { display: none; }
  .a2-pricing[data-bill="annual"] .a2-pm { display: none; }
  .a2-pricing[data-bill="annual"] .a2-pa { display: inline; }

  /* ---------- A2: day, integrations, pillars, steps ---------- */
  .a2-day { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
  .a2-day-item, .a2-pillar, .a2-step { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 22px; }
  .a2-time { font-family: var(--font-mono); font-size: 13px; font-weight: 600; color: var(--accent); }
  .a2-day-item h3, .a2-pillar h3, .a2-step h3 { font-size: 17px; font-weight: 700; margin-top: 10px; }
  .a2-day-item p, .a2-pillar p, .a2-step p { font-size: 14.5px; line-height: 1.55; color: var(--text-secondary); margin-top: 8px; }
  .a2-int { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
  .a2-int-tile { display: flex; gap: 14px; align-items: center; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 16px 18px; }
  .a2-int-tile b { display: block; font-size: 15px; }
  .a2-int-tile span { display: block; font-size: 12.5px; color: var(--text-muted); margin-top: 2px; }
  .a2-pillars { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
  .a2-steps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
  .a2-steps-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  @media (max-width: 960px) { .a2-day, .a2-steps { grid-template-columns: repeat(2, minmax(0, 1fr)); } .a2-int, .a2-pillars, .a2-steps-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 640px) { .a2-day, .a2-steps, .a2-steps-4, .a2-pillars { grid-template-columns: 1fr; } .a2-int { grid-template-columns: 1fr; } }

  /* ---------- A2: Digital Foundation ---------- */
  .a2-df-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
  .a2-df-tile { display: flex; flex-direction: column; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 20px; transition: border-color .15s ease, transform .15s ease; }
  .a2-df-tile:hover { border-color: var(--accent); transform: translateY(-2px); }
  .a2-df-tile h3 { font-size: 15.5px; font-weight: 700; margin-top: 10px; line-height: 1.3; }
  .a2-df-tile p { font-size: 13.5px; line-height: 1.5; color: var(--text-secondary); margin-top: 8px; flex: 1; }
  .a2-from { margin-top: 14px; font-size: 12.5px; font-weight: 600; color: var(--accent); }
  .a2-df-all { background: var(--accent-soft); border-color: transparent; }
  @media (max-width: 1000px) { .a2-df-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 560px) { .a2-df-grid { grid-template-columns: 1fr; } }
  .a2-df-rows { display: flex; flex-direction: column; }
  .a2-df-row { display: grid; grid-template-columns: 340px 1fr; gap: 40px; padding: 34px 0; border-top: 1px solid var(--border); scroll-margin-top: 90px; }
  .a2-df-row-head h3 { font-size: 21px; font-weight: 700; margin-top: 8px; }
  .a2-df-row-head p { font-size: 14.5px; line-height: 1.55; color: var(--text-secondary); margin-top: 10px; }
  .a2-df-svcs { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 14px; }
  .a2-df-svcs li { display: grid; grid-template-columns: 1fr auto; gap: 4px 20px; padding: 14px 18px; background: var(--surface); border: 1px solid var(--border); border-radius: 12px; }
  .a2-df-svcs b { font-size: 15px; }
  .a2-df-svcs span { grid-column: 1; font-size: 13.5px; line-height: 1.5; color: var(--text-secondary); }
  .a2-df-svcs em { grid-column: 2; grid-row: 1 / span 2; align-self: center; font-style: normal; font-family: var(--font-mono); font-weight: 600; font-size: 15px; white-space: nowrap; }
  @media (max-width: 860px) { .a2-df-row { grid-template-columns: 1fr; gap: 18px; } }
  @media (max-width: 520px) { .a2-df-svcs li { grid-template-columns: 1fr; } .a2-df-svcs em { grid-column: 1; grid-row: auto; } }

  /* ---------- A2: pricing ---------- */
  .a2-pricing-section { padding-top: 8px; }
  .a2-controls { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 14px; }
  .a2-switch { display: inline-flex; flex-wrap: wrap; background: var(--surface); border: 1px solid var(--border); border-radius: 999px; padding: 4px; }
  .a2-switch button { border: 0; background: none; color: var(--text-secondary); padding: 10px 18px; border-radius: 999px; font: 600 14px var(--font-sans); cursor: pointer; }
  .a2-switch button.on { background: var(--accent); color: #fff; }
  .a2-switch-small button { padding: 8px 14px; font-size: 13px; }
  /* pricing: two numbered choice steps (who / what), then a "Showing" line with the billing switch */
  .a2-pick { margin-top: 26px; }
  .a2-pick:first-child { margin-top: 0; }
  .a2-pick-head { display: flex; align-items: flex-start; gap: 14px; margin-bottom: 14px; }
  .a2-pick-head .a2-num { font-size: 14px; min-width: 32px; height: 32px; flex: none; margin-top: 1px; }
  .a2-pick-head h2 { font-size: 22px; font-weight: 700; letter-spacing: -.01em; line-height: 1.25; margin: 0; }
  .a2-pick-head p { margin: 4px 0 0; font-size: 14.5px; line-height: 1.5; color: var(--text-secondary); }
  .a2-pick-opts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
  .a2-pick-opt { position: relative; display: flex; align-items: flex-start; gap: 14px; text-align: left; width: 100%; padding: 16px 44px 16px 18px; background: var(--surface); border: 2px solid var(--border); border-radius: 16px; color: var(--text); font-family: var(--font-sans); cursor: pointer; transition: border-color .15s ease, background .15s ease, transform .15s ease, box-shadow .15s ease; box-shadow: 0 1px 2px rgba(19,19,26,.04), 0 8px 24px rgba(19,19,26,.05); }
  .a2-pick-opt:hover { border-color: var(--border-strong); transform: translateY(-1px); }
  .a2-pick-opt:focus-visible { outline: 3px solid var(--accent-soft); outline-offset: 2px; }
  .a2-pick-opt.on { border-color: var(--accent); background: linear-gradient(135deg, rgba(79,167,184,.14), rgba(107,121,214,.10)); }
  .a2-pick-ico { width: 26px; height: 26px; flex: none; color: var(--accent); margin-top: 1px; }
  .a2-pick-text { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
  .a2-pick-text b { font-size: 16px; font-weight: 700; line-height: 1.3; }
  .a2-pick-text span { font-size: 13.5px; line-height: 1.45; color: var(--text-secondary); }
  .a2-pick-check { position: absolute; top: 14px; right: 14px; width: 22px; height: 22px; border-radius: 999px; border: 2px solid var(--border-strong); background: #fff; }
  .a2-pick-check::after { content: ""; position: absolute; left: 5px; top: 4px; width: 9px; height: 5px; border-left: 2.5px solid #fff; border-bottom: 2.5px solid #fff; transform: rotate(-45deg); opacity: 0; }
  .a2-pick-opt.on .a2-pick-check { background: var(--accent); border-color: var(--accent); }
  .a2-pick-opt.on .a2-pick-check::after { opacity: 1; }
  .a2-showing { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px 20px; margin: 30px 0 26px; padding: 12px 16px; border-radius: 14px; background: rgba(255,255,255,.65); border: 1px solid var(--border); }
  .a2-showing-text { font-size: 14.5px; color: var(--text-secondary); }
  .a2-showing-text b { color: var(--text); font-weight: 700; }
  .a2-showing-bill { display: flex; align-items: center; gap: 10px; }
  .a2-showing-bill > span { font-family: var(--font-mono); font-size: 11.5px; font-weight: 600; letter-spacing: 2px; text-transform: uppercase; color: var(--text-muted); }
  .a2-panel-head { max-width: 820px; margin-bottom: 20px; }
  .a2-panel-head h2 { font-size: 24px; font-weight: 700; letter-spacing: -.01em; line-height: 1.25; margin: 0; }
  .a2-panel-head p { margin: 8px 0 0; font-size: 15px; line-height: 1.55; color: var(--text-secondary); }
  @media (max-width: 860px) { .a2-pick-tab { grid-template-columns: 1fr; } .a2-pick-head h2 { font-size: 20px; } .a2-panel-head h2 { font-size: 21px; } .a2-showing { scroll-margin-top: 84px; } }
  @media (max-width: 560px) { .a2-pick-seg { grid-template-columns: 1fr; } .a2-pick-opt { padding: 14px 42px 14px 14px; } }
  /* legacy tab bar (no longer rendered on /pricing; kept for any other page that uses it) */
  .a2-tabs { display: flex; gap: 26px; border-bottom: 1px solid var(--border); margin: 26px 0 30px; overflow-x: auto; }
  .a2-tabs button { border: 0; background: none; color: var(--text-muted); padding: 12px 0; font: 600 15px var(--font-sans); cursor: pointer; border-bottom: 2px solid transparent; margin-bottom: -1px; white-space: nowrap; }
  .a2-tabs button.on { color: var(--text); border-bottom-color: var(--accent); }
  .a2-seg, .a2-tab { display: none; }
  .a2-pricing[data-seg="solo"] .a2-seg[data-seg="solo"],
  .a2-pricing[data-seg="team"] .a2-seg[data-seg="team"],
  .a2-pricing[data-seg="brokerage"] .a2-seg[data-seg="brokerage"] { display: block; }
  .a2-pricing[data-tab="agent"] .a2-tab[data-tab="agent"],
  .a2-pricing[data-tab="packages"] .a2-tab[data-tab="packages"],
  .a2-pricing[data-tab="services"] .a2-tab[data-tab="services"] { display: block; }
  .a2-svc-group { margin-top: 26px; }
  .a2-svc-head { display: flex; align-items: baseline; gap: 12px; padding-bottom: 10px; border-bottom: 1px solid var(--border-strong); }
  .a2-svc-head h3 { font-size: 17px; font-weight: 700; }
  .a2-svc { display: grid; grid-template-columns: 1fr auto; gap: 6px 28px; padding: 16px 0; border-bottom: 1px solid var(--border); }
  .a2-svc-name { font-size: 15px; font-weight: 600; }
  .a2-svc-inc { font-size: 13.5px; line-height: 1.5; color: var(--text-secondary); margin-top: 4px; max-width: 720px; }
  .a2-svc-price { font-family: var(--font-mono); font-size: 17px; font-weight: 600; white-space: nowrap; text-align: right; }
  .a2-add { display: inline-flex; align-items: center; gap: 10px; cursor: pointer; }
  .a2-add input { width: 18px; height: 18px; accent-color: var(--accent); flex: none; margin: 0; }
  .a2-svc-auto { padding-left: 28px; }
  .a2-cart .a2-svc-inc, .a2-cart .a2-tags { margin-left: 28px; }
  .a2-cart-bar { position: sticky; bottom: 14px; z-index: 5; display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-top: 22px; padding: 12px 14px 12px 20px; border-radius: 999px; background: var(--surface); border: 1px solid var(--border-strong); box-shadow: 0 12px 34px rgba(19,19,26,.12); }
  .a2-cart.has-items .a2-cart-bar { border-color: var(--accent); }
  .a2-cart-sum { font-size: 14px; font-weight: 600; }
  @media (max-width: 560px) { .a2-cart-bar { border-radius: 18px; flex-direction: column; align-items: stretch; text-align: center; } }
  body.a2-cart-active #nrgAiLauncher { display: none !important; }
  .a2-buy { margin: 0; }
  .a2-cta-note { margin-top: 10px; font-size: 12px; color: var(--text-muted); text-align: center; }
  .a2-cta-note a { color: var(--accent); font-weight: 600; }
  .a2-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
  .a2-tag { font-size: 11.5px; font-weight: 600; padding: 3px 9px; border-radius: 999px; background: var(--surface-2); color: var(--text-muted); }
  @media (max-width: 560px) { .a2-svc { grid-template-columns: 1fr; } .a2-svc-price { text-align: left; } .a2-switch button { padding: 9px 13px; } }
  .a2-terms { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
  .a2-term { padding: 20px 0; border-top: 1px solid var(--border-strong); }
  .a2-term h3 { font-size: 16px; font-weight: 700; }
  .a2-term p { font-size: 14px; line-height: 1.55; color: var(--text-secondary); margin-top: 8px; }
  @media (max-width: 860px) { .a2-terms { grid-template-columns: 1fr 1fr; } }
  @media (max-width: 560px) { .a2-terms { grid-template-columns: 1fr; } }

  /* ---------- A2: quotes, FAQ, waitlist, footer ---------- */
  .a2-quote { margin: 0; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-lg); padding: 28px; }
  .a2-quote blockquote { margin: 0; font-size: 16.5px; line-height: 1.6; color: var(--text); }
  .a2-quote figcaption { margin-top: 16px; font-size: 13.5px; font-weight: 600; color: var(--accent); }
  .a2-faq { max-width: 820px; display: flex; flex-direction: column; }
  .a2-faq details { border-top: 1px solid var(--border); padding: 18px 0; }
  .a2-faq details:last-child { border-bottom: 1px solid var(--border); }
  .a2-faq summary { cursor: pointer; font-size: 16.5px; font-weight: 600; list-style: none; display: flex; justify-content: space-between; gap: 16px; }
  .a2-faq summary::-webkit-details-marker { display: none; }
  .a2-faq summary::after { content: "+"; color: var(--accent); font-weight: 400; font-size: 22px; line-height: 1; }
  .a2-faq details[open] summary::after { content: "–"; }
  .a2-faq p { margin-top: 10px; font-size: 15px; line-height: 1.6; color: var(--text-secondary); }
  .a2-wl-section { scroll-margin-top: 70px; }
  .a2-wl { display: grid; grid-template-columns: .9fr 1.1fr; gap: 48px; align-items: start; background: var(--surface); border: 1px solid var(--border); border-radius: 26px; padding: 44px; }
  .a2-wl h2 { font-size: clamp(28px, 3.4vw, 38px); font-weight: 800; letter-spacing: -.6px; line-height: 1.1; }
  .a2-wl > div > p { margin-top: 14px; font-size: 16px; line-height: 1.6; color: var(--text-secondary); }
  .a2-form { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  .a2-form label { display: flex; flex-direction: column; gap: 6px; font-size: 13px; font-weight: 600; color: var(--text-secondary); }
  .a2-form label em { font-style: normal; font-weight: 400; color: var(--text-muted); }
  .a2-form input:not([type=checkbox]), .a2-form select { font: 500 15px var(--font-sans); color: var(--text); background: var(--bg); border: 1px solid var(--border-strong); border-radius: 12px; padding: 12px 14px; outline: none; width: 100%; }
  .a2-form input:focus, .a2-form select:focus { border-color: var(--accent); }
  .a2-form .a2-hp { position: absolute !important; left: -10000px; top: auto; width: 1px; height: 1px; overflow: hidden; }
  .a2-form .a2-check { grid-column: 1 / -1; flex-direction: row; align-items: flex-start; gap: 10px; font-weight: 400; line-height: 1.5; }
  .a2-form .a2-check input { margin-top: 3px; width: 17px; height: 17px; accent-color: var(--accent); flex: none; }
  .a2-form .btn { grid-column: 1 / -1; justify-self: start; }
  .a2-form-msg { grid-column: 1 / -1; font-size: 14px; min-height: 20px; color: var(--text-muted); }
  .a2-form-msg.success { color: var(--accent); font-weight: 600; }
  .a2-form-msg.error { color: #c0392b; }
  body:not(.a2-light) .a2-form-msg.error { color: #e58a8a; }
  @media (max-width: 860px) { .a2-wl { grid-template-columns: 1fr; padding: 28px 22px; gap: 26px; } }
  @media (max-width: 520px) { .a2-form { grid-template-columns: 1fr; } }
  .a2-footer .footer-cols { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  @media (max-width: 900px) { .a2-footer .footer-cols { grid-template-columns: 1fr 1fr; } }
  @media (max-width: 520px) { .a2-footer .footer-cols { grid-template-columns: 1fr; } }
  .a2-mls-legal { margin-top: 40px; font-size: 11.5px; line-height: 1.55; color: var(--text-muted); max-width: 900px; }
  .a2 section { scroll-margin-top: 80px; }
`;
