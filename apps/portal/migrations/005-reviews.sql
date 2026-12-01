ALTER TABLE editorial.translation_revision DROP CONSTRAINT translation_revision_origin_check;
ALTER TABLE editorial.translation_revision ADD CONSTRAINT translation_revision_origin_check CHECK(origin IN ('source_draft','ai_generated','human'));
ALTER TABLE editorial.translation_revision ADD COLUMN author_id uuid REFERENCES editorial.contributor(id),
  ADD COLUMN parent_hash text REFERENCES editorial.translation_revision(hash),
  ADD COLUMN approval_path text NOT NULL DEFAULT 'community_or_reviewer' CHECK(approval_path IN ('community_or_reviewer','reviewer')),
  ADD COLUMN created_at timestamptz NOT NULL DEFAULT now(),
  ADD CONSTRAINT human_revision_author CHECK((origin='human')=(author_id IS NOT NULL)),
  ADD CONSTRAINT revision_scope_unique UNIQUE(hash,source_hash,locale);
CREATE TABLE editorial.review_state (
  source_hash text NOT NULL REFERENCES editorial.source_revision(hash),
  locale text NOT NULL,
  candidate_hash text,
  approved_hash text,
  PRIMARY KEY(source_hash,locale),
  FOREIGN KEY(candidate_hash,source_hash,locale) REFERENCES editorial.translation_revision(hash,source_hash,locale),
  FOREIGN KEY(approved_hash,source_hash,locale) REFERENCES editorial.translation_revision(hash,source_hash,locale)
);
CREATE TABLE editorial.review_vote (
  revision_hash text NOT NULL REFERENCES editorial.translation_revision(hash),
  contributor_id uuid NOT NULL REFERENCES editorial.contributor(id),
  eligibility jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(revision_hash,contributor_id)
);
CREATE TABLE editorial.review_approval (
  revision_hash text PRIMARY KEY REFERENCES editorial.translation_revision(hash),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE editorial.review_objection (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_hash text NOT NULL REFERENCES editorial.source_revision(hash),
  locale text NOT NULL,
  revision_hash text NOT NULL REFERENCES editorial.translation_revision(hash),
  contributor_id uuid NOT NULL REFERENCES editorial.contributor(id),
  reason text NOT NULL CHECK(length(reason) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_by uuid REFERENCES editorial.contributor(id),
  resolution text,
  resolved_at timestamptz,
  CHECK((resolved_by IS NULL AND resolution IS NULL AND resolved_at IS NULL) OR
    (resolved_by IS NOT NULL AND length(resolution) BETWEEN 1 AND 2000 AND resolved_at IS NOT NULL))
);
CREATE INDEX unresolved_objection_task ON editorial.review_objection(source_hash,locale) WHERE resolved_at IS NULL;
CREATE TABLE editorial.review_receipt (
  contributor_id uuid NOT NULL REFERENCES editorial.contributor(id),
  request_id uuid NOT NULL,
  body_hash text NOT NULL,
  result jsonb NOT NULL,
  PRIMARY KEY(contributor_id,request_id)
);
ALTER TABLE editorial.audit DROP CONSTRAINT audit_action_check;
ALTER TABLE editorial.audit ADD CONSTRAINT audit_action_check CHECK(action IN
  ('profile_saved','reviewer_requested','access_changed','account_deletion_requested','account_deleted','admin_bootstrapped',
   'review_voted','translation_proposed','review_objected','objection_resolved','translation_approved'));
ALTER TABLE editorial.request_limit DROP CONSTRAINT request_limit_action_check;
ALTER TABLE editorial.request_limit ADD CONSTRAINT request_limit_action_check CHECK(action IN ('profile','access','request','delete','review'));
REVOKE ALL ON editorial.review_state,editorial.review_vote,editorial.review_approval,editorial.review_objection,editorial.review_receipt FROM PUBLIC,openmedtalk_app;
GRANT SELECT,INSERT ON editorial.review_vote,editorial.review_approval,editorial.review_receipt TO openmedtalk_app;
GRANT SELECT,INSERT,UPDATE ON editorial.review_state,editorial.review_objection TO openmedtalk_app;
GRANT INSERT ON editorial.translation_revision TO openmedtalk_app;
