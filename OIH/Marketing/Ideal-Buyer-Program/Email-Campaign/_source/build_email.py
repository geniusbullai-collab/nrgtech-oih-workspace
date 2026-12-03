#!/usr/bin/env python3
"""Builds the Ottawa Ideal Homes "Ideal Buyer Program" launch email from email.tpl.html.
   Words come from ../copy.md (Content, 2026-12-01) and are used verbatim; this script only lays them out.
   Outputs (next to this folder):
     ibp-launch.html        Mailchimp-ready (Campaign -> Code your own -> Paste in code), live image URLs + merge tags
     ibp-launch.txt         plain-text alternative (section 6 of copy.md, verbatim)
     ibp-launch-fa.html     same email + the optional Persian P.S. block under the sign-off (Persian-speaking segment only)
     ibp-launch-fa.txt      plain text with the Persian P.S.
     _preview/*.html        local previews with sample merge values (rendered to PNG by render_previews.sh)
   Usage: python3 build_email.py"""
import os, re

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.dirname(HERE)
MEDIA = "https://ottawaidealhomes.ca/media"          # brand photos + logo already served live from KV
CAMPAIGN = "ibp-launch-2026-12"
PREHEADER = "After closing, $2,000 in gift cards for the sofa, the paint or the movers."
CALENDLY = "https://calendly.com/ottawaidealhomes/consultation?a1=Ideal%20Buyer%20Program"   # a1 stays first (copy.md §2)
INK, SLATE, FOG, LINE = "#1D1D1F", "#6E6E73", "#F5F5F7", "#E5E5EA"
FNAME = "*|IF:FNAME|**|FNAME|**|ELSE:|*there*|END:IF|*"   # "Hello there," when the contact has no first name

def link(name, target):
    sep = "&amp;" if "?" in target else "?"
    return f"{target}{sep}utm_source=mailchimp&amp;utm_medium=email&amp;utm_campaign={CAMPAIGN}&amp;utm_content={name}"

def button(name, label, target=CALENDLY):
    """Primary pill: off-black fill, white text (VML fallback for Outlook)."""
    href = link(name, target)
    return (
        '<!--[if mso]>'
        f'<v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="{href}" style="height:52px;v-text-anchor:middle;width:280px;" arcsize="50%" stroke="f" fillcolor="{INK}">'
        f'<w:anchorlock/><center style="color:#ffffff;font-family:Arial,sans-serif;font-size:16px;font-weight:bold;">{label}</center></v:roundrect>'
        '<![endif]-->'
        '<!--[if !mso]><!-->'
        f'<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="btn-table" style="border-collapse:separate;"><tr><td class="btn" bgcolor="{INK}" style="background-color:{INK};border-radius:980px;">'
        f'<a href="{href}" class="sans" style="display:inline-block;padding:16px 30px;font-size:16px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:980px;letter-spacing:-0.1px;">{label}</a>'
        '</td></tr></table>'
        '<!--<![endif]-->'
    )

def button2(name, label, target):
    """Secondary pill: white, 1px off-black outline, off-black text (text-style button, copy.md §3.6)."""
    href = link(name, target)
    return (
        '<!--[if mso]>'
        f'<v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="{href}" style="height:50px;v-text-anchor:middle;width:300px;" arcsize="50%" strokecolor="{INK}" strokeweight="1px" fillcolor="#ffffff">'
        f'<w:anchorlock/><center style="color:{INK};font-family:Arial,sans-serif;font-size:15px;font-weight:bold;">{label}</center></v:roundrect>'
        '<![endif]-->'
        '<!--[if !mso]><!-->'
        f'<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="btn-table" style="border-collapse:separate;"><tr><td class="btn btn2" bgcolor="#ffffff" style="background-color:#ffffff;border:1px solid {INK};border-radius:980px;">'
        f'<a href="{href}" class="sans" style="display:inline-block;padding:14px 28px;font-size:15px;line-height:20px;font-weight:600;color:{INK};text-decoration:none;border-radius:980px;">{label}</a>'
        '</td></tr></table>'
        '<!--<![endif]-->'
    )

