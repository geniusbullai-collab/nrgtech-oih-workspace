# RESTORED 2026-12-03 from the Claude chat transcript (chat 45a62ecc, tool calls of 2026-08-24 15:19 UTC): the file lived in a
# session scratchpad and was never saved into the repo. It reflects the 2026-08-24 version (last Write + 1 Edit).
import urllib.request
import io
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch
from reportlab.lib.colors import HexColor
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader

PAGE_W, PAGE_H = letter
MARGIN_L = 0.62 * inch
MARGIN_R = 0.62 * inch
MARGIN_TOP = 0.62 * inch
MARGIN_BOTTOM = 0.62 * inch + 34

INK = HexColor("#1D1D1F")
MUTED = HexColor("#6E6E73")
HAIRLINE = HexColor("#D2D2D7")

LOGO_URL = "https://info7dc9d1b16a5-ruvta.wordpress.com/wp-content/uploads/2026/08/oih-logo-header-v3.png"
_logo_cache = None

AGENT_NAME = "Narges Shahsavarani"
BROKERAGE = "REALTOR®, Royal LePage Team Realty, Brokerage"
PHONE = "(613) 263-4943"
EMAIL = "narges@ottawaidealhomes.ca"
SITE = "ottawaidealhomes.ca"

COL_GAP = 20
CHECKBOX_SIZE = 10
CHECKBOX_TEXT_GAP = 14
ITEM_LINE_HEIGHT = 12.4
ITEM_FONT_SIZE = 9.3
SECTION_TITLE_FONT_SIZE = 11
SECTION_TITLE_GAP = 18
SECTION_TRAILING_GAP = 22
SECTION_TITLE_RULE_OVERHEAD = 24


def _get_logo():
    global _logo_cache
    if _logo_cache is None:
        req = urllib.request.Request(LOGO_URL, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req) as resp:
            _logo_cache = ImageReader(io.BytesIO(resp.read()))
    return _logo_cache


def _wrap_text(c, text, font_name, font_size, max_width):
    words = text.split()
    lines = []
    cur = ""
    for w in words:
        trial = (cur + " " + w).strip()
        if c.stringWidth(trial, font_name, font_size) <= max_width:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines or [""]


def item_height(c, text, col_width):
    text_width = col_width - CHECKBOX_TEXT_GAP
    lines = _wrap_text(c, text, "Helvetica", ITEM_FONT_SIZE, text_width)
    return len(lines) * ITEM_LINE_HEIGHT + 4


def _draw_logo_and_brand(c, kicker_text):
    logo = _get_logo()
    logo_size = 15
    logo_x = MARGIN_L
    logo_y = PAGE_H - MARGIN_TOP - logo_size + 3
    c.drawImage(logo, logo_x, logo_y, width=logo_size, height=logo_size, mask="auto", preserveAspectRatio=True)

    c.setFont("Helvetica-Bold", 9.5)
    c.setFillColor(MUTED)
    c.drawString(logo_x + logo_size + 7, PAGE_H - MARGIN_TOP - 8, "OTTAWA IDEAL HOMES")

    c.setFont("Helvetica", 9.5)
    c.setFillColor(HAIRLINE)
    kicker_w = c.stringWidth(kicker_text, "Helvetica", 9.5)
    c.drawString(PAGE_W - MARGIN_R - kicker_w, PAGE_H - MARGIN_TOP - 8, kicker_text)

    c.setStrokeColor(HAIRLINE)
    c.setLineWidth(0.8)
    rule_y = PAGE_H - MARGIN_TOP - 16.5
    c.line(MARGIN_L, rule_y, PAGE_W - MARGIN_R, rule_y)
    return rule_y


def draw_header(c, pdf_title, title, subtitle, kicker):
    rule_y = _draw_logo_and_brand(c, kicker)
    y = rule_y - 36.5
    c.setFont("Helvetica-Bold", 28)
    c.setFillColor(INK)
    c.drawString(MARGIN_L, y, title)
    y -= 21
    c.setFont("Helvetica", 12)
    c.setFillColor(MUTED)
    c.drawString(MARGIN_L, y, subtitle)
    return y - 27


