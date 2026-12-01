import type { Query } from './profile-store';
import { effectiveRevisionJoin, type ReviewQueue } from './review-selection';
export async function nextReview(
  query: Query,
  authId: string,
  locale: string,
  after: string,
  item = '',
  queue?: ReviewQueue,
  kind: 'question' | 'answers' = 'question',
) {
  const rows = await query(
    `WITH actor AS (
    SELECT * FROM editorial.contributor WHERE auth_user_id=$1 AND status='active' AND (completed OR role='admin')
  ), eligible AS (
    SELECT a.*,a.role='admin' OR (a.role='reviewer' AND EXISTS(SELECT 1 FROM editorial.reviewer_grant g WHERE g.contributor_id=a.id AND g.language=$2)) AS direct
    FROM actor a WHERE a.role='admin' OR EXISTS(SELECT 1 FROM jsonb_array_elements(a.languages) l WHERE l->>'language'=$2)
      OR EXISTS(SELECT 1 FROM editorial.reviewer_grant g WHERE g.contributor_id=a.id AND g.language=$2)
  ) SELECT e.item_id,e.locale,e.source_hash,t.hash AS revision_hash,s.payload AS source,t.payload AS translation,
    t.approval_path,a.direct,
    approved.revision_hash IS NOT NULL AS is_approved,
    approved.revision_hash IS NULL AND (t.author_id IS NULL OR t.author_id<>a.id) AND
      (a.direct OR EXISTS(SELECT 1 FROM jsonb_array_elements(a.languages) l WHERE l->>'language'=$2 AND l->>'proficiency' IN ('native','fluent','C1','C2'))) AS can_approve,
    COALESCE(o.objections,'[]'::jsonb) AS objections
  FROM editorial.catalog_entry e JOIN editorial.catalog_head h ON h.import_id=e.import_id CROSS JOIN eligible a
  JOIN editorial.source_revision s ON s.hash=e.source_hash
  ${effectiveRevisionJoin}
  LEFT JOIN LATERAL(SELECT jsonb_agg(jsonb_build_object('id',issue.id,'reason',issue.reason,
      'canResolve',issue.contributor_id<>a.id AND (affected.author_id IS NULL OR affected.author_id<>a.id) AND (t.author_id IS NULL OR t.author_id<>a.id),
      'source',original.payload,'translation',affected.payload,'sameRevision',issue.revision_hash=t.hash)) AS objections
    FROM editorial.review_objection issue JOIN editorial.source_revision original ON original.hash=issue.source_hash
    JOIN editorial.translation_revision affected ON affected.hash=issue.revision_hash
    WHERE original.item_id=e.item_id AND issue.locale=e.locale AND issue.resolved_at IS NULL) o ON true
  WHERE e.locale=$2 AND (($4='' AND e.item_id>$3) OR e.item_id=$4)
    AND ($4<>'' OR COALESCE(s.payload->>'kind','question')=$6)
    AND ($5='' OR a.direct)
    AND ($5='' OR ($5='proposals' AND t.origin='human' AND approved.revision_hash IS NULL AND o.objections IS NULL)
      OR ($5='objections' AND o.objections IS NOT NULL)
      OR ($5='control' AND approved.revision_hash IS NOT NULL AND o.objections IS NULL))
    AND ($4<>'' OR t.author_id IS NULL OR t.author_id<>a.id OR $5='control')
    AND ($4<>'' OR approved.revision_hash IS NULL OR o.objections IS NOT NULL OR $5='control')
    AND ($4<>'' OR o.objections IS NULL OR a.direct)
    AND ($4<>'' OR $5='control' OR o.objections IS NOT NULL OR NOT EXISTS(SELECT 1 FROM editorial.review_vote v WHERE v.revision_hash=t.hash AND v.contributor_id=a.id))
  ORDER BY e.item_id LIMIT 1`,
    [authId, locale, after, item, queue ?? '', kind],
  );
  return rows[0] ?? null;
}
