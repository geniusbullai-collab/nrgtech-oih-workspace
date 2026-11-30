#!/usr/bin/env python3
"""Andrade Home Team: monthly Anthropic API running-cost model (AI Model lead, 2026-11-23).

Prints the tables used in 2026-11-23-andrade-ai-running-cost.md. Every number is either a PRICE (source: the Anthropic
pricing page, fetched 2026-11-23), a MEASURED figure (NRG Agent tenant 1 usage rows in D1 `ag_events`, read-only, 2026-10-29 to
2026-11-23; the 2026-11-03 bench; OIH `inquiries`/`valuations` counts) or an ASSUMPTION (named constant below, labelled A-n).
Nothing here is a human-hour cost. Run: python3 2026-11-23-andrade-ai-cost-model.py
"""
from collections import OrderedDict

FX = 1.37  # US$1 = CA$1.37, the FX fixed for this task (stated once)

# ---------------------------------------------------------------------------------------------------------------------
# PRICES, USD per million tokens. Source: https://platform.claude.com/docs/en/about-claude/pricing (fetched 2026-11-23).
# Haiku 5.5 figures are the "prompts up to 100,000 tokens" card; nothing in this model sends a prompt over 20K tokens.
# cr = cache hit (0.1x base on Haiku 5.5; 0.05x on Sonnet 5.5 and Opus 5.5), cw5 = 5-minute cache write (1.25x),
# cw60 = 1-hour cache write (2x), batch = 50% of base input/output (stacks with cache multipliers).
# ---------------------------------------------------------------------------------------------------------------------
PRICE = {
    "haiku":  dict(id="claude-haiku-5-5",  inp=0.10, out=0.50,  cw5=0.125, cw60=0.20, cr=0.01),
    "sonnet": dict(id="claude-sonnet-5-5", inp=2.00, out=10.00, cw5=2.50,  cw60=4.00, cr=0.10),
    "opus":   dict(id="claude-opus-5-5",   inp=4.00, out=20.00, cw5=5.00,  cw60=8.00, cr=0.20),
}
TOOL_USE_OVERHEAD_TOKENS = 286   # tokens the API adds when any tool is present (pricing page, all three models)
BATCH_DISCOUNT = 0.5             # pricing page: "50 percent discount on both input and output tokens"

# Vision (https://platform.claude.com/docs/en/build-with-claude/vision, fetched 2026-11-23): ceil(w/28) x ceil(h/28) visual
# tokens; all three models are high-resolution tier (max 2,576 px long edge, 4,784 tokens). Examples from the page:
IMG_TOKENS = {"downsampled_1092px": 1521, "1920x1080": 2691, "phone_photo_max": 4784}


def usd(model, inp=0, out=0, cw5=0, cw60=0, cr=0, batch=False):
    p = PRICE[model]
    c = (inp * p["inp"] + out * p["out"] + cw5 * p["cw5"] + cw60 * p["cw60"] + cr * p["cr"]) / 1e6
    return c * BATCH_DISCOUNT if batch else c


def op_cost(model, prefix, fresh_in, out, rounds=1.0, cold=0.5, thinking=0, image_tokens=0, batch=False, ttl60=False):
    """One operation. prefix = cacheable tokens (system + tools + history). Round 1 pays the prefix as a cache write when
    the cache is cold (share `cold`), else as a cache read; later tool rounds re-read the prefix from cache and add ~350
    fresh tokens each (tool call + result). Output and thinking are both billed as output tokens."""
    write_rate = "cw60" if ttl60 else "cw5"
    c = usd(model, **{write_rate: cold * prefix}, cr=(1 - cold) * prefix + max(rounds - 1, 0) * prefix, batch=batch)
    c += usd(model, inp=fresh_in + image_tokens + max(rounds - 1, 0) * 350, out=out + thinking, batch=batch)
    return c


