# Ideal Buyer Program · launch email (Mailchimp)

Built 2026-12-01 by Design from `copy.md` (Content). Nothing here has been sent. Roozbeh sends it from the OIH Mailchimp account; audience and schedule are in `SEND-GUIDE.md`.

## Files

| File | What it is |
|---|---|
| `ibp-launch.html` | The email, Mailchimp-ready (21.8 KB). Paste into **Campaigns → Create → Email → Code your own → Paste in code**. |
| `ibp-launch.txt` | Plain-text alternative. Paste into Mailchimp's **Plain-text** tab (or let Mailchimp generate one; this one is the approved wording). |
| `ibp-launch-fa.html` / `ibp-launch-fa.txt` | Same email plus the optional Persian P.S. block under the sign-off (right-to-left, fog card). Use **only** for a Persian-speaking segment; everyone else gets `ibp-launch.html`. |
| `preview-desktop.png`, `preview-mobile.png` | What it looks like at 600 px and 375 px (merge tags filled with sample values). `preview-persian-ps.png` shows the Persian block. |
| `_source/email.tpl.html`, `_source/build_email.py`, `_source/render_previews.sh` | Source. Edit the template, run `python3 _source/build_email.py`, then `zsh _source/render_previews.sh` to regenerate everything above. |
| `copy.md` | The approved words (Content). The build uses them verbatim; change wording there first, then in the template. |

## Mailchimp settings (from `copy.md` §1)

- From name: **Narges Shahsavarani**, from / reply-to: **narges@ottawaidealhomes.ca**
- Subject A: `A $2,000 Welcome Home Gift, from Narges` · Subject B: `Buying a home in Ottawa in 2027?`
- Preview text: `After closing, $2,000 in gift cards for the sofa, the paint or the movers.` (also embedded as the hidden preheader in the HTML; set the same text in Mailchimp's Preview text field)

## Merge tags used

- `*|IF:FNAME|**|FNAME|**|ELSE:|*there*|END:IF|*` → "Hello Sara," or "Hello there," when the contact has no first name. No audience default needs changing.
- `*|ARCHIVE|*` (view in browser), `*|UNSUB|*` (href of the visible word "Unsubscribe"; never as visible text, it expands to a ~125-char URL), `*|LIST:ADDRESSLINE|*` (mailing address, CASL). Mailchimp fills these at send time; do not edit them.

## Images and links

- Nothing to upload. All three images are already live on ottawaidealhomes.ca and are referenced by URL: `https://ottawaidealhomes.ca/media/narges-hero-kitchen-m.jpg` (hero, 1000×667, 71 KB), `/media/narges-avatar-2026.jpg` (sign-off, 512×512, 35 KB), `/media/oih-logo-512.png` (header mark, 3 KB). The email reads correctly with images off (alt text on the hero, no reserved blank space).
- Every link carries `utm_source=mailchimp&utm_medium=email&utm_campaign=ibp-launch-2026-12&utm_content=<position>` with the positions from `copy.md` §2 (`hero-cta`, `gift-terms`, `steps-cta`, `guide-cta`, `program-page`, `footer-terms`) plus `header-logo` on the logo. The Calendly link keeps `a1=Ideal%20Buyer%20Program` first. Mailchimp's own click tracking can stay on; it wraps these URLs and keeps the UTMs.

## Before sending

1. Paste `ibp-launch.html`, then send a **test email** to info@nrgtech.ca and open it on a phone and on desktop.
2. Check Mailchimp's preview with **images off** once.
3. Confirm the footer shows the real mailing address and an unsubscribe link (Mailchimp fills them).
4. The gift wording, $500,000 minimum, March 31, 2027 date and "Royal LePage Team Realty, Brokerage" are in the body and footer; do not shorten the footer.
