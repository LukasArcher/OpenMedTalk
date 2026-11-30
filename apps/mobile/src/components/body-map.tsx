import { useState } from 'react';
import Svg, { Circle } from 'react-native-svg';
import { View, Pressable, Platform } from 'react-native';
import type { BodyPoint, Locale, ResponseSpec } from '../../../../packages/schema/types';
import { patientResponseTypes } from '../../../../packages/translations/patient';
import { useApp } from '../state/app-state';
import { ui } from '../../../../packages/translations/ui';
import {
  validBodyRegion,
  bodyPointPosition,
  bodyRegionAt,
} from '../../../../packages/schema/body';
import { Button, Stack, Label } from './ui';
import { AnatomyFigure } from './anatomy-figure';

export function BodyMap({
  locale,
  points,
  onChange,
  spec = patientResponseTypes.body!,
}: {
  locale: Locale;
  points: BodyPoint[];
  onChange: (points: BodyPoint[]) => void;
  spec?: ResponseSpec;
}) {
  const [view, setView] = useState<'front' | 'back'>('front');
  const [showRegions, setShowRegions] = useState(false);
  const { colors } = useApp();
  const t = ui[locale];
  const viewLabel = (value: string) => spec.views!.find((v) => v.id === value)!.label[locale];
  const regions = spec.regions!.filter((r) => validBodyRegion(view, r.id));
  const toggle = (region: string) =>
    onChange(
      points.some((p) => p.view === view && p.region === region)
        ? points.filter((p) => !(p.view === view && p.region === region))
        : [...points, { view, region }],
    );
  return (
    <Stack>
      <Stack row>
        <Button
          label={viewLabel('front')}
          selected={view === 'front'}
          onPress={() => setView('front')}
        />
        <Button
          label={viewLabel('back')}
          selected={view === 'back'}
          onPress={() => setView('back')}
        />
      </Stack>
      <View style={{ alignItems: 'center', direction: 'ltr' }}>
        <Pressable
          testID="body-map"
          accessibilityRole="imagebutton"
          accessibilityLabel={viewLabel(view)}
          onPress={({ nativeEvent }) => {
            const press = nativeEvent as typeof nativeEvent & {
              offsetX?: number;
              offsetY?: number;
            };
            const x = Platform.OS === 'web' ? press.offsetX : nativeEvent.locationX;
            const y = Platform.OS === 'web' ? press.offsetY : nativeEvent.locationY;
            const region = bodyRegionAt(view, x ?? NaN, y ?? NaN);
            if (region) toggle(region);
          }}
        >
          <Svg
            width={200}
            height={405}
            pointerEvents="none"
            viewBox="0 0 200 405"
            accessibilityLabel={viewLabel(view)}
          >
            <AnatomyFigure
              view={view}
              fill={colors.surface}
              stroke={colors.text}
              detail={colors.secondary}
            />
            {points
              .filter((p) => p.view === view)
              .map((p) => {
                const [x, y] = bodyPointPosition(view, p.region) ?? [100, 150];
                return (
                  <Circle
                    key={p.region}
                    cx={x}
                    cy={y}
                    r={7}
                    fill={colors.brand}
                    stroke={colors.background}
                    strokeWidth={2}
                  />
                );
              })}
          </Svg>
        </Pressable>
      </View>
      {points.map((point) => (
        <Label key={`${point.view}:${point.region}`}>
          {spec.views!.find((v) => v.id === point.view)!.label[locale]}:{' '}
          {spec.regions!.find((r) => r.id === point.region)!.label[locale]}
        </Label>
      ))}
      <Button
        label={t.bodyRegions}
        selected={showRegions}
        onPress={() => setShowRegions(!showRegions)}
      />
      {showRegions && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {regions.map((region) => (
            <View key={region.id} style={{ minWidth: '45%', flexGrow: 1 }}>
              <Button
                label={region.label[locale]}
                selected={points.some((p) => p.view === view && p.region === region.id)}
                onPress={() => toggle(region.id)}
              />
            </View>
          ))}
        </View>
      )}
      <Button label={t.clear} onPress={() => onChange([])} />
    </Stack>
  );
}
