import type { Query } from './profile-store';
import { languageOptions } from './profile';
export class CatalogStore {
  constructor(private readonly query: Query) {}
  async coverage(authId: string) {
    return this.query(
      `WITH actor AS (
      SELECT id,role,languages FROM editorial.contributor WHERE auth_user_id=$1 AND status='active' AND (completed OR role='admin')
    ), languages AS (
      SELECT value->>'language' AS locale FROM actor,jsonb_array_elements(languages)
      UNION SELECT language FROM editorial.reviewer_grant g JOIN actor a ON a.id=g.contributor_id
      UNION SELECT value AS locale FROM actor,jsonb_array_elements_text($2::jsonb) WHERE role='admin'
    ), totals AS (
      SELECT count(DISTINCT e.item_id)::int AS total FROM editorial.catalog_entry e JOIN editorial.catalog_head h ON h.import_id=e.import_id
    ) SELECT l.locale,count(effective.hash)::int AS available,t.total-count(effective.hash)::int AS missing,
      count(approved.revision_hash) FILTER(WHERE NOT EXISTS(SELECT 1 FROM editorial.review_objection o JOIN editorial.source_revision original ON original.hash=o.source_hash WHERE original.item_id=e.item_id AND o.locale=e.locale AND o.resolved_at IS NULL))::int AS approved
      FROM languages l CROSS JOIN totals t LEFT JOIN editorial.catalog_head h ON true
      LEFT JOIN editorial.catalog_entry e ON e.import_id=h.import_id AND e.locale=l.locale
      LEFT JOIN editorial.review_state rs ON rs.source_hash=e.source_hash AND rs.locale=e.locale
      LEFT JOIN editorial.translation_revision previous ON previous.hash=rs.candidate_hash
      LEFT JOIN editorial.translation_revision effective ON effective.hash=COALESCE(CASE WHEN previous.origin='human' OR rs.approved_hash IS NOT NULL THEN rs.candidate_hash END,e.translation_hash)
      LEFT JOIN editorial.review_approval approved ON approved.revision_hash=effective.hash
      GROUP BY l.locale,t.total ORDER BY l.locale`,
      [authId, JSON.stringify(languageOptions.map((l) => l.id))],
    );
  }
  async page(authId: string, locale: string, after: string) {
    return this.query(
      `SELECT e.item_id,e.source_hash,t.hash AS translation_hash,s.payload AS source,t.payload AS translation,t.origin
      FROM editorial.catalog_entry e JOIN editorial.catalog_head h ON h.import_id=e.import_id
      JOIN editorial.source_revision s ON s.hash=e.source_hash
      LEFT JOIN editorial.review_state rs ON rs.source_hash=e.source_hash AND rs.locale=e.locale
      LEFT JOIN editorial.translation_revision previous ON previous.hash=rs.candidate_hash
      LEFT JOIN editorial.translation_revision t ON t.hash=COALESCE(CASE WHEN previous.origin='human' OR rs.approved_hash IS NOT NULL THEN rs.candidate_hash END,e.translation_hash)
      WHERE e.locale=$2 AND e.item_id>$3 AND EXISTS (
        SELECT 1 FROM editorial.contributor c WHERE c.auth_user_id=$1 AND c.status='active' AND (c.completed OR c.role='admin') AND
        (c.role='admin' OR EXISTS(SELECT 1 FROM jsonb_array_elements(c.languages) l WHERE l->>'language'=$2)
        OR EXISTS(SELECT 1 FROM editorial.reviewer_grant g WHERE g.contributor_id=c.id AND g.language=$2)))
      ORDER BY e.item_id LIMIT 21`,
      [authId, locale, after],
    );
  }
  async contributions(authId: string) {
    return (
      (
        await this.query(
          `SELECT
      (SELECT count(*)::int FROM editorial.review_vote v WHERE v.contributor_id=c.id) AS reviews,
      (SELECT count(*)::int FROM editorial.translation_revision t WHERE t.author_id=c.id) AS proposals
      FROM editorial.contributor c WHERE c.auth_user_id=$1 AND c.status='active'`,
          [authId],
        )
      )[0] ?? { reviews: 0, proposals: 0 }
    );
  }
}
