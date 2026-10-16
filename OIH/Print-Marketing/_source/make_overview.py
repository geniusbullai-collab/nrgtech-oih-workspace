#!/usr/bin/env python3
"""Rebuilds 00-Overview-all-pieces.png from the current preview PNGs. Run from OIH/Print-Marketing: python3 _source/make_overview.py"""
from PIL import Image, ImageDraw, ImageFont
tiles = [
 ("01-Business-Card/preview-front.png","Business card","3.5 x 2 in · front"), ("01-Business-Card/preview-back.png","Business card","back · QR opens the website"),
 ("02-Tri-Fold-Brochure/preview-outside.png","Tri-fold brochure","letter · outside"), ("02-Tri-Fold-Brochure/preview-inside.png","Tri-fold brochure","letter · inside"),
 ("03-Home-Value-Postcard/preview-front.png","Home-value postcard","9 x 6 in · front"), ("03-Home-Value-Postcard/preview-back.png","Home-value postcard","back · QR opens Home Evaluation"),
 ("04-Thank-You-Card/preview-outside.png","Thank-you card","5 x 7 folded · back (review) | front"), ("05-2027-Wall-Calendar/preview-cover.png","2027 wall calendar","8.5 x 11 in · cover"),
 ("05-2027-Wall-Calendar/preview-feb.png","Calendar month","neighbourhood spotlight"), ("05-2027-Wall-Calendar/preview-jul.png","Calendar month","website tool month"),
 ("06-2027-Fridge-Magnet/preview.png","2027 fridge magnet","4.25 x 7.25 in (Vistaprint)"), ("08-Tote-Bag-Imprint/preview-tote-black.png","Tote / gift bag","10 x 10 in imprint"),
 ("07-Pen-Imprint/preview-pen-black.png","Pen","2 x 0.3 in imprint"), ("09-Welcome-Home-Gift/preview-front.png","Gift tag","2 x 3.5 in · front"),
 ("09-Welcome-Home-Gift/preview-keychain-black.png","Keychain · side A","1.5 in round · logo"), ("09-Welcome-Home-Gift/preview-keychainqr-black.png","Keychain · side B","QR opens the website"),
 ("10-Door-Hanger/preview-front.png","Door hanger","4.25 x 11 in · front + tear-off card"), ("10-Door-Hanger/preview-back.png","Door hanger","back"),
]
COLS, TW, TH, PAD, CAP = 4, 740, 600, 40, 70
rows = (len(tiles)+COLS-1)//COLS
sheet = Image.new("RGB", (COLS*(TW+PAD)+PAD, 140 + rows*(TH+CAP+PAD)), (245,245,247)); d = ImageDraw.Draw(sheet)
fT=ImageFont.truetype("_source/fonts/Inter-700.ttf",52); fL=ImageFont.truetype("_source/fonts/Inter-600.ttf",26); fS=ImageFont.truetype("_source/fonts/Inter-400.ttf",22)
d.text((PAD, 44), "Ottawa Ideal Homes — print & promo kit 2027", fill=(29,29,31), font=fT)
for i,(p,label,sub) in enumerate(tiles):
    im = Image.open(p).convert("RGB"); im.thumbnail((TW-16, TH-16))
    x = PAD + (i%COLS)*(TW+PAD); y = 140 + (i//COLS)*(TH+CAP+PAD)
    d.rectangle([x,y,x+TW,y+TH], fill=(255,255,255), outline=(210,210,215)); sheet.paste(im, (x+(TW-im.width)//2, y+(TH-im.height)//2))
    d.text((x, y+TH+14), label, fill=(29,29,31), font=fL); d.text((x, y+TH+46), sub, fill=(110,110,115), font=fS)
sheet.save("00-Overview-all-pieces.png"); print("overview", sheet.size)
