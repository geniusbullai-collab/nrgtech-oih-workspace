/* A4 (2026-10-27): self-serve Stripe subscription checkout for the 2027 offer.
   Sells Digital Foundation services and the packages WITHOUT NRG Agent (Launch, Presence), and the solo NRG Agent plans (Assist, Pro).
   Brokerage NRG Agent goes through a demo (R2, 2026-11-25; Team sells again since 2026-12-03).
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
  if (packageId && !a4Sellable("package", packageId)) { const pk = offerPackage(packageId); return { ok: false, error: pk && pk.segment !== "solo" ? A4_DEMO_ONLY_ERROR : "That package bundles NRG Agent with a website. Start the NRG Agent trial or plan first; we set the website up with you after." }; }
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
  for (const col of [["agent_tier", "TEXT"], ["period_end", "TEXT"], ["attrib", "TEXT"], ["has_mls", "INTEGER"], ["mls_covered_by", "TEXT"], ["mls_alert", "TEXT"], ["proposal_id", "INTEGER"]]) { try { await env.DB.prepare("ALTER TABLE nrg_customers ADD COLUMN " + col[0] + " " + col[1]).run(); } catch (e) { /* already there */ } }
}

/* MLS(R) double-charge guard (2026-11-25, Phase 1, QA fixes the same day). One client = one MLS feed, but every checkout adds its own MLS line.
   has_mls: this subscription bills the MLS line (1/0; null on rows older than this change, inferred from the plan).
   mls_covered_by: the Stripe subscription that carries the MLS line for this one. mls_alert: what info@ was told to fix by hand.
   proposal_id: the client proposal a subscription was bought from (so a proposal never counts its own subscription as a cover).
   Rules: only an ACTIVE subscription covers, and only when its MLS price is at least the price this checkout needs (never under-bill;
   when unsure, keep the line and alert). The proposal checkout (email known) leaves the line out; everything else only alerts info@,
   once (atomic claim on mls_alert). No automatic Stripe changes. Test rows and test-mode (sandbox) records never alert; test rows never
   cover, except the journey fixture's cover row (subscription id starting "sub_journeymls_"). */
const A4_JOURNEY_EMAIL = "journey-test@nrgtech.ca";
function a4LinesHaveMls(lines) { return (lines || []).some(function(l) { return l.productId === A4_PRODUCT_PREFIX + "mls"; }); }
function a4PlanNeedsMls(row) {
  if (!row) return false;
  const tier = row.agent_tier ? (OFFER_2027.agentTiers || []).filter(function(t) { return t.id === row.agent_tier; })[0] : null;
  if (tier && tier.mls) return true;
  const pkg = row.package_id ? offerPackage(row.package_id) : null;
  return String(row.service_ids || "").split(",").indexOf("idx") >= 0 || !!(pkg && pkg.usesMls);
}
function a4RowHasMls(row) {
  if (!row) return false;
  if (row.has_mls !== null && row.has_mls !== undefined) return Number(row.has_mls) === 1;
  return a4PlanNeedsMls(row) || String(row.notes || "").indexOf("MLS") >= 0;
}
/* The MLS price (per month) a subscription row pays or needs: the segment's MLS line (solo/team $79, brokerage $149). */
function a4MlsMonthlyFor(row) {
  const tier = row && row.agent_tier ? (OFFER_2027.agentTiers || []).filter(function(t) { return t.id === row.agent_tier; })[0] : null;
  const seg = tier ? tier.segment : (row && OFFER_2027.mlsData.monthly[row.segment] !== undefined ? row.segment : "solo");
  return Number(OFFER_2027.mlsData.monthly[seg]) || 0;
}
/* "$79/month" or "$948/year (12 × $79)", by the row's billing. */
function a4MlsAmountText(row) {
  const m = a4MlsMonthlyFor(row);
  return row && row.billing === "annual" ? offerMoney(m * OFFER_2027.mlsData.billedMonthsPerYear) + "/year (" + OFFER_2027.mlsData.billedMonthsPerYear + " × " + offerMoney(m) + ")" : offerMoney(m) + "/month";
}
function a4StripeLive(env) { const k = String((env && env.STRIPE_SECRET_KEY) || ""); return /^(sk|rk)_live_/.test(k) ? 1 : (/^(sk|rk)_test_/.test(k) ? 0 : null); }
/* Alerts are for real money only: a live record, matching the key this Worker runs with. */
function a4AlertableRow(env, row) {
  if (!row || row.status === "test") return false;
  const live = a4StripeLive(env);
  return Number(row.livemode) === 1 && live === 1;
}
function a4CoverLabel(row) { return row && row.agent_tier ? "your NRG Agent subscription" : "your other NRGTech subscription"; }
function a4OwnProposalRow(r, proposalId) {
  if (!proposalId) return false;
  if (r.proposal_id !== null && r.proposal_id !== undefined && String(r.proposal_id) === String(proposalId)) return true;
  return String(r.notes || "").indexOf("Proposal #" + proposalId + ":") === 0;
}
/* The best ACTIVE subscription (other than the excluded ones) that already bills the MLS line for this email.
   opts: proposalId, excludeSessionId, excludeSubscriptionId, livemode, minMonthly (the MLS price this checkout needs), ensured. */
