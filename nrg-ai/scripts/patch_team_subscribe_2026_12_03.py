#!/usr/bin/env python3
"""Team plan back to Subscribe (Today + Team program, 2026-12-03, after P1–P4 went live). R2 (2026-11-25) had put Team and Brokerage
   behind "Book a demo" because the features were not built. Team is built now: this patch makes Brokerage the only demo-only segment,
   turns the Team "Planned:" bullets into live ones, lets a Team trial sign-up get a team-sized tenant, and updates the NRG AI facts.
   Brokerage stays demo-only until P5. Idempotent."""
import os, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def patch(path, edits):
    p = os.path.join(ROOT, "src", path); s = open(p, encoding="utf-8").read(); done = []
    for old, new, guard, label in edits:
        if guard in s: continue
        assert s.count(old) == 1, path + " / " + label + ": anchor count " + str(s.count(old))
        s = s.replace(old, new, 1); done.append(label)
    open(p, "w", encoding="utf-8").write(s); print(path + ":", ", ".join(done) if done else "already")

patch("a2_site.js", [
    ('function a2DemoOnly(segment) { return segment === "team" || segment === "brokerage"; }',
     'function a2DemoOnly(segment) { return segment === "brokerage"; } /* 2026-12-03: Team is fully built (Today, team view, routing, leaderboard, goals), so it sells again; Brokerage waits for P5 */',
     'return segment === "brokerage"; } /* 2026-12-03', "demo-only = brokerage"),
    ('"team": ["NRG Agent Pro for 5 agents", "Invite your agents from the app", "Planned: lead routing and a team leaderboard", "Planned: shared team knowledge", "Extra agents "',
     '"team": ["NRG Agent Pro for 5 agents", "Invite your agents from the app", "Lead routing with a 15-minute no-reply hand-off", "Team Today, leaderboard, goals and GCI", "Shared team facts in every agent\'s assistant", "Extra agents "',
     '"Lead routing with a 15-minute no-reply hand-off"', "team bullets"),
    ('"NRG Agent for " + segs.seatsIncluded + " agents on one account; lead routing is planned. Extra agents "',
     '"NRG Agent for " + segs.seatsIncluded + " agents on one account, with lead routing, a team leaderboard and shared team facts. Extra agents "',
     'with lead routing, a team leaderboard and shared team facts', "team segment copy"),
    ('"Solo agents try NRG Agent free for " + t.trialDays + " days. No card needed. Teams and brokerages start with a demo."',
     '"Solo agents and teams try NRG Agent free for " + t.trialDays + " days. No card needed. Brokerages start with a demo."',
     'Solo agents and teams try NRG Agent free', "trial faq"),
    ('<p class="lede">NRG Agent for every agent on one account, with lead routing and a broker console planned as the next team features.</p>',
     '<p class="lede">NRG Agent for every agent on one account: lead routing, a team Today with the leaderboard, goals and GCI, and shared team facts. A broker console is planned for brokerages.</p>',
     'a team Today with the leaderboard, goals and GCI', "teams page lede"),
    ('(res.d.message || "Team and brokerage plans start with a demo.")', '(res.d.message || "Brokerage plans start with a demo.")', '"Brokerage plans start with a demo."', "trial form fallback"),
])
patch("a4_checkout.js", [
    ('   Team and Brokerage NRG Agent go through a demo (R2, 2026-11-25).', '   Brokerage NRG Agent goes through a demo (R2, 2026-11-25; Team sells again since 2026-12-03).', 'Team sells again since 2026-12-03', "header comment"),
    ('const A4_DEMO_ONLY_ERROR = "NRG Agent for teams and brokerages starts with a 30-minute demo, so we can set it up with your agents. Book a time on nrgtech.ca/teams-and-brokerages.";',
     'const A4_DEMO_ONLY_ERROR = "NRG Agent for brokerages starts with a 30-minute demo, so we can set it up with your agents. Book a time on nrgtech.ca/teams-and-brokerages.";',
     'NRG Agent for brokerages starts with a 30-minute demo', "demo error"),
    ('function a4DemoOnlyTier(id) { const t = (OFFER_2027.agentTiers || []).filter(function(x) { return x.id === id; })[0]; return !!(t && t.segment !== "solo"); }',
     'function a4DemoOnlyTier(id) { const t = (OFFER_2027.agentTiers || []).filter(function(x) { return x.id === id; })[0]; return !!(t && t.segment === "brokerage"); } /* 2026-12-03: Team sells again */',
     't.segment === "brokerage"); } /* 2026-12-03', "demo-only tier"),
])
patch("a3_nrg_ai.js", [
    ('status: t.segment === "solo" ? "live; 14-day free trial, no card, at nrgtech.ca/nrg-agent; founding members (first 20 solo) lock $49.99/mo for as long as they stay subscribed" : "live; starts with a 30-minute demo (offer_booking), no self-serve trial or online checkout for " + t.segment + " plans" };',
     'status: t.segment === "solo" ? "live; 14-day free trial, no card, at nrgtech.ca/nrg-agent; founding members (first 20 solo) lock $49.99/mo for as long as they stay subscribed" : t.segment === "team" ? "live; 14-day free trial for the whole team, no card, at nrgtech.ca/nrg-agent, or subscribe on nrgtech.ca/pricing (Team tab); includes lead routing, the team Today with leaderboard, goals and GCI, shared team facts" : "live; starts with a 30-minute demo (offer_booking), no self-serve trial or online checkout for " + t.segment + " plans" };',
     '14-day free trial for the whole team', "tier status"),
    ('next_step: seg !== "solo" && q.lines.some(function(l) { return l.kind === "agent" || (l.kind === "package" && offerPackage(l.id) && offerPackage(l.id).agent); }) ? "Team and brokerage NRG Agent starts with a 30-minute demo: offer_booking. No self-serve trial or checkout." : null,',
     'next_step: seg === "brokerage" && q.lines.some(function(l) { return l.kind === "agent" || (l.kind === "package" && offerPackage(l.id) && offerPackage(l.id).agent); }) ? "Brokerage NRG Agent starts with a 30-minute demo: offer_booking. No self-serve trial or checkout." : seg === "team" && q.lines.some(function(l) { return l.kind === "package" && offerPackage(l.id) && offerPackage(l.id).agent; }) ? "Team packages that bundle NRG Agent with a website start with a 30-minute demo: offer_booking. NRG Agent Team on its own has the 14-day trial and online checkout." : null,',
     'Brokerage NRG Agent starts with a 30-minute demo: offer_booking', "quote next step"),
])
patch("b0_agent_app.js", [
    ('w = await env.DB.prepare("SELECT status, trial_ends, plan FROM nrg_agent_waitlist WHERE email = ?").bind(email).first(); } catch (e) { w = null; }',
     'w = await env.DB.prepare("SELECT status, trial_ends, plan, segment FROM nrg_agent_waitlist WHERE email = ?").bind(email).first(); } catch (e) { w = null; }',
     'SELECT status, trial_ends, plan, segment FROM nrg_agent_waitlist', "waitlist segment"),
    ('if (w.trial_ends && w.trial_ends > now) return agAccessShape("trial", null, w.trial_ends, { days_left: Math.max(1, Math.ceil((new Date(w.trial_ends).getTime() - Date.now()) / 86400000)) });',
     'if (w.trial_ends && w.trial_ends > now) return agAccessShape("trial", null, w.trial_ends, { days_left: Math.max(1, Math.ceil((new Date(w.trial_ends).getTime() - Date.now()) / 86400000)), segment: w.segment === "team" || w.segment === "brokerage" ? w.segment : "solo" }); /* 2026-12-03: a Team trial is team-sized */',
     'a Team trial is team-sized', "trial segment"),
    ('  const want = access && (access.plan === "team" || access.plan === "brokerage") ? access.plan : null;',
     '  const want = access && (access.plan === "team" || access.plan === "brokerage") ? access.plan : (access && access.plan === "trial" && access.segment === "team" ? "team" : null); /* 2026-12-03: a Team trial gets the Team seats; Brokerage trials do not exist */',
     'a Team trial gets the Team seats', "tenant segment sync"),
])
# the offer catalog's Team summary
p = os.path.join(ROOT, "src", "offer_2027.json"); raw = open(p, encoding="utf-8").read()
old = "Pro for 5 seats on one account. Lead routing, a team leaderboard and shared knowledge are planned."
new = "Pro for 5 seats on one account, with lead routing, a team Today with leaderboard, goals and GCI, and shared team facts."
if old in raw: open(p, "w", encoding="utf-8").write(raw.replace(old, new, 1)); print("offer_2027.json: team summary")
else: print("offer_2027.json:", "already" if new in raw else "ANCHOR MISSING")
json.load(open(p, encoding="utf-8"))
