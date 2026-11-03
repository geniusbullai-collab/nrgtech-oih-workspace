# Pitch deck demo data (nrgtech.ca/pitch, last 3 slides)

The HAI / Home Evaluation / Property Search demos replay REAL sessions from ottawaidealhomes.ca. The captured data lives in
`PITCH_DEMO_DATA` in `nrg-ai/src/worker.js` (look for "Real sessions replayed on the booth demo slides").

To refresh it (listings and market numbers go stale, so redo this every few weeks or before a show):
1. `python3 hai_capture.py` — runs a real 3-turn HAI chat against https://ottawaidealhomes.ca/api/chat (public). Edit `turns` for other questions.
   READ every answer for factual errors before using it (see below); excerpt with `[...]` cuts, never reword HAI.
2. Search: GET `https://ottawaidealhomes.ca/search/api/results?transactionType=buy&propertyType=single-family&near=<address>&radiusKm=2&beds=3&maxPrice=1000000&sortBy=distance` (browser User-Agent required) -> save as /tmp/demo/search_capture.json
3. Home Evaluation needs a VOW login, so the demo replays a stored run: `./oihq.sh "SELECT snapshot_json FROM valuations WHERE id=59" > /tmp/v59.json` (read-only OIH D1; token comes from the memory file the OIH deploy script uses).
4. `python3 build_demo_data.py` -> /tmp/demo/demo_data.json, paste it into `PITCH_DEMO_DATA`, deploy with `nrg-ai/scripts/deploy_worker.sh`.

Rules: no sold comparables (addresses/prices) in the deck (VOW data), show the listing brokerage on every listing, no listing photos, label capture dates in the slide captions.
