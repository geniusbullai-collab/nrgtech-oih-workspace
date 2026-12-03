#!/usr/bin/env python3
"""Builds the NRG Agent introduction email (NRGTech light kit) from ../copy.md's words.
   Outputs (next to this folder):
     nrg-agent-intro.html       Mailchimp-ready (Campaigns -> Code your own -> Paste in code); production image URLs + merge tags
     nrg-agent-intro.txt        plain-text alternative (copy.md section 3, verbatim)
     _preview/preview.html      local preview (merge tags filled with sample values, local images) used by render_previews.sh
   Usage: python3 build_email.py       (run build_images.py first if images/today-phone-400.jpg is missing)"""
import os, re

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.dirname(HERE)
SITE = "https://nrgtech.ca"
CAMPAIGN = "nrg-agent-intro-2026-12"
PREHEADER = "Drafts, briefs, comps and texts, each one a tap from sent. 14-day free trial, no card."
TEAL_INK, TEAL, INDIGO = "#1f7d90", "#4fa7b8", "#6b79d6"
INK, INK2, MUTED, LINE = "#13131a", "#3b3d48", "#676a76", "#e3e5ea"

# utm_content per position (copy.md section 1). The two CTA links carry #waitlist AFTER the UTM query.
FRAGMENT = {"hero-cta": "#waitlist", "close-cta": "#waitlist"}

def link(name, target):
    url = target if target.startswith("http") else SITE + target
    sep = "&amp;" if "?" in url else "?"
    return f"{url}{sep}utm_source=mailchimp&amp;utm_medium=email&amp;utm_campaign={CAMPAIGN}&amp;utm_content={name}{FRAGMENT.get(name, '')}"

def button(name, label):
    """The one button style (pill, teal ink fill, white text), used twice: hero-cta and close-cta -> /nrg-agent#waitlist."""
    href = link(name, "/nrg-agent")
    return (
        '<!--[if mso]>'
        f'<v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="{href}" style="height:48px;v-text-anchor:middle;width:280px;" arcsize="50%" stroke="f" fillcolor="{TEAL_INK}">'
        f'<w:anchorlock/><center style="color:#ffffff;font-family:Arial,sans-serif;font-size:16px;font-weight:bold;">{label} &rarr;</center></v:roundrect>'
        '<![endif]-->'
        '<!--[if !mso]><!-->'
        f'<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="btn-table" style="border-collapse:separate;"><tr><td class="btn" bgcolor="{TEAL_INK}" style="background-color:{TEAL_INK};border-radius:980px;">'
        f'<a href="{href}" class="sans" style="display:inline-block;padding:14px 30px;font-size:16px;line-height:20px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:980px;letter-spacing:-0.1px;">{label} &rarr;</a>'
        '</td></tr></table>'
        '<!--<![endif]-->'
    )

# copy.md 2.5, verbatim
TILES = [
    ("Your inbox, handled", "Outlook sorted every few minutes. New website and portal leads get a first reply drafted, ready to send."),
    ("A brief at 7:30, a wrap at 9", "Appointments, overdue to-dos, who&rsquo;s waiting on you and what came in overnight, pushed to your phone. At 9 pm, what got done and tomorrow&rsquo;s first move."),
    ("Your own texting number", "Two-way texting, saved to the client. Ask for a reply and a draft from your notes is ready to tap."),
    ("Live MLS&reg; data and CMAs (Pro)", "Active and sold comps on the street you&rsquo;re standing on, through your own board-approved feed. A branded CMA as PDF, Word or PowerPoint. New listings matched to your buyers, in your brief."),
    ("Clients, calendar and CRM in one place", "Follow Up Boss contacts, your Outlook or Google calendar, and every client, to-do and note, on one record."),
    ("Documents and deals", "Branded documents written for you, a deal record with its deal sheet, and a library it searches when a client asks for a form."),
]
def tile_td(i, title, body):
    """White tile on the page bg; icon = numbered teal badge (01-06, IBM Plex Mono), which reads with images off."""
    return ('<td class="stack tile" width="49%" valign="top" bgcolor="#ffffff" '
            f'style="background-color:#ffffff;border:1px solid {LINE};border-radius:16px;padding:18px 18px 20px;">'
            '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="30" style="width:30px;border-collapse:separate;"><tr>'
            f'<td align="center" valign="middle" width="30" height="30" bgcolor="#e4f1f4" class="mono" style="width:30px;height:30px;border-radius:15px;font-size:11.5px;line-height:30px;font-weight:600;color:{TEAL_INK};text-align:center;">{i:02d}</td></tr></table>'
            f'<div class="sans" style="margin-top:12px;font-size:15px;line-height:20px;font-weight:700;color:{INK};letter-spacing:-0.2px;">{title}</div>'
            f'<div class="sans" style="margin-top:6px;font-size:14px;line-height:1.55;color:{INK2};">{body}</div></td>')
