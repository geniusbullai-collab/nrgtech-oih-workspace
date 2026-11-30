# Showings shadow log (read-only)

What NRG Agent's seller automations (`src/b0_showings.js`) logged in shadow mode: the ShowingTime emails it read and the showings it parsed. The script only runs single `SELECT` statements against live D1 (it refuses to start otherwise), never prints the API token, and leaves out the deploy gate's journey-test account (it shows only that account's row counts).

## How to run

1. `zsh nrg-ai/scripts/showings_shadow_log.sh` prints the summary, the last 20 emails and anything that needs a look. Add `-n 50` for more rows or `--days 7` for a shorter summary window.
2. Agent and seller names, emails and phones are masked (`J*** S***`, `j***@remax.ca`, `***-***-**42`). `--unmask` shows them in full; that flag is for Roozbeh only, so don't paste its output anywhere.
3. `--sqlite file.db` runs the same report against a local SQLite copy for offline testing (it opens the file read-only).

## What each line means

| Line | Meaning |
|---|---|
| Tables | Whether each of the six module tables exists in live D1. The module creates them the first time it runs. |
| Shadow flag per tenant | One row per tenant in `ag_showing_tenants`. If a tenant has no row, shadow mode is ON by default. "extra senders" counts the relay addresses that are accepted alongside ShowingTime's own. |
| (a) emails by status / event | `new` = received, not read yet; `parsed` = read and matched to a showing; `unmatched` = read, but no showing of yours matches it; `review` = read, but the address or time is missing or ambiguous, so it waits for a person; `pending` / `retrying` = waiting to retry (model, Graph or budget); `failed` = gave up after 3 tries. Event = what the model says the email is: requested, confirmed, cancelled, rescheduled, feedback_received, feedback_prompt or other. |
| (a) showings | Rows in `ag_showings`. In shadow mode a ShowingTime showing should show `feedback shadow`, which means it would have drafted a feedback note but did not. |
| received | When Outlook received the email, in Toronto time. |
| from | The sender address. It should be a showingtime.com or .net address. Any other sender is a relay from the tenant's own list and is masked. |
| subject | The subject line. Any names, emails or phones in it are masked. |
| status / verified / tries | The row status (see above). "verified" means each extracted field was checked against the email's own text. "tries" counts the model reads. |
| address, MLS(R), appointment ref, role | The address, MLS® number and ShowingTime appointment number found in the email. "role" says whether the user is the listing agent or the showing agent. |
| start/end as printed | The showing time exactly as printed in the email (Toronto local time). A field that the module could not confirm in the text is shown as `-`. |
| agent / email found / phone found / brokerage | The showing agent's details. "email found: no" means no usable email was printed for that agent, so no feedback note could go to them. |
| -> showing #N | The showing row this email created or updated: its status, start and end time (from UTC, shown in Toronto time) and its feedback state. |
| note / problems | Why the row is in review, failed or unmatched, and any field the checker dropped. |
| (c) | Everything in review, failed, unmatched or waiting to retry, plus any showings with a failed feedback note or reminder and any seller reports that failed, each with its reason. |

## What to check when the first real emails arrive

- Did it recognise the email? It should appear in (b) with the right event: a confirmation shows as `confirmed`, a cancellation as `cancelled`. Marketing or other mail from ShowingTime should be `other`, not a showing.
- Did it get the right address and MLS® number? Compare with the email in Outlook.
- Is the time right? "start/end as printed" should match the email to the minute, and the time on the showing row should be the same in Toronto time (watch for an hour off around a daylight-saving change).
- Did it find the agent's email? "email found: yes" should be the showing agent's own address, never yours, the seller's or a ShowingTime address. If the email shows the agent's address and we said "no", that is a miss.
- Is the brokerage right, and the name in the right person's slot (agent, not seller)?
- Anything in review? Read the reason. A real email that we could not read is a parser fix. An email that is not a showing is fine.
- Shadow held: every ShowingTime showing should say `feedback shadow`, and nothing should have been drafted or sent.
- Duplicates: one email gives one row. A confirmation that follows a request should update the same showing, not add a second one.
