import json, urllib.request, sys
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
def chat(messages):
    req = urllib.request.Request("https://ottawaidealhomes.ca/api/chat", data=json.dumps({"messages": messages}).encode(),
        headers={"content-type": "application/json", "User-Agent": UA, "Origin": "https://ottawaidealhomes.ca", "Referer": "https://ottawaidealhomes.ca/hai"})
    return json.load(urllib.request.urlopen(req, timeout=120))
turns = [
  "We're a young family looking for a 4-bedroom house in Kanata around $900,000. What does the market look like there right now?",
  "What costs should we plan for beyond the down payment?",
  "Great. What do you think my home at 251 Tofino Private is worth?",
]
history, out = [], []
for q in turns:
    history.append({"role": "user", "content": q})
    d = chat(history)
    out.append({"q": q, "resp": d})
    history.append({"role": "assistant", "content": d.get("text") or "Here's what I found:"})
    print("\nQ:", q); print("A:", (d.get("text") or "")[:1800]); print("keys:", list(d.keys()), "| listings:", len(d.get("listings") or []))
json.dump(out, open("hai_capture.json", "w"), indent=1)
