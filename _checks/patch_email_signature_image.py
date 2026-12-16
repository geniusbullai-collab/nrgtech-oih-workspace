#!/usr/bin/env python3
"""OIH email signature = Narges's new designed signature image (Roozbeh, 2026-12-16).

The old text signature (H mark + name / REALTOR(R) / brokerage / phone / email / site / address) is replaced
everywhere by the signature image Roozbeh supplied (OIH/Email-Signature/originals/, the 1200x400 version
re-saved at quality 82 = OIH/Email-Signature/narges-email-signature-1200.jpg, 104 KB). emailSignatureHtml() is
the one block every OIH email ends with (sendMailViaGraph: admin Send Email, HAIPA follow-ups, guide emails;
brandedEmailShell: Resend fallback, bulk mail, sendBrandedEmail), so this one function changes them all.

- The image is served by the Worker itself at /media/narges-email-signature-1200.jpg (KV asset:, seeded through
  the hash-gated /api/seed-asset route, same as the listing photos), shown at 600x200 (2x for sharp screens),
  480 wide inside the branded shell (its footer cell is 480 px; Outlook desktop obeys the width attribute).
- Linked to the website; the alt text carries every contact detail for mail apps that block images.
- Seed right after the deploy: python3 _checks/seed_assets.py OIH/Email-Signature/narges-email-signature-1200.jpg

Usage:
  python3 _checks/patch_email_signature_image.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_email_signature_image.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_email_signature_image.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
"""
import sys

M = "SIG-IMAGE"
FILE = "narges-email-signature-1200.jpg"
SHA = "a5d50ef2ac920171a886ad7ceea4f6f0ca2a10d000f4a9c4caf8b303307c99f8"

HUNKS = [
    # 1. the signature block itself
    (
        """function emailSignatureHtml({ topMargin = 24 } = {}) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:${topMargin}px 0 0 0;border-collapse:collapse;">
  <tr>
    <td valign="top" style="padding:2px 16px 0 0;border-right:2px solid #1d1d1f;">
      <img src="${EMAIL_SIGNATURE_LOGO_URL}" width="42" height="42" alt="Ottawa Ideal Homes" style="display:block;width:42px;height:42px;border:0;" />
    </td>
    <td valign="top" style="padding:0 0 0 16px;font-family:Inter,Arial,Helvetica,sans-serif;">
      <p style="margin:0;font-size:15px;font-weight:700;color:#1d1d1f;letter-spacing:-0.01em;line-height:1.3;">Narges Shahsavarani</p>
      <p style="margin:2px 0 0 0;font-size:12.5px;color:#6e6e73;line-height:1.5;">REALTOR&reg; &middot; Ottawa Ideal Homes</p>
      <p style="margin:0 0 8px 0;font-size:12.5px;color:#6e6e73;line-height:1.5;">Royal LePage Team Realty, Brokerage</p>
      <p style="margin:0;font-size:12.5px;line-height:1.7;color:#3a3a3c;">
        <a href="${PHONE_TEL}" style="color:#1d1d1f;text-decoration:none;">${escapeHtml(PHONE_DISPLAY)}</a><span style="color:#d2d2d7;">&nbsp;&middot;&nbsp;</span><a href="mailto:${CONTACT_EMAIL}" style="color:#1d1d1f;text-decoration:none;">${CONTACT_EMAIL}</a><br />
        <a href="${SITE_URL}" style="color:#1d1d1f;text-decoration:none;">${SITE_URL.replace("https://", "")}</a><span style="color:#d2d2d7;">&nbsp;&middot;&nbsp;</span>${escapeHtml(CONTACT_ADDRESS_LINE1)}, Ottawa
      </p>
    </td>
  </tr>
</table>`;
}""",
        """// SIG-IMAGE:BEGIN signature (2026-12-16): Narges's designed signature image replaces the text block above
// everywhere; served from KV at /media/ (seeded via /api/seed-asset), 1200x400 shown at 600x200.
const EMAIL_SIGNATURE_IMAGE_URL = `${SITE_URL}/media/narges-email-signature-1200.jpg`;
const EMAIL_SIGNATURE_ALT = "Narges Shahsavarani, Real Estate Agent, Royal LePage Team Realty, Brokerage. 613-263-4943 | narges@ottawaidealhomes.ca | ottawaidealhomes.ca | 1723 Carling Ave, Ottawa";
function emailSignatureHtml({ topMargin = 24, width = 600 } = {}) {
  const h = Math.round(width / 3);
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:${topMargin}px 0 0 0;border-collapse:collapse;width:100%;max-width:${width}px;">
  <tr>
    <td style="padding:0;line-height:0;font-size:0;">
      <a href="${SITE_URL}" style="text-decoration:none;border:0;"><img src="${EMAIL_SIGNATURE_IMAGE_URL}" width="${width}" height="${h}" alt="${EMAIL_SIGNATURE_ALT}" style="display:block;width:100%;max-width:${width}px;height:auto;border:0;outline:none;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:#1d1d1f;" /></a>
    </td>
  </tr>
</table>`;
}
// SIG-IMAGE:END signature""",
    ),
    # 2. branded shell footer: 480 px cell
    (
        """<tr><td style="padding:24px 40px 32px 40px;">
  ${emailSignatureHtml({ topMargin: 0 })}""",
        """<tr><td style="padding:24px 40px 32px 40px;">
  ${emailSignatureHtml({ topMargin: 0, width: 480 }) /* SIG-IMAGE shell */}""",
    ),
    # 3. register the image with the hash-gated seed route
    (
        """const LISTING_MEDIA_SEED_HASHES = {
""",
        """const LISTING_MEDIA_SEED_HASHES = {
  "narges-email-signature-1200.jpg": "a5d50ef2ac920171a886ad7ceea4f6f0ca2a10d000f4a9c4caf8b303307c99f8", // SIG-IMAGE seed
""",
    ),
]


def main():
    if len(sys.argv) < 2:
        print(__doc__); sys.exit(64)
    path, mode = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "--apply")
    src = open(path, encoding="utf-8").read()
    state = [src.count(new) == 1 for _, new in HUNKS]
    if mode == "--check":
        n = sum(state)
        print(f"{M}: {n}/{len(HUNKS)} applied")
        sys.exit(0 if n == len(HUNKS) else (1 if n == 0 else 2))
    if mode == "--remove":
        for (old, new), on in zip(HUNKS, state):
            if on: src = src.replace(new, old)
        assert M not in src, f"{M} text still present after remove"
    else:
        for (old, new), on in zip(HUNKS, state):
            if on: continue
            if src.count(old) != 1: sys.exit(f"{M}: anchor found {src.count(old)} times (need 1); nothing written")
            src = src.replace(old, new)
    open(path, "w", encoding="utf-8").write(src)
    print(f"{M}: {'removed' if mode == '--remove' else 'applied'}")


if __name__ == "__main__":
    main()
