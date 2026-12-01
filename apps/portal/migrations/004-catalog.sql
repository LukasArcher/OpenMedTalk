CREATE TABLE editorial.catalog_import (
  id text PRIMARY KEY CHECK (id ~ '^[a-f0-9]{64}$'),
  source_hash text NOT NULL,
  content_hash text NOT NULL,
  provenance jsonb NOT NULL,
  imported_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE editorial.source_revision (
  hash text PRIMARY KEY CHECK (hash ~ '^[a-f0-9]{64}$'),
  item_id text NOT NULL,
  payload jsonb NOT NULL
);
CREATE TABLE editorial.translation_revision (
  hash text PRIMARY KEY CHECK (hash ~ '^[a-f0-9]{64}$'),
  source_hash text NOT NULL REFERENCES editorial.source_revision(hash),
  locale text NOT NULL,
  origin text NOT NULL CHECK (origin IN ('source_draft','ai_generated')),
  payload jsonb NOT NULL
);
CREATE TABLE editorial.catalog_entry (
  import_id text NOT NULL REFERENCES editorial.catalog_import(id),
  item_id text NOT NULL,
  source_hash text NOT NULL REFERENCES editorial.source_revision(hash),
  locale text NOT NULL,
  translation_hash text REFERENCES editorial.translation_revision(hash),
  PRIMARY KEY(import_id,item_id,locale)
);
CREATE TABLE editorial.catalog_head (
  singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
  import_id text NOT NULL REFERENCES editorial.catalog_import(id)
);
REVOKE ALL ON editorial.catalog_import,editorial.source_revision,editorial.translation_revision,editorial.catalog_entry,editorial.catalog_head FROM PUBLIC;
REVOKE ALL ON editorial.catalog_import,editorial.source_revision,editorial.translation_revision,editorial.catalog_entry,editorial.catalog_head FROM openmedtalk_app;
GRANT SELECT ON editorial.catalog_import,editorial.source_revision,editorial.translation_revision,editorial.catalog_entry,editorial.catalog_head TO openmedtalk_app;
