const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isBatchId = (value: unknown): value is string =>
  typeof value === 'string' && uuid.test(value);
export const isRevisionHash = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
export function releaseInput(value: unknown, keys: string[]) {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw Error('invalid_request');
  const input = value as Record<string, unknown>;
  if (Object.keys(input).some((key) => !keys.includes(key)) || !isBatchId(input.requestId))
    throw Error('invalid_request');
  return input;
}
