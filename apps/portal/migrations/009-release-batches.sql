CREATE TABLE editorial.app_approval (
  revision_hash text PRIMARY KEY REFERENCES editorial.translation_revision(hash),
  approved_by uuid NOT NULL REFERENCES editorial.contributor(id),
  approved_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);
CREATE TABLE editorial.release_receipt (
  contributor_id uuid NOT NULL REFERENCES editorial.contributor(id),
  request_id uuid NOT NULL,
  body_hash text NOT NULL,
  PRIMARY KEY(contributor_id,request_id)
);
CREATE TABLE editorial.export_batch (
  id uuid PRIMARY KEY,
  actor_id uuid NOT NULL REFERENCES editorial.contributor(id),
  request_id uuid NOT NULL,
  digest text NOT NULL CHECK(digest ~ '^[a-f0-9]{64}$'),
  manifest jsonb NOT NULL,
  status text NOT NULL DEFAULT 'prepared' CHECK(status IN ('prepared','open','closed','merged','blocked','failed')),
  pull_request jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(actor_id,request_id)
);
ALTER TABLE editorial.audit DROP CONSTRAINT audit_action_check;
ALTER TABLE editorial.audit ADD CONSTRAINT audit_action_check CHECK(action IN
  ('profile_saved','reviewer_requested','access_changed','account_deletion_requested','account_deleted','admin_bootstrapped',
   'review_voted','translation_proposed','review_objected','objection_resolved','translation_approved','credit_featured',
   'app_approved','app_approval_revoked','export_prepared','export_published','export_blocked','export_synced'));
REVOKE ALL ON editorial.app_approval,editorial.release_receipt,editorial.export_batch FROM PUBLIC,openmedtalk_app;
GRANT SELECT,INSERT,UPDATE ON editorial.app_approval,editorial.export_batch TO openmedtalk_app;
GRANT SELECT,INSERT ON editorial.release_receipt TO openmedtalk_app;
