import type { TranslationPayload } from './catalog-types';
export interface PublicTranslation {
  itemId: string;
  locale: string;
  sourceHash: string;
  revisionHash: string;
  sourceVersion: number;
  origin: 'human' | 'ai_generated' | 'source_draft';
  payload: TranslationPayload;
}
export interface PublicBatch {
  format: 'openmedtalk.editorial-batch.v1';
  id: string;
  entries: PublicTranslation[];
}
export interface PublishedPullRequest {
  number: number;
  url: string;
  headSha: string;
  baseSha: string;
  state: 'open' | 'closed' | 'merged';
  manifestDigest: string;
}
export type PublishBatch = (
  batch: PublicBatch,
  digest: string,
) => Promise<PublishedPullRequest>;
