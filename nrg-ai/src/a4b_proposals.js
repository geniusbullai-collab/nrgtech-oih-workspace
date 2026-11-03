/* A4b (2026-10-27): client proposals on the 2027 price list. New proposals carry pricing_model "2027": monthly subscriptions,
   no setup fees, no deposit; the portal's confirm step opens a Stripe subscription checkout (A4) for the selected sections.
   Proposals without pricing_model keep the legacy catalog, setup fees and 50% deposit. Source: nrg-ai/src/a4b_proposals.js,
   inserted by scripts/patch_a4b_proposals.py. */
const A4B_PROMPT = "PRICING MODEL 2027 (this OVERRIDES every instruction above about the pricing catalog, tier packages, setup fees, one-time prices, deposits and payment terms):\n" +
  "- Use ONLY the NRGTECH PRICE LIST below. Every price is a monthly subscription in CAD before tax. There are NO setup fees, NO one-time prices and NO deposit.\n" +
  "- catalog_service_ids must contain ids copied exactly from the square brackets in the price list: a package id (e.g. solo-presence), an NRG Agent plan id (solo-assist, solo-pro, team, brokerage) or a Digital Foundation service id (e.g. web_pro, idx, crm, lseo). One id per section, except that a section may hold several closely related service ids. Use at most ONE package in the whole proposal.\n" +
  "- NRG Agent is in development and cannot be billed yet. Do NOT recommend the Essentials, Growth or Complete packages (they include NRG Agent). When the client needs the website, CRM or marketing now, recommend the foundation pieces (the Launch or Presence package and/or individual services) and, if NRG Agent fits, add ONE separate section with the right NRG Agent plan id whose description says it starts when NRG Agent launches, with founding-member pricing for the first 20 solo agents.\n" +
  "- Never create a section for the MLS(R) data connection; it is added automatically once for any plan that uses listings.\n" +
  "- price_basis is always \"monthly\". Set price_low and price_high to your best-effort monthly figure; they are recalculated automatically.\n" +
  "- recommended_tier_id: the package id you used, or null.\n" +
  "- total_estimate and investment_summary: setup_low and setup_high are null; monthly_low and monthly_high are the monthly total. payment_terms: \"Billed monthly by card through our secure checkout, or yearly with 2 months free on our services; plus applicable tax. Website, branding and CRM plans have a 12-month minimum on monthly billing. No setup fees.\"\n" +
  "- A team instruction to set a specific price still wins: use it exactly and set price_override true, as described above.\n\n" +
  "NRGTECH PRICE LIST:\n";

function a4bIs2027(p) { return !!(p && (p.pricing_model === "2027" || (p.client_proposal && p.client_proposal.pricing_model === "2027"))); }
function a4bModelOfJson(json) { try { return a4bIs2027(JSON.parse(json || "null")) ? "2027" : "legacy"; } catch (e) { return "legacy"; } }
function a4bIdsOf(rec) { return Array.isArray(rec && rec.catalog_service_ids) ? rec.catalog_service_ids.map(String) : (rec && rec.catalog_service_id ? [String(rec.catalog_service_id)] : []); }
function a4bRound(x) { return Math.round(Number(x) * 100) / 100; }

/* A package id from any segment, mapped to the same package for this segment. */
function a4bPackageFor(id, seg) {
  const p = offerPackage(id);
  if (!p) return null;
  if (p.segment === seg) return p;
  return OFFER_2027.packages[seg].filter(function(x) { return x.name === p.name; })[0] || null;
}
function a4bTier(id) { return OFFER_2027.agentTiers.filter(function(t) { return t.id === id; })[0] || null; }

