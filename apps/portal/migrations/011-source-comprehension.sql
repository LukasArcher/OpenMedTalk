ALTER TABLE editorial.contributor ADD COLUMN understood_sources text[] NOT NULL DEFAULT '{}'
  CHECK (understood_sources <@ ARRAY['da','en']::text[] AND cardinality(understood_sources)<=2);
