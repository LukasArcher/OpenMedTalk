import type { Query } from './profile-store';
import { effectiveRevisionJoin, taskHasObjection, type ReviewQueue } from './review-selection';

export class ReviewerBoard {
  constructor(private readonly query: Query) {}

  list(authId: string, language: string, queue: ReviewQueue, after = '') {
    return this.query(
      `SELECT e.item_id,e.locale,e.source_hash,t.hash AS revision_hash,
        s.payload->'item'->'source' AS source,t.payload->>'text' AS translation,
        t.author_id=a.id AS own
      FROM editorial.contributor a
      CROSS JOIN editorial.catalog_head h JOIN editorial.catalog_entry e ON e.import_id=h.import_id
      JOIN editorial.source_revision s ON s.hash=e.source_hash
      ${effectiveRevisionJoin}
      WHERE a.auth_user_id=$1 AND a.status='active' AND (a.completed OR a.role='admin')
        AND (a.role='admin' OR (a.role='reviewer' AND EXISTS(SELECT 1 FROM editorial.reviewer_grant g WHERE g.contributor_id=a.id AND g.language=$2)))
        AND e.locale=$2 AND e.item_id>$3
        AND (($4='proposals' AND t.origin='human' AND approved.revision_hash IS NULL AND NOT ${taskHasObjection})
          OR ($4='objections' AND ${taskHasObjection})
          OR ($4='control' AND approved.revision_hash IS NOT NULL AND NOT ${taskHasObjection}))
      ORDER BY e.item_id LIMIT 31`,
      [authId, language, after, queue],
    );
  }

  history(authId: string, language: string, itemId: string) {
    return this.query(
      `WITH authorized AS (SELECT 1 FROM editorial.contributor a WHERE a.auth_user_id=$1 AND a.status='active'
          AND (a.completed OR a.role='admin') AND (a.role='admin' OR (a.role='reviewer' AND EXISTS(
            SELECT 1 FROM editorial.reviewer_grant g WHERE g.contributor_id=a.id AND g.language=$2)))),
      selected AS (SELECT t.hash,t.parent_hash FROM editorial.catalog_head h
        JOIN editorial.catalog_entry e ON e.import_id=h.import_id ${effectiveRevisionJoin}
        WHERE e.item_id=$3 AND e.locale=$2 AND EXISTS(SELECT 1 FROM authorized)),
      history AS (SELECT s.hash AS source_hash,t.hash,t.parent_hash,t.origin,
        COALESCE(t.created_at,first_import.created_at) AS created_at,t.payload,s.payload AS source,
        approved.revision_hash IS NOT NULL AS approved
      FROM editorial.source_revision s LEFT JOIN editorial.translation_revision t ON t.source_hash=s.hash AND t.locale=$2
      LEFT JOIN editorial.review_approval approved ON approved.revision_hash=t.hash
      LEFT JOIN LATERAL(SELECT min(i.imported_at) AS created_at FROM editorial.catalog_entry e
        JOIN editorial.catalog_import i ON i.id=e.import_id WHERE e.source_hash=s.hash AND e.locale=$2) first_import ON true
      WHERE s.item_id=$3 AND (t.hash IS NOT NULL OR first_import.created_at IS NOT NULL)
        AND EXISTS(SELECT 1 FROM authorized)),
      recent AS (SELECT * FROM history ORDER BY created_at DESC,source_hash,hash LIMIT 20)
      SELECT * FROM (SELECT * FROM recent UNION SELECT * FROM history
        WHERE hash IN (SELECT hash FROM selected UNION SELECT parent_hash FROM selected)) visible
      ORDER BY created_at DESC,source_hash,hash`,
      [authId, language, itemId],
    );
  }
}
