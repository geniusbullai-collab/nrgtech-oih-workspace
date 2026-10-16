NRGTECH — TRADE SHOW PRINT KIT  (v2, revised to match the updated website wording)
=============================================================================
v2 rebuilds all three pieces around the website's new message: "we build what happens after the lead arrives".
NO PRICING appears anywhere in this kit, by design: every plan is built from the client's NRG AI assessment.
The first versions are kept in _archive-v1/ for reference — do not send those to print.
Three pieces, each as a print-ready PDF (vector artwork, fonts embedded: Inter + IBM Plex Mono).

1-Roll-Up-Banner/      NRGTech-rollup-banner-VISTAPRINT-23.7x81.34in.pdf   23.7" x 81.34" (Vistaprint upload size, bleed included), 1 page
         (the earlier 33" x 81" version is in _archive-33x81-banner/ — do not upload it)
2-Tri-Fold-Brochure/   NRGTech-trifold-brochure-8.5x14-v2-PRINT.pdf        14" x 8.5" unfolded, +0.125" bleed (14.25" x 8.75" page), 2 pages
3-Business-Card/       NRGTech-business-card-3.5x2-v2-PRINT.pdf            3.5" x 2" trim, +0.125" bleed (3.75" x 2.25" page), 2 pages

Each folder also has a "...-v2-NO-BLEED-trim-size.pdf" (same artwork cut to the exact finished size)
for printers who don't want bleed, and preview PNGs (trim size) for quick review/sharing.

WHICH PDF TO SEND
  Send the "-v2-PRINT.pdf" (with bleed) unless the printer asks for exact trim size — then send "-v2-NO-BLEED-trim-size.pdf".
  Ask your printer for THEIR bleed/safe-zone spec before ordering; most want 0.125", some large-format shops want more.

---------------------------------------------------------------------------------------------
1) ROLL-UP BANNER  (Vistaprint upload size: 23.7" x 81.34", bleed included)
---------------------------------------------------------------------------------------------
- Redesigned 2026-09-21 to Vistaprint's template (the screenshot from their upload page): the PDF page is exactly
  23.7" x 81.34" and the background runs edge to edge, so it fills their bleed area. Upload this PDF as-is.
- Text keeps 1.9" from both sides (Vistaprint's safety line is roughly 0.5" in) and nothing sits below 73.8" from the
  top, because retractable stands hide the bottom of the banner in the base.
- QR (5.6" square) -> https://nrgtech.ca/nrg-ai   (verified: decodes correctly from the final PDF)
- No pricing anywhere. Rebuild: python3 _source/build_rollup_vistaprint.py
- Ask the printer about the banner material (a "blockout"/opaque film is best for a solid black background —
  a translucent film will show the stand behind it) and whether they include the stand + carry case.

---------------------------------------------------------------------------------------------
2) TRI-FOLD BROCHURE  (14" x 8.5" unfolded, C-fold / letter fold)
---------------------------------------------------------------------------------------------
Page 1 = OUTSIDE, Page 2 = INSIDE. Print double-sided. The two pages are set up
so that page 2 sits behind page 1 as if you flipped the sheet left-to-right (like turning a page in a book).

Panel widths (the flap that folds in is 1/8" narrower so the fold sits flat):
  OUTSIDE, left -> right:  [Inside-flap  4.5625"] [Back cover 4.71875"] [Front cover 4.71875"]
  INSIDE,  left -> right:  [Panel 1 4.71875"]     [Panel 2 4.71875"]    [Panel 3 / flap 4.5625"]
  Fold lines from the left edge:  outside at 4.5625" and 9.28125"  |  inside at 4.71875" and 9.4375"

Reading order for the customer: Front cover -> open -> Panel 1 (platform) + "Why NRGTech" flap ->
open flap -> Panels 1, 2, 3 (platform / AI / every stage + how it works) -> Back cover (QR + contact).
- Nothing important sits within 0.3" of a fold or 0.4" of the outer edge.
- Full dark coverage on both sides: ask the printer to SCORE the folds before folding so the ink doesn't crack.
- QR (1.95") -> https://nrgtech.ca/nrg-ai

---------------------------------------------------------------------------------------------
3) BUSINESS CARD  (3.5" x 2", double-sided)
---------------------------------------------------------------------------------------------
Page 1 = FRONT (black, logo). Page 2 = BACK (white, contact + QR).
- Generic company card (no personal name/phone) so anyone at the booth can hand it out.
- The back is white so people can write on it: choose a finish that takes pen (matte/uncoated), not gloss/UV, on the back.
- QR is ~1" square (modules ~0.9 mm) — scans fine; do one test scan from the printed proof before approving.

---------------------------------------------------------------------------------------------
COLOUR NOTES (please read before printing)
---------------------------------------------------------------------------------------------
- Files are RGB with pure black (#000000) backgrounds. Brand colours: teal #4fa7b8, indigo #7c8ce0.
- Large-format banner: RGB is normally fine (the printer's RIP converts).
- Brochure and card: ask the printer to convert to CMYK and to use a RICH BLACK (e.g. C60 M40 Y40 K100) for the
  big black areas; plain K-only black prints washed-out and streaky on large solid areas. Teal/indigo will shift a
  little in CMYK — ask for a HARD-COPY PROOF of the brochure and card before the full run.

FONTS / EDITING
  Fonts are embedded in the PDFs — no installs needed to print. To change copy, edit the *.tpl.html files in _source/
  and run:   python3 _source/build.py all    (needs Google Chrome + PyMuPDF; regenerating the QR needs `pip install segno`).
  The brand system used here is documented in nrgtech_brand_book.html (one folder up).

NOT INCLUDED (on purpose)
  Event name/date/booth number (so the pieces stay reusable at any event), a phone number, and ANY pricing —
  no prices, no "starting at", no fees, no booth price sheet. The only money-related wording is what the website
  already says: a free 2-minute assessment, no markup on third-party costs, and "you pay nothing until you've
  confirmed your plan". Give booth staff one answer to "how much?": every plan is built from the assessment.
