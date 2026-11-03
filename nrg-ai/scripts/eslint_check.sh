#!/bin/zsh
# Static gate: undefined identifiers, use-before-declaration (TDZ), duplicate keys, const reassignment.
# Would have caught both the 2026-09-18 submit outage and the 2026-09-21 portal outage.
set -e
D="$(cd "$(dirname "$0")/.." && pwd)"
export PATH="/Users/roozbeh/.local/node/bin:$PATH"
"$D/tools/node_modules/.bin/eslint" --no-eslintrc -c "$D/tools/.eslintrc.worker.json" --format unix --rule 'no-unreachable: off' "${1:-$D/src/worker.js}" && echo "eslint: OK"