# ---------------------------------------------------------------------------------------------------------------------
# MEASURED per-operation figures (D1 ag_events, read-only, 2026-10-29..2026-11-23; bench nrg-ai/evals/agent-cost-2026-11-03)
# ---------------------------------------------------------------------------------------------------------------------
MEASURED = {
    "chat_haiku_warm_bench":   0.00026,  # 10-turn live bench 2026-11-03, cache warm (6.4-8.4K prefix read, 220 out, 2 rounds)
    "chat_haiku_journey_mix":  0.00038,  # journey-test account, 150 Haiku turns, 33% cold
    "chat_haiku_real_tenant1": 0.00106,  # Narges, 48 Haiku turns, 75% cold (phone use with >5 min gaps), 195 out, 1.73 rounds
    "chat_haiku_real_max":     0.00199,  # Narges, most expensive Haiku turn
    "chat_sonnet_warm_bench":  0.00507,  # bench, Sonnet 5.5 cached warm
    "chat_sonnet_journey":     0.01082,  # journey-test, 60 Sonnet 5.5 turns, 38% cold, 500 out
    "chat_sonnet_real_tenant1": 0.02860, # Narges, 7 routed Sonnet 5.5 turns, 86% cold, 10K cache write each
    "document_sonnet":         0.02084,  # create_document, 1,139 in / 1,856 out, no cache (2 calls)
    "cma_narrative_sonnet":    0.01219,  # cma_report narrative, 1,559 in / 908 out (2 calls)
    "triage_haiku":            0.00048,  # inbox triage batch call, 3,476 in / 258 out (29 calls)
    "brief_haiku":             0.00016,  # morning brief, 679 in / 188 out (71 calls)
    "lead_reply_haiku":        0.00016,  # website lead first reply, 485 in / 215 out (25 calls)
}
PREFIX_TOKENS = 7300  # measured NRG Agent cached prefix (system ~2.5K + 21 tool schemas ~4.9K + 286 overhead); AG_TOOLS = 17.8K chars
CHAT_CONTEXT_TOKENS = 9500  # prefix + average replayed history (last 24 messages) in REAL use: calibrated so the formula reproduces
                            # Narges's measured US$0.00106 Haiku / US$0.0286 Sonnet turn (bench conversations were shorter)

# ---------------------------------------------------------------------------------------------------------------------
# ASSUMPTIONS (A-n). Each is a guess unless a source is named.
# ---------------------------------------------------------------------------------------------------------------------
A = OrderedDict()
A["A1 chat turns per agent per month (low/exp/high)"] = (300, 880, 1500)   # 880 = the 2027 offer's pricing assumption; tenant 1 measured ~80/mo so far; high = AG_CAPS paid_day 600 never reached, 50/day busy agent
A["A2 share of chat turns routed to Sonnet 5.5"] = (0.05, 0.10, 0.20)      # cost_model.py recommendation 10%; tenant 1 measured 7/57 = 12%
A["A3 cold-cache share of Haiku chat turns"] = (0.33, 0.75, 0.90)         # measured: journey 33%, Narges 75%
A["A4 cold-cache share of Sonnet-routed turns"] = (0.40, 0.86, 1.00)      # measured: journey 38%, Narges 86% (model-scoped cache, rarely warm)
A["A5 web/portal leads per agent per month"] = (5, 15, 40)                 # 15 = cost_model.py; OIH site 7-62 inquiries/mo for one agent
A["A6 follow-up sequence steps per lead (email+SMS)"] = (4, 6, 8)
A["A7 lead replies that come back as conversation turns"] = (1, 2, 4)
A["A8 client SMS conversations per agent per month"] = (10, 30, 80)
A["A9 turns per SMS conversation"] = (4, 5, 6)
A["A10 voice minutes per agent per month"] = (10, 30, 90)                  # offer memory: 60 voice min included in a plan draft
A["A11 Claude turns per voice minute"] = (1.5, 2.0, 2.5)                   # one exchange every 25-40 s of talk
A["A12 occasion touchpoints per agent per month"] = (10, 35, 100)          # 300 contacts with dates ~25 birthdays/mo; OIH has 1,754 clients (521 FUB with dates) -> ~100
A["A13 newsletter issues per TEAM per month"] = (0.5, 1, 4)
A["A14 newsletter inputs: fresh input tokens (links+PDFs+brand)"] = (10000, 20000, 40000)
A["A15 newsletter images per issue (downsampled to 1092 px)"] = (2, 4, 10)
A["A16 newsletter revision passes"] = (1, 3, 5)
A["A17 newsletter output languages (EN + DE/ES translations)"] = (1, 3, 3)
A["A18 other bulk client communications per TEAM per month"] = (1, 2, 6)
A["A19 home evaluations per TEAM per month"] = (10, 25, 60)                # OIH measured: Aug 18, Sep 62 (ads), Oct 11, Nov 7-19 (one agent's site)
A["A20 Edit & Regenerate passes per evaluation"] = (0.2, 0.5, 2.0)        # OIH: 14 regenerations / 82 valuations = 17%
A["A21 listings per agent per month"] = (0.5, 1, 3)
A["A22 Canva designs per agent per month"] = (2, 6, 15)
A["A23 documents (create_document) per agent per month"] = (1, 3, 8)
A["A24 inbox triage batch calls per agent per month"] = (100, 300, 600)    # cost_model.py 300; tenant 1 measured 29 in 19 days (light mailbox)
A["A25 MLS alert matches per agent per month (Haiku blurb each)"] = (20, 60, 150)
A["A26 share of client messages in German/Spanish"] = (0.0, 0.2, 0.5)
A["A27 token inflation, German vs English output"] = (1.15, 1.25, 1.35)   # Spanish ~1.15; applied to the DE/ES share
A["A28 checklist template edits per TEAM per month"] = (1, 2, 4)
A["A29 personalised checklists (Haiku fill) per lead"] = (0, 1, 1)
BANDS = ("low", "expected", "high")


