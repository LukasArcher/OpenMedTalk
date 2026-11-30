import { useMemo, useRef, useState } from 'react';
import { PanResponder, View, type GestureResponderEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import {
  countries,
  countryAt,
  polygonPath,
  initialView,
  constrainView,
  zoomView,
  type MapView,
  type Point,
} from '../../../../packages/geography/world';
import { useApp } from '../state/app-state';
import { IconButton } from './ui';

const paths = countries.map((c) => ({ ...c, path: polygonPath(c.polygons) }));
const touchSurface = { position: 'absolute', inset: 0, touchAction: 'none' } as const;
function touchInfo(event: GestureResponderEvent) {
  const touches = event.nativeEvent.touches;
  const a = touches[0],
    b = touches[1];
  return {
    count: touches.length,
    x: a ? (a.pageX + (b?.pageX ?? a.pageX)) / 2 : 0,
    y: a ? (a.pageY + (b?.pageY ?? a.pageY)) / 2 : 0,
    distance: a && b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : 0,
  };
}
function touchOrigin(event: GestureResponderEvent, width: number): Point {
  const a = event.nativeEvent.touches[0],
    b = event.nativeEvent.touches[1];
  return [
    ((a ? (a.locationX + (b?.locationX ?? a.locationX)) / 2 : event.nativeEvent.locationX) * 720) /
      width,
    ((a ? (a.locationY + (b?.locationY ?? a.locationY)) / 2 : event.nativeEvent.locationY) * 720) /
      width,
  ];
}
export function WorldMap({
  selected,
  onSelect,
}: {
  selected?: string;
  onSelect: (code: string) => void;
}) {
  const { colors, t } = useApp();
  const [width, setWidth] = useState(340);
  const pixelHeight = Math.max(320, width / 2);
  const height = (pixelHeight * 720) / width;
  const [view, setView] = useState<MapView>(() => initialView(height));
  const live = useRef(view);
  live.current = view;
  const gesture = useRef<{
    info: ReturnType<typeof touchInfo>;
    view: MapView;
    moved: boolean;
    origin: Point;
  } | null>(null);
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (event) => {
          gesture.current = {
            info: touchInfo(event),
            view: live.current,
            moved: false,
            origin: touchOrigin(event, width),
          };
        },
        onPanResponderMove: (event) => {
          const start = gesture.current;
          if (!start) return;
          const next = touchInfo(event);
          if (next.count !== start.info.count) {
            gesture.current = {
              ...start,
              info: next,
              view: live.current,
              moved: true,
              origin: touchOrigin(event, width),
            };
            return;
          }
          const dx = next.x - start.info.x,
            dy = next.y - start.info.y;
          if (Math.hypot(dx, dy) > 5 || next.count > 1) start.moved = true;
          const zoomed =
            start.info.distance && next.distance
              ? zoomView(start.view, next.distance / start.info.distance, height, start.origin)
              : start.view;
          setView(
            constrainView(
              {
                ...zoomed,
                x: zoomed.x - (dx * 720) / width / zoomed.zoom,
                y: zoomed.y - (dy * 720) / width / zoomed.zoom,
              },
              height,
            ),
          );
        },
        onPanResponderRelease: (event) => {
          const start = gesture.current;
          gesture.current = null;
          if (!start || start.moved) return;
          const v = live.current;
          const country = countryAt([
            v.x + (event.nativeEvent.locationX * 720) / width / v.zoom,
            v.y + (event.nativeEvent.locationY * 720) / width / v.zoom,
          ]);
          if (country) onSelect(country.code);
        },
        onPanResponderTerminate: () => {
          gesture.current = null;
        },
      }),
    [width, height, onSelect],
  );
  return (
    <View style={{ gap: 8 }}>
      <View
        testID="world-map"
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0 && w !== width) {
            setWidth(w);
            setView(initialView((Math.max(320, w / 2) * 720) / w));
          }
        }}
        style={{
          height: pixelHeight,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: 12,
          backgroundColor: colors.background,
        }}
      >
        <Svg
          width="100%"
          height="100%"
          viewBox={`${view.x} ${view.y} ${720 / view.zoom} ${height / view.zoom}`}
        >
          {paths.map((c) => (
            <Path
              key={c.id}
              d={c.path}
              fill={selected === c.code ? colors.brandSoft : colors.surface}
              stroke={selected === c.code ? colors.brand : colors.secondary}
              strokeWidth={0.65 / view.zoom}
              fillRule="evenodd"
            />
          ))}
        </Svg>
        <View {...responder.panHandlers} style={touchSurface} accessible={false} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
        <IconButton
          label={`${t.worldMap}: ${t.decrease}`}
          icon="remove-outline"
          onPress={() => setView((v) => zoomView(v, 1 / 1.8, height))}
        />
        <IconButton
          label={`${t.worldMap}: ${t.increase}`}
          icon="add-outline"
          onPress={() => setView((v) => zoomView(v, 1.8, height))}
        />
        <IconButton
          label={t.reset}
          icon="refresh-outline"
          onPress={() => setView(initialView(height))}
        />
      </View>
    </View>
  );
}
