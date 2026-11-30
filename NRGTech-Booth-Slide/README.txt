NRGTech — booth monitor slide
===============================

NRGTech-booth-slide.html             The one to show. Animated, scales to any monitor. Needs the
                                     "assets" and "fonts" folders sitting beside it — keep them together.
NRGTech-booth-slide-1920x1080.png    Static version of the same slide, for a TV that only takes images
                                     (USB stick, photo slideshow, Google Slides, PowerPoint).

HOW TO PUT IT ON THE MONITOR
  1. Open NRGTech-booth-slide.html in Chrome on the laptop driving that monitor.
  2. Drag the window onto the monitor, then go fullscreen:
       Mac:      Cmd + Ctrl + F       (or View > Enter Full Screen)
       Windows:  F11
  3. Turn off the screensaver and sleep on that laptop, or it will go dark mid-show.
     (Mac: System Settings > Lock Screen > set everything to Never. Windows: Settings > Power.)
  4. If the laptop can only mirror, set the display to "Extend" so the pitch deck and this slide can be
     on separate monitors.

  The layout is sized in screen units, so it fills a 16:9 monitor exactly and still composes correctly on
  a slightly different aspect. If your monitor is portrait, tell me and I'll rebuild it vertically.

WHAT IT ANIMATES
  Pulses travel inward along each spoke into the NRG AI hub, the ring around the hub breathes, and the
  background glow drifts slowly. It loops forever, no interaction, no sound. That's deliberate — movement
  draws the eye from across the aisle, but nothing demands attention or needs resetting.

THE MESSAGE, AND WHY IT'S WORDED THIS WAY
  Read order from a distance: the headline ("Not just a website. Your own AI agent for Canadian real
  estate."), then the hub diagram showing the agent connecting Website, CRM, MLS/DDF, Marketing, Email
  and Analytics, then the three pillars, then the closing line at the bottom — "Anyone can build you a
  website. We build the agent that runs everything behind it."

  Claim check, so nobody gets caught out at the booth: the slide says the agent is "grounded in live
  local MLS data" and "checks its own accuracy against real market outcomes and recalibrates itself".
  Both are true of what's running today (the valuation engine's nightly self-check). It deliberately does
  NOT say we trained our own AI model from scratch on Canadian data — if a technical visitor asks, the
  honest answer is: it's built on top of a frontier model, grounded in live Canadian MLS data and
  Canadian rules (CASL, PIPEDA), with the valuation engine recalibrating nightly against real sales.

  No prices, same as the rest of the booth material.

QR CODE
  Decodes to https://nrgtech.ca — verified by decoding it back out of the finished image.
  Test it with a phone from the actual monitor before the doors open; glossy screens can need an angle.

TO CHANGE ANYTHING
  Edit _source/build_slide.py — SPOKES and PILLARS hold the diagram and the three points, the headline
  and closing line are in page_html() — then run:
      python3 _source/build_slide.py
  That rewrites both the HTML and the PNG. Needs Google Chrome.
  If the website URL on the QR ever changes:
      python3 -c "import segno; segno.make('https://nrgtech.ca', error='h').save('_source/assets/qr-site.svg', kind='svg', scale=1, border=2, dark='#0a0a0c', light=None)"
