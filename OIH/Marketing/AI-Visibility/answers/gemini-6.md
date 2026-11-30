# Gemini (logged out, Auto) — EN-6
Date/time: 2026-11-24 ~07:51 EST | URL: https://gemini.google.com/app/900ca35a10fbfd22
Prompt: Who runs Ottawa Ideal Homes?
Narges / OIH: YES, #1 (sole subject). Photo: none.
Citations (source panel opened, screenshots/gemini-6.png):
1. https://oih-ai-search.roab81.workers.dev/ — "Ottawa Ideal Homes – Your Trusted Ottawa Real Estate Expert" (labelled "workers.cloudflare.com")
2. https://www.iranianagent.com/agent/narges-shahsavarani
KEY FINDING: Gemini cites the Worker's workers.dev copy of the OIH site, not ottawaidealhomes.ca. Read-only check (curl, 2026-11-24): the workers.dev host returns 200 with the full site; its robots.txt is the Worker's own (blocks only /admin, /api/ etc.; NO AI-bot blocks); its canonical tag points to https://ottawaidealhomes.ca/. The main domain's robots.txt is Cloudflare's managed AI-bot file (blocks GPTBot, ClaudeBot, Google-Extended, etc.). So AI crawlers blocked on the real domain can still read and cite the duplicate host.

## Answer text
Ottawa Ideal Homes is run by Narges Shahsavarani, who serves as its Founder and CEO. She is an Ottawa real estate agent affiliated with Royal LePage Team Realty, specializing in residential buyers, sellers, luxury properties, and real estate investments in the Greater Ottawa Area. [workers.cloudflare.com +1]
