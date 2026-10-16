-- His one active listing as shown on his Royal LePage page on 2026-10-07. Saved as a DRAFT:
-- Pouya verifies the facts, adds bedrooms, a description and photos in /admin, then publishes it.
INSERT INTO listings (slug, source, status, deal, address, city, postal, price, baths, type, mls_number, photos, external_url, created_at, updated_at)
SELECT '93-beaver-ridge-ottawa', 'manual', 'draft', 'sale', '93 Beaver Ridge', 'Ottawa', 'K2E 6E5', 965000, 4, 'Single Family', 'X13840248', '[]',
  'https://pouyadavoudi.royallepage.ca/property/547-X13840248K2E6E5-93-beaver-ridge-ottawa-ON-K2E6E5', '2026-10-07T00:00:00.000Z', '2026-10-07T00:00:00.000Z'
WHERE NOT EXISTS (SELECT 1 FROM listings WHERE slug = '93-beaver-ridge-ottawa');
