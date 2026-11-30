#!/usr/bin/env python3
"""Visibility add-on (2026-11-25): Narges's follow-up answers on top of chat 4's visibility + claims-hygiene build.
Facts: OIH/Marketing/AI-Visibility/final-facts.md (closed 2026-11-25: award option 2 from Royal LePage, office days
Monday to Friday, PerPalate kept as Crema House, Richard Robbins left out) and Rome's brief (renovation chart).

Usage (the path is required on purpose, so worker.js is never patched by accident):
  python3 _checks/patch_vis_addon.py <worker.js>            apply (idempotent: re-running = same file)
  python3 _checks/patch_vis_addon.py <worker.js> --check    per-unit status; exit 0 applied, 1 absent, 2 partial/stale
  python3 _checks/patch_vis_addon.py <worker.js> --remove   restore every touched line byte for byte

What it changes (nothing else):
  1. Award (option 2): /narges bio paragraph 2 ends "She received a Sales Achievement Award from Royal LePage in
     2022." (where the old award sentence was); Person node: "award": "Sales Achievement Award, Royal LePage (2022)"
     (VIS_FACTS.personAward, which visSiteGraph() already emits when set). Nothing about the 2024 team award.
  2. Office hours: VIS_FACTS.officeHours = "Monday to Friday, 9 am–7 pm" (the footer of every page, via
     visFooterFixes, which now also adds the days to the WordPress footer's own bare "9 am–7 pm" element), the
     /contact Business Hours card, the /narges Hours card and the /faq office answer;
     RealEstateAgent node gets openingHoursSpecification Mo-Fr 09:00-19:00. The HYGIENE facts record (read only by
     smoke_hygiene.cjs) gets the same value, so it states what the pages show.
  3. PerPalate: one paragraph back on /narges where claims hygiene row 56 removed it, with the cafe's current name
     and only what final-facts.md supports (role wording "co-founder" from the original; no BB Cafe link, no press
     or menu claims).
  4. Renovation hub chart: the kitchen, bathroom and basement bars (no source) go; no bar is left, so "roi" leaves
     the hub layout and the chart section is not rendered (the empty array and its comments stay in the content).
  A small VIS_ADDON record (between "VIS-ADDON:BEGIN record" / "VIS-ADDON:END record", above the visibility block)
  holds the wording for _checks/smoke_vis_addon.cjs and tells smoke_vis.cjs / smoke_hygiene.cjs that the add-on is in.

Order. Apply AFTER patch_vis_ab.py and patch_claims_hygiene.py (both are live in a9b15f9e). Units 1-3 edit lines those
two patches own (VIS_FACTS and visSiteGraph inside the VIS-AB head-core block; hygiene rows 24, 45, 46, 47 and the
HYGIENE record). Re-running either of those patches over this one would rewrite those lines, and
patch_claims_hygiene.py stops with "found 0 candidate lines" on row 24 while this add-on is in. So: to re-run vis or
hygiene, first `patch_vis_addon.py worker.js --remove`, then theirs, then this one again. Row 56's comment line and
row 44's curb-appeal comment line are left untouched on purpose (hygiene still finds them).
"""
import sys

TAG = "VIS-ADDON"

HOURS_OLD = "9 am–7 pm"
HOURS_NEW = "Monday to Friday, 9 am–7 pm"

RECORD_ANCHOR = "// VIS-AB:BEGIN head-core\n"
RECORD = '''// VIS-ADDON:BEGIN record
// Visibility add-on (2026-11-25): Narges's follow-up answers (OIH/Marketing/AI-Visibility/final-facts.md), written by
// _checks/patch_vis_addon.py. VIS_FACTS below reads award and hours from here; the page lines hold the same words as
// literal text. _checks/smoke_vis_addon.cjs checks every one of them on the rendered pages.
const VIS_ADDON = {
  // Option 2, given by Royal LePage (Narges, 2026-11-25). The 2024 team award is never mentioned.
  award: "Sales Achievement Award, Royal LePage (2022)",
  awardSentence: "She received a Sales Achievement Award from Royal LePage in 2022.",
  // Office days Monday to Friday (Narges, 2026-11-25); hours 9 am to 7 pm (Narges Q7).
  officeHours: "Monday to Friday, 9 am–7 pm",
  openingHoursSpecification: [{ "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], opens: "09:00", closes: "19:00" }],
  // PerPalate kept, cafe now called Crema House (Narges, 2026-11-25); role wording from the original paragraph.
  perPalateHtml: "Narges's entrepreneurial energy extends beyond real estate: she is also a co-founder of PerPalate Inc., the company behind the caf&eacute; Crema House.",
  // Renovation hub ROI chart: these bars had no source and were removed; with none left the chart is not rendered.
  renovationChartRemoved: ["Kitchen Renovation", "Bathroom Renovation", "Basement Finishing"],
};
// VIS-ADDON:END record
'''

