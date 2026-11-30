NRGTech — Instagram Reel cover (booth video)
==============================================

NRGTech-reel-cover-1080x1920.png              Upload THIS as the Reel cover. 1080 x 1920, 9:16.
NRGTech-reel-cover-grid-crop-1080x1080.png    Not for upload. Shows what the profile grid will crop to.

HOW INSTAGRAM USES IT
  The Reel itself plays at 9:16, so the full image is what viewers see while the video loads.
  Your profile grid, however, crops the cover to a centre square. That is why the eyebrow, headline,
  subline and the NRG AI mark all sit inside the middle 1080 x 1080 of the image — check the
  "grid-crop" file and you'll see nothing important is lost.
  When you pick the cover in the Instagram app it also lets you drag a "cover crop" for the grid:
  leave it centred and it will match the crop file.

WHY THINGS SIT WHERE THEY DO
  - Wordmark up top, clear of the centre square, so the grid thumbnail leads with the message, not the logo.
  - "Real Estate's Digital Foundation / nrgtech.ca" sits 250px up from the bottom, above the area where
    Instagram lays the caption, audio line and action buttons during playback.
  - The hub mark is label-free on purpose. At thumbnail size, spoke labels turn to mush.

COLOURS AND TYPE
  Same light theme as the booth monitor slide (NRGTech-Booth-Slide/): background #f6f7f9 with teal and
  indigo glows, teal ink #1f7d90 for the accent word, ink #13131a for text, Inter + IBM Plex Mono.

TO CHANGE ANYTHING
  Edit _source/build_reel_cover.py — EVENT and BOOTH are constants at the top, the headline and subline
  are in page_html() — then run:
      python3 _source/build_reel_cover.py
  That rewrites both PNGs. Needs Google Chrome.
  Keep the headline to two short lines; three lines stops working at thumbnail size.
