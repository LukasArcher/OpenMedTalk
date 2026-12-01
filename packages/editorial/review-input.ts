export interface ReviewInput {
  requestId: string;
  itemId: string;
  locale: string;
  sourceHash: string;
  expectedHash: string | null;
  sourceLanguage: 'da' | 'en';
  understandsSource: boolean;
  action: 'approve' | 'propose' | 'object' | 'resolve';
  edits?: unknown;
  reason?: string;
  objectionId?: string;
}
export function parseReviewInput(value: unknown): ReviewInput {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('invalid_request');
  const data = value as Record<string, unknown>;
  if (
    Object.keys(data).some(
      (key) =>
        ![
          'requestId',
          'itemId',
          'locale',
          'sourceHash',
          'expectedHash',
          'sourceLanguage',
          'understandsSource',
          'action',
          'edits',
          'reason',
          'objectionId',
        ].includes(key),
    ) ||
    typeof data.requestId !== 'string' ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(data.requestId) ||
    typeof data.itemId !== 'string' ||
    !/^[-a-zA-Z0-9_]{1,100}$/.test(data.itemId) ||
    typeof data.locale !== 'string' ||
    data.locale.length > 12 ||
    typeof data.sourceHash !== 'string' ||
    !/^[a-f0-9]{64}$/.test(data.sourceHash) ||
    (data.expectedHash !== null &&
      (typeof data.expectedHash !== 'string' || !/^[a-f0-9]{64}$/.test(data.expectedHash))) ||
    !['da', 'en'].includes(String(data.sourceLanguage)) ||
    typeof data.understandsSource !== 'boolean' ||
    !['approve', 'propose', 'object', 'resolve'].includes(String(data.action))
  )
    throw Error('invalid_request');
  if (
    ['object', 'resolve'].includes(String(data.action)) &&
    (typeof data.reason !== 'string' || !data.reason.trim() || data.reason.length > 2000)
  )
    throw Error('invalid_request');
  if (
    data.action === 'resolve' &&
    (typeof data.objectionId !== 'string' || !/^[a-f0-9-]{36}$/i.test(data.objectionId))
  )
    throw Error('invalid_request');
  return data as unknown as ReviewInput;
}
