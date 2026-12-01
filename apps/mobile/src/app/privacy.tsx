import { useState } from 'react';
import { Linking, Text } from 'react-native';
import { Button, Label, Page, Stack } from '../components/ui';
import { useApp } from '../state/app-state';
import { privacyContact, privacyPolicy, privacyUrl } from '../../../../packages/legal/privacy';

export default function Privacy() {
  const { settings, t, colors } = useApp();
  const [locale, setLocale] = useState<'da' | 'en'>(settings.uiLocale === 'da' ? 'da' : 'en');
  const [linkFailed, setLinkFailed] = useState(false);
  const policy = privacyPolicy[locale];
  const url = privacyUrl(locale);
  return (
    <Page title={policy.title}>
      <Stack>
        <Button label="Dansk" selected={locale === 'da'} onPress={() => setLocale('da')} />
        <Button label="English" selected={locale === 'en'} onPress={() => setLocale('en')} />
      </Stack>
      <Button label={linkFailed ? t.retry : url} icon="open-outline" onPress={() => {
        setLinkFailed(false);
        void Linking.openURL(url).catch(() => setLinkFailed(true));
      }} />
      {linkFailed && <Text selectable style={{ color: colors.text }}>{url}</Text>}
      <Label muted>{policy.updated}</Label>
      <Label>{policy.scope}</Label>
      {policy.sections.map(section => (
        <Stack key={section.title}>
          <Label large>{section.title}</Label>
          <Label>{section.text}</Label>
        </Stack>
      ))}
      <Label>{privacyContact.name}</Label>
      <Text selectable style={{ color: colors.text, fontSize: 18 }}>{privacyContact.email}</Text>
    </Page>
  );
}
