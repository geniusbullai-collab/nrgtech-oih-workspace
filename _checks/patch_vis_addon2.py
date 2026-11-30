#!/usr/bin/env python3
"""Visibility add-on 2 (2026-11-25): award claim out of the Video Studio persona, renovation ROI claims rewritten.
Base: live 9d65115ed7cad499 (add-on 1 = _checks/patch_vis_addon.py, live). Sources:
  _team/reports/2026-11-25-red-diamond-audit.md (AI Model) and _team/reports/2026-11-25-renovation-claims-rewrite.json
  (Content; the 27 "required" pairs and optional O1-O7 are embedded below verbatim; O8 is deliberately NOT applied).

Usage (the worker.js path is required on purpose, so worker.js is never patched by accident):
  python3 _checks/patch_vis_addon2.py <worker.js> [--md=<PERSONA.md>]            apply (idempotent)
  python3 _checks/patch_vis_addon2.py <worker.js> [--md=<PERSONA.md>] --check    exit 0 applied, 1 absent, 2 partial/stale
  python3 _checks/patch_vis_addon2.py <worker.js> [--md=<PERSONA.md>] --remove   restore the original bytes
  --md is optional; without it only worker.js is touched. For the real tree: --md=OIH/NAIGES/PERSONA.md

What it changes (exact string swaps; every "old" must occur exactly once, every "new" exactly once once applied):
  1a. VS_PERSONA_DEFAULT (the Video Studio script system prompt): the Red Diamond sentence becomes the 2022 Sales
      Achievement Award sentence with its guard (audit section 2).
  1b. VS_PROMPT_VERSION "2026-10-15.1" -> "2026-11-25.1" (traceable in naiges_scripts.prompt_version).
  1c. NAIGES_HUB persona page HTML (admin-only /naiges/persona): only three strings (credentials line, the
      "Red Diamond · " vocabulary item, "awards" in Life vlog moments). The verbatim gala transcripts are left alone and
      the hub is NOT rebuilt.
  1d. With --md: the same three lines in OIH/NAIGES/PERSONA.md (lines 12, 47, 65), audit wording.
  2.  Renovation hub + detail pages: 34 plain-text swaps (H1-H8, K1-K6, B1-B5, Bs1-Bs2, C1-C3, R1-R3, O1-O7).
No marker blocks: every swap sits inside a JS string, template literal or JSON line. A live KV override
(BLOG_KV "naiges:settings".personaSystem) is NOT touched: if it is non-empty it still wins over VS_PERSONA_DEFAULT.
Independent of patch_vis_ab.py, patch_claims_hygiene.py and patch_vis_addon.py (no shared lines).
"""
import json
import sys

TAG = "VIS-ADDON2"

PERSONA_OLD = "She is a Royal LePage Red Diamond Award winner. She teaches; she does not hype."
PERSONA_NEW = ("She received a Sales Achievement Award from Royal LePage in 2022; mention it only when the brief asks about her "
               "background, say it exactly that way, never describe her as award-winning and never mention any other award. "
               "She teaches; she does not hype.")

# NAIGES_HUB is one JSON line: a double quote inside the page HTML is written \" in worker.js.
HUB_CRED_OLD = (r'<li>Credibility she states herself: Royal LePage <strong>Red Diamond Award</strong> winner (gala night 2024, '
                r'thanked clients and friends \"for your trust and support\", \"with you in 2025\").</li>')
HUB_CRED_NEW = (r'<li>Credentials: she received a Sales Achievement Award from Royal LePage in 2022, her only individual award. '
                r'The 2024 Royal LePage Red Diamond Award was a team award (Ottawa Dream Home Real Estate Team): never claim it '
                r'as hers, and never call her \"award-winning\" (Narges, 2026-11-25; see OIH/Marketing/AI-Visibility/final-facts.md).</li>')
HUB_VOCAB_OLD = "client · gala night · Red Diamond · realistic · disappoint"
HUB_VOCAB_NEW = "client · gala night · realistic · disappoint"
HUB_VLOG_OLD = "<li><strong>Life vlog moments</strong>: groceries and prices, coffee, weather, art, awards.</li>"
HUB_VLOG_NEW = "<li><strong>Life vlog moments</strong>: groceries and prices, coffee, weather, art.</li>"

