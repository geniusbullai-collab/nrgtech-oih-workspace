#!/usr/bin/env python3
"""Builds the designed "Ottawa First-Time Buyer Guide" PDF for the Ideal Buyer Program.

Usage:  python3 build_buyer_guide.py            -> ../Ottawa-First-Time-Buyer-Guide.pdf
        python3 build_buyer_guide.py --preview  -> also renders page PNGs next to the PDF (_preview/)

One OIH-branded file (white, off-black #1D1D1F, Inter) that merges the three Buying checklists
the /buyers form used to email separately (Buyer Checklist, House Hunting Tracker, Condo & Status
Certificate Questions, from the Drive master "Ottawa-Ideal-Homes-Checklist-Set.pdf") plus a one-page
Ideal Buyer Program explainer. Everything printed about the program is taken from /buyers and
/buyers/terms in worker.js; nothing is invented. Never "cash back", "free money" or "guaranteed".

Needs: reportlab (vector text, Inter TTFs from OIH/Print-Marketing/_source/fonts), Pillow (portrait
downscale), PyMuPDF only for --preview.
"""
import io, os, sys
from reportlab.lib.pagesizes import letter
from reportlab.lib.utils import simpleSplit, ImageReader
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", "..", ".."))  # the project folder
OUT = os.path.join(HERE, "..", "Ottawa-First-Time-Buyer-Guide.pdf")
FONT_DIR = os.path.join(ROOT, "OIH", "Print-Marketing", "_source", "fonts")
LOGO = os.path.join(ROOT, "OIH", "Logo", "oih-h-mark-black-transparent.png")
PORTRAIT = os.path.join(ROOT, "OIH", "Print-Marketing", "_source", "assets", "portrait-cutout.png")

# ---------- one source of truth for every printed fact (same strings as the print kit) ----------
NAME = "Narges Shahsavarani"
TITLE = "REALTOR®"
BRAND = "OTTAWA IDEAL HOMES"
BROKERAGE = "Royal LePage Team Realty, Brokerage"
BROKERAGE_LINE = f"{NAME}, {TITLE} · {BROKERAGE}"
PHONE = "(613) 263-4943"
EMAIL = "narges@ottawaidealhomes.ca"
WEB = "ottawaidealhomes.ca"
TERMS_URL = "https://ottawaidealhomes.ca/buyers/terms"
PROGRAM_URL = "https://ottawaidealhomes.ca/buyers"
BOOK_URL = "https://calendly.com/ottawaidealhomes/consultation?a1=Ideal%20Buyer%20Program"
SOLICIT = ("Not intended to solicit buyers or sellers currently under contract with another brokerage. "
           "Royal LePage Team Realty, Brokerage, independently owned and operated.")
GUIDE_TITLE = "Ottawa First-Time Buyer Guide"

INK, GREY, SOFT, LINE, BODY = HexColor("#1D1D1F"), HexColor("#6E6E73"), HexColor("#F5F5F7"), HexColor("#D2D2D7"), HexColor("#3A3A3C")
W, H = letter
M = 54                      # page margin
FOOT_Y = 46                 # footer baseline
BOTTOM = FOOT_Y + 30        # content may not go below this
GUTTER = 22

for w, name in ((400, "Inter"), (500, "Inter-Medium"), (600, "Inter-SemiBold"), (700, "Inter-Bold")):
    pdfmetrics.registerFont(TTFont(name, os.path.join(FONT_DIR, f"Inter-{w}.ttf")))
R, MD, SB, B = "Inter", "Inter-Medium", "Inter-SemiBold", "Inter-Bold"


def banned(text):
    low = text.lower()
    for wd in ("cash back", "cashback", "free money", "guaranteed"):
        if wd in low:
            raise SystemExit(f"banned wording in the guide: {wd!r}")
    return text