# 3.3 four small tiles (labels from the design note; no icon images so the card reads with images off)
TILES = ["Furniture", "Home improvement", "Moving", "Cleaning"]
def tile_td(label):
    return ('<td width="50%" valign="middle" align="center" bgcolor="#ffffff" class="tile" '
            'style="background-color:#ffffff;border-radius:12px;padding:12px 8px;">'
            f'<div class="sans" style="font-size:13px;line-height:17px;font-weight:600;color:{INK};">{label}</div></td>')
def pair(a, b):
    return ('<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;border-spacing:0;"><tr>'
            + tile_td(a) + '<td width="8" style="width:8px;font-size:1px;line-height:1px;">&nbsp;</td>' + tile_td(b) + '</tr></table>')
def tiles():
    return ('<tr><td class="stack" width="50%" valign="top" style="padding:0 4px 0 0;">' + pair(*TILES[:2]) + '</td>'
            '<td class="stack" width="50%" valign="top" style="padding:0 0 0 4px;">' + pair(*TILES[2:]) + '</td></tr>')

# 3.4 who qualifies (verbatim)
QUALIFY = [
    "You sign an exclusive Buyer Representation Agreement with Royal LePage Team Realty naming me, with the program schedule attached, before any offer and by March 31, 2027.",
    "Your purchase is a residential home in the Ottawa area at $500,000 or more.",
    "Your lender permits it; I give you a one-page note to share with them.",
]
def qualify():
    rows = []
    for i, t in enumerate(QUALIFY):
        top = "" if i == 0 else f"border-top:1px solid {LINE};"
        rows.append(f'<tr><td class="sans" style="padding:14px 0;{top}font-size:15.5px;line-height:1.55;color:{INK};">{t}</td></tr>')
    return "".join(rows)

# 3.5 three steps (verbatim)
STEPS = [
    ("Book a free consultation.", "Thirty minutes about your budget, timeline and neighbourhoods. No obligation."),
    ("Sign the agreement.", "The Buyer Representation Agreement, with the Ideal Buyer Program schedule attached."),
    ("Close, then choose your gift.", "Within 30 days, I buy the gift card and bring it to you."),
]
def steps():
    tds = []
    for i, (t, d) in enumerate(STEPS):
        tds.append('<td class="stack step" width="32%" valign="top" style="padding:0 0 4px 0;">'
                   f'<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="30" style="width:30px;border-collapse:separate;"><tr><td align="center" valign="middle" width="30" height="30" bgcolor="{INK}" class="sans" '
                   f'style="width:30px;height:30px;border-radius:15px;font-size:13px;font-weight:700;color:#ffffff;text-align:center;">{i+1}</td></tr></table>'
                   f'<div class="sans" style="margin-top:12px;font-size:15.5px;line-height:1.35;font-weight:700;color:{INK};letter-spacing:-0.2px;">{t}</div>'
                   f'<div class="sans" style="margin-top:6px;font-size:14px;line-height:1.55;color:{SLATE};">{d}</div></td>')
        if i < 2: tds.append('<td class="stack hide-m" width="2%" style="font-size:1px;line-height:1px;">&nbsp;</td>')
    return '<tr>' + "".join(tds) + '</tr>'

