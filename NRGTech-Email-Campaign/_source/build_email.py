#!/usr/bin/env python3
"""Builds the Ottawa-agents intro email.
   Outputs (next to this folder):
     ottawa-agents-intro.html   Mailchimp-ready (paste into 'Code your own' -> 'Paste in code'), uses production image URLs + merge tags
     ottawa-agents-intro.txt    plain-text alternative
     _preview/preview.html      local preview (merge tags filled with sample values, local images)
   Usage: python3 build_email.py"""
import os, re, html

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.dirname(HERE)
SITE = "https://nrgtech.ca"
CAMPAIGN = "ottawa-agents-intro-2026-09"
PREHEADER = "A free 2-minute AI assessment shows what your website, CRM and follow-up are missing."
TEAL, INDIGO = "#4fa7b8", "#7c8ce0"

def link(name, target):
    url = target if target.startswith("http") else SITE + target
    sep = "&amp;" if "?" in url else "?"
    return f"{url}{sep}utm_source=mailchimp&amp;utm_medium=email&amp;utm_campaign={CAMPAIGN}&amp;utm_content={name}"

def button(name, label):
    href = link(name, "/nrg-ai")
    return (
        '<!--[if mso]>'
        f'<v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="{href}" style="height:54px;v-text-anchor:middle;width:300px;" arcsize="50%" stroke="f" fillcolor="{TEAL}">'
        f'<w:anchorlock/><center style="color:#03151b;font-family:Arial,sans-serif;font-size:16px;font-weight:bold;">{label} &rarr;</center></v:roundrect>'
        '<![endif]-->'
        '<!--[if !mso]><!-->'
        f'<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="btn-table" style="border-collapse:separate;"><tr><td class="btn" bgcolor="{TEAL}" style="background-color:{TEAL};border-radius:980px;">'
        f'<a href="{href}" class="sans" style="display:inline-block;padding:17px 34px;font-size:16px;line-height:20px;font-weight:700;color:#03151b;text-decoration:none;border-radius:980px;letter-spacing:-0.1px;">{label} &rarr;</a>'
        '</td></tr></table>'
        '<!--<![endif]-->'
    )

STEPS = [
    ("Lead arrives", "Website, landing page or ad, with CASL-compliant consent captured."),
    ("Routed", "The CRM assigns it to the right agent; team inbox and call tracking log every touch."),
    ("Followed up", "Automated email and SMS sequences, so follow-up actually happens."),
    ("Marketed to", "Content, social, Google and Meta ads and retargeting keep you in front of them."),
    ("Measured", "Attribution, monthly reporting and ROI by channel show what&rsquo;s working."),
]
def steps():
    rows = []
    for i, (t, d) in enumerate(STEPS):
        col = TEAL if i % 2 == 0 else INDIGO
        last = i == len(STEPS) - 1
        rows.append(
            '<tr>'
            f'<td width="52" valign="top" style="padding:0 16px {0 if last else 18}px 0;">'
            f'<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="36" style="width:36px;border-collapse:separate;"><tr><td align="center" valign="middle" width="36" height="36" bgcolor="#0a0a0c" class="mono" '
            f'style="width:36px;height:36px;border:1.5px solid {col};border-radius:18px;font-size:12.5px;font-weight:600;color:{col};text-align:center;">{i+1:02d}</td></tr></table></td>'
            f'<td valign="top" style="padding:0 0 {0 if last else 18}px 0;">'
            f'<div class="sans" style="font-size:17px;line-height:22px;font-weight:700;color:#f5f5f7;letter-spacing:-0.2px;">{t}</div>'
            f'<div class="sans" style="margin-top:3px;font-size:14.5px;line-height:1.55;color:#a1a1a6;">{d}</div></td>'
            '</tr>')
    return "".join(rows)

TILES = [
    ("Website &amp; MLS search", "A custom site with MLS/IDX search (sale and rental listings) and landing pages that convert."),
    ("CRM &amp; automation", "Every lead captured, routed and followed up, with email and SMS sequences and a shared team inbox."),
    ("SEO &amp; GEO", "Found on Google &mdash; and cited by AI search, where buyers increasingly ask first."),
    ("Marketing &amp; ads", "Blog, social and email content, plus Google and Meta ads, handled for you."),
]
def tile_td(title, body):
    return ('<td class="stack tile" width="49%" valign="top" bgcolor="#151518" '
            'style="background-color:#151518;border:1px solid #26262a;border-radius:14px;padding:18px 18px 20px;">'
            f'<div class="sans" style="font-size:16px;line-height:21px;font-weight:700;color:#f5f5f7;letter-spacing:-0.2px;">{title}</div>'
            f'<div class="sans" style="margin-top:7px;font-size:14px;line-height:1.55;color:#a9a9ae;">{body}</div></td>')
