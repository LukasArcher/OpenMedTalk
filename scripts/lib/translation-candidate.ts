export interface CandidateExpectation {
  packageId: string;
  batchId: string;
  sourceHash: string;
  batchSourceHash: string;
  targetLocale: string;
  entryIds: string[];
}

export function candidateTranslations(
  value: unknown,
  expected: CandidateExpectation,
): Record<string, string> {
  const batch = object(value);
  for (const key of [
    'packageId',
    'batchId',
    'sourceHash',
    'batchSourceHash',
    'targetLocale',
  ] as const)
    if (batch[key] !== expected[key]) throw Error(`Candidate ${key} mismatch`);
  const provenance = object(batch.provenance);
  if (
    batch.status !== 'ai_generated' ||
    provenance.humanReviewed !== false ||
    provenance.clinicalValidation !== false
  )
    throw Error('Invalid candidate review status');
  const translations = object(batch.translations);
  if (Object.keys(translations).length !== expected.entryIds.length)
    throw Error('Candidate entry coverage mismatch');
  const result: Record<string, string> = {};
  for (const id of expected.entryIds) {
    const text = translations[id];
    if (
      !Object.hasOwn(translations, id) ||
      typeof text !== 'string' ||
      !text.trim() ||
      text.includes('\uFFFD')
    )
      throw Error(`Missing or corrupt translation: ${id}`);
    result[id] = text;
  }
  if (
    !Array.isArray(batch.issues) ||
    batch.issues.some(
      (issue: unknown) => !expected.entryIds.includes(String(object(issue).entryId)),
    )
  )
    throw Error('Invalid candidate issue reference');
  return result;
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw Error('Expected candidate object');
  return value as Record<string, unknown>;
}
