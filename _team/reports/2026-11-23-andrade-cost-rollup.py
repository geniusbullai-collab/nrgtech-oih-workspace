#!/usr/bin/env python3
"""Andrade Home Team: one-time + monthly cost roll-up to NRGTech (CAD). Rome, 2026-11-23.
Inputs: vendor prices from 2026-11-23-andrade-vendor-research.md (Research), AI totals from
2026-11-23-andrade-ai-running-cost.md (AI-model), build tokens from 2026-11-23-andrade-tech-gap-analysis.md (Tech).
Volume drivers reuse AI-model's A5/A6/A8/A10/A12 so every line rests on the same assumptions.
Human time excluded everywhere. Run: python3 -I 2026-11-23-andrade-cost-rollup.py"""
FX = 1.37            # USD->CAD working rate (task-wide)
FX_BOC = 1.4325      # Bank of Canada, 2026-11-20 (Research)
BANDS = ("low", "exp", "high")
AGENTS = (2, 3, 5, 10)

# ---- AI (Anthropic API, CA$/month, AI-model table (c)) ------------------------------------------
AI = {2: (2.28, 12.50, 45.28), 3: (3.13, 17.77, 62.58), 5: (4.84, 28.31, 97.18), 10: (9.12, 54.65, 183.68)}

# ---- Team-level fixed monthly lines (CA$) --------------------------------------------------------
SIMPLYRETS = (135.63, 135.63, 135.63)    # Premium US$99 in every band: Basic strikes out closed listings (QA F2, 2026-11-23); sold data is required by features 3 and 4
TWILIO_NUMBER = (1.58, 1.58, 1.58)       # one local CA number per tenant, US$1.15
TWILIO_REG_MO = (0.00, 2.06, 13.70)      # Canadian sender registration campaign fee US$0-10 (LOW confidence, secondary sources)
def bulk_email(n, b):                    # subscriber count unknown (client question)
    if b == 0: return 27.40              # Resend transactional Pro US$20, 50k emails/mo, via the batch endpoint Tech designed
    if b == 1: return 54.80 if n <= 5 else 109.60   # Resend Marketing <=5,000 contacts (US$40) / <=10,000 (US$80)
    return 109.60                        # <=10,000 contacts; above 10,000 not priced
ESIGN = (0.00, 0.00, 66.00)              # low/exp: agents sign in SkySlope (board dues) or their own DocuSign; high: NRGTech holds DocuSign Developer Starter
ZAPIER = (0.00, 0.00, 41.09)             # high: only if rlpSPHERE exposes kvCORE's Zapier app and NRGTech pays (US$29.99 monthly)
VIDEO = (0.00, 0.00, 8.22)               # high: Cloudflare Stream 1,000 min stored (6.85) + 1,000 min delivered (1.37); low/exp: YouTube links
CLOUDFLARE_INCR = (0.00, 0.00, 0.00)     # Workers Paid already paid by NRGTech (US$5 min); usage inside quotas (Tech, est.)
CANVA_OURS = (0.00, 0.00, 0.00)          # Canva API has no published fee; Canva plan is the client's own cost
GEOCODING = (0.00, 0.00, 2.06)           # Google Geocoding: ~75-300 calls/mo, free under 10,000 events; high = US$5/1,000 if the free allowance is used elsewhere (Tech)

# ---- Per-agent usage lines -----------------------------------------------------------------------
# SMS messages per agent per month, from AI-model's drivers:
LEADS = (5, 15, 40); STEPS = (4, 6, 8); SMS_SHARE = 0.5          # half of follow-up steps are texts (Rome assumption)
CONVS = (10, 30, 80); TURNS = (4, 5, 6)                          # client SMS conversations x turns each way
OCC = (10, 35, 100); OCC_SMS_SHARE = 0.5                         # occasion touchpoints, half by text
SEG_PER_MSG = (1.0, 1.5, 2.0)    # Spanish accents (a, i, o, u acute) are not in GSM-7 -> 70-char segments
SEG_OUT = (0.020, 0.022, 0.023)  # CA$/segment incl. carrier fee
SEG_IN = (0.0114, 0.0114, 0.0114)  # inbound SMS carries no carrier fee; base US$0.0083 only (QA F3, Rome re-parsed Twilio's table 2026-11-23)
VOICE_MIN = (10, 30, 90)
VOICE_RATE = (0.0, 0.0126, 0.1075)   # low: browser speech (free); exp: Deepgram multilingual STT at the REGULAR rate (promo 0.0079 ignored), replies spoken by the device (free); high: phone call in 0.0116 + AI relay 0.0959