NARGES_P2_HEAD = ('  <p style="color:#3a3a3c;font-size:17px;line-height:1.7;margin:0 0 20px 0">As Founder &amp; CEO of Ottawa Ideal '
                  'Homes, Narges focuses on residential and commercial real estate, luxury properties, new condominiums, '
                  'first-time buyers, investment properties, and military and RCMP relocations &mdash; a focus rooted in her '
                  'own 23 years as a Nepean resident and deep familiarity with the moves families and service members make '
                  'across the region.')

ROW56_COMMENT = "  <!-- claims hygiene row 56: paragraph removed (Rome, 2026-11-25) -->\n"
NARGES_NEXT = '  <p style="color:#3a3a3c;font-size:17px;line-height:1.7;margin:0 0 32px 0">Outside of transactions,'
PERPALATE_P = ('  <p style="color:#3a3a3c;font-size:17px;line-height:1.7;margin:0 0 20px 0">Narges\'s entrepreneurial energy '
               'extends beyond real estate: she is also a co-founder of PerPalate Inc., the company behind the caf&eacute; '
               'Crema House.</p>\n')

CHART_BARS_OLD = '''  roi: [
    { label: "Kitchen Renovation", pct: 75, note: "Roughly 70–80% of cost recouped at resale — the highest-ROI project in most Ottawa homes." },
    { label: "Bathroom Renovation", pct: 65, note: "Roughly 60–70% of cost recouped — a fast, cost-effective refresh." },
    { label: "Basement Finishing", pct: 60, note: "Roughly 50–75% of cost recouped, plus real usable square footage." },
'''
CHART_BARS_NEW = '''  roi: [
    // Kitchen Renovation, Bathroom Renovation and Basement Finishing bars removed (vis add-on, 2026-11-25): their
    // percentages had no source. No bar is left, so "roi" is out of the layout above and the chart is not rendered.
'''

# (id, item, label, old, new): old must occur exactly once (absent) or new exactly once (applied).
UNITS = [
    ("record", "1-4", "VIS_ADDON record above the visibility block", RECORD_ANCHOR, RECORD + RECORD_ANCHOR),
    ("facts-hours", "2", "VIS_FACTS.officeHours (footer of every page)",
     '  // Office hours, Narges Q7. No days stated (days still open), so no openingHours in the schema.\n  officeHours: "9 am–7 pm",\n',
     '  // Office hours: Narges Q7 + office days Monday to Friday (2026-11-25); schema openingHoursSpecification (vis add-on).\n  officeHours: VIS_ADDON.officeHours,\n'),
    ("facts-award", "1", "VIS_FACTS.personAward (Person node award)",
     '  // Awards stay off the site until Narges picks a wording.\n  personAward: "",\n',
     '  // Award option 2, given by Royal LePage (Narges, 2026-11-25); never the 2024 team award (vis add-on).\n  personAward: VIS_ADDON.award,\n'),
    ("schema-hours", "2", "RealEstateAgent node openingHoursSpecification",
     '    knowsLanguage: ["en", "fa"],\n  };\n  const brokerage = {\n',
     '    knowsLanguage: ["en", "fa"],\n    // Vis add-on (2026-11-25): office days Monday to Friday, 09:00-19:00.\n'
     '    openingHoursSpecification: VIS_ADDON.openingHoursSpecification,\n  };\n  const brokerage = {\n'),
    ("footer-comment", "2", "comment above visFooterFixes",
     '// Office hours in the scraped WordPress footer ("Monday to Friday<br>8am to 5pm") become VIS_FACTS.officeHours (no\n'
     '// days stated until Narges confirms them). Applied to the live footer in getSharedChrome (block "footer-live").\n',
     '// Office hours in the scraped WordPress footer ("Monday to Friday<br>8am to 5pm") become VIS_FACTS.officeHours\n'
     '// ("Monday to Friday, 9 am–7 pm" since the vis add-on). Applied to the live footer in getSharedChrome (block "footer-live").\n'),
    # The WordPress footer template itself now reads "9 am–7 pm" (seen 2026-11-25 on the WP origin), so the old
    # "Monday to Friday<br>8am to 5pm" rewrite above no longer fires on live: also add the days to that exact element
    # text. ">…<" keeps it to an element holding only the bare hours, so a footer that already has days is untouched.
    ("footer-wp-hours", "2", "visFooterFixes: WordPress footer's bare '9 am–7 pm' gets the days",
     '  for (const old of VIS_OLD_FOOTER_HOURS) out = out.split(old).join(escapeHtml(VIS_FACTS.officeHours));\n  return out;\n}\n',
     '  for (const old of VIS_OLD_FOOTER_HOURS) out = out.split(old).join(escapeHtml(VIS_FACTS.officeHours));\n'
     '  // Vis add-on (2026-11-25): the WordPress footer template now says just "9 am–7 pm"; state the days too.\n'
     '  for (const bare of [">9 am–7 pm<", ">9 am&#8211;7 pm<"]) out = out.split(bare).join(">" + escapeHtml(VIS_FACTS.officeHours) + "<");\n'
     '  return out;\n}\n'),
    ("contact-hours", "2", "/contact Business Hours card",
     '      <div class="info-body">9 am–7 pm</div>\n',
     '      <div class="info-body">Monday to Friday, 9 am–7 pm</div>\n'),
    ("narges-hours", "2", "/narges Hours card",
     '      <p style="color:#3a3a3c;font-size:15px;line-height:1.6;margin:0">9 am–7 pm</p>\n',
     '      <p style="color:#3a3a3c;font-size:15px;line-height:1.6;margin:0">Monday to Friday, 9 am–7 pm</p>\n'),
    ("faq-hours", "2", "/faq office hours answer",
     'K2A 1C8, and is open 9 am–7 pm. HAI',
     'K2A 1C8, and is open Monday to Friday, 9 am–7 pm. HAI'),
    ("narges-award", "1", "/narges bio paragraph 2: award sentence",
     NARGES_P2_HEAD + '</p>\n',
     NARGES_P2_HEAD + ' She received a Sales Achievement Award from Royal LePage in 2022.</p>\n'),
    ("narges-perpalate", "3", "/narges PerPalate / Crema House paragraph (after hygiene row 56's comment)",
     ROW56_COMMENT + NARGES_NEXT,
     ROW56_COMMENT + PERPALATE_P + NARGES_NEXT),
    ("chart-layout", "4", "renovation hub layout without the ROI chart",
     '  layout: ["roi", "steps", "mosaic", "journey"],\n',
     '  layout: ["steps", "mosaic", "journey"], // "roi" chart removed (vis add-on, 2026-11-25): no sourced bars left\n'),
    ("chart-bars", "4", "renovation hub ROI bars (kitchen, bathroom, basement)", CHART_BARS_OLD, CHART_BARS_NEW),
]