MD_UNITS = [
    ("md-credentials", "1d", "PERSONA.md line 12: credentials",
     '- Credibility she states herself: Royal LePage **Red Diamond Award** winner (gala night 2024, thanked clients and '
     'friends "for your trust and support", "with you in 2025").\n',
     '- Credentials: she received a Sales Achievement Award from Royal LePage in 2022, her only individual award. The 2024 '
     'Royal LePage Red Diamond Award was a team award (Ottawa Dream Home Real Estate Team): never claim it as hers, and never '
     'call her "award-winning" (Narges, 2026-11-25; see OIH/Marketing/AI-Visibility/final-facts.md).\n'),
    ("md-vocab", "1d", "PERSONA.md line 47: vocabulary item", HUB_VOCAB_OLD, HUB_VOCAB_NEW),
    ("md-vlog", "1d", "PERSONA.md line 65: Life vlog moments",
     "5. **Life vlog moments**: groceries and prices, coffee, weather, art, awards.\n",
     "5. **Life vlog moments**: groceries and prices, coffee, weather, art.\n"),
]

# Content's rewrite file, required + O1-O7, verbatim (O8 excluded on Rome's instruction).
RENO = json.loads(r'''[
 {
  "id": "H1",
  "tier": "required",
  "route": "/resources/renovation-hub",
  "find": "{ q: \"Which renovations add the most resale value in Ottawa?\", label: \"Highest-ROI renovations\" }",
  "replace": "{ q: \"Which renovations tend to help resale value in Ottawa?\", label: \"Renovations & resale value\" }"
 },
 {
  "id": "H2",
  "tier": "required",
  "route": "/resources/renovation-hub",
  "find": "This guide covers which renovations tend to return the most value in Ottawa's market,",
  "replace": "This guide covers which renovations Ottawa buyers tend to notice,"
 },
 {
  "id": "H3",
  "tier": "required",
  "route": "/resources/renovation-hub",
  "find": "Kitchen and bathroom updates consistently return the most at resale, followed by curb appeal projects like landscaping and exterior refresh. Basement finishing adds usable square footage at a lower cost per square foot than an addition.",
  "replace": "Buyers look closely at kitchens and bathrooms. A tidy exterior sets their first impression. Basement finishing adds usable square footage at a lower cost per square foot than an addition. How much of the cost comes back at sale depends on the home, the street and the quality of the work."
 },
 {
  "id": "H4",
  "tier": "required",
  "route": "/resources/renovation-hub",
  "find": "The renovations that return the least are usually the most personal ones &mdash; a home theatre or a highly specific built-in rarely appeals broadly enough to recoup its cost.",
  "replace": "Very personal projects are harder to win back at sale &mdash; a home theatre or a highly specific built-in may not appeal to enough buyers to cover its cost."
 },
 {
  "id": "H5",
  "tier": "required",
  "route": "/resources/renovation-hub",
  "find": "body: \"Consistently the highest-ROI renovation in most Ottawa homes — even a moderate refresh can meaningfully shift buyer interest.\"",
  "replace": "body: \"A kitchen sets the tone for the whole home — even a moderate refresh can meaningfully shift buyer interest.\""
 },
 {
  "id": "H6",
  "tier": "required",
  "route": "/resources/renovation-hub",
  "find": "body: \"A modernized bathroom is one of the fastest, most cost-effective ways to freshen an older home.\"",
  "replace": "body: \"A modernized bathroom is a fast, practical way to freshen an older home.\""
 },
 {
  "id": "H7",
  "tier": "required",
  "route": "/resources/renovation-hub",
  "find": "than building an addition — a strong value play.",
  "replace": "than building an addition — space buyers can actually use."
 },
 {
  "id": "H8",
  "tier": "required",
  "route": "/resources/renovation-hub",
  "find": "body: \"First impressions start at the curb — landscaping and exterior refresh projects return well relative to their cost.\"",
  "replace": "body: \"First impressions start at the curb — landscaping and exterior refresh projects are a low-cost way to make a good one.\""
 },
 {
  "id": "K1",
  "tier": "required",
  "route": "/resources/renovation-hub/kitchen-renovations",
  "find": "seoDescription: \"Kitchen renovations consistently return the most at resale in Ottawa — what to prioritize, what to skip, and how to budget realistically.\"",
  "replace": "seoDescription: \"Planning a kitchen renovation in Ottawa? What buyers notice, what to prioritize, what to skip, and how to budget realistically.\""
 },
 {
  "id": "K2",
  "tier": "required",
  "route": "/resources/renovation-hub/kitchen-renovations",
  "find": "heroEyebrow: \"Renovation Hub &middot; Highest ROI\"",
  "replace": "heroEyebrow: \"Renovation Hub &middot; The Heart of the Home\""
 },
 {
  "id": "K3",
  "tier": "required",
  "route": "/resources/renovation-hub/kitchen-renovations",
  "find": "heroTitle: \"The Highest-ROI Renovation in Most Ottawa Homes\"",
  "replace": "heroTitle: \"Plan a Kitchen That Fits Your Home and Street\""
 },
 {
  "id": "K4",
  "tier": "required",
  "route": "/resources/renovation-hub/kitchen-renovations",
  "find": "Of every renovation an Ottawa homeowner can undertake, the kitchen consistently returns the most at resale &mdash; typically 70&ndash;80% of cost recouped, the highest of any major project. But not every kitchen dollar returns equally: cabinet refacing and countertop upgrades tend to outperform a full gut renovation on a cost-per-dollar-returned basis.",
  "replace": "Buyers look closely at the kitchen, and a dated one can colour how they see the whole home. How much of a kitchen renovation's cost comes back at sale depends on the home, the neighbourhood and the quality of the work. Cabinet refacing and countertop upgrades often deliver much of the visual impact of a full gut renovation for far less money."
 },
 {
  "id": "K5",
  "tier": "required",
  "route": "/resources/renovation-hub/kitchen-renovations",
  "find": "body: \"Often the single highest-return kitchen upgrade — a fraction of full replacement cost with most of the visual impact.\"",
  "replace": "body: \"Often a smart first upgrade — a fraction of full replacement cost with much of the visual impact.\""
 },
 {
  "id": "K6",
  "tier": "required",
  "route": "/resources/renovation-hub/kitchen-renovations",
  "find": "{ q: \"What's the average ROI on a kitchen renovation in Ottawa?\", a: \"Roughly 70–80% of cost recouped at resale, making it the highest-ROI renovation in most Ottawa homes — though the exact figure depends heavily on how well the finish level matches the neighbourhood.\", open: true }",
  "replace": "{ q: \"How much of a kitchen renovation's cost comes back at sale?\", a: \"It depends on the home, the neighbourhood and the quality of the work. A finish level that matches nearby homes usually holds up better at sale than one well above them. Narges can show you recent sales of renovated homes near you.\", open: true }"
 },
 {
  "id": "B1",
  "tier": "required",
  "route": "/resources/renovation-hub/bathroom-updates",
  "find": "seoDescription: \"A modernized bathroom is one of the fastest, most cost-effective ways to freshen an older Ottawa home — what to update first.\"",
  "replace": "seoDescription: \"A modernized bathroom is a fast, practical way to freshen an older Ottawa home — what to update first and what to budget for.\""
 },
 {
  "id": "B2",
  "tier": "required",
  "route": "/resources/renovation-hub/bathroom-updates",
  "find": "heroSub: \"A modernized bathroom is a fast, cost-effective refresh — roughly 60–70% of cost recouped at resale.\"",
  "replace": "heroSub: \"A modernized bathroom is a fast, budget-friendly refresh — here's what to update first.\""
 },
 {
  "id": "B3",
  "tier": "required",
  "route": "/resources/renovation-hub/bathroom-updates",
  "find": "The good news: a bathroom refresh is one of the fastest and most cost-effective renovation projects available, typically returning 60&ndash;70% of cost at resale.",
  "replace": "The good news: a bathroom refresh can often be done quickly and in stages. How much of its cost comes back at sale depends on the home and the quality of the work."
 },
 {
  "id": "B4",
  "tier": "required",
  "route": "/resources/renovation-hub/bathroom-updates",
  "find": "body: \"Re-grouting or replacing dated or discoloured tile is one of the most noticeable, cost-effective updates available.\"",
  "replace": "body: \"Re-grouting or replacing dated or discoloured tile is a visible update that buyers pick up on right away.\""
 },
 {
  "id": "B5",
  "tier": "required",
  "route": "/resources/renovation-hub/bathroom-updates",
  "find": "{ q: \"What's the average ROI on a bathroom renovation?\", a: \"Roughly 60–70% of cost recouped at resale — one of the fastest, most cost-effective refreshes available, especially for an older bathroom that hasn't been touched in years.\", open: true }",
  "replace": "{ q: \"How much of a bathroom update's cost comes back at sale?\", a: \"It depends on the home, the neighbourhood and the quality of the work. A refresh is often a sensible place to start, especially in an older bathroom that hasn't been touched in years.\", open: true }"
 },
 {
  "id": "Bs1",
  "tier": "required",
  "route": "/resources/renovation-hub/basement-finishing",
  "find": "An unfinished basement is one of the most cost-effective ways to add real, usable living space to an Ottawa home &mdash; typically 50&ndash;75% of cost recouped at resale, at a lower cost per square foot than building an addition.",
  "replace": "Finishing a basement adds real, usable living space to an Ottawa home at a lower cost per square foot than building an addition. How much of that cost comes back at sale depends on the home and the quality of the work."
 },
 {
  "id": "Bs2",
  "tier": "required",
  "route": "/resources/renovation-hub/basement-finishing",
  "find": "{ q: \"What's the ROI on finishing a basement?\", a: \"Roughly 50–75% of cost recouped, plus the practical benefit of real usable square footage — often at a lower cost per square foot than building an addition to the home.\", open: true }",
  "replace": "{ q: \"How much of a basement project's cost comes back at sale?\", a: \"It depends on the home, the neighbourhood and the quality of the work. You also gain real usable square footage, often at a lower cost per square foot than an addition.\", open: true }"
 },
 {
  "id": "C1",
  "tier": "required",
  "route": "/resources/renovation-hub/curb-appeal-landscaping",
  "find": "seoDescription: \"First impressions start at the curb — landscaping and exterior refresh projects return well relative to their cost in Ottawa.\"",
  "replace": "seoDescription: \"First impressions start at the curb — low-cost landscaping and exterior projects that help an Ottawa home show well.\""
 },
 {
  "id": "C2",
  "tier": "required",
  "route": "/resources/renovation-hub/curb-appeal-landscaping",
  "find": "heroSub: \"Landscaping and exterior refresh projects return well relative to their low upfront cost.\"",
  "replace": "heroSub: \"Landscaping and exterior refresh projects are a low-cost way to sharpen a buyer's first impression.\""
 },
 {
  "id": "C3",
  "tier": "required",
  "route": "/resources/renovation-hub/curb-appeal-landscaping",
  "find": "\"What curb appeal projects give the best return before selling?\"",
  "replace": "\"Which curb appeal projects are worth doing before selling?\""
 },
 {
  "id": "R1",
  "tier": "required",
  "route": "/resources/renovation-hub/renovate-or-adjust-price",
  "find": "{ title: \"Calculate the renovation's likely ROI first\", body: \"Compare the project's expected cost against its typical resale return (see each renovation category's own ROI figures) before deciding it's worth doing.\" }",
  "replace": "{ title: \"Weigh the cost against recent sales first\", body: \"Compare the project's expected cost with what similar homes nearby sold for, renovated and not, before deciding it's worth doing.\" }"
 },
 {
  "id": "R2",
  "tier": "required",
  "route": "/resources/renovation-hub/renovate-or-adjust-price",
  "find": "body: \"Compare the project's cost against its typical resale return before committing — not every renovation pays for itself.\"",
  "replace": "body: \"Compare the project's cost with recent sales of similar homes nearby before committing — not every renovation pays for itself.\""
 },
 {
  "id": "R3",
  "tier": "required",
  "route": "/resources/renovation-hub/renovate-or-adjust-price",
  "find": "Compare the project's likely cost against its typical resale return, and weigh that against your timeline — some renovations genuinely pay for themselves, others net more as a straightforward price adjustment.",
  "replace": "Compare the project's likely cost with recent sales of similar homes nearby, and weigh that against your timeline — sometimes the renovation makes sense, and sometimes a straightforward price adjustment nets more."
 },
 {
  "id": "O1",
  "tier": "optional",
  "route": "/resources/renovation-hub/kitchen-renovations",
  "find": "title: \"Planning a Kitchen Renovation That Pays Off\"",
  "replace": "title: \"Planning a Kitchen Renovation That Fits Your Home\""
 },
 {
  "id": "O2",
  "tier": "optional",
  "route": "/resources/renovation-hub/kitchen-renovations",
  "find": "return more per dollar spent than a complete teardown in most cases.",
  "replace": "often give you more visible change per dollar than a complete teardown."
 },
 {
  "id": "O3",
  "tier": "optional",
  "route": "/resources/renovation-hub/kitchen-renovations",
  "find": "For most sellers, updating finishes (cabinets, counters, lighting) returns more per dollar than a full gut renovation",
  "replace": "For many sellers, updating finishes (cabinets, counters, lighting) is a better fit than a full gut renovation"
 },
 {
  "id": "O4",
  "tier": "optional",
  "route": "/resources/renovation-hub/bathroom-updates",
  "find": "heroTitle: \"One of the Fastest Ways to Freshen an Older Home\"",
  "replace": "heroTitle: \"A Fast Way to Freshen an Older Home\""
 },
 {
  "id": "O5",
  "tier": "optional",
  "route": "/resources/renovation-hub/bathroom-updates",
  "find": "a cosmetic refresh usually returns more per dollar than a full renovation.\" }",
  "replace": "a cosmetic refresh is usually the more sensible spend than a full renovation.\" }"
 },
 {
  "id": "O6",
  "tier": "optional",
  "route": "/resources/renovation-hub/bathroom-updates",
  "find": "a cosmetic refresh (vanity, fixtures, tile, lighting) usually returns more per dollar than a full renovation.",
  "replace": "a cosmetic refresh (vanity, fixtures, tile, lighting) is usually the more sensible spend than a full renovation."
 },
 {
  "id": "O7",
  "tier": "optional",
  "route": "/resources/renovation-hub/financing-your-renovation",
  "find": "It depends on the project's ROI and your timeline &mdash; some renovations pay for themselves at resale, others don't.",
  "replace": "It depends on the project and your timeline &mdash; some renovations recover more of their cost at sale than others, and none is certain to."
 }
]''')

