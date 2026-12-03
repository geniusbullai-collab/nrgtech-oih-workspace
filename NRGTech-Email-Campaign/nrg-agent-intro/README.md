# NRG Agent introduction email (Mailchimp, "Code your own")

Status: DRAFT, built 2026-12-01 by Design from `copy.md` (Content). Nothing sent. Roozbeh pastes and sends via Mailchimp after QA (Brief G). Audience and send steps: `SEND-GUIDE.md`.

## Files
| File | What it is |
|---|---|
| `nrg-agent-intro.html` | The email. 25.4 KB. Paste into Mailchimp: Campaigns → Create → Email → Code your own → **Paste in code**. |
| `nrg-agent-intro.txt` | Plain-text alternative (Mailchimp: "Plain-text email" tab → paste, replacing the auto-generated text). Verbatim from `copy.md` §3. |
| `preview-desktop.png` / `preview-mobile.png` | How it renders at 600 px (desktop) and 375 px (phone) with images on. |
| `_preview/images-off-375.png` | The images-off check (alt text in place of every image). |
| `images/today-phone-400.jpg` | The one NEW image (34 KB, 400×587, 2x of the 200 px slot): the real NRG Agent Today screen, phone-framed. **Needs hosting** at `https://nrgtech.ca/email/today-phone-400.jpg` (Tech: same Worker route that serves `/email/narges-240.jpg`). Until it is live, the hero shows alt text in that slot. |
| `_source/` | `email.tpl.html` (layout), `build_email.py` (fills copy, UTM links, buttons, tiles, price cards; writes the .html/.txt and `_preview/preview.html`), `build_images.py` (makes the phone image from `nrg-ai/marketing-assets/raw/today.jpg`), `render_previews.sh` (headless Chrome → the PNGs). Rebuild: `python3 _source/build_images.py && python3 _source/build_email.py && _source/render_previews.sh`. |

## Mailchimp settings (from `copy.md` §1)
- Subject A: `Your inbox, triaged before your first showing` · Subject B: `NRG Agent: a real estate PA for $49.99/mo`
- Preview text: `Drafts, briefs, comps and texts, each one a tap from sent. 14-day free trial, no card.` (also embedded as the hidden preheader)
- From: `Narges at NRGTech` <info@nrgtech.ca> · Reply-to: info@nrgtech.ca
- Merge tags used, left for Mailchimp to fill: `*|ARCHIVE|*` (view in browser), `*|LIST:DESCRIPTION|*`, `*|UNSUB|*`, `*|UPDATE_PROFILE|*`, `*|LIST:COMPANY|*`, `*|LIST:ADDRESSLINE|*`. Do not edit them.
- Mailchimp's own click tracking can stay on; every link already carries `utm_source=mailchimp&utm_medium=email&utm_campaign=nrg-agent-intro-2026-12&utm_content=<position>` (positions: `logo`, `hero-cta`, `oih-link`, `plans-link`, `close-cta`, `footer-site`). The two CTA buttons end in `#waitlist` (the trial form on nrgtech.ca/nrg-agent), placed after the UTM query.

## Images (all on nrgtech.ca; nothing on third-party hosts)
| Image | URL | Status |
|---|---|---|
| Mesh icon (header, footer) | https://nrgtech.ca/mesh-icon.png | live (200) |
| NRGTech wordmark (header) | https://nrgtech.ca/logo.png | live (200) |
| Narges headshot (proof block) | https://nrgtech.ca/email/narges-240.jpg | live (200) |
| Today screen, phone-framed (hero) | https://nrgtech.ca/email/today-phone-400.jpg | NOT live yet: Tech hosts `images/today-phone-400.jpg` there before the send |

## Spec
- 600 px table layout, inline CSS, one media query (≤620 px: single column, full-width button). Background #f6f7f9, cards #fff with #e3e5ea hairlines, ink #13131a, secondary #3b3d48, muted #676a76, teal ink #1f7d90 (eyebrows, links, button), teal #4fa7b8 (badges), indigo #6b79d6 (proof hairline, Pro card). Inter (Google Fonts link for clients that honour it) with system/Arial fallback; IBM Plex Mono for eyebrows, tile numbers and prices, with Menlo/Consolas fallback. Outlook gets a VML pill button.
- One button style, two placements (hero, close). Six tiles 2×3 → 1 column on phones, each with a numbered 01–06 badge (reads with images off). Light scheme only (`color-scheme: light`).
- Checked 2026-12-01: 600 px and 375 px renders (headless Chrome), images-off render, size 25.4 KB (< 60 KB target; Gmail clips at 102 KB), all six tracked links listed above, no `%%` placeholders left.