def draw_continued_header(c, kicker):
    rule_y = _draw_logo_and_brand(c, kicker + " (CONTINUED)")
    return rule_y - 27


def draw_footer(c):
    c.setStrokeColor(HAIRLINE)
    c.setLineWidth(0.8)
    rule_y = MARGIN_BOTTOM - 20
    c.line(MARGIN_L, rule_y, PAGE_W - MARGIN_R, rule_y)

    c.setFont("Helvetica-Bold", 9.5)
    c.setFillColor(MUTED)
    c.drawString(MARGIN_L, rule_y - 16, AGENT_NAME)

    c.setFont("Helvetica", 9)
    c.setFillColor(MUTED)
    c.drawString(MARGIN_L, rule_y - 29, BROKERAGE)

    right_text = f"{PHONE}  ·  {EMAIL}"
    c.drawString(PAGE_W - MARGIN_R - c.stringWidth(right_text, "Helvetica", 9), rule_y - 16, right_text)
    c.drawString(PAGE_W - MARGIN_R - c.stringWidth(SITE, "Helvetica", 9), rule_y - 29, SITE)


def _balanced_columns(c, items, col_width):
    heights = [item_height(c, text, col_width) for text in items]
    col_a, col_b = [], []
    h_a, h_b = 0.0, 0.0
    for text, h in zip(items, heights):
        if h_a <= h_b:
            col_a.append(text)
            h_a += h
        else:
            col_b.append(text)
            h_b += h
    return col_a, col_b, max(h_a, h_b)


def section_height(c, section_title, items, col_width):
    _, _, tallest = _balanced_columns(c, items, col_width)
    return SECTION_TITLE_RULE_OVERHEAD + tallest + SECTION_TRAILING_GAP


def draw_section(c, y, title, items, col_width):
    c.setFont("Helvetica-Bold", 11)
    c.setFillColor(INK)
    c.drawString(MARGIN_L, y, title)
    c.setStrokeColor(HAIRLINE)
    c.setLineWidth(0.8)
    rule_y = y - 8
    c.line(MARGIN_L, rule_y, PAGE_W - MARGIN_R, rule_y)

    col_a, col_b, _ = _balanced_columns(c, items, col_width)
    col_a_x = MARGIN_L
    col_b_x = MARGIN_L + col_width + COL_GAP

    for col_items, col_x in ((col_a, col_a_x), (col_b, col_b_x)):
        cy = rule_y - SECTION_TITLE_GAP
        for text in col_items:
            text_width = col_width - CHECKBOX_TEXT_GAP
            lines = _wrap_text(c, text, "Helvetica", ITEM_FONT_SIZE, text_width)
            box_top = cy
            box_y = box_top - CHECKBOX_SIZE + 1.4
            c.setStrokeColor(INK)
            c.setLineWidth(1.1)
            c.roundRect(col_x, box_y, CHECKBOX_SIZE, CHECKBOX_SIZE, 1.8, stroke=1, fill=0)

            c.setFont("Helvetica", ITEM_FONT_SIZE)
            c.setFillColor(INK)
            ty = box_top
            for line in lines:
                c.drawString(col_x + CHECKBOX_TEXT_GAP, ty, line)
                ty -= ITEM_LINE_HEIGHT
            cy -= len(lines) * ITEM_LINE_HEIGHT + 4

    return rule_y - SECTION_TITLE_GAP - _balanced_columns(c, items, col_width)[2] - SECTION_TRAILING_GAP


def build_checklist_pdf(out_path, pdf_title, title, subtitle, kicker, sections):
    c = canvas.Canvas(out_path, pagesize=letter)
    c.setTitle(pdf_title)
    c.setAuthor("Ottawa Ideal Homes")
    c.setSubject(subtitle)

    col_width = (PAGE_W - MARGIN_L - MARGIN_R - COL_GAP) / 2

    y = draw_header(c, pdf_title, title, subtitle, kicker)

    for section_title, items in sections:
        needed = section_height(c, section_title, items, col_width)
        if y - needed < MARGIN_BOTTOM:
            draw_footer(c)
            c.showPage()
            y = draw_continued_header(c, kicker)
        y = draw_section(c, y, section_title, items, col_width)

    draw_footer(c)
    c.save()
