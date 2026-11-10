#!/bin/zsh
# Seeds The-Ultimate-Ottawa-Guide.pdf into the live Worker's document library through the
# hash-gated route (PUT /api/seed-asset/<DOC_LIBRARY id>): no token, the Worker accepts the body
# only if its SHA-256 and size match DOCLIB_SEED_HASHES / DOC_LIBRARY in worker.js, writes
# doclib:<id> + doclib64:<id> to KV and reads both back. Run AFTER worker.js is deployed.
# A browser User-Agent is required (Cloudflare bot protection 403s bare curl/python).
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
PDF="$HERE/../The-Ultimate-Ottawa-Guide.pdf"
curl -s -X PUT "https://ottawaidealhomes.ca/api/seed-asset/guide-ultimate-ottawa" \
  -H "User-Agent: Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/128.0 Safari/537.36 oih-seed" \
  -H "content-type: application/pdf" --data-binary "@$PDF" | python3 -m json.tool
