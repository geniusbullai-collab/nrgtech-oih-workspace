#!/usr/bin/env python3
"""Track A5: admin Waitlist + Customers tabs, MLS feed tracker, 2027 price card on inquiries (src/a5_admin.js).
Re-runnable: the A5 block is replaced on every run; hooks are added once."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
code = open(os.path.join(ROOT, "src", "a5_admin.js"), encoding="utf-8").read().rstrip()
START, END = "/* A5_ADMIN_START */", "/* A5_ADMIN_END */"
block = START + "\n" + code + "\n" + END + "\n"
if START in src:
    src = src[:src.index(START)] + block + src[src.index(END) + len(END) + 1:]
    print("A5 block refreshed")
else:
    anchor = "/* A4B_PROPOSALS_END */\n"
    assert src.count(anchor) == 1
    src = src.replace(anchor, anchor + block, 1)
    print("A5 block inserted")

def once(marker, old, new, label):
    global src
    if marker in src:
        return
    assert src.count(old) == 1, "anchor: " + label
    src = src.replace(old, new, 1)
    print(label)

once("const a5Response = await routeA5Admin(",
     '      if (path === "/admin/subscribers") {\n',
     '      const a5Response = await routeA5Admin(request, env, session, path);\n      if (a5Response) return a5Response;\n      if (path === "/admin/subscribers") {\n',
     "admin router hook added")
once('{ key: "waitlist", href: "/admin/waitlist"',
     '    { key: "subscribers", href: "/admin/subscribers", label: "Subscribers" },\n',
     '    { key: "customers", href: "/admin/customers", label: "Customers" },\n    { key: "waitlist", href: "/admin/waitlist", label: "Waitlist" },\n    { key: "subscribers", href: "/admin/subscribers", label: "Subscribers" },\n',
     "sidebar links added")
once('{ key: "googleads", href: "/admin/google-ads"',
     '    { key: "draw", href: "/admin/draw", label: "Draw" },\n',
     '    { key: "googleads", href: "/admin/google-ads", label: "Google Ads" },\n    { key: "draw", href: "/admin/draw", label: "Draw" },\n',
     "Google Ads sidebar link added")
once("${a5InquiryPriceCard(proposalJson)}",
     "        ${remindersCardHtml}\n",
     "        ${remindersCardHtml}\n        ${a5InquiryPriceCard(proposalJson)}\n",
     "price card on inquiries")
# 2026-11-25: attach the MLS® cover before the inquiry page renders the price card (async lookup; the card itself stays sync).
once("await a5ApplyPriceCover(env, proposal, proposalJson);",
     "  try { proposalJson = proposal.proposal_json ? JSON.parse(proposal.proposal_json) : null; } catch (e) {}\n",
     "  try { proposalJson = proposal.proposal_json ? JSON.parse(proposal.proposal_json) : null; } catch (e) {}\n  try { await a5ApplyPriceCover(env, proposal, proposalJson); } catch (e) {} /* A5 price card: MLS cover */\n",
     "price card MLS cover hook")
open(W, "w", encoding="utf-8").write(src)
