#!/usr/bin/env python3
"""Fill the 13 bracket placeholders on /buyers/terms (Ideal Buyer Program terms v3.1).

Values from Roozbeh, 2026-12-07 (Narges's answers): title REALTOR(R); approval by the brokerage,
Royal LePage Team Realty, given verbally (so no "in writing" and no approval date on the page);
office 1723 Carling Avenue, Ottawa, ON K2A 1C8; phone (613) 263-4943; version 3.1, effective
November 11, 2026 (the day v3.1 went live); last updated December 7, 2026.

Usage: python3 _checks/patch_ibp_terms_fill.py <worker file>   (re-runnable: no-op once applied)
"""
import sys
path = sys.argv[1] if len(sys.argv) > 1 else "worker.js"
s = open(path, encoding="utf-8").read()
if 'ph("[' not in s and "IBP terms filled 2026-12-07" in s:
    print("patch_ibp_terms_fill: already applied, nothing to do"); sys.exit(0)

ADDR = "1723 Carling Avenue, Ottawa, ON K2A 1C8"
PHONE = '<a href="tel:+16132634943" style="color:#1d1d1f">(613) 263-4943</a>'
R = [
    # header meta line
    ('Effective ${ph("[Effective date]")} &middot; Last updated ${ph("[Date]")} &middot; Offered by Narges Shahsavarani, ${ph("[Registered title: Salesperson / Broker]")}, Royal LePage Team Realty, Brokerage. Program approved in writing by the Broker of Record on ${ph("[Approval date]")}.</p>',
     'Effective November 11, 2026 &middot; Last updated December 7, 2026 &middot; Offered by Narges Shahsavarani, REALTOR&reg;, Royal LePage Team Realty, Brokerage, with the brokerage&rsquo;s approval.</p><!-- IBP terms filled 2026-12-07 -->'),
    # "still confirming" note goes away
    ('\n    <p class="ibp-note">Items shown in brackets are decisions the Broker of Record is still confirming. They will be filled in before the program takes its first agreement; nothing in brackets is a promise yet.</p>', ''),
    # FAQ: who do I talk to
    ('the Broker of Record at Royal LePage Team Realty, ${ph("[Broker name, phone, email]")}.</p>',
     'Royal LePage Team Realty, Brokerage, ' + ADDR + ', ' + PHONE + '.</p>'),
    # who stands behind it
    ('Narges Shahsavarani, ${ph("[Registered title]")} &middot; <a href="mailto:',
     'Narges Shahsavarani, REALTOR&reg; &middot; <a href="mailto:'),
    ('Royal LePage Team Realty, Brokerage &middot; ${ph("[Office address]")} &middot; ${ph("[Office phone]")}</p>',
     'Royal LePage Team Realty, Brokerage &middot; ' + ADDR + ' &middot; ' + PHONE + '</p>'),
    ('<p class="v">${ph("[Broker of Record name]")}, Broker of Record, on ${ph("[Approval date]")}</p>',
     '<p class="v">Royal LePage Team Realty, Brokerage</p>'),
    ('Version ${ph("[3.0]")}, effective ${ph("[Effective date]")}.',
     'Version 3.1, effective November 11, 2026.'),
    # ad-disclosure footer line
    ('by Narges Shahsavarani, ${ph("[Registered title]")}, within 30 days',
     'by Narges Shahsavarani, REALTOR&reg;, within 30 days'),
]
for old, new in R:
    n = s.count(old)
    if n != 1:
        sys.exit(f"patch_ibp_terms_fill: expected 1 match, found {n}: {old[:70]!r}")
    s = s.replace(old, new)
left = s.count('ph("[')
if left:
    sys.exit(f"patch_ibp_terms_fill: {left} placeholder call(s) still present")
open(path, "w", encoding="utf-8").write(s)
print("patch_ibp_terms_fill: applied 8 replacements, 0 placeholders left")
