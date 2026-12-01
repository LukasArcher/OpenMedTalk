export interface TranslationPayload {
  text: string;
  response: unknown;
  nonanswers: unknown;
}
export interface SourceRevision {
  hash: string;
  itemId: string;
  payload: Record<string, unknown>;
}
export interface TranslationRevision {
  hash: string;
  sourceHash: string;
  itemId: string;
  locale: string;
  origin: 'source_draft' | 'ai_generated';
  payload: TranslationPayload;
}
export interface EditorialImport {
  id: string;
  sourceHash: string;
  contentHash: string;
  sources: SourceRevision[];
  translations: TranslationRevision[];
  locales: string[];
}
