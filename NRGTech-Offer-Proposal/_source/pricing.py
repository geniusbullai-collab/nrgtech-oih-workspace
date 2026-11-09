import json, math
# ---- standalone services, SOLO monthly CAD (annual = 10x, i.e. 2 months free) ----
S = {
 "web_start": ("Website Design & Development","Website Starter",19.99),
 "web_pro":   ("Website Design & Development","Website Pro",49.99),
 "idx":       ("MLS/IDX/DDF & Data Integrations","Listing Search (MLS® on your site)",29.99),
 "integ":     ("MLS/IDX/DDF & Data Integrations","Extra integration (e-sign, booking, payments, custom API)",14.99),
 "crm":       ("CRM Build & Automation","NRGTech CRM",29.99),
 "auto":      ("CRM Build & Automation","Automation (nurture, alerts, sequences)",19.99),
 "lseo":      ("SEO, GEO & Technical Optimization","Local SEO + Google Business Profile",39.99),
 "geo":       ("SEO, GEO & Technical Optimization","GEO: AI-answer visibility",29.99),
 "blog":      ("Content & Marketing","Blog, 4 posts/month",49.99),
 "social12":  ("Content & Marketing","Social, 12 posts/month, 2 platforms",59.99),
 "social20":  ("Content & Marketing","Social, 20 posts/month, 3 platforms",99.99),
 "news":      ("Content & Marketing","Email newsletter, monthly",24.99),
 "market":    ("Content & Marketing","Market reports + listing updates",19.99),
 "reels":     ("Content & Marketing","Reels pack, 4 short videos/month",79.99),
 "ads1":      ("Digital Advertising","Ads management, 1 platform (Google or Meta)",89.99),
 "ads2":      ("Digital Advertising","Second ad platform",59.99),
 "boost":     ("Digital Advertising","Listing Boost, per listing per month",14.99),
 "brand":     ("Branding & Creative","Brand Kit",19.99),
 "studio":    ("Branding & Creative","Creative Studio, 6 design requests/month",39.99),
 "concierge": ("AI Tools for Real Estate","Website AI chat concierge",19.99),
 "homeval":   ("AI Tools for Real Estate","Instant Home Evaluation on your site",24.99),
 "aidraft":   ("AI Tools for Real Estate","AI content drafting tool",9.99),
 "comp":      ("Compliance & Data Handling","Compliance Pack (CASL, PIPEDA, policies)",9.99),
 "audit":     ("Compliance & Data Handling","Compliance audit + fix for existing systems",24.99),
 "dash":      ("Analytics & Reporting","Performance dashboard + monthly report",19.99),
 "care":      ("Ongoing Support & Maintenance","Care Plan",14.99),
 "prio":      ("Ongoing Support & Maintenance","Priority Support",29.99),
}
AGENT = {"solo": 49.99, "team": 179.00, "brokerage": 499.00}
SEAT = {"team": 24.99, "brokerage": 19.99}
MULT = {"solo": 1, "team": 2, "brokerage": 4}
# MLS(R) data connection via SimplyRETS, one feed per client account, built into the monthly price.
# Basic US$49/mo (solo, team), Premium US$99/mo (brokerage), plus US$99 one-time connection recovered over 12 months, at US$1 = CA$1.37.
FX = 1.37
SR = {"solo": (49, 99), "team": (49, 99), "brokerage": (99, 99)}
MLS = {"solo": 79.0, "team": 79.0, "brokerage": 149.0}   # CA$ per month; billed 12x a year (no annual discount: it is a third-party cost)
def mls_cost(seg):
    mo, once = SR[seg]; return round(mo * FX + once * FX / 12, 2)
