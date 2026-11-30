import { readFileSync, readdirSync, existsSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import {
  applyBatch,
  parsePublicBatch,
  validateActiveOverrides,
  canonicalPublicBatch,
} from './lib/editorial-manifest';
import { verifyLiveOverrides } from './lib/editorial-trust';
import { commitEditorialFiles, recoverEditorialFiles } from './lib/editorial-files';
import { revisionHash } from '../packages/editorial/revision-hash';
import { patientContentHash } from './lib/patient-bundle-hash';
import type { EditorialOverrides } from '../packages/translations/editorial';
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
async function main() {
  const args = process.argv.slice(2),
    apply = args.includes('--apply'),
    rebind = args.includes('--rebind'),
    live = args.includes('--verify-live');
  if (
    args.some(
      (arg) =>
        arg.startsWith('--') &&
        !['--apply', '--rebind', '--verify-live', '--check-all'].includes(arg),
    )
  )
    throw Error('Unknown editorial option');
  const supplied = args.filter((arg) => !arg.startsWith('--'));
  if ((apply && supplied.length !== 1) || (rebind && supplied.length) || (apply && rebind))
    throw Error('Apply requires one canonical public batch; rebind takes no batch');
  const overlayPath = 'packages/translations/data/editorial-overrides.v1.json',
    patientPath = 'packages/translations/data/patient.v0.2.draft.json';
  recoverEditorialFiles([overlayPath, patientPath]);
  const source = read('docs/clinical/source-library-v0.2.draft.json'),
    existing = read(overlayPath) as EditorialOverrides;
  const patient = read(patientPath),
    ui = read('packages/translations/data/ui.bundle.v1.json');
  if (
    patient.sourceHash !== createHash('sha256').update(JSON.stringify(source)).digest('hex') ||
    patient.contentHash !== patientContentHash(patient, ui, existing)
  )
    throw Error('Patient bundle source/content hash mismatch');
  const files = existsSync('editorial/approved')
    ? readdirSync('editorial/approved').filter((file) => file.endsWith('.json'))
    : [];
  const batches = new Map<string, ReturnType<typeof parsePublicBatch>>();
  for (const file of files) {
    const batch = canonicalPublicBatch(readFileSync('editorial/approved/' + file, 'utf8'));
    if (file !== batch.id + '.json') throw Error('Noncanonical public batch filename');
    batches.set(batch.id, batch);
  }
  const load = (id: string) => {
    const batch = batches.get(id);
    if (!batch) throw Error('Retained public manifest missing');
    return batch;
  };
  let candidate = existing;
  for (const file of supplied) {
    const batch = canonicalPublicBatch(readFileSync(file, 'utf8'));
    const canonical = resolve(`editorial/approved/${batch.id}.json`);
    if (realpathSync(file) !== canonical || realpathSync(canonical) !== canonical)
      throw Error('Batch must be its canonical retained repository file');
    candidate = applyBatch(source, candidate, batch, revisionHash(batch));
  }
  const validated = validateActiveOverrides(source, candidate, load);
  if (!apply && !rebind && revisionHash(validated) !== revisionHash(existing))
    throw Error('Editorial catalog marker changed; validate and rebind active entries');
  if (apply || rebind || live) await verifyLiveOverrides(validated);
  if (apply || rebind) {
    patient.contentHash = patientContentHash(patient, ui, validated);
    commitEditorialFiles([
      { path: overlayPath, contents: JSON.stringify(validated, null, 2) + '\n' },
      { path: patientPath, contents: JSON.stringify(patient, null, 2) + '\n' },
    ]);
  }
  console.log(
    `PASS: ${files.length} retained public manifests and active overlays checked${live ? '; live approvals verified' : ''}${apply || rebind ? '; validated update written' : ''}`,
  );
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Editorial validation failed');
  process.exitCode = 1;
});
