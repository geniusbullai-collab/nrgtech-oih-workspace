#!/usr/bin/env python3
"""Builds "The Ultimate Ottawa Guide" PDF that the /resources/ottawa-guide request form emails.

Usage:  python3 build_ottawa_guide.py            -> ../The-Ultimate-Ottawa-Guide.pdf
        python3 build_ottawa_guide.py --preview  -> also renders page PNGs next to the PDF (_preview/)

Same family as OIH/Marketing/Ideal-Buyer-Program/_source/build_buyer_guide.py: letter, white,
off-black #1D1D1F, Inter (print-kit TTFs), the H mark top-left of every page, the same footer.
Content is the approved draft (Claude Docs "The Ultimate Ottawa Guide — Ottawa Ideal Homes",
2026-11-09). OTTAWA_GUIDE_CONTENT in worker.js mirrors the same facts; change both together.
Never "cash back", "free money", "guaranteed" or "appraisal".

Needs: reportlab, Pillow (portrait downscale), PyMuPDF only for --preview.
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
OUT = os.path.join(HERE, "..", "The-Ultimate-Ottawa-Guide.pdf")
FONT_DIR = os.path.join(ROOT, "OIH", "Print-Marketing", "_source", "fonts")
LOGO = os.path.join(ROOT, "OIH", "Logo", "oih-h-mark-black-transparent.png")
PORTRAIT = os.path.join(ROOT, "OIH", "Print-Marketing", "_source", "assets", "portrait-cutout.png")

NAME = "Narges Shahsavarani"
TITLE = "REALTOR®"
BRAND = "OTTAWA IDEAL HOMES"
BROKERAGE = "Royal LePage Team Realty, Brokerage"
PHONE = "(613) 263-4943"
EMAIL = "narges@ottawaidealhomes.ca"
WEB = "ottawaidealhomes.ca"
SITE = "https://ottawaidealhomes.ca"
BOOK_URL = "https://calendly.com/ottawaidealhomes/consultation?a1=Ottawa%20Guide"
SOLICIT = ("Not intended to solicit buyers or sellers currently under contract with another brokerage. "
           "Royal LePage Team Realty, Brokerage, independently owned and operated.")
GUIDE_TITLE = "The Ultimate Ottawa Guide"
AS_OF = "November 2026"

INK, GREY, SOFT, LINE, BODY = HexColor("#1D1D1F"), HexColor("#6E6E73"), HexColor("#F5F5F7"), HexColor("#D2D2D7"), HexColor("#3A3A3C")
WHITE = HexColor("#FFFFFF")
W, H = letter
M = 54
FOOT_Y = 46
BOTTOM = FOOT_Y + 30
GUTTER = 22
COL_W = (W - 2 * M - GUTTER) / 2

for w, name in ((400, "Inter"), (500, "Inter-Medium"), (600, "Inter-SemiBold"), (700, "Inter-Bold")):
    pdfmetrics.registerFont(TTFont(name, os.path.join(FONT_DIR, f"Inter-{w}.ttf")))
R, MD, SB, B = "Inter", "Inter-Medium", "Inter-SemiBold", "Inter-Bold"


def banned(text):
    low = text.lower()
    for wd in ("cash back", "cashback", "free money", "guaranteed", "appraisal"):
        if wd in low:
            raise SystemExit(f"banned wording in the guide: {wd!r}")
    return text


# ------------------------------------------------------------------ content ----------------------
CONTENTS = [
    ("How Ottawa is laid out", "Core, suburbs, Gatineau, getting around"),
    ("Neighbourhood highlights", "Honest snapshots of eight areas"),
    ("Home styles and prices", "What you'll find, what it sold for"),
    ("Schools in Ottawa", "Four boards, catchments, enrolment"),
    ("Relocation tips", "For military and public-service moves"),
    ("Things to do and local tips", "Year-round favourites, winter truths"),
    ("Nine steps to move and buy", "First call to keys in hand, free tools"),
]
GLANCE = [
    ("$678,512", "average sale price, October 2026, down 4.5% y/y"),
    ("4.4", "months of inventory, a balanced market"),
    ("~146,000", "federal employees in the region, March 2026"),
    ("25–45 min", "typical suburb-to-downtown trip, off-peak"),
]
CLOSING_TIP = ("Budget roughly 1.5–4% of the price for Ontario land transfer tax, legal fees, inspection and "
               "adjustments. First-time buyers may qualify for a land transfer tax refund and the federal Home "
               "Buyers' Plan or FHSA.")
HOW_I_HELP = [
    "A free relocation call to map your must-haves, commute, schools and timeline",
    "A personalized shortlist of neighbourhoods, schools and homes",
    "A school-boundary check on any address before you firm up an offer",
    "Virtual showings when you are still out of town",
    "Introductions to lenders, lawyers and inspectors who know relocation paperwork",
    "My list of trusted movers, contractors and utility contacts on closing day",
]

WELCOME = [
    "This guide covers the questions people ask me most: where to live, how the schools work, what homes cost, "
    "and how buying actually works here.",
    "I'm Narges Shahsavarani, a licensed REALTOR® with Ottawa Ideal Homes (Royal LePage Team Realty). I moved to "
    "Ottawa about two decades ago, so I know what it's like to arrive and not know where anything is. Use this "
    "guide as your map, then call me when you want a real tour.",
]
FAMILIAR = [
    "You're searching online but can't tell which information about Ottawa is current, or real.",
    "You're nervous about picking the wrong neighbourhood and being stuck with it for years.",
    "You want your kids in a great school, but the boards, catchments and enrolment rules are confusing.",
    "You're moving from another city or country and don't know anyone here yet.",
]
OUTCOMES = [
    "Choose where to live in Ottawa with confidence.",
    "Understand how the city is laid out and what each area is really like.",
    "Know how school boards, catchments and enrolment work.",
    "Read the current market and know what your budget buys.",
    "Follow a clear, step-by-step path from “thinking about it” to keys in hand.",
]

LAYOUT_INTRO = ("Think of Ottawa as a compact core ringed by large suburban communities, all inside one city. Since "
                "amalgamation in 2001, places like Kanata, Orléans and Barrhaven are part of the City of Ottawa, not "
                "separate towns.")
LAYOUT_TABLE = (["Area", "Main communities", "Feels like"], [
    ["Downtown & core", "Centretown, ByWard Market, Sandy Hill, The Glebe", "Walkable, older homes and condos, close to Parliament"],
    ["Inner west", "Westboro, Hintonburg, Wellington West, Civic Hospital", "Trendy main streets, character homes, river access"],
    ["West", "Kanata, Stittsville", "Tech-park jobs, newer family subdivisions"],
    ["Southwest", "Barrhaven, Manotick", "Large family suburbs, newer schools, village feel in Manotick"],
    ["South", "Riverside South, Findlay Creek, Alta Vista", "Growing family areas near the airport and hospitals"],
    ["East", "Orléans, Navan, Beacon Hill", "Bilingual, family-friendly, more space for the money"],
    ["Across the river", "Gatineau (Québec)", "Lower prices, French-first, a different province's rules"],
])
GETTING_AROUND = ("Highway 417 (the Queensway) is the city's east–west spine. The O-Train light rail runs east–west "
                  "through downtown, and Line 2 runs north–south. Most suburbs connect to downtown by highway or rapid "
                  "bus in roughly 25–45 minutes outside rush hour.")
GATINEAU_TIP = ("Gatineau looks close on a map, but living in Québec changes your taxes, health card, licensing and "
                "school language rules. Talk to me before you fall in love with a listing across the bridge.")

NEIGHBOURHOODS = [
    ("Kanata", "Families, tech workers. Home to Kanata North Tech Park, the Canadian Tire Centre and lots of trails. "
               "Mostly detached homes and townhouses built from the 1970s onward.",
     "The Queensway into downtown is busy at rush hour."),
    ("Barrhaven", "Young families wanting newer homes. One of Ottawa's fastest-growing suburbs, with many newer "
                  "schools, parks and big-box shopping.",
     "New-build areas can feel far from downtown without a car."),
    ("Orléans", "Bilingual families, value-seekers. Strong French- and English-language school options, the Ottawa "
                "River pathways, and the O-Train heading east.",
     "Pick your pocket carefully: older and newer parts feel very different."),
    ("Westboro & Hintonburg", "Professionals and down-sizers who want walkability. Independent shops, cafés, the "
                              "river, and quick access downtown.",
     "Premium prices and smaller lots."),
    ("The Glebe & Old Ottawa South", "Buyers who want character homes near the Rideau Canal and Lansdowne Park.",
     "Among the city's priciest neighbourhoods, and older homes may need updating."),
    ("Riverside South & Findlay Creek", "Families wanting newer homes in the south end, close to the airport and "
                                        "future transit.",
     "Amenities are still catching up with growth in some pockets."),
    ("Stittsville", "Families who want a small-town feel with city services. Main-street charm plus new subdivisions.",
     "Longer drive to downtown."),
    ("Centretown & ByWard Market", "Singles, students and anyone who wants to walk everywhere. Mostly condos, "
                                   "apartments and row houses.",
     "Busier, noisier streets and limited parking."),
]

STYLES_TABLE = (["Style", "What it is", "Where you'll see it"], [
    ["Detached", "A standalone house on its own lot", "Every suburb; older ones in Alta Vista, Manor Park"],
    ["Semi-detached", "Two homes sharing one wall", "Inner suburbs, Old Ottawa South, Hintonburg"],
    ["Freehold townhouse", "Row home you own outright, no condo board", "Kanata, Barrhaven, Orléans, Riverside South"],
    ["Condo townhouse", "Row home with monthly condo fees for shared upkeep", "Across the city"],
    ["Stacked townhouse", "Two-level units stacked on top of each other", "Newer suburban developments"],
    ["Condo apartment", "Unit in a low- or high-rise building", "Downtown, Westboro, near transit stations"],
    ["Bungalow", "Single-storey home, popular with down-sizers", "Established suburbs, Manotick, Stittsville"],
    ["Century home", "Brick homes from the early 1900s with character details", "The Glebe, Sandy Hill, Centretown"],
])
WINTER_TIP = ("Ottawa winters are long. Ask about the age of the furnace, roof, windows and insulation; they matter "
              "more here than in milder cities.")

PRICES_LEAD = ("The average Ottawa home sold for $678,512 in October 2026, down 4.5% from a year earlier, which makes "
               "this a more balanced market for buyers than the last few years.")
PRICES_TABLE = (["Measure (October 2026)", "Figure", "vs. a year earlier"], [
    ["Average residential sale price", "$678,512", "down 4.5%"],
    ["Median residential sale price", "$622,000", "down 3.9%"],
    ["Benchmark price, single-family home", "$699,200", "down 0.8%"],
    ["Benchmark price, townhouse", "$539,800", "down 4.3%"],
    ["Benchmark price, apartment", "$377,500", "down 5.3%"],
    ["Homes sold", "1,048", "down 10.7%"],
    ["Sale price vs. list price", "97.5%", "97.9% a year earlier"],
    ["Median days on market", "25.5 days", "25 a year earlier"],
    ["Months of inventory", "4.4", "3.7 a year earlier"],
])
PRICES_SOURCE = "Source: Ottawa Real Estate Board (OREB) Market Update, October 2026 (oreb.ca). Benchmarks are the MLS® Home Price Index."
PRICES_MEANING = ("Homes are selling slightly under asking after about three and a half weeks on the market, buyers have more "
                  "choice than a year ago, and apartments face the most competition. Prices vary a lot by neighbourhood. Ask me for a free, "
                  "up-to-date snapshot of the areas you're considering, or try the Home Evaluation and Mortgage Calculator tools at ottawaidealhomes.ca.")

SCHOOLS_LEAD = ("In Ottawa, your home address decides which public school your child attends, so choose the school "
                "and the house together.")
BOARDS_TABLE = (["Board", "Language", "Type"], [
    ["Ottawa-Carleton District School Board (OCDSB)", "English, with French Immersion", "Public"],
    ["Ottawa Catholic School Board (OCSB)", "English, with French Immersion", "Catholic"],
    ["Conseil des écoles publiques de l'Est de l'Ontario (CEPEO)", "French", "Public"],
    ["Conseil des écoles catholiques du Centre-Est (CECCE)", "French", "Catholic"],
])
BOARDS_NOTE = "Private and independent schools are also available, with tuition."
HOW_SYSTEM = [
    ("Junior Kindergarten", "starts the year your child turns 4 (by December 31); Senior Kindergarten follows at 5."),
    ("Elementary", "runs JK to Grade 8; secondary runs Grades 9 to 12."),
    ("Catchments (boundaries):", "each address is assigned a home school for each board and program. Specialized "
                                 "programs (French Immersion, gifted, arts, IB) can have different boundaries."),
    ("French-language boards", "have admission rules based on language rights; non-rights-holders can apply through "
                               "an admissions committee."),
]
ENROL = [
    "Look up your address in the board's online school locator.",
    "Contact the school or register online; gather proof of address (purchase agreement or lease), the child's "
    "birth certificate or passport, and immunization records.",
    "Newcomers to Canada may need immigration documents, and some boards offer a welcome or language assessment centre.",
    "Catholic boards may ask for additional documents; check the board's registration page.",
]
RESEARCH = [
    ("EQAO results", "Ontario's standardized test scores, on each school's public profile."),
    ("Ontario School Information Finder", "the Ministry of Education's free school-by-school data."),
    ("Fraser Institute report card", "a widely used ranking; treat it as one data point, not the whole story."),
    ("Visit", "the best test is a tour and a conversation with the principal."),
]
SCHOOLS_TIP = ("Boundaries change as new schools open. Confirm your address with the board before you firm up an "
               "offer. I can help you check.")

RELOCATION_LEAD = ("Posted to Ottawa or starting a federal job? Your workplace should drive where you look; commutes "
                   "across the river or the city add up fast in winter.")
RELOCATION = [
    ("Military members.", "National Defence Headquarters is at the Carling Campus in the west end, so Kanata, Bells "
                          "Corners, Nepean and Barrhaven are popular choices. Before you house-hunt, review your Canadian "
                          "Armed Forces relocation entitlements (the Integrated Relocation Program) so your timeline, "
                          "home-finding trip and claimable costs line up."),
    ("Public servants.", "Federal offices are spread across downtown, Tunney's Pasture, Gatineau and suburban campuses. "
                         "Ask your manager where you'll report and your hybrid-work expectations before choosing an "
                         "area. The National Capital Region had about 146,000 federal employees in March 2026."),
    ("How I help:", "I'll coordinate around your posting date, run virtual showings if you're out of town, and line "
                    "you up with lenders, lawyers and inspectors who know relocation paperwork."),
]

THINGS = [
    ("Rideau Canal", "a UNESCO World Heritage Site; walk or bike it in summer, skate it in winter when conditions allow."),
    ("ByWard Market", "food, patios and local vendors in one of Canada's oldest markets."),
    ("Parliament Hill & the national museums", "the War Museum, Museum of Nature, National Gallery and more."),
    ("Gatineau Park", "hiking, cycling and cross-country skiing about 20 minutes from downtown."),
    ("Lansdowne Park", "home of the Ottawa REDBLACKS and a weekend farmers' market."),
    ("Festivals", "Winterlude in February, Canadian Tulip Festival in May, Bluesfest and Canada Day in summer."),
]
TIPS = [
    ("Winter is real.", "Budget for winter tires, a snow-removal plan and good boots; you'll use all three from December to March."),
    ("Bilingual helps.", "English works everywhere, but French is an asset for many federal jobs and in the east end."),
    ("Watch property taxes.", "They differ by area and home value; I'll estimate them for any home you like."),
    ("Join your community association.", "It's the fastest way to meet neighbours and learn what's planned nearby."),
    ("A welcoming, diverse city.", "Ottawa has large newcomer communities, including a growing Persian community, with "
                                   "shops, restaurants and cultural events across the city."),
]

STEPS_LEAD = "Most moves follow the same nine steps. Start the first three before you ever book a showing."
STEPS = [
    ("Talk to me first (it's free).", "We'll map your must-haves, commute, schools and timeline."),
    ("Get mortgage pre-approved.", "Know your budget and lock in a rate hold. Try the Mortgage Calculator at ottawaidealhomes.ca for a first estimate."),
    ("Plan your closing costs.", "Budget roughly 1.5–4% of the price for Ontario land transfer tax, legal fees, inspection and adjustments. First-time buyers may qualify for a land transfer tax refund and the federal Home Buyers' Plan or FHSA."),
    ("Explore neighbourhoods.", "In person or by video tour. I'll send you listings from the MLS® the moment they match."),
    ("View homes.", "We'll compare each one against your list, not just how it looks on the day."),
    ("Make an offer.", "I'll pull recent comparable sales and negotiate price, conditions and closing date."),
    ("Firm up conditions.", "Usually financing and a home inspection within about 5 business days."),
    ("Work with your lawyer.", "They handle title, taxes and funds; your deposit is usually due within 24 hours of acceptance."),
    ("Closing day.", "Keys in hand, and I'll share my list of trusted movers, contractors and utility contacts."),
]
TOOLS = [
    ("HAI", "our AI assistant, ready to answer your Ottawa and home-buying questions any time.", SITE + "/hai"),
    ("Home Evaluation", "see what a home is worth, including one you're selling before your move.", SITE + "/home-evaluation"),
    ("Mortgage Calculator", "built for Canadian mortgage rules.", SITE + "/mortgage-calculator"),
]
DISCLAIMER = ("This guide is general information, not legal, tax or financial advice. Confirm details with your lawyer, "
              "lender and the relevant government programs.")
ABOUT = ("Licensed REALTOR® in Ottawa since 2021, living here for about 20 years, with an MBA and a PhD in Information "
         "Management, so you get local knowledge backed by real data.")
ABOUT_CTA = ("Ready for the next step? Book a free relocation call and I'll build you a personalized shortlist of "
             "neighbourhoods, schools and homes.")

# ------------------------------------------------------------------ drawing helpers ---------------
_logo = ImageReader(LOGO)


def logo(c, x, y, h):
    c.drawImage(_logo, x, y, width=h * 1600 / 1728, height=h, mask="auto", preserveAspectRatio=True)


def text(c, x, y, s, font=R, size=10, color=INK, spacing=0, align="left"):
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
    t.setCharSpace(0)
    c.drawText(t)


def para(c, x, y, s, width, font=R, size=10, leading=None, color=INK):
    leading = leading or size * 1.45
    c.setFont(font, size)
    c.setFillColor(color)
    for ln in simpleSplit(s, font, size, width):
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


def brand_row(c, y):
    logo(c, M, y, 15)
    text(c, M + 20, y + 3.5, BRAND, SB, 8.5, INK, spacing=1.6)


def footer(c, page, total):
    hairline(c, M, W - M, FOOT_Y + 16)
    text(c, M, FOOT_Y + 4, f"{NAME}, {TITLE}  ·  {PHONE}  ·  {EMAIL}  ·  {WEB}", R, 7.5, GREY)
    text(c, M, FOOT_Y - 6, f"{BROKERAGE}  ·  Independently owned and operated", R, 7, GREY)
    text(c, W - M, FOOT_Y + 4, f"Page {page} of {total}", R, 7.5, GREY, align="right")
    text(c, W - M, FOOT_Y - 6, GUIDE_TITLE, R, 7, GREY, align="right")


def page_header(c, kicker, title, subtitle):
    y = H - M - 15
    brand_row(c, y)
    text(c, W - M, y + 3.5, kicker, SB, 8, GREY, spacing=1.4, align="right")
    y -= 36
    text(c, M, y, title, SB, 24, INK, spacing=-0.4)
    if subtitle:
        y -= 18
        text(c, M, y, subtitle, R, 11, GREY)
    y -= 12
    hairline(c, M, W - M, y)
    return y - 18


# ------------------------------------------------------------------ flow blocks -------------------
# Each block knows its height (for the width it is given) and draws itself from a top y. The Flow
# breaks pages between blocks, never inside one, so nothing can run into the footer.
class Block:
    gap = 10   # space after this block

    def height(self, width): raise NotImplementedError
    def draw(self, c, x, y, width): raise NotImplementedError


class Lead(Block):
    def __init__(self, s, size=11.5, leading=16.5, color=BODY): self.s, self.size, self.leading, self.color = banned(s), size, leading, color
    def height(self, w): return para_height(self.s, w, R, self.size, self.leading)
    def draw(self, c, x, y, w): para(c, x, y - self.size, self.s, w, R, self.size, self.leading, self.color)


class Para(Block):
    def __init__(self, s, size=9.5, leading=13.5, color=BODY): self.s, self.size, self.leading, self.color = banned(s), size, leading, color
    def height(self, w): return para_height(self.s, w, R, self.size, self.leading)
    def draw(self, c, x, y, w): para(c, x, y - self.size, self.s, w, R, self.size, self.leading, self.color)


class Heading(Block):
    """Small-caps section label with a hairline, the same device as the buyer guide's checklist titles."""
    gap = 14
    def __init__(self, s): self.s = s
    def height(self, w): return 16
    def draw(self, c, x, y, w):
        text(c, x, y - 9, self.s.upper(), SB, 8.5, INK, spacing=1.3)
        hairline(c, x, x + w, y - 16)