async function a4MlsCoverFor(env, email, opts) {
  opts = opts || {};
  const em = String(email || "").trim().toLowerCase();
  if (!env.DB || !em) return null;
  if (!opts.ensured) await ensureNrgCustomersTable(env);
  const rows = ((await env.DB.prepare("SELECT id, email, status, segment, billing, agent_tier, package_id, service_ids, notes, has_mls, proposal_id, stripe_session_id, stripe_subscription_id, livemode FROM nrg_customers WHERE lower(email) = ? AND (status = 'active' OR (status = 'test' AND stripe_subscription_id LIKE 'sub_journeymls_%')) ORDER BY id DESC LIMIT 25").bind(em).all()).results) || [];
  const live = opts.livemode === 0 || opts.livemode === 1 ? opts.livemode : null;
  const ok = rows.filter(function(r) {
    if (r.status === "test" && em !== A4_JOURNEY_EMAIL) return false;
    if (opts.excludeSessionId && r.stripe_session_id === opts.excludeSessionId) return false;
    if (opts.excludeSubscriptionId && r.stripe_subscription_id === opts.excludeSubscriptionId) return false;
    if (a4OwnProposalRow(r, opts.proposalId)) return false;
    if (live !== null && r.livemode !== null && r.livemode !== undefined && Number(r.livemode) !== live) return false;
    if (!a4RowHasMls(r)) return false;
    return !opts.minMonthly || a4MlsMonthlyFor(r) >= opts.minMonthly;
  }).sort(function(x, y) { return a4MlsMonthlyFor(y) - a4MlsMonthlyFor(x); });
  const hit = ok[0];
  return hit ? { by: hit.stripe_subscription_id || ("row " + hit.id), rowId: hit.id, label: a4CoverLabel(hit), agent: !!hit.agent_tier, mlsMonthly: a4MlsMonthlyFor(hit), row: hit } : null;
}
async function a4AdminAlert(env, subject, html) {
  if (!env.RESEND_API_KEY) return;
  await fetch("https://api.resend.com/emails", { method: "POST", headers: { "content-type": "application/json", "Authorization": "Bearer " + env.RESEND_API_KEY },
    body: JSON.stringify({ from: env.RESEND_FROM_INTERNAL || "NRG AI <ai@send.nrgtech.ca>", to: [env.NOTIFY_EMAIL || "info@nrgtech.ca"], subject: subject, html: html }) }).catch(function() {});
}
/* One alert per row and reason: the UPDATE claims it atomically; only the request that changed the row sends the email. */
async function a4ClaimAlert(env, rowId, note, marker, extraSet, extraBind) {
  const st = env.DB.prepare("UPDATE nrg_customers SET updated_at = ?, mls_alert = ?" + (extraSet || "") + " WHERE id = ? AND (mls_alert IS NULL OR instr(mls_alert, ?) = 0)");
  const r = await st.bind.apply(st, [new Date().toISOString(), note].concat(extraBind || [], [rowId, marker])).run();
  return !!(r && r.meta && r.meta.changes === 1);
}
function a4StripeSubLink(subId, livemode) { return /^sub_/.test(String(subId || "")) ? "https://dashboard.stripe.com/" + (Number(livemode) === 1 ? "" : "test/") + "subscriptions/" + subId : ""; }
function a4SubHtml(id, livemode) { const l = a4StripeSubLink(id, livemode); return l ? "<a href=\"" + l + "\">" + escapeHtml(id) + "</a>" : escapeHtml(String(id || "")); }
function a4Today() { return new Date().toISOString().slice(0, 10); }
/* "Add the MLS line back" for a subscription that relies on a carrier that is gone. */
async function a4AlertAddBack(env, d, goneSub, why) {
  const marker = "MLS carrier " + goneSub + " " + why;
  const note = marker + ": add the MLS line (" + a4MlsAmountText(d) + ") to this subscription in Stripe (" + a4Today() + ")";
  if (!(await a4ClaimAlert(env, d.id, note, marker, ", mls_covered_by = NULL", []))) return false;
  await a4AdminAlert(env, "Add the MLS line back: " + (d.name || d.email),
    "<p>The subscription that carried the MLS&reg; data connection for <b>" + escapeHtml(d.name || "") + "</b> (" + escapeHtml(d.email || "") + ") " + escapeHtml(why) + ": " + a4SubHtml(goneSub, d.livemode) + ".</p>" +
    "<p>Their other subscription still needs MLS and doesn't bill it: " + a4SubHtml(d.stripe_subscription_id, d.livemode) + " (" + escapeHtml(d.notes || "") + ").</p>" +
    "<p>To fix: in Stripe, add the product \"MLS&reg; data connection (" + escapeHtml(OFFER_2027.mlsData.provider) + ")\" at " + escapeHtml(a4MlsAmountText(d)) + " to that subscription. Until then the client keeps MLS access without paying for it.</p>");
  return true;
}
/* MLS(R) Phase 2 (2026-11-30, approved by Roozbeh): when the webhook finds the same email already paying MLS on another ACTIVE subscription,
   remove the duplicate MLS line itself (prorated credit) and email info@ what it did. Ships OFF: with it off, Phase 1's alert-only email
   is sent exactly as before. Rules: only the CHEAPER (or, at equal price, the newer) line is removed, so the client keeps paying the higher MLS
   price (never under-bills); the carrier is re-read from Stripe and must be active with an MLS item at least as expensive; one D1 row per
   subscription (nrg_mls_dedupe, UNIQUE) claims the change before Stripe is called, and the Stripe call carries an Idempotency-Key, so a
   webhook retry never touches a subscription twice. Any doubt (quantity > 1, item not found, carrier not active, Stripe error) = no change
   and the Phase 1 manual email. Needs the Stripe key's Subscriptions write permission (checked read-only 2026-11-30: present). */