/* Whole-proposal (or selection) quote: one MLS line, compliance free with a website or CRM, what can be charged now. */
function a4bQuote(ids, seg) {
  const pkgs = [], tiers = [], svcs = [];
  ids.forEach(function(id) {
    const p = a4bPackageFor(id, seg); if (p) { pkgs.push(p); return; }
    const t = a4bTier(id); if (t) { tiers.push(t); return; }
    if (offerService(id) && svcs.indexOf(id) < 0) svcs.push(id);
  });
  const pkg = pkgs[0] || null, tier = tiers[0] || null;
  const q = offerQuote({ segment: seg, packageId: pkg ? pkg.id : null, agent: !pkg && !!tier, agentTier: tier && tier.id === "solo-assist" ? "assist" : "pro", serviceIds: svcs, billing: "monthly" });
  if (!q.ok) return { ok: false, monthly: 0, annual: 0, mls: 0, sellable: { packageId: null, serviceIds: [] }, agentParts: [] };
  let monthly = q.monthlyTotal, annual = q.annualTotal;
  let hasMls = q.lines.some(function(l) { return l.kind === "mls"; });
  if (pkg && !pkg.agent && tier) {
    monthly += tier.monthly; annual += tier.annual;
    if (tier.mls && !hasMls) { monthly += OFFER_2027.mlsData.monthly[seg]; annual += OFFER_2027.mlsData.monthly[seg] * OFFER_2027.mlsData.billedMonthsPerYear; hasMls = true; }
  }
  const agentParts = [];
  if (pkg && pkg.agent) agentParts.push(pkg.displayName);
  if (tier) agentParts.push(tier.name);
  return { ok: true, monthly: a4bRound(monthly), annual: a4bRound(annual), mls: hasMls ? OFFER_2027.mlsData.monthly[seg] : 0,
    sellable: { packageId: pkg && !pkg.agent ? pkg.id : null, serviceIds: svcs }, agentParts: agentParts, notes: q.notes };
}

function a4bRecPrice(ids, seg, allIds) {
  let sum = 0, resolved = 0, needsMls = false;
  const webOrCrm = allIds.some(function(id) { const s = offerService(id); const p = a4bPackageFor(id, seg); return (s && (s.categoryKey === "website" || s.categoryKey === "crm")) || (p && p.services.some(function(x) { const z = offerService(x); return z && (z.categoryKey === "website" || z.categoryKey === "crm"); })); });
  ids.forEach(function(id) {
    const p = a4bPackageFor(id, seg); if (p) { sum += p.monthly; resolved++; if (p.usesMls) needsMls = true; return; }
    const t = a4bTier(id); if (t) { sum += t.monthly; resolved++; if (t.mls) needsMls = true; return; }
    const s = offerService(id); if (s) { resolved++; if (id === "idx") needsMls = true; if (!(id === "comp" && webOrCrm)) sum += offerServicePrice(id, seg); }
  });
  return { monthly: a4bRound(sum), resolved: resolved, needsMls: needsMls };
}

const A4B_PAYMENT_TERMS = "Billed monthly by card through our secure checkout, or yearly with 2 months free on our services; plus applicable tax. Website, branding and CRM plans have a 12-month minimum on monthly billing. No setup fees.";