def sms_per_agent(b):
    out_msgs = LEADS[b] * STEPS[b] * SMS_SHARE + CONVS[b] * TURNS[b] + OCC[b] * OCC_SMS_SHARE
    in_msgs = CONVS[b] * TURNS[b]
    return SEG_PER_MSG[b] * (out_msgs * SEG_OUT[b] + in_msgs * SEG_IN[b])

def voice_per_agent(b):
    return VOICE_MIN[b] * VOICE_RATE[b]

def monthly(n, b):
    lines = {
        "Anthropic API (AI-model)": AI[n][b],
        "SimplyRETS feed": SIMPLYRETS[b],
        "Twilio number": TWILIO_NUMBER[b],
        "Twilio sender registration": TWILIO_REG_MO[b],
        "Texting (SMS segments)": n * sms_per_agent(b),
        "Voice minutes": n * voice_per_agent(b),
        "Bulk email (newsletter)": bulk_email(n, b),
        "e-signature": ESIGN[b],
        "Zapier": ZAPIER[b],
        "Newsletter video hosting": VIDEO[b],
        "Cloudflare (incremental)": CLOUDFLARE_INCR[b],
        "Canva API": CANVA_OURS[b],
        "Google Geocoding (evaluations)": GEOCODING[b],
    }
    return lines

# ---- One-time (CA$) ------------------------------------------------------------------------------
ONE_TIME = {
    "SimplyRETS setup (US$99)": (135.63, 135.63, 135.63),
    "Twilio sender registration (US$4.50 + US$15)": (0.00, 26.71, 26.71),
    "Build: Anthropic tokens, API-equivalent at Fable 5.1 (Tech, deduplicated 2026-11-23)": (250.0, 512.0, 1396.0),
}
# Excluded / unknown one-time: SkySlope partner fee (unpublished), Cloudflare for SaaS custom hostname (not priced),
# Canva app registration (free), DocuSign developer account (free, exists).

if __name__ == "__main__":
    print("## Monthly running cost to NRGTech, CA$ (FX %.2f)\n" % FX)
    print("| Line | " + " | ".join("%d agents %s" % (n, b) for n in (3, 5, 10) for b in BANDS) + " |")
    print("|---|" + "---|" * 9)
    keys = list(monthly(3, 0).keys())
    for k in keys:
        print("| %s | " % k + " | ".join("%.2f" % monthly(n, i)[k] for n in (3, 5, 10) for i in range(3)) + " |")
    print("| **Total** | " + " | ".join("**%.2f**" % sum(monthly(n, i).values()) for n in (3, 5, 10) for i in range(3)) + " |")
    print("\n## Totals incl. 2-agent row\n\n| Agents | Low | Expected | High | Expected per agent |\n|---|---|---|---|---|")
    for n in AGENTS:
        t = [sum(monthly(n, i).values()) for i in range(3)]
        print("| %d | %.2f | %.2f | %.2f | %.2f |" % (n, t[0], t[1], t[2], t[1] / n))
    print("\nSMS per agent CA$ (low/exp/high): " + " / ".join("%.2f" % sms_per_agent(i) for i in range(3)))
    print("Voice per agent CA$ (low/exp/high): " + " / ".join("%.2f" % voice_per_agent(i) for i in range(3)))
    print("\n## One-time, CA$\n\n| Line | Low | Expected | High |\n|---|---|---|---|")
    for k, v in ONE_TIME.items():
        print("| %s | %.2f | %.2f | %.2f |" % ((k,) + v))
    tot = [sum(v[i] for v in ONE_TIME.values()) for i in range(3)]
    print("| **Total** | **%.2f** | **%.2f** | **%.2f** |" % tuple(tot))
    print("\nBoC-rate effect: USD-billed lines x %.4f (about +%.1f%%)" % (FX_BOC / FX, 100 * (FX_BOC / FX - 1)))
