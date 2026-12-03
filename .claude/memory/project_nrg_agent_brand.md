---
name: project-nrg-agent-brand
description: "NRG Agent brand kit + email signature layer (2026-11-10): per-tenant brand in settings_json.brand + R2 brand/<tenant>/, per-user signature in ag_users.sig_json appended to every Outlook send, AI kit via Sonnet, tenant app icon; OIH seeded"
metadata:
  type: project
---

**Built 2026-11-10 (nrg-ai/src/b0_brand.js + client additions in b0_agent_client.js; patch_b0_agent.py now concatenates app + brand + client).**
**LIVE 2026-11-10** (deploy 39/39, then `seed_brand_oih.py` uploaded OIH's 8 files; tenant 1 brand + icon on and Narges's signature verified in live D1; manifest?t=1 serves the OIH icons). Awaits Narges's first real send to see the signature in a client's inbox. 2026-11-11: the brand-kit Sonnet call had `thinking: disabled` (refused live by Sonnet 5.5) until the 11-11 redeploy switched it to `between_tools`.

**Model**
- Tenant brand = `ag_tenants.settings_json.brand` {name, tagline, colors{primary,accent,ink,muted,surface}, fonts{heading,body}, voice, logo/mark/siglogo refs, icon{ready,on}, files[], kit, runs[]}; binaries in the FILES R2 bucket under `brand/<tenantId>/<name>`, public at `https://app.nrgtech.ca/brand/<tenantId>/<name>` (SVG/PDF sandboxed by CSP, fonts as attachments, never HTML).
- Signature = per USER, column `ag_users.sig_json` {mode generated|upload|html|none, layout classic|stacked|minimal, fields{title,phone,website,address,extra}, html, image}. `agMailHtml(tenant,user,text)` appends it in all three agMailSend paths (new, reply, reply with files) and therefore autopilot/approval sends. Minimal layout = no logo; email logo must be a raster (`siglogo`), never SVG.
- "Create my brand kit" = `agBrandGenerate` → Sonnet 5.5 (`AG_BRAND_MODEL`, job `brand_kit`, 5 runs/day/tenant) returns JSON (palette, fonts, wordmark spec, mark_svg sanitised by `agSvgSafe`, voice, social, do/dont); server writes mark.svg + logo.svg; the BROWSER composes PNGs (logo 2400×600, profile light/colour, LinkedIn/Facebook covers, IG story, email header, siglogo 256, icons 512/192/180) on canvas with the real Google font, because SVG-as-<img> can't use web fonts. Chat tool `create_brand_kit` (owner only) shows a `brand` card.
- App icon: `/manifest.webmanifest?t=<tenant>` + `/brand/<t>/icon-*.png`; client `applyBrandLinks()` rewrites manifest/favicon/apple-touch links after `/api/me` and after brand reloads; push payloads carry `icon`. Phones must re-add the PWA to see a new icon.
- Routes: GET/POST /api/brand, PUT /api/brand/file?kind=&name=, POST /api/brand/file/delete, POST /api/brand/icon, POST /api/brand/generate, GET /api/brand/kit (printable kit page), GET /api/signature* (preview POST, save POST, PUT /api/signature/file). Staff seed: PUT /api/admin/brand/<tenant>/<name>?kind=[&on=1] (admin session).
- Setup checklist gained a "signature" step for everyone (owner 11 steps, member 5; test_setup_local updated). Account delete purges brand/<tenant>/ (not tenant 1); export includes brand + signature.

**OIH (tenant 1)**: `agBrandSeed` (in agEnsureTables) seeds the OIH kit text (off-black #1d1d1f, Inter, icon on) and Narges's signature fields (REALTOR®, (613) 263 4943, ottawaidealhomes.ca, 1723 Carling Avenue; brokerage "Royal LePage Team Realty, Brokerage" set if empty) so the classic layout reproduces the OIH Worker's `emailSignatureHtml` exactly. Files prepared in `NRGTech-Client-Projects/Ottawa-Ideal-Homes-NRG-Agent/brand/` (logo.png, mark.png, mark.svg, mark-white.svg, siglogo.png = the 128px header PNG the OIH signature uses, icon-512/192/180 from OIH/Favicons).

**Why:** the owner asked (2026-11-10) that every client email from NRG Agent carry the agent's signature (uploaded or generated), that NRG Agent can build a full brand kit and accept brand uploads, that each client can set the app icon to their mark, and that OIH uses its existing kit.
**How to apply:** new client-facing email paths must go through `agMailHtml`; new brand assets go through `agBrandFileStore`/`agBrandFilesAdd` (never raw R2 keys); local tests need the server restarted when `a2_local_server.mjs` itself changes. See [[project_nrgtech_offer_2027]] for the wider NRG Agent log and [[project_oih_brand_kit]] for the OIH palette.

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: NRG Agent._
