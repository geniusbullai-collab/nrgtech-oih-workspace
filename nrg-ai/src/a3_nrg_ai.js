/* A3 (2026-10-27): NRG AI quotes the public 2027 prices, recommends a plan and adds visitors to the NRG Agent waitlist.
   2026-11-24: NRG Agent is live; NRG AI points visitors to the free trial, the waitlist is only for those who would rather wait.
   2026-11-25 (R2): Team and Brokerage NRG Agent, and the team/brokerage packages that include it, start with a demo (offer_booking), never the trial or checkout.
   Source: nrg-ai/src/a3_nrg_ai.js, inserted into worker.js by scripts/patch_a3_nrg_ai.py. Reads OFFER_2027 only. */
const A3_TOOLS = [
  {
    name: "price_quote",
    description: "Exact public price for a combination, from NRGTech's 2027 price list (CAD, before tax). Give a segment plus either a package_id OR nrg_agent (with agent_tier assist or pro for solo), optional extra service ids, extra agents (team/brokerage), and billing. Returns each line and the monthly and yearly totals, MLS(R) data connection included where needed.",
    input_schema: { type: "object", properties: {
      segment: { type: "string", description: "solo, team or brokerage" },
      package_id: { type: "string", description: "e.g. solo-essentials, team-growth, brokerage-complete" },
      nrg_agent: { type: "boolean", description: "true for NRG Agent on its own (no package)" },
      agent_tier: { type: "string", description: "solo only: assist (no MLS data) or pro" },
      service_ids: { type: "array", items: { type: "string" }, description: "extra Digital Foundation service ids, e.g. lseo, blog, ads1" },
      extra_agents: { type: "integer", description: "agents beyond the seats included (team 5, brokerage 15)" },
      billing: { type: "string", description: "monthly or annual" }
    }, required: ["segment"], additionalProperties: false }
  },
  {
    name: "join_waitlist",
    description: "Add the visitor to the NRG Agent waitlist so the NRGTech team emails them about NRG Agent. It does NOT start the free trial (visitors start that themselves at nrgtech.ca/nrg-agent). Use it only for visitors who would rather wait or asked to be kept posted, only after they clearly said yes to joining, and only with the name and email they gave in this chat.",
    input_schema: { type: "object", properties: {
      name: { type: "string" },
      email: { type: "string" },
      segment: { type: "string", description: "solo, team or brokerage" },
      company: { type: "string", description: "brokerage or team name, if given" },
      consent_quote: { type: "string", description: "the visitor's exact words agreeing to join" }
    }, required: ["name", "email", "segment", "consent_quote"], additionalProperties: false }
  }
];

function a3LineMoney(x) { return offerMoney(Math.round(Number(x) * 100) / 100); }