GAP = '<td class="stack hide-m" width="12" style="width:12px;font-size:1px;line-height:1px;">&nbsp;</td>'
def tiles():
    rows = []
    for i in (0, 2):
        rows.append('<tr>' + tile_td(*TILES[i]) + GAP + tile_td(*TILES[i+1]) + '</tr>')
        if i == 0: rows.append('<tr><td colspan="3" class="hide-m" style="height:12px;line-height:12px;font-size:1px;">&nbsp;</td></tr>')
    return "".join(rows)

MINIS = [("01", "Take the free 2-minute AI assessment"), ("02", "Get a tailored plan within 24 hours"), ("03", "See it live in a demo")]
def minis():
    tds = []
    for i, (n, txt) in enumerate(MINIS):
        tds.append('<td class="stack tile" width="32%" valign="top" bgcolor="#111113" '
                   'style="background-color:#111113;border:1px solid #232326;border-radius:14px;padding:16px 16px 18px;">'
                   f'<div class="mono" style="font-size:12px;line-height:16px;letter-spacing:1.6px;color:{TEAL};font-weight:600;">{n}</div>'
                   f'<div class="sans" style="margin-top:7px;font-size:15px;line-height:1.4;font-weight:700;color:#f5f5f7;letter-spacing:-0.15px;">{txt}</div></td>')
        if i < 2: tds.append('<td class="stack hide-m" width="10" style="width:10px;font-size:1px;line-height:1px;">&nbsp;</td>')
    return '<tr>' + "".join(tds) + '</tr>'

def checks(items):
    return "".join(
        '<tr><td width="24" valign="top" class="sans" style="padding:0 0 9px 0;font-size:15px;line-height:22px;color:#4fa7b8;font-weight:700;">&#10003;</td>'
        f'<td valign="top" class="sans" style="padding:0 0 9px 0;font-size:15.5px;line-height:22px;color:#f5f5f7;font-weight:600;">{it}</td></tr>'
        for it in items.split("|"))

def expand(src, img_base, root):
    src = src.replace("%%PREHEADER%%", PREHEADER).replace("%%IMG_BASE%%", img_base).replace("%%ROOT%%", root)
    src = src.replace("%%STEPS%%", steps())
    src = re.sub(r"%%BUTTON:([a-z-]+):([^%]+)%%", lambda m: button(m.group(1), m.group(2)), src)
    src = src.replace("%%TILES%%", tiles()).replace("%%MINIS%%", minis())
    src = re.sub(r"%%CHECKS:([^%]+)%%", lambda m: checks(m.group(1)), src)
    src = re.sub(r"%%L:([a-z-]+):([^%]+)%%", lambda m: link(m.group(1), m.group(2)), src)
    assert "%%" not in src, re.findall(r"%%[^%]+%%", src)[:3]
    return src