const A4_MLS_AUTO_REMOVE = false;
async function a4MlsDedupeEnsure(env) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS nrg_mls_dedupe (id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, email TEXT, drop_subscription_id TEXT NOT NULL UNIQUE, keep_subscription_id TEXT, customer_row_id INTEGER, item_id TEXT, mls_monthly REAL, keep_mls_monthly REAL, livemode INTEGER, status TEXT NOT NULL, detail TEXT)").run();
}
/* The MLS item on a Stripe subscription: { sub, item, unit (dollars per month) } or { error }. */
async function a4MlsItemOf(env, subId) {
  const r = await a4Stripe(env, "GET", "subscriptions/" + encodeURIComponent(subId) + "?expand[]=items.data.price", null);
  if (!r.ok) return { error: "Stripe " + r.status + ": " + ((r.data.error && r.data.error.message) || "read failed") };
  const items = ((r.data.items && r.data.items.data) || []).filter(function(it) { const p = it.price || {}; return (typeof p.product === "string" ? p.product : (p.product && p.product.id)) === A4_PRODUCT_PREFIX + "mls"; });
  if (items.length !== 1) return { error: items.length ? "more than one MLS item" : "no MLS item", sub: r.data };
  const it = items[0], p = it.price || {}, per = p.recurring && p.recurring.interval === "year" ? (Number(p.unit_amount) || 0) / 100 / OFFER_2027.mlsData.billedMonthsPerYear : (Number(p.unit_amount) || 0) / 100;
  return { sub: r.data, item: it, unit: Math.round(per * 100) / 100, quantity: Number(it.quantity) || 1 };
}
/* Returns { done: true, note } when the line was removed, { done: false, why } when it was left for a person. */
async function a4MlsAutoRemove(env, info) {
  if (!A4_MLS_AUTO_REMOVE && !info.force) return { done: false, why: "automatic removal is off" };
  if (!/^sub_/.test(String(info.dropSub || "")) || !/^sub_/.test(String(info.keepSub || ""))) return { done: false, why: "no Stripe subscription id" };
  await a4MlsDedupeEnsure(env);
  const now = new Date().toISOString();
  const claim = await env.DB.prepare("INSERT OR IGNORE INTO nrg_mls_dedupe (created_at, updated_at, email, drop_subscription_id, keep_subscription_id, customer_row_id, livemode, status) VALUES (?,?,?,?,?,?,?,?)").bind(now, now, info.email || null, info.dropSub, info.keepSub, info.rowId || null, info.livemode == null ? null : Number(info.livemode), "claimed").run();
  if (!(claim && claim.meta && claim.meta.changes === 1)) return { done: false, why: "already handled once", repeat: true };
  const fail = async function(why) { await env.DB.prepare("UPDATE nrg_mls_dedupe SET updated_at = ?, status = 'left_for_manual', detail = ? WHERE drop_subscription_id = ?").bind(new Date().toISOString(), String(why).slice(0, 400), info.dropSub).run(); return { done: false, why: why }; };
  const keep = await a4MlsItemOf(env, info.keepSub), drop = await a4MlsItemOf(env, info.dropSub);
  if (keep.error) return fail("kept subscription: " + keep.error);
  if (drop.error) return fail("duplicate subscription: " + drop.error);
  if (["active", "trialing"].indexOf(keep.sub.status) < 0) return fail("kept subscription is " + keep.sub.status);
  if (keep.sub.cancel_at_period_end || keep.sub.cancel_at) return fail("kept subscription is set to cancel" + (keep.sub.cancel_at ? " on " + new Date(keep.sub.cancel_at * 1000).toISOString().slice(0, 10) : " at period end")); /* QA 6: a subscription on its way out never carries MLS */
  if (["active", "trialing", "past_due"].indexOf(drop.sub.status) < 0) return fail("duplicate subscription is " + drop.sub.status);
  if (keep.quantity !== 1 || drop.quantity !== 1) return fail("an MLS item has quantity > 1");
  if (keep.unit + 0.001 < drop.unit) return fail("the kept MLS line is cheaper than the one to remove (" + keep.unit + " < " + drop.unit + ")");
  if (keep.sub.livemode !== drop.sub.livemode) return fail("live and test subscriptions mixed");
  const p = new URLSearchParams(); p.set("proration_behavior", "create_prorations");
  const res = await fetch("https://api.stripe.com/v1/subscription_items/" + encodeURIComponent(drop.item.id), { method: "DELETE", headers: { "Authorization": "Bearer " + env.STRIPE_SECRET_KEY, "content-type": "application/x-www-form-urlencoded", "Idempotency-Key": "nrg-mls-dedupe-" + info.dropSub }, body: p.toString() });
  let d = {}; try { d = await res.json(); } catch (e) { d = {}; }
  if (!res.ok || !d.deleted) return fail("Stripe refused the removal (" + res.status + "): " + ((d.error && d.error.message) || "no detail"));
  await env.DB.prepare("UPDATE nrg_mls_dedupe SET updated_at = ?, status = 'removed', item_id = ?, mls_monthly = ?, keep_mls_monthly = ?, detail = ? WHERE drop_subscription_id = ?").bind(new Date().toISOString(), drop.item.id, drop.unit, keep.unit, "removed with create_prorations", info.dropSub).run();
  return { done: true, item: drop.item.id, unit: drop.unit, keepUnit: keep.unit };
}
/* After a checkout completes. (a) It was sold without MLS because another subscription carried it: if that carrier is no longer active,
   alert to add the line back. (b) It bills MLS and the same email already pays MLS elsewhere: alert once to remove the CHEAPER line
   (never the more expensive one; equal prices: the newer one), and record which subscription now carries MLS. */