class Spacer(Block):
    def __init__(self, h): self.h = h; self.gap = 0
    def height(self, w): return self.h
    def draw(self, c, x, y, w): pass


class Bullets(Block):
    """Items are strings or (bold lead, rest) pairs; `numbered` prints 1. 2. 3."""
    def __init__(self, items, numbered=False, size=9.5, leading=13.5):
        self.items, self.numbered, self.size, self.leading = items, numbered, size, leading
        self.indent = 18 if numbered else 12

    def _lines(self, it, w):
        s = it if isinstance(it, str) else (it[0] + " " + it[1])
        return simpleSplit(banned(s), R, self.size, w - self.indent)

    def height(self, w):
        return sum(len(self._lines(it, w)) * self.leading + 4 for it in self.items) - 4

    def draw(self, c, x, y, w):
        yy = y - self.size
        for i, it in enumerate(self.items, 1):
            if self.numbered:
                text(c, x, yy, f"{i}.", SB, self.size, GREY)
            else:
                c.setFillColor(INK); c.circle(x + 3, yy + 3, 1.6, stroke=0, fill=1)
            lines = self._lines(it, w)
            c.setFillColor(BODY)
            if isinstance(it, str):
                c.setFont(R, self.size)
                for ln in lines:
                    c.drawString(x + self.indent, yy, ln); yy -= self.leading
            else:
                # bold lead on the first line, the rest regular; wrapped with the bold prefix measured in
                lead, rest = it
                first = True
                for ln in lines:
                    if first and ln.startswith(lead):
                        c.setFont(SB, self.size); c.setFillColor(INK); c.drawString(x + self.indent, yy, lead)
                        lw = pdfmetrics.stringWidth(lead, SB, self.size)
                        c.setFont(R, self.size); c.setFillColor(BODY); c.drawString(x + self.indent + lw, yy, ln[len(lead):])
                    else:
                        c.setFont(R, self.size); c.setFillColor(BODY); c.drawString(x + self.indent, yy, ln)
                    first = False
                    yy -= self.leading
            yy -= 4
        return yy


