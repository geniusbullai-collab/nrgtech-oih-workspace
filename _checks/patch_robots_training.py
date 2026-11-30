#!/usr/bin/env python3
"""Robots training opt-out (2026-11-25): the AI-training opt-out moves from Cloudflare's managed robots.txt
into the Worker's own robots.txt, so Google-Extended can be ALLOWED (Gemini) while every other training
crawler stays blocked. Approved by Roozbeh 2026-11-25 ("yes", via Rome).

After this ships, Roozbeh switches Cloudflare's AI "Training" setting to Allow (which removes the managed
block) and turns on "Block Crawler" per training bot in AI Crawl Control, for exactly TRAINING_BOTS below.

Usage (the path is required on purpose, so worker.js is never patched by accident):
  python3 _checks/patch_robots_training.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_robots_training.py <path/to/worker.js> --remove   restore the original bytes
  python3 _checks/patch_robots_training.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
  python3 _checks/patch_robots_training.py --list                         print the bot list (for the click list)

What it changes: robotsResponse() only. The existing User-agent: * rules and the Sitemap line are kept as
they are; the group gains Cloudflare's Content-Signal line, and one "Disallow: /" group per training crawler
follows, copied from the live managed block of 2026-11-25 minus Google-Extended. The signal line is
search=yes, ai-input=yes, ai-train=no (contentsignals.org keys only).
Left allowed on purpose (no group): Google-Extended, Googlebot, Bingbot, OAI-SearchBot, Claude-SearchBot,
PerplexityBot, Perplexity-User.
"""
import sys

TAG = "ROBOTS-TRAINING"

# Copied from https://ottawaidealhomes.ca/robots.txt (Cloudflare managed block) on 2026-11-25, in its order,
# with Google-Extended removed. A tuple = one group with several User-agent lines (as Cloudflare had it).
TRAINING_BOTS = [
    "Amazonbot", "Applebot-Extended", "Bytespider", "CCBot", "ClaudeBot", "Diffbot", "GPTBot", "omgili",
    "anthropic-ai", "Claude-Web", "cohere-ai", "MistralAI-Training", "meta-externalagent", "GoogleOther",
    "Baiduspider", "PetalBot", ("AwarioSmartBot", "AwarioRssBot"), "Google-CloudVertexBot", "QualifiedBot",
    "Cotoyogi", "ICC-Crawler", "atlassian-bot", "FishBot", "BorderxBot", "NavuBot", "SemrushBot-SWA",
    "WARDBot", "magpie-crawler", "KimiBot", "CitibotSiteCrawler",
]
# contentsignals.org defines three signals (search, ai-input, ai-train); Cloudflare's extra "use=" key is not in
# that standard, so it is dropped. ai-input=yes lets AI assistants use the pages to answer questions (Rome/Roozbeh
# 2026-11-25, per the approved AI-visibility plan); training stays opted out.
CONTENT_SIGNAL = "Content-Signal: search=yes, ai-input=yes, ai-train=no"

ORIGINAL = '''function robotsResponse() {
  const body = [
    "User-agent: *",
    "Disallow: /admin",'''

def _groups_js():
    lines = []
    for g in TRAINING_BOTS:
        names = g if isinstance(g, tuple) else (g,)
        for n in names:
            lines.append(f'    "User-agent: {n}",')
        lines.append('    "Disallow: /",')
        lines.append('    "",')
    return "\n".join(lines)

NEW = f'''// {TAG}:BEGIN robots
// AI-training opt-out, moved here from Cloudflare's managed robots.txt on 2026-11-25 so Google-Extended
// (Gemini) can be allowed. Every other training crawler from that managed block keeps its own
// "Disallow: /" group below. Search and AI-answer crawlers (Googlebot, Bingbot, OAI-SearchBot,
// Claude-SearchBot, PerplexityBot, Perplexity-User) and Google-Extended have no group, so the * rules apply.
const ROBOTS_TRAINING_GROUPS = [
    "# Training crawlers (blocked; Google-Extended deliberately allowed)",
{_groups_js()}
];
function robotsResponse() {{
  const body = [
    "User-agent: *",
    "{CONTENT_SIGNAL}",
    "Disallow: /admin",
// {TAG}:END robots'''

ORIGINAL_TAIL = '''    "Disallow: /buyer-guide.pdf",
    "",
    `Sitemap: ${SITE_URL}/sitemap.xml`,'''

NEW_TAIL = f'''    "Disallow: /buyer-guide.pdf",
    "",
// {TAG}:BEGIN robots-groups
    ...ROBOTS_TRAINING_GROUPS,
// {TAG}:END robots-groups
    `Sitemap: ${{SITE_URL}}/sitemap.xml`,'''

PAIRS = [("robots", ORIGINAL, NEW), ("robots-groups", ORIGINAL_TAIL, NEW_TAIL)]


def bot_names():
    out = []
    for g in TRAINING_BOTS:
        out.extend(g if isinstance(g, tuple) else (g,))
    return out


def state(src):
    have = [new in src for _, _, new in PAIRS]
    return "applied" if all(have) else ("absent" if not any(have) else "partial")


def main():
    args = sys.argv[1:]
    if args == ["--list"]:
        for n in bot_names():
            print(n)
        return 0
    if not args or args[0].startswith("--"):
        print(__doc__)
        return 64
    path = args[0]
    mode = args[1] if len(args) > 1 else "--apply"
    src = open(path, encoding="utf-8").read()
    st = state(src)
    if mode == "--check":
        print(f"{TAG} {st}: {path}")
        return {"applied": 0, "absent": 1, "partial": 2}[st]
    if mode == "--remove":
        if st == "absent":
            print(f"{TAG} absent: {path} (no change)")
            return 0
        for name, old, new in PAIRS:
            if new in src:
                src = src.replace(new, old, 1)
        open(path, "w", encoding="utf-8").write(src)
        print(f"{TAG} removed from {path} ({state(src)})")
        return 0
    if st == "applied":
        print(f"{TAG} no change (applied): {path}")
        return 0
    if st == "partial":
        print(f"{TAG} partial state in {path}: run --remove first")
        return 2
    for name, old, new in PAIRS:
        if src.count(old) != 1:
            print(f"{TAG}: anchor '{name}' found {src.count(old)} times in {path}; refusing (re-derive the anchor)")
            return 3
    for name, old, new in PAIRS:
        src = src.replace(old, new, 1)
    open(path, "w", encoding="utf-8").write(src)
    print(f"{TAG} applied to {path} ({state(src)})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
