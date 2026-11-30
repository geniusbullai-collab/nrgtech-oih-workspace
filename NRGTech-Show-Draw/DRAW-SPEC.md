# Show draw: what's live and how to run it

Built for the Ottawa Real Estate Show, October 22 2026, NRGTech booth 26. The flyer's QR code points at `nrgtech.ca/draw`. **Everything below is deployed and tested on the live site.**

The prize is the **Agent Essentials** package — your catalogue's Solo Starter tier, renamed for this giveaway. The full build and setup is free, plus the first three months of hosting, monitoring, content and data updates and support; after that those continue at the standard monthly rate and can be cancelled any time. Third-party costs (MLS® board feed, domain, CRM platform fee) are billed at cost with no markup. No dollar figure appears anywhere, on the flyer or online.

## On show day

Nothing to do but point people at the QR code. Entries arrive by themselves.

- **Entry page:** `nrgtech.ca/draw` — name and email required, brokerage, phone and "what would you want your website to do for you?" optional, plus an optional marketing opt-in. One entry per email; entering again updates the same entry instead of creating a duplicate, and optional details already given are never wiped.
- Entries close automatically at 11:59pm Ottawa time on October 22. After that the page shows a closed message and sends visitors to the free NRG AI assessment instead.
- A hidden anti-bot field quietly drops automated submissions.
- The marketing opt-in is what adds someone to your subscriber list, with the exact wording they agreed to recorded against the entry.

## After the show: running the draw

Everything is in the admin panel under the new **Draw** tab (`nrgtech.ca/admin/draw`).

1. **Check the entries.** Live count, marketing opt-ins, and the full list with an Export CSV button.
2. **Pick the winner.** One button, with a confirmation. It picks a winner at random and two runner-ups in order, in case the winner doesn't reply. The result is written down — who won, who drew it, when, how many entries, and the prize code — so it can't be quietly re-rolled. Drawing again is allowed but is recorded as a re-draw.
3. **The prize code** is generated at that moment, something like `NRG-SHOW-K4QX7M`. It's tied to the winner's email, and it uses no letters or digits that get misread (no O/0, no I/1).
4. **Draft the email.** "Draft with NRG AI" writes it from the real prize terms: what they won, their code, the link, what's not included, and what happens next. It's told never to state a dollar figure or invent anything.
5. **Read it, edit it, send it.** The subject and body sit in editable fields. Nothing is sent until you press Send and confirm. It goes out branded, from NRGTech, with replies going to info@nrgtech.ca. The send is logged with a timestamp.

## The winner redeeming the code

The email points them at `nrgtech.ca/nrg-ai?code=THEIR-CODE`. NRG AI checks the code against the winner's entry and, if it's genuine, greets them by first name with a banner confirming their Agent Essentials package is covered, then runs the normal free assessment so you can scope the build. When they finish, the code is marked as used and linked to the proposal it created, which shows in the Draw tab as "Code used". An invalid, fake or already-used code is ignored, and the assessment just runs normally.

## What I tested on the live site

Entry with valid details, a duplicate entry (updates, doesn't duplicate), a bad email, a missing name, a bot submission (silently dropped, no row written), the admin page requiring login, a real submission through the form on a phone, the success panel, the valid prize code showing the banner, a fake code showing nothing, and no code showing nothing. All test rows were deleted afterwards — the draw starts at zero entries.

**Not yet clicked through by a human:** the admin Draw tab itself, since that needs your login. Worth opening `nrgtech.ca/admin/draw` once before the show so you know what you're looking at.

## Decisions behind this
- The flyer lists what's included, with no dollar value.
- Any show attendee may enter, 19+.
- The winner's email is drafted for review, never sent automatically.
- The package name "Agent Essentials" is a rename of Solo Starter for this giveaway; the pricing catalogue itself was not touched.

## Where the code lives
`nrg-ai/src/worker.js`, added by `nrg-ai/scripts/patch_show_draw.py` (re-runnable, idempotent). Deploy only through `nrg-ai/scripts/deploy_worker.sh`. Tables: `draw_entries`, `draw_results`, `draw_winner_emails`, created automatically on first use.
