UPDATE areas SET name = 'CS Stuff'
WHERE starter_key = 'cs' AND name = 'CS Prep'
  AND NOT EXISTS (SELECT 1 FROM areas WHERE lower(name) = 'cs stuff');