def a(key, band):
    return A[key][BANDS.index(band)]


# ---------------------------------------------------------------------------------------------------------------------
# UNIT COSTS per operation (USD). Shapes are stated; measured ones are anchored to MEASURED.
# ---------------------------------------------------------------------------------------------------------------------
def unit_costs(band):
    u = OrderedDict()
    cold_h, cold_s = a("A3 cold-cache share of Haiku chat turns", band), a("A4 cold-cache share of Sonnet-routed turns", band)
    # Agent chat turn (team member): Haiku 5.5, measured prefix 7.3K, 50 fresh, 200 out, 1.8 rounds. Formula reproduces measured.
    u["chat turn, Haiku 5.5"] = op_cost("haiku", CHAT_CONTEXT_TOKENS, 50, 200, rounds=1.8, cold=cold_h)
    # Sonnet-routed hard/better turn: same prefix in Sonnet's own cache namespace, 450 out
    u["chat turn, Sonnet 5.5 (routed)"] = op_cost("sonnet", CHAT_CONTEXT_TOKENS, 50, 450, rounds=1.9, cold=cold_s)
    # Single email draft via chat = one chat turn (draft_message); listed for the table
    u["single email draft (chat turn, Haiku)"] = u["chat turn, Haiku 5.5"]
    # Lead first reply: Haiku, 485 in / 215 out, uncached (measured) + portal extraction when the lead arrives by email
    u["lead first reply, Haiku"] = usd("haiku", inp=485, out=215) + 0.5 * usd("haiku", inp=3000, out=150)
    # Follow-up sequence step: Haiku; 500-token cacheable template + 800 fresh (lead record, prior messages); email 250 / SMS 80 out
    u["follow-up step email, Haiku"] = op_cost("haiku", 500, 800, 250, cold=0.9)
    u["follow-up step SMS, Haiku"] = op_cost("haiku", 500, 800, 80, cold=0.9)
    # Client-facing SMS conversation turn: Haiku, compact client-facing prompt + 3 lookup tools ~2.5K prefix, 600 history, 80 out
    u["client SMS turn, Haiku"] = op_cost("haiku", 2500, 600, 80, rounds=1.3, cold=0.9)
    # Voice turn (Claude part only): a chat turn with a voice note; longer spoken replies 150 out; STT/TTS are third-party (Research)
    u["voice turn (Claude part), Haiku"] = op_cost("haiku", CHAT_CONTEXT_TOKENS, 80, 150, rounds=1.6, cold=0.5)
    # Occasion touchpoint: Haiku, 500 cached + 300 fresh, 120 out; nightly -> batchable
    u["occasion message, Haiku"] = op_cost("haiku", 500, 300, 120, cold=0.5)
    # Newsletter issue: Sonnet 5.5 drafts from fresh inputs (links, PDFs, brand kit) + images; inputs cached once (5-min) for the
    # revision loop; each revision re-reads them, sends the prior spec (2.5K) + instruction, writes a 2K spec; 1K thinking on the draft
    fresh = a("A14 newsletter inputs: fresh input tokens (links+PDFs+brand)", band)
    imgs = a("A15 newsletter images per issue (downsampled to 1092 px)", band) * IMG_TOKENS["downsampled_1092px"]
    revs = a("A16 newsletter revision passes", band)
    draft = usd("sonnet", cw5=fresh + imgs, out=2500 + 1000)
    revision = usd("sonnet", cr=fresh + imgs, inp=2700, out=2000)
    langs = a("A17 newsletter output languages (EN + DE/ES translations)", band)
    translate = usd("sonnet", inp=2800, out=int(2500 * a("A27 token inflation, German vs English output", band)))
    u["newsletter issue, Sonnet 5.5 (draft + %d revisions + %d translations)" % (revs, langs - 1)] = draft + revs * revision + (langs - 1) * translate
    u["_newsletter_key"] = list(u.keys())[-1]
    # Other bulk communication (one email to many): Sonnet draft 1.5K in / 800 out + 1 revision
    u["bulk communication, Sonnet 5.5"] = usd("sonnet", inp=1500, out=800) + usd("sonnet", inp=2300, out=800)
    # Home evaluation: engine = code (no Claude). Narrative: Sonnet 5.5, 2.2K cached system + 3K comps/stats fresh, 1.5K out (OIH
    # VALUATION_SYSTEM_PROMPT 8K chars, max_tokens 2,600). Edit & Regenerate pass = instruction interpreter (0.9K system + 0.5K tool
    # + 2K candidates + 0.2K instructions, 500 out JSON) + a fresh narrative. CMA PDF is rendered in code from the same narrative.
    narrative = op_cost("sonnet", 2200, 3000, 1500, cold=0.7)
    regen = usd("sonnet", inp=3600, out=500) + narrative
    u["home evaluation narrative, Sonnet 5.5"] = narrative
    u["Edit & Regenerate pass, Sonnet 5.5"] = regen
    # Listing description + presentation: Sonnet 5.5; description 3K in / 600 out; presentation = long create_document ~1.2K in / 4K out
    u["listing description, Sonnet 5.5"] = usd("sonnet", inp=3000, out=600)
    u["listing presentation (long document), Sonnet 5.5"] = usd("sonnet", inp=1200, out=4000) + usd("sonnet", inp=5500, out=4000) * 0.5  # + half a revision
    u["listing photo captions (10 photos), Haiku vision"] = usd("haiku", inp=10 * IMG_TOKENS["downsampled_1092px"] + 300, out=400)
    # Canva design spec: Sonnet 5.5 writes the autofill payload for a brand template, 1.5K in / 800 out, + 2 photos seen
    u["Canva design spec, Sonnet 5.5"] = usd("sonnet", inp=1500 + 2 * IMG_TOKENS["downsampled_1092px"], out=800)
    # Checklist form: template = create_document (measured); personalised copy per lead = Haiku fill 900 in / 300 out
    u["checklist template (document), Sonnet 5.5"] = MEASURED["document_sonnet"]
    u["personalised checklist fill, Haiku"] = usd("haiku", inp=900, out=300)
    # General document (measured)
    u["document (create_document), Sonnet 5.5"] = MEASURED["document_sonnet"]
    # Background jobs (measured shapes)
    u["inbox triage batch call, Haiku"] = MEASURED["triage_haiku"]
    u["morning brief / evening wrap, Haiku"] = MEASURED["brief_haiku"]
    u["MLS alert blurb per match, Haiku"] = usd("haiku", inp=400, out=60)
    return u


