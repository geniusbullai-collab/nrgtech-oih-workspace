/* A5 (2026-10-27): admin Waitlist and Customers tabs, MLS® feed onboarding tracker, 2027 price card on inquiries.
   Source: nrg-ai/src/a5_admin.js, inserted by scripts/patch_a5_admin.py. Routes run inside the authenticated admin block. */
const A5_WAITLIST_STATUSES = ["waiting", "invited", "trial", "converted", "removed", "test"];
function a5Attrib(utmJson) {
  let a = null; try { a = utmJson ? JSON.parse(utmJson) : null; } catch (e) { a = null; }
  if (!a) return "";
  const bits = ["utm_medium", "utm_term", "utm_content"].filter(function(k) { return a[k]; }).map(function(k) { return k.replace("utm_", "") + "=" + a[k]; });
  if (a.landing) bits.push("landed " + a.landing); if (a.referrer) bits.push("from " + a.referrer.replace(/^https?:\/\//, "").slice(0, 40));
  return bits.length ? "<br>" + a5Esc(bits.join(" · ")) : "";
}
/* Marketing assets (OG images, app screenshots) live in the FILES bucket under assets/ and are served at nrgtech.ca/assets/<name>. Upload: POST the raw file here from an admin session (scripts/upload_assets.py). */
async function handleA5AssetUpload(request, env, name) {
  if (!env.FILES) return new Response(JSON.stringify({ ok: false, error: "No FILES bucket bound." }), { status: 503, headers: { "content-type": "application/json" } });
  if (!/^[a-z0-9][a-z0-9._-]{0,80}$/i.test(name)) return new Response(JSON.stringify({ ok: false, error: "Bad name." }), { status: 400, headers: { "content-type": "application/json" } });
  const type = request.headers.get("content-type") || "application/octet-stream";
  const buf = await request.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > 8 * 1024 * 1024) return new Response(JSON.stringify({ ok: false, error: "Empty or over 8 MB." }), { status: 400, headers: { "content-type": "application/json" } });
  await env.FILES.put("assets/" + name, buf, { httpMetadata: { contentType: type } });
  return new Response(JSON.stringify({ ok: true, name: name, bytes: buf.byteLength, url: "https://nrgtech.ca/assets/" + name }), { headers: { "content-type": "application/json" } });
}
function a5TrialCell(r) {
  if (r.status === "converted") return `<span style="color:#30d158;">Subscribed</span>${r.plan ? `<div style="font-size:12px;color:#a1a1a6;">${a5Esc(r.plan)}</div>` : ""}`;
  if (r.status !== "trial" || !r.trial_ends) return `<span style="color:#a1a1a6;">—</span>`;
  const left = (new Date(r.trial_ends).getTime() - Date.now()) / 86400000;
  const label = left <= 0 ? `<span style="color:#ff6b6b;">Ended ${a5Date(r.trial_ends)}</span>` : `<span style="color:${left <= 4 ? "#ffd60a" : "#30d158"};">${Math.ceil(left)} day${Math.ceil(left) === 1 ? "" : "s"} left</span><div style="font-size:12px;color:#a1a1a6;">ends ${a5Date(r.trial_ends)}</div>`;
  return `${label}<form method="POST" action="/api/admin/waitlist/${r.id}/extend" style="margin-top:4px;"><button class="admin-btn" style="padding:3px 8px;font-size:12px;">+7 days</button></form>`;
}
const A5_MLS_STEPS = [
  ["not_started", "Not started"],
  ["board_application", "Board IDX/VOW application sent"],
  ["board_approved", "Board approved"],
  ["simplyrets_ordered", "SimplyRETS feed ordered"],
  ["connected", "Connected and live"],
  ["not_needed", "Not needed"]
];

function a5Badge(text, kind) { return `<span class="admin-badge ${kind || ""}">${escapeHtml(text)}</span>`; }
function a5StatusKind(s) { return { active: "won", converted: "won", connected: "won", canceling: "", invited: "", waiting: "", checkout_started: "", past_due: "lost", canceled: "lost", removed: "lost", test: "" }[s] || ""; }
function a5Esc(v) { return escapeHtml(v == null ? "" : String(v)); }
function a5Date(v) { return a5Esc(String(v || "").slice(0, 10)); }
function a5Redirect(to) { return new Response(null, { status: 303, headers: { "Location": to } }); }

async function a5EnsureMlsColumn(env) {
  await ensureNrgCustomersTable(env);
  try { await env.DB.prepare("ALTER TABLE nrg_customers ADD COLUMN mls_status TEXT").run(); } catch (e) { /* already there */ }
  try { await env.DB.prepare("ALTER TABLE nrg_customers ADD COLUMN mls_board TEXT").run(); } catch (e) { /* already there */ }
}

function a5NeedsMls(row) {
  const ids = String(row.service_ids || "").split(",");
  const pkg = row.package_id ? offerPackage(row.package_id) : null;
  return ids.indexOf("idx") >= 0 || !!(pkg && pkg.usesMls);
}

/* ---------- Waitlist ---------- */
async function handleA5WaitlistPage(request, env, session) {
  const url = new URL(request.url);
  const showTests = url.searchParams.get("tests") === "1";
  let rows = [];
  if (env.DB) {
    try { await ensureNrgAgentWaitlistTable(env); rows = ((await env.DB.prepare("SELECT * FROM nrg_agent_waitlist ORDER BY id DESC LIMIT 1000").all()).results) || []; } catch (e) { rows = []; }
  }
  const real = rows.filter(function(r) { return r.status !== "test"; });
  const shown = showTests ? rows : real;
  const count = function(k) { return real.filter(function(r) { return (r.segment || "solo") === k; }).length; };
  const founding = real.filter(function(r) { return (r.segment || "solo") === "solo" && r.status !== "removed"; }).length;
  const seats = OFFER_2027.terms.foundingMembers.seats;
  const body = shown.length ? shown.map(function(r) {
    const opts = A5_WAITLIST_STATUSES.map(function(s) { return `<option value="${s}" ${s === r.status ? "selected" : ""}>${s}</option>`; }).join("");
    return `<tr>
      <td><b>${a5Esc(r.name)}</b><div style="font-size:12px;color:#a1a1a6;">${a5Esc(r.email)}</div></td>
      <td>${a5TrialCell(r)}</td>
      <td>${a5Esc(OFFER_2027.segments[r.segment] ? OFFER_2027.segments[r.segment].label : r.segment)}${r.company ? `<div style="font-size:12px;color:#a1a1a6;">${a5Esc(r.company)}</div>` : ""}</td>
      <td>${a5Esc(r.source || "")}<div style="font-size:12px;color:#a1a1a6;">${a5Esc(r.country || "")}${a5Attrib(r.utm_json)}</div></td>
      <td><details><summary style="cursor:pointer;font-size:12.5px;">${a5Date(r.consent_at)}</summary><div style="font-size:12px;color:#a1a1a6;max-width:320px;margin-top:6px;">${a5Esc(r.consent_text)}</div></details></td>
      <td>${a5Date(r.created_at)}</td>
      <td><form method="POST" action="/api/admin/waitlist/${r.id}/status" style="display:flex;gap:6px;align-items:center;"><select name="status" onchange="this.form.submit()" style="background:#111;color:#f5f5f7;border:1px solid #333;border-radius:8px;padding:5px 8px;">${opts}</select></form></td>
    </tr>`;
  }).join("") : `<tr><td colspan="7"><div class="admin-empty">No sign-ups yet. Free trials from nrgtech.ca/nrg-agent, subscriptions from Stripe and NRG AI chat sign-ups appear here.</div></td></tr>`;
  const nowIso = new Date().toISOString();
  const onTrial = real.filter(function(r) { return r.status === "trial" && r.trial_ends && r.trial_ends > nowIso; }).length;
  const endedTrial = real.filter(function(r) { return r.status === "trial" && !(r.trial_ends && r.trial_ends > nowIso); }).length;
  const converted = real.filter(function(r) { return r.status === "converted"; }).length;
  const html = `
    <div class="admin-header">
      <div><h1>NRG Agent sign-ups</h1><p>Free trials, subscribers and earlier waitlist sign-ups, each with its email-consent record. A trial can be extended by a week; set a row to "invited" to open the app without a plan.</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;"><a class="admin-btn" href="/admin/waitlist/export.csv">Export CSV</a><a class="admin-btn" href="/admin/waitlist${showTests ? "" : "?tests=1"}">${showTests ? "Hide test entries" : "Show test entries"}</a></div>
    </div>
    <div class="admin-card" style="display:flex;gap:28px;flex-wrap:wrap;">
      <div><div style="font-size:28px;font-weight:700;">${real.length}</div><div style="font-size:12.5px;color:#a1a1a6;">sign-ups</div></div>
      <div><div style="font-size:28px;font-weight:700;">${onTrial} / ${endedTrial}</div><div style="font-size:12.5px;color:#a1a1a6;">on trial / trial ended</div></div>
      <div><div style="font-size:28px;font-weight:700;">${converted}</div><div style="font-size:12.5px;color:#a1a1a6;">subscribed</div></div>
      <div><div style="font-size:28px;font-weight:700;">${count("solo")} / ${count("team")} / ${count("brokerage")}</div><div style="font-size:12.5px;color:#a1a1a6;">solo / team / brokerage</div></div>
      <div><div style="font-size:28px;font-weight:700;">${Math.min(founding, seats)} of ${seats}</div><div style="font-size:12.5px;color:#a1a1a6;">founding solo seats claimed (${a5Esc(offerMoney(OFFER_2027.terms.foundingMembers.lockedPrice))}/mo)</div></div>
    </div>
    <div class="admin-card"><div class="admin-table-wrap"><table class="admin-table">
      <thead><tr><th>Name</th><th>Trial / plan</th><th>Segment</th><th>Source</th><th>Consent</th><th>Joined</th><th>Status</th></tr></thead>
      <tbody>${body}</tbody>
    </table></div></div>`;
  return new Response(getAdminChrome("NRG Agent sign-ups — NRGTech Admin", "waitlist", session, html), { headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store" } });
}

async function handleA5WaitlistStatus(request, env, id) {
  const f = await request.formData();
  const status = String(f.get("status") || "");
  if (A5_WAITLIST_STATUSES.indexOf(status) < 0 || !env.DB) return a5Redirect("/admin/waitlist");
  await env.DB.prepare("UPDATE nrg_agent_waitlist SET status = ?, updated_at = ? WHERE id = ?").bind(status, new Date().toISOString(), id).run();
  try { await env.DB.prepare("UPDATE ag_users SET access_json = NULL WHERE email = (SELECT email FROM nrg_agent_waitlist WHERE id = ?)").bind(id).run(); } catch (e) { /* the app rechecks within the hour anyway */ }
  return a5Redirect("/admin/waitlist");
}
async function handleA5WaitlistExtend(env, id) {
  if (!env.DB) return a5Redirect("/admin/waitlist");
  await ensureNrgAgentTrialColumns(env);
  const r = await env.DB.prepare("SELECT trial_ends FROM nrg_agent_waitlist WHERE id = ?").bind(id).first();
  if (r) {
    const base = Math.max(Date.now(), r.trial_ends ? new Date(r.trial_ends).getTime() : 0);
    await env.DB.prepare("UPDATE nrg_agent_waitlist SET trial_ends = ?, status = 'trial', updated_at = ? WHERE id = ?").bind(new Date(base + 7 * 86400000).toISOString(), new Date().toISOString(), id).run();
    try { await env.DB.prepare("UPDATE ag_users SET access_json = NULL WHERE email = (SELECT email FROM nrg_agent_waitlist WHERE id = ?)").bind(id).run(); } catch (e) { /* rechecked within the hour */ }
  }
  return a5Redirect("/admin/waitlist");
}

async function handleA5WaitlistCsv(env) {
  let rows = [];
  try { await ensureNrgAgentWaitlistTable(env); rows = ((await env.DB.prepare("SELECT * FROM nrg_agent_waitlist WHERE status != 'test' ORDER BY id").all()).results) || []; } catch (e) { rows = []; }
  const cols = ["id", "created_at", "name", "email", "segment", "company", "source", "country", "status", "consent_at", "consent_text"];
  const cell = function(v) { const s = String(v == null ? "" : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const csv = [cols.join(",")].concat(rows.map(function(r) { return cols.map(function(c) { return cell(r[c]); }).join(","); })).join("\n");
  return new Response(csv, { headers: { "content-type": "text/csv; charset=UTF-8", "content-disposition": "attachment; filename=nrg-agent-waitlist.csv", "cache-control": "no-store" } });
}

/* ---------- Customers + MLS tracker ---------- */
async function handleA5CustomersPage(request, env, session) {
  const url = new URL(request.url);
  const view = url.searchParams.get("view") || "active";
  let rows = [];
  if (env.DB) {
    try { await a5EnsureMlsColumn(env); rows = ((await env.DB.prepare("SELECT * FROM nrg_customers ORDER BY id DESC LIMIT 1000").all()).results) || []; } catch (e) { rows = []; }
  }
  const groups = {
    active: rows.filter(function(r) { return ["active", "canceling", "past_due"].indexOf(r.status) >= 0; }),
    abandoned: rows.filter(function(r) { return r.status === "checkout_started"; }),
    ended: rows.filter(function(r) { return r.status === "canceled"; }),
    test: rows.filter(function(r) { return r.status === "test"; })
  };
  const shown = groups[view] || groups.active;
  const live = groups.active.filter(function(r) { return r.livemode; });
  const mrr = live.reduce(function(a, r) { return a + (Number(r.monthly_total) || 0); }, 0);
  let usageRows = [];
  if (env.DB) { try { usageRows = await agAdminUsageRows(env); } catch (e) { usageRows = []; } }
  let tenantsHtml = "";
  if (env.DB) { try { const fq = url.searchParams.get("feed"); tenantsHtml = agAdminTenantsHtml(await agAdminTenantRows(env), fq ? { ok: fq === "ok", text: url.searchParams.get("msg") || "" } : null); } catch (e) { tenantsHtml = ""; } }
  const usageTotal = usageRows.reduce(function(t, r) { return { turns: t.turns + r.turns, cad: t.cad + r.cad }; }, { turns: 0, cad: 0 });
  const usageHtml = `
    <div class="admin-card" style="margin-top:18px;">
      <h2 style="margin:0 0 4px;font-size:17px;">NRG Agent usage this month</h2>
      <p style="margin:0 0 12px;font-size:12.5px;color:#a1a1a6;">Anthropic cost per app user since the 1st, from the per-message meter (USD × ${AG_USD_CAD} = CAD). Fair use is 1,500 messages a month per seat; an email goes to info@ the first time an agent passes CA$${AG_ALERT_CAD} in a month. ${usageRows.length} agents · ${usageTotal.turns} messages · CA$${usageTotal.cad.toFixed(2)} total.</p>
      <div class="admin-table-wrap"><table class="admin-table">
        <thead><tr><th>Agent</th><th>Messages</th><th>Est. cost</th><th>Bigger model</th><th>Better answers</th><th>Last seen</th></tr></thead>
        <tbody>${usageRows.length ? usageRows.map(function(r) {
          const warn = r.cad >= AG_ALERT_CAD ? ' style="color:#f0b45a;font-weight:600;"' : "";
          return `<tr><td><b>${a5Esc(r.name || "(no name yet)")}</b><div style="font-size:12px;color:#a1a1a6;">${a5Esc(r.email)}</div></td><td>${r.turns}${r.turns > 1500 ? ' <span style="color:#f0b45a;">over fair use</span>' : ""}</td><td${warn}>CA$${r.cad.toFixed(2)}<div style="font-size:12px;color:#a1a1a6;">US$${r.usd.toFixed(3)}</div></td><td>${r.big}</td><td>${r.better}</td><td>${a5Date(r.last_seen_at)}</td></tr>`;
        }).join("") : `<tr><td colspan="6"><div class="admin-empty">No app usage yet this month.</div></td></tr>`}</tbody>
      </table></div>
    </div>`;
  const sandboxNote = groups.active.length && !live.length ? `<p style="font-size:12.5px;color:#f0b45a;margin-top:10px;">All current subscriptions are in Stripe's sandbox (test mode); no real money is collected until the site uses live Stripe keys.</p>` : "";
  const tabs = [["active", "Active"], ["abandoned", "Abandoned checkouts"], ["ended", "Cancelled"], ["test", "Tests"]].map(function(t) {
    return `<a class="admin-btn ${t[0] === view ? "primary" : ""}" href="/admin/customers?view=${t[0]}">${t[1]} (${(groups[t[0]] || []).length})</a>`;
  }).join(" ");
  const body = shown.length ? shown.map(function(r) {
    const proposal = /^Proposal #(\d+)/.exec(String(r.notes || ""));
    const planText = String(r.notes || "").replace(/^Proposal #\d+: /, "");
    const stripeBase = "https://dashboard.stripe.com/" + (r.livemode ? "" : "test/");
    const mls = a5NeedsMls(r)
      ? `<form method="POST" action="/api/admin/customers/${r.id}/mls"><select name="mls_status" onchange="this.form.submit()" style="background:#111;color:#f5f5f7;border:1px solid #333;border-radius:8px;padding:5px 8px;max-width:210px;">${A5_MLS_STEPS.map(function(s) { return `<option value="${s[0]}" ${(r.mls_status || "not_started") === s[0] ? "selected" : ""}>${s[1]}</option>`; }).join("")}</select>
          <input name="mls_board" value="${a5Esc(r.mls_board || "")}" placeholder="Board (e.g. OREB)" style="margin-top:6px;width:150px;background:#111;color:#f5f5f7;border:1px solid #333;border-radius:8px;padding:5px 8px;" onchange="this.form.submit()"></form>`
      : `<span style="font-size:12px;color:#a1a1a6;">Not needed</span>`;
    return `<tr>
      <td><b>${a5Esc(r.name || "(no name yet)")}</b><div style="font-size:12px;color:#a1a1a6;">${a5Esc(r.email || "")}</div>${proposal ? `<div style="font-size:12px;"><a href="/admin/proposals/${proposal[1]}" style="color:#4fa7b8;">Inquiry #${proposal[1]}</a></div>` : ""}</td>
      <td style="max-width:280px;font-size:13px;">${a5Esc(planText)}<div style="font-size:12px;color:#a1a1a6;">${a5Esc(OFFER_2027.segments[r.segment] ? OFFER_2027.segments[r.segment].label : r.segment)} · ${a5Esc(r.billing)}${r.minimum_months ? " · " + r.minimum_months + "-month minimum" : ""}</div></td>
      <td>${r.monthly_total != null ? a5Esc(offerMoney(r.monthly_total)) + "/mo" : ""}${r.billing === "annual" && r.period_total ? `<div style="font-size:12px;color:#a1a1a6;">${a5Esc(offerMoney(r.period_total))}/yr</div>` : ""}</td>
      <td>${a5Badge(r.status, a5StatusKind(r.status))} ${r.livemode ? "" : a5Badge("sandbox", "")}</td>
      <td>${mls}</td>
      <td>${a5Date(r.created_at)}${r.stripe_customer_id ? `<div><a href="${stripeBase}customers/${a5Esc(r.stripe_customer_id)}" target="_blank" rel="noopener" style="font-size:12px;color:#4fa7b8;">Stripe ↗</a></div>` : ""}</td>
    </tr>`;
  }).join("") : `<tr><td colspan="6"><div class="admin-empty">Nothing here yet.</div></td></tr>`;
  const html = `
    <div class="admin-header">
      <div><h1>Customers</h1><p>Subscriptions started on nrgtech.ca or from a client proposal, with each client's MLS® feed setup.</p></div>
    </div>
    <div class="admin-card">
      <div style="display:flex;gap:28px;flex-wrap:wrap;">
        <div><div style="font-size:28px;font-weight:700;">${live.length}</div><div style="font-size:12.5px;color:#a1a1a6;">live subscriptions</div></div>
        <div><div style="font-size:28px;font-weight:700;">${a5Esc(offerMoney(Math.round(mrr * 100) / 100))}</div><div style="font-size:12.5px;color:#a1a1a6;">monthly recurring revenue (live, before tax)</div></div>
        <div><div style="font-size:28px;font-weight:700;">${groups.active.filter(function(r) { return a5NeedsMls(r) && (r.mls_status || "not_started") !== "connected"; }).length}</div><div style="font-size:12.5px;color:#a1a1a6;">MLS® feeds still to connect</div></div>
      </div>
      ${sandboxNote}
    </div>
    <div style="margin:0 0 14px;display:flex;gap:8px;flex-wrap:wrap;">${tabs}</div>
    <div class="admin-card"><div class="admin-table-wrap"><table class="admin-table">
      <thead><tr><th>Customer</th><th>Plan</th><th>Price</th><th>Status</th><th>MLS® feed</th><th>Started</th></tr></thead>
      <tbody>${body}</tbody>
    </table></div></div>
    ${usageHtml}
    ${tenantsHtml}`;
  return new Response(getAdminChrome("Customers — NRGTech Admin", "customers", session, html), { headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store" } });
}

async function handleA5CustomerMls(request, env, id) {
  const f = await request.formData();
  const st = String(f.get("mls_status") || "");
  const board = String(f.get("mls_board") || "").trim().slice(0, 60);
  if (!env.DB || !A5_MLS_STEPS.some(function(s) { return s[0] === st; })) return a5Redirect("/admin/customers");
  await a5EnsureMlsColumn(env);
  await env.DB.prepare("UPDATE nrg_customers SET mls_status = ?, mls_board = ?, updated_at = ? WHERE id = ?").bind(st, board || null, new Date().toISOString(), id).run();
  return a5Redirect("/admin/customers");
}

/* ---------- 2027 price card on an inquiry ---------- */
function a5InquiryPriceCard(pj) {
  const cp = pj && pj.client_proposal;
  if (!cp) return "";
  if (!a4bIs2027(pj)) {
    return `<div class="admin-card" id="priceModelCard"><h3 style="font-size:15px;margin-bottom:6px;">Pricing model: legacy</h3><p style="font-size:13px;color:#a1a1a6;line-height:1.6;">This proposal uses the old catalog (setup fees and a 50% deposit). Regenerating or revising it keeps those terms. New inquiries use the 2027 public prices.</p></div>`;
  }
  const list = Array.isArray(cp.recommended_solution) ? cp.recommended_solution : [];
  const all = { selected: list.map(function(s, i) { return i; }) };
  const t = a4bSelectedTotals(cp, all);
  const now = a4bFirstCharge(cp, all) || 0;
  const lines = list.map(function(s) {
    return `<tr><td>${a5Esc(s.headline || s.category)}</td><td style="font-size:12px;color:#a1a1a6;">${a5Esc(a4bIdsOf(s).join(", "))}${s.price_override ? " · custom price" : ""}</td><td>${typeof s.price_low === "number" ? a5Esc(offerMoney(s.price_low)) + "/mo" : ""}</td></tr>`;
  }).join("");
  return `<div class="admin-card" id="priceModelCard">
      <h3 style="font-size:15px;margin-bottom:6px;">2027 pricing (${a5Esc(OFFER_2027.segments[cp.pricing_segment] ? OFFER_2027.segments[cp.pricing_segment].label : "Solo agent")})</h3>
      <p style="font-size:13px;color:#a1a1a6;line-height:1.6;margin-bottom:12px;">Monthly subscription, no setup fee, no deposit. If the client selects every section: <b style="color:#f5f5f7;">${a5Esc(offerMoney(t.monthly))}/mo</b>${t.mls ? " (includes " + a5Esc(offerMoney(t.mls)) + "/mo MLS® data)" : ""}; charged at checkout now: <b style="color:#f5f5f7;">${a5Esc(offerMoney(now))}/mo</b> plus tax${t.agentParts.length ? "; " + a5Esc(t.agentParts.join(", ")) + " starts at NRG Agent launch" : ""}.</p>
      <div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Section</th><th>Catalog ids</th><th>Price</th></tr></thead><tbody>${lines}</tbody></table></div>
    </div>`;
}

/* Router hook inside the authenticated admin block. */
async function routeA5Admin(request, env, session, path) {
  if (path === "/admin/waitlist" && request.method === "GET") return handleA5WaitlistPage(request, env, session);
  if (path === "/admin/waitlist/export.csv") return handleA5WaitlistCsv(env);
  if (path === "/admin/customers" && request.method === "GET") return handleA5CustomersPage(request, env, session);
  const up = path.match(/^\/api\/admin\/assets\/([a-z0-9][a-z0-9._-]{0,80})$/i);
  if (up && request.method === "PUT") return handleA5AssetUpload(request, env, up[1]);
  const bu = path.match(/^\/api\/admin\/brand\/(\d{1,9})\/([a-z0-9][a-z0-9._-]{0,80})$/i);
  if (bu && request.method === "PUT") return agAdminBrandUpload(request, env, bu[1], bu[2], new URL(request.url)); /* staff seed of a tenant's brand files (scripts/seed_brand_oih.py) */
  const w = path.match(/^\/api\/admin\/waitlist\/(\d+)\/status$/);
  if (w && request.method === "POST") return handleA5WaitlistStatus(request, env, w[1]);
  const wx = path.match(/^\/api\/admin\/waitlist\/(\d+)\/extend$/);
  if (wx && request.method === "POST") return handleA5WaitlistExtend(env, wx[1]);
  const f = path.match(/^\/api\/admin\/agent\/tenants\/(\d+)\/feed$/);
  if (f && request.method === "POST") return agAdminSetFeed(request, env, parseInt(f[1], 10));
  const mc = path.match(/^\/api\/admin\/agent\/tenants\/(\d+)\/mailchimp$/);
  if (mc && request.method === "POST") return agAdminSetMailchimp(request, env, parseInt(mc[1], 10));
  const mct = path.match(/^\/api\/admin\/agent\/tenants\/(\d+)\/mailchimp\/test$/);
  if (mct && request.method === "GET") return agAdminTestMailchimp(request, env, parseInt(mct[1], 10));
  const wb = path.match(/^\/api\/admin\/agent\/tenants\/(\d+)\/website$/);
  if (wb && request.method === "POST") return agAdminSetWebsite(request, env, parseInt(wb[1], 10));
  const sm = path.match(/^\/api\/admin\/agent\/tenants\/(\d+)\/sms$/);
  if (sm && request.method === "POST") return agAdminSetSms(request, env, parseInt(sm[1], 10));
  const fb = path.match(/^\/api\/admin\/agent\/tenants\/(\d+)\/fub$/);
  if (fb && request.method === "POST") return agAdminSetFub(request, env, parseInt(fb[1], 10));
  const fbt = path.match(/^\/api\/admin\/agent\/tenants\/(\d+)\/fub\/test$/);
  if (fbt && request.method === "GET") return agAdminTestFub(request, env, parseInt(fbt[1], 10));
  const ft = path.match(/^\/api\/admin\/agent\/tenants\/(\d+)\/feed\/test$/);
  if (ft && request.method === "GET") return agAdminTestFeed(request, env, parseInt(ft[1], 10));
  const c = path.match(/^\/api\/admin\/customers\/(\d+)\/mls$/);
  if (c && request.method === "POST") return handleA5CustomerMls(request, env, c[1]);
  return null;
}