class Checks(Bullets):
    """Bullets drawn with a small check mark instead of a dot."""
    def draw(self, c, x, y, w):
        yy = y - self.size
        for it in self.items:
            c.setStrokeColor(INK); c.setLineWidth(1.1)
            c.line(x, yy + 3, x + 2.6, yy + 0.4); c.line(x + 2.6, yy + 0.4, x + 7, yy + 6.2)
            c.setFont(R, self.size); c.setFillColor(BODY)
            for ln in self._lines(it, w):
                c.drawString(x + self.indent, yy, ln); yy -= self.leading
            yy -= 4


class Table(Block):
    """Header row on fog, hairlines between rows, every cell wrapped. `cols` are relative widths."""
    def __init__(self, header, rows, cols, size=9, leading=12.2):
        self.header, self.rows, self.cols, self.size, self.leading = header, rows, cols, size, leading
        self.pad_x, self.pad_y = 9, 6

    def _widths(self, w):
        t = float(sum(self.cols)); return [w * c / t for c in self.cols]

    def _row_h(self, row, widths, font):
        n = max(len(simpleSplit(banned(cell), font, self.size, cw - 2 * self.pad_x)) for cell, cw in zip(row, widths))
        return n * self.leading + 2 * self.pad_y

    def height(self, w):
        ws = self._widths(w)
        return self._row_h(self.header, ws, SB) + sum(self._row_h(r, ws, R) for r in self.rows)

    def draw(self, c, x, y, w):
        ws = self._widths(w)
        hh = self._row_h(self.header, ws, SB)
        c.setFillColor(SOFT); c.setStrokeColor(SOFT)
        c.roundRect(x, y - hh, w, hh, 6, stroke=0, fill=1)
        self._cells(c, x, y, ws, self.header, SB, INK)
        y -= hh
        for r in self.rows:
            rh = self._row_h(r, ws, R)
            self._cells(c, x, y, ws, r, R, BODY, first_bold=True)
            y -= rh
            hairline(c, x, x + w, y)

    def _cells(self, c, x, y, ws, row, font, color, first_bold=False):
        cx = x
        for i, (cell, cw) in enumerate(zip(row, ws)):
            f = SB if (first_bold and i == 0) else font
            col = INK if (first_bold and i == 0) else color
            c.setFont(f, self.size); c.setFillColor(col)
            yy = y - self.pad_y - self.size + 1
            for ln in simpleSplit(cell, f, self.size, cw - 2 * self.pad_x):
                c.drawString(cx + self.pad_x, yy, ln); yy -= self.leading
            cx += cw