def uses_mls(agent, items): return bool(agent) or ("idx" in items)
B = {
 "Launch":     {"agent": False, "items": ["web_pro","comp"], "price": 49.99},   # 2026-11-09: Website Pro instead of Website Starter
 "Presence":   {"agent": False, "items": ["web_pro","idx","comp","care"], "price": 50.00},   # 2026-11-09: $129 shown incl. the $79 MLS data connection (was $79 -> $158)
 "Essentials": {"agent": True,  "items": ["web_pro","idx","crm","comp","care"], "price": 99.00},
 "Growth":     {"agent": True,  "items": ["web_pro","idx","crm","comp","care","auto","lseo","geo","blog","social12","market","dash"], "price": 249.00},
 "Complete":   {"agent": True,  "items": ["web_pro","idx","crm","comp","prio","auto","lseo","geo","blog","social20","market","dash","ads1","brand","news"], "price": 499.00},
}
TEAMB = {
 "team": {"Launch": (49.99, False, ["web_start","comp"]), "Presence": (149, False, ["web_pro","idx","comp","care"]),
          "Essentials": (299, True, ["web_pro","idx","crm","comp","care"]),
          "Growth": (599, True, ["web_pro","idx","crm","comp","care","auto","lseo","geo","blog","social12","market","dash"]),
          "Complete": (999, True, ["web_pro","idx","crm","comp","prio","auto","lseo","geo","blog","social20","market","dash","ads1","brand","news"])},
 "brokerage": {"Launch": (99, False, ["web_start","comp"]), "Presence": (349, False, ["web_pro","idx","comp","care"]),
          "Essentials": (799, True, ["web_pro","idx","crm","comp","care"]),
          "Growth": (1599, True, ["web_pro","idx","crm","comp","care","auto","lseo","geo","blog","social12","market","dash"]),
          "Complete": (2499, True, ["web_pro","idx","crm","comp","prio","auto","lseo","geo","blog","social20","market","dash","ads1","ads2","brand","news"])},
}
def alacarte(b, seg="solo"):
    if seg == "solo": agent, items = B[b]["agent"], B[b]["items"]
    else: _, agent, items = TEAMB[seg][b]
    return round((AGENT[seg] if agent else 0) + sum(S[i][2] for i in items) * MULT[seg], 2)
out = {"S": S, "AGENT": AGENT, "SEAT": SEAT, "MULT": MULT, "bundles": {}, "team_bundles": {}}
for name, b in B.items():
    a = alacarte(name); p = b["price"]; f = MLS["solo"] if uses_mls(b["agent"], b["items"]) else 0
    out["bundles"][name] = {"price": p, "annual": math.floor(p*10), "alacarte": a, "save_pct": round(100*(1-(p+f)/(a+f))),
                            "mls": f, "total": round(p+f, 2), "total_annual": math.floor(p*10) + round(f*12)}
for seg, d in TEAMB.items():
    for name, (p, _a, _i) in d.items():
        a = alacarte(name, seg); f = MLS[seg] if uses_mls(_a, _i) else 0
        out["team_bundles"][seg+":"+name] = {"price": p, "annual": math.floor(p*10), "alacarte": a, "save_pct": round(100*(1-(p+f)/(a+f))),
                                             "mls": f, "total": round(p+f, 2), "total_annual": math.floor(p*10) + round(f*12)}
print(json.dumps({k: v for k, v in out.items() if k in ("bundles","team_bundles")}, indent=1))
print("agent annual:", {k: math.floor(v*10) for k,v in AGENT.items()}, "| solo agent annual monthly-equiv:", round(499/12,2))
print("team per-seat effective (5 seats):", round(149/5,2), "| brokerage per-seat (15):", round(399/15,2))
# AI cost model, USD -> CAD at 1.37 (assumption)
fx=1.37; turns=880; inp=6000; out_t=500; cached=0.70
in_cost = turns*inp*((1-cached)*2.0 + cached*0.20)/1e6; out_cost = turns*out_t*10/1e6
bg = 4.0; voice = 0.0; infra = 0.75
usd = in_cost+out_cost+bg+voice
print("AI cost USD: chat %.2f + background %.2f + voice %.2f = %.2f ; CAD %.2f + infra %.2f = %.2f" % (in_cost+out_cost, bg, voice, usd, usd*fx, infra, usd*fx+infra))
solo_cost = usd*fx+infra
print("solo margin at 49.99: %.0f%%" % (100*(1-solo_cost/49.99)))
for seg, inc, use in (("team",5,0.8),("brokerage",15,0.6)):
    c = inc*solo_cost*use
    print("%s agent: %d seats x %.0f%% use -> cost %.0f of %.0f = margin %.0f%%; extra seat cost %.0f vs %.2f" % (seg, inc, use*100, c, AGENT[seg], 100*(1-c/AGENT[seg]), solo_cost*use, SEAT[seg]))
out["MLS"] = MLS; out["MLS_COST"] = {k: mls_cost(k) for k in MLS}
print("MLS data connection CA$/mo charged:", MLS, "| our cost year 1:", out["MLS_COST"], "| our cost after year 1:", {k: round(SR[k][0]*FX, 2) for k in SR})
json.dump(out, open("pricing.json","w"), indent=1)
