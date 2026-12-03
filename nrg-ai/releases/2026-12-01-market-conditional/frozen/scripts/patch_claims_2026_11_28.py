#!/usr/bin/env python3
"""Claims clean-up 2026-11-28 (SATURDAY-LIST items 14-15), core worker.js only (no module regenerates these):
  2  /case-studies (renderCaseStudiesPage) OIH homepage mock-up heading "Your Trusted Ottawa Real Estate Expert" (a no-proof
     claim OIH itself dropped on 2026-11-24) -> the live OIH homepage H1, "Buying and selling homes in Ottawa, in English and
     Persian" (OIH worker.js VIS_FACTS.homepageHeadline with languagesLine).
  4  Legacy proposal category "MLS/IDX/DDF & Data Integrations" -> "MLS/IDX & Data Integrations" (the OFFER_2027 label; NRGTech has
     no CREA DDF feed), consistently:
     a  PRICING_CATALOG: the 5 entries in that category (incl. the retired DDF feed build; patch_claims_2026_11_25c.py accepts this
        later form as applied, so the recipe stays re-runnable on a live that has it);
     b  NRG_AI_FINALIZE_PROMPT: the exact category list the legacy finalize step chooses from;
     c  nrgCategoryLabel(c): maps the old string to the new one. Saved proposals keep the old string in D1 (8 proposal_json rows and
        9 recommended_categories rows on 2026-11-28; NOT rewritten), so every place that shows a stored category passes it through
        here: admin proposal tags, the returning-visitor note, the visitor recap email, the proposal document tag and heading
        fallback, the proposal review heading fallback, and the revise-prompt input. enforceProposalPresentation also normalises
        rec.category, so any proposal finalized or revised from now on is saved with the new name.
     d  Unreachable legacy pages (A2 serves / and 301s /platform, /solutions/*): renderHomePage card, renderPlatformPage section,
        SOLUTION_DETAIL_PAGES teams card; renamed so no copy of the old name is left to resurface.
     Not changed: lookup_catalog's .replace("MLS/IDX/DDF", "MLS/IDX") (patch_claims_2026_11_25c.py, now a no-op on the catalog but
     still correct), catalog ids, and any D1 row.
  The KB side of these items (KB 02 legacy deliverables, KB 04 Zapier, KB 05 Toronto data centre) is in kb/*.md (build_kb.py), and
  item 3 (muted marker for "Planned:" bullets) is in src/a2_site.js (patch_a2_site.py); both are earlier steps of the same recipe.
Runs last in the recipe, after patch_a5_admin.py (independent anchors, all outside the module blocks).
Re-runnable: each edit is applied when the old text is present, skipped when the new text is already there, and the script fails
loudly (writes nothing) if neither is found exactly once: the anchor moved; fix the anchor, do not improvise copy.
Usage: python3 scripts/patch_claims_2026_11_28.py [path/to/worker.js]   (default: src/worker.js)"""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()

OLD_CAT, NEW_CAT = "MLS/IDX/DDF & Data Integrations", "MLS/IDX & Data Integrations"
HELPER = ('/* 2026-11-28 claims clean-up: the legacy proposal category "MLS/IDX/DDF & Data Integrations" reads "MLS/IDX & Data Integrations"\n'
          '   (NRGTech has no CREA DDF feed). Saved proposals keep the old string in D1; every place that shows a stored category uses this. */\n'
          'function nrgCategoryLabel(c) { return String(c == null ? "" : c).split("MLS/IDX/DDF").join("MLS/IDX"); }\n\n')
ENFORCE = "function enforceProposalPresentation(p) {\n"

EDITS = [
    ("2 case-studies OIH mock-up heading",
     "<h3>Your Trusted Ottawa Real Estate Expert</h3>",
     "<h3>Buying and selling homes in Ottawa, in English and Persian</h3>"),
    ("4c enforceProposalPresentation normalises category",
     '      if (!rec || typeof rec !== "object") return;\n      const pb = splitPriceBasis(rec.price_basis);',
     '      if (!rec || typeof rec !== "object") return;\n      if (typeof rec.category === "string") rec.category = nrgCategoryLabel(rec.category);\n      const pb = splitPriceBasis(rec.price_basis);'),
    ("4c admin proposal tags",
     'try { categories = JSON.parse(proposal.recommended_categories || "[]"); } catch (e) {}',
     'try { categories = JSON.parse(proposal.recommended_categories || "[]"); } catch (e) {}\n  if (Array.isArray(categories)) categories = categories.map(function(c) { return nrgCategoryLabel(c); });'),
    ("4c returning-visitor note",
     'try { cats = JSON.parse(row.recommended_categories || "[]"); } catch (e) {}',
     'try { cats = JSON.parse(row.recommended_categories || "[]"); } catch (e) {}\n    if (Array.isArray(cats)) cats = cats.map(function(c) { return nrgCategoryLabel(c); });'),
    ("4c visitor recap email",
     '.map(function(s) { return s.category; }).filter(function(x, i, a) { return x && a.indexOf(x) === i; });',
     '.map(function(s) { return nrgCategoryLabel(s.category); }).filter(function(x, i, a) { return x && a.indexOf(x) === i; });'),
    ("4c proposal document tag",
     '<div class="pdoc-service-tag">${escapeHtml(s.category || "")}</div>',
     '<div class="pdoc-service-tag">${escapeHtml(nrgCategoryLabel(s.category))}</div>'),
    ("4c proposal document heading fallback",
     'escapeHtml(s.headline || s.category || "Service")',
     'escapeHtml(s.headline || nrgCategoryLabel(s.category) || "Service")'),
    ("4c proposal review heading fallback",
     'escapeHtml(s.headline || s.category || "")',
     'escapeHtml(s.headline || nrgCategoryLabel(s.category))'),
    ("4c revise-prompt input",
     '" [" + s.category + "]: "',
     '" [" + nrgCategoryLabel(s.category) + "]: "'),
    ("4d legacy home card",
     "<h3>MLS/IDX/DDF &amp; Data Integrations</h3>",
     "<h3>MLS/IDX &amp; Data Integrations</h3>"),
    ("4d legacy platform section",
     'num: "03", id: "integrations", title: "MLS/IDX/DDF &amp; Data Integrations",',
     'num: "03", id: "integrations", title: "MLS/IDX &amp; Data Integrations",'),
    ("4d legacy teams card",
     'text: "MLS/IDX/DDF feeds, e-signature, and scheduling tools that work the same',
     'text: "MLS/IDX feeds, e-signature, and scheduling tools that work the same'),
]

