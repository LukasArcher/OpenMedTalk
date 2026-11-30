CREATE SCHEMA editorial;
CREATE TABLE editorial.contributor (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id text UNIQUE,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user','reviewer','admin')),
  profession text NOT NULL DEFAULT '' CHECK (length(profession) <= 120),
  interface_language text NOT NULL DEFAULT 'da' CHECK (interface_language IN ('da','en')),
  public_credit boolean NOT NULL DEFAULT false,
  display_name text NOT NULL DEFAULT '' CHECK (length(display_name) <= 60),
  languages jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(languages) = 'array' AND jsonb_array_length(languages) <= 45),
  completed boolean NOT NULL DEFAULT false,
  reviewer_requested boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','deleting','deleted')),
  version integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT public_credit OR length(trim(display_name)) > 0),
  CHECK (status = 'active' OR (profession = '' AND display_name = '' AND NOT public_credit AND languages = '[]'::jsonb))
);
CREATE TABLE editorial.reviewer_grant (
  contributor_id uuid NOT NULL REFERENCES editorial.contributor(id),
  language text NOT NULL CHECK (length(language) BETWEEN 2 AND 12),
  granted_by uuid NOT NULL REFERENCES editorial.contributor(id),
  granted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (contributor_id, language)
);
CREATE TABLE editorial.audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid NOT NULL REFERENCES editorial.contributor(id),
  subject_id uuid NOT NULL REFERENCES editorial.contributor(id),
  action text NOT NULL CHECK (action IN ('profile_saved','reviewer_requested','access_changed','account_deletion_requested','account_deleted','admin_bootstrapped')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_subject_idx ON editorial.audit(subject_id, created_at);
REVOKE ALL ON SCHEMA editorial FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA editorial FROM PUBLIC;
