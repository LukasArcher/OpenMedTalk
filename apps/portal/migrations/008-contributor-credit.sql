ALTER TABLE editorial.contributor ADD COLUMN featured boolean NOT NULL DEFAULT false;
ALTER TABLE editorial.audit DROP CONSTRAINT audit_action_check;
ALTER TABLE editorial.audit ADD CONSTRAINT audit_action_check CHECK(action IN
  ('profile_saved','reviewer_requested','access_changed','account_deletion_requested','account_deleted','admin_bootstrapped',
   'review_voted','translation_proposed','review_objected','objection_resolved','translation_approved','credit_featured'));
