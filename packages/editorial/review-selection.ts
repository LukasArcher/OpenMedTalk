// Keep imported AI candidates from replacing human work or an approved exact version.
export const effectiveRevisionJoin = `
  LEFT JOIN editorial.review_state rs ON rs.source_hash=e.source_hash AND rs.locale=e.locale
  LEFT JOIN editorial.translation_revision previous ON previous.hash=rs.candidate_hash
  LEFT JOIN editorial.translation_revision t ON t.hash=COALESCE(CASE WHEN previous.origin='human' OR rs.approved_hash IS NOT NULL THEN rs.candidate_hash END,e.translation_hash)
  LEFT JOIN editorial.review_approval approved ON approved.revision_hash=t.hash`;

export const reviewQueues = ['proposals', 'objections', 'control'] as const;
export type ReviewQueue = (typeof reviewQueues)[number];
export function isReviewQueue(value: unknown): value is ReviewQueue {
  return reviewQueues.some((queue) => queue === value);
}

export const taskHasObjection = `EXISTS(SELECT 1 FROM editorial.review_objection issue
  JOIN editorial.source_revision original ON original.hash=issue.source_hash
  WHERE original.item_id=e.item_id AND issue.locale=e.locale AND issue.resolved_at IS NULL)`;
