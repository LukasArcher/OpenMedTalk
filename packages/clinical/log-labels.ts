import names from '../translations/data/groups.v1.json';
import type { Locale } from '../schema/types';

export function logGroupLabel(target: string, locale: Locale): string {
  const labels: Record<string, string> = target.startsWith('OTHER.') ? names[locale] : names.en;
  const label = labels[target];
  if (!label) throw Error('Unknown log group');
  return label;
}
