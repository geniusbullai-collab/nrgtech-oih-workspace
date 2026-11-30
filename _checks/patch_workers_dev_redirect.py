#!/usr/bin/env python3
"""workers.dev redirect (2026-11-25; AI-visibility plan §4 F, split out of the visibility add-on).

The old host https://oih-ai-search.roab81.workers.dev still serves a full copy of the site with 200, which
search and AI crawlers can index as a duplicate. This sends every GET/HEAD on any *.workers.dev host to the
same path and query on https://ottawaidealhomes.ca with a 301.

Deliberately NOT redirected: other methods (POST, PUT, ...). A webhook or API client that still posts to the
workers.dev URL (e.g. Resend's inbound webhook, whose registered URL is in Resend's dashboard) keeps working;
a 301 would turn a POST into a GET. Requests on ottawaidealhomes.ca are never touched. Crons are unaffected.

Usage (the path is required, so worker.js is never patched by accident):
  python3 _checks/patch_workers_dev_redirect.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_workers_dev_redirect.py <path/to/worker.js> --remove   restore the original bytes
  python3 _checks/patch_workers_dev_redirect.py <path/to/worker.js> --check    exit 0 applied, 1 absent
"""
import sys

TAG = "WORKERS-DEV"

ORIGINAL = '''  async fetch(request, rawEnv, ctx) {
    const env = guardKvQuota(rawEnv);
    const response = await handleRequest(request, env, ctx);'''

NEW = f'''  async fetch(request, rawEnv, ctx) {{
// {TAG}:BEGIN redirect
    // Old workers.dev host -> the real domain (page loads only; posts/webhooks pass through). See _checks/patch_workers_dev_redirect.py.
    if (request.method === "GET" || request.method === "HEAD") {{
      const wdUrl = new URL(request.url);
      if (wdUrl.hostname.toLowerCase().endsWith(".workers.dev")) {{
        return new Response(null, {{ status: 301, headers: {{ location: SITE_URL + wdUrl.pathname + wdUrl.search, "cache-control": "public, max-age=86400" }} }});
      }}
    }}
// {TAG}:END redirect
    const env = guardKvQuota(rawEnv);
    const response = await handleRequest(request, env, ctx);'''


def main():
    args = sys.argv[1:]
    if not args or args[0].startswith("--"):
        print(__doc__)
        return 64
    path, mode = args[0], (args[1] if len(args) > 1 else "--apply")
    src = open(path, encoding="utf-8").read()
    applied = NEW in src
    if mode == "--check":
        print(f"{TAG} {'applied' if applied else 'absent'}: {path}")
        return 0 if applied else 1
    if mode == "--remove":
        if applied:
            src = src.replace(NEW, ORIGINAL, 1)
            open(path, "w", encoding="utf-8").write(src)
            print(f"{TAG} removed from {path}")
        else:
            print(f"{TAG} absent: {path} (no change)")
        return 0
    if applied:
        print(f"{TAG} no change (applied): {path}")
        return 0
    if src.count(ORIGINAL) != 1:
        print(f"{TAG}: anchor found {src.count(ORIGINAL)} times in {path}; refusing (re-derive the anchor)")
        return 3
    open(path, "w", encoding="utf-8").write(src.replace(ORIGINAL, NEW, 1))
    print(f"{TAG} applied to {path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
