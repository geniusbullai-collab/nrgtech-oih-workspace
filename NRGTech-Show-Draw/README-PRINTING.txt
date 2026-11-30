NRGTech — Ottawa Real Estate Show prize-draw flyer
====================================================

FILES
  NRGTech-draw-flyer-A4-landscape-PRINT.pdf            A4 landscape (11.693" x 8.268") + 0.125" bleed
                                                       -> page size 11.943" x 8.513". Send THIS to the printer.
  NRGTech-draw-flyer-A4-landscape-NO-BLEED-trim-size.pdf  Same artwork at exact finished size, for printers
                                                       who don't want bleed (or for your own office printer).
  preview-draw-flyer.png                               Quick-review image, trim size.

Fonts are embedded (Inter + IBM Plex Mono). Single sided, full-bleed dark background.

PRINTING ON YOUR OWN PRINTER
  Use the NO-BLEED file, A4, landscape, "Actual size" / 100% scale (not "Fit to page"), and turn ON
  "Print background graphics" if your print dialog offers it. The dark background uses a lot of toner —
  if copies look washed out, a print shop on 100lb/150gsm silk or matte stock is worth it for a booth piece.

WHAT THE QR CODE DOES
  Decodes to https://nrgtech.ca/draw — verified by decoding it back out of the finished PDF, not just
  by generating it. It opens the entry form (name, email required; brokerage and phone optional).
  Error-correction level H, so it still scans if a corner gets scuffed at the booth.
  TEST IT with your own phone from a printed copy before the doors open.

WHAT'S ON THE FLYER (and why)
  - "Ottawa Real Estate Show · October 22, 2026 / NRGTech · Booth 26" top right, so people know where to find you.
  - No dollar value for the prize, per your decision. The prize is the real "Agent Essentials" package
    (your Solo Starter catalogue tier, renamed for this giveaway), and its eight inclusions are listed instead.
  - The fine print is the draw's terms: open to all attendees 19+, one entry per person, email required,
    entries close when the show closes, winner drawn Oct 23 and emailed within two business days, re-draw
    after 7 days of no reply, the full build plus the first three months of hosting/monitoring/updates/support
    free (standard monthly rate after that, cancellable), third-party costs (MLS board feed, domain, CRM
    platform) billed at cost with no markup, anything outside the package quoted separately, no cash value,
    and a CASL/PIPEDA line about what you do with their details. Read it once and tell me if anything should change —
    it is what you are committing to publicly.
  - 19+ is Ontario's age of majority.

TO CHANGE ANYTHING
  Edit _source/build_flyer.py (the EVENT / DATE / BOOTH constants, the INCLUDES list, or the fine print)
  and run:   python3 _source/build_flyer.py
  That re-renders the PDFs and the preview. Needs Google Chrome and PyMuPDF (both already installed here).
  If the entry URL ever changes, regenerate the QR too:
    python3 -c "import segno; segno.make('https://nrgtech.ca/draw', error='h').save('_source/assets/qr-draw.svg', kind='svg', scale=1, border=2, dark='#0a0a0c', light=None)"

KNOWN GOTCHA (applies to every NRGTech print piece)
  Don't use background-clip:text gradient headlines in a print-to-PDF piece — Chrome leaves a stray border
  artifact. This flyer uses a solid teal accent instead, which is why "website" is flat teal, not a gradient.
