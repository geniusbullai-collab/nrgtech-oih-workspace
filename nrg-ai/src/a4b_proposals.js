/* A4b (2026-10-27): client proposals on the 2027 price list. New proposals carry pricing_model "2027": monthly subscriptions,
   no setup fees, no deposit; the portal's confirm step opens a Stripe subscription checkout (A4) for the selected sections.
   Proposals without pricing_model keep the legacy catalog, setup fees and 50% deposit. Source: nrg-ai/src/a4b_proposals.js,
   inserted by scripts/patch_a4b_proposals.py.
   2026-11-24: NRG Agent is live. Wording only: NRG Agent sections point the client to the 14-day free trial at nrgtech.ca/nrg-agent
   (no card) and the self-serve subscription there; the proposal checkout still bills only the other sections (no billing change).
   2026-11-25 MLS(R) guard: when the portal email already pays the MLS line on another active subscription (a4MlsCoverFor), the portal
   totals, pay card and checkout leave the MLS line out. The cover is looked up per request (a4bApplyMlsCover) and never saved.
   2026-11-25 QA: a cover counts only when active and at least as expensive as this proposal's MLS line (never under-bill); the
   proposal's own subscription is found by proposal_id. One ensureNrgCustomersTable per request.
   2026-11-25 R2: Team and Brokerage NRG Agent (plans and the packages that include it) start with a 30-minute demo, not the trial. */