bad = False
# 4c helper: inserted once, right before enforceProposalPresentation (a top-level function declaration, so hoisting covers every caller).
if src.count(HELPER) == 1:
    print("4c nrgCategoryLabel helper: already applied")
elif src.count(HELPER) == 0 and src.count(ENFORCE) == 1 and "function nrgCategoryLabel(" not in src:
    src = src.replace(ENFORCE, HELPER + ENFORCE, 1); print("4c nrgCategoryLabel helper: applied")
else:
    print("4c nrgCategoryLabel helper: ANCHOR PROBLEM"); bad = True

# 4a: the 5 PRICING_CATALOG entries, matched on the catalog's own "category: ..." form.
CAT_OLD, CAT_NEW = 'category: "' + OLD_CAT + '"', 'category: "' + NEW_CAT + '"'
n_old, n_new = src.count(CAT_OLD), src.count(CAT_NEW)
if n_old == 5 and n_new == 0:
    src = src.replace(CAT_OLD, CAT_NEW); print("4a catalog category x5: applied")
elif n_old == 0 and n_new == 5:
    print("4a catalog category x5: already applied")
else:
    print("4a catalog category: ANCHOR PROBLEM (old x%d, new x%d)" % (n_old, n_new)); bad = True

# 4b: line-scoped to the finalize prompt (the summary prompt already uses the new name, patch_claims_2026_11_25b.py).
FIN = "const NRG_AI_FINALIZE_PROMPT = "
if src.count(FIN) != 1:
    print("4b finalize prompt: ANCHOR PROBLEM (x%d)" % src.count(FIN)); bad = True
else:
    a = src.index(FIN); b = src.index("\n", a); line = src[a:b]
    if line.count(OLD_CAT) == 1 and line.count(NEW_CAT) == 0:
        src = src[:a] + line.replace(OLD_CAT, NEW_CAT, 1) + src[b:]; print("4b finalize prompt category list: applied")
    elif line.count(OLD_CAT) == 0 and line.count(NEW_CAT) == 1:
        print("4b finalize prompt category list: already applied")
    else:
        print("4b finalize prompt: ANCHOR PROBLEM (old x%d, new x%d)" % (line.count(OLD_CAT), line.count(NEW_CAT))); bad = True

for label, old, new in EDITS:
    # Two edits append a line after their anchor (new contains old), so "already applied" is checked first.
    n_old, n_new = src.count(old), src.count(new)
    if n_new == 1 and n_old == (1 if old in new else 0):
        print(label + ": already applied")
    elif n_old == 1 and n_new == 0:
        src = src.replace(old, new, 1); print(label + ": applied")
    else:
        print(label + ": ANCHOR PROBLEM (old x%d, new x%d)" % (n_old, n_new)); bad = True
if bad: sys.exit(1)

# Post-checks: the only "MLS/IDX/DDF" left is in the helper and lookup_catalog's two no-op replaces; no "Trusted ... Expert" mock-up.
fails = []
left = [l.strip()[:120] for l in src.split("\n") if "MLS/IDX/DDF" in l]
allowed = ('function nrgCategoryLabel(', '/* 2026-11-28 claims clean-up: the legacy proposal category', 'const svc = function(s) {',
           'if (terms.length) out.services = PRICING_CATALOG.services.filter(')
for l in left:
    if not any(l.startswith(x) for x in allowed): fails.append("old category still shown: " + l)
if "Your Trusted Ottawa Real Estate Expert" in src: fails.append("/case-studies mock-up heading still there")
if src.count("nrgCategoryLabel(") != 9: fails.append("nrgCategoryLabel uses x%d, expected 9 (1 definition + 8 calls)" % src.count("nrgCategoryLabel("))
if fails:
    for f in fails: print("CHECK FAILED: " + f)
    sys.exit(1)
open(W, "w", encoding="utf-8").write(src)
print("wrote " + W)