def monthly(agents, band):
    """Returns OrderedDict feature -> (USD, note). Team-level items do not scale with agents."""
    u = unit_costs(band)
    nl_key = u["_newsletter_key"]
    f = OrderedDict()
    turns = a("A1 chat turns per agent per month (low/exp/high)", band)
    s_share = a("A2 share of chat turns routed to Sonnet 5.5", band)
    de = a("A26 share of client messages in German/Spanish", band) * (a("A27 token inflation, German vs English output", band) - 1)
    # Platform (not one of the 11 but every feature rides on it): the agent chat itself + brief/wrap + triage
    chat = turns * ((1 - s_share) * u["chat turn, Haiku 5.5"] + s_share * u["chat turn, Sonnet 5.5 (routed)"])
    f["NRG Agent chat (all team members)"] = (agents * chat * (1 + de * 0.3), "per agent: %d turns, %.0f%% Sonnet-routed" % (turns, 100 * s_share))
    f["Inbox triage + morning brief + evening wrap"] = (agents * (a("A24 inbox triage batch calls per agent per month", band) * u["inbox triage batch call, Haiku"] + 60 * u["morning brief / evening wrap, Haiku"]), "per agent")
    # 1 e-Newsletter + semi-automated communications (TEAM level)
    issues = a("A13 newsletter issues per TEAM per month", band)
    f["1 e-Newsletter + bulk communications (team)"] = (issues * u[nl_key] + a("A18 other bulk client communications per TEAM per month", band) * u["bulk communication, Sonnet 5.5"], "%g issues + %d bulk sends" % (issues, a("A18 other bulk client communications per TEAM per month", band)))
    # 2 Automatic lead follow-up (per agent)
    leads = a("A5 web/portal leads per agent per month", band)
    steps = a("A6 follow-up sequence steps per lead (email+SMS)", band)
    per_lead = u["lead first reply, Haiku"] + (steps / 2) * (u["follow-up step email, Haiku"] + u["follow-up step SMS, Haiku"]) + a("A7 lead replies that come back as conversation turns", band) * u["client SMS turn, Haiku"]
    f["2 Automatic lead follow-up (email + text)"] = (agents * leads * per_lead * (1 + de), "%d leads/agent, %d steps each" % (leads, steps))
    # 3 Home evaluations (TEAM level, website-driven)
    evals = a("A19 home evaluations per TEAM per month", band)
    f["3 Home evaluations + Edit & Regenerate + CMA PDF (team)"] = (evals * (u["home evaluation narrative, Sonnet 5.5"] + a("A20 Edit & Regenerate passes per evaluation", band) * u["Edit & Regenerate pass, Sonnet 5.5"]), "%d evaluations, %.1f regen passes each" % (evals, a("A20 Edit & Regenerate passes per evaluation", band)))
    # 4 Uploading listings: feed -> website is code (no Claude); the copy is the AI part
    listings = a("A21 listings per agent per month", band)
    f["4 Listings on their website: description + presentation copy + photo captions"] = (agents * listings * (u["listing description, Sonnet 5.5"] + u["listing presentation (long document), Sonnet 5.5"] + u["listing photo captions (10 photos), Haiku vision"]), "%g listings/agent; the feed itself costs no tokens" % listings)
    # 5 Webforms -> NexOne / e-sign: deal record + prefill run inside chat turns (counted above); no separate Claude op
    f["5 Webforms -> NexOne / e-sign"] = (0.0, "no Claude operation of its own; form fill happens in chat turns (counted above)")
    # 6 Canva
    f["6 Canva designs (spec generation)"] = (agents * a("A22 Canva designs per agent per month", band) * u["Canva design spec, Sonnet 5.5"], "%d designs/agent" % a("A22 Canva designs per agent per month", band))
    # 7 Checklists
    f["7 Checklists (templates + personalised fills)"] = (a("A28 checklist template edits per TEAM per month", band) * u["checklist template (document), Sonnet 5.5"] + agents * leads * a("A29 personalised checklists (Haiku fill) per lead", band) * u["personalised checklist fill, Haiku"], "team templates + per-lead fills")
    # 8 NRG Agent by text (client-facing SMS)
    sms_turns = a("A8 client SMS conversations per agent per month", band) * a("A9 turns per SMS conversation", band)
    f["8 NRG Agent by text (client-facing SMS turns)"] = (agents * sms_turns * u["client SMS turn, Haiku"] * (1 + de), "%d turns/agent; Twilio per-message fees are Research's line" % sms_turns)
    # 9 Voice
    vturns = a("A10 voice minutes per agent per month", band) * a("A11 Claude turns per voice minute", band)
    f["9 NRG Agent by voice (Claude part only)"] = (agents * vturns * u["voice turn (Claude part), Haiku"], "%d minutes -> %.0f turns/agent; STT/TTS per-minute is Research's line" % (a("A10 voice minutes per agent per month", band), vturns))
    # 10 Occasions
    f["10 Birthdays and anniversaries"] = (agents * a("A12 occasion touchpoints per agent per month", band) * u["occasion message, Haiku"] * (1 + de), "%d touchpoints/agent" % a("A12 occasion touchpoints per agent per month", band))
    # 11 Three languages: the newsletter translations are inside feature 1; the per-message inflation is applied inside 2, 8, 10 and chat
    f["11 Three languages (increment already inside 1, 2, 8, 10)"] = (0.0, "newsletter translations in 1; +%.0f%% DE/ES share x %.0f%% token inflation applied to 2, 8, 10" % (100 * a("A26 share of client messages in German/Spanish", band), 100 * (a("A27 token inflation, German vs English output", band) - 1)))
    # Documents and MLS alerts (platform features Andrade will use)
    f["Documents (guides, letters, reports)"] = (agents * a("A23 documents (create_document) per agent per month", band) * u["document (create_document), Sonnet 5.5"], "%d/agent" % a("A23 documents (create_document) per agent per month", band))
    f["MLS alert matching blurbs"] = (agents * a("A25 MLS alert matches per agent per month (Haiku blurb each)", band) * u["MLS alert blurb per match, Haiku"], "matching is code; Haiku writes a one-line why-it-fits")
    return f