function applyOfferPricing2027(parsed) {
  const seg = pricingSegmentFromBusinessType(parsed.contact && parsed.contact.business_type);
  parsed.pricing_model = "2027";
  const cp = parsed.client_proposal;
  if (cp) { cp.pricing_model = "2027"; cp.pricing_segment = seg; }
  const lists = [parsed.recommended_services, cp && cp.recommended_solution].filter(Array.isArray);
  lists.forEach(function(list) {
    const allIds = [];
    list.forEach(function(rec) { allIds.push.apply(allIds, a4bIdsOf(rec)); });
    list.forEach(function(rec) {
      if (!rec || typeof rec !== "object" || rec.price_override === true) return;
      const r = a4bRecPrice(a4bIdsOf(rec), seg, allIds);
      if (!r.resolved) return;
      rec.price_low = r.monthly; rec.price_high = r.monthly; rec.price_basis = "monthly";
      const isAgent = a4bIdsOf(rec).some(function(id) { const p = a4bPackageFor(id, seg); return !!a4bTier(id) || (p && p.agent); });
      if (isAgent) rec.price_note = "Starts when NRG Agent launches; founding members lock their price." + (r.needsMls ? " Plus the MLS® data connection, shared across your plan." : "");
      else if (r.needsMls) rec.price_note = "Plus the MLS® data connection (" + offerMoney(OFFER_2027.mlsData.monthly[seg]) + "/mo), shared across your plan.";
      else if (a4bIdsOf(rec).indexOf("comp") >= 0 && r.monthly === 0) rec.price_note = "Free with your website or CRM plan.";
    });
  });
  const cpList = cp && Array.isArray(cp.recommended_solution) ? cp.recommended_solution : (parsed.recommended_services || []);
  const ids = [];
  let overrides = 0;
  cpList.forEach(function(rec) { if (rec && rec.price_override === true) { if (typeof rec.price_low === "number") overrides += rec.price_low; } else ids.push.apply(ids, a4bIdsOf(rec)); });
  const q = a4bQuote(ids, seg);
  const monthly = a4bRound(q.monthly + overrides);
  const note = (q.mls ? "Includes the MLS® data connection (" + offerMoney(q.mls) + "/mo). " : "") + (q.agentParts.length ? "NRG Agent (" + q.agentParts.join(", ") + ") is billed only from launch. " : "") + "Prices before tax.";
  parsed.total_estimate = Object.assign(parsed.total_estimate || {}, { setup_low: null, setup_high: null, monthly_low: monthly || null, monthly_high: monthly || null, basis_notes: note });
  if (cp) cp.investment_summary = Object.assign(cp.investment_summary || {}, { setup_low: null, setup_high: null, monthly_low: monthly || null, monthly_high: monthly || null, annual_total: q.annual ? a4bRound(q.annual + overrides * 12) : null, payment_terms: A4B_PAYMENT_TERMS, notes: note });
  return parsed;
}

function a4bSelectedIds(cp, selection) {
  const list = cp && Array.isArray(cp.recommended_solution) ? cp.recommended_solution : [];
  const ids = [], overrides = [];
  selectedSectionIndexes(cp, selection).forEach(function(i) {
    const rec = list[i]; if (!rec) return;
    if (rec.price_override === true) { if (typeof rec.price_low === "number" && rec.price_low > 0) overrides.push({ name: String(rec.headline || rec.category || "Custom service").slice(0, 120), monthly: rec.price_low }); }
    else ids.push.apply(ids, a4bIdsOf(rec));
  });
  return { ids: ids, overrides: overrides };
}

function a4bSelectedTotals(cp, selection) {
  const seg = cp.pricing_segment || "solo";
  const sel = a4bSelectedIds(cp, selection);
  const q = a4bQuote(sel.ids, seg);
  const extra = sel.overrides.reduce(function(a, o) { return a + o.monthly; }, 0);
  const list = Array.isArray(cp.recommended_solution) ? cp.recommended_solution : [];
  return { setup: 0, monthly: a4bRound(q.monthly + extra), mls: q.mls, agentParts: q.agentParts, count: selectedSectionIndexes(cp, selection).length, total: list.filter(function(s) { return !s || s.selectable !== false; }).length };
}

/* What the first subscription charge covers (sellable now). 0 = nothing to charge (e.g. NRG Agent only). */
function a4bFirstCharge(cp, selection) {
  if (!selection || !Array.isArray(selection.selected)) return null;
  const seg = cp.pricing_segment || "solo";
  const sel = a4bSelectedIds(cp, selection);
  const q = a4bQuote(sel.ids, seg);
  let now = 0;
  if (q.sellable.packageId || q.sellable.serviceIds.length) {
    const built = a4CheckoutLines(seg, "monthly", q.sellable.packageId, q.sellable.serviceIds);
    if (built.ok) now = built.quote.monthlyTotal;
  }
  return a4bRound(now + sel.overrides.reduce(function(a, o) { return a + o.monthly; }, 0));
}

