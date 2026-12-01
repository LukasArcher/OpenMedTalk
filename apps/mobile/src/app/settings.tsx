import { useApp } from '../state/app-state';
import { Page, Stack, Label, Notice, Button } from '../components/ui';
import { UiLanguages, Themes } from '../components/settings-controls';
import { LanguageList } from '../components/language-list';
import { router } from 'expo-router';
export default function Settings() {
  const { t, settings, updateSettings, storageError } = useApp();
  return (
    <Page title={t.settings}>
      <Button
        label={t.about}
        icon="information-circle-outline"
        onPress={() => router.push('/about')}
      />
      <Button
        label={t.privacyPolicy}
        icon="shield-checkmark-outline"
        onPress={() => router.push('/privacy')}
      />
      <Stack>
        <Label large>{t.appLanguage}</Label>
        <UiLanguages />
      </Stack>
      <Stack>
        <Label large>{t.appearance}</Label>
        <Themes />
      </Stack>
      <Stack>
        <Label large>{t.favoriteLanguages}</Label>
        <LanguageList selectFavorites />
      </Stack>
      {storageError && (
        <>
          <Notice text={t.storageError} />
          <Button label={t.retry} onPress={() => updateSettings({ ...settings })} />
        </>
      )}
    </Page>
  );
}
