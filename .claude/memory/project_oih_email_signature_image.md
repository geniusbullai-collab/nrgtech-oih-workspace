---
name: project_oih_email_signature_image
description: 2026-12-16 OIH email signature = Narges's designed signature image (SIG-IMAGE), served from /media/, one function for every OIH email; NRG Agent still has its own text copy
metadata:
  type: project
---

**2026-12-16 (Roozbeh):** the old text signature reportedly had a typo; every OIH outgoing email now ends with the signature image he supplied (6 sizes of one design in `OIH/Email-Signature/originals/`; served file `OIH/Email-Signature/narges-email-signature-1200.jpg` = the 1200x400 version at JPEG q82, 104 KB, sha256 a5d50ef2…).

- `_checks/patch_email_signature_image.py` (marker SIG-IMAGE, --check/--remove, 3 hunks): replaces `emailSignatureHtml()` (the ONE block used by sendMailViaGraph = admin Send Email, HAIPA follow-ups, guide emails, and by brandedEmailShell = Resend fallback, bulk mail, sendBrandedEmail) with the image linked to the site, 600x200 (480 inside the branded shell), alt text = all contact details; registers the hash in LISTING_MEDIA_SEED_HASHES.
- Image lives in OIH KV `asset:narges-email-signature-1200.jpg`, URL `https://ottawaidealhomes.ca/media/narges-email-signature-1200.jpg`; seeded after the deploy with `python3 _checks/seed_assets.py OIH/Email-Signature/narges-email-signature-1200.jpg` (until seeded the image 404s, so seed straight after the deploy).
- **LIVE 1fd6697942ad2d07 2026-12-16**; image seeded (the first PUT seconds after the deploy got 404, retry 20 s later ok).
- Preview `_checks/preview/email-signature-sig1216.html` (image embedded).
- Design note: in the supplied image the envelope icon sits next to the website and the globe next to the email address (swapped); told Roozbeh 2026-12-16.
- NOT covered: NRG Agent's own per-user signature for Narges (`ag_users.sig_json`, classic text layout seeded 2026-11-10, see [[project_nrg_agent_brand]]) and Narges's own Outlook signature (she sets it in Outlook).

**Why:** Roozbeh asked that all outgoing OIH communications use the new signature.
**How to apply:** to change the signature again, swap the image (new file name + hash) rather than editing HTML; keep the alt text in step with the image.
