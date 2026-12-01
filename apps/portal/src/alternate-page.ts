import type { Locale } from './content';
export function alternatePage(pathname: string, search: string, other: Locale) {
  const path = `/${other}${pathname.slice(3)}`;
  if (!/^\/(da|en)\/account\/(reviewer|review\/[-a-zA-Z0-9_]+)$/.test(pathname)) return path;
  const input = new URLSearchParams(search), preserved = new URLSearchParams();
  for (const [key,value] of input) {
    if (['language','queue','after','item'].includes(key) && /^[-a-zA-Z0-9_]{1,100}$/.test(value)) preserved.set(key,value);
  }
  return `${path}${preserved.size ? `?${preserved}` : ''}`;
}