async function a4CheckDuplicateMls(env, sessionId) {
  const row = await env.DB.prepare("SELECT * FROM nrg_customers WHERE stripe_session_id = ?").bind(sessionId).first();
  if (!a4AlertableRow(env, row)) return false;
  if (row.mls_covered_by && !a4RowHasMls(row)) {
    const c = String(row.mls_covered_by);
    const carrier = /^row \d+$/.test(c) ? await env.DB.prepare("SELECT id, status FROM nrg_customers WHERE id = ?").bind(parseInt(c.slice(4), 10)).first() : await env.DB.prepare("SELECT id, status FROM nrg_customers WHERE stripe_subscription_id = ?").bind(c).first();
    if (!carrier || carrier.status !== "active") return a4AlertAddBack(env, row, c, "was no longer active when this checkout completed");
    return false;
  }
  if (!a4RowHasMls(row)) return false;
  const cover = await a4MlsCoverFor(env, row.email, { excludeSessionId: sessionId, excludeSubscriptionId: row.stripe_subscription_id, proposalId: row.proposal_id, livemode: row.livemode, ensured: true });
  if (!cover) return false;
  const newM = a4MlsMonthlyFor(row), oldM = cover.mlsMonthly;
  const removeNew = newM <= oldM;
  const drop = removeNew ? row : cover.row, keepSub = removeNew ? cover.by : (row.stripe_subscription_id || ("row " + row.id));
  const dropSub = removeNew ? (row.stripe_subscription_id || ("row " + row.id)) : cover.by;
  const marker = "Duplicate MLS line";
  const note = marker + ": remove the MLS line (" + a4MlsAmountText(drop) + ") from " + dropSub + " in Stripe; " + keepSub + " carries it (" + a4Today() + ")";
  if (!(await a4ClaimAlert(env, row.id, note, marker))) return false;
  if (removeNew) await env.DB.prepare("UPDATE nrg_customers SET has_mls = 0, mls_covered_by = ? WHERE id = ?").bind(keepSub, row.id).run();
  else await env.DB.prepare("UPDATE nrg_customers SET updated_at = ?, has_mls = 0, mls_covered_by = ?, mls_alert = ? WHERE id = ?").bind(new Date().toISOString(), keepSub, note, cover.rowId).run();
  /* Phase 2: remove the line automatically when switched on; the email then says what was done instead of what to do */
  let auto = { done: false, why: "automatic removal is off" };
  try { auto = await a4MlsAutoRemove(env, { email: row.email, dropSub: dropSub, keepSub: keepSub, rowId: drop.id, livemode: drop.livemode }); } catch (e) { auto = { done: false, why: "error: " + String(e && e.message || e).slice(0, 200) }; }
  if (auto.done) {
    const doneNote = "Duplicate MLS line removed automatically from " + dropSub + " (prorated credit); " + keepSub + " carries it (" + a4Today() + ")";
    await env.DB.prepare("UPDATE nrg_customers SET updated_at = ?, mls_alert = ? WHERE id = ?").bind(new Date().toISOString(), doneNote, removeNew ? row.id : cover.rowId).run();
    if (!removeNew) await env.DB.prepare("UPDATE nrg_customers SET updated_at = ?, mls_alert = ? WHERE id = ?").bind(new Date().toISOString(), doneNote, row.id).run();
    await a4AdminAlert(env, "Duplicate MLS line removed: " + (row.name || row.email),
      "<p><b>" + escapeHtml(row.name || "") + "</b> (" + escapeHtml(row.email || "") + ") was billed for the MLS&reg; data connection on two subscriptions.</p>" +
      "<p>Done automatically: the MLS&reg; item (" + escapeHtml(a4MlsAmountText(drop)) + ") was removed from " + a4SubHtml(dropSub, drop.livemode) + " with proration, so the client gets a credit for the unused time on their next invoice. " +
      a4SubHtml(keepSub, row.livemode) + " keeps the MLS line" + (removeNew ? "" : " at the higher price") + ".</p><p>Nothing for you to do. The change is logged in D1 (nrg_mls_dedupe) and on the customer in Admin → Customers.</p>");
    return true;
  }
  await a4AdminAlert(env, "Duplicate MLS charge: " + (row.name || row.email),
    "<p><b>" + escapeHtml(row.name || "") + "</b> (" + escapeHtml(row.email || "") + ") is now billed for the MLS&reg; data connection twice.</p>" +
    "<p>New subscription: " + a4SubHtml(row.stripe_subscription_id, row.livemode) + " (" + escapeHtml(row.notes || "") + "), MLS " + escapeHtml(a4MlsAmountText(row)) + "<br>" +
    "Already paying MLS: " + a4SubHtml(cover.by, cover.row.livemode) + " (" + escapeHtml(cover.row.notes || "") + "), MLS " + escapeHtml(a4MlsAmountText(cover.row)) + "</p>" +
    "<p>To fix: in Stripe, open " + a4SubHtml(dropSub, drop.livemode) + ", remove the item \"MLS&reg; data connection\" (" + escapeHtml(a4MlsAmountText(drop)) + ") and choose to prorate, so the client gets a credit. Keep the line on " + a4SubHtml(keepSub, row.livemode) + (removeNew ? "" : ", which bills the higher MLS price") + ". Our records already treat " + escapeHtml(keepSub) + " as the subscription that carries MLS.</p>" + (A4_MLS_AUTO_REMOVE && !auto.repeat ? "<p>Automatic removal didn't run: " + escapeHtml(auto.why || "") + ".</p>" : ""));
  return true;
}
/* When a subscription ends (deleted) or stops paying (unpaid, paused): any active subscription that relied on it for MLS moves to another
   active carrier at the same or a higher MLS price, or info@ is told (once) to add the line back. */