# ------------------------------------------------------------------ content ----------------------
BUYER_CHECKLIST = [
    ("Prepare your finances", [
        "Check your credit report through Equifax or TransUnion",
        "Confirm your down payment source and season the funds for 90 days",
        "Total your monthly debt payments and calculate your debt service ratios",
        "Get a written mortgage pre-approval with a rate hold",
        "Decide on a realistic monthly payment, not just a maximum approval",
        "Budget 1.5% to 4% of purchase price for closing costs",
        "Gather two years of T4s, recent pay stubs, and Notices of Assessment",
        "Estimate Ontario Land Transfer Tax and check first-time buyer rebate eligibility",
        "If self-employed, gather two years of T1 Generals and business financials",
        "Ask about the First Home Savings Account and RRSP Home Buyers' Plan",
    ]),
    ("Find the right home", [
        "List your non-negotiables separately from your nice-to-haves",
        "Choose target neighbourhoods and visit them at different times of day",
        "Set up automatic listing alerts matching your criteria",
        "Check commute times in actual rush-hour traffic",
        "Review recent comparable sales in each area",
        "Book showings and take photos and notes at every one",
        "Research school catchments directly with the school board",
        "Drive by shortlisted homes on a weekday evening and a weekend",
    ]),
    ("Make your offer", [
        "Review comparable sales before deciding on price",
        "Decide which conditions you need: financing, inspection, status certificate",
        "List which chattels are included and which fixtures are excluded",
        "Review the full Agreement of Purchase and Sale before signing",
        "Agree on deposit amount and confirm certified funds are ready",
        "Understand your irrevocable deadline",
        "Confirm the requested closing date works for your financing and move",
    ]),
    ("After acceptance", [
        "Deliver the deposit within the timeline in the agreement",
        "Send the signed agreement to your mortgage broker and lawyer immediately",
        "Book your home inspection right away",
        "Order and review the status certificate if buying a condo",
        "Satisfy or waive each condition in writing before its deadline",
        "Arrange home insurance and give the binder to your lawyer",
        "Book movers and arrange utility transfers",
        "Do your final walk-through before closing",
    ]),
]

TRACKER_CRITERIA = [
    "Location and neighbourhood feel", "Commute and transit access", "Curb appeal and exterior condition",
    "Layout and flow", "Kitchen", "Bathrooms", "Bedroom sizes and closets", "Storage throughout",
    "Basement condition and dryness", "Natural light", "Yard and outdoor space", "Parking",
    "Roof, windows, and furnace age", "Noise levels", "Renovation work required",
]

CONDO_QUESTIONS = [
    ("Financial health", [
        "What are the current monthly common element fees?",
        "How much have fees increased in each of the last five years?",
        "What is the current balance of the reserve fund?",
        "Is the corporation funding the reserve at the recommended level?",
        "Is there any special assessment pending, planned, or recently completed?",
        "What percentage of owners are in arrears on their fees?",
        "When was the last reserve fund study, and what did it recommend?",
        "Is the corporation operating at a surplus or a deficit?",
    ]),
    ("What the fees cover", [
        "Which utilities are included and which are additional?",
        "Is the unit separately metered for hydro or water?",
        "Are parking and locker fees included or billed separately?",
        "What amenities are included, and are any pay-per-use?",
        "Does the fee include building insurance, and what does it cover?",
    ]),
    ("Rules & restrictions", [
        "Are there pet restrictions on size, breed, or number?",
        "What are the parking and visitor parking rules?",
        "What are the rules on balcony use, barbecues, and storage?",
        "What approvals are needed for renovations or flooring changes?",
        "Are short-term rentals permitted?",
        "Are there noise or quiet-hour rules?",
        "Are there restrictions on leasing the unit at all?",
    ]),
    ("Building condition & management", [
        "Is the corporation self-managed or professionally managed?",
        "What is the age and condition of the roof, windows, and building envelope?",
        "What projects are planned in the next five years?",
        "Have there been any recurring issues with water infiltration, elevators, or HVAC?",
        "What major projects have been completed in the last five years?",
        "How responsive is management to owner requests?",
    ]),
    ("Legal & governance", [
        "Is the corporation involved in any litigation?",
        "How often does the board meet and are minutes available to owners?",
        "Are there any outstanding orders or compliance issues?",
        "What percentage of units are owner-occupied versus rented?",
        "Has the declaration or by-laws been amended recently?",
    ]),
    ("Documents to request", [
        "The status certificate and all attachments",
        "The declaration, by-laws, and rules",
        "The current budget and most recent financial statements",
        "The most recent reserve fund study",
        "Recent board meeting minutes",
        "The insurance certificate",
    ]),
]

