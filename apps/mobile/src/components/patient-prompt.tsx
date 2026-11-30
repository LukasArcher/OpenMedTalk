import { Pressable, Text } from 'react-native';
import type { Locale } from '../../../../packages/schema/types';
import { localeDirection } from '../../../../packages/translations/locales';
import { useApp } from '../state/app-state';

export function PatientPrompt({
  text,
  locale,
  hint,
  onPress,
  instruction = false,
  short = false,
}: {
  text: string;
  locale: Locale;
  hint: string;
  onPress: () => void;
  instruction?: boolean;
  short?: boolean;
}) {
  const { colors } = useApp();
  const direction = localeDirection(locale);
  return (
    <Pressable
      accessibilityRole="button"
      testID="patient-question"
      accessibilityLabel={text}
      accessibilityHint={hint}
      onPress={onPress}
      style={{
        minHeight: short || instruction ? 240 : 144,
        padding: 20,
        borderRadius: 20,
        backgroundColor: colors.brandSoft,
        justifyContent: 'center',
        marginBottom: 16,
      }}
    >
      <Text
        testID="patient-question-text"
        accessibilityLanguage={locale}
        textBreakStrategy="highQuality"
        android_hyphenationFrequency="full"
        lineBreakStrategyIOS="standard"
        style={{
          fontSize: instruction ? 24 : text.length > 100 ? 28 : 30,
          lineHeight: instruction ? 34 : 40,
          fontWeight: '600',
          textAlign: text.length > 100 ? (direction === 'rtl' ? 'right' : 'left') : 'center',
          writingDirection: direction,
          color: colors.text,
        }}
      >
        {text}
      </Text>
    </Pressable>
  );
}