async function a4CheckMlsCarrierEnded(env, subscriptionId, why) {
  const ended = await env.DB.prepare("SELECT * FROM nrg_customers WHERE stripe_subscription_id = ?").bind(subscriptionId).first();
  if (!a4AlertableRow(env, ended)) return 0;
  const deps = ((await env.DB.prepare("SELECT * FROM nrg_customers WHERE mls_covered_by = ? AND status IN ('active', 'canceling', 'past_due')").bind(subscriptionId).all()).results) || [];
  let n = 0;
  for (const d of deps) {
    if (!a4AlertableRow(env, d)) continue;
    const next = await a4MlsCoverFor(env, d.email, { excludeSubscriptionId: subscriptionId, excludeSessionId: d.stripe_session_id, proposalId: d.proposal_id, livemode: d.livemode, minMonthly: a4MlsMonthlyFor(d), ensured: true });
    if (next && next.by !== d.stripe_subscription_id) { await env.DB.prepare("UPDATE nrg_customers SET updated_at = ?, mls_covered_by = ? WHERE id = ?").bind(new Date().toISOString(), next.by, d.id).run(); continue; }
    if (await a4AlertAddBack(env, d, subscriptionId, why || "has ended")) n++;
  }
  return n;
}

/* R2 (2026-11-25, Roozbeh): NRG Agent Team and Brokerage are sold through a demo until both are fully deployed; /checkout refuses them. */
const A4_DEMO_ONLY_ERROR = "NRG Agent for brokerages starts with a 30-minute demo, so we can set it up with your agents. Book a time on nrgtech.ca/teams-and-brokerages.";
function a4DemoOnlyTier(id) { const t = (OFFER_2027.agentTiers || []).filter(function(x) { return x.id === id; })[0]; return !!(t && t.segment === "brokerage"); } /* 2026-12-03: Team sells again */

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
  if (input.agentTier && a4DemoOnlyTier(String(input.agentTier))) {
    const demo = env.CALENDLY_EVENT_URL || "/teams-and-brokerages";
    if (asJson) return new Response(JSON.stringify({ ok: false, error: A4_DEMO_ONLY_ERROR, demo_url: demo }), { status: 400, headers: { "content-type": "application/json", "cache-control": "no-store" } });
    return new Response(renderA4MessagePage("Let's start with a demo", A4_DEMO_ONLY_ERROR, demo, "Book a demo"), { status: 400, headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store" } });
  }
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
      if (!opts.ensured) await ensureNrgCustomersTable(env);
      const now = new Date().toISOString();
      await env.DB.prepare("INSERT INTO nrg_customers (created_at, updated_at, email, segment, billing, package_id, service_ids, monthly_total, period_total, minimum_months, stripe_session_id, livemode, status, notes, agent_tier, has_mls, mls_covered_by, proposal_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
        .bind(now, now, email || null, built.segment, built.billing, built.packageId, built.serviceIds.join(","), built.billing === "monthly" ? monthlyNow : q.monthlyTotal, periodNow, minimum, r.data.id, r.data.livemode ? 1 : 0, email === "journey-test@nrgtech.ca" ? "test" : "checkout_started", (opts.clientReferenceId ? "Proposal #" + opts.clientReferenceId + ": " : "") + names.join(" + ").slice(0, 480), built.agentTier || null, a4LinesHaveMls(built.lines) ? 1 : 0, opts.mlsCoveredBy || null, /^\d+$/.test(String(opts.clientReferenceId || "")) ? parseInt(opts.clientReferenceId, 10) : null).run();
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
      try { await env.DB.prepare("UPDATE nrg_customers SET has_mls = ?, mls_covered_by = ? WHERE stripe_session_id = ?").bind(obj.metadata.mls_covered_by ? 0 : (rebuilt.ok && a4LinesHaveMls(rebuilt.lines) ? 1 : 0), obj.metadata.mls_covered_by || null, obj.id).run(); } catch (e) { /* MLS guard columns: best effort */ }
    }
    const propId = String(obj.metadata.proposal_id || obj.client_reference_id || "");
    if (/^\d+$/.test(propId)) { try { await env.DB.prepare("UPDATE nrg_customers SET proposal_id = ? WHERE stripe_session_id = ?").bind(parseInt(propId, 10), obj.id).run(); } catch (e) { /* MLS guard column: best effort */ } }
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
    if (!isTest) { try { await a4CheckDuplicateMls(env, obj.id); } catch (e) { /* the guard never blocks the subscription record */ } }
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
    const stopped = event.type === "customer.subscription.deleted" ? "has ended" : (["unpaid", "paused", "incomplete_expired"].indexOf(obj.status) >= 0 ? "is " + String(obj.status).replace("_", " ") : null);
    if (stopped) { try { await a4CheckMlsCarrierEnded(env, obj.id, stopped); } catch (e) { /* alert only; never blocks the status update */ } }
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
