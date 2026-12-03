/* ---------- Deals and forms, Phase 1 (2026-11-20): the deal record behind transaction forms ----------
   A deal (ag_deals) is the transaction the agent dictates from the phone: property, parties (ag_deal_parties), price, deposit,
   irrevocable and completion dates, conditions, chattels and exclusions, status. Facts (AG_DEAL_FACTS) are the canonical list the
   UI counts ("6 of 11 facts"), the fill page edits (POST /api/deals/<id>/facts) and prefill_form maps onto an OREA Agreement of
   Purchase and Sale (100), Buyer Representation Agreement (300) or Listing Agreement (200); the deal sheet PDF goes through
   b0_docs.js. Key dates are mirrored into ag_tasks (source "deal:<id>") so Today and the reminders see them. Each prefill is an
   ag_forms row; Phase 2 fills a real form (source onedrive/library/skyslope, filled_key) and sends it through an e-sign provider
   (esign_provider, envelope_id, esign_status, signed_key). Phase 1 declares none of that: send_for_signature and signature_status
   are NOT tools yet. UX spec: _team/reports/2026-11-20-forms-ux-spec.md; AI spec: 2026-11-20-forms-ai-spec.md. */
const AG_DEAL_KINDS = ["buy", "sell", "lease"];
const AG_DEAL_STATUSES = ["draft", "offer", "conditional", "firm", "closed", "dead"];
const AG_PARTY_ROLES = ["buyer", "co_buyer", "seller", "co_seller", "lawyer", "lender", "other_agent", "other"];
const AG_FORM_TYPES = { aps: "Agreement of Purchase and Sale (OREA Form 100)", bra: "Buyer Representation Agreement (OREA Form 300)", listing: "Listing Agreement (OREA Form 200)", other: "Other form" };
const AG_FORM_SHORT = { aps: "APS", bra: "Buyer Representation Agreement", listing: "Listing Agreement", other: "form" };
/* Guard line, verbatim on every surface (UX spec §6) */
const AG_DEAL_GUARD = "NRG Agent never signs or sends an offer by itself. It prepares; you review and tap Send.";
/* The always-on prompt rule (AI spec §3.1) */
const AG_DEAL_RULE = "You never sign anything and never place, draw, imitate or type a signature, initials or a date-signed for anyone, including the agent. You never send an offer, an agreement or a signing request yourself: the agent reviews every form and sends it with their own tap, every time, with no exception for autopilot, after hours or a rush. Never say a form was filled, sent or signed unless a tool result says so.";
const AG_DEAL_LISTS = ["chattels", "exclusions", "rentals"];
const AG_DEAL_TEXT = { property_address: 200, property_city: 80, property_mls: 40, legal_description: 400, pin: 40, arn: 40, property_type: 60, deposit_when: 40, deposit_holder: 160, irrevocable_at: 40, irrevocable_by: 10, completion_date: 20, requisition_date: 20, possession_date: 20, hst: 20, commission: 200, term_start: 20, term_end: 20, notes: 2000 };
const AG_DEAL_GROUPS = ["Parties", "Property", "Money", "Dates", "Conditions", "Inclusions", "Brokerage"];
const AG_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function agDealJson(s, fallback) { try { const v = s ? JSON.parse(s) : null; return v == null ? fallback : v; } catch (e) { return fallback; } }
function agDealList(v, max) { const arr = Array.isArray(v) ? v : typeof v === "string" && v.trim() ? v.split(/\s*[;,\n]\s*/) : []; return arr.map(function(x) { return agClip(typeof x === "string" ? x : x && x.text, 160); }).filter(Boolean).slice(0, max || 30); }
function agDealMoney(n) { return n == null || n === "" ? "" : "$" + Math.round(Number(n)).toLocaleString("en-CA"); }
function agDealNum(v) { if (v == null || v === "") return null; const n = Number(String(v).replace(/[^0-9.]/g, "")); return isFinite(n) && n > 0 ? Math.round(n) : null; }
function agDealTitle(d) { return (d.property_address || "Deal #" + d.id) + (d.property_city && d.property_address && d.property_address.toLowerCase().indexOf(d.property_city.toLowerCase()) < 0 ? ", " + d.property_city : ""); }
function agDealShort(d) { return String(d.property_address || "the deal").split(",")[0].trim(); }
function agDealStatusLabel(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : "Draft"; }
function agDealPill(s) { return s === "firm" || s === "closed" ? "ok" : s === "dead" ? "bad" : ""; }
/* Dates: "YYYY-MM-DD" (+ optional time) parsed from what the agent or the fill page gave; stored as "YYYY-MM-DD" / "YYYY-MM-DD HH:MM" */
function agDealParseDate(v) {
  const s = String(v || "").trim(); if (!s) return null;
  const m = /(\d{4})-(\d{2})-(\d{2})(?:[T ]\s*(\d{1,2}):(\d{2})\s*([ap]\.?m\.?)?)?/i.exec(s);
  if (m) {
    let out = m[1] + "-" + m[2] + "-" + m[3];
    if (m[4]) { let hh = parseInt(m[4], 10); const ap = (m[6] || "").toLowerCase(); if (ap.indexOf("p") === 0 && hh < 12) hh += 12; if (ap.indexOf("a") === 0 && hh === 12) hh = 0; out += " " + String(hh).padStart(2, "0") + ":" + m[5]; }
    return out;
  }
  const t = Date.parse(s); if (!isNaN(t)) { const d = new Date(t); return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0"); }
  return null;
}
function agDealTime12(hhmm) { const m = /^(\d{2}):(\d{2})$/.exec(hhmm || ""); if (!m) return ""; const h = parseInt(m[1], 10); return ((h % 12) || 12) + ":" + m[2] + (h < 12 ? " am" : " pm"); }
/* "today 5:00 pm" / "tomorrow" / "Fri 6:00 pm" / "15 Jan" / "was due Thu" (UX spec Deals list) */
function agDealWhen(stored, local) {
  const m = /^(\d{4}-\d{2}-\d{2})(?: (\d{2}:\d{2}))?/.exec(stored || ""); if (!m) return { text: agClip(stored, 40), diff: null };
  const day = function(s) { return Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)); };
  const diff = Math.round((day(m[1]) - day(local.date)) / 86400000), d = new Date(day(m[1]));
  const wd = d.toLocaleDateString("en-CA", { weekday: "short", timeZone: "UTC" }), dm = d.getUTCDate() + " " + AG_MONTHS[d.getUTCMonth()], t = m[2] ? " " + agDealTime12(m[2]) : "";
  if (diff < 0) return { text: "was due " + (diff > -7 ? wd : dm), diff: diff };
  if (diff === 0) return { text: "today" + t, diff: 0 };
  if (diff === 1) return { text: "tomorrow" + t, diff: 1 };
  if (diff < 7) return { text: wd + t, diff: diff };
  return { text: dm + t, diff: diff };
}
/* Address normalisation for exact matching: "18 Elm St., Kanata" == "18 elm street kanata" (collision guard) */
const AG_ADDR_ABBR = { street: "st", avenue: "ave", road: "rd", drive: "dr", crescent: "cres", court: "crt", ct: "crt", lane: "ln", boulevard: "blvd", place: "pl", terrace: "terr", circle: "cir", private: "pvt", parkway: "pkwy", highway: "hwy", square: "sq", trail: "trl", north: "n", south: "s", east: "e", west: "w" };
function agAddrNorm(s) {
  return String(s || "").toLowerCase().replace(/[.,#]/g, " ").replace(/\b(unit|apt|suite)\b/g, "unit").split(/\s+/).filter(Boolean).map(function(w) { return AG_ADDR_ABBR[w] || w; }).join(" ").trim();
}
function agAddrKey(address, city) { const a = agAddrNorm(address); const c = agAddrNorm(city); return c && a.indexOf(c) < 0 ? a + " " + c : a; }
function agAddrStreet(address) { return agAddrNorm(String(address || "").split(",")[0]); }

/* ---------- parties ---------- */
async function agDealParties(env, dealId) {
  return ((await env.DB.prepare("SELECT * FROM ag_deal_parties WHERE deal_id = ? ORDER BY sort, id").bind(dealId).all()).results) || [];
}
function agPartyPublic(p) { return { id: p.id, role: p.role, name: p.legal_name, email: p.email || null, phone: p.phone || null, address: p.address || null, firm: p.firm || null, client_id: p.client_id || null, signer: !!p.signer, for_side: p.for_side || null }; }
function agPartyFromClient(c, role) {
  return { role: role, legal_name: c.legal_name || c.name, email: c.email || null, phone: c.phone || null, address: c.address || null, firm: null, client_id: c.id, signer: 1, dob: c.dob || null };
}
/* Parties from the tool input (name or client_name per party); buyer/seller rows for the deal's own client and co-client are added when missing. */
async function agDealBuildParties(env, user, input, deal, client) {
  const out = [];
  const seen = function(role, name) { return out.some(function(p) { return p.role === role && String(p.legal_name).toLowerCase() === String(name).toLowerCase(); }); };
  const list = Array.isArray(input.parties) ? input.parties : [];
  for (let i = 0; i < list.length && i < 12; i++) {
    const p = list[i]; if (!p || typeof p !== "object") continue;
    const role = AG_PARTY_ROLES.indexOf(p.role) >= 0 ? p.role : "other";
    let c = null;
    if (p.client_name) c = await agFindClient(env, user.id, p.client_name);
    if (!c && !p.name && !p.client_name) continue;
    const name = agClip(p.name, 160) || (c ? (c.legal_name || c.name) : agClip(p.client_name, 160));
    if (!name || seen(role, name)) continue;
    out.push({ role: role, legal_name: name, email: agClip(p.email, 160) || (c ? c.email : null) || null, phone: agClip(p.phone, 40) || (c ? c.phone : null) || null, address: agClip(p.address, 300) || (c ? c.address : null) || null, firm: agClip(p.firm, 160) || null, client_id: c ? c.id : null, signer: role === "lawyer" || role === "lender" || role === "other_agent" || role === "other" ? 0 : 1, for_side: role === "lawyer" ? (p.for_side === "seller" || p.for_side === "buyer" ? p.for_side : (deal.kind === "buy" ? "buyer" : "seller")) : null });
  }
  if (client) {
    const mainRole = deal.kind === "buy" ? "buyer" : "seller";
    if (!out.some(function(p) { return p.client_id === client.id; }) && !seen(mainRole, client.legal_name || client.name)) out.unshift(agPartyFromClient(client, mainRole));
    if (client.co_client_id) {
      const co = await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ? AND user_id = ?").bind(client.co_client_id, user.id).first();
      if (co && !out.some(function(p) { return p.client_id === co.id; })) out.push(agPartyFromClient(co, deal.kind === "buy" ? "co_buyer" : "co_seller"));
    }
    if (client.lawyer_name && !out.some(function(p) { return p.role === "lawyer"; })) out.push({ role: "lawyer", legal_name: client.lawyer_name, email: client.lawyer_email || null, phone: null, address: null, firm: client.lawyer_firm || null, client_id: client.id, signer: 0, for_side: deal.kind === "buy" ? "buyer" : "seller" });
  }
  return out;
}
async function agDealWriteParties(env, id, parties) {
  const now = agNow();
  await env.DB.prepare("DELETE FROM ag_deal_parties WHERE deal_id = ?").bind(id).run();
  for (let i = 0; i < parties.length; i++) { const p = parties[i]; await env.DB.prepare("INSERT INTO ag_deal_parties (deal_id, client_id, role, legal_name, email, phone, address, firm, signer, sort, created_at, for_side, dob) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(id, p.client_id || null, p.role, p.legal_name, p.email || null, p.phone || null, p.address || null, p.firm || null, p.signer ? 1 : 0, i, now, p.for_side || null, p.dob || null).run(); }
}
function agPartySide(deal, side) { const roles = side === "buyer" ? ["buyer", "co_buyer"] : ["seller", "co_seller"]; return (deal.parties || []).filter(function(p) { return roles.indexOf(p.role) >= 0; }); }
function agDealClientSide(deal) { return deal.kind === "buy" ? "buyer" : "seller"; }
function agNamesAnd(list) { return list.map(function(p) { return p.legal_name; }).join(" and "); }

/* ---------- facts: the canonical list (UX spec Facts card / fill page; AI spec §2.2) ---------- */
function agDealCtx(user, tenant) {
  const bj = agDealJson(tenant && tenant.brokerage_json, {}) || {};
  return { brokerage: user.brokerage_legal || bj.legal_name || user.brokerage || "", brokerage_address: user.brokerage_address || bj.address || "", brokerage_phone: user.brokerage_phone || bj.phone || "", registrant: user.name || "", reco: user.reco_number || bj.registration || "" };
}
/* Every fact: key, group, label, input type, how to read it, and whether the deal's kind needs it. */
function agDealFacts(deal, ctx, client) {
  const buy = deal.kind === "buy", lease = deal.kind === "lease";
  const mine = agPartySide(deal, agDealClientSide(deal)), theirs = agPartySide(deal, buy ? "seller" : "buyer"), first = mine[0] || null, second = mine[1] || null;
  const lawyer = (deal.parties || []).filter(function(p) { return p.role === "lawyer"; })[0] || null;
  const lists = { chattels: agDealJson(deal.chattels_json, []), exclusions: agDealJson(deal.exclusions_json, []), rentals: agDealJson(deal.rentals_json, []) };
  const conds = agDealJson(deal.conditions_json, []);
  const sideWord = buy ? "Buyer" : lease ? "Landlord" : "Seller", otherWord = buy ? "Seller" : lease ? "Tenant" : "Buyer";
  const F = [], add = function(group, key, label, value, required, type, extra) { F.push(Object.assign({ group: group, key: key, label: label, value: value == null ? "" : String(value), required: !!required, type: type || "text" }, extra || {})); };
  add("Parties", "client_legal_name", sideWord + " legal name", first ? first.legal_name : "", true, "text", { note: "As it appears on ID." + (client ? " " + client.name + " is the client on this deal." : ""), source: first && first.client_id ? "client" : "you" });
  add("Parties", "client_address", sideWord + " address", first ? first.address : "", true, "text", { source: first && first.client_id ? "client" : "you" });
  add("Parties", "client_phone", sideWord + " phone", first ? first.phone : "", false, "tel", { source: "client" });
  add("Parties", "client_email", sideWord + " email", first ? first.email : "", true, "email", { source: "client" });
  add("Parties", "co_client_legal_name", (buy ? "Co-buyer" : lease ? "Co-landlord" : "Co-seller") + " legal name", second ? second.legal_name : "", false, "text", { note: "Leave empty when there is only one " + sideWord.toLowerCase() + ".", source: second && second.client_id ? "client" : "you" });
  add("Parties", "other_legal_name", otherWord + " legal name", theirs[0] ? theirs[0].legal_name : "", !buy, "text", { note: buy ? "Usually from the listing side; leave empty until you have it." : "", source: "you" });
  add("Parties", "other_co_legal_name", "Co-" + otherWord.toLowerCase() + " legal name", theirs[1] ? theirs[1].legal_name : "", false, "text", { note: "Leave empty when there is only one " + otherWord.toLowerCase() + ".", source: "you" });
  add("Parties", "other_address", otherWord + " address", theirs[0] ? theirs[0].address : "", false, "text", { source: "you" });
  add("Parties", "lawyer_name", sideWord + "'s lawyer", lawyer ? [lawyer.legal_name, lawyer.firm].filter(Boolean).join(", ") : "", false, "text", { source: lawyer && lawyer.client_id ? "client" : "you" });
  add("Parties", "lawyer_email", "Lawyer email", lawyer ? lawyer.email : "", false, "email", { source: "client" });
  add("Property", "property_address", "Property address", deal.property_address, true, "text", { source: "you" });
  add("Property", "property_city", "City", deal.property_city, false, "text", { source: "you" });
  add("Property", "property_mls", "MLS® number", deal.property_mls, false, "text", { source: deal.property_mls ? "mls" : "you" });
  add("Property", "legal_description", "Legal description", deal.legal_description, true, "textarea", { note: "From the listing, the deed or Teranet; copy it exactly.", source: "you" });
  add("Property", "pin", "PIN", deal.pin, false, "text", { source: "you" });
  add("Property", "property_type", "Property type", deal.property_type, false, "text", { source: deal.property_mls ? "mls" : "you" });
  add("Money", "price", buy ? "Price ($)" : "List price ($)", deal.price ? String(deal.price) : "", true, "money", { display: agDealMoney(deal.price), source: "you" });
  add("Money", "deposit_amount", "Deposit ($)", deal.deposit_amount ? String(deal.deposit_amount) : "", buy, "money", { display: agDealMoney(deal.deposit_amount), source: "you" });
  add("Money", "deposit_when", "Deposit paid", deal.deposit_when, buy, "select", { options: ["herewith", "upon acceptance", "as described"], source: "you" });
  add("Money", "deposit_holder", "Deposit held by", deal.deposit_holder, buy, "text", { note: "Usually the listing brokerage, in trust.", source: "you" });
  add("Money", "hst", "HST", deal.hst, buy, "select", { options: ["included in the price", "in addition to the price"], note: "Never assumed; the form asks either way.", source: "you" });
  add("Money", "commission", "Commission", deal.commission, !buy, "text", { note: "Rate or amount, plus HST, and the co-operating share.", source: "you" });
  add("Dates", "irrevocable_at", "Irrevocable until", deal.irrevocable_at, buy, "datetime", { display: deal.irrevocable_at ? agDealWhenText(deal.irrevocable_at) : "", source: "you" });
  add("Dates", "completion_date", "Completion date", deal.completion_date, buy, "date", { source: "you" });
  add("Dates", "requisition_date", "Requisition date", deal.requisition_date, false, "date", { source: "you" });
  add("Dates", "possession_date", "Possession date", deal.possession_date, false, "date", { source: "you" });
  add("Dates", "term_start", (buy ? "Representation" : "Listing") + " start date", deal.term_start, !buy, "date", { source: "you" });
  add("Dates", "term_end", (buy ? "Representation" : "Listing") + " expiry date", deal.term_end, !buy, "date", { source: "you" });
  add("Dates", "holdover_days", "Holdover (days)", deal.holdover_days ? String(deal.holdover_days) : "", false, "number", { source: "you" });
  add("Conditions", "conditions", "Conditions", conds.map(function(c) { return c.type + (c.deadline ? " by " + c.deadline : "") + (c.notes ? " (" + c.notes + ")" : ""); }).join("\n"), false, "textarea", { note: "One per line: financing by 2026-12-05.", source: "you" });
  add("Inclusions", "chattels", "Chattels included", lists.chattels.join(", "), buy || !lease, "textarea", { note: "Fridge, stove, washer, dryer, window coverings… or none.", source: "you" });
  add("Inclusions", "exclusions", "Fixtures excluded", lists.exclusions.join(", "), buy || !lease, "textarea", { note: "Write none when nothing is excluded.", source: "you" });
  add("Inclusions", "rentals", "Rental items", lists.rentals.join(", "), buy || !lease, "textarea", { note: "Hot water tank, furnace, water softener… or none.", source: "you" });
  add("Brokerage", "brokerage_legal", "Brokerage legal name", ctx.brokerage, true, "text", { profile: true, source: "profile" });
  add("Brokerage", "brokerage_address", "Brokerage address", ctx.brokerage_address, true, "text", { profile: true, source: "profile" });
  add("Brokerage", "brokerage_phone", "Brokerage phone", ctx.brokerage_phone, true, "tel", { profile: true, source: "profile" });
  add("Brokerage", "registrant", "Registrant (you)", ctx.registrant, true, "text", { profile: true, source: "profile" });
  add("Brokerage", "reco_number", "RECO registration number", ctx.reco, true, "text", { profile: true, source: "profile" });
  return F;
}
function agDealWhenText(stored) { const m = /^(\d{4}-\d{2}-\d{2})(?: (\d{2}:\d{2}))?/.exec(stored || ""); if (!m) return stored; const d = new Date(Date.UTC(+m[1].slice(0, 4), +m[1].slice(5, 7) - 1, +m[1].slice(8, 10))); return d.getUTCDate() + " " + AG_MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear() + (m[2] ? " " + agDealTime12(m[2]) : ""); }
function agDealCounts(facts) { const req = facts.filter(function(f) { return f.required; }); const missing = req.filter(function(f) { return !f.value; }); return { facts_total: req.length, facts_filled: req.length - missing.length, missing: missing.map(function(f) { return f.label; }), missing_keys: missing.map(function(f) { return f.key; }) }; }
/* Missing facts in groups of 2-3 related items, blocking group first (Rome's ruling, UX spec Screen 4) */
function agDealAskGroups(facts) {
  const order = ["Parties", "Money", "Dates", "Inclusions", "Property", "Conditions", "Brokerage"], groups = [];
  order.forEach(function(g) { const m = facts.filter(function(f) { return f.group === g && f.required && !f.value; }).map(function(f) { return f.label; }); for (let i = 0; i < m.length; i += 3) groups.push(m.slice(i, i + 3)); });
  return groups;
}

/* ---------- key dates → ag_tasks (source "deal:<id>") ---------- */
function agDealDates(deal) {
  const out = [];
  const push = function(key, label, stored) { const m = /^(\d{4}-\d{2}-\d{2})(?: (\d{2}:\d{2}))?/.exec(stored || ""); if (m) out.push({ key: key, label: label, date: m[1], time: m[2] || null }); };
  push("irrevocable", "Irrevocable", deal.irrevocable_at);
  agDealJson(deal.conditions_json, []).forEach(function(c, i) { if (c && c.deadline) push("condition:" + i, agClip(c.type, 60) + " condition", agDealParseDate(c.deadline)); });
  push("requisition", "Requisition date", deal.requisition_date);
  push("completion", "Completion", deal.completion_date);
  push("possession", "Possession", deal.possession_date);
  push("term_end", (deal.kind === "buy" ? "Representation agreement" : "Listing") + " expires", deal.term_end);
  return out;
}
async function agDealSyncTasks(env, user, deal) {
  const src = "deal:" + deal.id, now = agNow(), short = agDealShort(deal);
  const have = ((await env.DB.prepare("SELECT * FROM ag_tasks WHERE user_id = ? AND source = ?").bind(user.id, src).all()).results) || [];
  const want = deal.status === "closed" || deal.status === "dead" ? [] : agDealDates(deal);
  const byKey = {}; have.forEach(function(t) { byKey[t.notes] = t; });
  for (let i = 0; i < want.length; i++) {
    const w = want[i], t = byKey[w.key], title = w.label + " · " + short;
    if (t) {
      if (t.due_date !== w.date || (t.due_time || null) !== w.time || t.title !== title) await env.DB.prepare("UPDATE ag_tasks SET title = ?, due_date = ?, due_time = ?, reminded_at = CASE WHEN due_date = ? AND COALESCE(due_time, '') = COALESCE(?, '') THEN reminded_at ELSE NULL END WHERE id = ?").bind(title, w.date, w.time, w.date, w.time, t.id).run();
      if (t.status === "done" && w.date >= agLocalParts().date) await env.DB.prepare("UPDATE ag_tasks SET status = 'open', done_at = NULL WHERE id = ?").bind(t.id).run(); /* a reopened deal's future deadlines come back */
      delete byKey[w.key];
    }
    else await env.DB.prepare("INSERT INTO ag_tasks (user_id, title, notes, due_date, due_time, client_id, status, source, created_at) VALUES (?,?,?,?,?,?,?,?,?)").bind(user.id, title, w.key, w.date, w.time, deal.client_id || null, "open", src, now).run();
  }
  const gone = Object.keys(byKey).map(function(k) { return byKey[k]; });
  for (let i = 0; i < gone.length; i++) { if (deal.status === "closed" && gone[i].status === "open") await env.DB.prepare("UPDATE ag_tasks SET status = 'done', done_at = ? WHERE id = ?").bind(now, gone[i].id).run(); else await env.DB.prepare("DELETE FROM ag_tasks WHERE id = ?").bind(gone[i].id).run(); }
}
async function agDealTasks(env, user, dealId) {
  const rows = ((await env.DB.prepare("SELECT * FROM ag_tasks WHERE user_id = ? AND source = ? ORDER BY due_date, due_time, id").bind(user.id, "deal:" + dealId).all()).results) || [];
  return rows.map(function(t) { return agTaskCard(t, null); });
}
/* The next date that matters: earliest upcoming, else the most recent overdue (open deals only) */
function agDealNext(deal, local) {
  if (deal.status === "closed" || deal.status === "dead") return null;
  const dates = agDealDates(deal).map(function(d) { const w = agDealWhen(d.date + (d.time ? " " + d.time : ""), local); return { key: d.key, label: d.label, diff: w.diff, text: w.text, sort: d.date + " " + (d.time || "") }; });
  const up = dates.filter(function(d) { return d.diff != null && d.diff >= 0; }).sort(function(a, b) { return a.sort.localeCompare(b.sort); });
  const past = dates.filter(function(d) { return d.diff != null && d.diff < 0; }).sort(function(a, b) { return b.sort.localeCompare(a.sort); });
  const n = up[0] || past[0] || null;
  if (!n) return null;
  const word = n.key === "irrevocable" ? "irrevocable" : n.key === "completion" ? "closing" : n.key === "possession" ? "possession" : n.key === "term_end" ? "expires" : n.key === "requisition" ? "requisition" : n.label.replace(" condition", "") + " due";
  return { key: n.key, line: word + " " + n.text, hot: n.diff <= 3, overdue: n.diff < 0, diff: n.diff };
}

/* ---------- deals ---------- */
async function agDealRow(env, user, id) {
  const d = await env.DB.prepare("SELECT d.*, c.name AS client_name FROM ag_deals d LEFT JOIN ag_clients c ON c.id = d.client_id WHERE d.id = ? AND d.user_id = ?").bind(id, user.id).first();
  if (!d) return null;
  d.parties = await agDealParties(env, d.id);
  return d;
}
/* The deal as the app sees it (list rows, page header, chat card: UX spec §8 item 6) */
function agDealPublic(d, ctx, local) {
  const facts = ctx ? agDealFacts(d, ctx, null) : null, counts = facts ? agDealCounts(facts) : null;
  const mine = agPartySide(d, agDealClientSide(d)), nxt = local ? agDealNext(d, local) : null;
  const sideWord = d.kind === "buy" ? "buyer" : d.kind === "lease" ? "landlord" : "seller";
  return { id: d.id, kind: d.kind, kind_label: d.kind.charAt(0).toUpperCase() + d.kind.slice(1), status: d.status, status_label: agDealStatusLabel(d.status), pill: agDealPill(d.status), title: agDealTitle(d), short: agDealShort(d), address: d.property_address || null, city: d.property_city || null, mls: d.property_mls || null, price: d.price || null, price_label: agDealMoney(d.price),
    client: d.client_name || null, client_id: d.client_id || null,
    parties_label: mine.length ? agNamesAnd(mine) : (d.client_name || ""), parties_pill: mine.length ? mine[0].legal_name.split(" ")[0] + (mine.length > 1 ? " + " + (mine.length - 1) : "") : (d.client_name || null),
    summary: mine.length ? agNamesAnd(mine) + ", " + sideWord + (mine.length > 1 ? "s" : "") + " · you represent the " + sideWord : "you represent the " + sideWord,
    facts_total: counts ? counts.facts_total : null, facts_filled: counts ? counts.facts_filled : null, missing: counts ? counts.missing : [],
    next_line: nxt ? nxt.line : null, next_hot: nxt ? nxt.hot : false, next_overdue: nxt ? nxt.overdue : false,
    property: { address: d.property_address || null, city: d.property_city || null, mls: d.property_mls || null, legal_description: d.legal_description || null, pin: d.pin || null, type: d.property_type || null },
    deposit: { amount: d.deposit_amount || null, when: d.deposit_when || null, holder: d.deposit_holder || null }, hst: d.hst || null,
    irrevocable_at: d.irrevocable_at || null, completion_date: d.completion_date || null, requisition_date: d.requisition_date || null, possession_date: d.possession_date || null,
    chattels: agDealJson(d.chattels_json, []), exclusions: agDealJson(d.exclusions_json, []), rentals: agDealJson(d.rentals_json, []), conditions: agDealJson(d.conditions_json, []),
    commission: d.commission || null, term_start: d.term_start || null, term_end: d.term_end || null, holdover_days: d.holdover_days || null, notes: d.notes || null,
    parties: (d.parties || []).map(agPartyPublic), forms: d.forms || undefined, created_at: d.created_at, updated_at: d.updated_at };
}
/* Deals where this client is the agent's client or any party (rows carry their parties). */
async function agDealsForClient(env, user, clientId) {
  const rows = ((await env.DB.prepare("SELECT d.*, c.name AS client_name FROM ag_deals d LEFT JOIN ag_clients c ON c.id = d.client_id WHERE d.user_id = ? AND (d.client_id = ? OR d.id IN (SELECT deal_id FROM ag_deal_parties WHERE client_id = ?)) ORDER BY d.updated_at DESC LIMIT 20").bind(user.id, clientId, clientId).all()).results) || [];
  for (let i = 0; i < rows.length; i++) rows[i].parties = await agDealParties(env, rows[i].id);
  return rows;
}
async function agDealFind(env, user, input) {
  const q = agClip(input.query, 120), status = AG_DEAL_STATUSES.indexOf(input.status) >= 0 ? input.status : null;
  let rows;
  if (input.client_name) {
    const c = await agFindClient(env, user.id, input.client_name);
    rows = c ? await agDealsForClient(env, user, c.id) : [];
    return status ? rows.filter(function(d) { return d.status === status; }) : rows;
  } else if (q) {
    rows = ((await env.DB.prepare("SELECT d.*, c.name AS client_name FROM ag_deals d LEFT JOIN ag_clients c ON c.id = d.client_id WHERE d.user_id = ? AND (d.property_address LIKE ? OR d.property_city LIKE ? OR d.property_mls LIKE ? OR c.name LIKE ? OR d.status = ? OR d.id IN (SELECT deal_id FROM ag_deal_parties WHERE legal_name LIKE ?)) ORDER BY d.updated_at DESC LIMIT 40").bind(user.id, "%" + q + "%", "%" + q + "%", "%" + q + "%", "%" + q + "%", q.toLowerCase(), "%" + q + "%").all()).results) || [];
  } else {
    rows = ((await env.DB.prepare("SELECT d.*, c.name AS client_name FROM ag_deals d LEFT JOIN ag_clients c ON c.id = d.client_id WHERE d.user_id = ? ORDER BY d.updated_at DESC LIMIT 40").bind(user.id).all()).results) || [];
  }
  if (status) rows = rows.filter(function(d) { return d.status === status; });
  for (let i = 0; i < rows.length; i++) rows[i].parties = await agDealParties(env, rows[i].id);
  return rows;
}
/* Deadline within 72 h (or overdue) first, then by updated (UX spec Deals list) */
function agDealSort(rows, local) {
  const key = function(d) { const n = agDealNext(d, local); return n && n.diff != null && n.diff <= 3 ? "0" + String(100 + n.diff).padStart(4, "0") : "1" + String(9999999999999 - Date.parse(d.updated_at || 0)); };
  return rows.slice().sort(function(a, b) { return key(a).localeCompare(key(b)); });
}
/* Which deal an update means: a deal_id, else an EXACT normalised address match among open deals (the client's first); near matches come back as candidates. */
async function agDealMatch(env, user, input, client) {
  if (input.id || input.deal_id) { const d = await agDealRow(env, user, parseInt(input.id || input.deal_id, 10)); return { deal: d, candidates: [] }; }
  const addr = agClip(input.property_address, 200);
  if (!addr) return { deal: null, candidates: [] };
  const open = ((await env.DB.prepare("SELECT d.*, c.name AS client_name FROM ag_deals d LEFT JOIN ag_clients c ON c.id = d.client_id WHERE d.user_id = ? AND d.status NOT IN ('closed', 'dead') ORDER BY d.updated_at DESC LIMIT 200").bind(user.id).all()).results) || [];
  const want = agAddrKey(addr, input.property_city), wantStreet = agAddrStreet(addr);
  const exact = open.filter(function(d) { return agAddrKey(d.property_address, d.property_city) === want || agAddrStreet(d.property_address) === wantStreet; });
  if (exact.length) {
    if (client) {
      /* a named client matches only their own deal at that address; another client's deal there is a competing file (two buyers on one property, double-ending), so a NEW deal is made, never an update and never an error */
      const own = exact.filter(function(d) { return d.client_id === client.id; });
      if (own.length === 1) return { deal: await agDealRow(env, user, own[0].id), candidates: [] };
      if (own.length > 1) return { deal: null, candidates: own.slice(0, 5) };
      const unowned = exact.filter(function(d) { return !d.client_id; });
      if (unowned.length === 1 && exact.length === 1) return { deal: await agDealRow(env, user, unowned[0].id), candidates: [] }; /* a deal saved without a client adopts the first client named for it */
      return { deal: null, candidates: [], competing: exact.length };
    }
    if (exact.length === 1) return { deal: await agDealRow(env, user, exact[0].id), candidates: [] };
    return { deal: null, candidates: exact.slice(0, 5) }; /* no client named and several files at that address: ask which */
  }
  /* no exact match: a less specific address ("12 Elm") that is a prefix of existing ones is ambiguous; a more specific one ("12 Elm St Unit 4") is a new deal */
  const near = open.filter(function(d) { const s = agAddrStreet(d.property_address); return s.indexOf(wantStreet + " ") === 0; });
  return { deal: null, candidates: near.slice(0, 5) };
}
function agDealCandidates(list) { return list.map(function(d) { return { deal_id: d.id, address: agDealTitle(d), client: d.client_name || null, status: d.status, kind: d.kind }; }); }
/* Apply save_deal / facts input to the column set; returns the fields to write */
function agDealFields(input) {
  const f = {};
  Object.keys(AG_DEAL_TEXT).forEach(function(k) { if (input[k] !== undefined && input[k] !== null && input[k] !== "") f[k] = agClip(input[k], AG_DEAL_TEXT[k]); });
  const ignored = [];
  ["irrevocable_at", "completion_date", "requisition_date", "possession_date", "term_start", "term_end"].forEach(function(k) { if (f[k]) { const p = agDealParseDate(f[k]); if (p) f[k] = p; else { ignored.push(k + ": " + f[k]); delete f[k]; } } }); /* a date that doesn't parse is dropped and reported, never stored as text */
  if (ignored.length) f.__ignored = ignored;
  if (f.deposit_when) f.deposit_when = /herewith/i.test(f.deposit_when) ? "herewith" : /accept/i.test(f.deposit_when) ? "upon acceptance" : "as described";
  if (f.hst) f.hst = /addition|plus|extra|on top/i.test(f.hst) ? "in addition to the price" : "included in the price";
  if (f.irrevocable_by) f.irrevocable_by = /sell/i.test(f.irrevocable_by) ? "seller" : "buyer";
  if (input.kind !== undefined && AG_DEAL_KINDS.indexOf(input.kind) >= 0) f.kind = input.kind;
  if (input.status !== undefined && AG_DEAL_STATUSES.indexOf(input.status) >= 0) f.status = input.status;
  if (input.price !== undefined && input.price !== "") f.price = agDealNum(input.price);
  if (input.deposit_amount !== undefined && input.deposit_amount !== "") f.deposit_amount = agDealNum(input.deposit_amount);
  if (input.holdover_days !== undefined && input.holdover_days !== "") f.holdover_days = agDealNum(input.holdover_days);
  if (input.mls !== undefined && input.mls !== "") f.property_mls = agClip(input.mls, 40);
  AG_DEAL_LISTS.forEach(function(k) { if (input[k] !== undefined) f[k + "_json"] = JSON.stringify(agDealList(input[k], 30)); });
  if (input.conditions !== undefined) {
    const raw = Array.isArray(input.conditions) ? input.conditions : String(input.conditions || "").split(/\n|;/).map(function(l) { const m = /^\s*(.+?)(?:\s+by\s+(\d{4}-\d{2}-\d{2}))?\s*(?:\((.+)\))?\s*$/.exec(l); return m && m[1] ? { type: m[1], deadline: m[2] || null, notes: m[3] || null } : null; }).filter(Boolean);
    f.conditions_json = JSON.stringify(raw.map(function(c) { return c && (c.type || c.text) ? { type: agClip(c.type || c.text, 120), deadline: agDealParseDate(c.deadline), notes: agClip(c.notes, 300) || null } : null; }).filter(Boolean).slice(0, 12));
  }
  return f;
}
async function agDealUpdate(env, id, f) {
  const now = agNow(), keys = Object.keys(f);
  if (keys.length) { const st = env.DB.prepare("UPDATE ag_deals SET " + keys.map(function(k) { return k + " = ?"; }).join(", ") + ", updated_at = ? WHERE id = ?"); await st.bind.apply(st, keys.map(function(k) { return f[k]; }).concat([now, id])).run(); }
  else await env.DB.prepare("UPDATE ag_deals SET updated_at = ? WHERE id = ?").bind(now, id).run();
}
/* Create or update a deal from the save_deal tool input (only the fields given change; parties replace the list when given). */
async function agDealSave(env, tenant, user, input) {
  const now = agNow();
  const client = input.client_name ? await agFindClient(env, user.id, input.client_name) : null;
  if (input.client_name && !client) return { error: "No client called " + agClip(input.client_name, 80) + " yet; save them with save_client first (one line), then the deal." };
  const m = await agDealMatch(env, user, input, client);
  if (!m.deal && m.candidates.length) return { error: "More than one open deal could be meant by \"" + agClip(input.property_address, 80) + "\"; call save_deal again with the deal_id of the right one, or the full address with city for a new deal.", candidates: agDealCandidates(m.candidates) };
  const existing = m.deal;
  if ((input.id || input.deal_id) && !existing) return { error: "No deal with that id; call find_deals to get the right one." };
  if (!existing && !agClip(input.property_address, 200)) return { error: "A deal needs the property address." };
  const f = agDealFields(input), ignored = f.__ignored || []; delete f.__ignored;
  if (client) f.client_id = client.id;
  let id;
  if (existing) {
    /* a deal never silently moves to another client or changes side: that needs reassign: true (QA 2026-11-23) */
    if (client && existing.client_id && existing.client_id !== client.id && input.reassign !== true) return { error: "Deal #" + existing.id + " at " + agDealTitle(existing) + " belongs to " + (existing.client_name || "another client") + ", not " + client.name + ". To move it, call save_deal again with reassign: true; for a competing offer by " + client.name + ", save a new deal with the address and their name. Nothing was changed." };
    if (f.kind && f.kind !== existing.kind && input.reassign !== true) return { error: "Deal #" + existing.id + " is a " + existing.kind + " deal; changing it to " + f.kind + " needs reassign: true. Nothing was changed." };
    if (!(input.id || input.deal_id)) { delete f.property_address; delete f.property_city; } /* matched by address: the stored spelling stays; only an explicit deal_id update rewrites the address */
    if (f.notes && existing.notes) f.notes = agClip(existing.notes + "\n" + f.notes, 2000);
    await agDealUpdate(env, existing.id, f);
    id = existing.id;
  } else {
    const kind = f.kind || (client && /sell|landlord/i.test(client.kind || "") ? "sell" : "buy");
    const r = await env.DB.prepare("INSERT INTO ag_deals (tenant_id, user_id, client_id, kind, status, property_address, property_city, property_mls, legal_description, pin, property_type, price, deposit_amount, deposit_when, deposit_holder, irrevocable_at, completion_date, requisition_date, chattels_json, exclusions_json, rentals_json, conditions_json, commission, term_start, term_end, holdover_days, notes, created_at, updated_at, hst, irrevocable_by, possession_date, arn) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(tenant.id, user.id, client ? client.id : null, kind, f.status || "draft", f.property_address, f.property_city || null, f.property_mls || null, f.legal_description || null, f.pin || null, f.property_type || null, f.price || null, f.deposit_amount || null, f.deposit_when || null, f.deposit_holder || null, f.irrevocable_at || null, f.completion_date || null, f.requisition_date || null, f.chattels_json || "[]", f.exclusions_json || "[]", f.rentals_json || "[]", f.conditions_json || "[]", f.commission || null, f.term_start || null, f.term_end || null, f.holdover_days || null, f.notes || null, now, now, f.hst || null, f.irrevocable_by || null, f.possession_date || null, f.arn || null).run();
    id = r.meta.last_row_id;
  }
  let deal = await agDealRow(env, user, id);
  const mainClient = client || (deal.client_id ? await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ? AND user_id = ?").bind(deal.client_id, user.id).first() : null);
  if (!existing || (Array.isArray(input.parties) && input.parties.length)) {
    const parties = await agDealBuildParties(env, user, input, deal, mainClient);
    await agDealWriteParties(env, id, parties);
    deal = await agDealRow(env, user, id);
  }
  await agDealSyncTasks(env, user, deal);
  await agLog(env, user.id, existing ? "deal_updated" : "deal_saved", "#" + id + " " + (deal.property_address || ""));
  return { ok: true, deal: deal, client: mainClient, created: !existing, ignored_dates: ignored, competing: m.competing || 0 };
}
/* POST /api/deals/<id>/facts: the fill page's partial update (deal columns, party lines, profile facts) */
const AG_FACT_DEAL_KEYS = ["property_address", "property_city", "property_mls", "legal_description", "pin", "arn", "property_type", "price", "deposit_amount", "deposit_when", "deposit_holder", "hst", "irrevocable_at", "irrevocable_by", "completion_date", "requisition_date", "possession_date", "commission", "term_start", "term_end", "holdover_days", "conditions", "chattels", "exclusions", "rentals", "notes"];
const AG_FACT_PARTY_KEYS = ["client_legal_name", "client_address", "client_phone", "client_email", "co_client_legal_name", "other_legal_name", "other_co_legal_name", "other_address", "lawyer_name", "lawyer_email"];
const AG_FACT_PROFILE_KEYS = ["brokerage_legal", "brokerage_address", "brokerage_phone", "reco_number", "registrant"];
async function agDealApplyFacts(env, tenant, user, deal, facts) {
  const f = {}, pf = {}, party = {}, ignoredKeys = [];
  Object.keys(facts || {}).forEach(function(k) {
    const v = facts[k] == null ? "" : String(facts[k]).trim();
    if (AG_FACT_PARTY_KEYS.indexOf(k) >= 0) party[k] = agClip(v, k === "client_address" || k === "other_address" ? 300 : 160);
    else if (AG_FACT_PROFILE_KEYS.indexOf(k) >= 0) pf[k] = agClip(v, k === "brokerage_address" ? 300 : 120);
    else if (AG_FACT_DEAL_KEYS.indexOf(k) >= 0) f[k] = v;
    else ignoredKeys.push(k); /* kind, status, client_id and anything else never come through the facts form */
  });
  const cols = agDealFields(f); delete cols.__ignored;
  Object.keys(f).forEach(function(k) { if (f[k] === "" && (AG_DEAL_TEXT[k] || k === "price" || k === "deposit_amount" || k === "holdover_days")) cols[k === "mls" ? "property_mls" : k] = null; }); /* an emptied field clears */
  if (Object.keys(cols).length) await agDealUpdate(env, deal.id, cols);
  if (Object.keys(pf).length) {
    const u = {}; if (pf.registrant !== undefined) u.name = pf.registrant || null; ["brokerage_legal", "brokerage_address", "brokerage_phone", "reco_number"].forEach(function(k) { if (pf[k] !== undefined) u[k] = pf[k] || null; });
    const ks = Object.keys(u); const st = env.DB.prepare("UPDATE ag_users SET " + ks.map(function(k) { return k + " = ?"; }).join(", ") + " WHERE id = ?"); await st.bind.apply(st, ks.map(function(k) { return u[k]; }).concat([user.id])).run();
    ks.forEach(function(k) { user[k] = u[k]; });
  }
  if (Object.keys(party).length) {
    const side = agDealClientSide(deal), mineRole = side, coRole = side === "buyer" ? "co_buyer" : "co_seller", otherRole = side === "buyer" ? "seller" : "buyer", otherCoRole = side === "buyer" ? "co_seller" : "co_buyer";
    const list = deal.parties.map(function(p) { return Object.assign({}, p); });
    const find = function(role) { return list.filter(function(p) { return p.role === role; })[0] || null; };
    const ensure = function(role, name) { let p = find(role); if (!p && name) { p = { role: role, legal_name: name, email: null, phone: null, address: null, firm: null, client_id: null, signer: role === "lawyer" ? 0 : 1, for_side: role === "lawyer" ? side : null }; list.push(p); } return p; };
    const mine = ensure(mineRole, party.client_legal_name);
    if (mine) { if (party.client_legal_name !== undefined && party.client_legal_name) mine.legal_name = party.client_legal_name; if (party.client_address !== undefined) mine.address = party.client_address || null; if (party.client_phone !== undefined) mine.phone = party.client_phone || null; if (party.client_email !== undefined) mine.email = party.client_email || null; }
    if (party.co_client_legal_name !== undefined) { const co = find(coRole); if (co && !party.co_client_legal_name) list.splice(list.indexOf(co), 1); else if (co) co.legal_name = party.co_client_legal_name; else ensure(coRole, party.co_client_legal_name); }
    if (party.other_legal_name !== undefined) { const o = find(otherRole); if (o && !party.other_legal_name) list.splice(list.indexOf(o), 1); else if (o) o.legal_name = party.other_legal_name; else ensure(otherRole, party.other_legal_name); } /* one party per field; names are never composed or split */
    if (party.other_co_legal_name !== undefined) { const oc = find(otherCoRole); if (oc && !party.other_co_legal_name) list.splice(list.indexOf(oc), 1); else if (oc) oc.legal_name = party.other_co_legal_name; else ensure(otherCoRole, party.other_co_legal_name); }
    if (party.other_address !== undefined) { const o = find(otherRole); if (o) o.address = party.other_address || null; }
    if (party.lawyer_name !== undefined || party.lawyer_email !== undefined) { const nm = party.lawyer_name, parts = nm ? nm.split(",").map(function(s) { return s.trim(); }) : []; let l = find("lawyer"); if (nm === "" && l) list.splice(list.indexOf(l), 1); else { l = ensure("lawyer", parts[0] || (l ? l.legal_name : null)); if (l) { if (parts[0]) l.legal_name = parts[0]; if (parts[1] !== undefined) l.firm = parts.slice(1).join(", ") || null; if (party.lawyer_email !== undefined) l.email = party.lawyer_email || null; } } }
    await agDealWriteParties(env, deal.id, list.filter(function(p) { return p.legal_name; }));
  }
  const fresh = await agDealRow(env, user, deal.id);
  await agDealSyncTasks(env, user, fresh);
  await agLog(env, user.id, "deal_facts", "#" + deal.id + " " + Object.keys(facts || {}).length + " fields" + (ignoredKeys.length ? " (ignored: " + ignoredKeys.join(",") + ")" : ""));
  fresh.ignored_keys = ignoredKeys;
  return fresh;
}

/* ---------- form field maps (prefill_form) ---------- */
function agFormFields(type, deal, user, tenant, client) {
  const x = agDealCtx(user, tenant), F = [];
  const add = function(section, key, label, value, required) { F.push({ section: section, key: key, label: label, value: value == null ? "" : String(value), required: !!required }); };
  const addr = deal.property_address ? agDealTitle(deal) : "";
  const names = function(side) { return agNamesAnd(agPartySide(deal, side)); };
  const contact = function(side) { return agPartySide(deal, side).map(function(p) { return [p.legal_name, p.address, p.phone, p.email].filter(Boolean).join(", "); }).join("; "); };
  const lawyer = function(side) { const l = (deal.parties || []).filter(function(p) { return p.role === "lawyer" && (!p.for_side || p.for_side === side); })[0]; return l ? [l.legal_name, l.firm, l.email].filter(Boolean).join(", ") : ""; };
  const lists = { chattels: agDealJson(deal.chattels_json, []).join("; "), exclusions: agDealJson(deal.exclusions_json, []).join("; "), rentals: agDealJson(deal.rentals_json, []).join("; ") };
  const conds = agDealJson(deal.conditions_json, []).map(function(c) { return c.type + (c.deadline ? " by " + c.deadline : "") + (c.notes ? " (" + c.notes + ")" : ""); }).join("; ");
  if (type === "aps") {
    add("Parties", "buyer_names", "Buyer(s), full legal names", names("buyer"), true);
    add("Parties", "buyer_contact", "Buyer address, phone and email for notices", contact("buyer"), true);
    add("Parties", "seller_names", "Seller(s), full legal names", names("seller"), true);
    add("Parties", "seller_contact", "Seller address for notices", contact("seller"), false);
    add("Property", "property_address", "Property address", addr, true);
    add("Property", "legal_description", "Legal description", deal.legal_description, true);
    add("Property", "pin", "PIN", deal.pin, false);
    add("Terms", "purchase_price", "Purchase price", agDealMoney(deal.price), true);
    add("Terms", "deposit_amount", "Deposit amount", agDealMoney(deal.deposit_amount), true);
    add("Terms", "deposit_when", "Deposit: herewith / upon acceptance / as described", deal.deposit_when, true);
    add("Terms", "deposit_holder", "Deposit holder (brokerage in trust)", deal.deposit_holder, true);
    add("Terms", "hst", "HST", deal.hst, true);
    add("Terms", "irrevocable_at", "Irrevocable until (date and time)", deal.irrevocable_at ? agDealWhenText(deal.irrevocable_at) : "", true);
    add("Terms", "irrevocable_by", "Irrevocable by (buyer / seller)", deal.irrevocable_by, false);
    add("Terms", "completion_date", "Completion date", deal.completion_date, true);
    add("Terms", "requisition_date", "Title search / requisition date", deal.requisition_date, false);
    add("Inclusions", "chattels_included", "Chattels included", lists.chattels, true);
    add("Inclusions", "fixtures_excluded", "Fixtures excluded", lists.exclusions, true);
    add("Inclusions", "rental_items", "Rental items (hot water tank, furnace…)", lists.rentals, true);
    add("Conditions", "conditions", "Conditions (Schedule A)", conds, false);
    add("Professionals", "buyer_lawyer", "Buyer's lawyer", lawyer("buyer"), false);
    add("Professionals", "seller_lawyer", "Seller's lawyer", lawyer("seller"), false);
    add("Brokerage", "brokerage", "Brokerage (legal name)", x.brokerage, true);
    add("Brokerage", "registrant", "Registrant (salesperson / broker)", x.registrant, true);
    add("Brokerage", "reco_number", "RECO registration number", x.reco, true);
  } else if (type === "bra") {
    add("Parties", "buyer_names", "Buyer(s), full legal names", names("buyer"), true);
    add("Parties", "buyer_contact", "Buyer address, phone and email", contact("buyer"), true);
    add("Brokerage", "brokerage", "Brokerage (legal name)", x.brokerage, true);
    add("Brokerage", "brokerage_address", "Brokerage address", x.brokerage_address, true);
    add("Brokerage", "brokerage_phone", "Brokerage phone", x.brokerage_phone, true);
    add("Brokerage", "registrant", "Registrant (salesperson / broker)", x.registrant, true);
    add("Brokerage", "reco_number", "RECO registration number", x.reco, true);
    add("Terms", "term_start", "Agreement start date", deal.term_start, true);
    add("Terms", "term_end", "Agreement expiry date", deal.term_end, true);
    add("Terms", "holdover_days", "Holdover period (days)", deal.holdover_days, false);
    add("Terms", "property_type", "Property type sought", deal.property_type, true);
    add("Terms", "geographic_area", "Geographic area", deal.property_city || (client && client.areas) || "", true);
    add("Terms", "price_range", "Price range", deal.price ? agDealMoney(deal.price) : (client && client.budget) || "", false);
    add("Terms", "commission", "Commission (rate or amount, and who pays)", deal.commission, true);
  } else if (type === "listing") {
    add("Parties", "seller_names", "Seller(s), full legal names", names("seller"), true);
    add("Parties", "seller_contact", "Seller address, phone and email", contact("seller"), true);
    add("Property", "property_address", "Property address", addr, true);
    add("Property", "legal_description", "Legal description", deal.legal_description, true);
    add("Property", "pin", "PIN", deal.pin, false);
    add("Property", "mls", "MLS® number (once listed)", deal.property_mls, false);
    add("Terms", "list_price", "List price", agDealMoney(deal.price), true);
    add("Terms", "term_start", "Listing start date", deal.term_start, true);
    add("Terms", "term_end", "Listing expiry date", deal.term_end, true);
    add("Terms", "holdover_days", "Holdover period (days)", deal.holdover_days, false);
    add("Terms", "commission", "Commission (listing and co-operating)", deal.commission, true);
    add("Inclusions", "chattels_included", "Chattels included", lists.chattels, true);
    add("Inclusions", "fixtures_excluded", "Fixtures excluded", lists.exclusions, true);
    add("Inclusions", "rental_items", "Rental items", lists.rentals, true);
    add("Brokerage", "brokerage", "Brokerage (legal name)", x.brokerage, true);
    add("Brokerage", "brokerage_address", "Brokerage address", x.brokerage_address, true);
    add("Brokerage", "brokerage_phone", "Brokerage phone", x.brokerage_phone, true);
    add("Brokerage", "registrant", "Registrant (salesperson / broker)", x.registrant, true);
    add("Brokerage", "reco_number", "RECO registration number", x.reco, true);
    add("Professionals", "seller_lawyer", "Seller's lawyer", lawyer("seller"), false);
  } else {
    add("Parties", "parties", "Parties", (deal.parties || []).map(function(p) { return p.role.replace("_", " ") + ": " + p.legal_name; }).join("; "), true);
    add("Property", "property_address", "Property address", addr, true);
    add("Brokerage", "brokerage", "Brokerage (legal name)", x.brokerage, true);
    add("Brokerage", "registrant", "Registrant", x.registrant, true);
    add("Brokerage", "reco_number", "RECO registration number", x.reco, true);
  }
  return F;
}
/* The deal sheet: a document spec for b0_docs (no cover page), built from the field map and the checklist. */
function agDealSheetSpec(deal, type, fields, missing, user) {
  const title = AG_FORM_TYPES[type] || AG_FORM_TYPES.other;
  const sections = [], bySection = {};
  fields.forEach(function(f) { (bySection[f.section] = bySection[f.section] || []).push(f); });
  const kpis = [];
  if (deal.price) kpis.push({ label: deal.kind === "sell" ? "List price" : "Price", value: agDealMoney(deal.price) });
  if (deal.deposit_amount) kpis.push({ label: "Deposit", value: agDealMoney(deal.deposit_amount) });
  if (deal.irrevocable_at) kpis.push({ label: "Irrevocable", value: agDealWhenText(deal.irrevocable_at) });
  if (deal.completion_date) kpis.push({ label: "Completion", value: deal.completion_date });
  if (deal.term_end) kpis.push({ label: "Expires", value: deal.term_end });
  sections.push({ heading: "Deal at a glance", blocks: [{ type: "p", text: "Prepared for: " + title + ". Deal #" + deal.id + " · " + deal.kind + " · status " + agDealStatusLabel(deal.status) + (deal.client_name ? " · client " + deal.client_name : "") + "." }].concat(kpis.length ? [{ type: "kpis", items: kpis }] : []) });
  Object.keys(bySection).forEach(function(sec) {
    sections.push({ heading: sec, blocks: [{ type: "table", columns: ["Field", "Value"], rows: bySection[sec].map(function(f) { return [f.label + (f.required ? "" : " (optional)"), f.value || (f.required ? "MISSING" : "")]; }) }] });
  });
  if (deal.notes) sections.push({ heading: "Notes", blocks: [{ type: "p", text: deal.notes }] });
  sections.push({ heading: "Still needed before the form", blocks: [missing.length ? { type: "numbers", items: missing.map(function(f) { return f.label; }) } : { type: "p", text: "Nothing: every required field on the checklist has a value. You still review each one on the form." }] });
  sections.push({ heading: "About this sheet", blocks: [{ type: "note", text: "This deal sheet is a working summary prepared by NRG Agent for " + (user.name || user.email) + " to carry into the forms software. It is not a form, not an offer and not legal advice. " + AG_DEAL_GUARD }] });
  return agDocSpecClean({ title: "Deal sheet · " + agDealTitle(deal), subtitle: title, client: deal.client_name || "", cover: false, sections: sections }, "Deal sheet");
}
/* prefill_form: the field map + checklist for one form type, the deal sheet PDF, and an ag_forms row for Phase 2 to pick up. */
async function agPrefillForm(env, tenant, user, input) {
  const type = AG_FORM_TYPES[input.form_type] ? input.form_type : null;
  if (!type) return { error: "Which form? aps (Agreement of Purchase and Sale), bra (Buyer Representation Agreement) or listing (Listing Agreement)." };
  const client = input.client_name ? await agFindClient(env, user.id, input.client_name) : null;
  const m = await agDealMatch(env, user, input, client);
  let deal = m.deal;
  if (!deal && m.candidates.length) return { error: "More than one open deal matches; call prefill_form with the deal_id of the right one.", candidates: agDealCandidates(m.candidates) };
  if (!deal && client && !input.property_address) { const list = await agDealFind(env, user, { client_name: client.name }); deal = list[0] ? await agDealRow(env, user, list[0].id) : null; }
  if (!deal) return { error: "No deal found for that; save it first with save_deal (address and the client), then prefill." };
  const mainClient = client || (deal.client_id ? await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ? AND user_id = ?").bind(deal.client_id, user.id).first() : null);
  const fields = agFormFields(type, deal, user, tenant, mainClient);
  const missing = fields.filter(function(f) { return f.required && !f.value; });
  const map = {}; fields.forEach(function(f) { map[f.key] = f.value; });
  let doc = null, docError = null;
  if (input.deal_sheet !== false) {
    try {
      if (!(await agDocCapOk(env, user))) docError = "That's " + AG_DOC_PER_DAY + " documents today; the deal sheet waits until tomorrow.";
      else {
        const spec = agDealSheetSpec(deal, type, fields, missing, user);
        const bytes = await agDocBytes(env, tenant, user, spec, "pdf");
        doc = await agDocStore(env, tenant, user, { title: spec.title, kind: "deal", format: "pdf", client_id: deal.client_id || null, spec: spec, bytes: bytes });
      }
    } catch (e) { docError = agClip(String(e && e.message || e), 200); await agLog(env, user.id, "deal_sheet_error", docError); }
  }
  const now = agNow();
  const r = await env.DB.prepare("INSERT INTO ag_forms (tenant_id, user_id, deal_id, form_type, title, source, source_ref, field_map_json, filled_key, document_id, esign_provider, envelope_id, esign_status, sent_at, completed_at, signed_key, meta_json, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
    .bind(tenant.id, user.id, deal.id, type, AG_FORM_TYPES[type], "nrg", null, JSON.stringify(map), null, doc ? doc.id : null, null, null, "draft", null, null, null, JSON.stringify({ missing: missing.map(function(f) { return f.key; }), required: fields.filter(function(f) { return f.required; }).length }), now, now).run();
  await agLog(env, user.id, "form_prefilled", type + " deal #" + deal.id + " missing " + missing.length);
  return { ok: true, form_id: r.meta.last_row_id, form_type: type, form_title: AG_FORM_TYPES[type], deal: deal, client: mainClient, fields: fields, missing: missing, doc: doc, doc_error: docError };
}
async function agDealForms(env, user, dealId) {
  const rows = ((await env.DB.prepare("SELECT f.*, d.title AS doc_title FROM ag_forms f LEFT JOIN ag_documents d ON d.id = f.document_id WHERE f.deal_id = ? AND f.user_id = ? ORDER BY f.id DESC LIMIT 20").bind(dealId, user.id).all()).results) || [];
  return rows.map(function(f) { const meta = agDealJson(f.meta_json, {}) || {}; return { id: f.id, form_type: f.form_type, title: f.title, source: f.source, status: f.esign_status, status_label: agDealStatusLabel(f.esign_status), missing: (meta.missing || []).length, document_id: f.document_id || null, document_url: f.document_id ? "/api/documents/" + f.document_id + "/file" : null, document_download: f.document_id ? "/api/documents/" + f.document_id + "/file?dl=1" : null, sent_at: f.sent_at, completed_at: f.completed_at, created_at: f.created_at }; });
}
/* The one Next-step card (UX spec §5), Phase 1 states only */
function agDealNextStep(pub, counts) {
  const formName = pub.kind === "buy" ? "Agreement of Purchase and Sale" : pub.kind === "lease" ? "lease agreement" : "Listing Agreement";
  const prefillMsg = "Prefill the " + (pub.kind === "buy" ? "agreement of purchase and sale" : pub.kind === "lease" ? "agreement" : "listing agreement") + " for " + pub.title + " (deal " + pub.id + ")";
  if (pub.status === "closed") return { text: "Closed. Nothing left to do here.", actions: [] };
  if (pub.status === "dead") return { text: "Marked dead. Nothing is pending.", actions: [{ label: "Ask NRG Agent", action: "chat", message: "About the deal at " + pub.short + ": " }] };
  if (counts.missing.length) return { text: counts.missing.length + (counts.missing.length === 1 ? " fact" : " facts") + " missing before a form can be filled", actions: [{ label: "Fill in the rest", action: "fill" }, { label: "Ask in chat", action: "chat", message: "Ask me for the missing facts on " + pub.short + ", a few at a time" }] };
  return { text: "Ready to fill the " + formName, actions: [{ label: "Prepare the deal sheet", action: "chat", message: prefillMsg }, { label: "Ask in chat", action: "chat", message: "About the deal at " + pub.short + ": " }] };
}
/* Chat card payload (UX spec §8 item 6) */
function agDealCardPayload(deal, ctx, local, updated, extra) {
  const pub = agDealPublic(deal, ctx, local);
  return Object.assign({ type: "deal", deal: { id: pub.id, kind: pub.kind, kind_label: pub.kind_label, status: pub.status, status_label: pub.status_label, pill: pub.pill, address: pub.title, short: pub.short, mls: pub.mls, price: pub.price, price_label: pub.price_label, parties_label: pub.parties_label, parties_pill: pub.parties_pill, client: pub.client, client_id: pub.client_id, facts_total: pub.facts_total, facts_filled: pub.facts_filled, missing: pub.missing, next_line: pub.next_line }, updated: !!updated }, extra || {});
}

/* ---------- chat tools ---------- */
const AG_DEAL_TOOLS = [
  { name: "save_deal", description: "Record or update a transaction (a deal) as the agent dictates it: the property, who the parties are, price, deposit, HST, irrevocable and completion dates, conditions, chattels and exclusions, listing or representation term, and its status. An existing deal is matched by deal_id or by the exact address; when several could be meant the tool returns candidates and you call it again with the deal_id. Only the fields given change. Save the client first with save_client when they are new. Never ask for ids. You prepare records; you never sign and never send an offer.", input_schema: { type: "object", properties: {
    deal_id: { type: "integer", description: "when updating a deal you already found" }, client_name: { type: "string", description: "the agent's client on this deal (buyer when they represent the buyer, seller when they list); a different client at the same address makes a NEW competing deal" }, kind: { type: "string", description: "buy (agent represents the buyer), sell (agent lists), lease" }, status: { type: "string", description: "draft, offer, conditional, firm, closed or dead" }, reassign: { type: "boolean", description: "true only when the agent explicitly moves an existing deal to another client or changes its kind; otherwise such an update is refused" },
    property_address: { type: "string", description: "street address; put the city in property_city" }, property_city: { type: "string" }, mls: { type: "string", description: "MLS® number" }, legal_description: { type: "string" }, pin: { type: "string" }, property_type: { type: "string", description: "detached, semi, townhouse, condo, land…" },
    price: { type: "number", description: "purchase or list price in CAD" }, deposit_amount: { type: "number" }, deposit_when: { type: "string", description: "herewith, upon acceptance, or as described" }, deposit_holder: { type: "string", description: "who holds the deposit in trust (usually the listing brokerage)" }, hst: { type: "string", description: "included or in addition; never assume, ask" },
    irrevocable_at: { type: "string", description: "YYYY-MM-DD HH:MM Toronto time the offer is irrevocable until" }, irrevocable_by: { type: "string", description: "buyer or seller" }, completion_date: { type: "string", description: "YYYY-MM-DD" }, requisition_date: { type: "string", description: "YYYY-MM-DD" }, possession_date: { type: "string", description: "YYYY-MM-DD when different from completion" },
    chattels: { type: "array", items: { type: "string" }, description: "chattels included; ['none'] when there are none" }, exclusions: { type: "array", items: { type: "string" }, description: "fixtures excluded; ['none'] when there are none" }, rentals: { type: "array", items: { type: "string" }, description: "rental items such as a hot water tank; ['none'] when there are none" },
    conditions: { type: "array", items: { type: "object", properties: { type: { type: "string", description: "financing, inspection, status certificate, lawyer review, sale of buyer's property, insurance, other" }, deadline: { type: "string", description: "YYYY-MM-DD" }, notes: { type: "string", description: "the agent's own wording" } }, required: ["type"], additionalProperties: false } },
    commission: { type: "string", description: "rate or amount and who pays, e.g. 2.5% + HST to the co-operating brokerage" }, term_start: { type: "string", description: "YYYY-MM-DD; listing or representation agreement start" }, term_end: { type: "string", description: "YYYY-MM-DD; expiry" }, holdover_days: { type: "number" },
    parties: { type: "array", description: "everyone on the deal; the agent's client and co-client are added on their own", items: { type: "object", properties: { role: { type: "string", description: "buyer, co_buyer, seller, co_seller, lawyer, lender, other_agent, other" }, name: { type: "string", description: "full legal name, exactly as given" }, client_name: { type: "string", description: "when the party is one of the agent's clients" }, email: { type: "string" }, phone: { type: "string" }, address: { type: "string" }, firm: { type: "string", description: "law firm, lender or brokerage" }, for_side: { type: "string", description: "lawyer only: buyer or seller" } }, additionalProperties: false } },
    notes: { type: "string" } }, additionalProperties: false } },
  { name: "find_deals", description: "The agent's deals (transactions), by client, address, MLS® number, a party's name or status. Empty lists the most recent. Use it before save_deal when you are not sure a deal exists, and to get a deal_id.", input_schema: { type: "object", properties: { query: { type: "string", description: "address, MLS® number, a party's name or a status" }, client_name: { type: "string" }, status: { type: "string", description: "draft, offer, conditional, firm, closed or dead" } }, additionalProperties: false } },
  { name: "prefill_form", description: "Map a saved deal onto one transaction form: aps (OREA Agreement of Purchase and Sale), bra (Buyer Representation Agreement) or listing (Listing Agreement). Returns every field with its value, a MISSING list, and a branded deal sheet PDF (card with Open/Download) the agent carries into their forms software. Ask for missing facts in groups of 2 to 3 related items, the blocking group first; never one at a time and never all at once. This prepares only: nothing is filled into a real form, sent or signed, and sending for signature is not available yet.", input_schema: { type: "object", properties: { form_type: { type: "string", description: "aps, bra or listing" }, deal_id: { type: "integer" }, property_address: { type: "string", description: "when you have no deal id" }, client_name: { type: "string" }, deal_sheet: { type: "boolean", description: "false to skip the PDF and return only the checklist" } }, required: ["form_type"], additionalProperties: false } }
];
/* Runs one of the deal tools; returns undefined for any other tool name so agRunTool falls through. */
async function agDealsTool(env, user, name, input, cards) {
  if (name !== "save_deal" && name !== "find_deals" && name !== "prefill_form") return undefined;
  const tenant = user._tenant || await agTenantFor(env, user), ctx = agDealCtx(user, tenant), local = agLocalParts();
  if (name === "save_deal") {
    const r = await agDealSave(env, tenant, user, input || {});
    if (r.error) return r;
    const card = agDealCardPayload(r.deal, ctx, local, !r.created);
    cards.push(card);
    const facts = agDealFacts(r.deal, ctx, r.client), groups = agDealAskGroups(facts);
    return { ok: true, deal_id: card.deal.id, created: r.created, status: card.deal.status, parties: r.deal.parties.length, facts_total: card.deal.facts_total, facts_filled: card.deal.facts_filled, missing: card.deal.missing, ask_next: groups[0] || [], next_line: card.deal.next_line, ignored_dates: r.ignored_dates.length ? r.ignored_dates : undefined, competing_deals_at_address: r.competing || undefined,
      reply_rule: "The deal is on screen as a card with its counts. Reply in one or two short sentences: what you saved (the address and for whom) and how many facts are still missing before a form can be filled; never list every field. If you ask for facts, ask only for ask_next (2 to 3 related items in one question), or tell them to tap Fill in the rest." };
  }
  if (name === "find_deals") {
    const rows = agDealSort(await agDealFind(env, user, input || {}), local);
    const deals = rows.map(function(d) { return agDealPublic(d, ctx, local); });
    cards.push({ type: "deals", title: input && input.client_name ? "Deals · " + agClip(input.client_name, 40) : input && input.query ? "Deals · " + agClip(input.query, 40) : "Your deals", deals: deals.slice(0, 10) });
    return { count: deals.length, deals: deals.slice(0, 10).map(function(d) { return { deal_id: d.id, title: d.title, kind: d.kind, status: d.status, client: d.client, price: d.price, next: d.next_line, facts_filled: d.facts_filled, facts_total: d.facts_total, parties: d.parties.map(function(p) { return p.role + ": " + p.name; }) }; }), reply_rule: "The deals are on screen as a card. Reply in one short sentence." };
  }
  const r = await agPrefillForm(env, tenant, user, input || {});
  if (r.error) return r;
  const facts = agDealFacts(r.deal, ctx, r.client), groups = agDealAskGroups(facts);
  const card = agDealCardPayload(r.deal, ctx, local, true, { form_id: r.form_id, form_type: r.form_type, form_title: r.form_title, doc: r.doc, doc_error: r.doc_error, form_missing: r.missing.map(function(f) { return f.label; }), fields: r.fields.length });
  cards.push(card);
  return { ok: true, form_id: r.form_id, form_type: r.form_type, form_title: r.form_title, deal_id: card.deal.id, fields: r.fields.map(function(f) { return { key: f.key, label: f.label, value: f.value || null, required: f.required }; }), missing: r.missing.map(function(f) { return f.label; }), ask_next: groups[0] || [], document_id: r.doc ? r.doc.id : null, doc_error: r.doc_error,
    reply_rule: "The checklist and deal sheet are on screen as a card. Say in one short sentence that the sheet is ready and how many lines are still blank, then ask for ask_next only (2 to 3 related items in one question) or point to Fill in the rest. Never say the form was filled, sent or signed: it was not. You never sign and never send an offer; sending for signature is not available yet." };
}
/* GET /api/deals (?filter=active|waiting|closed|all, ?q=, ?status=, ?client_id=), GET /api/deals/<id>, POST /api/deals/<id>/facts, POST /api/deals/<id>/status */
async function agDealsApi(request, env, user, path, url) {
  const tenant = user._tenant || await agTenantFor(env, user), ctx = agDealCtx(user, tenant), local = agLocalParts();
  if (path === "/api/deals" && request.method === "GET") {
    const cid = parseInt(url.searchParams.get("client_id") || "0", 10) || null, filter = url.searchParams.get("filter") || "all";
    let rows = cid ? await agDealsForClient(env, user, cid) : await agDealFind(env, user, { query: url.searchParams.get("q") || "", status: url.searchParams.get("status") || "" });
    for (let i = 0; i < rows.length; i++) rows[i].forms = await agDealForms(env, user, rows[i].id);
    const isClosed = function(d) { return d.status === "closed" || d.status === "dead"; }, isWaiting = function(d) { return d.forms.some(function(f) { return f.status === "sent" || f.status === "viewed"; }); };
    const counts = { active: rows.filter(function(d) { return !isClosed(d); }).length, waiting: rows.filter(isWaiting).length, closed: rows.filter(isClosed).length, all: rows.length };
    if (filter === "active") rows = rows.filter(function(d) { return !isClosed(d); });
    else if (filter === "closed") rows = rows.filter(isClosed);
    else if (filter === "waiting") rows = rows.filter(isWaiting);
    const deals = agDealSort(rows, local).map(function(d) { return agDealPublic(d, ctx, local); });
    return agJson({ ok: true, deals: deals, filter: filter, counts: counts, statuses: AG_DEAL_STATUSES, form_types: AG_FORM_TYPES, guard: AG_DEAL_GUARD });
  }
  const m = path.match(/^\/api\/deals\/(\d+)(?:\/(facts|status))?$/);
  if (!m) return agJson({ ok: false, error: "Not found." }, 404);
  let d = await agDealRow(env, user, parseInt(m[1], 10));
  if (!d) return agJson({ ok: false, error: "This deal isn't here any more." }, 404);
  if (m[2] === "facts" && request.method === "POST") {
    let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
    const facts = b && b.facts && typeof b.facts === "object" ? b.facts : b;
    try { d = await agDealApplyFacts(env, tenant, user, d, facts); } catch (e) { return agJson({ ok: false, error: "Couldn't save: " + agClip(String(e && e.message || e), 160) + ". Your entries are still here." }, 400); }
    const c = agDealCounts(agDealFacts(d, agDealCtx(user, tenant), null));
    return agJson({ ok: true, deal_id: d.id, facts_total: c.facts_total, facts_filled: c.facts_filled, missing: c.missing, missing_keys: c.missing_keys, ignored_keys: d.ignored_keys || [] });
  }
  if (m[2] === "status" && request.method === "POST") {
    let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
    if (AG_DEAL_STATUSES.indexOf(b.status) < 0) return agJson({ ok: false, error: "Status must be one of " + AG_DEAL_STATUSES.join(", ") + "." }, 400);
    await agDealUpdate(env, d.id, { status: b.status });
    d = await agDealRow(env, user, d.id); await agDealSyncTasks(env, user, d);
    await agLog(env, user.id, "deal_status", "#" + d.id + " " + b.status);
    return agJson({ ok: true, deal_id: d.id, status: d.status, status_label: agDealStatusLabel(d.status), pill: agDealPill(d.status) });
  }
  if (m[2] || request.method !== "GET") return agJson({ ok: false, error: "Not found." }, 404);
  d.forms = await agDealForms(env, user, d.id);
  const client = d.client_id ? await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ? AND user_id = ?").bind(d.client_id, user.id).first() : null;
  const pub = agDealPublic(d, ctx, local), facts = agDealFacts(d, ctx, client), counts = agDealCounts(facts);
  const groups = AG_DEAL_GROUPS.map(function(g) { return { group: g, facts: facts.filter(function(f) { return f.group === g; }).map(function(f) { return { key: f.key, group: f.group, label: f.label, value: f.value, display: f.display || f.value, source: f.source || "you", missing: f.required && !f.value, required: f.required, type: f.type, options: f.options || null, note: f.note || null, profile: !!f.profile }; }) }; }).filter(function(g) { return g.facts.length; });
  const docs = [];
  for (let i = 0; i < d.forms.length; i++) { if (d.forms[i].document_id) { const doc = await agDocRow(env, user, d.forms[i].document_id); if (doc) docs.push(doc); } }
  const notes = client ? (((await env.DB.prepare("SELECT text, created_at FROM ag_notes WHERE user_id = ? AND client_id = ? ORDER BY id DESC LIMIT 10").bind(user.id, client.id).all()).results) || []) : [];
  return agJson({ ok: true, deal: pub, facts: groups, counts: counts, ask_groups: agDealAskGroups(facts), tasks: await agDealTasks(env, user, d.id), documents: docs, notes: notes, next: agDealNextStep(pub, counts), guard: AG_DEAL_GUARD });
}