class Tip(Block):
    """Fog box with a bold "Tip" label, used for the asides in the draft."""
    gap = 14
    def __init__(self, s, label="Tip"): self.s, self.label = banned(s), label
    def height(self, w): return 30 + para_height(self.s, w - 36, R, 9.2, 13)
    def draw(self, c, x, y, w):
        h = self.height(w)
        c.setFillColor(SOFT); c.setStrokeColor(SOFT)
        c.roundRect(x, y - h, w, h, 10, stroke=0, fill=1)
        text(c, x + 18, y - 17, self.label.upper(), SB, 7.5, GREY, spacing=1.3)
        para(c, x + 18, y - 32, self.s, w - 36, R, 9.2, 13, INK)


class Cards(Block):
    """Two-column cards: (title, best for, watch for). Balanced by height, never by count."""
    gap = 0
    def __init__(self, items): self.items = items

    def _card_h(self, it, cw):
        t, best, watch = it
        return 16 + 8 + para_height(best, cw - 28, R, 9, 12.5) + 10 + para_height(watch, cw - 28, R, 9, 12.5) + 16 + 12

    def _split(self, w):
        cw = (w - GUTTER) / 2
        left, right, hl, hr = [], [], 0.0, 0.0
        for it in self.items:
            h = self._card_h(it, cw)
            if hl <= hr: left.append(it); hl += h
            else: right.append(it); hr += h
        return cw, left, right, max(hl, hr)

    def height(self, w): return self._split(w)[3] - 12

    def draw(self, c, x, y, w):
        cw, left, right, _ = self._split(w)
        for col, items in ((x, left), (x + cw + GUTTER, right)):
            yy = y
            for it in items:
                t, best, watch = it
                h = self._card_h(it, cw) - 12
                c.setFillColor(WHITE); c.setStrokeColor(LINE); c.setLineWidth(0.8)
                c.roundRect(col, yy - h, cw, h, 12, stroke=1, fill=0)
                text(c, col + 14, yy - 18, t, SB, 11.5, INK, spacing=-0.2)
                y2 = yy - 34
                text(c, col + 14, y2, "BEST FOR", SB, 7, GREY, spacing=1.2)
                y2 = para(c, col + 14, y2 - 12, best, cw - 28, R, 9, 12.5, BODY)
                y2 -= 1
                text(c, col + 14, y2, "WATCH FOR", SB, 7, GREY, spacing=1.2)
                para(c, col + 14, y2 - 12, watch, cw - 28, R, 9, 12.5, BODY)
                yy -= h + 12


