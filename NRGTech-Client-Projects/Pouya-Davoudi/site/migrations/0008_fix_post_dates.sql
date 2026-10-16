-- The third launch post was seeded with a date in the future (2026-10-19). Bring the three
-- seeded posts to dates before delivery. Only touches posts still carrying their seed dates.
UPDATE posts SET published_at='2026-10-06T12:00:00.000Z' WHERE slug='first-home-ottawa-costs-beyond-down-payment' AND published_at='2026-10-05T12:00:00.000Z';
UPDATE posts SET published_at='2026-10-08T12:00:00.000Z' WHERE slug='westboro-hintonburg-carlingwood-west-end-guide' AND published_at='2026-10-12T12:00:00.000Z';
UPDATE posts SET published_at='2026-10-12T12:00:00.000Z' WHERE slug='preparing-to-sell-ottawa-home-30-days' AND published_at='2026-10-19T12:00:00.000Z';
