import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, relative, isAbsolute } from 'node:path';
import { candidateTranslations } from './lib/translation-candidate';
import { assertTranslationSourceCompatible } from './lib/source-compatibility';

const read = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
const hash = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');
const data = 'packages/translations/data';
const sourceDirectory = 'artifacts/translation-upload-v0.2';
const reviewPath =
  process.argv.slice(2).find((arg) => !arg.startsWith('--')) ??
  'artifacts/translation-reviewed/openai-2026-11-27/REVIEW.json';
const checkOnly = process.argv.includes('--check');
interface ReviewFile {
  locale: string;
  batchId: string;
  reviewedFile: string;
  reviewedSha256: string;
}
interface Review {
  reviewer: unknown;
  scope: unknown;
  corrections: {
    locale: string;
    entryId: string;
    before: string;
    after: string;
    reasons: string[];
  }[];
  files: ReviewFile[];
  additionsByLocale?: Record<string, Record<string, string>>;
  decisionsByLocale?: Record<string, unknown[]>;
  residualsByLocale?: Record<string, unknown>;
  displayDecisionDate?: string;
}
interface SourceBatch {
  packageId: string;
  batchId: string;
  sourceHash: string;
  batchSourceHash: string;
  entries: { id: string; sourceVersion?: number }[];
}
interface PatientBundle {
  sourceHash: string;
  provenance: string;
  items: Record<string, { version: number; text: Record<string, string> }>;
  introduction?: Record<string, { language: string; explanation: string; languageName?: string }>;
}
const manifest = read<{
  sourceHash: string;
  sourceFileSha256: string;
  batches: { batchId: string; file: string; sha256: string }[];
}>(`${sourceDirectory}/MANIFEST.json`);
const currentSource = read<Parameters<typeof assertTranslationSourceCompatible>[1]>(
  'docs/clinical/source-library-v0.2.draft.json',
);
const currentSourceHash = createHash('sha256').update(JSON.stringify(currentSource)).digest('hex');
if (hash('docs/clinical/source-library-v0.2.draft.json') !== manifest.sourceFileSha256) {
  const snapshotPath = `${sourceDirectory}/clinical-source-v0.2.snapshot.json`;
  if (hash(snapshotPath) !== manifest.sourceFileSha256)
    throw Error('Historical source snapshot mismatch');
  const snapshot = read<Parameters<typeof assertTranslationSourceCompatible>[0]>(snapshotPath);
  if (createHash('sha256').update(JSON.stringify(snapshot)).digest('hex') !== manifest.sourceHash)
    throw Error('Historical source content hash mismatch');
  assertTranslationSourceCompatible(snapshot, currentSource);
}
const sources = manifest.batches.map((entry) => {
  const path = `${sourceDirectory}/${entry.file}`;
  if (hash(path) !== entry.sha256) throw Error('Source batch hash mismatch');
  return read<SourceBatch>(path);
});
const review = read<Review>(reviewPath);
const patient = read<PatientBundle>(`${data}/patient.v0.2.draft.json`);
if (patient.sourceHash !== currentSourceHash) throw Error('Patient source snapshot mismatch');
const navigation = read<Record<string, Record<string, string>>>(`${data}/navigation.v1.json`);
const groups = read<Record<string, Record<string, string>>>(`${data}/groups.v1.json`);
const locales = read<{ id: string; developmentAvailable: boolean }[]>(`${data}/locales.v1.json`);
const registered = new Set(locales.map((locale) => locale.id));
const requiredUiKeys = Object.keys(read<Record<string, string>>(`${data}/ui.en.v1.json`));
const candidateLocales = [...new Set(review.files.map((file) => file.locale))];
const pending = new Map<string, unknown>();
for (const locale of candidateLocales) {
  if (!registered.has(locale) || ['en', 'da'].includes(locale))
    throw Error('Invalid target locale');
  const files = review.files.filter((file) => file.locale === locale);
  if (
    files.length !== sources.length ||
    new Set(files.map((file) => file.batchId)).size !== sources.length
  )
    throw Error(`Incomplete locale: ${locale}`);
  const dictionaryPath = `${data}/ui.${locale}.v1.json`;
  let dictionary: Record<string, string> = {};
  try {
    dictionary = read<Record<string, string>>(dictionaryPath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  const provenance: unknown[] = [];
  for (const source of sources) {
    const file = files.find((candidate) => candidate.batchId === source.batchId);
    if (!file) throw Error('Missing batch');
    const path = resolve(file.reviewedFile);
    const within = relative(resolve('artifacts/translation-reviewed'), path);
    if (within.startsWith('..') || isAbsolute(within))
      throw Error('Candidate path outside review directory');
    if (hash(path) !== file.reviewedSha256) throw Error('Reviewed candidate hash mismatch');
    const candidate = read<{ provenance: unknown; issues: unknown[] }>(path);
    const translations = candidateTranslations(candidate, {
      ...source,
      targetLocale: locale,
      entryIds: source.entries.map((entry) => entry.id),
    });
    for (const entry of source.entries) {
      const text = translations[entry.id]!;
      if (entry.id.startsWith('patient:')) {
        const tokens = entry.id.slice('patient:/'.length).split('/');
        let target: unknown = patient;
        for (const token of tokens) {
          if (!target || typeof target !== 'object' || !Object.hasOwn(target, token))
            throw Error('Invalid patient label pointer');
          target = (target as Record<string, unknown>)[token];
        }
        if (!target || typeof target !== 'object' || Array.isArray(target))
          throw Error('Invalid patient label destination');
        (target as Record<string, string>)[locale] = text;
      } else if (entry.id.startsWith('ui:')) dictionary[entry.id.slice(3)] = text;
      else if (entry.id.startsWith('navigation:'))
        (navigation[locale] ??= {})[entry.id.slice(11)] = text;
      else if (entry.id.startsWith('group:')) (groups[locale] ??= {})[entry.id.slice(6)] = text;
      else {
        const item = patient.items[entry.id];
        if (!item || item.version !== entry.sourceVersion) throw Error('Item version mismatch');
        item.text[locale] = text;
      }
    }
    provenance.push({
      batchId: source.batchId,
      candidateSha256: file.reviewedSha256,
      generation: candidate.provenance,
      issues: candidate.issues,
    });
  }
  if (Object.values(patient.items).some((item) => !item.text[locale]))
    throw Error('Missing patient item');
  const additions = review.additionsByLocale?.[locale];
  if (additions) {
    for (const key of [
      'aboutPurpose',
      'aboutTranslations',
      'noResults',
      'introLanguage',
      'introExplanation',
    ])
      if (!additions[key]?.trim() || additions[key].includes('\uFFFD'))
        throw Error(`Missing reviewed addition: ${locale}/${key}`);
    if (additions.introLanguage!.split('{language}').length !== 2)
      throw Error('Invalid introduction language placeholder');
    for (const key of ['aboutPurpose', 'aboutTranslations', 'noResults'])
      dictionary[key] = additions[key]!;
    (patient.introduction ??= {})[locale] = {
      language: additions.introLanguage!,
      explanation: additions.introExplanation!,
      ...(additions.introLanguageName ? { languageName: additions.introLanguageName } : {}),
    };
  }
  const missingUi = requiredUiKeys.filter((key) => !dictionary[key]?.trim());
  if (missingUi.length)
    throw Error(`Missing UI translations for ${locale}: ${missingUi.join(', ')}`);
  pending.set(dictionaryPath, dictionary);
  let previousDraft: unknown;
  try {
    const prior = read<Record<string, unknown>>(`${data}/provenance.${locale}.v1.json`);
    previousDraft = prior.batches ? prior.previousDraft : prior;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  pending.set(`${data}/provenance.${locale}.v1.json`, {
    version: '1.0.0-draft',
    locale,
    status: 'ai_generated',
    sourceHash: currentSourceHash,
    translatedSourceHash: manifest.sourceHash,
    humanReviewed: false,
    clinicalValidation: false,
    batches: provenance,
    aiReview: {
      reviewer: review.reviewer,
      scope: review.scope,
      corrections: review.corrections.filter((change) => change.locale === locale),
      ...(review.decisionsByLocale
        ? {
            issueDecisions: review.decisionsByLocale[locale],
            residualUncertainty: review.residualsByLocale?.[locale],
            displayDecisionDate: review.displayDecisionDate,
            displayDecision:
              'Use reviewed wording without inline uncertainty markers; internal limitations retained.',
          }
        : {}),
    },
    ...(additions
      ? {
          additionalCopy: {
            provider: 'OpenAI',
            humanReviewed: false,
            clinicalValidation: false,
            date: '2026-11-28',
            keys: Object.keys(additions),
          },
        }
      : {}),
    ...(previousDraft ? { previousDraft } : {}),
  });
  locales.find((entry) => entry.id === locale)!.developmentAvailable = true;
}
patient.provenance =
  'English/Danish source; AI-generated target translations with per-locale generation and review provenance. Not human or clinically validated.';
pending.set(`${data}/patient.v0.2.draft.json`, patient);
pending.set(`${data}/navigation.v1.json`, navigation);
pending.set(`${data}/groups.v1.json`, groups);
pending.set(`${data}/locales.v1.json`, locales);
if (!checkOnly)
  for (const [path, value] of pending) writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
process.stdout.write(
  `${checkOnly ? 'Validated' : 'Imported'} ${candidateLocales.length} complete locales; ${review.files.length} reviewed batches.\n`,
);
