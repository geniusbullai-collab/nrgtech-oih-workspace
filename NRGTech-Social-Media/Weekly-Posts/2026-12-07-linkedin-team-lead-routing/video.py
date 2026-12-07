#!/usr/bin/env python3
"""LinkedIn video 2026-12-07: NRG Agent Team + Brokerage are live (lead routing with the 15-minute hand-off,
   Team Today, Office Today). 1080x1080, Kokoro af_heart voice, see _source/video_kit.py.
   Usage: NRG_TMP=<scratch dir> python3 video.py [--sheet]"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(HERE)), "_source"))
from video_kit import build

# Claims: nrgtech.ca/teams-and-brokerages + /nrg-agent (fetched 2026-12-07) and the fact sheet addenda 2026-12-03/04.
# Illustrative only: no names, no numbers beyond the published plan facts.
SCENES = [
    {"min": 4.5, "eyebrow": "9:10 · New website lead", "head": "A lead lands. |Your agent is in a showing.",
     "pills": [("mail", "New lead"), ("calendar", "Agent in a showing")], "pill_start": 0.8, "pill_gap": 0.8, "pills_y": 520,
     "vo": "A new lead lands at ten past nine. The agent it goes to is in a showing."},
    {"min": 11, "eyebrow": "NRG Agent Team · Lead routing", "head": "No reply in 15 minutes? |It moves.", "head_size": 62,
     "flow": {"nodes": {"lead": (0.4, 540, 470, "mail", "New website lead", "9:10", "white"),
                        "rules": (1.6, 540, 640, "bolt", "Your routing rules", "Source · language · round robin", "teal"),
                        "a": (3.0, 190, 860, "person", "Agent A", "In a showing", "muted"),
                        "b": (6.6, 800, 860, "person", "Agent B", "Notified on their phone", "white")},
              "edges": [(1.1, "lead", "rules", None), (2.5, "rules", "a", None), (5.8, "a", "b", "15 MIN · NO REPLY")]},
     "vo": "NRG Agent Team routes every new lead by your rules: source, language, round robin or a named agent. No reply in 15 minutes? It moves to the next agent, once, and you get an alert."},
    {"min": 8, "eyebrow": "Team Today", "head": "What needs |the team lead.",
     "cards": [("person", "Needs the team lead", "Leads waiting and hand-overs not opened yet"),
               ("star", "Leaderboard, goals and GCI", "Each agent's pace against the year"),
               ("chat", "Shared team facts", "Known by every agent's assistant")], "card_gap": 1.4,
     "vo": "The team lead gets a Team Today: what needs them, a leaderboard with goals and GCI, and team facts every agent's assistant knows."},
    {"min": 7, "eyebrow": "NRG Agent Brokerage", "head": "And for |the office.",
     "cards": [("person", "Teams with team leads", "Routing by team, inside one account"),
               ("shield", "Compliance review queue", "Deals missing records, flagged for the broker"),
               ("lock", "Audit log and office report", "Sends, hand-overs and routing, exportable")], "card_gap": 1.2,
     "vo": "Brokerages add teams with team leads, an Office Today with a compliance review queue, and an audit log."},
    {"kind": "endcard", "min": 6.0, "title": "NRG Agent / |for the whole office.", "title_size": 76,
     "button": "Start your free trial", "url": "nrgtech.ca/teams-and-brokerages",
     "lines": ["Team: 5 agents, $258/mo  ·  Brokerage: 15 agents, $648/mo", "MLS® data included · Plus tax · 14-day free trial, no card"],
     "vo": "NRG Agent, for the whole office. Try it free for 14 days at nrgtech.ca."},
]

if __name__ == "__main__":
    build(SCENES, os.path.join(HERE, "NRGTech-LinkedIn-team-lead-routing-1080x1080.mp4"), sheet="--sheet" in sys.argv, key="li-2026-12-07")
