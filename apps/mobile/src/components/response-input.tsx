import { useState } from 'react';
import { View, Text, useWindowDimensions } from 'react-native';
import { Host, Switch } from '@expo/ui';
import { Slider } from '@expo/ui/community/slider';
import type { Answer, BodyPoint, Locale, Option } from '../../../../packages/schema/types';
import {
  patientResponseTypes,
  patientNonanswers,
  patientResponse,
} from '../../../../packages/translations/patient';
import { validateAnswer } from '../../../../packages/schema/answer';
import { ui } from '../../../../packages/translations/ui';
import { useApp } from '../state/app-state';
import { Button, Field, Label, Notice, Stack, IconButton } from './ui';
import { BodyMap } from './body-map';
import { parseNumberInput } from '../../../../packages/schema/number-input';
import { localeDirection } from '../../../../packages/translations/locales';
export function ResponseInput({
  type,
  allowedUnits,
  locale,
  onAnswer,
  itemId,
  itemVersion,
}: {
  type: string;
  allowedUnits?: readonly string[];
  locale: Locale;
  onAnswer: (answer: Answer) => void;
  itemId?: string;
  itemVersion?: number;
}) {
  const [value, setValue] = useState(''),
    [unit, setUnit] = useState<string>(),
    [code, setCode] = useState<string>(),
    [points, setPoints] = useState<BodyPoint[]>([]),
    [approximate, setApproximate] = useState(false),
    [absolute, setAbsolute] = useState(false),
    [error, setError] = useState(false);
  const { colors, isDark } = useApp();
  const { fontScale } = useWindowDimensions();
  const t = ui[locale];
  const { spec, nonanswers } =
    itemId && itemVersion
      ? patientResponse(itemId, itemVersion, type, locale)
      : { spec: patientResponseTypes[type]!, nonanswers: patientNonanswers };
  const units = spec.units?.filter(
    (option) => !allowedUnits || allowedUnits.includes(option.id),
  );
  const answer = (): Answer => {
    if (type === 'onset_interval') return { kind: 'choice', code: code ?? '' };
    if (type === 'body') return { kind: 'body', points };
    if (type === 'date') return { kind: 'date', value, approximate };
    if (absolute) return { kind: 'datetime', value, approximate };
    return {
      kind: 'number',
      value: parseNumberInput(value),
      ...(unit ? { unit } : {}),
      ...(spec.allowApproximate ? { approximate } : {}),
    };
  };
  function confirm() {
    try {
      const a = answer();
      validateAnswer(type, a, allowedUnits);
      onAnswer(a);
    } catch {
      setError(true);
    }
  }
  function adjustValue(change: number) {
    try {
      const current = value.trim() ? parseNumberInput(value) : 0;
      setValue(
        String(Math.min(spec.max ?? Infinity, Math.max(spec.min ?? 0, current + change))),
      );
      setError(false);
    } catch {
      setError(true);
    }
  }
  if (type === 'bool')
    return (
      <Stack style={{ gap: 32 }}>
        <Stack row style={{ gap: 16 }}>
          {spec.options!.map((o) => (
            <Button
              big
              key={o.id}
              label={o.label[locale]}
              onPress={() => onAnswer({ kind: 'choice', code: o.id })}
            />
          ))}
        </Stack>
        <Nonanswers locale={locale} onAnswer={onAnswer} options={nonanswers} />
      </Stack>
    );
  return (
    <Stack style={{ gap: 24 }}>
      {type === 'onset_interval' ? (
        <Stack>
          {spec.options!.map((o) => (
            <Button
              key={o.id}
              label={o.label[locale]}
              selected={code === o.id}
              onPress={() => {
                setCode(o.id);
                setError(false);
              }}
            />
          ))}
        </Stack>
      ) : type === 'body' ? (
        <BodyMap
          spec={spec}
          locale={locale}
          points={points}
          onChange={(value) => {
            setPoints(value);
            setError(false);
          }}
        />
      ) : type === 'nrs' ? (
        <Stack>
          <View
            style={{
              flexDirection: 'row',
              direction: 'ltr',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            {fontScale <= 1.1 && (
              <IconButton
                label={t.decrease}
                icon="remove-outline"
                onPress={() => adjustValue(-1)}
              />
            )}
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
              style={{
                flex: 1,
                textAlign: 'center',
                writingDirection: 'ltr',
                fontSize: 48,
                color: colors.text,
                fontWeight: '600',
              }}
            >
              {value || '—'}
              {value !== '' ? ' / 10' : ''}
            </Text>
            {fontScale <= 1.1 && (
              <IconButton
                label={t.increase}
                icon="add-outline"
                onPress={() => adjustValue(1)}
              />
            )}
          </View>
          {fontScale > 1.1 && (
            <View
              style={{
                flexDirection: 'row',
                direction: 'ltr',
                justifyContent: 'center',
                gap: 24,
              }}
            >
              <IconButton
                label={t.decrease}
                icon="remove-outline"
                onPress={() => adjustValue(-1)}
              />
              <IconButton
                label={t.increase}
                icon="add-outline"
                onPress={() => adjustValue(1)}
              />
            </View>
          )}
          <View style={{ direction: 'ltr' }}>
            <Slider
              value={value === '' ? 0 : Number(value)}
              minimumValue={0}
              maximumValue={10}
              step={1}
              accessibilityLabel={t.value}
              minimumTrackTintColor={colors.brand}
              maximumTrackTintColor={colors.border}
              thumbTintColor={colors.brand}
              style={{ width: '100%', height: 48 }}
              onValueChange={(next) => {
                setValue(String(Math.round(next)));
                setError(false);
              }}
            />
            <View style={{ flexDirection: 'row', gap: 24, justifyContent: 'space-between' }}>
              {spec.anchors!.map((anchor, index) => (
                <Text
                  key={anchor.value}
                  style={{
                    flex: 1,
                    color: colors.secondary,
                    fontSize: 16,
                    lineHeight: 24,
                    writingDirection: localeDirection(locale),
                    textAlign: index === 0 ? 'left' : 'right',
                  }}
                >
                  {anchor.label[locale]}
                </Text>
              ))}
            </View>
          </View>
        </Stack>
      ) : (
        <Stack>
          {type === 'elapsed' && (
            <Stack>
              <Button
                label={t.relative}
                selected={!absolute}
                onPress={() => {
                  setAbsolute(false);
                  setValue('');
                }}
              />
              <Button
                label={t.absolute}
                selected={absolute}
                onPress={() => {
                  setAbsolute(true);
                  setValue('');
                }}
              />
            </Stack>
          )}
          {type === 'date' || absolute ? (
            <Field
              accessibilityLabel={absolute ? t.datetime : t.date}
              placeholder={absolute ? t.datetime : t.date}
              value={value}
              onChangeText={(next) => {
                setValue(next);
                setError(false);
              }}
              autoCapitalize="none"
              maxLength={absolute ? 16 : 10}
              style={{ writingDirection: 'ltr', textAlign: 'left' }}
            />
          ) : (
            <Stack>
              {spec.unit && <Label>{spec.unit.label[locale]}</Label>}
              <Field
                accessibilityLabel={t.value}
                value={value}
                onChangeText={(next) => {
                  setValue(next);
                  setError(false);
                }}
                keyboardType="decimal-pad"
                maxLength={16}
                style={{
                  fontSize: 40,
                  textAlign: 'center',
                  writingDirection: 'ltr',
                  minHeight: 88,
                }}
              />
              {['count', 'weeks'].includes(type) && (
                <Stack row>
                  <Button
                    label={t.decrease}
                    icon="remove-outline"
                    onPress={() => adjustValue(-1)}
                  />
                  <Button
                    label={t.increase}
                    icon="add-outline"
                    onPress={() => adjustValue(1)}
                  />
                </Stack>
              )}
              {units && (
                <Stack>
                  {units.map((u) => (
                    <Button
                      key={u.id}
                      label={u.label[locale]}
                      selected={unit === u.id}
                      onPress={() => {
                        setUnit(u.id);
                        setError(false);
                      }}
                    />
                  ))}
                </Stack>
              )}
            </Stack>
          )}
          {(spec.allowApproximate || type === 'date') && (
            <Host
              colorScheme={isDark ? 'dark' : 'light'}
              seedColor={colors.brand}
              matchContents
            >
              <Switch
                value={approximate}
                onValueChange={setApproximate}
                label={t.approximate}
              />
            </Host>
          )}
        </Stack>
      )}
      {error && <Notice text={t.invalid} />}
      <Button label={t.confirm} primary onPress={confirm} />
      <Nonanswers locale={locale} onAnswer={onAnswer} options={nonanswers} />
    </Stack>
  );
}
function Nonanswers({
  locale,
  onAnswer,
  options,
}: {
  locale: Locale;
  onAnswer: (answer: Answer) => void;
  options: Option[];
}) {
  return (
    <Stack row>
      {options.map((o) => (
        <Button
          key={o.id}
          fill
          label={o.label[locale]}
          onPress={() => onAnswer({ kind: 'choice', code: o.id })}
        />
      ))}
    </Stack>
  );
}
