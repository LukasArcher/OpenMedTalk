import { it, expect } from 'vitest';
import { applyBatch, emptyOverrides } from '../scripts/lib/editorial-apply';
import { mergeLocalizedLabels } from '../packages/translations/editorial';
import { revisionHash } from '../packages/editorial/revision-hash';
import {
  rebindOverrides,
  canonicalPublicBatch,
  parsePublicBatch,
  validateActiveOverrides,
} from '../scripts/lib/editorial-manifest';
const source = {
  items: [
    {
      id: 'synthetic_001',
      sourceVersion: 1,
      responseType: 'bool',
      source: { en: { text: 'Synthetic source' }, da: { text: 'Syntetisk kilde' } },
    },
  ],
  responseTypes: {
    bool: {
      kind: 'single_choice',
      recordsAnswer: true,
      options: [{ id: 'yes', label: { en: 'Synthetic yes', da: 'Syntetisk ja' } }],
    },
  },
  commonNonanswers: [
    { id: 'unknown', label: { en: 'Synthetic unknown', da: 'Syntetisk ukendt' } },
  ],
  presentationPolicy: {},
  summaryPolicy: {},
};
const payload = {
  text: 'Synthetic target',
  response: {
    kind: 'single_choice',
    recordsAnswer: true,
    options: [{ id: 'yes', label: 'Synthetic reviewed yes' }],
  },
  nonanswers: [{ id: 'unknown', label: 'Synthetic reviewed unknown' }],
};
const sourceHash = revisionHash({
  item: source.items[0],
  response: source.responseTypes.bool,
  nonanswers: source.commonNonanswers,
  presentationPolicy: source.presentationPolicy,
  summaryPolicy: source.summaryPolicy,
});
const batch = {
  format: 'openmedtalk.editorial-batch.v1',
  id: '11111111-1111-4111-8111-111111111111',
  entries: [
    {
      itemId: 'synthetic_001',
      locale: 'ar',
      sourceHash,
      sourceVersion: 1,
      revisionHash: 'b'.repeat(64),
      origin: 'human',
      payload,
    },
  ],
};
it('applies only exact-source closed public manifests without upgrading clinical validation', () => {
  const result = applyBatch(source, emptyOverrides, batch, revisionHash(batch));
  expect(result.items.synthetic_001?.ar?.payload.text).toBe('Synthetic target');
  expect(result.items.synthetic_001?.ar).not.toHaveProperty('expertVerified');
  expect(() =>
    applyBatch(
      { ...source, items: [{ ...source.items[0]!, sourceVersion: 2 }] },
      emptyOverrides,
      batch,
      revisionHash(batch),
    ),
  ).toThrow('release_conflict');
  const privateBatch = { ...batch, authorEmail: 'synthetic@example.com' };
  expect(() =>
    applyBatch(source, emptyOverrides, privateBatch, revisionHash(privateBatch)),
  ).toThrow('invalid_manifest');
  const tampered = structuredClone(batch);
  tampered.entries[0]!.payload.response.options[0]!.id = 'other';
  expect(() => applyBatch(source, emptyOverrides, tampered, revisionHash(tampered))).toThrow(
    'invalid_manifest',
  );
});
it('rebinds unchanged active items after unrelated source edits and retains source-only historical manifests', () => {
  const existing = applyBatch(source, emptyOverrides, batch, revisionHash(batch));
  const unrelated = {
    ...source,
    items: [...source.items, { ...source.items[0]!, id: 'synthetic_002' }],
  };
  const rebound = rebindOverrides(unrelated, existing);
  expect(rebound.items).toEqual(existing.items);
  expect(rebound.sourceCatalogHash).not.toBe(existing.sourceCatalogHash);
  expect(validateActiveOverrides(unrelated, existing, () => batch)).toEqual(rebound);
  const changed = { ...source, items: [{ ...source.items[0]!, sourceVersion: 2 }] };
  expect(() => rebindOverrides(changed, existing)).toThrow('release_conflict');
  expect(parsePublicBatch(batch)).toEqual(batch);
});
it('overrides only the reviewed locale labels and preserves unrelated response structure', () => {
  const response = mergeLocalizedLabels(
    source.responseTypes.bool,
    payload.response,
    'ar',
  ) as typeof source.responseTypes.bool;
  expect(response.options[0]?.label).toMatchObject({
    en: 'Synthetic yes',
    da: 'Syntetisk ja',
    ar: 'Synthetic reviewed yes',
  });
  expect(source.responseTypes.bool.options[0]?.label).not.toHaveProperty('ar');
});
it('rejects hidden duplicate JSON keys and accepts canonical retained manifests', () => {
  expect(canonicalPublicBatch(JSON.stringify(batch, null, 2) + '\n')).toEqual(batch);
  const hidden = `{"format":"${batch.format}","id":"${batch.id}","entries":"synthetic@example.com","entries":${JSON.stringify(batch.entries)}}`;
  expect(() => canonicalPublicBatch(hidden)).toThrow('invalid_manifest');
});
