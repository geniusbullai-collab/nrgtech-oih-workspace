#!/usr/bin/env python3
"""OIH /listings cards: hide "0 bed 0 bath" on listings with no rooms (Roozbeh, 2026-12-14).

Vacant land in the Featured Ottawa Listings section printed "0 bed 0 bath". listingCardHtml (the /listings card,
also used for sold and featured cards) now shows the bed and bath counts only when at least one of them is above
zero. A studio with 0 bedrooms and 1 bath still shows "0 bed 1 bath"; type, parking and everything else unchanged.

Usage:
  python3 _checks/patch_listing_card_no_rooms.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_listing_card_no_rooms.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_listing_card_no_rooms.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
"""
import sys

M = "CARD-NO-ROOMS"
OLD = '<div class="nl-facts">${facts.beds != null ? `<span><b>${facts.beds}</b> bed</span>` : ""}${facts.baths != null ? `<span><b>${facts.baths}</b> bath</span>` : ""}'
NEW = '<div class="nl-facts">${/* CARD-NO-ROOMS */ facts.beds != null && (facts.beds || facts.baths) ? `<span><b>${facts.beds}</b> bed</span>` : ""}${facts.baths != null && (facts.beds || facts.baths) ? `<span><b>${facts.baths}</b> bath</span>` : ""}'


def main():
    if len(sys.argv) < 2:
        print(__doc__); sys.exit(64)
    path, mode = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "--apply")
    src = open(path, encoding="utf-8").read()
    done = src.count(NEW) == 1
    if mode == "--check":
        print(f"{M}: {'applied' if done else 'absent'}"); sys.exit(0 if done else 1)
    if mode == "--remove":
        if done: src = src.replace(NEW, OLD)
        assert M not in src
    elif not done:
        if src.count(OLD) != 1: sys.exit(f"{M}: anchor found {src.count(OLD)} times (need 1); nothing written")
        src = src.replace(OLD, NEW)
    open(path, "w", encoding="utf-8").write(src)
    print(f"{M}: {'removed' if mode == '--remove' else 'applied'}")


if __name__ == "__main__":
    main()
