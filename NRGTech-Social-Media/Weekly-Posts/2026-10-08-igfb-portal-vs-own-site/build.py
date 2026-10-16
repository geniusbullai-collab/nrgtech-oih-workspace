#!/usr/bin/env python3
"""IG/FB post 2026-10-08: Problem -> solution. MLS(R)/CREA DDF(R) listings on your own site vs. sending visitors to a portal.
   Single 1080x1350 PNG: headline + two stacked horizontal flow diagrams ("Without" dimmed, "With NRGTech" lit).
   Usage: python3 build.py"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "..", "_source")
sys.path.insert(0, os.path.abspath(SRC))
from build_posts import lockup, page, shot, TEAL, INDIGO

FOLDER = "Weekly-Posts/" + os.path.basename(HERE)

CSS = """
.flow{position:absolute;left:88px;right:88px;border-radius:26px;padding:34px 38px 38px}
.flow.a{top:600px;background:rgba(17,17,19,.55);border:1px dashed rgba(255,255,255,.2)}
.flow.b{top:900px;background:rgba(17,17,19,.92);border:1px solid rgba(79,167,184,.55);box-shadow:0 0 70px -22px var(--teal)}
.lbl{font-family:var(--mono);font-weight:600;font-size:21px;letter-spacing:.18em;text-transform:uppercase;color:var(--muted)}
.flow.b .lbl{color:var(--teal)}
.row{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:26px}
.node{height:104px;display:flex;align-items:center;justify-content:center;gap:12px;border-radius:20px;padding:0 22px;
      font-weight:700;font-size:30px;letter-spacing:-.02em;white-space:nowrap;flex:0 0 auto}
.node svg{flex:none;width:32px;height:32px}
.flow.a .node{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.14);color:var(--text2)}
.flow.a .node.out{border-style:dashed;color:var(--muted)}
.flow.a .node.end{background:rgba(255,255,255,.02);border-style:dashed;color:var(--muted)}
.flow.b .node{background:rgba(79,167,184,.08);border:1px solid rgba(79,167,184,.45);color:var(--text)}
.flow.b .node.end{background:var(--teal);border-color:var(--teal);color:#04141a;box-shadow:0 0 36px -8px var(--teal)}
.arr{flex:none;width:40px;height:40px}
.flow.a .arr{opacity:.45}
"""

def arrow(c):
    return (f'<svg class="arr" viewBox="0 0 44 44" fill="none" stroke="{c}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">'
            f'<path d="M6 22h30"/><path d="M26 12l10 10-10 10"/></svg>')

def ico(kind, c):
    s = f'fill="none" stroke="{c}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"'
    if kind == "site":      # browser window
        return f'<svg viewBox="0 0 36 36" {s}><rect x="4" y="7" width="28" height="22" rx="4"/><path d="M4 14h28"/><circle cx="9" cy="10.5" r="1" fill="{c}"/><circle cx="13" cy="10.5" r="1" fill="{c}"/></svg>'
    if kind == "exit":      # arrow leaving a box
        return f'<svg viewBox="0 0 36 36" {s}><path d="M15 6H8a3 3 0 0 0-3 3v18a3 3 0 0 0 3 3h7"/><path d="M14 18h17"/><path d="M25 12l6 6-6 6"/></svg>'
    if kind == "search":    # magnifier
        return f'<svg viewBox="0 0 36 36" {s}><circle cx="15.5" cy="15.5" r="9.5"/><path d="M23 23l8 8"/></svg>'
    if kind == "person":
        return f'<svg viewBox="0 0 36 36" {s}><circle cx="18" cy="12" r="6.5"/><path d="M6 31c1.5-7 6-10 12-10s10.5 3 12 10"/></svg>'
    return ""

def flow(cls, label, nodes, arrow_colour):
    parts = []
    for i, (txt, kind, extra) in enumerate(nodes):
        if i: parts.append(arrow(arrow_colour))
        col = "#04141a" if extra == "end" and cls == "b" else ("#a1a1a6" if cls == "a" else TEAL)
        parts.append(f'<div class="node {extra}">{ico(kind, col)}<span>{txt}</span></div>')
    return f'<div class="flow {cls}"><div class="lbl">{label}</div><div class="row">{"".join(parts)}</div></div>'

def post():
    body = f"""
    <div class="top">{lockup()}<div class="tag">Listings on your site</div></div>
    <div style="position:absolute;left:88px;right:88px;top:196px">
      <div class="eyebrow">MLS&reg; &amp; CREA DDF&reg;</div>
      <h1 style="font-size:84px;margin-top:24px">Every visitor you send to a portal is a lead <span class="grad">you hand away.</span></h1>
    </div>
    {flow("a", "Without", [("Your site", "site", ""), ("Portal", "exit", "out"), ("Their lead", "person", "end")], "#a1a1a6")}
    {flow("b", "With NRGTech", [("Your site", "site", ""), ("MLS&reg; search", "search", ""), ("Your lead", "person", "end")], TEAL)}
    <div class="bot"><div class="url">nrgtech.ca</div></div>"""
    return page(1080, 1350, body, CSS)

if __name__ == "__main__":
    shot(post(), f"{FOLDER}/NRGTech-portal-vs-own-site-1080x1350.png", 1080, 1350)