PROGRAM_STEPS = [
    ("Book a free consultation",
     "A 30-minute call or meeting about your budget, timeline, neighbourhoods and the program itself. No obligation."),
    ("Sign the Buyer Representation Agreement",
     "An exclusive Buyer Representation Agreement with Royal LePage Team Realty naming Narges, with the Ideal Buyer "
     "Program schedule attached. The schedule must be signed before any offer is submitted on the home you buy, "
     "and by March 31, 2027."),
    ("Close, then choose your gift",
     "Within 30 days of closing, Narges buys your $2,000 Welcome Home Gift from the retailer you chose and delivers "
     "the gift card: one $2,000 card, or two of $1,000."),
]

PROGRAM_CONDITIONS = [
    "The program schedule is signed with your Buyer Representation Agreement, before any offer.",
    "Given within 30 days after the later of your closing date and the date Narges receives her commission, as one $2,000 gift card or two of $1,000.",
    "Residential purchases of $500,000 or more in the Ottawa area, agreement signed by March 31, 2027, full buyer-side commission received by the brokerage.",
    "Conditional on your lender permitting it; you disclose it to your lender before the mortgage is finalized.",
    "Under $500,000, commercial, outside the Ottawa area, private sales, no-commission assignments and homes listed by Narges are excluded. Not combinable with other offers. Gift cards, never cash.",
    "The promise is made in the signed schedule, not in an ad or in this guide. If they ever differ, your schedule governs.",
]

CONTENTS = [
    ("The Ideal Buyer Program", "Expert buyer representation, plus a $2,000 Welcome Home Gift given after closing."),
    ("Buyer Checklist", "Your roadmap from first conversation to keys in hand."),
    ("House Hunting Tracker", "Score each home while it is still fresh in your mind."),
    ("Condo & Status Certificate Questions", "What to ask before you commit to a condominium."),
]


# ------------------------------------------------------------------ drawing helpers --------------
_logo = ImageReader(LOGO)


def logo(c, x, y, h):
    """H mark, bottom-left at (x, y), height h (the PNG is 1600x1728)."""
    c.drawImage(_logo, x, y, width=h * 1600 / 1728, height=h, mask="auto", preserveAspectRatio=True)


def text(c, x, y, s, font=R, size=10, color=INK, spacing=0, align="left"):
    """Single line; `spacing` is extra letter-spacing in pt (drawn through a text object)."""
    c.setFont(font, size)
    c.setFillColor(color)
    w = pdfmetrics.stringWidth(s, font, size) + spacing * max(len(s) - 1, 0)
    if align == "right":
        x -= w
    elif align == "center":
        x -= w / 2
    if not spacing:
        c.drawString(x, y, s)
        return
    t = c.beginText(x, y)
    t.setFont(font, size)
    t.setFillColor(color)
    t.setCharSpace(spacing)
    t.textOut(s)
    t.setCharSpace(0)   # Tc is page text state: without this every later string inherits the spacing
    c.drawText(t)


def para(c, x, y, s, width, font=R, size=10, leading=None, color=INK):
    """Draws wrapped text starting at baseline y; returns the baseline below the last line."""
    leading = leading or size * 1.45
    lines = simpleSplit(s, font, size, width)
    c.setFont(font, size)
    c.setFillColor(color)
    for ln in lines:
        c.drawString(x, y, ln)
        y -= leading
    return y


def para_height(s, width, font=R, size=10, leading=None):
    leading = leading or size * 1.45
    return len(simpleSplit(s, font, size, width)) * leading


def hairline(c, x1, x2, y, color=LINE):
    c.setStrokeColor(color)
    c.setLineWidth(0.6)
    c.line(x1, y, x2, y)


def checkbox(c, x, y, s=8.5):
    c.setStrokeColor(INK)
    c.setLineWidth(0.7)
    c.setFillColor(HexColor("#FFFFFF"))
    c.roundRect(x, y, s, s, 1.4, stroke=1, fill=0)


def brand_row(c, y):
    """Small H mark + wordmark at the top of every content page; returns the y below it."""
    logo(c, M, y, 15)
    text(c, M + 20, y + 3.5, BRAND, SB, 8.5, INK, spacing=1.6)
    return y