class TwoCol(Block):
    """Two independent columns of blocks (left list, right list), drawn side by side."""
    def __init__(self, left, right): self.left, self.right = left, right
    @staticmethod
    def _h(blocks, w): return sum(b.height(w) + b.gap for b in blocks) - (blocks[-1].gap if blocks else 0)
    def height(self, w): return max(self._h(self.left, COL_W), self._h(self.right, COL_W))
    def draw(self, c, x, y, w):
        for col, blocks in ((x, self.left), (x + COL_W + GUTTER, self.right)):
            yy = y
            for b in blocks:
                b.draw(c, col, yy, COL_W); yy -= b.height(COL_W) + b.gap


class Steps(Block):
    """Numbered circles with a bold title and a body line, the nine-step path."""
    def __init__(self, items): self.items = items
    def _h(self, it, w): return 14 + para_height(banned(it[1]), w - 34, R, 9.2, 13) + 9
    def height(self, w): return sum(self._h(it, w) for it in self.items) - 9
    def draw(self, c, x, y, w):
        yy = y
        for i, (t, s) in enumerate(self.items, 1):
            c.setFillColor(INK); c.circle(x + 10, yy - 10, 10, stroke=0, fill=1)
            text(c, x + 10, yy - 13.2, str(i), SB, 9, WHITE, align="center")
            text(c, x + 34, yy - 13, t, SB, 10.5, INK)
            para(c, x + 34, yy - 27, s, w - 34, R, 9.2, 13, BODY)
            yy -= self._h((t, s), w)


