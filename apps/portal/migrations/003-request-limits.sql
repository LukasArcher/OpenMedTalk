CREATE TABLE editorial.request_limit (
  contributor_id uuid NOT NULL REFERENCES editorial.contributor(id),
  action text NOT NULL CHECK (action IN ('profile','access','request','delete')),
  window_started timestamptz NOT NULL DEFAULT now(),
  used integer NOT NULL DEFAULT 1 CHECK (used > 0),
  PRIMARY KEY (contributor_id,action)
);
REVOKE ALL ON editorial.request_limit FROM PUBLIC;
