#!/usr/bin/env python3
"""NRG Agent CMA: comparable links everywhere, with an MLS(R)-site fallback (2026-12-10, Roozbeh: "any CMA report ... should have a
link for each of the comparable properties ... on the agent's website (or if it's not there, on MLS website)").

Before: sold comparables and the subject linked to the tenant's own website (2026-11-29, D7); active competition had no links;
Word and PowerPoint CMAs had no links at all (only the PDF and HTML writers read block.links).

This patch (markers CMA-MLS-LINK, all in src/b0_docs.js):
  1. agCmaMlsSiteLink / agCmaLinkNote: an ACTIVE comparable that is not on the agent's website (no website, or no numeric mlsId)
     opens on REALTOR.ca by its MLS(R) number (https://www.realtor.ca/map#ReferenceNumber=X...&view=list, checked in a browser
     2026-12-10: one result for an active number). Sold comparables never get a REALTOR.ca link: REALTOR.ca drops a listing once it
     sells (checked 2026-12-10: sold X14194308 -> "No results"), so a dead link is worse than the MLS(R) number shown as text.
  2. agCmaApplyLinks records url_src ("site" | "mls") per listing.
  3. Active competition table: MLS(R) number under the address and a link per row (same block.links the sold table uses).
  4. Method note: one sentence saying where the address links open.
  5. Word writer: table cells with a link get a real hyperlink (relationship TargetMode External), first line linked, rest after a break.
  6. PowerPoint writer: same, with hlinkClick on the run and the relationship on that slide.

Usage: python3 scripts/patch_cma_mls_links.py [--check | --remove] [path/to/b0_docs.js]   (default src/b0_docs.js)
Apply to a COPY for testing (feedback_build_on_copy_not_root); apply to src/b0_docs.js only in the deploy window.
"""
import sys, os

