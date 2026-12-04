#!/usr/bin/env python3
"""Brokerage plan back to Subscribe (Today + Team program, 2026-12-04, after P5 went live). No NRG Agent plan is demo-only any more:
   a2DemoOnly and a4DemoOnlyTier answer false for every segment (kept as functions so the templates stay unchanged), the Brokerage
   bullets name what is live, a Brokerage trial gets a brokerage-sized tenant, the NRG AI facts follow. Enterprise multi-office stays
   "Planned". Idempotent."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def patch(path, edits):
    p = os.path.join(ROOT, "src", path); s = open(p, encoding="utf-8").read(); done = []
    for old, new, guard, label in edits:
        if guard in s: continue
        assert s.count(old) == 1, path + " / " + label + ": anchor count " + str(s.count(old))
        s = s.replace(old, new, 1); done.append(label)
    open(p, "w", encoding="utf-8").write(s); print(path + ":", ", ".join(done) if done else "already")

patch("a2_site.js", [
    ('function a2DemoOnly(segment) { return segment === "brokerage"; } /* 2026-12-03: Team is fully built (Today, team view, routing, leaderboard, goals), so it sells again; Brokerage waits for P5 */',
     'function a2DemoOnly(segment) { void segment; return false; } /* 2026-12-04: every NRG Agent plan is built and sells again (Team 2026-12-03, Brokerage 2026-12-04); a demo stays an option, never a gate */',
     'void segment; return false; } /* 2026-12-04', "no demo-only segment"),
    ('"brokerage": ["NRG Agent Pro for 15 agents", "Invite your agents from the app", "Planned: broker console with compliance review", "Planned: audit log, office reporting and routing", "Extra agents "',
     '"brokerage": ["NRG Agent Pro for 15 agents", "Teams inside the office, each with a team lead", "Office Today with a compliance review queue", "Audit log, office report and routing by team", "Extra agents "',
     '"Office Today with a compliance review queue"', "brokerage bullets"),
    ('" agents included, up to " + OFFER_2027.segments.brokerage.maxAgents + ", broker console planned.", icon: "o',
     '" agents included, up to " + OFFER_2027.segments.brokerage.maxAgents + ", with the broker console.", icon: "o', ', with the broker console.", icon:', "brokerage caption"),
    ('"NRG Agent for " + segs.seatsIncluded + " agents on one account; the broker console is planned. Extra agents "',
     '"NRG Agent for " + segs.seatsIncluded + " agents on one account, with teams, a broker console, a compliance review queue and an audit log. Extra agents "',
     'with teams, a broker console, a compliance review queue and an audit log', "brokerage segment copy"),
    ('"Solo agents and teams try NRG Agent free for " + t.trialDays + " days. No card needed. Brokerages start with a demo."',
     '"Every plan starts with " + t.trialDays + " days free. No card needed. Teams and brokerages get their seats from day one."',
     'Teams and brokerages get their seats from day one', "trial faq"),
    ('and shared team facts. A broker console is planned for brokerages.</p>', 'and shared team facts. Brokerages add teams with team leads, an Office Today with the compliance review queue, and an audit log.</p>',
     'Brokerages add teams with team leads', "teams page lede"),
    ('(res.d.message || "Brokerage plans start with a demo.")', '(res.d.message || "Thanks. Pick a time for a walk-through:")', '"Thanks. Pick a time for a walk-through:"', "trial form fallback"),
])
patch("a4_checkout.js", [
    ('   Brokerage NRG Agent goes through a demo (R2, 2026-11-25; Team sells again since 2026-12-03).', '   R2 (2026-11-25) put Team and Brokerage behind a demo; Team sells again since 2026-12-03, Brokerage since 2026-12-04.', 'Brokerage since 2026-12-04', "header comment"),
    ('function a4DemoOnlyTier(id) { const t = (OFFER_2027.agentTiers || []).filter(function(x) { return x.id === id; })[0]; return !!(t && t.segment === "brokerage"); } /* 2026-12-03: Team sells again */',
     'function a4DemoOnlyTier(id) { void id; return false; } /* 2026-12-04: every tier sells; the demo message and page stay for a future plan that needs them */',
     'function a4DemoOnlyTier(id) { void id; return false; }', "demo-only tier"),
])
patch("a3_nrg_ai.js", [
    ('how_to_start: p.agent ? (p.segment === "solo" ? "start NRG Agent with the 14-day free trial at nrgtech.ca/nrg-agent; the team sets the rest up after" : "a 30-minute demo (offer_booking); no trial or online checkout") : "subscribe at nrgtech.ca/pricing" };',
     'how_to_start: p.agent ? "start NRG Agent with the 14-day free trial at nrgtech.ca/nrg-agent (" + p.segment + " seats from day one); the NRGTech team sets the website and the rest up after, a 30-minute walk-through is offered (offer_booking)" : "subscribe at nrgtech.ca/pricing" };',
     'seats from day one); the NRGTech team sets the website', "package how to start"),
    ('" : t.segment === "team" ? "live; 14-day free trial for the whole team, no card, at nrgtech.ca/nrg-agent, or subscribe on nrgtech.ca/pricing (Team tab); includes lead routing, the team Today with leaderboard, goals and GCI, shared team facts" : "live; starts with a 30-minute demo (offer_booking), no self-serve trial or online checkout for " + t.segment + " plans" };',
     '" : t.segment === "team" ? "live; 14-day free trial for the whole team, no card, at nrgtech.ca/nrg-agent, or subscribe on nrgtech.ca/pricing (Team tab); includes lead routing, the team Today with leaderboard, goals and GCI, shared team facts" : "live; 14-day free trial for the whole office, no card, at nrgtech.ca/nrg-agent, or subscribe on nrgtech.ca/pricing (Brokerage tab); includes everything in Team plus teams with team leads, the Office Today with a compliance review queue, an audit log, office report and routing by team; multi-office is planned (Enterprise)" };',
     '14-day free trial for the whole office', "tier status"),
    ('next_step: seg === "brokerage" && q.lines.some(function(l) { return l.kind === "agent" || (l.kind === "package" && offerPackage(l.id) && offerPackage(l.id).agent); }) ? "Brokerage NRG Agent starts with a 30-minute demo: offer_booking. No self-serve trial or checkout." : seg === "team" && q.lines.some(function(l) { return l.kind === "package" && offerPackage(l.id) && offerPackage(l.id).agent; }) ? "Team packages that bundle NRG Agent with a website start with a 30-minute demo: offer_booking. NRG Agent Team on its own has the 14-day trial and online checkout." : null,',
     'next_step: seg !== "solo" && q.lines.some(function(l) { return l.kind === "package" && offerPackage(l.id) && offerPackage(l.id).agent; }) ? "Packages that bundle NRG Agent with a website start with the 14-day trial; the website is set up by the NRGTech team after, a 30-minute walk-through is offered: offer_booking. NRG Agent on its own has the trial and online checkout on every plan." : null,',
     'NRG Agent on its own has the trial and online checkout on every plan', "quote next step"),
])
patch("b0_agent_app.js", [
    ('(access && access.plan === "trial" && access.segment === "team" ? "team" : null); /* 2026-12-03: a Team trial gets the Team seats; Brokerage trials do not exist */',
     '(access && access.plan === "trial" && (access.segment === "team" || access.segment === "brokerage") ? access.segment : null); /* 2026-12-03/04: a Team or Brokerage trial gets its seats from day one */',
     'a Team or Brokerage trial gets its seats', "tenant segment sync"),
])