# 4. optional Persian P.S. (verbatim from copy.md §4), right-to-left, only in the -fa variant
PERSIAN_LINES = [
    "پ.ن. برای دوستان فارسی‌زبان: اگر در حال خرید خانه در اتاوا هستید، در برنامهٔ Ideal Buyer یک هدیهٔ ۲٬۰۰۰ دلاری «به خانه خوش آمدید» به‌صورت کارت هدیه، پس از انتقال سند، به شما می‌دهم.",
    "شرط آن قرارداد نمایندگی خریدار با من تا ۳۱ مارس ۲۰۲۷ و خرید خانهٔ مسکونی ۵۰۰٬۰۰۰ دلار به بالا در منطقهٔ اتاوا است؛ شرایط کامل در ottawaidealhomes.ca/buyers/terms.",
    "خوشحال می‌شوم به فارسی هم صحبت کنیم؛ کافی است به همین ایمیل پاسخ دهید.",
]
def persian():
    ps = "".join(f'<p class="fa" dir="rtl" style="margin:0 0 10px 0;font-size:15px;line-height:1.9;color:{INK};text-align:right;direction:rtl;unicode-bidi:embed;">{l}</p>' for l in PERSIAN_LINES)
    return ('\n    <!-- OPTIONAL PERSIAN P.S. (Persian-speaking segment only) START -->\n'
            f'    <tr><td class="px" dir="rtl" style="padding:0 32px 30px;" bgcolor="#FFFFFF">\n'
            f'      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="{FOG}" style="background-color:{FOG};border-radius:16px;border-collapse:separate;"><tr><td dir="rtl" style="padding:20px 22px 12px;">{ps}</td></tr></table>\n'
            '    </td></tr>\n'
            '    <!-- OPTIONAL PERSIAN P.S. END -->\n')

def expand(src, media, with_persian):
    src = src.replace("%%PREHEADER%%", PREHEADER).replace("%%MEDIA%%", media).replace("%%FNAME%%", FNAME)
    src = src.replace("%%TILES%%", tiles()).replace("%%QUALIFY%%", qualify()).replace("%%STEPS%%", steps())
    src = src.replace("%%PERSIAN%%", persian() if with_persian else "")
    src = re.sub(r"%%BUTTON:([a-z-]+):([^%]+)%%", lambda m: button(m.group(1), m.group(2)), src)
    src = re.sub(r"%%BUTTON2:([a-z-]+):([^%]+)%%", lambda m: button2(m.group(1), m.group(2), "https://ottawaidealhomes.ca/buyer-guide"), src)
    src = re.sub(r"%%L:([a-z-]+):([^%]+)%%", lambda m: link(m.group(1), m.group(2)), src)
    assert "%%" not in src, re.findall(r"%%[^%]+%%", src)[:3]
    return src

def plain_text():
    """Section 6 of copy.md, verbatim (between the ``` fences)."""
    md = open(os.path.join(OUT, "copy.md"), encoding="utf-8").read()
    m = re.search(r"## 6\. Plain-text version\s*```\n(.*?)```", md, re.S)
    assert m, "plain-text block not found in copy.md"
    txt = m.group(1).replace("Hello *|FNAME|*,", f"Hello {FNAME},")
    fa = txt.replace("\n--\n", "\n" + "\n".join(PERSIAN_LINES) + "\n\n--\n", 1)
    return txt, fa

SAMPLE = {"*|ARCHIVE|*": "#", "*|UNSUB|*": "https://ottawaidealhomes.us18.list-manage.com/unsubscribe?u=0123456789abcdef0123456789&id=dda72f5c4b&t=b&e=0123456789abcdef0123456789abcdef&c=abc", "*|LIST:ADDRESSLINE|*": "[Mailing address, filled in by Mailchimp]", FNAME: "Sara"}
def build():
    tpl = open(os.path.join(HERE, "email.tpl.html"), encoding="utf-8").read()
    sizes = {}
    for suffix, fa in (("", False), ("-fa", True)):
        html = expand(tpl, MEDIA, fa)
        path = os.path.join(OUT, f"ibp-launch{suffix}.html")
        open(path, "w", encoding="utf-8").write(html)
        sizes[f"ibp-launch{suffix}.html"] = len(html.encode()) / 1024
        pv = html
        for k, v in SAMPLE.items(): pv = pv.replace(k, v)
        os.makedirs(os.path.join(OUT, "_preview"), exist_ok=True)
        open(os.path.join(OUT, "_preview", f"preview{suffix}.html"), "w", encoding="utf-8").write(pv)
    txt, fa = plain_text()
    open(os.path.join(OUT, "ibp-launch.txt"), "w", encoding="utf-8").write(txt)
    open(os.path.join(OUT, "ibp-launch-fa.txt"), "w", encoding="utf-8").write(fa)
    return sizes

if __name__ == "__main__":
    for k, v in build().items(): print(f"{k}: {v:.1f} KB (limit 60 KB; Gmail clips at 102 KB)")