class Links(Block):
    """Free tools: bold name, one line, URL under it (clickable)."""
    def __init__(self, items): self.items = items
    def height(self, w): return sum(12 + para_height(s, w - 14, R, 9.2, 13) + 12 + 8 for _, s, _ in self.items) - 8
    def draw(self, c, x, y, w):
        yy = y
        for name, s, url in self.items:
            text(c, x, yy - 10, name, SB, 10, INK)
            y2 = para(c, x, yy - 24, s, w - 14, R, 9.2, 13, BODY)
            text(c, x, y2 + 2, url.replace("https://", ""), MD, 8.5, GREY)
            c.linkURL(url, (x, y2 - 2, x + 220, y2 + 10), relative=0)
            yy -= 12 + para_height(s, w - 14, R, 9.2, 13) + 12 + 8


class Glance(Block):
    """Four fog tiles: big figure, small label (Ottawa at a glance)."""
    def __init__(self, items): self.items = items
    def height(self, w): return 84
    def draw(self, c, x, y, w):
        n = len(self.items); gap = 12; tw = (w - gap * (n - 1)) / n
        for i, (fig, lab) in enumerate(self.items):
            tx = x + i * (tw + gap)
            c.setFillColor(SOFT); c.setStrokeColor(SOFT)
            c.roundRect(tx, y - 84, tw, 84, 12, stroke=0, fill=1)
            text(c, tx + 14, y - 36, fig, SB, 20, INK, spacing=-0.6)
            para(c, tx + 14, y - 54, lab, tw - 28, R, 8.5, 11.5, GREY)


class Tools(Block):
    """Free tools as three columns in one fog box: name, one line, URL (clickable)."""
    def __init__(self, items): self.items = items
    def height(self, w): return 92
    def draw(self, c, x, y, w):
        c.setFillColor(SOFT); c.setStrokeColor(SOFT)
        c.roundRect(x, y - 92, w, 92, 12, stroke=0, fill=1)
        n = len(self.items); cw = (w - 36) / n
        for i, (name, s, url) in enumerate(self.items):
            tx = x + 18 + i * cw
            text(c, tx, y - 24, name, SB, 10.5, INK)
            y2 = para(c, tx, y - 40, s, cw - 16, R, 8.8, 12.2, BODY)
            text(c, tx, y - 78, url.replace("https://", ""), MD, 8, GREY)
            c.linkURL(url, (tx, y - 82, tx + cw - 16, y - 70), relative=0)


class Flow:
    """Pours blocks onto pages under a repeated header; the kicker gets "CONTINUED" on later pages."""

    def __init__(self, doc, kicker, title, subtitle):
        self.d, self.kicker, self.title, self.subtitle = doc, kicker, title, subtitle
        self.y = None

    def _start(self, cont):
        self.d.new_page()
        self.y = page_header(self.d.c, self.kicker + ("  ·  CONTINUED" if cont else ""), self.title, self.subtitle if not cont else "")

    def add(self, *blocks):
        w = W - 2 * M
        for b in blocks:
            h = b.height(w)
            if self.y is None:
                self._start(False)
            elif self.y - h < BOTTOM and not isinstance(b, Heading):
                self._start(True)
            # a heading never ends a page: carry it over with its next block
            if isinstance(b, Heading) and self.y - h - 40 < BOTTOM:
                self._start(True)
            if os.environ.get("FLOW_DEBUG"):
                print(f"  p{self.d.page} {type(b).__name__:8s} h={h:6.1f} y_before={self.y:6.1f} -> {self.y - h - b.gap:6.1f}")
            b.draw(self.d.c, M, self.y, w)
            self.y -= h + b.gap
        return self


class Doc:
    def __init__(self, c, total): self.c, self.total, self.page = c, total, 0
    def new_page(self):
        if self.page: self.c.showPage()
        self.page += 1
        footer(self.c, self.page, self.total)