function a4bPortalPayCard(cp, selection, projectStage, justPaid) {
  const t = a4bSelectedTotals(cp, selection);
  const now = a4bFirstCharge(cp, selection) || 0;
  const agentLine = t.agentParts.length ? "<p class=\"sub\" style=\"margin-top:8px;\">" + escapeHtml(t.agentParts.join(", ")) + " starts when NRG Agent launches. Nothing is charged for it until then, and your founding-member price is kept.</p>" : "";
  if (projectStage === "paid") {
    return `<div class="portal-card">
        <h2>${now > 0 ? "Subscription active" : "Confirmed"}</h2>
        <p class="sub">${now > 0 ? "✓ You've confirmed the proposal and your subscription is active (" + offerMoney(now) + "/mo plus tax). Manage your card and invoices any time at <a href=\"/billing\" style=\"color:var(--accent)\">nrgtech.ca/billing</a>." : "✓ You've confirmed the proposal. Nothing is due today."}</p>
        ${agentLine}
        ${justPaid ? `<div style="margin-top:10px; padding:10px 14px; background:rgba(79,167,184,.12); border:1px solid rgba(79,167,184,.3); border-radius:8px; font-size:13px; color:var(--accent);">Payment received. Thank you! Next: your NDA and intake form below.</div>` : ""}
      </div>`;
  }
  return `<div class="portal-card">
        <h2>${now > 0 ? "Start Your Subscription" : "Nothing Due Today"}</h2>
        <p class="sub">${now > 0 ? "✓ You've confirmed the proposal. Start your subscription for the selected sections: " + offerMoney(now) + "/mo plus tax, billed monthly by card through our secure checkout. No setup fees." : "✓ You've confirmed the proposal. There's nothing to pay today."}</p>
        ${agentLine}
        <div id="portalPayError" style="display:none; color:#c0392b; font-size:13px; margin-bottom:10px;"></div>
        <button type="button" class="btn btn-primary" id="portalPayBtn" onclick="portalPayDownpayment()">${now > 0 ? "Start Subscription (" + offerMoney(now) + "/mo) →" : "Continue →"}</button>
      </div>`;
}

async function a4bPortalCheckout(env, session, cp, row) {
  const json = function(o, s) { return new Response(JSON.stringify(o), { status: s || 200, headers: { "content-type": "application/json" } }); };
  const finalSel = await latestClientSelection(env, session.proposalId, "final");
  const seg = cp.pricing_segment || "solo";
  const sel = a4bSelectedIds(cp, finalSel);
  const q = a4bQuote(sel.ids, seg);
  if (!q.sellable.packageId && !q.sellable.serviceIds.length && !sel.overrides.length) {
    if (row.project_stage !== "paid") {
      await advanceProjectStage(env, session.proposalId, "paid");
      await logProjectEvent(env, session.proposalId, "client", "no_downpayment", "Nothing due today: the selected sections start when NRG Agent launches (" + q.agentParts.join(", ") + ").");
      await advanceProposalStatus(env, session.proposalId, "payment_done");
    }
    return json({ ok: true, url: "https://nrgtech.ca/portal?paid=1&free=1" });
  }
  if (!env.STRIPE_SECRET_KEY) return json({ ok: false, error: "Online payment isn't set up yet. Please contact your NRGTech representative." }, 503);
  let built = (q.sellable.packageId || q.sellable.serviceIds.length) ? a4CheckoutLines(seg, "monthly", q.sellable.packageId, q.sellable.serviceIds) : { ok: true, segment: seg, billing: "monthly", packageId: null, serviceIds: [], lines: [], quote: { monthlyTotal: 0, annualTotal: 0, minimumMonths: 0, notes: [] } };
  if (!built.ok) return json({ ok: false, error: built.error }, 400);
  sel.overrides.forEach(function(o) { built.lines.push({ productName: o.name, name: o.name, cents: Math.round(o.monthly * 100), interval: "month" }); });
  const r = await a4CreateCheckoutSession(env, built, { email: session.email, clientReferenceId: String(session.proposalId), successUrl: "https://nrgtech.ca/portal?paid=1", cancelUrl: "https://nrgtech.ca/portal", extraMeta: { proposal_id: String(session.proposalId) } });
  if (!r.ok) return json({ ok: false, error: r.error }, r.status || 502);
  await logProjectEvent(env, session.proposalId, "client", "checkout_started", "Opened the subscription checkout (" + offerMoney(a4bRound(built.lines.reduce(function(a, l) { return a + l.cents; }, 0) / 100)) + "/mo plus tax).");
  return json({ ok: true, url: r.url });
}