def footer(c, page, total):
    hairline(c, M, W - M, FOOT_Y + 16)
    text(c, M, FOOT_Y + 4, f"{NAME}, {TITLE}  ·  {PHONE}  ·  {EMAIL}  ·  {WEB}", R, 7.5, GREY)
    text(c, M, FOOT_Y - 6, f"{BROKERAGE}  ·  Independently owned and operated", R, 7, GREY)
    text(c, W - M, FOOT_Y + 4, f"Page {page} of {total}", R, 7.5, GREY, align="right")
    text(c, W - M, FOOT_Y - 6, GUIDE_TITLE, R, 7, GREY, align="right")


def header_bottom(intro):
    """Where content starts under page_header() with this intro (same arithmetic, no drawing)."""
    y = H - M - 15 - 36 - 18 - 12
    if intro:
        y -= 6
        y = y - para_height(intro, W - 2 * M, R, 9.5, 14) + 2
    return y - 16


def page_header(c, kicker, title, subtitle, intro=None):
    """Kicker + title + subtitle + hairline. Returns the y where content may start."""
    y = H - M - 15
    brand_row(c, y)
    text(c, W - M, y + 3.5, kicker, SB, 8, GREY, spacing=1.4, align="right")
    y -= 36
    text(c, M, y, title, SB, 24, INK, spacing=-0.4)
    y -= 18
    text(c, M, y, subtitle, R, 11, GREY)
    y -= 12
    if intro:
        y -= 6
        y = para(c, M, y, intro, W - 2 * M, R, 9.5, 14, BODY) + 2
    hairline(c, M, W - M, y)
    return y - 16


# ------------------------------------------------------------------ two-column checklist -------------
COL_W = (W - 2 * M - GUTTER) / 2
ITEM_SIZE, ITEM_LEAD, ITEM_GAP, BOX_IND = 9.2, 11.5, 3.5, 16


def item_lines(s):
    return simpleSplit(s, R, ITEM_SIZE, COL_W - BOX_IND)


def item_height(s):
    return len(item_lines(s)) * ITEM_LEAD + ITEM_GAP


def balance(items):
    """Greedy by wrapped height, not by count (a count split once pushed a column into the footer)."""
    left, right, hl, hr = [], [], 0.0, 0.0
    for it in items:
        h = item_height(it)
        if hl <= hr:
            left.append(it); hl += h
        else:
            right.append(it); hr += h
    return left, right, max(hl, hr)


SECTION_HEAD = 24   # title + rule, down to the first item's baseline
SECTION_TAIL = 12   # gap after a section


def section_height(title, items):
    """Exactly what draw_section() consumes (asserted there), so page breaks are never estimated."""
    return SECTION_HEAD + balance(items)[2] - ITEM_GAP + SECTION_TAIL


def draw_items(c, x, y, items):
    """y is the first item's baseline; the box is centred on that line."""
    for it in items:
        lines = item_lines(it)
        checkbox(c, x, y - 1.5, 8.5)
        c.setFont(R, ITEM_SIZE); c.setFillColor(INK)
        yy = y
        for ln in lines:
            c.drawString(x + BOX_IND, yy, ln)
            yy -= ITEM_LEAD
        y -= len(lines) * ITEM_LEAD + ITEM_GAP
    return y


def draw_section(c, y, title, items):
    top = y
    text(c, M, y, title.upper(), SB, 8.5, INK, spacing=1.3)
    hairline(c, M, W - M, y - 7)
    y -= SECTION_HEAD
    left, right, _ = balance(items)
    y1 = draw_items(c, M, y, left)
    y2 = draw_items(c, M + COL_W + GUTTER, y, right)
    y = min(y1, y2) + ITEM_GAP - SECTION_TAIL
    assert abs((top - y) - section_height(title, items)) < 0.01, "section_height() drifted from draw_section()"
    return y


