import Constants from 'expo-constants';
import { useApp } from '../state/app-state';
import { router } from 'expo-router';
import { Button, Label, Page, Stack } from '../components/ui';

export default function About() {
  const { t } = useApp();
  return (
    <Page title={t.about}>
      <Stack>
        <Label large>OpenMedTalk</Label>
        <Label muted>{'\u2066' + (Constants.expoConfig?.version ?? '') + '\u2069'}</Label>
      </Stack>
      <Label>{t.aboutPurpose}</Label>
      <Label>{t.aboutTranslations}</Label>
      <Label>{t.privacy}</Label>
      <Label>{t.license}</Label>
      <Label>Natural Earth · Public domain</Label>
      <Button
        label="Unicode CLDR 48 · Unicode License v3"
        onPress={() => router.push('/map-license')}
      />
    </Page>
  );
}
