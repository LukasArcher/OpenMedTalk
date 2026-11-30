import { useState } from 'react';
import { router } from 'expo-router';
import { countryCodes, countryLocales, countryName } from '../../../../packages/geography/world';
import type { Locale } from '../../../../packages/schema/types';
import { useApp } from '../state/app-state';
import { WorldMap } from '../components/world-map';
import { Button, Field, Label, Notice, Page, Row, Stack } from '../components/ui';
import { LanguageList } from '../components/language-list';

export default function MapPicker() {
  const { t, settings, selectLanguage } = useApp();
  const [selected, setSelected] = useState<string>();
  const [query, setQuery] = useState('');
  const choose = (locale: Locale) => {
    selectLanguage(locale);
    router.push('/introduction');
  };
  const codes = countryCodes
    .filter((code) =>
      [countryName(code, settings.uiLocale), countryName(code, 'en'), code]
        .join(' ')
        .toLocaleLowerCase()
        .includes(query.toLocaleLowerCase()),
    )
    .sort((a, b) =>
      countryName(a, settings.uiLocale).localeCompare(
        countryName(b, settings.uiLocale),
        settings.uiLocale,
      ),
    );
  const ids = selected ? countryLocales(selected) : [];
  return (
    <Page title={t.worldMap}>
      <WorldMap selected={selected} onSelect={setSelected} />
      {selected ? (
        <Stack>
          <Label large>{countryName(selected, settings.uiLocale)}</Label>
          {ids.length ? (
            <LanguageList ids={ids} onSelect={choose} />
          ) : (
            <Notice text={t.unavailable} />
          )}
          <Button label={t.countries} onPress={() => setSelected(undefined)} />
        </Stack>
      ) : (
        <Stack>
          <Label large>{t.countries}</Label>
          <Field
            accessibilityLabel={t.search}
            placeholder={t.search}
            value={query}
            onChangeText={setQuery}
          />
          {codes.map((code) => (
            <Row
              key={code}
              label={countryName(code, settings.uiLocale)}
              onPress={() => setSelected(code)}
            />
          ))}
          {!codes.length && <Notice text={t.noResults} />}
        </Stack>
      )}
    </Page>
  );
}