# ------------------------------------------------------------------ portrait + cover ---------------
_PORTRAIT_RATIO = 1.0
_portrait_cache = None


def _portrait():
    global _portrait_cache, _PORTRAIT_RATIO
    if _portrait_cache is None:
        from PIL import Image
        im = Image.open(PORTRAIT).convert("RGBA")
        im = im.crop(im.getbbox())
        target_w = 820
        im = im.resize((target_w, int(im.height * target_w / im.width)), Image.LANCZOS)
        _PORTRAIT_RATIO = im.height / im.width
        buf = io.BytesIO(); im.save(buf, "PNG", optimize=True); buf.seek(0)
        _portrait_cache = ImageReader(buf)
    return _portrait_cache


def cover(d):
    d.new_page(); c = d.c
    y = H - M - 26
    logo(c, M, y, 26)
    text(c, M + 34, y + 7, BRAND, SB, 11, INK, spacing=2.2)
    y = H - 205
    text(c, M, y + 34, "CLIENT RESOURCES  ·  FREE RELOCATION GUIDE", SB, 8.5, GREY, spacing=1.6)
    text(c, M, y, "The Ultimate", SB, 40, INK, spacing=-1.2)
    text(c, M, y - 46, "Ottawa Guide", SB, 40, INK, spacing=-1.2)
    y -= 78
    y = para(c, M, y, "Neighbourhoods, schools, home prices and the step-by-step buying process: everything you need "
                      "before you move to Ottawa, in one place.", W - 2 * M - 150, R, 12.5, 18.5, BODY)
    y -= 22
    text(c, M, y, "WHAT'S INSIDE", SB, 8.5, INK, spacing=1.6)
    hairline(c, M, W - M, y - 7)
    y -= 30
    top = y
    for i, (t, s) in enumerate(CONTENTS, 1):
        col = M if i <= 4 else M + COL_W + GUTTER
        yy = top - ((i - 1) % 4) * 40
        text(c, col, yy, f"{i:02d}", MD, 11, GREY)
        text(c, col + 28, yy, t, SB, 12.5, INK)
        text(c, col + 28, yy - 15, s, R, 9.5, GREY)
    y = top - 4 * 40
    pw = 215
    c.drawImage(_portrait(), M - 18, FOOT_Y + 28, width=pw, height=pw * _PORTRAIT_RATIO, mask="auto", preserveAspectRatio=True, anchor="sw")
    px = M + pw - 10
    yb = FOOT_Y + 130
    text(c, px, yb, "YOUR OTTAWA GUIDE", SB, 8, GREY, spacing=1.4)
    text(c, px, yb - 20, NAME, SB, 16, INK, spacing=-0.2)
    text(c, px, yb - 36, f"{TITLE}  ·  {BROKERAGE}", R, 9.5, BODY)
    text(c, px, yb - 50, "About 20 years in Ottawa  ·  Founder, Ottawa Ideal Homes", R, 9.5, BODY)
    text(c, px, yb - 70, PHONE, MD, 9.5, INK)
    text(c, px, yb - 84, EMAIL, MD, 9.5, INK)
    text(c, px, yb - 98, WEB + "/resources/ottawa-guide", MD, 9.5, INK)
    c.linkURL(SITE + "/resources/ottawa-guide", (px, yb - 102, px + 200, yb - 90), relative=0)
    text(c, W - M, H - M - 22, AS_OF.upper(), SB, 8, GREY, spacing=1.4, align="right")


def about_page(d):
    d.new_page(); c = d.c
    y0 = page_header(c, "YOUR OTTAWA GUIDE", "Narges Shahsavarani", f"{TITLE}  ·  {BROKERAGE}  ·  Founder, Ottawa Ideal Homes")
    # left column: bio, contact, the call to action; it must end above the portrait (bottom-left)
    lw = COL_W
    y = para(c, M, y0 - 12, ABOUT, lw, R, 10.5, 15, BODY)
    y -= 12
    rows = [("Phone", PHONE, "tel:6132634943"), ("Email", EMAIL, "mailto:" + EMAIL), ("Website", WEB, SITE), ("Brokerage", BROKERAGE, None)]
    for k, v, url in rows:
        text(c, M, y, k.upper(), SB, 7.5, GREY, spacing=1.2)
        text(c, M + 70, y, v, MD, 10, INK)
        if url: c.linkURL(url, (M + 70, y - 3, M + lw, y + 10), relative=0)
        y -= 19
    y -= 10
    bh = 26 + para_height(ABOUT_CTA, lw - 36, R, 10, 14.5) + 44
    c.setFillColor(INK); c.setStrokeColor(INK)
    c.roundRect(M, y - bh, lw, bh, 14, stroke=0, fill=1)
    text(c, M + 18, y - 20, "NEXT STEP", SB, 7.5, HexColor("#A1A1A6"), spacing=1.3)
    y2 = para(c, M + 18, y - 37, ABOUT_CTA, lw - 36, R, 10, 14.5, WHITE)
    text(c, M + 18, y2 - 6, "Book a free relocation call", SB, 10, WHITE)
    text(c, M + 18, y2 - 19, "calendly.com/ottawaidealhomes/consultation", R, 8, HexColor("#D2D2D7"))
    c.linkURL(BOOK_URL, (M + 18, y2 - 23, M + lw - 18, y2 + 4), relative=0)
    y -= bh
    pw = 200
    portrait_top = FOOT_Y + 28 + pw * _PORTRAIT_RATIO
    assert y > portrait_top + 10, "about page: the left column runs into the portrait"
    c.drawImage(_portrait(), M - 18, FOOT_Y + 28, width=pw, height=pw * _PORTRAIT_RATIO, mask="auto", preserveAspectRatio=True, anchor="sw")
    # right column: how I help, the disclaimer, the legal foot
    rx, rw = M + COL_W + GUTTER, COL_W
    y = y0 - 4
    text(c, rx, y, "HOW I HELP", SB, 8.5, INK, spacing=1.3)
    hairline(c, rx, rx + rw, y - 7)
    y -= 26
    for s in HOW_I_HELP:
        c.setStrokeColor(INK); c.setLineWidth(1.1)
        c.line(rx, y + 3, rx + 2.6, y + 0.4); c.line(rx + 2.6, y + 0.4, rx + 7, y + 6.2)
        y = para(c, rx + 14, y, s, rw - 14, R, 9.5, 13.5, BODY) - 4
    y -= 10
    y = para(c, rx, y, DISCLAIMER, rw, R, 8.5, 12, GREY)
    yb = BOTTOM + 40
    assert y > yb + 24, "about page: the right column runs into the legal foot"
    text(c, rx, yb, f"{NAME}, {TITLE}", SB, 8.5, INK)
    para(c, rx, yb - 13, SOLICIT, rw, R, 7.5, 10.5, GREY)


