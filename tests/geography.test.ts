import { expect, it } from 'vitest';
import {
  countries,
  countryAt,
  countryCodes,
  countryLocales,
  countryName,
  initialView,
  zoomView,
  constrainView,
} from '../packages/geography/world';
const point = (lon: number, lat: number) => [(lon + 180) * 2, (90 - lat) * 2] as const;
it('selects real country polygons, islands and small countries without selecting the ocean', () => {
  for (const [lon, lat, code] of [
    [9.5, 56, 'DK'],
    [2.35, 48.85, 'FR'],
    [15, 60, 'SE'],
    [69.17, 34.53, 'AF'],
    [179.4, -16.5, 'FJ'],
    [103.85, 1.3, 'SG'],
  ] as const) {
    expect(countryAt(point(lon, lat))?.code).toBe(code);
  }
  expect(countryAt(point(-30, 0))).toBeUndefined();
  expect(countryAt(point(28.23, -29.61))?.code).toBe('LS');
  expect(new Set(countries.map((c) => c.id)).size).toBe(countries.length);
  expect(countries.every((c) => countryCodes.includes(c.code))).toBe(true);
});
it('offers several available languages without guessing language from citizenship', () => {
  expect(countryLocales('AF')).toEqual(expect.arrayContaining(['prs', 'ps']));
  expect(countryLocales('AF')).not.toContain('fa-IR');
  expect(countryLocales('IQ')).toContain('ckb');
  expect(countryLocales('IQ')).not.toContain('kmr');
  expect(countryLocales('TR')).toContain('kmr');
  expect(countryLocales('GL')).toEqual(['da']);
  expect(countryLocales('ZZ')).toEqual([]);
  expect(countryName('DK', 'da')).toBe('Danmark');
  expect(countryName('DE', 'ar')).toBe('ألمانيا');
});
it('zooms around the tapped anchor and constrains pan and scale', () => {
  const height = 600,
    initial = initialView(height);
  const anchor = [300, 220] as const;
  const zoomed = zoomView(initial, 4, height, anchor);
  expect(zoomed.x + anchor[0] / zoomed.zoom).toBe(initial.x + anchor[0]);
  expect(zoomed.y + anchor[1] / zoomed.zoom).toBe(initial.y + anchor[1]);
  expect(zoomView(zoomed, 0.01, height)).toEqual(initial);
  expect(constrainView({ x: -999, y: 9999, zoom: 100 }, height)).toEqual({
    x: 0,
    y: 455,
    zoom: 24,
  });
  expect(constrainView({ x: 0, y: -50, zoom: 2 }, 320).y).toBe(0);
  expect(constrainView({ x: 0, y: 500, zoom: 2 }, 320).y).toBe(200);
});