/* Public catalog lookup for the NRG AI chat: inclusions WITH public prices. */
function a3LookupOffer(input) {
  input = input || {};
  const q = String(input.query || "").toLowerCase().trim();
  const terms = q ? q.split(/[\s,/]+/).filter(function(t) { return t.length > 2; }) : [];
  const seg = OFFER_2027.segments[input.segment] ? input.segment : null;
  const mls = function(s) { return OFFER_2027.mlsData.monthly[s]; };
  const out = {};
  const pkgs = [];
  Object.keys(OFFER_2027.packages).forEach(function(s) {
    OFFER_2027.packages[s].forEach(function(p) {
      if (input.package_id) { if (p.id === input.package_id) pkgs.push(p); return; }
      if (seg && s !== seg) return;
      if (terms.length && !terms.some(function(t) { return (p.displayName + " " + p.tagline + " " + p.description + " " + p.highlights.join(" ")).toLowerCase().indexOf(t) !== -1; })) return;
      pkgs.push(p);
    });
  });
  if (pkgs.length) out.packages = pkgs.slice(0, 10).map(function(p) {
    const f = p.usesMls ? mls(p.segment) : 0;
    return { id: p.id, name: p.displayName, segment: p.segment, tagline: p.tagline, description: p.description, includes: p.highlights,
      includes_nrg_agent: !!p.agent, price_per_month: a3LineMoney(p.monthly + f), price_per_year: a3LineMoney(p.annual + f * OFFER_2027.mlsData.billedMonthsPerYear),
      mls_included: f ? "yes, " + a3LineMoney(f) + "/mo of the monthly price" : "not needed",
      how_to_start: p.agent ? "start NRG Agent with the 14-day free trial at nrgtech.ca/nrg-agent (" + p.segment + " seats from day one); the NRGTech team sets the website and the rest up after, a 30-minute walk-through is offered (offer_booking)" : "subscribe at nrgtech.ca/pricing" };
  });
  const tiers = OFFER_2027.agentTiers.filter(function(t) {
    if (input.package_id) return t.id === input.package_id;
    if (seg && t.segment !== seg) return false;
    return !terms.length || terms.some(function(x) { return ("nrg agent assistant app pa " + t.name + " " + t.summary).toLowerCase().indexOf(x) !== -1; });
  });
  if (tiers.length) out.nrg_agent_plans = tiers.map(function(t) {
    const f = t.mls ? mls(t.segment) : 0;
    const segInfo = OFFER_2027.segments[t.segment];
    return { id: t.id, name: t.name, segment: t.segment, summary: t.summary, price_per_month: a3LineMoney(t.monthly + f), price_per_year: a3LineMoney(t.annual + f * OFFER_2027.mlsData.billedMonthsPerYear),
      mls_included: f ? "yes, " + a3LineMoney(f) + "/mo of the monthly price" : "no MLS data on this plan",
      agents_included: segInfo.seatsIncluded, extra_agent: segInfo.extraSeat ? a3LineMoney(segInfo.extraSeat) + "/mo, up to " + segInfo.maxAgents + " agents" : null,
      status: t.segment === "solo" ? "live; 14-day free trial, no card, at nrgtech.ca/nrg-agent; founding members (first 20 solo) lock $49.99/mo for as long as they stay subscribed" : t.segment === "team" ? "live; 14-day free trial for the whole team, no card, at nrgtech.ca/nrg-agent, or subscribe on nrgtech.ca/pricing (Team tab); includes lead routing, the team Today with leaderboard, goals and GCI, shared team facts" : "live; 14-day free trial for the whole office, no card, at nrgtech.ca/nrg-agent, or subscribe on nrgtech.ca/pricing (Brokerage tab); includes everything in Team plus teams with team leads, the Office Today with a compliance review queue, an audit log, office report and routing by team; multi-office is planned (Enterprise)" };
  });
  if (terms.length && !input.package_id) {
    const svcs = OFFER_2027.services.filter(function(s) { const hay = (s.name + " " + s.category + " " + s.includes + " " + s.id).toLowerCase(); return terms.some(function(t) { return hay.indexOf(t) !== -1; }); });
    if (svcs.length) out.services = svcs.slice(0, 12).map(function(s) {
      const p = offerServicePrice(s.id, seg || "solo");
      return { id: s.id, name: s.name, category: s.category, includes: s.includes, price_per_month: a3LineMoney(p) + (s.perUnit ? " per listing" : "") + " (" + (seg || "solo") + ")",
        included_with_nrg_agent: !!s.includedWithAgent, free_with_website_or_crm: !!s.includedWithWebsiteOrCrm, minimum_months_on_monthly_billing: s.minimumMonths || 0,
        needs_mls_data_connection: s.id === "idx" };
    });
  }
  if (!out.packages && !out.nrg_agent_plans && !out.services) out.message = "No match. Try a package id (e.g. solo-growth), a segment, or a word like website, CRM, SEO, social, ads, branding.";
  out.mls_data_connection = "Client's own " + OFFER_2027.mlsData.provider + " feed: " + a3LineMoney(mls("solo")) + "/mo solo and team, " + a3LineMoney(mls("brokerage")) + "/mo brokerage, one per account, billed all 12 months.";
  out.reminder = "Quote these public prices exactly (CAD, before tax). For combinations, call price_quote.";
  return out;
}