GAP = '<td class="stack hide-m" width="12" style="width:12px;font-size:1px;line-height:1px;">&nbsp;</td>'
def tiles():
    rows = []
    for r in range(0, 6, 2):
        rows.append('<tr>' + tile_td(r + 1, *TILES[r]) + GAP + tile_td(r + 2, *TILES[r + 1]) + '</tr>')
        if r < 4: rows.append('<tr><td colspan="3" class="hide-m" style="height:12px;line-height:12px;font-size:1px;">&nbsp;</td></tr>')
    return "".join(rows)

# copy.md 2.8: the one pricing sentence, re-flowed into the two cards the design note asks for (every word kept; fine print is in the template)
PRICES = [
    ("NRG Agent Assist", "$49.99", "/mo", "", TEAL_INK),
    ("NRG Agent Pro", "$128.99", "/mo", "With live MLS&reg; data, CMAs and listing alerts, the $79/mo MLS&reg; data connection included.", INDIGO),
]
def prices():
    tds = []
    for i, (name, price, per, desc, col) in enumerate(PRICES):
        tds.append('<td class="stack tile" width="49%" valign="top" bgcolor="#ffffff" '
                   f'style="background-color:#ffffff;border:1px solid {LINE};border-top:3px solid {col};border-radius:16px;padding:18px 18px 18px;">'
                   f'<div class="sans" style="font-size:15px;line-height:20px;font-weight:700;color:{INK};letter-spacing:-0.2px;">{name}</div>'
                   f'<div class="mono" style="margin-top:8px;font-size:28px;line-height:32px;font-weight:600;color:{INK};letter-spacing:-0.5px;">{price}<span style="font-size:14px;font-weight:500;color:{MUTED};letter-spacing:0;">{per}</span></div>'
                   + (f'<div class="sans" style="margin-top:8px;font-size:13.5px;line-height:1.5;color:{INK2};">{desc}</div>' if desc else '')
                   + '</td>')
        if i == 0: tds.append('<td class="stack price-gap" width="12" style="width:12px;font-size:1px;line-height:1px;">&nbsp;</td>')
    return '<tr>' + "".join(tds) + '</tr>'

def expand(src, img_base, root):
    src = src.replace("%%PREHEADER%%", PREHEADER).replace("%%IMG_BASE%%", img_base).replace("%%ROOT%%", root)
    src = re.sub(r"%%BUTTON:([a-z-]+):([^%]+)%%", lambda m: button(m.group(1), m.group(2)), src)
    src = src.replace("%%TILES%%", tiles()).replace("%%PRICES%%", prices())
    src = re.sub(r"%%L:([a-z-]+):([^%]+)%%", lambda m: link(m.group(1), m.group(2)), src)
    assert "%%" not in src, re.findall(r"%%[^%]+%%", src)[:3]
    return src

def plain_text():
    """copy.md section 3 (the fenced block), verbatim."""
    md = open(os.path.join(OUT, "copy.md"), encoding="utf-8").read()
    m = re.search(r"## 3\. Plain-text version\s*```\n(.*?)```", md, re.S)
    assert m, "plain-text block not found in copy.md"
    return m.group(1)

def build():
    tpl = open(os.path.join(HERE, "email.tpl.html"), encoding="utf-8").read()
    prod = expand(tpl, SITE + "/email", SITE)
    open(os.path.join(OUT, "nrg-agent-intro.html"), "w", encoding="utf-8").write(prod)
    open(os.path.join(OUT, "nrg-agent-intro.txt"), "w", encoding="utf-8").write(plain_text())
    # local preview: sample merge values + local images (narges-240.jpg from the September campaign folder, today-phone from ../images)
    os.makedirs(os.path.join(OUT, "_preview"), exist_ok=True)
    pv = expand(tpl, "IMG", "ROOTIMG")
    sep = os.path.join(os.path.dirname(OUT), "images")  # ../../images: narges-240.jpg lives there
    pv = pv.replace('src="IMG/today-phone-400.jpg"', 'src="file://' + os.path.join(OUT, "images", "today-phone-400.jpg") + '"')
    pv = pv.replace('src="IMG/narges-240.jpg"', 'src="file://' + os.path.join(sep, "narges-240.jpg") + '"')
    pv = pv.replace('src="ROOTIMG/', 'src="file://' + os.path.join(OUT, "_preview", "assets") + '/')
    for tag, val in {"*|ARCHIVE|*": "#", "*|UNSUB|*": "#", "*|UPDATE_PROFILE|*": "#", "*|LIST:COMPANY|*": "NRGTech",
                     "*|LIST:ADDRESSLINE|*": "[Mailing address, filled in by Mailchimp]",
                     "*|LIST:DESCRIPTION|*": "[Permission reminder, filled in by Mailchimp]"}.items():
        pv = pv.replace(tag, val)
    open(os.path.join(OUT, "_preview", "preview.html"), "w", encoding="utf-8").write(pv)
    # images-off preview: every <img> src removed (alt text shows), for the images-off check
    open(os.path.join(OUT, "_preview", "preview_noimg.html"), "w", encoding="utf-8").write(re.sub(r'src="[^"]+"', 'src=""', pv))
    return len(prod.encode())

if __name__ == "__main__":
    n = build()
    print(f"nrg-agent-intro.html: {n/1024:.1f} KB (target < 60 KB; Gmail clips at 102 KB)")
