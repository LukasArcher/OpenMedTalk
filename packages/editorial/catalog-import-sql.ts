import type { EditorialImport } from './catalog-types';
export function catalogImportStatements(
  data: EditorialImport,
  provenance: Record<string, unknown>,
) {
  const statements = [
    {
      statement: `INSERT INTO editorial.catalog_import(id,source_hash,content_hash,provenance)
    VALUES ($1,$2,$3,$4::jsonb) ON CONFLICT DO NOTHING`,
      values: [data.id, data.sourceHash, data.contentHash, JSON.stringify(provenance)] as unknown[],
    },
  ];
  statements.push({
    statement: `INSERT INTO editorial.source_revision(hash,item_id,payload)
    SELECT hash,"itemId",payload FROM jsonb_to_recordset($1::jsonb) AS r(hash text,"itemId" text,payload jsonb)
    ON CONFLICT DO NOTHING`,
    values: [JSON.stringify(data.sources)],
  });
  for (let start = 0; start < data.translations.length; start += 500) {
    const json = JSON.stringify(data.translations.slice(start, start + 500));
    statements.push({
      statement: `INSERT INTO editorial.translation_revision(hash,source_hash,locale,origin,payload)
      SELECT hash,"sourceHash",locale,origin,payload FROM jsonb_to_recordset($1::jsonb)
      AS r(hash text,"sourceHash" text,locale text,origin text,payload jsonb) ON CONFLICT DO NOTHING`,
      values: [json],
    });
    statements.push({
      statement: `INSERT INTO editorial.catalog_entry(import_id,item_id,source_hash,locale,translation_hash)
      SELECT $1,"itemId","sourceHash",locale,hash FROM jsonb_to_recordset($2::jsonb)
      AS r(hash text,"itemId" text,"sourceHash" text,locale text) ON CONFLICT DO NOTHING`,
      values: [data.id, json],
    });
  }
  statements.push({
    statement: `INSERT INTO editorial.catalog_entry(import_id,item_id,source_hash,locale,translation_hash)
    SELECT $1,s."itemId",s.hash,l.value,NULL FROM jsonb_to_recordset($2::jsonb) AS s(hash text,"itemId" text)
    CROSS JOIN jsonb_array_elements_text($3::jsonb) l ON CONFLICT DO NOTHING`,
    values: [data.id, JSON.stringify(data.sources), JSON.stringify(data.locales)],
  });
  statements.push({
    statement: `INSERT INTO editorial.catalog_head(singleton,import_id) VALUES (true,$1)
    ON CONFLICT(singleton) DO UPDATE SET import_id=excluded.import_id`,
    values: [data.id],
  });
  return statements;
}
