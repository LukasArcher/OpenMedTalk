import { useState } from 'react';
import { Redirect, router } from 'expo-router';
import bundle from '../../../../packages/translations/data/patient.v0.2.draft.json';
import { languageName } from '../../../../packages/translations/language-names';
import { locales } from '../../../../packages/translations/locales';
import { ui } from '../../../../packages/translations/ui';
import type { Answer } from '../../../../packages/schema/types';
import { useApp } from '../state/app-state';
import { Button, Page } from '../components/ui';
import { PatientPrompt } from '../components/patient-prompt';
import { ResponseInput } from '../components/response-input';

const introductions = bundle.introduction as Record<
  string,
  { language: string; explanation: string; languageName?: string }
>;

export default function Introduction() {
  const { session, patientLocale, settings } = useApp();
  const [explanation, setExplanation] = useState(false);
  const [source, setSource] = useState(false);
  const locale = source ? settings.uiLocale : patientLocale;
  const introduction = introductions[locale];
  if (!session || !introductions[patientLocale] || !introduction) return <Redirect href="/" />;
  const t = ui[patientLocale];
  const language =
    locale === patientLocale
      ? (introduction.languageName ?? locales.find((entry) => entry.id === patientLocale)!.autonym)
      : languageName(patientLocale, locale);
  const text = explanation
    ? introduction.explanation
    : introduction.language.replace('{language}', language);
  function answer(value: Answer) {
    if (value.kind === 'choice' && value.code === 'yes') {
      setExplanation(true);
      setSource(false);
    } else router.replace('/');
  }
  return (
    <Page
      locale={patientLocale}
      onBack={() => {
        if (explanation) {
          setExplanation(false);
          setSource(false);
        } else if (router.canGoBack()) router.back();
        else router.replace('/');
      }}
    >
      <PatientPrompt
        text={text}
        locale={locale}
        hint={t.sourceToggle}
        onPress={() => setSource(!source)}
        instruction
      />
      {explanation ? (
        <Button label={t.continue} primary onPress={() => router.replace('/categories')} />
      ) : (
        <ResponseInput type="bool" locale={patientLocale} onAnswer={answer} />
      )}
    </Page>
  );
}
