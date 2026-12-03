#!/usr/bin/env python3
"""Claims follow-up 2026-11-25 (c), Rome's calls, last small batch, core worker.js only (no module regenerates these):
  1  Legacy PRICING_CATALOG (internal staff assistant lookup_catalog + legacy-model proposal prompts): NRGTech never had CREA DDF
     and does not sell call tracking. The three entries ("Team Inbox & Call Tracking Setup", "Full MLS/CREA DDF Feed Build",
     "Call Tracking & Attribution") are FLAGGED retired: true, not deleted, so pricingCatalogServiceById / computeCatalogPrice still
     resolve any old proposal that names them (D1 check 2026-11-25: none does; kept anyway, deleting buys nothing). Retired entries
     are left out of nrgAiLookupCatalogInternal (services and package "includes", plus a note saying they are not offered) and of
     buildPricingCatalogPromptText (legacy finalize/revise prompts). The category key "MLS/IDX/DDF & Data Integrations" stays in
     the catalog and the legacy prompt (saved proposals and NRG_AI_FINALIZE_PROMPT use it; deferred); lookup_catalog, where it is
     display-only, shows and searches it as "MLS/IDX & Data Integrations".
  3  /case-studies (renderCaseStudiesPage) OIH homepage mock-up: drops "15 years of local experience".
  4  /about (renderAboutPage): "licensed Realtor" -> "licensed REALTOR®" in the two lines about Narges's licence (her answer Q10,
     OIH/Marketing/AI-Visibility/narges-answers.md; the site writes the mark as a raw ® like "MLS®").
  5  /about: Narges's card loses its LinkedIn link (her answer Q11). Roozbeh's and Sara's links are unchanged.
Runs after patch_claims_2026_11_25b.py (item 4 anchors on its output; 25b accepts this script's later form as applied).
Re-runnable: each edit is applied when the old text is present, skipped when the new text is already there, and the script fails
loudly (writes nothing) if neither is found exactly once: the anchor moved; fix the anchor, do not improvise copy.
Usage: python3 scripts/patch_claims_2026_11_25c.py [path/to/worker.js]   (default: src/worker.js)"""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()

RETIRED_IDS = ["team-inbox-call-tracking-setup", "full-mls-crea-ddf-feed-build-brokerage-scale", "call-tracking-attribution-setup-19-mo-per-line"]
EDITS = [
    ("1 catalog: retire team inbox & call tracking",
     '{ id: "team-inbox-call-tracking-setup", category: "CRM Build & Automation", name: "Team Inbox & Call Tracking Setup", type: "fixed", solo: 370, team: 570, brokerage: 850, note: "", passthrough: false },',
     '{ id: "team-inbox-call-tracking-setup", category: "CRM Build & Automation", name: "Team Inbox & Call Tracking Setup", type: "fixed", solo: 370, team: 570, brokerage: 850, note: "", passthrough: false, retired: true },'),
    ("1 catalog: retire CREA DDF feed build",
     '{ id: "full-mls-crea-ddf-feed-build-brokerage-scale", category: "MLS/IDX/DDF & Data Integrations", name: "Full MLS/CREA DDF Feed Build (brokerage-scale)", type: "fixed", solo: null, team: null, brokerage: 4400, note: "+ board feed passed through at cost ($200-500/mo)", passthrough: false },',
     '{ id: "full-mls-crea-ddf-feed-build-brokerage-scale", category: "MLS/IDX/DDF & Data Integrations", name: "Full MLS/CREA DDF Feed Build (brokerage-scale)", type: "fixed", solo: null, team: null, brokerage: 4400, note: "+ board feed passed through at cost ($200-500/mo)", passthrough: false, retired: true },'),
    ("1 catalog: retire call tracking & attribution",
     '{ id: "call-tracking-attribution-setup-19-mo-per-line", category: "Analytics & Reporting", name: "Call Tracking & Attribution (setup, + $19/mo per line)", type: "fixed", solo: 259, team: 350, brokerage: 550, note: "", passthrough: false },',
     '{ id: "call-tracking-attribution-setup-19-mo-per-line", category: "Analytics & Reporting", name: "Call Tracking & Attribution (setup, + $19/mo per line)", type: "fixed", solo: 259, team: 350, brokerage: 550, note: "", passthrough: false, retired: true },'),
    ("1 legacy prompt catalog skips retired",
     '  PRICING_CATALOG.services.forEach(function(svc) {\n    if (!byCategory[svc.category]) byCategory[svc.category] = [];',
     '  PRICING_CATALOG.services.forEach(function(svc) {\n    if (svc.retired) return; // retired 2026-11-25 (CREA DDF feed, call tracking): never offered\n    if (!byCategory[svc.category]) byCategory[svc.category] = [];'),
    ("1 lookup_catalog category label",
     'const svc = function(s) { return { id: s.id, name: s.name, category: s.category, billing: s.type === "monthly" ? "monthly" : "one-time",',
     'const svc = function(s) { return { id: s.id, name: s.name, category: s.category.replace("MLS/IDX/DDF", "MLS/IDX"), billing: s.type === "monthly" ? "monthly" : "one-time",'),
    ("1 lookup_catalog services skip retired",
     'out.services = PRICING_CATALOG.services.filter(function(s) { const hay = (s.name + " " + s.category + " " + (s.note || "")).toLowerCase();',
     'out.services = PRICING_CATALOG.services.filter(function(s) { if (s.retired) return false; const hay = (s.name + " " + s.category.replace("MLS/IDX/DDF", "MLS/IDX") + " " + (s.note || "")).toLowerCase();'),
    ("1 lookup_catalog package includes skip retired",
     'includes: (t.services || []).map(function(id) { const s = pricingCatalogServiceById(id); return s ? s.name : id; })',
     'includes: (t.services || []).filter(function(id) { const s = pricingCatalogServiceById(id); return !(s && s.retired); }).map(function(id) { const s = pricingCatalogServiceById(id); return s ? s.name : id; })'),
    ("1 lookup_catalog note",
     'Landing pages: first page free when bundled with other services. Downpayment is 50% of one-time total.";',
     'Landing pages: first page free when bundled with other services. Downpayment is 50% of one-time total. Never offer a CREA DDF feed or call tracking: NRGTech has no DDF feed and does not sell call tracking (retired legacy items, left out of services and package includes).";'),
    ("3 case-studies OIH mock-up",
     "<p>Elevate the market with 15 years of local experience in providing exclusive listings and real estate services, helping you discover Ottawa Ideal Homes.</p>",
     "<p>Exclusive listings and local real estate services, helping you discover Ottawa Ideal Homes.</p>"),
    ("4 about: company story REALTOR®",
     "when she became a licensed Realtor herself; today she has more than 17 years of investment experience.",
     "when she became a licensed REALTOR® herself; today she has more than 17 years of investment experience."),
    ("4 about: founder card REALTOR®",
     "<p>A licensed Realtor with more than 17 years of investment experience in the Ottawa market, Narges built",
     "<p>A licensed REALTOR® with more than 17 years of investment experience in the Ottawa market, Narges built"),
]
# 5: a removal (the new text is empty), so "already applied" means the link is gone from the whole file.
NARGES_LI = '\n        <a href="https://www.linkedin.com/in/nshahsavarani/" target="_blank" rel="noopener" class="linkedin-link">${LINKEDIN_ICON_SVG} LinkedIn</a>'

