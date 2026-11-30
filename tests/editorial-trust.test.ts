import { it, expect } from 'vitest';
import { verifyLiveOverrides } from '../scripts/lib/editorial-trust';
import type { EditorialOverrides } from '../packages/translations/editorial';
const data = {
  format: 'openmedtalk.editorial-overrides.v1',
  sourceCatalogHash: 'a'.repeat(64),
  items: {
    synthetic_001: {
      ar: { batchId: '11111111-1111-4111-8111-111111111111', batchDigest: 'b'.repeat(64) },
    },
  },
} as unknown as EditorialOverrides;
it('requires live approval from the owned portal even when local artifacts agree', async () => {
  await expect(
    verifyLiveOverrides(data, async () => new Response('', { status: 404 })),
  ).rejects.toThrow('Live app approval unavailable');
  await expect(
    verifyLiveOverrides(data, async () =>
      Response.json({ digest: 'b'.repeat(64), eligible: false, pullRequestState: 'merged' }),
    ),
  ).rejects.toThrow();
  await expect(
    verifyLiveOverrides(data, async () =>
      Response.json({ digest: 'b'.repeat(64), eligible: true, pullRequestState: 'open' }),
    ),
  ).rejects.toThrow();
  await expect(
    verifyLiveOverrides(data, async () =>
      Response.json({ digest: 'b'.repeat(64), eligible: true, pullRequestState: 'merged' }),
    ),
  ).resolves.toBeUndefined();
  await expect(verifyLiveOverrides(data, fetch, 'https://other.example')).rejects.toThrow(
    'Untrusted',
  );
});