function a3PriceQuote(input) {
  input = input || {};
  const seg = OFFER_2027.segments[input.segment] ? input.segment : "solo";
  const q = offerQuote({
    segment: seg,
    packageId: input.package_id || null,
    agent: !input.package_id && input.nrg_agent !== false,
    agentTier: input.agent_tier === "assist" ? "assist" : "pro",
    serviceIds: Array.isArray(input.service_ids) ? input.service_ids : [],
    extraSeats: input.extra_agents || 0,
    billing: input.billing === "annual" ? "annual" : "monthly"
  });
  if (!q.ok) return q;
  return {
    segment: q.segment,
    lines: q.lines.map(function(l) { return { item: l.name, per_month: a3LineMoney(l.monthly) }; }),
    total_per_month: a3LineMoney(q.monthlyTotal),
    total_per_year_if_paid_yearly: a3LineMoney(q.annualTotal),
    yearly_saving: a3LineMoney(Math.round((q.monthlyTotal * 12 - q.annualTotal) * 100) / 100),
    agents_included: q.seats || null,
    minimum_term: q.minimumMonths ? q.minimumMonths + " months on monthly billing" : "month to month",
    notes: q.notes,
    next_step: seg !== "solo" && q.lines.some(function(l) { return l.kind === "package" && offerPackage(l.id) && offerPackage(l.id).agent; }) ? "Packages that bundle NRG Agent with a website start with the 14-day trial; the website is set up by the NRGTech team after, a 30-minute walk-through is offered: offer_booking. NRG Agent on its own has the trial and online checkout on every plan." : null,
    reminder: "CAD, before tax. Quote these totals word for word."
  };
}

async function a3JoinWaitlist(env, input) {
  input = input || {};
  const quote = String(input.consent_quote || "").trim().slice(0, 300);
  if (!quote) return { ok: false, error: "Ask the visitor first and pass their exact words of agreement as consent_quote." };
  const r = await addNrgAgentWaitlistEntry(env, null, {
    name: input.name, email: input.email, segment: input.segment, company: input.company,
    source: "/nrg-ai chat", consentText: "Agreed in the NRG AI chat to join the NRG Agent waitlist and be emailed by NRGTech about NRG Agent: “" + quote + "”"
  });
  return r.ok ? { ok: true, already_on_list: !!r.already, message: (r.already ? "They were already on the waitlist; details updated." : "Added to the NRG Agent waitlist.") + " This did not start a trial." } : r;
}

/* Opening message when a visitor arrives from a "Get this package" button on /pricing. */
function a3PackageSeed(pkgId) {
  const p = offerPackage(pkgId);
  if (!p) return null;
  const f = p.usesMls ? OFFER_2027.mlsData.monthly[p.segment] : 0;
  const segLabel = { solo: "a solo agent", team: "a team", brokerage: "a brokerage" }[p.segment];
  return "(The visitor arrived from the Pricing page after clicking \"Get this package\" on " + p.displayName + " (" + segLabel + "), listed at " + a3LineMoney(p.monthly + f) + "/mo" + (f ? " including the MLS(R) data connection" : "") + ". Greet them warmly in one short sentence, confirm that package and its price in a few words, do NOT ask which type of business they are, and ask the first question that helps the team set it up for them.)";
}

/* "Already know what you want?" section on /nrg-ai: the new solo packages, linking back into the chat with ?package=. */
function a3NrgAiPackagesSection() {
  const cards = OFFER_2027.packages.solo.map(function(p) { return a2PackageCard(p, false); }).join("");
  return `<section class="tight">
  <div class="wrap">
    <div class="section-head">
      <div class="eyebrow">Or start from a package</div>
      <h2>Already know what you want?</h2>
      <p>Pick a package and NRG AI starts from there. Solo agent prices shown; team and brokerage packages are on the <a href="/pricing?tab=packages" style="color:var(--accent);font-weight:600;">pricing page</a>.</p>
    </div>
    <div class="a2-grid a2-grid-5">${cards}</div>
  </div>
</section>`;
}
