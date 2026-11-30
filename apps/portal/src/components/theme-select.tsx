'use client';
import { useEffect, useState } from 'react';
import type { Locale } from '../content';
export function ThemeSelect({ locale }: { locale: Locale }) {
  const [theme, setTheme] = useState('system');
  useEffect(() => {
    setTheme(document.documentElement.dataset.theme ?? 'system');
  }, []);
  return (
    <select
      className="theme-select"
      aria-label={locale === 'da' ? 'Udseende' : 'Appearance'}
      value={theme}
      onChange={(event) => {
        const choice = event.target.value;
        document.documentElement.dataset.theme = choice;
        setTheme(choice);
        try {
          localStorage.setItem('openmedtalk-theme', choice);
        } catch {
          /* The preference remains active for this page. */
        }
      }}
    >
      <option value="system">System</option>
      <option value="light">{locale === 'da' ? 'Lys' : 'Light'}</option>
      <option value="dark">{locale === 'da' ? 'Mørk' : 'Dark'}</option>
    </select>
  );
}
