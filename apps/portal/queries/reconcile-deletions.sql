WITH changed AS (
  UPDATE editorial.contributor c SET auth_user_id=NULL,status='deleted',role='user',updated_at=now()
  WHERE c.status='deleting' AND NOT EXISTS (SELECT 1 FROM neon_auth."user" u WHERE u.id::text=c.auth_user_id)
  RETURNING c.id
), logged AS (
  INSERT INTO editorial.audit(actor_id,subject_id,action) SELECT id,id,'account_deleted' FROM changed
)
SELECT count(*) AS reconciled FROM changed;