class Doc:
    """Thin paginator: knows the running page number and draws the footer on every page."""

    def __init__(self, c, total):
        self.c, self.total, self.page = c, total, 0

    def new_page(self):
        if self.page:
            self.c.showPage()
        self.page += 1
        footer(self.c, self.page, self.total)

    def checklist(self, kicker, title, subtitle, sections, intro=None):
        """Sections are never estimated onto a page: if they need two pages, the split is the one
        that leaves the two pages closest in height (a lone section on page two looked abandoned)."""
        hs = [section_height(st, items) for st, items in sections]
        first_cap = header_bottom(intro) - BOTTOM
        cont_cap = header_bottom(None) - BOTTOM
        groups = [list(range(len(sections)))]
        if sum(hs) > first_cap:
            best = None
            for k in range(1, len(sections)):
                a, b = sum(hs[:k]), sum(hs[k:])
                if a <= first_cap and b <= cont_cap and (best is None or abs(a - b) < best[0]):
                    best = (abs(a - b), k)
            if best:
                groups = [list(range(best[1])), list(range(best[1], len(sections)))]
            else:  # three or more pages: plain greedy
                groups, cur, used = [], [], 0.0
                for i, h in enumerate(hs):
                    cap = first_cap if not groups else cont_cap
                    if cur and used + h > cap:
                        groups.append(cur); cur, used = [], 0.0
                    cur.append(i); used += h
                groups.append(cur)
        for gi, group in enumerate(groups):
            self.new_page()
            y = page_header(self.c, kicker if gi == 0 else kicker + "  ·  CONTINUED", title, subtitle, intro if gi == 0 else None)
            for i in group:
                y = draw_section(self.c, y, *sections[i])
            assert y >= BOTTOM - 0.01, "a checklist page ran into the footer"


# ------------------------------------------------------------------ pages -------------------------
def cover(d):
    d.new_page(); c = d.c
    y = H - M - 26
    logo(c, M, y, 26)
    text(c, M + 34, y + 7, BRAND, SB, 11, INK, spacing=2.2)
    # title block
    y = H - 205
    text(c, M, y + 34, "CLIENT RESOURCES  ·  IDEAL BUYER PROGRAM", SB, 8.5, GREY, spacing=1.6)
    text(c, M, y, "Ottawa First-Time", SB, 40, INK, spacing=-1.2)
    text(c, M, y - 46, "Buyer Guide", SB, 40, INK, spacing=-1.2)
    y -= 78
    y = para(c, M, y, "The checklists Narges uses with her own clients, from the first conversation to keys in hand, "
                      "together with a plain-language page on the Ideal Buyer Program.", W - 2 * M - 150, R, 12.5, 18.5, BODY)
    # contents
    y -= 22
    text(c, M, y, "WHAT'S INSIDE", SB, 8.5, INK, spacing=1.6)
    hairline(c, M, W - M - 190, y - 7)
    y -= 30
    for i, (t, s) in enumerate(CONTENTS, 1):
        text(c, M, y, f"{i:02d}", MD, 11, GREY)
        text(c, M + 28, y, t, SB, 12.5, INK)
        text(c, M + 28, y - 15, s, R, 9.5, GREY)
        y -= 42
    # portrait bottom-left (she faces the viewer's right, so the copy sits to her right)
    pw = 215
    c.drawImage(_portrait(), M - 18, FOOT_Y + 28, width=pw, height=pw * _PORTRAIT_RATIO, mask="auto", preserveAspectRatio=True, anchor="sw")
    px = M + pw - 10
    yb = FOOT_Y + 130
    text(c, px, yb, "PREPARED FOR YOU BY", SB, 8, GREY, spacing=1.4)
    text(c, px, yb - 20, NAME, SB, 16, INK, spacing=-0.2)
    text(c, px, yb - 36, f"{TITLE}  ·  {BROKERAGE}", R, 9.5, BODY)
    text(c, px, yb - 50, "P.Eng., MBA, PhD  ·  Founder, Ottawa Ideal Homes", R, 9.5, BODY)
    text(c, px, yb - 70, PHONE, MD, 9.5, INK)
    text(c, px, yb - 84, EMAIL, MD, 9.5, INK)
    text(c, px, yb - 98, WEB + "/buyers", MD, 9.5, INK)
    c.linkURL(PROGRAM_URL, (px, yb - 102, px + 160, yb - 90), relative=0)


_PORTRAIT_RATIO = 1.0
_portrait_cache = None


def _portrait():
    """Downscaled transparent cutout (the source is 3548x2600 / 7 MB), cached once."""
    global _portrait_cache, _PORTRAIT_RATIO
    if _portrait_cache is None:
        from PIL import Image
        im = Image.open(PORTRAIT).convert("RGBA")
        bbox = im.getbbox()
        im = im.crop(bbox)
        # keep the left part of the cutout that holds her (the file has lots of transparent air)
        target_w = 820
        im = im.resize((target_w, int(im.height * target_w / im.width)), Image.LANCZOS)
        _PORTRAIT_RATIO = im.height / im.width
        buf = io.BytesIO(); im.save(buf, "PNG", optimize=True); buf.seek(0)
        _portrait_cache = ImageReader(buf)
    return _portrait_cache