# ------------------------------------------------------------------ build --------------------------
def build(path, total=None):
    buf = io.BytesIO() if total is None else None
    c = canvas.Canvas(buf or path, pagesize=letter, invariant=1)
    c.setTitle(f"{GUIDE_TITLE} — Ottawa Ideal Homes")
    c.setAuthor(f"{NAME}, {TITLE}, {BROKERAGE}")
    c.setSubject("Moving to Ottawa: neighbourhoods, schools, home prices and the step-by-step buying process")
    c.setCreator("Ottawa Ideal Homes")
    d = Doc(c, total or 0)
    cover(d)

    Flow(d, "WELCOME  ·  01", "Welcome to Ottawa", "Start here, and the rest of your move gets easier.").add(
        Lead("A practical, honest guide for anyone moving to Ottawa: families, newcomers to Canada, public servants "
             "and military members, from someone who has called this city home for about 20 years."),
        Para(WELCOME[0], 10, 14.5), Para(WELCOME[1], 10, 14.5), Spacer(10),
        TwoCol([Heading("Does this sound familiar?"), Bullets(FAMILIAR)],
               [Heading("By the end of this guide, you'll be able to"), Checks(OUTCOMES)]),
        Spacer(14), Heading("Ottawa at a glance"), Glance(GLANCE),
    )

    Flow(d, "HOW OTTAWA IS LAID OUT  ·  02", "How Ottawa is laid out", "One city, a compact core and big suburbs").add(
        Lead(LAYOUT_INTRO),
        Table(*LAYOUT_TABLE, cols=[1.1, 2.1, 2.3]), Spacer(6),
        Heading("Getting around"), Para(GETTING_AROUND),
        Tip(GATINEAU_TIP),
    )

    Flow(d, "NEIGHBOURHOOD HIGHLIGHTS  ·  03", "Neighbourhood highlights", "Honest snapshots of the areas I'm asked about most").add(
        Lead("Every neighbourhood suits someone. The right one depends on your commute, your budget and your stage of life."),
        Cards(NEIGHBOURHOODS),
    )

    Flow(d, "HOME STYLES  ·  04", "Home styles you'll find in Ottawa", "From century brick to new-build townhomes").add(
        Lead("Ottawa has every housing type, and the mix changes block by block. These are the names you will see on listings."),
        Table(*STYLES_TABLE, cols=[1.3, 2.2, 2.2]), Spacer(4),
        Tip(WINTER_TIP),
    )

    Flow(d, "OTTAWA PRICES  ·  05", "Ottawa real estate prices", "What homes actually sold for this autumn").add(
        Lead(PRICES_LEAD),
        Table(*PRICES_TABLE, cols=[2.4, 1.1, 1.5]), Spacer(2),
        Para(PRICES_SOURCE, 8, 11, GREY), Spacer(4),
        Tip(PRICES_MEANING, "What this means for you"),
        Tip(CLOSING_TIP, "Budget beyond the price"),
    )

    Flow(d, "SCHOOLS IN OTTAWA  ·  06", "Schools in Ottawa", "Your address decides your child's public school, so choose both together").add(
        Heading("The four publicly funded school boards"),
        Table(*BOARDS_TABLE, cols=[3.0, 2.0, 0.9]),
        Para(BOARDS_NOTE, 9, 12.5, GREY), Spacer(2),
        Heading("How the system works"), Bullets(HOW_SYSTEM, size=9.2, leading=12.8), Spacer(2),
        TwoCol([Heading("How to enrol your kids"), Bullets(ENROL, numbered=True, size=9.2, leading=12.8)],
               [Heading("How to research school rankings"), Bullets(RESEARCH, size=9.2, leading=12.8), Spacer(4),
                Para("Tip: " + SCHOOLS_TIP, 9.2, 12.8, INK)]),
    )

    Flow(d, "RELOCATION & LOCAL LIFE  ·  07", "Military & public-service relocation", "Let your workplace drive where you look").add(
        Lead(RELOCATION_LEAD),
        Bullets(RELOCATION), Spacer(10),
        Heading("Things to do: year-round favourites"), Bullets(THINGS), Spacer(10),
        Heading("Local tips from me"), Bullets(TIPS),
    )

    Flow(d, "NINE STEPS  ·  08", "How to move to and buy a home in Ottawa", "Start the first three before you ever book a showing").add(
        Lead("Most moves follow the same nine steps."),
        Steps(STEPS), Spacer(6),
        Heading("Free tools on ottawaidealhomes.ca"), Tools(TOOLS),
    )

    about_page(d)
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