const A4B_PROMPT = "PRICING MODEL 2027 (this OVERRIDES every instruction above about the pricing catalog, tier packages, setup fees, one-time prices, deposits and payment terms):\n" +
  "- Use ONLY the NRGTECH PRICE LIST below. Every price is a monthly subscription in CAD before tax. There are NO setup fees, NO one-time prices and NO deposit.\n" +
  "- catalog_service_ids must contain ids copied exactly from the square brackets in the price list: a package id (e.g. solo-presence), an NRG Agent plan id (solo-assist, solo-pro, team, brokerage) or a Digital Foundation service id (e.g. web_pro, idx, crm, lseo). One id per section, except that a section may hold several closely related service ids. Use at most ONE package in the whole proposal.\n" +
  "- NRG Agent is live, but this proposal's checkout does not bill it: the client starts NRG Agent with the " + OFFER_2027.terms.trialDays + "-day free trial at nrgtech.ca/nrg-agent (no card needed) and subscribes there. Do NOT recommend the Essentials, Growth or Complete packages (they include NRG Agent and cannot be bought through checkout). When the client needs the website, CRM or marketing now, recommend the foundation pieces (the Launch or Presence package and/or individual services) and, if NRG Agent fits, add ONE separate section with the right NRG Agent plan id whose description says the client starts it with the " + OFFER_2027.terms.trialDays + "-day free trial at nrgtech.ca/nrg-agent (no card needed) and subscribes there; for a solo plan, add that founding members (the first " + OFFER_2027.terms.foundingMembers.seats + " solo agents) lock " + offerMoney(OFFER_2027.terms.foundingMembers.lockedPrice) + "/mo for as long as they stay subscribed. For a team or brokerage plan (team, brokerage) the description says instead that it starts with a 30-minute demo where we set NRG Agent up with their agents (no trial, no online checkout).\n" +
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
function a4bQuote(ids, seg, cover) {
  const pkgs = [], tiers = [], svcs = [];
  ids.forEach(function(id) {
    const p = a4bPackageFor(id, seg); if (p) { pkgs.push(p); return; }
    const t = a4bTier(id); if (t) { tiers.push(t); return; }
    if (offerService(id) && svcs.indexOf(id) < 0) svcs.push(id);
  });
  const pkg = pkgs[0] || null, tier = tiers[0] || null;
  const q = offerQuote({ segment: seg, packageId: pkg ? pkg.id : null, agent: !pkg && !!tier, agentTier: tier && tier.id === "solo-assist" ? "assist" : "pro", serviceIds: svcs, billing: "monthly" });
  if (!q.ok) return { ok: false, monthly: 0, annual: 0, mls: 0, sellable: { packageId: null, serviceIds: [] }, agentParts: [], founding: false, agentPackage: false, demoOnly: false };
  let monthly = q.monthlyTotal, annual = q.annualTotal;
  let hasMls = q.lines.some(function(l) { return l.kind === "mls"; });
  if (pkg && !pkg.agent && tier) {
    monthly += tier.monthly; annual += tier.annual;
    if (tier.mls && !hasMls) { monthly += OFFER_2027.mlsData.monthly[seg]; annual += OFFER_2027.mlsData.monthly[seg] * OFFER_2027.mlsData.billedMonthsPerYear; hasMls = true; }
  }
  let mlsCovered = false;
  if (cover && hasMls) { const m = OFFER_2027.mlsData.monthly[seg]; monthly -= m; annual -= m * OFFER_2027.mlsData.billedMonthsPerYear; hasMls = false; mlsCovered = true; }
  const agentParts = [];
  if (pkg && pkg.agent) agentParts.push(pkg.displayName);
  if (tier) agentParts.push(tier.name);
  const founding = !!(tier && tier.segment === OFFER_2027.terms.foundingMembers.segment);
  return { ok: true, monthly: a4bRound(monthly), annual: a4bRound(annual), mls: hasMls ? OFFER_2027.mlsData.monthly[seg] : 0,
    sellable: { packageId: pkg && !pkg.agent ? pkg.id : null, serviceIds: svcs }, agentParts: agentParts, founding: founding, agentPackage: !!(pkg && pkg.agent), demoOnly: seg !== "solo" && agentParts.length > 0, mlsCovered: mlsCovered, notes: q.notes };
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

/* 2026-11-24 wording: where NRG Agent starts (the free trial) and the founding-member price. */
function a4bTrialText() { return "the " + OFFER_2027.terms.trialDays + "-day free trial at nrgtech.ca/nrg-agent (no card needed)"; }
function a4bFoundingText() { return "Founding members lock " + offerMoney(OFFER_2027.terms.foundingMembers.lockedPrice) + "/mo for as long as they stay subscribed."; }
function a4bDemoText() { return "Starts with a 30-minute demo, where we set NRG Agent up with your agents; not part of this proposal's checkout."; }
function a4bAgentPriceNote(ids, seg, needsMls) {
  if (seg !== "solo") return a4bDemoText() + (needsMls ? " Plus the MLS® data connection (" + offerMoney(OFFER_2027.mlsData.monthly[seg]) + "/mo)." : "");
  const pkg = ids.map(function(id) { return a4bPackageFor(id, seg); }).filter(function(p) { return p && p.agent; })[0] || null;
  const tier = ids.map(a4bTier).filter(Boolean)[0] || null;
  const mls = needsMls ? " Plus the MLS® data connection (" + offerMoney(OFFER_2027.mlsData.monthly[seg]) + "/mo)" + (pkg ? "." : ", billed with your NRG Agent subscription.") : "";
  if (pkg) return "Start with " + a4bTrialText() + "; we set up the rest of this package with you after." + mls;
  return "Start with " + a4bTrialText() + ", then subscribe there." + (tier && tier.segment === OFFER_2027.terms.foundingMembers.segment ? " " + a4bFoundingText() : "") + mls;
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
      if (isAgent) rec.price_note = a4bAgentPriceNote(a4bIdsOf(rec), seg, r.needsMls);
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
  const note = (q.mls ? "Includes the MLS® data connection (" + offerMoney(q.mls) + "/mo). " : "") + (q.agentParts.length && q.demoOnly ? "NRG Agent (" + q.agentParts.join(", ") + ") starts with a 30-minute demo, where we set it up with your agents; it is not part of this proposal's checkout. " : "") + (q.agentParts.length && !q.demoOnly ? "NRG Agent (" + q.agentParts.join(", ") + ") is not part of this proposal's checkout: start it with " + a4bTrialText() + (q.agentPackage ? "; we set up the rest of the package with you after. " : " and subscribe there. ") : "") + "Prices before tax.";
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

function a4bMlsFree(lines) { return (lines || []).filter(function(l) { return l.productId !== A4_PRODUCT_PREFIX + "mls"; }); }
/* The MLS cover for this portal request. Once this proposal has an active subscription, what it was billed wins (its own mls_covered_by);
   before that, any other active subscription for the portal email that bills MLS. */
async function a4bMlsCoverForPortal(env, session, cp, opts) {
  if (!env.DB || !session || !a4bIs2027(cp)) return null;
  if (!(opts && opts.ensured)) await ensureNrgCustomersTable(env);
  /* this proposal's own subscription (by proposal_id, set at checkout and by the webhook; the "Proposal #N:" note only for older rows) */
  const own = await env.DB.prepare("SELECT mls_covered_by FROM nrg_customers WHERE (proposal_id = ? OR (proposal_id IS NULL AND notes LIKE ?)) AND status IN ('active', 'canceling', 'past_due') ORDER BY id DESC LIMIT 1").bind(parseInt(session.proposalId, 10) || 0, "Proposal #" + session.proposalId + ":%").first();
  if (own) {
    if (!own.mls_covered_by) return null;
    const carrier = await env.DB.prepare("SELECT agent_tier FROM nrg_customers WHERE stripe_subscription_id = ?").bind(own.mls_covered_by).first();
    return { by: own.mls_covered_by, label: a4CoverLabel(carrier), agent: !!(carrier && carrier.agent_tier) };
  }
  const seg = cp.pricing_segment || "solo";
  return a4MlsCoverFor(env, session.email, { proposalId: session.proposalId, livemode: a4StripeLive(env), minMonthly: Number(OFFER_2027.mlsData.monthly[seg]) || 0, ensured: true });
}
/* Portal hook: attach the cover to this request's proposal object (non-enumerable, so it is never written back). */
async function a4bApplyMlsCover(env, session, cp) {
  if (!cp || !a4bIs2027(cp)) return;
  let cover = null;
  try { cover = await a4bMlsCoverForPortal(env, session, cp); } catch (e) { cover = null; }
  Object.defineProperty(cp, "__a4bMlsCover", { value: cover, enumerable: false, configurable: true, writable: true });
}

function a4bSelectedTotals(cp, selection) {
  const seg = cp.pricing_segment || "solo";
  const sel = a4bSelectedIds(cp, selection);
  const q = a4bQuote(sel.ids, seg, cp.__a4bMlsCover || null);
  const extra = sel.overrides.reduce(function(a, o) { return a + o.monthly; }, 0);
  const list = Array.isArray(cp.recommended_solution) ? cp.recommended_solution : [];
  return { setup: 0, monthly: a4bRound(q.monthly + extra), mls: q.mls, agentParts: q.agentParts, founding: q.founding, agentPackage: q.agentPackage, demoOnly: q.demoOnly, mlsCovered: q.mlsCovered, mlsCoverLabel: q.mlsCovered && cp.__a4bMlsCover ? cp.__a4bMlsCover.label : null, count: selectedSectionIndexes(cp, selection).length, total: list.filter(function(s) { return !s || s.selectable !== false; }).length };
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
    if (built.ok) now = cp.__a4bMlsCover ? a4bRound(a4bMlsFree(built.lines).reduce(function(a, l) { return a + l.cents; }, 0) / 100) : built.quote.monthlyTotal;
  }
  return a4bRound(now + sel.overrides.reduce(function(a, o) { return a + o.monthly; }, 0));
}

function a4bPortalPayCard(cp, selection, projectStage, justPaid) {
  const t = a4bSelectedTotals(cp, selection);
  const now = a4bFirstCharge(cp, selection) || 0;
  const mlsLine = t.mlsCovered ? "<p class=\"sub\" style=\"margin-top:8px;\" data-mls-covered=\"1\">MLS® data connection: already on " + escapeHtml(t.mlsCoverLabel || "your NRG Agent subscription") + ", so it isn't charged again here.</p>" : "";
  const agentLine = t.agentParts.length && t.demoOnly ? "<p class=\"sub\" style=\"margin-top:8px;\">" + escapeHtml(t.agentParts.join(", ")) + " isn't part of this checkout. It starts with a 30-minute demo, where we set NRG Agent up with your agents: book it at <a href=\"/teams-and-brokerages\" style=\"color:var(--accent)\">nrgtech.ca/teams-and-brokerages</a>.</p>"
    : t.agentParts.length ? "<p class=\"sub\" style=\"margin-top:8px;\">" + escapeHtml(t.agentParts.join(", ")) + " isn't part of this checkout. Start it with the " + OFFER_2027.terms.trialDays + "-day free trial at <a href=\"/nrg-agent#waitlist\" style=\"color:var(--accent)\">nrgtech.ca/nrg-agent</a> (no card needed)" + (t.agentPackage ? "; we set up the rest of the package with you after." : " and subscribe there when you're ready.") + (t.founding ? " " + a4bFoundingText() : "") + "</p>" : "";
  if (projectStage === "paid") {
    return `<div class="portal-card" data-mls-check="1">
        <h2>${now > 0 ? "Subscription active" : "Confirmed"}</h2>
        <p class="sub">${now > 0 ? "✓ You've confirmed the proposal and your subscription is active (" + offerMoney(now) + "/mo plus tax). Manage your card and invoices any time at <a href=\"/billing\" style=\"color:var(--accent)\">nrgtech.ca/billing</a>." : "✓ You've confirmed the proposal. Nothing is due today."}</p>
        ${mlsLine}${agentLine}
        ${justPaid ? `<div style="margin-top:10px; padding:10px 14px; background:rgba(79,167,184,.12); border:1px solid rgba(79,167,184,.3); border-radius:8px; font-size:13px; color:var(--accent);">Payment received. Thank you! Next: your NDA and intake form below.</div>` : ""}
      </div>`;
  }
  return `<div class="portal-card" data-mls-check="1">
        <h2>${now > 0 ? "Start Your Subscription" : "Nothing Due Today"}</h2>
        <p class="sub">${now > 0 ? "✓ You've confirmed the proposal. Start your subscription for the selected sections: " + offerMoney(now) + "/mo plus tax, billed monthly by card through our secure checkout. No setup fees." : "✓ You've confirmed the proposal. There's nothing to pay today."}</p>
        ${mlsLine}${agentLine}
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
  let cover = null;
  let ensured = false;
  try { if (env.DB) { await ensureNrgCustomersTable(env); ensured = true; } cover = await a4bMlsCoverForPortal(env, session, cp, { ensured: ensured }); } catch (e) { cover = null; }
  if (!q.sellable.packageId && !q.sellable.serviceIds.length && !sel.overrides.length) {
    if (row.project_stage !== "paid") {
      await advanceProjectStage(env, session.proposalId, "paid");
      await logProjectEvent(env, session.proposalId, "client", "no_downpayment", "Nothing due today: the selected sections are NRG Agent (" + q.agentParts.join(", ") + "), which the client starts with " + (q.demoOnly ? "a 30-minute demo." : a4bTrialText() + "."));
      await advanceProposalStatus(env, session.proposalId, "payment_done");
    }
    return json({ ok: true, url: "https://nrgtech.ca/portal?paid=1&free=1" });
  }
  if (!env.STRIPE_SECRET_KEY) return json({ ok: false, error: "Online payment isn't set up yet. Please contact your NRGTech representative." }, 503);
  let built = (q.sellable.packageId || q.sellable.serviceIds.length) ? a4CheckoutLines(seg, "monthly", q.sellable.packageId, q.sellable.serviceIds) : { ok: true, segment: seg, billing: "monthly", packageId: null, serviceIds: [], lines: [], quote: { monthlyTotal: 0, annualTotal: 0, minimumMonths: 0, notes: [] } };
  if (!built.ok) return json({ ok: false, error: built.error }, 400);
  const mlsSkipped = !!(cover && a4LinesHaveMls(built.lines));
  if (mlsSkipped) built.lines = a4bMlsFree(built.lines);
  sel.overrides.forEach(function(o) { built.lines.push({ productName: o.name, name: o.name, cents: Math.round(o.monthly * 100), interval: "month" }); });
  const r = await a4CreateCheckoutSession(env, built, { email: session.email, clientReferenceId: String(session.proposalId), successUrl: "https://nrgtech.ca/portal?paid=1", cancelUrl: "https://nrgtech.ca/portal", extraMeta: mlsSkipped ? { proposal_id: String(session.proposalId), mls_covered_by: String(cover.by).slice(0, 200) } : { proposal_id: String(session.proposalId) }, mlsCoveredBy: mlsSkipped ? cover.by : null, ensured: ensured });
  if (!r.ok) return json({ ok: false, error: r.error }, r.status || 502);
  await logProjectEvent(env, session.proposalId, "client", "checkout_started", "Opened the subscription checkout (" + offerMoney(a4bRound(built.lines.reduce(function(a, l) { return a + l.cents; }, 0) / 100)) + "/mo plus tax)." + (mlsSkipped ? " MLS® data connection not billed here: " + cover.by + " already carries it." : ""));
  return json({ ok: true, url: r.url });
}
