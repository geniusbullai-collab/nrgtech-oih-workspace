# Synthetic ShowingTime fixtures (2026-11-24)

Invented emails for `scripts/test_showings_local.mjs`. No real ShowingTime sample exists yet; the HTML follows the one real
"Showing Confirmed" structure in research §1 (`_team/reports/2026-11-23-seller-automations-research.md`). Every name, phone and
address is invented; email addresses are `@nrgtech.ca` or `example.invalid`.

Each `NN-case.json` holds the Graph message fields (`id`, `from`, `subject`, `receivedDateTime`), the HTML file it serves, whether
the sender gate must accept it, `model_output` (what the mocked Haiku returns, sometimes deliberately wrong) and `expected` (the
verified extraction plus outcome fields such as `feedback_due_at`). `07` reuses `05`'s HTML and Graph id (duplicate delivery).

When real samples arrive (read in place, never forwarded), redact them into `real-NN` files here with the same shape, fill
`AG_SHOW_SUBJECTS` in `src/b0_showings.js`, and re-run the harness.