MARK = "CMA-MLS-LINK"
PAIRS = [
    # 1 + 2: fallback helpers and link sources
    ('function agCmaApplyLinks(sel, tpl) {\n  (sel.comps || []).concat(sel.actives || []).forEach(function(l) { l.url = agCmaLink(tpl, l.mlsId, l.mls); });\n',
     '/* CMA-MLS-LINK (2026-12-10, Roozbeh): a comparable that isn\'t on the agent\'s website opens on REALTOR.ca by its MLS\u00ae number.\n'
     '   Active listings only: REALTOR.ca drops a listing once it sells (checked 2026-12-10: a sold number gives "No results"), so a sold\n'
     '   comparable without a site page keeps its MLS\u00ae number as text rather than a dead link. */\n'
     'const AG_CMA_MLS_SITE = "https://www.realtor.ca/map#ReferenceNumber={mls}&view=list";\n'
     'function agCmaMlsSiteLink(mls) { const n = String(mls || "").trim().toUpperCase(); return /^[A-Z]{1,3}\\d{4,12}$/.test(n) ? AG_CMA_MLS_SITE.split("{mls}").join(n) : null; }\n'
     'function agCmaLinkNote(sel) {\n'
     '  const all = (sel.comps || []).concat(sel.actives || []), site = all.some(function(l) { return l.url_src === "site"; }) || !!(sel.subject && sel.subject.url), mls = (sel.actives || []).some(function(l) { return l.url_src === "mls"; });\n'
     '  if (site && mls) return " Addresses open each listing on the agent\'s website; active listings that aren\'t on it open on REALTOR.ca by MLS\u00ae number.";\n'
     '  if (site) return " Addresses open each listing on the agent\'s website.";\n'
     '  if (mls) return " Addresses of active listings open on REALTOR.ca by MLS\u00ae number; sold homes leave REALTOR.ca once they sell, so they show their MLS\u00ae number only.";\n'
     '  return "";\n'
     '}\n'
     'function agCmaApplyLinks(sel, tpl) {\n'
     '  (sel.comps || []).forEach(function(l) { l.url = agCmaLink(tpl, l.mlsId, l.mls); l.url_src = l.url ? "site" : null; });\n'
     '  (sel.actives || []).forEach(function(l) { const site = agCmaLink(tpl, l.mlsId, l.mls), mls = site ? null : agCmaMlsSiteLink(l.mls); l.url = site || mls; l.url_src = site ? "site" : mls ? "mls" : null; }); /* CMA-MLS-LINK */\n'),
    # 3: active competition table
    ('rows: actives.map(function(l) { return [l.address + (l.city ? ", " + l.city : ""), money(l.price),',
     'rows: actives.map(function(l) { return [l.address + (l.city ? ", " + l.city : "") + (l.mls ? "\\nMLS\u00ae " + l.mls : "") /* CMA-MLS-LINK */, money(l.price),'),
    ('l.km != null ? l.km.toFixed(1) : ""]; }) }, { type: "note"',
     'l.km != null ? l.km.toFixed(1) : ""]; }), links: actives.map(function(l) { return l.url ? [0, l.url] : null; }) /* CMA-MLS-LINK */ }, { type: "note"'),
    # 4: method note
    ('+ "." + truncNote;', '+ "." + truncNote + agCmaLinkNote(sel) /* CMA-MLS-LINK */;'),
    # 5: Word
    ('(o.sz ? "<w:sz w:val=\\"" + o.sz + "\\"/>" : "")',
     '(o.sz ? "<w:sz w:val=\\"" + o.sz + "\\"/>" : "") + (o.u ? "<w:u w:val=\\"single\\"/>" : "") /* CMA-MLS-LINK */'),
    ('let rid = 4, imgN = 0;',
     'let rid = 4, imgN = 0;\n'
     '  const hyper = function(t, url, sz) { const id = "rId" + (rid++); rels.push({ id: id, type: AG_OX_R + "/hyperlink", target: agXml(url), mode: "External" }); return "<w:hyperlink r:id=\\"" + id + "\\" w:history=\\"1\\">" + run(t, { color: P, u: true, sz: sz }) + "</w:hyperlink>"; }; /* CMA-MLS-LINK */'),
    ('para(run(t, { b: o.b, color: o.color, sz: o.sz }), { after: 0, jc: o.jc })',
     '(o.link ? para(hyper(String(t).split("\\n")[0], o.link, o.sz) + String(t).split("\\n").slice(1).map(function(x) { return "<w:r><w:br/></w:r>" + run(x, { sz: o.sz }); }).join(""), { after: 0, jc: o.jc }) /* CMA-MLS-LINK */ : para(run(t, { b: o.b, color: o.color, sz: o.sz }), { after: 0, jc: o.jc }))'),
    ('cell(r[ci] || "", w, { fill: ri % 2 ? "F7F8FA" : null, sz: 19, jc: align[ci] })',
     'cell(r[ci] || "", w, { fill: ri % 2 ? "F7F8FA" : null, sz: 19, jc: align[ci], link: (function(lk) { return Array.isArray(lk) && lk[0] === ci && agDocLinkOk(lk[1]) ? lk[1] : null; })((Array.isArray(b.links) ? b.links : [])[ri]) /* CMA-MLS-LINK */ })'),
    # 6: PowerPoint
    ('" dirty=\\"0\\"><a:solidFill><a:srgbClr val=\\"" + (o.color || INK) + "\\"/></a:solidFill><a:latin typeface=\\"" + (o.font || bf) + "\\"/></a:rPr>"',
     '(o.hl ? " u=\\"sng\\"" : "") + " dirty=\\"0\\"><a:solidFill><a:srgbClr val=\\"" + (o.color || INK) + "\\"/></a:solidFill><a:latin typeface=\\"" + (o.font || bf) + "\\"/>" + (o.hl ? "<a:hlinkClick r:id=\\"" + o.hl + "\\"/>" : "") /* CMA-MLS-LINK */ + "</a:rPr>"'),
    ('const tableXml = function(x, y, w, columns, rows, fs) {',
     'const tableXml = function(x, y, w, columns, rows, fs, rels, links) { /* CMA-MLS-LINK: rels + links */'),
    ('parag(t, { sz: fs, b: o.b, color: o.color, algn: o.algn })',
     '(o.url && rels ? (function() { const id = "rId" + (rels.length + 1); rels.push({ id: id, type: AG_OX_R + "/hyperlink", target: agXml(o.url), mode: "External" }); const ls = String(t).split("\\n"); return parag(ls[0], { sz: fs, color: P, algn: o.algn, hl: id }) + ls.slice(1).map(function(x) { return parag(x, { sz: fs, algn: o.algn }); }).join(""); })() /* CMA-MLS-LINK */ : parag(t, { sz: fs, b: o.b, color: o.color, algn: o.algn }))'),
    ('tc(r[ci] || "", { fill: ri % 2 ? "F4F5F7" : "FFFFFF", algn: align[ci] })',
     'tc(r[ci] || "", { fill: ri % 2 ? "F4F5F7" : "FFFFFF", algn: align[ci], url: (function(lk) { return Array.isArray(lk) && lk[0] === ci && agDocLinkOk(lk[1]) ? lk[1] : null; })((Array.isArray(links) ? links : [])[ri]) /* CMA-MLS-LINK */ })'),
    ('rows.length > 6 || b.columns.length > 5 ? 1000 : 1200);',
     'rows.length > 6 || b.columns.length > 5 ? 1000 : 1200, rels, b.links) /* CMA-MLS-LINK */;'),
]

def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    mode = "--check" if "--check" in sys.argv else "--remove" if "--remove" in sys.argv else "apply"
    path = args[0] if args else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "src", "b0_docs.js")
    text = open(path, encoding="utf-8").read()
    applied = sum(1 for _, new in PAIRS if text.count(new) == 1)
    if mode == "--check":
        print("%s: %d/%d hunks applied (%d markers) in %s" % (MARK, applied, len(PAIRS), text.count(MARK), path)); sys.exit(0 if applied in (0, len(PAIRS)) else 1)
    if mode == "--remove":
        for old, new in PAIRS:
            if text.count(new) != 1: sys.exit("not applied (hunk starting %r)" % new[:60])
            text = text.replace(new, old)
    else:
        if applied == len(PAIRS): print("already applied"); return
        for old, new in PAIRS:
            if text.count(old) != 1: sys.exit("find text occurs %d times: %r" % (text.count(old), old[:80]))
            text = text.replace(old, new)
    open(path, "w", encoding="utf-8").write(text)
    print("%s %s: %s" % (MARK, "removed" if mode == "--remove" else "applied", path))

main()
