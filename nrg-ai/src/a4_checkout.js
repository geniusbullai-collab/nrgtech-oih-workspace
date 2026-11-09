/* A4 (2026-10-27): self-serve Stripe subscription checkout for the 2027 offer.
   Sells Digital Foundation services and the packages WITHOUT NRG Agent (Launch, Presence); NRG Agent stays waitlist-only until launch.
   Prices are computed from OFFER_2027 at checkout time (Stripe price_data on fixed products "nrg27_<id>"), so Stripe never drifts from the site.
   Tax: Stripe Tax (automatic_tax), prices exclusive of tax. Source: nrg-ai/src/a4_checkout.js, inserted by scripts/patch_a4_checkout.py. */
const A4_PRODUCT_PREFIX = "nrg27_";

function a4Sellable(kind, id) {
  if (kind === "package") { const p = offerPackage(id); return !!(p && !p.agent); }
  if (kind === "service") return !!offerService(id);
  return false;
}

/* Lines to charge, from the same quote engine the site and NRG AI use. Returns { ok, lines:[{productId,name,cents,interval}], quote } */
function a4CheckoutLines(segment, billing, packageId, serviceIds, agentTier) {
  const seg0 = OFFER_2027.segments[segment] ? segment : "solo";
  const bill = billing === "annual" ? "annual" : "monthly";
  /* Go-live (2026-11-05): an NRG Agent plan on its own (Assist, Pro, Team, Brokerage); Pro and up carry the MLS® data line. */
  if (agentTier) {
    const tier = (OFFER_2027.agentTiers || []).filter(function(t) { return t.id === agentTier; })[0];
    if (!tier) return { ok: false, error: "That NRG Agent plan doesn't exist." };
    const interval = bill === "annual" ? "year" : "month";
    const lines = [{ productId: A4_PRODUCT_PREFIX + "agent_" + String(tier.id).replace(/[^a-z0-9_-]/gi, "_"), name: tier.name, cents: Math.round((bill === "annual" ? tier.annual : tier.monthly) * 100), interval: interval }];
    const mlsMonthly = tier.mls ? Number(OFFER_2027.mlsData.monthly[tier.segment]) || 0 : 0;
    if (mlsMonthly) lines.push({ productId: A4_PRODUCT_PREFIX + "mls", name: "MLS® data connection (" + OFFER_2027.mlsData.provider + ")", cents: Math.round((bill === "annual" ? mlsMonthly * OFFER_2027.mlsData.billedMonthsPerYear : mlsMonthly) * 100), interval: interval });
    return { ok: true, segment: tier.segment, billing: bill, packageId: null, serviceIds: [], agentTier: tier.id, lines: lines, quote: { ok: true, monthlyTotal: Math.round((tier.monthly + mlsMonthly) * 100) / 100, minimumMonths: 0, lines: [] } };
  }
  const seg = seg0;
  if (packageId && !a4Sellable("package", packageId)) return { ok: false, error: "That package bundles NRG Agent with a website. Start the NRG Agent trial or plan first; we set the website up with you after." };
  const ids = (Array.isArray(serviceIds) ? serviceIds : []).filter(function(id, i, a) { return a4Sellable("service", id) && a.indexOf(id) === i; }).slice(0, 20);
  if (!packageId && !ids.length) return { ok: false, error: "Pick a package or at least one service first." };
  const q = offerQuote({ segment: seg, packageId: packageId || null, agent: false, serviceIds: ids, billing: bill });
  if (!q.ok) return { ok: false, error: q.error };
  const lines = q.lines.filter(function(l) { return l.monthly > 0; }).map(function(l) {
    const yearly = l.kind === "mls" ? Math.round(l.monthly * l.annualMonths * 100) / 100 : offerAnnual(l.monthly);
    const amount = bill === "annual" ? yearly : l.monthly;
    const productId = A4_PRODUCT_PREFIX + (l.kind === "mls" ? "mls" : String(l.id).replace(/[^a-z0-9_-]/gi, "_"));
    return { productId: productId, name: l.kind === "mls" ? "MLS® data connection (" + OFFER_2027.mlsData.provider + ")" : l.name, cents: Math.round(amount * 100), interval: bill === "annual" ? "year" : "month" };
  });
  return { ok: true, segment: seg, billing: bill, packageId: packageId || null, serviceIds: ids, lines: lines, quote: q };
}

