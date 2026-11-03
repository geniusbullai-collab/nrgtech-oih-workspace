#!/usr/bin/env python3
"""NRG Agent monthly AI cost model. Per-turn figures come from the live benchmark (scripts/agent_chat_probe.py, 10 turns).
Usage profile is the one the 2027 offer was priced on (pricing.py: 880 chat turns/agent/month, +US$4 background), plus a
Phase-1 background-job list priced per model. Prices USD/MTok from platform.claude.com/docs/en/about-claude/pricing (2026-11-03)."""
import json, sys
FX = 1.37  # USD->CAD, same assumption as pricing.py
PRICE = {  # in, out, cache write (5m), cache read
    "claude-sonnet-5":   dict(i=2.0, o=10.0, cw=2.5,   cr=0.20),
    "claude-sonnet-5-5": dict(i=2.0, o=10.0, cw=2.5,   cr=0.10),
    "claude-haiku-5-5":  dict(i=0.1, o=0.5,  cw=0.125, cr=0.01),
    "claude-opus-5-5":   dict(i=4.0, o=20.0, cw=5.0,   cr=0.20),
}
def cost(model, inp=0, out=0, cw=0, cr=0):
    p = PRICE[model]; return (inp*p["i"] + out*p["o"] + cw*p["cw"] + cr*p["cr"]) / 1e6

# --- per-turn: measured (filled from the benchmark files) -------------------------------------------------------------
bench = json.load(open(sys.argv[1])) if len(sys.argv) > 1 else {}
# each entry: {"model":..., "turn_cost":..., "in":..., "out":..., "cr":..., "cw":..., "secs":...} averaged per turn
# cold-miss turn: the whole prefix (system+tools+history) is written again instead of read. Phone use has gaps > 5 min often.
def cold_turn(e):
    m = e["model"]; prefix = e["cr"] + e["cw"]
    return cost(m, inp=e["in"], out=e["out"], cw=prefix, cr=0)

# --- usage profile ----------------------------------------------------------------------------------------------------
TURNS = 880                      # chat turns per agent per month (offer assumption: ~29/day)
COLD_SHARE = float(sys.argv[2]) if len(sys.argv) > 2 else 0.4
# Phase 1 background jobs per agent per month: (name, runs, input tokens, output tokens) - estimates
BACKGROUND = [
    ("morning brief 7:30", 30, 6000, 400),
    ("to-do / follow-up reminders", 60, 2000, 120),
    ("new web-lead first reply draft", 15, 4000, 300),
    ("inbox triage (Outlook, per new email)", 300, 3000, 150),
    ("MLS alert matching (per new listing batch)", 60, 5000, 200),
    ("evening wrap", 30, 6000, 300),
]
def background_cost(model):
    tot = 0
    for name, runs, inp, out in BACKGROUND:
        # 80% of each job's input is a stable prefix read from cache on the 2nd+ run of the day; first run writes it
        tot += runs * cost(model, inp=inp*0.2, out=out, cw=inp*0.8*0.3, cr=inp*0.8*0.7)
    return tot
INFRA_CAD = 0.75                 # Cloudflare etc per agent (pricing.py)
PLAN = {"solo": 49.99, "team": 179.00, "brokerage": 499.00}
SEATS = {"team": (5, 0.8), "brokerage": (15, 0.6)}   # included seats, utilisation (pricing.py)

def report(name, e, bg_model):
    warm = e["turn_cost"]; cold = cold_turn(e)
    chat = TURNS * ((1-COLD_SHARE)*warm + COLD_SHARE*cold)
    bg = background_cost(bg_model)
    usd = chat + bg; cad = usd*FX + INFRA_CAD
    print("%-34s warm $%.5f cold $%.5f | chat US$%.2f + background US$%.2f = US$%.2f -> CA$%.2f/agent/mo | solo margin %.0f%% | team %.0f%% | brokerage %.0f%%" % (
        name, warm, cold, chat, bg, usd, cad, 100*(1-cad/PLAN["solo"]),
        100*(1-SEATS["team"][0]*SEATS["team"][1]*cad/PLAN["team"]), 100*(1-SEATS["brokerage"][0]*SEATS["brokerage"][1]*cad/PLAN["brokerage"])))
    return cad

if __name__ == "__main__":
    print("Turns/agent/month %d, cold share %.0f%%, FX %.2f, infra CA$%.2f" % (TURNS, COLD_SHARE, FX, INFRA_CAD))
    for k, e in bench.items():
        report(k + " (bg same model)", e, e["model"])
    if "haiku55low" in bench and "sonnet55" in bench:
        # mixed: Haiku for chat and background, Sonnet 5.5 for the 10% hardest turns (long drafts, multi-step)
        h, s = bench["haiku55low"], bench["sonnet55"]
        mixed = dict(h); mixed["turn_cost"] = 0.9*h["turn_cost"] + 0.1*s["turn_cost"]
        print("mixed 90% Haiku low / 10% Sonnet 5.5 (cold share applied to Haiku only):")
        chat = TURNS*0.9*((1-COLD_SHARE)*h["turn_cost"] + COLD_SHARE*cold_turn(h)) + TURNS*0.1*((1-COLD_SHARE)*s["turn_cost"] + COLD_SHARE*cold_turn(s))
        bg = background_cost("claude-haiku-5-5"); cad = (chat+bg)*FX + INFRA_CAD
        print("   chat US$%.2f + background US$%.2f -> CA$%.2f/agent/mo | solo margin %.0f%%" % (chat, bg, cad, 100*(1-cad/PLAN["solo"])))
    print("\nBackground jobs alone per agent/month: Haiku US$%.2f | Sonnet 5.5 US$%.2f | Sonnet 5 (no cache) US$%.2f" % (
        background_cost("claude-haiku-5-5"), background_cost("claude-sonnet-5-5"), sum(r*cost("claude-sonnet-5", inp=i, out=o) for _, r, i, o in BACKGROUND)))
