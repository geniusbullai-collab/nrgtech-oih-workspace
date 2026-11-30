#!/usr/bin/env python3
"""Track A1: embed the 2027 offer catalog (from src/offer_2027.json) + pure quote helpers + admin JSON route.
Re-runnable: the catalog block between markers is replaced on every run; helpers/route are added once."""
import os, sys, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
offer = json.load(open(os.path.join(ROOT, "src", "offer_2027.json"), encoding="utf-8"))
START, END = "/* OFFER_2027_START */", "/* OFFER_2027_END */"
block = START + "\nconst OFFER_2027 = " + json.dumps(offer, ensure_ascii=False).replace("</", "<\\/") + ";\n" + END
if START in src:
    src = src[:src.index(START)] + block + src[src.index(END) + len(END):]
    print("catalog block refreshed")
else:
    anchor = "const PRICING_CATALOG = {"
    assert src.count(anchor) == 1
    helpers = r'''
/* Pure helpers for the 2027 offer. Prices in CAD per month; annual = 10 months charged. */
function offerAnnual(monthly) { return Math.floor(Number(monthly) * OFFER_2027.annualMonthsCharged + 1e-9); }
function offerMoney(x) { const n = Number(x) || 0; return "$" + (Math.abs(n - Math.round(n)) > 0.001 ? n.toFixed(2) : Math.round(n).toLocaleString("en-CA")); }
function offerService(id) { return OFFER_2027.services.filter(function(s) { return s.id === id; })[0] || null; }
function offerPackage(id) {
  const segs = Object.keys(OFFER_2027.packages);
  for (let i = 0; i < segs.length; i++) { const p = OFFER_2027.packages[segs[i]].filter(function(x) { return x.id === id; })[0]; if (p) return p; }
  return null;
}
function offerSegment(seg) { return OFFER_2027.segments[seg] ? seg : "solo"; }
function offerServicePrice(id, seg) { const s = offerService(id); return s ? Math.round(s.monthly * (OFFER_2027.serviceMultiplier[offerSegment(seg)] || 1) * 100) / 100 : null; }
/* opts: { segment, packageId, agent (bool, agent without a package), serviceIds: [], extraSeats, billing: "monthly"|"annual" } */
function offerQuote(opts) {
  opts = opts || {};
  const seg = offerSegment(opts.segment);
  const segInfo = OFFER_2027.segments[seg];
  const pkg = opts.packageId ? offerPackage(opts.packageId) : null;
  if (opts.packageId && (!pkg || pkg.segment !== seg)) return { ok: false, error: "Unknown package for this segment: " + opts.packageId };
  const lines = [], notes = [];
  const hasAgent = pkg ? !!pkg.agent : !!opts.agent;
  const covered = {};
  if (pkg) {
    lines.push({ kind: "package", id: pkg.id, name: pkg.displayName, monthly: pkg.monthly });
    pkg.services.forEach(function(id) { covered[id] = true; });
  } else if (hasAgent) {
    const tier = OFFER_2027.agentTiers.filter(function(t) { return t.segment === seg && (seg !== "solo" || t.id === (opts.agentTier === "assist" ? "solo-assist" : "solo-pro")); })[0];
    lines.push({ kind: "agent", id: tier ? tier.id : "agent-" + seg, name: tier ? tier.name : "NRG Agent", monthly: tier ? tier.monthly : OFFER_2027.agent[seg].monthly, mls: tier ? tier.mls : true });
  }
  let minimum = 0;
  if (pkg) pkg.services.forEach(function(id) { const s = offerService(id); if (s && s.minimumMonths > minimum) minimum = s.minimumMonths; });
  const hasWebOrCrm = Object.keys(covered).some(function(id) { const s = offerService(id); return s && (s.categoryKey === "website" || s.categoryKey === "crm"); });
  (Array.isArray(opts.serviceIds) ? opts.serviceIds : []).forEach(function(id) {
    const s = offerService(id);
    if (!s) { notes.push("Unknown service ignored: " + id); return; }
    if (covered[id]) { notes.push(s.name + " is already in the package."); return; }
    if (s.includedWithAgent && hasAgent) { notes.push(s.name + " is included with NRG Agent."); covered[id] = true; return; }
    covered[id] = true;
    lines.push({ kind: "service", id: s.id, name: s.name, monthly: offerServicePrice(id, seg) });
    if (s.minimumMonths > minimum) minimum = s.minimumMonths;
  });
  const anyWebOrCrm = hasWebOrCrm || lines.some(function(l) { const s = l.kind === "service" && offerService(l.id); return s && (s.categoryKey === "website" || s.categoryKey === "crm"); });
  lines.forEach(function(l) { if (l.id === "comp" && anyWebOrCrm) { l.monthly = 0; notes.push("Compliance Pack is free with a website or CRM plan."); } });
  let extra = Math.max(0, parseInt(opts.extraSeats, 10) || 0);
  if (extra && (!hasAgent || !segInfo.extraSeat)) { notes.push("Extra seats apply only to team and brokerage plans that include NRG Agent."); extra = 0; }
  if (extra && segInfo.seatsIncluded + extra > segInfo.maxAgents) { notes.push(seg === "team" ? "Teams above 15 agents move to the brokerage plan." : "Above " + segInfo.maxAgents + " agents needs a custom quote."); extra = segInfo.maxAgents - segInfo.seatsIncluded; }
  if (extra) lines.push({ kind: "seats", id: "seat-" + seg, name: extra + " extra seat" + (extra === 1 ? "" : "s"), monthly: Math.round(extra * segInfo.extraSeat * 100) / 100 });
  const agentLine = lines.filter(function(l) { return l.kind === "agent"; })[0];
  const needsMls = (hasAgent && !(agentLine && agentLine.mls === false)) || !!covered.idx;
  if (needsMls) lines.push({ kind: "mls", id: "mls-" + seg, name: "MLS® data connection (" + OFFER_2027.mlsData.provider + ")", monthly: OFFER_2027.mlsData.monthly[seg], annualMonths: OFFER_2027.mlsData.billedMonthsPerYear });
  const monthlyTotal = Math.round(lines.reduce(function(a, l) { return a + l.monthly; }, 0) * 100) / 100;
  const billing = opts.billing === "annual" ? "annual" : "monthly";
  const annualTotal = lines.reduce(function(a, l) { return a + (l.kind === "mls" ? Math.round(l.monthly * l.annualMonths) : offerAnnual(l.monthly)); }, 0);
  return { ok: true, segment: seg, billing: billing, lines: lines, monthlyTotal: monthlyTotal, annualTotal: annualTotal,
    dueEachPeriod: billing === "annual" ? annualTotal : monthlyTotal, minimumMonths: billing === "annual" ? 12 : minimum,
    seats: hasAgent ? segInfo.seatsIncluded + extra : 0, notes: notes, version: OFFER_2027.version };
}
/* Compact plain-text version of the offer for NRG AI prompts (Track A3). */
function offerPromptText(seg) {
  const segs = seg ? [offerSegment(seg)] : ["solo", "team", "brokerage"];
  const out = ["NRGTECH OFFER " + OFFER_2027.version + " (CAD per month; annual = 10 months charged, i.e. 2 months free; no setup fees):",
    "MLS(R) DATA CONNECTION: every plan with listings (NRG Agent, Listing Search, and every package from Presence up) includes the client's own SimplyRETS feed at " + offerMoney(OFFER_2027.mlsData.monthly.solo) + "/mo for solo and team, " + offerMoney(OFFER_2027.mlsData.monthly.brokerage) + "/mo for brokerages, one per account, billed all 12 months (the annual discount does not apply to it). Always quote the total including it.",
    "NRG AGENT TIERS: " + OFFER_2027.agentTiers.map(function(t) { const f = t.mls ? OFFER_2027.mlsData.monthly[t.segment] : 0; return t.name + " " + offerMoney(t.monthly + f) + "/mo total" + (f ? " (" + offerMoney(t.monthly) + " + " + offerMoney(f) + " MLS data)" : " (no MLS data)") + ": " + t.summary; }).join(" | "),
    "NRG Agent (NRGTech's AI assistant app for agents): solo " + offerMoney(OFFER_2027.agent.solo.monthly) + ", team " + offerMoney(OFFER_2027.agent.team.monthly) + " incl. 5 seats (+" + offerMoney(OFFER_2027.segments.team.extraSeat) + "/extra seat, max 15 agents), brokerage " + offerMoney(OFFER_2027.agent.brokerage.monthly) + " incl. 15 seats + broker console (+" + offerMoney(OFFER_2027.segments.brokerage.extraSeat) + "/extra seat, up to 50 agents; larger = custom quote). No voice conversation in this version."];
  segs.forEach(function(s) {
    out.push("");
    out.push(OFFER_2027.segments[s].label.toUpperCase() + " PACKAGES:");
    OFFER_2027.packages[s].forEach(function(p) { const f = p.usesMls ? OFFER_2027.mlsData.monthly[s] : 0; out.push("- " + p.displayName + " [" + p.id + "] " + offerMoney(p.monthly + f) + "/mo total" + (f ? " (" + offerMoney(p.monthly) + " + " + offerMoney(f) + " MLS data)" : "") + ", or " + offerMoney(p.annual + Math.round(f * 12)) + "/yr: " + p.tagline + ". Includes: " + p.highlights.join("; ") + "."); });
  });
  out.push("");
  out.push("SERVICES (solo price/mo; team 2x, brokerage 4x):");
  OFFER_2027.services.forEach(function(sv) { out.push("- " + sv.name + " [" + sv.id + "] " + offerMoney(sv.monthly) + ": " + sv.includes + (sv.includedWithAgent ? " (included with the AI Agent)" : "") + (sv.includedWithWebsiteOrCrm ? " (free with any website or CRM plan)" : "")); });
  out.push("");
  out.push("TERMS: 12-month minimum on monthly website, branding and CRM plans (annual already meets it); AI Agent and marketing month to month; 14-day free trial of the AI Agent, no card; founding-member offer: the first 20 solo agents lock $49.99/mo for as long as they stay subscribed. Pass-through at cost: " + OFFER_2027.passThrough.join(", ") + ".");
  return out.join("\n");
}

'''
    src = src.replace(anchor, block + "\n" + helpers + anchor, 1)
    # admin-only JSON route for verification (public pricing comes with A2)
    route_anchor = '      if (path === "/admin/nrg-ai" || path === "/admin/nrg-ai/") {'
    assert src.count(route_anchor) == 1
    src = src.replace(route_anchor, '''      if (path === "/api/admin/offer" && request.method === "GET") {
        const u = new URL(request.url);
        const body = u.searchParams.get("quote") ? offerQuote(JSON.parse(u.searchParams.get("quote"))) : { offer: OFFER_2027, prompt: offerPromptText() };
        return new Response(JSON.stringify(body), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
      }
''' + route_anchor, 1)
    print("catalog + helpers + admin route added")
open(W, "w", encoding="utf-8").write(src)
