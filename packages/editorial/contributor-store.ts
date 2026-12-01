import type { Query } from './profile-store';

const accepted = `SELECT count(*)::int FROM editorial.translation_revision t
  JOIN editorial.review_approval approved ON approved.revision_hash=t.hash
  JOIN editorial.source_revision source ON source.hash=t.source_hash
  WHERE t.author_id=c.id AND NOT EXISTS(SELECT 1 FROM editorial.review_objection o
    JOIN editorial.source_revision affected ON affected.hash=o.source_hash
    WHERE affected.item_id=source.item_id AND o.locale=t.locale AND o.resolved_at IS NULL)`;
const creditEligible = `c.status='active' AND c.public_credit AND c.display_name<>''
  AND c.role IN ('reviewer','admin') AND EXISTS(SELECT 1 FROM editorial.reviewer_grant g WHERE g.contributor_id=c.id)
  AND (${accepted})>0`;

export class ContributorStore {
  constructor(private readonly query: Query) {}
  ranking(authId: string) {
    return this.query(
      `SELECT c.id,c.display_name,c.profession,c.role,c.public_credit,c.featured,c.version,
        EXISTS(SELECT 1 FROM editorial.reviewer_grant g WHERE g.contributor_id=c.id) AS has_grants,
        (${accepted}) AS accepted,
        (SELECT count(*)::int FROM editorial.review_vote v WHERE v.contributor_id=c.id) AS reviews
      FROM editorial.contributor c WHERE c.status='active' AND EXISTS(
        SELECT 1 FROM editorial.contributor a WHERE a.auth_user_id=$1 AND a.status='active' AND a.role='admin')
      ORDER BY accepted DESC,reviews DESC,c.created_at,c.id LIMIT 100`,
      [authId],
    );
  }
  publicCredits() {
    return this.query(
      `SELECT c.display_name,ARRAY(SELECT g.language FROM editorial.reviewer_grant g WHERE g.contributor_id=c.id ORDER BY g.language) AS languages
      FROM editorial.contributor c WHERE c.featured AND ${creditEligible}
      ORDER BY lower(c.display_name),c.id LIMIT 100`,
    );
  }
  async feature(authId: string, subjectId: string, featured: boolean, version: number) {
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(subjectId) ||
      typeof featured !== 'boolean' ||
      !Number.isSafeInteger(version) ||
      version < 0
    )
      throw Error('invalid_request');
    const rows = await this.query(
      `WITH actor AS (SELECT id FROM editorial.contributor WHERE auth_user_id=$1 AND status='active' AND role='admin'),
      changed AS (UPDATE editorial.contributor c SET featured=$3,version=version+1,updated_at=now()
        FROM actor a WHERE c.id=$2::uuid AND c.status='active' AND c.version=$4
          AND (NOT $3 OR (${creditEligible})) RETURNING c.id,a.id AS actor_id),
      logged AS (INSERT INTO editorial.audit(actor_id,subject_id,action,details)
        SELECT actor_id,id,'credit_featured',jsonb_build_object('featured',$3::boolean) FROM changed)
      SELECT id FROM changed`,
      [authId, subjectId, featured, version],
    );
    if (!rows.length) throw Error('profile_conflict');
  }
}
