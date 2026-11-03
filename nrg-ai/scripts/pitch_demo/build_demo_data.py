# Real data captured 2026-10-19 (HAI chat, property search) and 2026-10-15 (Home Evaluation engine 2026-09-15.3, valuation #59).
import json
hai = json.load(open('/tmp/demo/hai_final.json'))
a1 = hai[0]['resp']['text']; a2 = hai[1]['resp']['text']; a3 = hai[2]['resp']['text']
def paras(t): return [p.strip() for p in t.split("\n\n") if p.strip()]
p1 = paras(a1); p2 = paras(a2)
assert p1[0].startswith("Good news") and "10 active 4-bedroom houses" in p1[0]
# Excerpts keep HAI's exact words; cuts are marked with [...]. Third-party listing addresses are cut out.
a1_ex = [
  "Good news — Kanata's actually a strong spot for this budget. I found 10 active 4-bedroom houses at or under $900k, several of them detached with finished basements and attached garages [...] plus options down in the $700-800k range in Emerald Meadows/Trailwest if you want room to spare.",
  "For context, Kanata's Emerald Meadows/Trailwest pocket is actually one of the busiest areas citywide right now (118 active listings), so you've got good selection and some negotiating room versus a tighter market.",
]
a2_ex = [
  "For young kids specifically, I'd rank them like this. Kanata Lakes is the most established and polished — mature trees, bigger lots, close to the Kanata Recreation Complex and golf course, and it backs onto a good amount of green space and trails. [...]",
  "Emerald Meadows and Trailwest [...] are newer builds, so houses tend to have more modern open-concept layouts, bigger kitchens, and attached garages — genuinely practical for a family with strollers and gear.",
  "One thing I can't tell you directly is actual school catchment boundaries — that depends on your exact address and needs to come from the OCDSB or OCSB school locator tools [...]",
]
# every excerpt sentence must exist verbatim in the capture (ignoring the [...] cuts)
import re
def check(ex, full):
    for para in ex:
        for piece in [x.strip() for x in para.split("[...]") if x.strip()]:
            assert piece in full, "NOT VERBATIM: " + piece[:80]
check(a1_ex, a1); check(a2_ex, a2)
a3_ex = [a3.strip()]
srch = json.load(open('/tmp/demo/search_capture.json'))['listings']
def title(s): return " ".join(w.capitalize() if not w.startswith("RE/MAX") else "RE/MAX" for w in s.title().split()).replace("Re/Max","RE/MAX").replace("&","&")
pick = [l for l in srch if l['id'] in ("X13643724","X14082968","X14029820","X13763148")]
pick.sort(key=lambda l: l['distanceKm'] if l.get('distanceKm') is not None else 99)
results = [{"address": l['address'].title() if l['address'].isupper() else l['address'], "city": l['city'], "price": l['price'], "beds": l['beds'], "baths": l['baths'],
            "type": l.get('subTypeText') or 'Detached', "km": l.get('distanceKm'), "office": title(l.get('officeName') or '')} for l in pick]
snap = json.loads(json.load(open('/tmp/v59.json'))[0]['snapshot_json'])
e, g = snap['estimate'], snap['engine']
DEMO = {
  "hai": {"turns": [
     {"q": hai[0]['q'], "a": a1_ex},
     {"q": hai[1]['q'], "a": a2_ex},
     {"q": hai[2]['q'], "a": a3_ex, "widget": {"title": "Home value estimate", "address": "251 Tofino Private, Ottawa"}}]},
  "evalDemo": {"typed": "251 Tofino Private", "address": "251 Tofino Private, Ottawa, Ontario K2M 0B1",
     "details": [["Type", "Single-family"], ["Bedrooms", "4"], ["Bathrooms", "4"], ["Storeys", "2"], ["Living area", "2,200 sq ft"], ["Built", "2002"]],
     "low": int(e['estimateLow']), "high": int(e['estimateHigh']), "likely": int(g['mostLikely']),
     "band": g['confidence']['band'], "score": g['confidence']['score'], "reason": g['confidence']['reason'],
     "insight": g['confidence']['limitingMessage'],
     "limits": ["Living area", "Year built", "Garage count", "Basement finish", "Interior condition"],
     "disclosure": "This is an automated estimate based on recent nearby sales. It is not an appraisal or a professional opinion of value."},
  "search": {"typed": "251 Tofino Private, Kanata", "label": "251 Tofino Private, Kanata, ON K2M 0B1", "results": results},
}
print(json.dumps(DEMO, indent=1, ensure_ascii=False)[:3800])
json.dump(DEMO, open('/tmp/demo/demo_data.json', 'w'), ensure_ascii=False)