def total(agents, band):
    return sum(v for v, _ in monthly(agents, band).values())


def md_table(headers, rows):
    out = ["| " + " | ".join(headers) + " |", "|" + "|".join(["---"] * len(headers)) + "|"]
    for r in rows: out.append("| " + " | ".join(str(c) for c in r) + " |")
    return "\n".join(out)


if __name__ == "__main__":
    print("FX US$1 = CA$%.2f\n" % FX)
    print("## (a) Unit cost per operation (expected band)\n")
    u = unit_costs("expected")
    rows = []
    for k, v in u.items():
        if k.startswith("_"): continue
        rows.append((k, "%.5f" % v, "%.5f" % (v * FX)))
    print(md_table(["Operation", "US$", "CA$"], rows)); print()

    print("## (b) Monthly AI cost per feature, CA$/month\n")
    feats = list(monthly(3, "expected").keys())
    headers = ["Feature"] + ["%d agents %s" % (n, b) for n in (3, 5, 10) for b in BANDS]
    rows = []
    for ft in feats:
        rows.append([ft] + ["%.2f" % (monthly(n, b)[ft][0] * FX) for n in (3, 5, 10) for b in BANDS])
    rows.append(["**Total**"] + ["**%.2f**" % (total(n, b) * FX) for n in (3, 5, 10) for b in BANDS])
    print(md_table(headers, rows)); print()

    print("## (c) Totals per scenario\n")
    rows = []
    for n in (2, 3, 5, 10):  # 2 = the team shown on andradehometeam.ca (Client Success, 2026-11-23)
        rows.append([n] + ["US$%.2f / CA$%.2f" % (total(n, b), total(n, b) * FX) for b in BANDS] + ["CA$%.2f" % (total(n, "expected") * FX / n)])
    print(md_table(["Agents", "Low", "Expected", "High", "Expected per agent"], rows)); print()

    print("## (d) Sensitivity at 5 agents, expected band: one assumption moved to its low / high value, rest expected\n")
    base = total(5, "expected")
    rows = []
    for key in A:
        saved = A[key]
        lo = (saved[0], saved[0], saved[0]); hi = (saved[2], saved[2], saved[2])
        A[key] = lo; tl = total(5, "expected"); A[key] = hi; th = total(5, "expected"); A[key] = saved
        rows.append((key, "%+.2f" % ((tl - base) * FX), "%+.2f" % ((th - base) * FX), "%.2f" % ((th - tl) * FX)))
    rows.sort(key=lambda r: -float(r[3]))
    print("Base CA$%.2f/month" % (base * FX))
    print(md_table(["Assumption", "at low (CA$)", "at high (CA$)", "swing (CA$)"], rows)); print()

    print("## (e) Caching discipline and routing, 5 agents expected band\n")
    rows = []
    def with_(a3=None, a2=None, label=""):
        s3, s2 = A["A3 cold-cache share of Haiku chat turns"], A["A2 share of chat turns routed to Sonnet 5.5"]
        if a3 is not None: A["A3 cold-cache share of Haiku chat turns"] = (a3, a3, a3)
        if a2 is not None: A["A2 share of chat turns routed to Sonnet 5.5"] = (a2, a2, a2)
        t = total(5, "expected"); A["A3 cold-cache share of Haiku chat turns"], A["A2 share of chat turns routed to Sonnet 5.5"] = s3, s2
        rows.append((label, "%.2f" % (t * FX), "%+.0f%%" % (100 * (t / base - 1))))
    with_(label="as modelled (75% cold Haiku turns, 10% Sonnet-routed)")
    # no caching at all: every turn pays the full prefix at base input price, 1.8 rounds
    saved = PREFIX_TOKENS
    nocache_turn = usd("haiku", inp=CHAT_CONTEXT_TOKENS * 1.8 + 50 + 350, out=200)
    nocache_sonnet = usd("sonnet", inp=CHAT_CONTEXT_TOKENS * 1.9 + 50 + 350, out=450)
    uu = unit_costs("expected"); turns = 880
    t_nocache = base - 5 * turns * (0.9 * uu["chat turn, Haiku 5.5"] + 0.1 * uu["chat turn, Sonnet 5.5 (routed)"]) + 5 * turns * (0.9 * nocache_turn + 0.1 * nocache_sonnet)
    rows.append(("prompt caching switched off (prefix re-sent at base price every round)", "%.2f" % (t_nocache * FX), "%+.0f%%" % (100 * (t_nocache / base - 1))))
    with_(a3=0.33, label="cold share 33% (1-hour TTL on the chat prefix, or desk use)")
    # 1-hour TTL: writes at 2x, cold share drops to ~30%
    ttl_turn = op_cost("haiku", CHAT_CONTEXT_TOKENS, 50, 200, rounds=1.8, cold=0.30, ttl60=True)
    t_ttl = base - 5 * turns * 0.9 * uu["chat turn, Haiku 5.5"] + 5 * turns * 0.9 * ttl_turn
    rows.append(("1-hour cache TTL on Haiku prefix (2x write, cold share 30%)", "%.2f" % (t_ttl * FX), "%+.0f%%" % (100 * (t_ttl / base - 1))))
    with_(a2=0.0, label="no Sonnet routing in chat (Sonnet only inside create_document / cma_report)")
    with_(a2=0.05, label="Sonnet routing 5%")
    with_(a2=0.20, label="Sonnet routing 20%")
    with_(a2=1.0, label="everything on Sonnet 5.5 (the 2026-11-03 'before' configuration, cached)")
    # Opus for the newsletter draft and evaluation narrative
    opus_extra = 1 * (usd("opus", cw5=20000 + 4 * 1521, out=3500) - usd("sonnet", cw5=20000 + 4 * 1521, out=3500)) + 25 * (op_cost("opus", 2200, 3000, 1500, cold=0.7) - op_cost("sonnet", 2200, 3000, 1500, cold=0.7))
    rows.append(("Opus 5.5 for the newsletter draft and the evaluation narrative (quality upgrade, not recommended by default)", "%.2f" % ((base + opus_extra) * FX), "%+.0f%%" % (100 * opus_extra / base)))
    print(md_table(["Configuration", "CA$/month", "vs base"], rows)); print()

    print("## (f) Batch API: what could run in a batch (latency not an issue) and what it saves, 5 agents expected\n")
    f = monthly(5, "expected")
    batchable = {
        "1 e-Newsletter + bulk communications (team)": 0.6,   # the scheduled first draft and translations, not the live revision loop
        "10 Birthdays and anniversaries": 1.0,
        "MLS alert matching blurbs": 1.0,
        "Inbox triage + morning brief + evening wrap": 0.1,  # only the evening wrap; triage and brief are time-bound
        "3 Home evaluations + Edit & Regenerate + CMA PDF (team)": 0.0,  # the seller is waiting for the report
    }
    rows = []; saved_total = 0
    for k, share in batchable.items():
        saving = f[k][0] * share * BATCH_DISCOUNT; saved_total += saving
        rows.append((k, "%.0f%%" % (100 * share), "%.2f" % (f[k][0] * FX), "%.2f" % (saving * FX)))
    rows.append(("**Total batch saving**", "", "", "**%.2f**" % (saved_total * FX)))
    print(md_table(["Feature", "share batchable", "CA$/month", "saving CA$/month"], rows)); print()

    print("## Cross-check: one solo agent, chat + background only (the 2026-11-03 offer scope), expected band\n")
    uu = unit_costs("expected")
    solo = 880 * (0.9 * uu["chat turn, Haiku 5.5"] + 0.1 * uu["chat turn, Sonnet 5.5 (routed)"]) + 300 * uu["inbox triage batch call, Haiku"] + 60 * uu["morning brief / evening wrap, Haiku"]
    print("US$%.2f / CA$%.2f per agent per month (offer memo: CA$17.65 assumed on Sonnet 5 no-cache; 2026-11-03 cost_model: CA$2.95 for 90%% Haiku / 10%% Sonnet at 40%% cold)\n" % (solo, solo * FX))
    print("## Assumptions register\n")
    print(md_table(["Assumption", "low", "expected", "high"], [(k, v[0], v[1], v[2]) for k, v in A.items()]))