bad = False
# patch_claims_2026_11_28.py later renames the catalog category "MLS/IDX/DDF & Data Integrations" to "MLS/IDX & Data Integrations"
# (the retired DDF entry included); that form counts as applied here, so this script stays re-runnable on a live that has 28.
def later(s): return s.replace('category: "MLS/IDX/DDF & Data Integrations"', 'category: "MLS/IDX & Data Integrations"')
for label, old, new in EDITS:
    n_old, n_new = src.count(old), src.count(new) + (src.count(later(new)) if later(new) != new else 0)
    if n_old == 1 and n_new == 0:
        src = src.replace(old, new, 1); print(label + ": applied")
    elif n_old == 0 and n_new == 1:
        print(label + ": already applied")
    else:
        print(label + ": ANCHOR PROBLEM (old x%d, new x%d)" % (n_old, n_new)); bad = True
n_li = src.count(NARGES_LI)
if n_li == 1:
    src = src.replace(NARGES_LI, "", 1); print("5 about: Narges LinkedIn link: removed")
elif n_li == 0 and "linkedin.com/in/nshahsavarani" not in src:
    print("5 about: Narges LinkedIn link: already removed")
else:
    print("5 about: Narges LinkedIn link: ANCHOR PROBLEM (x%d)" % n_li); bad = True
if bad: sys.exit(1)

def fn_body(name):
    a = src.find("function " + name + "(")
    if a < 0: return None
    b = src.find("\nfunction ", a + 10)
    return src[a:b if b > a else len(src)]
fails = []
about, cases = fn_body("renderAboutPage"), fn_body("renderCaseStudiesPage")
if about is None or cases is None: fails.append("renderAboutPage/renderCaseStudiesPage not found")
else:
    if "licensed Realtor" in about: fails.append("/about still says licensed Realtor")
    if about.count("licensed REALTOR®") != 2: fails.append("/about REALTOR® x%d, expected 2" % about.count("licensed REALTOR®"))
    if "nshahsavarani" in about: fails.append("/about still links Narges's LinkedIn")
    for keep in ("linkedin.com/in/roozbehabbasi/", "linkedin.com/in/sara-jelveh-ab44259/"):
        if about.count(keep) != 1: fails.append("/about lost " + keep)
    if about.count('class="linkedin-link"') != 2: fails.append("/about LinkedIn links x%d, expected 2" % about.count('class="linkedin-link"'))
    if "15 years" in cases: fails.append("/case-studies still says 15 years")
for rid in RETIRED_IDS:
    line = [l for l in src.split("\n") if ('{ id: "' + rid + '"') in l]
    if len(line) != 1 or "retired: true" not in line[0]: fails.append("catalog entry not flagged retired: " + rid)
lk, pt = fn_body("nrgAiLookupCatalogInternal"), fn_body("buildPricingCatalogPromptText")
if not lk or lk.count("retired") < 2: fails.append("nrgAiLookupCatalogInternal does not skip retired")
if not pt or "svc.retired" not in pt: fails.append("buildPricingCatalogPromptText does not skip retired")
if fails:
    for f in fails: print("CHECK FAILED: " + f)
    sys.exit(1)
open(W, "w", encoding="utf-8").write(src)
print("wrote " + W)
