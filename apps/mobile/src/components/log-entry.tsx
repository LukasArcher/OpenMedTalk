import { Pressable, Text, View } from 'react-native';
import type { Locale } from '../../../../packages/schema/types';
import { useApp } from '../state/app-state';
import { localeDirection } from '../../../../packages/translations/locales';

export function LogEntry({
  question,
  answer,
  timestamp,
  locale,
  onPress,
}: {
  question: string;
  answer: string;
  timestamp: string;
  locale: Locale;
  onPress: () => void;
}) {
  const { colors } = useApp();
  const direction = localeDirection(locale);
  return (
    <Pressable
      testID="log-event"
      accessibilityRole="button"
      onPress={onPress}
      onLongPress={onPress}
      style={({ pressed }) => ({
        padding: 16,
        gap: 12,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 12,
        backgroundColor: pressed ? colors.brandSoft : colors.background,
      })}
    >
      <Text
        textBreakStrategy="simple"
        android_hyphenationFrequency="none"
        style={{
          color: colors.secondary,
          fontSize: 16,
          lineHeight: 24,
          writingDirection: direction,
        }}
      >
        {question}
      </Text>
      <Text
        style={{
          color: colors.text,
          fontSize: 24,
          lineHeight: 32,
          fontWeight: '600',
          writingDirection: direction,
        }}
      >
        {answer}
      </Text>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={{ color: colors.secondary, fontSize: 12, lineHeight: 16 }}>
          {new Date(timestamp).toLocaleTimeString(locale)}
        </Text>
      </View>
    </Pressable>
  );
}
