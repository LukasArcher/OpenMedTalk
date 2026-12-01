import { readFileSync } from 'node:fs';
import { neon } from '@neondatabase/serverless';
import locales from '../../../packages/translations/data/locales.v1.json';
import { buildEditorialImport, revisionHash } from '../../../scripts/lib/editorial-import';
import { catalogImportStatements } from '../../../packages/editorial/catalog-import-sql';
async function main() {
  const read = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
  const packet = buildEditorialImport(
    read('docs/clinical/source-library-v0.2.draft.json'),
    read('packages/translations/data/patient.v0.2.draft.json'),
    read('packages/translations/data/ui.bundle.v1.json') as object,
  );
  const provenance: Record<string, unknown> = {};
  for (const locale of locales.filter(
    (l) => l.developmentAvailable && !['da', 'en'].includes(l.id),
  )) {
    const record = read(`packages/translations/data/provenance.${locale.id}.v1.json`) as Record<
      string,
      unknown
    >;
    if (
      record.locale !== locale.id ||
      record.sourceHash !== packet.sourceHash ||
      record.status !== 'ai_generated' ||
      record.humanReviewed !== false ||
      record.clinicalValidation !== false
    )
      throw Error('Invalid import provenance');
    provenance[locale.id] = record;
  }
  packet.id = revisionHash({ catalog: packet.id, provenance });
  if (!process.argv.includes('--check')) {
    const url = process.env.DATABASE_IMPORT_URL;
    if (!url) throw Error('DATABASE_IMPORT_URL is required for the operator import');
    const sql = neon(url);
    await sql.transaction(
      catalogImportStatements(packet, provenance).map((q) => sql.query(q.statement, q.values)),
    );
  }
  console.log(
    JSON.stringify({
      checkOnly: process.argv.includes('--check'),
      importId: packet.id,
      sources: packet.sources.length,
      translations: packet.translations.length,
    }),
  );
}
void main();
