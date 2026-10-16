OTTAWA IDEAL HOMES — BRAND ASSETS
Compiled 2026-09-22. Every file here is a real asset pulled from either the live
site's worker.js (vector logo path, favicons) or the WordPress media library
that hosts OIH's images — nothing in this folder was invented.

LOGO/
  oih-logo.png                  3745x4000, transparent — the original high-res
                                 master of the "H" brand mark (black). This is
                                 the best source file for print or any large use.
  oih-h-mark-black.svg          True vector (infinite resolution), off-black
                                 #1D1D1F, built from the exact H_LOGO_PATH
                                 coordinates in worker.js. Preferred for any
                                 new design work — scales to any size losslessly.
  oih-h-mark-white.svg          Same vector, white fill.
  oih-h-mark-black-transparent.png   1600x1728 PNG render of the black mark,
                                      transparent background.
  oih-h-mark-white-transparent.png   Same, white mark.
  oih-h-mark-tile-on-black.png  1600x1600 square tile — white mark centered on
                                 the site's #1D1D1F ground. Good starting point
                                 for a social profile picture.
  oih-h-mark-tile-on-white.png  1600x1600 square tile — black mark on white.
  oih-h-mark-black.png          166x178 — small PNG as actually used in the
                                 email footer. Kept for reference only; use the
                                 files above for anything larger than an icon.
  oih-h-mark-white.png          166x178, white version, same note as above.

  Note: OIH has no separate "wordmark" logo file — "Ottawa Ideal Homes" is
  always typeset live in Inter (see the OIH brand kit), never a drawn logotype.
  The H mark above is the only true logo asset.

FAVICONS/
  Decoded directly from the SITE_ICONS constant in worker.js (these are the
  exact bytes served to browsers today):
  favicon.ico                48x48
  favicon-32.png              32x32
  apple-touch-icon.png       180x180
  apple-touch-icon-precomposed.png   180x180 (identical bytes, legacy path)
  icon-192.png               192x192  (Android/PWA manifest)
  icon-512.png               512x512  (Android/PWA manifest)

SOCIAL-ICONS/
  The platform glyphs used in the site footer, as actually hosted — these are
  genuinely small source files (originals, not re-compressed crops):
  oih-social-facebook.png        240x240
  oih-social-instagram-v3.png     48x48
  oih-social-linkedin-v3.png      48x48
  oih-social-youtube-2.png        64x64
  oih-social-facebook-white.png   40x40  (white variant, used on dark email footer)
  oih-social-youtube-white.png    40x40  (white variant, same use)
  Instagram/LinkedIn have no separate white variant — the live email footer
  uses these originals as-is because they already read as light-colored icons.
  If you need these larger (e.g. for print), they should be re-sourced as
  vector icons from each platform's own brand kit rather than upscaled.

PHOTOS/
  narges-shahsavarani-portrait-HD.png   4878x3496 — the true high-res source
                                          portrait (found in the project folder,
                                          not the small web-sized export below).
  narges-shahsavarani-portrait.jpg       371x500 — the web-optimized crop
                                          actually live on the homepage/About.
  narges-shahsavarani-portrait-transparent.webp   241x325 — background-removed
                                          version used on the /narges page and
                                          in email headers.

MARKETING/
  oih-hai-logo-flat-v1.png     230x100 — the "Ask AI" HAI button graphic used
                                on the homepage hero.
  oih-og-image-1.png           600x315 — Open Graph / social-share preview image.
  header_q8.png                600x150 — the email template's header banner.

SOURCES
  - Vector path + favicon bytes: worker.js (H_LOGO_PATH, SITE_ICONS constants)
  - All other images: info7dc9d1b16a5-ruvta.wordpress.com media library
    (OIH's WordPress.com media host, still used for images even though the
    site itself no longer runs on WordPress)
  - HD portrait: local project file (Narges_Portrait-HD.png)
