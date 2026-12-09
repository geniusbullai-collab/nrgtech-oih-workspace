#!/usr/bin/env python3
"""LinkedIn video 2026-12-09: NRG Agent Today (all plans): the ranked "Needs you" list and the tap-a-row sheet.
   1080x1080, Kokoro af_heart voice, see _source/video_kit.py.
   Usage: NRG_TMP=<scratch dir> python3 video.py [--sheet]"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(HERE)), "_source"))
from video_kit import build

# Claims: nrgtech.ca/nrg-agent (fetched 2026-12-09), playbook verified list (Today, live 2026-12-03),
# memory project_nrg_agent_lead_listing_bridge (Today "Needs you" sheet, live 2026-12-07 build 15:38:14Z).
# Illustrative only: no names, no numbers beyond the published plan facts.
SCENES = [
    {"min": 4.5, "eyebrow": "Between showings", "head": "Everything wants you. |Which one first?",
     "pills": [("mail", "New emails"), ("message", "Texts"), ("check", "To-dos")], "pill_start": 0.9, "pill_gap": 0.6, "pills_y": 500,
     "vo": "Between showings, emails, texts and to-dos all want you at once. Which one comes first?"},
    {"min": 8, "eyebrow": "NRG Agent · Today", "head": "Needs you, |ranked.",
     "cards": [("chat", "Drafted replies and texts", "First: waiting for your tap"),
               ("calendar", "Deadlines and overdue to-dos", "Next, before they slip"),
               ("star", "Then the rest of your day", "Schedule, pipeline, closings coming up")], "card_gap": 1.8, "card_start": 1.2, "cards_y": 440,
     "vo": "Today ranks what needs you. Drafted replies and texts first, then deadlines and overdue to-dos, then the rest of your day."},
    {"min": 7.5, "eyebrow": "New on Today", "head": "Tap a row. |Finish it there.", "head_size": 62,
     "flow": {"nodes": {"d": (0.6, 270, 560, "chat", "Drafted reply", "Needs you · Now", "white"),
                        "ds": (1.8, 790, 560, "check", "Read · edit · send", "", "teal"),
                        "t": (3.6, 270, 790, "calendar", "Overdue to-do", "Needs you · Today", "white"),
                        "ts": (4.8, 790, 790, "check", "Snooze · done", "", "teal")},
              "edges": [(1.2, "d", "ds", None), (4.2, "t", "ts", None)]},
     "vo": "Tap any row and it opens right there. Read, edit and send the draft. Or snooze a to-do, or mark it done."},
    {"min": 4.5, "eyebrow": "What doesn't change", "head": "Every message is a draft |you approve.",
     "pills": [("check", "Sent with one tap")], "pill_start": 1.0, "pills_y": 560,
     "vo": "Every message is still a draft you approve."},
    {"kind": "endcard", "min": 5.0, "title": "NRG Agent / |your day, in order.", "title_size": 76,
     "button": "Start your free trial", "url": "nrgtech.ca/nrg-agent",
     "lines": ["Assist $49.99/mo  ·  Pro $128.99/mo, MLS® data included", "Plus tax · 14-day free trial, no card"],
     "vo": "NRG Agent. Try it free for 14 days at nrgtech.ca."},
]

if __name__ == "__main__":
    build(SCENES, os.path.join(HERE, "NRGTech-LinkedIn-today-needs-you-1080x1080.mp4"), sheet="--sheet" in sys.argv, key="li-2026-12-09")
