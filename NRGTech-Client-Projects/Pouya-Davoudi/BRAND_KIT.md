# Pouya Davoudi — Brand Kit

Taken from his logo (`assets-source/logo-original.png`, supplied 2026-10-07) and applied to the website the same day.

## Logo

| File | Use |
|---|---|
| `assets-source/logo-original.png` | His original, untouched (2000×2000, transparent) |
| `site/public/media/logo-mark.svg` | **The mark, in colour, transparent background.** Vector, sharp at any size. Use on white and light surfaces. |
| `site/public/media/logo-mark-white.svg` | The mark in white, transparent background. Use on navy and dark surfaces. |
| `site/public/media/logo-mark.png` | The mark as a transparent PNG (1278×451), cut directly from his original. For email, social media and documents. |
| `site/public/favicon.svg` | Browser tab icon: white mark on a navy rounded square |

**The mark** is the roof with chimney plus the inner gable. The vector was traced from his original and matches it to within 0.2% of its area (edge smoothing only).

**About his original file:** it also contains two white layers that only show on dark backgrounds: a crescent behind the roof and a small window under the gable. The website uses the mark without them.

**On the website:** the mark sits in the header beside "POUYA DAVOUDI", with his brokerage's name underneath. The white version is in the footer. The wordmark lettering from his logo is a custom display face and is not recreated as live text; the header uses Poppins in capitals with wide spacing to echo it.

**Rules of thumb**
- Keep clear space around the mark of at least the height of the chimney.
- Don't stretch it, recolour it outside the palette below, or put the colour version on a dark background.
- Minimum height on screen: 20 px.

## Colours

| Name | Hex | From | Used for |
|---|---|---|---|
| **Navy** | `#002446` | Logo roof and wordmark | Headings, body headings, buttons, footer, dark sections |
| **Slate** | `#2A4348` | Logo gable and tagline | Small labels under the logo |
| **Teal** | `#3A6670` | A lighter tint of the slate | Small highlights: section labels, the accent word in the hero, step numbers |
| Text | `#33475B` | Derived from navy | Paragraph text |
| Muted | `#667685` | Derived | Captions, secondary text |
| Line | `#DCE3EA` | Derived | Borders |
| Mist | `#EEF2F5` | Derived | Alternate section backgrounds |
| Paper | `#FAFBFC` | Derived | Page background |
| White | `#FFFFFF` | — | Cards, text on navy |
| Star gold | `#E0A100` | Not from the logo | Review stars only |

Navy on white has a contrast ratio of about 15:1, and white on navy the same, so both pass accessibility guidelines for all text sizes.

## Fonts

| Role | Font | Why |
|---|---|---|
| Headings, logo text, labels | **Poppins** (500, 600, 700) | A geometric sans that matches the "REAL ESTATE AGENT" line in his logo |
| Body text, forms | **Inter** (400, 500, 600) | Highly readable at small sizes; pairs cleanly with Poppins |

Labels and the logo text are set in capitals with wide letter spacing, as in his logo's tagline.

## Where it lives in the code

- Colours: `site/src/config.js` → `brand` (navy, slate, teal).
- Fonts, spacing and all styling: `site/src/layout.js`.
- The inline mark: `logoMark()` in `site/src/layout.js`.

## To confirm with Pouya

- That he's happy with the mark being used on its own, without the crescent and window.
- Whether Royal LePage has rules about showing his personal logo next to the brokerage's name.