UNITS = [
    ("persona", "1a", "VS_PERSONA_DEFAULT award sentence", PERSONA_OLD, PERSONA_NEW),
    ("prompt-version", "1b", "VS_PROMPT_VERSION bump",
     'const VS_PROMPT_VERSION = "2026-10-15.1";', 'const VS_PROMPT_VERSION = "2026-11-25.1";'),
    ("hub-credentials", "1c", "NAIGES_HUB persona: credentials line", HUB_CRED_OLD, HUB_CRED_NEW),
    ("hub-vocab", "1c", "NAIGES_HUB persona: 'Red Diamond · ' vocabulary item", HUB_VOCAB_OLD, HUB_VOCAB_NEW),
    ("hub-vlog", "1c", "NAIGES_HUB persona: 'awards' in Life vlog moments", HUB_VLOG_OLD, HUB_VLOG_NEW),
] + [(r["id"], "2", r["tier"] + " " + r["route"], r["find"], r["replace"]) for r in RENO]


def unit_status(s, u):
    _, _, _, old, new = u
    if s.count(new) == 1 and s.count(old) == 0:
        return "applied"
    if s.count(old) == 1 and s.count(new) == 0:
        return "absent"
    return "stale"


def run(s, units, on):
    bad = [(u[0], unit_status(s, u)) for u in units if unit_status(s, u) == "stale"]
    assert not bad, "refusing: these strings are not exactly once in either form: " + ", ".join(f"{b[0]}" for b in bad)
    for u in (units if on else list(reversed(units))):
        st = unit_status(s, u)
        if on and st == "absent":
            s = s.replace(u[3], u[4], 1)
        elif not on and st == "applied":
            s = s.replace(u[4], u[3], 1)
    after = [u[0] for u in units if unit_status(s, u) != ("applied" if on else "absent")]
    assert not after, "a swap disturbed another one: " + ", ".join(after)
    return s