def program_page(d):
    d.new_page(); c = d.c
    y = page_header(c, "IDEAL BUYER PROGRAM  ·  01",
                    "The Ideal Buyer Program", "Expert buyer representation. Plus a $2,000 Welcome Home Gift.")
    # the credit box
    bx, bw = M, W - 2 * M
    credit = banned(
        "When you buy a home with Narges as your buyer's representative under an exclusive Buyer Representation "
        "Agreement, Narges gives you a $2,000 Welcome Home Gift from her own share of the commission: a gift card from "
        "the retailer you choose, for the things that make the house yours: Leon's or The Brick, Home Depot or RONA, "
        "a moving company, a professional clean. Royal LePage Team Realty has approved the program in writing but does "
        "not fund the gift, and neither does the seller.")
    bh = 82 + para_height(credit, bw - 44, R, 9.5, 13.5) + 8
    c.setFillColor(SOFT); c.setStrokeColor(SOFT)
    c.roundRect(bx, y - bh, bw, bh, 14, stroke=0, fill=1)
    text(c, bx + 22, y - 44, "$2,000", SB, 38, INK, spacing=-1.2)
    text(c, bx + 22, y - 62, "GIVEN AFTER CLOSING  ·  FUNDED BY NARGES PERSONALLY  ·  RETAILER OF YOUR CHOICE", SB, 8, GREY, spacing=1.2)
    para(c, bx + 22, y - 82, credit, bw - 44, R, 9.5, 13.5, BODY)
    y -= bh + 12
    # two columns: how it works / conditions
    colw = COL_W
    xl, xr = M, M + COL_W + GUTTER
    text(c, xl, y, "HOW IT WORKS", SB, 8.5, INK, spacing=1.3)
    text(c, xr, y, "CONDITIONS APPLY", SB, 8.5, INK, spacing=1.3)
    hairline(c, xl, xl + colw, y - 7); hairline(c, xr, xr + colw, y - 7)
    yl = yr = y - 26
    for i, (t, s) in enumerate(PROGRAM_STEPS, 1):
        text(c, xl, yl, f"{i}", SB, 11, GREY)
        text(c, xl + 16, yl, t, SB, 10.5, INK)
        yl = para(c, xl + 16, yl - 14, banned(s), colw - 16, R, 9, 12.5, BODY) - 6
    for s in PROGRAM_CONDITIONS:
        c.setFillColor(INK); c.circle(xr + 3, yr + 3, 1.6, stroke=0, fill=1)
        yr = para(c, xr + 12, yr, banned(s), colw - 12, R, 9, 12.5, BODY) - 3
    y = min(yl, yr) - 2
    # links row
    hairline(c, M, W - M, y)
    y -= 22
    text(c, M, y, "Read the full terms", SB, 9.5, INK)
    text(c, M, y - 13, TERMS_URL, R, 9, GREY)
    c.linkURL(TERMS_URL, (M, y - 16, M + 200, y + 10), relative=0)
    text(c, xr, y, "Book a free, no-obligation consultation", SB, 9.5, INK)
    text(c, xr, y - 13, "calendly.com/ottawaidealhomes/consultation", R, 9, GREY)
    c.linkURL(BOOK_URL, (xr, y - 16, xr + 230, y + 10), relative=0)
    y -= 28
    y = para(c, M, y, "Narges Shahsavarani is a REALTOR® with Royal LePage Team Realty, Brokerage, and the founder of Ottawa "
                      "Ideal Homes: a Professional Engineer with an MBA and a PhD from Carleton University, representing buyers "
                      "across Ottawa and the surrounding area.", W - 2 * M, R, 9, 12.5, BODY)
    # legal foot, fixed above the footer
    yb = BOTTOM + 24
    assert y - 6 > yb, f"program page overran its legal foot by {yb - (y - 6):.0f}pt"
    text(c, M, yb, BROKERAGE_LINE, SB, 8.5, INK)
    para(c, M, yb - 13, SOLICIT, W - 2 * M, R, 7.5, 10.5, GREY)