TXT = f"""NRGTech | Real Estate's Digital Foundation
View in your browser: *|ARCHIVE|*

FOR OTTAWA REAL ESTATE AGENTS

WHERE DO YOUR LEADS GO AFTER THEY FILL OUT YOUR FORM?

Many agent websites stop at lead capture. NRGTech builds what happens next: routing, follow-up, marketing and reporting, so no Ottawa lead goes cold.

Start your free assessment (2 minutes, tailored plan within 24 hours, pay nothing until you've confirmed it):
{SITE}/nrg-ai?utm_source=mailchimp&utm_medium=email&utm_campaign={CAMPAIGN}&utm_content=hero-cta

---

AFTER THE LEAD ARRIVES: FIVE STEPS DECIDE WHETHER A LEAD BECOMES A CLIENT

1. Lead arrives - website, landing page or ad, with CASL-compliant consent captured.
2. Routed - the CRM assigns it to the right agent; team inbox and call tracking log every touch.
3. Followed up - automated email and SMS sequences, so follow-up actually happens.
4. Marketed to - content, social, Google and Meta ads and retargeting keep you in front of them.
5. Measured - attribution, monthly reporting and ROI by channel show what's working.

Many platforms stop at step 1. We build all five, as one connected system.

---

EVERYTHING YOUR BUSINESS RUNS ON, BUILT FOR CANADIAN REAL ESTATE

* Website & MLS search - a custom site with MLS/IDX search (sale and rental listings) and landing pages that convert.
* CRM & automation - every lead captured, routed and followed up, with email and SMS sequences and a shared team inbox.
* SEO & GEO - found on Google, and cited by AI search, where buyers increasingly ask first.
* Marketing & ads - blog, social and email content, plus Google and Meta ads, handled for you.

AI in every layer: NRG AI turns a website visitor into a tailored plan in minutes. HAI builds full home valuations from live MLS data, and our valuation engine reviews its own accuracy every night.

See what fits your business:
{SITE}/nrg-ai?utm_source=mailchimp&utm_medium=email&utm_campaign={CAMPAIGN}&utm_content=mid-cta

---

BUILT FOR A REAL PRACTICE FIRST

Full disclosure: I'm an Ottawa agent too. I built this platform for my own practice, Ottawa Ideal Homes, because nothing on the market was built for how Canadian real estate works - then opened it up to other agents, teams and brokerages.

- Narges Shahsavarani, Founder, NRGTech - Ottawa Realtor

Running today at Ottawa Ideal Homes: an AI home-valuation assistant, a custom CRM and admin hub, MLS and commercial data feeds, and a 60+ article buyer and seller resource library.
See it live: https://ottawaidealhomes.ca?utm_source=mailchimp&utm_medium=email&utm_campaign={CAMPAIGN}&utm_content=oih-link

---

SEE YOUR PLAN BEFORE YOU PAY ANYTHING

01 Take the free 2-minute AI assessment
02 Get a tailored plan within 24 hours
03 See it live in a demo

You pay nothing until you've seen your plan and confirmed it. And third-party costs, like your CRM platform fee and ad spend, are passed through at cost, with no markup.

Start your free assessment:
{SITE}/nrg-ai?utm_source=mailchimp&utm_medium=email&utm_campaign={CAMPAIGN}&utm_content=close-cta

Solo agent, growing team or brokerage? See what fits you: {SITE}/solutions?utm_source=mailchimp&utm_medium=email&utm_campaign={CAMPAIGN}&utm_content=solutions-link

P.S. Prefer to talk to a person first? Just reply to this email - it comes straight to our team.

---
NRGTech | Real Estate's Digital Foundation
Ontario, Canada | info@nrgtech.ca | nrgtech.ca

*|LIST:DESCRIPTION|*

Unsubscribe: *|UNSUB|*
Update your preferences: *|UPDATE_PROFILE|*

*|LIST:COMPANY|*
*|LIST:ADDRESS|*
"""

def build():
    tpl = open(os.path.join(HERE, "email.tpl.html"), encoding="utf-8").read()
    prod = expand(tpl, SITE + "/email", SITE)
    open(os.path.join(OUT, "ottawa-agents-intro.html"), "w", encoding="utf-8").write(prod)
    open(os.path.join(OUT, "ottawa-agents-intro.txt"), "w", encoding="utf-8").write(TXT)
    # local preview: sample merge values + local images
    os.makedirs(os.path.join(OUT, "_preview"), exist_ok=True)
    img = "file://" + os.path.join(OUT, "images")
    pv = expand(tpl, img, "file://" + os.path.join(OUT, "images", "_preview_only"))
    for tag, val in {"*|ARCHIVE|*": "#", "*|UNSUB|*": "#", "*|UPDATE_PROFILE|*": "#", "*|LIST:COMPANY|*": "NRGTech",
                     "*|HTML:LIST_ADDRESS_HTML|*": "[Your mailing address, filled in by Mailchimp]",
                     "*|LIST:DESCRIPTION|*": "You&rsquo;re receiving this because your professional contact details are publicly listed as an Ottawa real estate agent and this message is about your business. [Permission reminder, filled in by Mailchimp]"}.items():
        pv = pv.replace(tag, val)
    open(os.path.join(OUT, "_preview", "preview.html"), "w", encoding="utf-8").write(pv)
    pv2 = pv.replace("file://" + os.path.join(OUT, "images"), "http://127.0.0.1:8791/images")   # for the browser pane (http origin can't load file:// images)
    open(os.path.join(OUT, "_preview", "preview_http.html"), "w", encoding="utf-8").write(pv2)
    return len(prod.encode())

if __name__ == "__main__":
    n = build()
    print(f"ottawa-agents-intro.html: {n/1024:.1f} KB (Gmail clips at 102 KB)")