def overall(states):
    if all(x == "applied" for x in states):
        return "applied"
    if all(x == "absent" for x in states):
        return "absent"
    return "partial"


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    md = next((f[len("--md="):] for f in flags if f.startswith("--md=")), None)
    if len(args) != 1:
        print(__doc__)
        sys.exit(64)
    targets = [(args[0], UNITS)] + ([(md, MD_UNITS)] if md else [])
    texts = {p: open(p, encoding="utf-8").read() for p, _ in targets}
    if "--check" in flags:
        states = []
        print("unit              item  status   what")
        for p, units in targets:
            for u in units:
                st = unit_status(texts[p], u)
                states.append(st)
                print(f"{u[0]:<17} {u[1]:<5} {st:<8} {u[2]}")
        st = overall(states)
        print(f"{TAG} {st}: {', '.join(p for p, _ in targets)}")
        sys.exit({"applied": 0, "absent": 1, "partial": 2}[st])
    on = "--remove" not in flags
    outs = {p: run(texts[p], units, on) for p, units in targets}  # all asserts pass before anything is written
    for p, _ in targets:
        if outs[p] == texts[p]:
            print(f"{TAG} {'apply' if on else 'remove'}: no change: {p}")
        else:
            open(p, "w", encoding="utf-8").write(outs[p])
            print(f"{TAG} {'applied to' if on else 'removed from'} {p}")


if __name__ == "__main__":
    main()