def tracker_page(d):
    d.new_page(); c = d.c
    y = page_header(c, "FIRST-TIME BUYER GUIDE  ·  CHECKLIST 07", "House Hunting Tracker",
                    "Score each home while it is still fresh in your mind",
                    "Fill this out in the car before you drive away. After the fifth showing they blur together; the notes are what save you.")
    # table
    text(c, M, y, "PROPERTIES VIEWED", SB, 8.5, INK, spacing=1.3)
    hairline(c, M, W - M, y - 7)
    y -= 24
    cols = [("PROPERTY ADDRESS", 178), ("ASKING PRICE", 78), ("TAXES / FEES", 72), ("BEDS / BATHS", 64), ("SQ. FT.", 52), ("SCORE / 10", 60)]
    x = M
    for t, w in cols:
        text(c, x + 4, y, t, SB, 6.8, GREY, spacing=0.8)
        x += w
    y -= 6
    rows, rh = 6, 24
    c.setStrokeColor(LINE); c.setLineWidth(0.6)
    for r in range(rows + 1):
        c.line(M, y - r * rh, W - M, y - r * rh)
    x = M
    for t, w in cols[:-1]:
        x += w
        c.line(x, y, x, y - rows * rh)
    y -= rows * rh + 30
    # rating grid
    text(c, M, y, "RATE EACH HOME", SB, 8.5, INK, spacing=1.3)
    hairline(c, M, W - M, y - 7)
    y -= 26
    text(c, M, y, "Address:", MD, 8.5, GREY)
    hairline(c, M + 44, M + 300, y - 2, INK)
    text(c, W - M, y, "1 = poor   ·   5 = excellent", R, 7.5, GREY, align="right")
    y -= 22
    pitch, step = 17, 30
    bx0 = W - M - 5 * step + 8
    for crit in TRACKER_CRITERIA:
        hairline(c, M, W - M, y - 5)
        text(c, M, y, crit, R, 9.2, INK)
        bx = bx0
        for n in range(1, 6):
            checkbox(c, bx, y - 1.5, 8.5)
            text(c, bx + 11.5, y, str(n), R, 7.5, GREY)
            bx += step
        y -= pitch
    assert y >= BOTTOM, "tracker ran into the footer"


def build(path, total=None):
    """Two passes: the first counts pages so every footer can say 'Page n of N'."""
    buf = io.BytesIO() if total is None else None
    c = canvas.Canvas(buf or path, pagesize=letter, invariant=1)  # byte-identical rebuilds (the KV seed route is hash-gated)
    c.setTitle(f"{GUIDE_TITLE} — Ottawa Ideal Homes")
    c.setAuthor(f"{NAME}, {TITLE}, {BROKERAGE}")
    c.setSubject("Ideal Buyer Program: buyer checklist, house hunting tracker, condo and status certificate questions")
    c.setCreator("Ottawa Ideal Homes")
    d = Doc(c, total or 0)
    cover(d)
    program_page(d)
    d.checklist("FIRST-TIME BUYER GUIDE  ·  CHECKLIST 01", "Buyer Checklist",
                "Your roadmap from first conversation to keys in hand", BUYER_CHECKLIST)
    tracker_page(d)
    d.checklist("FIRST-TIME BUYER GUIDE  ·  CHECKLIST 16", "Condo & Status Certificate Questions",
                "What to ask before you commit to a condominium", CONDO_QUESTIONS,
                intro="In Ontario, condominiums are governed by a condo corporation under the Condominium Act, not a "
                      "homeowners' association. The status certificate is the key document; your lawyer has ten days to review it.")
    c.save()
    if total is None:
        return build(path, total=d.page)
    return d.page


if __name__ == "__main__":
    out = os.path.abspath(OUT)
    n = build(out)
    size = os.path.getsize(out)
    print(f"wrote {out}: {n} pages, {size:,} bytes")
    assert size < 2_700_000, "must stay under the Outlook attachment limit"
    if "--preview" in sys.argv:
        import fitz
        pv = os.path.join(HERE, "_preview"); os.makedirs(pv, exist_ok=True)
        doc = fitz.open(out)
        for i, pg in enumerate(doc, 1):
            pg.get_pixmap(dpi=110).save(os.path.join(pv, f"page-{i}.png"))
        print("previews in", pv)