async function a4Stripe(env, method, path, params) {
  const r = await fetch("https://api.stripe.com/v1/" + path, {
    method: method,
    headers: { "Authorization": "Bearer " + env.STRIPE_SECRET_KEY, "content-type": "application/x-www-form-urlencoded" },
    body: params ? params.toString() : undefined
  });
  let d = {};
  try { d = await r.json(); } catch (e) { d = { error: { message: "Stripe returned an unreadable reply (HTTP " + r.status + ")." } }; }
  return { ok: r.ok, status: r.status, data: d };
}

async function a4EnsureProducts(env, lines) {
  for (let i = 0; i < lines.length; i++) {
    const p = new URLSearchParams();
    p.set("id", lines[i].productId);
    p.set("name", lines[i].name);
    p.set("metadata[catalog]", "nrgtech-2027");
    const r = await a4Stripe(env, "POST", "products", p);
    if (!r.ok && !(r.data.error && r.data.error.code === "resource_already_exists")) return r.data.error && r.data.error.message;
  }
  return null;
}

async function ensureNrgCustomersTable(env) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS nrg_customers (id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, email TEXT, name TEXT, segment TEXT, billing TEXT, package_id TEXT, service_ids TEXT, monthly_total REAL, period_total REAL, minimum_months INTEGER, stripe_session_id TEXT UNIQUE, stripe_customer_id TEXT, stripe_subscription_id TEXT, livemode INTEGER, status TEXT NOT NULL DEFAULT 'checkout_started', notes TEXT)").run();
  for (const col of [["agent_tier", "TEXT"], ["period_end", "TEXT"], ["attrib", "TEXT"]]) { try { await env.DB.prepare("ALTER TABLE nrg_customers ADD COLUMN " + col[0] + " " + col[1]).run(); } catch (e) { /* already there */ } }
}

