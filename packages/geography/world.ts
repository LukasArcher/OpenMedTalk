import data from './world.v1.json';
import { availableLocales } from '../translations/locales';
import type { Locale } from '../schema/types';

export type Point = readonly [number, number];
export type Country = { id: string; code: string; name: string; polygons: number[][][][] };
export const countries: Country[] = data.countries;
const names: Record<string, Record<string, string>> = data.names;
const languages: Record<string, string[]> = data.countryLanguages;
export const countryCodes = Object.keys(names.en!);
export function countryName(code: string, locale: Locale) {
  return names[locale]?.[code] ?? names.en?.[code] ?? code;
}
export function countryLocales(code: string): Locale[] {
  return availableLocales.filter((l) => languages[code]?.includes(l.id)).map((l) => l.id as Locale);
}
export function polygonPath(polygons: Country['polygons']) {
  return polygons
    .map((poly) => poly.map((ring) => `M${ring.map((p) => p.join(',')).join('L')}Z`).join(''))
    .join('');
}
function inRing([x, y]: Point, ring: number[][]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]!,
      b = ring[j]!;
    if (a[1]! > y !== b[1]! > y && x < ((b[0]! - a[0]!) * (y - a[1]!)) / (b[1]! - a[1]!) + a[0]!)
      inside = !inside;
  }
  return inside;
}
export function countryAt(point: Point): Country | undefined {
  return countries.find((c) =>
    c.polygons.some(
      (poly) => inRing(point, poly[0]!) && !poly.slice(1).some((hole) => inRing(point, hole)),
    ),
  );
}
export type MapView = { x: number; y: number; zoom: number };
export function initialView(height: number): MapView {
  return { x: 0, y: (360 - height) / 2, zoom: 1 };
}
export function constrainView(view: MapView, height: number): MapView {
  const zoom = Math.max(1, Math.min(24, view.zoom));
  const top = Math.min(0, (360 - height) / 2);
  const bottom = Math.max(360, (360 + height) / 2);
  return {
    zoom,
    x: Math.max(0, Math.min(720 - 720 / zoom, view.x)),
    y: Math.max(top, Math.min(bottom - height / zoom, view.y)),
  };
}
export function zoomView(
  view: MapView,
  factor: number,
  height: number,
  anchor: Point = [360, height / 2],
): MapView {
  const zoom = Math.max(1, Math.min(24, view.zoom * factor));
  return constrainView(
    {
      zoom,
      x: view.x + anchor[0] / view.zoom - anchor[0] / zoom,
      y: view.y + anchor[1] / view.zoom - anchor[1] / zoom,
    },
    height,
  );
}
