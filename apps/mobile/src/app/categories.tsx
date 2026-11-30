import { Redirect, router } from 'expo-router';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import Ionicons from '@expo/vector-icons/Ionicons';
import { catalog } from '../../../../packages/clinical/catalog';
import navigation from '../../../../packages/translations/data/navigation.v1.json';
import { languageName } from '../../../../packages/translations/language-names';
import { useApp } from '../state/app-state';
import { Button, Label, Page } from '../components/ui';
const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
  intro: 'chatbubbles-outline',
  general: 'person-outline',
  pain: 'flash-outline',
  airway: 'git-branch-outline',
  head: 'person-circle-outline',
  thorax: 'body-outline',
  heart: 'heart-outline',
  lungs: 'body-outline',
  neuro: 'pulse-outline',
  abdomen: 'ellipse-outline',
  urinary: 'water-outline',
  pregnancy: 'woman-outline',
  back: 'body-outline',
  limbs: 'walk-outline',
  skin: 'hand-left-outline',
  allergy: 'flower-outline',
  medication: 'medkit-outline',
  history: 'time-outline',
  intake: 'restaurant-outline',
  events: 'calendar-outline',
  metabolic: 'water-outline',
  trauma: 'bandage-outline',
  toxic: 'flask-outline',
  psych: 'chatbubble-outline',
  safety: 'shield-outline',
  pediatric: 'happy-outline',
  witness: 'eye-outline',
  exam: 'clipboard-outline',
  treatment: 'medical-outline',
  transport: 'car-outline',
};
export default function Categories() {
  const { session, t, settings, patientLocale, colors } = useApp();
  const { width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const contentWidth = width - insets.left - insets.right - 48;
  const cardWidth = fontScale > 1.4 ? contentWidth : (contentWidth - 12) / 2;
  if (!session) return <Redirect href="/" />;
  return (
    <Page title={t.categories}>
      <Button
        label={`${t.patientLanguage}: ${languageName(patientLocale, settings.uiLocale)}`}
        icon="globe-outline"
        onPress={() => router.push('/')}
      />
      <Button label={t.search} icon="search-outline" onPress={() => router.push('/questions')} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {catalog.categories.map((c) => (
          <Pressable
            key={c.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/questions', params: { category: c.id } })}
            style={{
              width: cardWidth,
              flexGrow: 0,
              minWidth: 0,
              minHeight: 132,
              padding: 16,
              gap: 16,
              borderWidth: 1,
              borderRadius: 16,
              borderColor: colors.border,
              justifyContent: 'space-between',
            }}
          >
            {c.id === 'lungs' ? (
              <Svg width={32} height={32} viewBox="0 0 32 32" fill="none">
                <Path
                  d="M14 3v9l-4 4m8-13v9l4 4M12 10C8 9 3 17 3 24c0 5 7 4 10 1V12M20 10c4-1 9 7 9 14 0 5-7 4-10 1V12"
                  stroke={colors.brand}
                  strokeWidth={1.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            ) : (
              <Ionicons name={icons[c.id] ?? 'ellipse-outline'} size={32} color={colors.brand} />
            )}
            <Label>{(navigation[settings.uiLocale] as Record<string, string>)[c.id]}</Label>
          </Pressable>
        ))}
      </View>
    </Page>
  );
}
