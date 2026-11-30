import { Children, createContext, useContext, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, usePathname, useLocalSearchParams } from 'expo-router';
import { useApp } from '../state/app-state';
import type { Locale } from '../../../../packages/schema/types';
import { ui } from '../../../../packages/translations/ui';
import { localeDirection } from '../../../../packages/translations/locales';

const TextDirection = createContext<'ltr' | 'rtl'>('ltr');

export function Label({
  children,
  large = false,
  muted = false,
}: {
  children: ReactNode;
  large?: boolean;
  muted?: boolean;
}) {
  const { colors } = useApp();
  const direction = useContext(TextDirection);
  return (
    <Text
      textBreakStrategy="balanced"
      android_hyphenationFrequency="full"
      lineBreakStrategyIOS="standard"
      accessibilityRole={large ? 'header' : undefined}
      style={{
        color: muted ? colors.secondary : colors.text,
        fontSize: large ? 24 : 18,
        lineHeight: large ? 32 : 26,
        fontWeight: large ? '600' : '400',
        flexShrink: 1,
        minWidth: 0,
        writingDirection: direction,
        textAlign: direction === 'rtl' ? 'right' : 'left',
      }}
    >
      {children}
    </Text>
  );
}
export function Button({
  label,
  onPress,
  selected = false,
  primary = false,
  disabled = false,
  icon,
  big = false,
  compact = false,
  fill = false,
}: {
  label: string;
  onPress: () => void;
  selected?: boolean;
  primary?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  big?: boolean;
  compact?: boolean;
  fill?: boolean;
}) {
  const { colors } = useApp();
  const direction = useContext(TextDirection);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          minHeight: big ? 120 : 52,
          backgroundColor: primary
            ? pressed
              ? colors.brandPressed
              : colors.brand
            : selected || pressed
              ? colors.brandSoft
              : big
                ? colors.background
                : colors.surface,
          borderColor: selected ? colors.brand : big ? colors.muted : colors.border,
          borderWidth: big ? 2 : 1,
          opacity: disabled ? 0.45 : 1,
        },
        (big || fill) && { flex: 1 },
        compact && { paddingHorizontal: 8, borderWidth: selected ? 2 : 1 },
      ]}
    >
      {icon && <Ionicons name={icon} size={24} color={primary ? colors.onBrand : colors.brand} />}
      <Text
        textBreakStrategy="simple"
        android_hyphenationFrequency="none"
        numberOfLines={big ? 1 : undefined}
        adjustsFontSizeToFit={big}
        minimumFontScale={0.7}
        style={{
          color: primary ? colors.onBrand : colors.text,
          fontSize: compact ? 16 : big ? 40 : 18,
          fontWeight: '600',
          textAlign: 'center',
          writingDirection: direction,
          flexShrink: 1,
        }}
      >
        {label}
      </Text>
      {selected && !compact && (
        <Ionicons name="checkmark-circle-outline" size={24} color={colors.brand} />
      )}
    </Pressable>
  );
}
export function Row({
  label,
  accessibilityLabel,
  onPress,
  children,
  selected = false,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  children?: ReactNode;
  selected?: boolean;
}) {
  const { colors } = useApp();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        borderBottomWidth: 1,
        borderColor: colors.border,
        backgroundColor: selected ? colors.brandSoft : 'transparent',
        borderRadius: selected ? 12 : 0,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        onPress={onPress}
        style={{
          flex: 1,
          minHeight: 68,
          paddingVertical: 18,
          paddingHorizontal: 12,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <Label>{label}</Label>
      </Pressable>
      {children}
    </View>
  );
}
export function Field(props: TextInputProps) {
  const { colors } = useApp();
  const direction = useContext(TextDirection);
  return (
    <TextInput
      {...props}
      placeholderTextColor={colors.secondary}
      style={[
        {
          minHeight: 52,
          padding: 16,
          borderWidth: 1,
          borderColor: colors.muted,
          borderRadius: 12,
          color: colors.text,
          backgroundColor: colors.background,
          fontSize: 18,
          writingDirection: direction,
          textAlign: direction === 'rtl' ? 'right' : 'left',
        },
        props.style,
      ]}
    />
  );
}
export function Page({
  title,
  children,
  back = true,
  actions,
  footer,
  scroll = true,
  locale,
  onBack,
}: {
  title?: string;
  children: ReactNode;
  back?: boolean;
  actions?: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  locale?: Locale;
  onBack?: () => void;
}) {
  const { colors, t: defaultText, settings } = useApp();
  const pathname = usePathname();
  const params = useLocalSearchParams<{ favorites?: string }>();
  const showNavigation = ['/categories', '/questions', '/log'].includes(pathname);
  const direction = localeDirection(locale ?? settings.uiLocale);
  const t = locale ? ui[locale] : defaultText;
  const body = <View style={[styles.content, !scroll && { flex: 1 }]}>{children}</View>;
  return (
    <TextDirection.Provider value={direction}>
      <SafeAreaView
        testID="screen"
        style={{ flex: 1, backgroundColor: colors.background, direction }}
      >
        {(back || actions) && (
          <View style={styles.header}>
            {back && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.back}
                onPress={
                  onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))
                }
                style={styles.icon}
              >
                <Ionicons
                  name={direction === 'rtl' ? 'chevron-forward' : 'chevron-back'}
                  size={28}
                  color={colors.text}
                />
              </Pressable>
            )}
            <View style={{ flex: 1 }} />
            {actions}
          </View>
        )}
        {title && (
          <View
            style={{
              paddingHorizontal: 24,
              paddingTop: back || actions ? 0 : 24,
              paddingBottom: 16,
            }}
          >
            <Label large>{title}</Label>
          </View>
        )}
        {scroll ? (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            automaticallyAdjustKeyboardInsets
            contentContainerStyle={{ flexGrow: 1 }}
          >
            {body}
          </ScrollView>
        ) : (
          body
        )}
        {showNavigation && (
          <View
            accessibilityRole="tablist"
            style={{
              flexDirection: 'row',
              borderTopWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.background,
              paddingHorizontal: 8,
            }}
          >
            {[
              {
                label: t.categories,
                path: '/categories' as const,
                icon: 'grid-outline' as const,
                active: pathname !== '/log' && !params.favorites,
              },
              {
                label: t.log,
                path: '/log' as const,
                icon: 'list-outline' as const,
                active: pathname === '/log',
              },
              {
                label: t.favorites,
                path: '/questions' as const,
                icon: 'star-outline' as const,
                active: pathname === '/questions' && !!params.favorites,
                favorites: '1',
              },
            ].map((tab) => (
              <Pressable
                key={tab.path}
                accessibilityRole="tab"
                accessibilityLabel={tab.label}
                accessibilityState={{ selected: tab.active }}
                onPress={() =>
                  router.replace({
                    pathname: tab.path,
                    params: tab.favorites ? { favorites: tab.favorites } : {},
                  })
                }
                style={({ pressed }) => ({
                  flex: 1,
                  minWidth: 0,
                  minHeight: 64,
                  padding: 8,
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  backgroundColor: pressed ? colors.brandSoft : colors.background,
                })}
              >
                <Ionicons
                  name={tab.icon}
                  size={23}
                  color={tab.active ? colors.brand : colors.secondary}
                />
                <Text
                  numberOfLines={2}
                  style={{
                    fontSize: 12,
                    lineHeight: 16,
                    textAlign: 'center',
                    fontWeight: tab.active ? '600' : '400',
                    writingDirection: direction,
                    color: tab.active ? colors.brand : colors.secondary,
                  }}
                >
                  {tab.label}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
        {footer && <View style={styles.footer}>{footer}</View>}
      </SafeAreaView>
    </TextDirection.Provider>
  );
}
export function Stack({
  children,
  row = false,
  style,
}: {
  children: ReactNode;
  row?: boolean;
  style?: ViewStyle;
}) {
  return (
    <View style={[{ gap: 12, flexDirection: row ? 'row' : 'column' }, style]}>
      {row && style?.flexWrap !== 'wrap'
        ? Children.map(children, (child) =>
            child ? <View style={{ flex: 1, minWidth: 0 }}>{child}</View> : null,
          )
        : children}
    </View>
  );
}
export function Notice({ text }: { text: string }) {
  const direction = useContext(TextDirection);
  return (
    <Text
      accessibilityRole="alert"
      style={{
        fontSize: 16,
        lineHeight: 24,
        color: useApp().colors.secondary,
        writingDirection: direction,
        textAlign: direction === 'rtl' ? 'right' : 'left',
      }}
    >
      {text}
    </Text>
  );
}
const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 72,
  },
  icon: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 24, gap: 24, flexGrow: 1 },
  footer: { padding: 24, gap: 12 },
  button: {
    minWidth: 0,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
});

export function IconButton({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
}) {
  const { colors } = useApp();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 48,
        height: 48,
        flexShrink: 0,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? colors.brandSoft : 'transparent',
      })}
    >
      <Ionicons name={icon} size={24} color={colors.text} />
    </Pressable>
  );
}