# The HYGIENE record line (one long JSON line) states officeHours in its facts and in rows 45-47's "after" text.
HYGIENE_PREFIX = "const HYGIENE = "


def hygiene_line(s):
    at = s.find("\n" + HYGIENE_PREFIX)
    if at == -1:
        return None
    a = at + 1
    assert s.find("\n" + HYGIENE_PREFIX, a) == -1, "HYGIENE record found twice"
    z = s.find("\n", a)
    return a, z


def hygiene_status(s):
    loc = hygiene_line(s)
    if not loc:
        return "missing"
    line = s[loc[0]:loc[1]]
    n_new, n_all = line.count(HOURS_NEW), line.count(HOURS_OLD)
    if n_all == 0:
        return "missing"
    return "applied" if n_new == n_all else ("absent" if n_new == 0 else "stale")


def hygiene_set(s, on):
    loc = hygiene_line(s)
    assert loc, "HYGIENE record not found (apply patch_claims_hygiene.py first)"
    a, z = loc
    line = s[a:z].replace(HOURS_NEW, HOURS_OLD)
    if on:
        line = line.replace(HOURS_OLD, HOURS_NEW)
    return s[:a] + line + s[z:]


def unit_status(s, u):
    _, _, _, old, new = u
    if s.count(new) == 1:
        return "applied"
    if s.count(old) == 1:
        return "absent"
    return "stale"


def check_all(s):
    out = [(u[0], u[1], u[2], unit_status(s, u)) for u in UNITS]
    out.append(("hygiene-record", "2", "HYGIENE facts record: officeHours", hygiene_status(s)))
    return out


def overall(states):
    st = [x[3] for x in states]
    if all(x == "applied" for x in st):
        return "applied"
    if all(x == "absent" for x in st):
        return "absent"
    return "partial"


def apply(s):
    bad = [x for x in check_all(s) if x[3] in ("stale", "missing")]
    assert not bad, "refusing to apply, these anchors are not in the expected state: " + ", ".join(f"{b[0]} ({b[3]})" for b in bad)
    for u in UNITS:
        if unit_status(s, u) == "absent":
            s = s.replace(u[3], u[4], 1)
    return hygiene_set(s, True)


def remove(s):
    bad = [x for x in check_all(s) if x[3] in ("stale", "missing")]
    assert not bad, "refusing to remove, these anchors are not in the expected state: " + ", ".join(f"{b[0]} ({b[3]})" for b in bad)
    for u in reversed(UNITS):
        if unit_status(s, u) == "applied":
            s = s.replace(u[4], u[3], 1)
    return hygiene_set(s, False)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    if len(args) != 1:
        print(__doc__)
        sys.exit(64)
    path = args[0]
    s = open(path, encoding="utf-8").read()
    if "--check" in flags:
        states = check_all(s)
        print("unit              item  status   what")
        for uid, item, label, st in states:
            print(f"{uid:<17} {item:<5} {st:<8} {label}")
        st = overall(states)
        print(f"{TAG} {st}: {path}")
        sys.exit({"applied": 0, "absent": 1, "partial": 2}[st])
    out = remove(s) if "--remove" in flags else apply(s)
    if out == s:
        print(f"{TAG} {'remove' if '--remove' in flags else 'apply'}: no change ({overall(check_all(s))}): {path}")
        return
    open(path, "w", encoding="utf-8").write(out)
    print(f"{TAG} {'removed from' if '--remove' in flags else 'applied to'} {path} ({overall(check_all(out))})")


if __name__ == "__main__":
    main()
