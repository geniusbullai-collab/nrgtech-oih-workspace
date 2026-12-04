#!/usr/bin/env python3
"""Generates nrg-ai/src/offer_2027.json (the canonical NRGTech offer) from the agreed proposal sources
(NRGTech-Offer-Proposal/_source: pricing.py data + build.py descriptions). Re-run if the proposal changes."""
import ast, json, math, os, runpy, io, contextlib
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(os.path.dirname(ROOT), "NRGTech-Offer-Proposal", "_source")
with contextlib.redirect_stdout(io.StringIO()):
    P = runpy.run_path(os.path.join(SRC, "pricing.py"))
tree = ast.parse(open(os.path.join(SRC, "build.py"), encoding="utf-8").read())
lit = {}
for node in ast.walk(tree):
    if isinstance(node, ast.Assign) and len(node.targets) == 1 and isinstance(node.targets[0], ast.Name) and node.targets[0].id in ("INC", "BUNDLE_DESC", "SEG_DESC"):
        lit[node.targets[0].id] = ast.literal_eval(node.value)
S, AGENT, SEAT, MULT, B, TEAMB, MLS = P["S"], P["AGENT"], P["SEAT"], P["MULT"], P["B"], P["TEAMB"], P["MLS"]
def annual(x): return math.floor(x * 10)
CAT_KEY = {"Website Design & Development": "website", "MLS/IDX/DDF & Data Integrations": "mls", "CRM Build & Automation": "crm",
           "SEO, GEO & Technical Optimization": "seo", "Content & Marketing": "content", "Digital Advertising": "ads",
           "Branding & Creative": "branding", "AI Tools for Real Estate": "ai_tools", "Compliance & Data Handling": "compliance",
           "Analytics & Reporting": "analytics", "Ongoing Support & Maintenance": "support"}
# Display names shown to clients and NRG AI; CAT_KEY (and categoryKey) stay keyed on the proposal source names. 2026-11-25: no CREA DDF feed.
CAT_LABEL = {"MLS/IDX/DDF & Data Integrations": "MLS/IDX & Data Integrations"}
MIN12 = {"website", "branding", "crm"}
services = []
for sid, (cat, name, price) in S.items():
    services.append({"id": sid, "category": CAT_LABEL.get(cat, cat), "categoryKey": CAT_KEY[cat], "name": name, "monthly": price, "annual": annual(price),
                     "includes": lit["INC"][sid], "minimumMonths": 12 if CAT_KEY[cat] in MIN12 else 0,
                     "includedWithAgent": False, "includedWithWebsiteOrCrm": sid == "comp", "perUnit": sid == "boost"})
packages = {"solo": [], "team": [], "brokerage": []}
for name, b in B.items():
    tag, desc, items = lit["BUNDLE_DESC"][name]
    packages["solo"].append({"id": "solo-" + name.lower(), "segment": "solo", "name": name, "displayName": name, "monthly": b["price"], "annual": annual(b["price"]),
                             "agent": b["agent"], "usesMls": bool(b["agent"]) or "idx" in b["items"], "services": b["items"], "tagline": tag, "description": desc, "highlights": items})
for seg in ("team", "brokerage"):
    for name, (price, agent, items) in TEAMB[seg].items():
        tag, desc, hl = lit["SEG_DESC"][seg][name]
        packages[seg].append({"id": seg + "-" + name.lower(), "segment": seg, "name": name, "displayName": seg.capitalize() + " " + name, "monthly": price,
                              "annual": annual(price), "agent": agent, "usesMls": bool(agent) or "idx" in items, "services": items, "tagline": tag, "description": desc, "highlights": hl})
offer = {
  "version": "2026-11-09", "currency": "CAD", "annualMonthsCharged": 10,
  "segments": {
    "solo": {"label": "Solo agent", "seatsIncluded": 1, "extraSeat": None, "maxAgents": 1},
    "team": {"label": "Team", "seatsIncluded": 5, "extraSeat": SEAT["team"], "maxAgents": 15},
    "brokerage": {"label": "Brokerage", "seatsIncluded": 15, "extraSeat": SEAT["brokerage"], "maxAgents": 50}},
  "agent": {seg: {"monthly": AGENT[seg], "annual": annual(AGENT[seg])} for seg in AGENT},
  "agentTiers": [
    {"id": "solo-assist", "segment": "solo", "name": "NRG Agent Assist", "monthly": AGENT["solo"], "annual": annual(AGENT["solo"]), "mls": False,
     "summary": "The real estate PA without MLS data: lead replies, follow-ups, morning brief, CRM, calendar, email and text drafting."},
    {"id": "solo-pro", "segment": "solo", "name": "NRG Agent Pro", "monthly": AGENT["solo"], "annual": annual(AGENT["solo"]), "mls": True,
     "summary": "Everything in Assist plus live MLS search, sold data where your board's feed provides it, valuations with CMA reports and listing alerts, through the agent's own MLS data connection."},
    {"id": "team", "segment": "team", "name": "NRG Agent Team", "monthly": AGENT["team"], "annual": annual(AGENT["team"]), "mls": True,
     "summary": "Pro for 5 seats on one account, with lead routing, a team Today with leaderboard, goals and GCI, and shared team facts."},
    {"id": "brokerage", "segment": "brokerage", "name": "NRG Agent Brokerage", "monthly": AGENT["brokerage"], "annual": annual(AGENT["brokerage"]), "mls": True,
     "summary": "Pro for 15 seats on one account, with teams and team leads, an Office Today with the compliance review queue, an audit log, office report and routing by team."}],
  "serviceMultiplier": MULT,
  "mlsData": {"provider": "SimplyRETS", "monthly": MLS, "billedMonthsPerYear": 12, "onePerAccount": True,
              "requiredFor": ["agent", "idx"], "note": "Each client's own SimplyRETS feed (board IDX/VOW approval needed), shared by the AI Agent and the website. Billed every month; the annual discount does not apply."},
  "services": services, "packages": packages,
  "terms": {"setupFees": 0, "minimumMonthsOnMonthlyBilling": {"website": 12, "branding": 12, "crm": 12}, "agentAndMarketing": "month to month",
            "trialDays": 14, "trialNeedsCard": False, "foundingMembers": {"seats": 20, "segment": "solo", "lockedPrice": AGENT["solo"]},
            "ownership": "Domain, content, contacts and photos always belong to the client; site software licensed while subscribed; full copy available after 24 months.",
            "voice": "Not included in this version; planned as a later add-on."},
  "passThrough": ["Domain registration", "SMS and calls", "Ad spend", "Third-party software the client keeps"],
  "product": {"name": "NRG Agent", "domain": "nrgtech.ca/nrg-agent", "tagline": "Your real estate PA, in your pocket.", "look": "NRGTech brand on a light background (booth slide 2026-10-22: bg #f6f7f9, teal #4fa7b8 / ink #1f7d90, indigo #6b79d6, text #13131a, Inter + IBM Plex Mono)"},
  "tagline": "Real Estate's Digital Foundation. Makers of NRG Agent.",
}
out = os.path.join(ROOT, "src", "offer_2027.json")
json.dump(offer, open(out, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
print("wrote", out, "| services", len(services), "| packages", {k: len(v) for k, v in packages.items()})
