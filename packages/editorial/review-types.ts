import type { ReviewSource } from './review-content';
import type { TranslationPayload } from './catalog-types';
export interface ReviewTask {
  item_id: string;
  locale: string;
  source_hash: string;
  revision_hash: string | null;
  source: ReviewSource;
  translation: TranslationPayload | null;
  direct: boolean;
  can_approve: boolean;
  is_approved: boolean;
  objections: {
    id: string;
    reason: string;
    canResolve: boolean;
    source: ReviewSource;
    translation: TranslationPayload;
    sameRevision: boolean;
  }[];
}
