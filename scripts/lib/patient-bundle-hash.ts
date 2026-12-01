import { createHash } from 'node:crypto';
import overrides from '../../packages/translations/data/editorial-overrides.v1.json';
export function patientContentHash(
  bundle: object,
  ui: object,
  editorial: object = overrides,
): string {
  const content = { ...bundle } as Record<string, unknown>;
  delete content.contentHash;
  return createHash('sha256')
    .update(
      JSON.stringify({
        patient: content,
        ui,
        ...(Object.keys((editorial as { items: object }).items).length ? { editorial } : {}),
      }),
    )
    .digest('hex');
}