/* POST /checkout (form) or /api/checkout/subscribe (JSON). Creates a Stripe subscription Checkout Session. */
async function handleA4Checkout(request, env, asJson) {
  const fail = function(msg, status) {
    if (asJson) return new Response(JSON.stringify({ ok: false, error: msg }), { status: status || 400, headers: { "content-type": "application/json", "cache-control": "no-store" } });
    return new Response(renderA4MessagePage("Checkout couldn't start", msg, "/pricing", "Back to pricing"), { status: status || 400, headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store" } });
  };
  let input = {};
  try {
    if (asJson) input = await request.json();
    else {
      const f = await request.formData();
      input = { segment: f.get("segment"), billing: f.get("billing"), packageId: f.get("package") || null, serviceIds: f.getAll("service"), email: f.get("email") || "", agentTier: f.get("agent") || null, attrib: f.get("attrib") || "" };
    }
  } catch (e) { return fail("We couldn't read that request. Please try again."); }
  const built = a4CheckoutLines(String(input.segment || "solo"), String(input.billing || "monthly"), input.packageId ? String(input.packageId) : null, (input.serviceIds || []).map(String), input.agentTier ? String(input.agentTier) : null);
  if (!built.ok) return fail(built.error);
  if (!env.STRIPE_SECRET_KEY) return fail("Online checkout isn't available right now. Please email info@nrgtech.ca and we'll set you up.", 503);
  const email = String(input.email || "").trim().toLowerCase().slice(0, 200);
  const r = await a4CreateCheckoutSession(env, built, { email: email, attrib: input.attrib || "", cancelUrl: "https://nrgtech.ca/pricing?seg=" + built.segment + "&bill=" + built.billing + "&tab=" + (built.packageId ? "packages" : "services") });
  if (!r.ok) return fail(r.error, r.status || 502);
  if (asJson) return new Response(JSON.stringify({ ok: true, url: r.url }), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
  return new Response(null, { status: 303, headers: { "Location": r.url, "cache-control": "no-store" } });
}

/* Shared by the pricing page and the client portal (A4b). opts: email, cancelUrl, successUrl, clientReferenceId, extraMeta.
   A line with productName (custom team-priced item) uses product_data instead of a catalog product. */
async function a4CreateCheckoutSession(env, built, opts) {
  opts = opts || {};
  const email = String(opts.email || "").trim().toLowerCase().slice(0, 200);
  const q = built.quote;
  const minimum = q.minimumMonths && built.billing === "monthly" ? q.minimumMonths : 0;
  const names = built.lines.map(function(l) { return l.name; });
  const params = new URLSearchParams();
  params.set("mode", "subscription");
  params.set("success_url", opts.successUrl || "https://nrgtech.ca/welcome?session_id={CHECKOUT_SESSION_ID}");
  params.set("cancel_url", opts.cancelUrl || "https://nrgtech.ca/pricing");
  if (opts.clientReferenceId) params.set("client_reference_id", String(opts.clientReferenceId));
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) params.set("customer_email", email);
  params.set("billing_address_collection", "required");
  params.set("phone_number_collection[enabled]", "true");
  params.set("tax_id_collection[enabled]", "true");
  if (env.STRIPE_AUTOMATIC_TAX !== "off") params.set("automatic_tax[enabled]", "true");
  built.lines.forEach(function(l, i) {
    params.set("line_items[" + i + "][price_data][currency]", "cad");
    if (l.productName) params.set("line_items[" + i + "][price_data][product_data][name]", l.productName);
    else params.set("line_items[" + i + "][price_data][product]", l.productId);
    params.set("line_items[" + i + "][price_data][unit_amount]", String(l.cents));
    params.set("line_items[" + i + "][price_data][recurring][interval]", l.interval);
    params.set("line_items[" + i + "][price_data][tax_behavior]", "exclusive");
    params.set("line_items[" + i + "][quantity]", "1");
  });
  const meta = Object.assign({ kind: "nrg27_subscription", segment: built.segment, billing: built.billing, package_id: built.packageId || "", agent_tier: built.agentTier || "", attrib: String((opts && opts.attrib) || "").slice(0, 450), service_ids: built.serviceIds.join(",").slice(0, 480), minimum_months: String(minimum), offer_version: OFFER_2027.version }, opts.extraMeta || {});
  Object.keys(meta).forEach(function(k) { params.set("metadata[" + k + "]", meta[k]); params.set("subscription_data[metadata][" + k + "]", meta[k]); });
  params.set("custom_text[submit][message]", "Prices are in Canadian dollars; tax is added for your province. " + (minimum ? "Website, branding and CRM plans have a " + minimum + "-month minimum on monthly billing. " : "") + "By subscribing you agree to our Terms of Service at nrgtech.ca/terms.");
  let r = await a4Stripe(env, "POST", "checkout/sessions", params);
  if (!r.ok && r.data.error && /no such product/i.test(r.data.error.message || "")) {
    const err = await a4EnsureProducts(env, built.lines.filter(function(l) { return !l.productName; }));
    if (err) return { ok: false, status: 502, error: "Stripe couldn't set up the products: " + err };
    r = await a4Stripe(env, "POST", "checkout/sessions", params);
  }
  if (!r.ok || !r.data.url) return { ok: false, status: 502, error: (r.data.error && r.data.error.message) || "Stripe couldn't start checkout. Please try again." };
  const monthlyNow = a4bRoundCents(built.lines, "month"), periodNow = a4bRoundCents(built.lines, null);
  try {
    if (env.DB) {
      await ensureNrgCustomersTable(env);
      const now = new Date().toISOString();
      await env.DB.prepare("INSERT INTO nrg_customers (created_at, updated_at, email, segment, billing, package_id, service_ids, monthly_total, period_total, minimum_months, stripe_session_id, livemode, status, notes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
        .bind(now, now, email || null, built.segment, built.billing, built.packageId, built.serviceIds.join(","), built.billing === "monthly" ? monthlyNow : q.monthlyTotal, periodNow, minimum, r.data.id, r.data.livemode ? 1 : 0, email === "journey-test@nrgtech.ca" ? "test" : "checkout_started", (opts.clientReferenceId ? "Proposal #" + opts.clientReferenceId + ": " : "") + names.join(" + ").slice(0, 480)).run();
    }
  } catch (e) { /* the Stripe session is what matters; the webhook fills the record in */ }
  return { ok: true, url: r.data.url, id: r.data.id };
}
function a4bRoundCents(lines, interval) { return Math.round(lines.filter(function(l) { return !interval || l.interval === interval; }).reduce(function(a, l) { return a + l.cents; }, 0)) / 100; }

/* GET /api/checkout/quote?seg=&bill=&package=&service=a&service=b — live total for the pricing page basket. */
function handleA4Quote(url) {
  const built = a4CheckoutLines(url.searchParams.get("seg") || "solo", url.searchParams.get("bill") || "monthly", url.searchParams.get("package") || null, url.searchParams.getAll("service"));
  const body = built.ok
    ? { ok: true, lines: built.lines.map(function(l) { return { name: l.name, amount: offerMoney(l.cents / 100) }; }), total: offerMoney((built.billing === "annual" ? built.quote.annualTotal : built.quote.monthlyTotal)), per: built.billing === "annual" ? "yr" : "mo", notes: built.quote.notes, minimum_months: built.billing === "monthly" ? built.quote.minimumMonths : 0 }
    : { ok: false, error: built.error };
  return new Response(JSON.stringify(body), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}

/* Webhook events for 2027 subscriptions. Returns true when the event was ours. */
async function a4HandleWebhookEvent(env, event, ctx) {
  const obj = (event.data && event.data.object) || {};
  if (!env.DB) return false;
  if (event.type === "checkout.session.completed" && obj.metadata && obj.metadata.kind === "nrg27_subscription") {
    await ensureNrgCustomersTable(env);
    const now = new Date().toISOString();
    const cd = obj.customer_details || {};
    const email = (cd.email || obj.customer_email || "").toLowerCase();
    const isTest = email === "journey-test@nrgtech.ca";
    const existing = await env.DB.prepare("SELECT id, notes FROM nrg_customers WHERE stripe_session_id = ?").bind(obj.id).first();
    if (existing) {
      await env.DB.prepare("UPDATE nrg_customers SET updated_at = ?, email = ?, name = ?, stripe_customer_id = ?, stripe_subscription_id = ?, livemode = ?, status = ? WHERE id = ?")
        .bind(now, email, cd.name || null, obj.customer || null, obj.subscription || null, obj.livemode ? 1 : 0, isTest ? "test" : "active", existing.id).run();
    } else {
      const rebuilt = a4CheckoutLines(obj.metadata.segment, obj.metadata.billing, obj.metadata.package_id || null, String(obj.metadata.service_ids || "").split(",").filter(Boolean), obj.metadata.agent_tier || null);
      const planNames = rebuilt.ok ? rebuilt.lines.map(function(l) { return l.name; }).join(" + ").slice(0, 500) : null;
      await env.DB.prepare("INSERT INTO nrg_customers (created_at, updated_at, email, name, segment, billing, package_id, service_ids, monthly_total, period_total, minimum_months, stripe_session_id, stripe_customer_id, stripe_subscription_id, livemode, status, notes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
        .bind(now, now, email, cd.name || null, obj.metadata.segment, obj.metadata.billing, obj.metadata.package_id || null, obj.metadata.service_ids || "", rebuilt.ok ? rebuilt.quote.monthlyTotal : null, obj.amount_subtotal != null ? obj.amount_subtotal / 100 : null, parseInt(obj.metadata.minimum_months, 10) || 0, obj.id, obj.customer || null, obj.subscription || null, obj.livemode ? 1 : 0, isTest ? "test" : "active", planNames).run();
    }
    if (obj.metadata.attrib) { try { await env.DB.prepare("UPDATE nrg_customers SET attrib = ? WHERE stripe_session_id = ?").bind(String(obj.metadata.attrib).slice(0, 450), obj.id).run(); } catch (e) { /* cosmetic */ } }
    if (obj.metadata.agent_tier) {
      /* an NRG Agent plan: remember the tier and open the app to this email (the app's gate reads both tables) */
      await env.DB.prepare("UPDATE nrg_customers SET agent_tier = ? WHERE stripe_session_id = ?").bind(obj.metadata.agent_tier, obj.id).run();
      try {
        await ensureNrgAgentTrialColumns(env);
        await env.DB.prepare("INSERT INTO nrg_agent_waitlist (created_at, updated_at, email, name, segment, source, status, plan) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(email) DO UPDATE SET updated_at = excluded.updated_at, name = COALESCE(nrg_agent_waitlist.name, excluded.name), status = CASE WHEN nrg_agent_waitlist.status = 'test' THEN 'test' ELSE 'converted' END, plan = excluded.plan")
          .bind(now, now, email, cd.name || null, obj.metadata.segment || "solo", "checkout", isTest ? "test" : "converted", obj.metadata.agent_tier).run();
      } catch (e) { /* the customer row already opens the app */ }
    }
    if (obj.client_reference_id && /^\d+$/.test(String(obj.client_reference_id))) {
      try {
        await advanceProjectStage(env, obj.client_reference_id, "paid");
        await logProjectEvent(env, obj.client_reference_id, "client", "paid", "Subscription started via Stripe (" + (obj.amount_total != null ? offerMoney(obj.amount_total / 100) : "") + " first charge, tax included).");
        await advanceProposalStatus(env, obj.client_reference_id, "payment_done");
      } catch (e) { /* the subscription record above is kept either way */ }
    }
    if (!isTest) {
      const row = await env.DB.prepare("SELECT * FROM nrg_customers WHERE stripe_session_id = ?").bind(obj.id).first();
      const work = a4SendSubscriptionEmails(env, row || {}, obj).catch(function() {});
      if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(work); else await work;
    }
    return true;
  }
  if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
    if (!obj.metadata || obj.metadata.kind !== "nrg27_subscription") return false;
    await ensureNrgCustomersTable(env);
    try { await env.DB.prepare("UPDATE nrg_customers SET period_end = ? WHERE stripe_subscription_id = ?").bind(obj.current_period_end ? new Date(obj.current_period_end * 1000).toISOString() : null, obj.id).run(); } catch (e) { /* column added by ensureNrgCustomersTable on the next pass */ }
    const status = event.type === "customer.subscription.deleted" ? "canceled" : (obj.cancel_at_period_end ? "canceling" : (obj.status === "active" || obj.status === "trialing" ? "active" : obj.status));
    await env.DB.prepare("UPDATE nrg_customers SET updated_at = ?, status = CASE WHEN status = 'test' THEN 'test' ELSE ? END WHERE stripe_subscription_id = ?").bind(new Date().toISOString(), status, obj.id).run();
    return true;
  }
  if (event.type === "invoice.payment_failed" && obj.subscription) {
    await ensureNrgCustomersTable(env);
    const row = await env.DB.prepare("SELECT * FROM nrg_customers WHERE stripe_subscription_id = ?").bind(obj.subscription).first();
    if (!row) return false;
    await env.DB.prepare("UPDATE nrg_customers SET updated_at = ?, status = CASE WHEN status = 'test' THEN 'test' ELSE 'past_due' END WHERE id = ?").bind(new Date().toISOString(), row.id).run();
    if (row.status !== "test" && env.RESEND_API_KEY) {
      await fetch("https://api.resend.com/emails", { method: "POST", headers: { "content-type": "application/json", "Authorization": "Bearer " + env.RESEND_API_KEY },
        body: JSON.stringify({ from: env.RESEND_FROM_INTERNAL || "NRG AI <ai@send.nrgtech.ca>", to: [env.NOTIFY_EMAIL || "info@nrgtech.ca"], subject: "Payment failed: " + (row.name || row.email || "a subscriber"),
          html: "<p>A subscription payment failed for <b>" + escapeHtml(row.name || "") + "</b> (" + escapeHtml(row.email || "") + "). Stripe retries automatically and emails the customer.</p><p>Plan: " + escapeHtml(row.notes || row.package_id || "") + "</p>" }) }).catch(function() {});
    }
    return true;
  }
  return false;
}

async function a4SendSubscriptionEmails(env, row, session) {
  if (!env.RESEND_API_KEY) return;
  const plan = escapeHtml(row.notes || [row.package_id, row.service_ids].filter(Boolean).join(", ") || "your NRGTech plan");
  const total = session.amount_total != null ? offerMoney(session.amount_total / 100) : "";
  const who = escapeHtml(row.name || "");
  const send = function(to, subject, html, from) {
    return fetch("https://api.resend.com/emails", { method: "POST", headers: { "content-type": "application/json", "Authorization": "Bearer " + env.RESEND_API_KEY },
      body: JSON.stringify({ from: from, to: [to], subject: subject, html: html, reply_to: "info@nrgtech.ca" }) });
  };
  await send(env.NOTIFY_EMAIL || "info@nrgtech.ca", "New subscriber: " + (row.name || row.email) + " (" + (row.segment || "") + ", " + (row.billing || "") + ")",
    "<p><b>" + who + "</b> (" + escapeHtml(row.email || "") + ") subscribed through nrgtech.ca.</p><p>Plan: " + plan + "<br>Billing: " + escapeHtml(row.billing || "") + "<br>First charge: " + escapeHtml(total) + " (tax included)" + "<br>Mode: " + (session.livemode ? "LIVE" : "sandbox (test)") + "</p><p>Next: reach out within one business day to start onboarding.</p>",
    env.RESEND_FROM_INTERNAL || "NRG AI <ai@send.nrgtech.ca>");
  if (row.email) {
    await send(row.email, "Welcome to NRGTech",
      "<div style=\"font-family:Inter,Arial,sans-serif;font-size:15px;line-height:1.6;color:#13131a;max-width:560px\"><p>Hi " + (who || "there") + ",</p>" + (row.agent_tier ? "<p><b>Your NRG Agent is ready.</b> Open <a href=\"https://app.nrgtech.ca\">app.nrgtech.ca</a> on your phone, enter this email address, and we send you a 6-digit code. On iPhone, tap Share, then Add to Home Screen, and turn on notifications from the More tab.</p>" : "") + "<p>Thank you for subscribing to " + plan + ". Your payment went through and your subscription is active.</p><p>What happens next: someone from our team will email you within one business day to start setting things up with you.</p><p>You can update your card, download invoices or change your plan any time at <a href=\"https://nrgtech.ca/billing\" style=\"color:#1f7d90\">nrgtech.ca/billing</a>.</p><p>Questions? Just reply to this email.</p><p>The NRGTech team<br><span style=\"color:#676a76\">Real Estate's Digital Foundation. Makers of NRG Agent.</span></p></div>",
      env.RESEND_FROM_VISITOR || "NRGTech <hello@send.nrgtech.ca>");
  }
}

function renderA4MessagePage(title, text, href, label) {
  const body = `<section class="page-header">
  <div class="wrap page-header-inner">
    <div class="eyebrow page-header-eyebrow">NRGTech</div>
    <h1>${escapeHtml(title)}</h1>
    <p class="lede">${escapeHtml(text)}</p>
    <div class="a2-ctas a2-ctas-center"><a class="btn btn-primary" href="${href}">${escapeHtml(label)}</a><a class="btn btn-ghost" href="/contact">Contact us</a></div>
  </div>
</section>`;
  return a2Chrome(title + " · NRGTech", text, body, {});
}

/* GET /welcome?session_id=… after a successful checkout. */
async function renderA4WelcomePage(env, url) {
  const sid = String(url.searchParams.get("session_id") || "");
  let plan = "", email = "", agent = false;
  if (/^cs_(test|live)_[A-Za-z0-9]+$/.test(sid) && env.STRIPE_SECRET_KEY) {
    const r = await a4Stripe(env, "GET", "checkout/sessions/" + sid, null);
    if (r.ok && r.data.metadata && r.data.metadata.kind === "nrg27_subscription") {
      email = (r.data.customer_details && r.data.customer_details.email) || "";
      agent = !!r.data.metadata.agent_tier;
      try {
        if (env.DB) { const row = await env.DB.prepare("SELECT notes FROM nrg_customers WHERE stripe_session_id = ?").bind(sid).first(); plan = (row && row.notes) || ""; }
      } catch (e) { /* show the generic page */ }
    }
  }
  const body = `<section class="page-header">
  <div class="wrap page-header-inner">
    <div class="eyebrow page-header-eyebrow">You're subscribed</div>
    <h1>Welcome to <span class="a2-accent">NRGTech</span>.</h1>
    <p class="lede">${plan ? "Your " + escapeHtml(plan) + " subscription is active. " : "Your subscription is active. "}${email ? "A receipt is on its way to " + escapeHtml(email) + "." : "A receipt is on its way to your inbox."}</p>
  </div>
</section>
<section>
  <div class="wrap">
    <div class="a2-steps">${agent ? `
      <div class="a2-step"><span class="a2-num">01</span><h3>Open NRG Agent</h3><p>Go to <a href="https://app.nrgtech.ca">app.nrgtech.ca</a> on your phone, enter ${email ? escapeHtml(email) : "your email"}, and we send you a 6-digit code.</p></div>
      <div class="a2-step"><span class="a2-num">02</span><h3>Install and connect</h3><p>Add it to your home screen, turn on notifications, then connect your Outlook or Google calendar in More. Your MLS® feed and text number are set up by us within one business day.</p></div>
      <div class="a2-step"><span class="a2-num">03</span><h3>You stay in control</h3><p>Every client message is a draft until you tap Send. Change plan, card or invoices any time at nrgtech.ca/billing.</p></div>
    </div>
    <div class="a2-ctas"><a class="btn btn-primary" href="https://app.nrgtech.ca">Open NRG Agent</a></div>` : `
      <div class="a2-step"><span class="a2-num">01</span><h3>We reach out</h3><p>Someone from our team emails you within one business day to start setting things up.</p></div>
      <div class="a2-step"><span class="a2-num">02</span><h3>We build with you</h3><p>We gather your content and preferences, then build and show you the work before anything goes live.</p></div>
      <div class="a2-step"><span class="a2-num">03</span><h3>You stay in control</h3><p>Update your card, download invoices or change your plan any time at nrgtech.ca/billing.</p></div>
    </div>
    <p class="a2-note">Interested in NRG Agent too? <a href="/nrg-agent#waitlist">Start the free trial</a>.</p>`}
  </div>
</section>`;
  return a2Chrome("Welcome · NRGTech", "Your NRGTech subscription is active.", body, {});
}

/* Router hook. Returns a Response or null. */
async function routeA4Checkout(request, env, ctx, url) {
  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (path === "/checkout" && request.method === "POST") return handleA4Checkout(request, env, false);
  if (path === "/api/checkout/subscribe" && request.method === "POST") return handleA4Checkout(request, env, true);
  if (path === "/api/checkout/quote" && request.method === "GET") return handleA4Quote(url);
  if (path === "/welcome" && request.method === "GET") return new Response(await renderA4WelcomePage(env, url), { headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store", "X-Robots-Tag": "noindex" } });
  if (path === "/billing" && request.method === "GET") {
    if (env.STRIPE_PORTAL_LOGIN_URL) return Response.redirect(env.STRIPE_PORTAL_LOGIN_URL, 302);
    return new Response(renderA4MessagePage("Manage your billing", "Our self-serve billing page is being set up. Email info@nrgtech.ca and we'll update your card, plan or invoices for you today.", "mailto:info@nrgtech.ca", "Email us"), { headers: { "content-type": "text/html; charset=UTF-8" } });
  }
  return null;
}
