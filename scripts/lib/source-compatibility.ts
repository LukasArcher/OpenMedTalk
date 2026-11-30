interface Snapshot {
  categories: { id: string }[];
  items: { id: string; allowedUnits?: string[]; [key: string]: unknown }[];
  [key: string]: unknown;
}

export function assertTranslationSourceCompatible(exported: Snapshot, current: Snapshot): void {
  const normalize = (source: Snapshot, latest: boolean) => ({
    ...source,
    categories: [...source.categories].sort((a, b) => a.id.localeCompare(b.id)),
    items: source.items.map((item) => {
      if (!latest || item.id !== 'witness_007' || item.allowedUnits === undefined) return item;
      if (JSON.stringify(item.allowedUnits) !== JSON.stringify(['s', 'min', 'h']))
        throw Error('Unexpected witnessed-duration policy');
      const copy = { ...item };
      delete copy.allowedUnits;
      return copy;
    }),
  });
  if (JSON.stringify(normalize(exported, false)) !== JSON.stringify(normalize(current, true)))
    throw Error('Translation source content changed since export');
}
