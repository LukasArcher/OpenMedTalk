import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import locales from '../packages/translations/data/locales.v1.json';

const sources = [
  [
    'countries.json',
    'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_0_countries.geojson',
    '3e458fc036ad0a66411f2c1e6cac49c5d7bfb81cb1123bc513b22511a2b7fdeb',
  ],
  [
    'territoryInfo.json',
    'https://raw.githubusercontent.com/unicode-org/cldr-json/48.0.0/cldr-json/cldr-core/supplemental/territoryInfo.json',
    'b50369a0e1f5434c942dfe45064b39f488604ca0cedac5117e993248c19f2c0a',
  ],
] as const;
type Point = [number, number];
type Feature = {
  properties: Record<string, string>;
  geometry: { type: string; coordinates: Point[][] | Point[][][] };
};
function simplify(points: Point[]): Point[] {
  if (points.length <= 4) return points;
  const first = points[0]!,
    last = points.at(-1)!;
  let distance = 0,
    index = 0;
  const dx = last[0] - first[0],
    dy = last[1] - first[1];
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i]!;
    const t =
      dx || dy
        ? Math.max(
            0,
            Math.min(1, ((p[0] - first[0]) * dx + (p[1] - first[1]) * dy) / (dx * dx + dy * dy)),
          )
        : 0;
    const d = Math.hypot(p[0] - first[0] - t * dx, p[1] - first[1] - t * dy);
    if (d > distance) {
      distance = d;
      index = i;
    }
  }
  return distance > 0.035
    ? [...simplify(points.slice(0, index + 1)).slice(0, -1), ...simplify(points.slice(index))]
    : [first, last];
}
async function main() {
  const texts = await Promise.all(
    sources.map(async ([file, url]) => {
      try {
        return readFileSync(`artifacts/map-sources/${file}`, 'utf8');
      } catch {
        const response = await fetch(url);
        if (!response.ok) throw new Error(url);
        return response.text();
      }
    }),
  );
  texts.forEach((text, i) => {
    if (createHash('sha256').update(text).digest('hex') !== sources[i]![2])
      throw new Error(`Changed geography source: ${sources[i]![0]}`);
  });
  const features = (JSON.parse(texts[0]!) as { features: Feature[] }).features;
  const territories = JSON.parse(texts[1]!).supplemental.territoryInfo as Record<
    string,
    { languagePopulation?: Record<string, unknown> }
  >;
  const countries = features.map(({ properties: p, geometry }) => {
    const code = /^[A-Z]{2}$/.test(p.ISO_A2_EH!) ? p.ISO_A2_EH! : `NE-${p.ADM0_A3}`;
    const polygons = (
      geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
    ) as Point[][][];
    return {
      id: p.ADM0_A3!,
      code,
      name: p.ADMIN!,
      polygons: polygons.map((poly) =>
        poly.map((ring) => {
          const simplified = simplify(ring);
          return (simplified.length < 4 ? ring : simplified).map(([x, y]) => [
            Math.round((x + 180) * 200) / 100,
            Math.round((90 - y) * 200) / 100,
          ]);
        }),
      ),
    };
  });
  // CLDR's generic Kurdish is Northern Kurdish; Arabic-script Kurdish is Sorani.
  const aliases: Record<string, string> = {
    'fa-IR': 'fa',
    prs: 'fa',
    kmr: 'ku',
    'zh-Hans': 'zh',
    'yue-Hant': 'yue',
  };
  const countryLanguages = Object.fromEntries(
    Object.entries(territories).map(([code, territory]) => {
      const spoken = Object.keys(territory.languagePopulation ?? {});
      return [
        code,
        locales
          .filter(
            (l) =>
              l.developmentAvailable &&
              spoken.some((language) => {
                if (l.id === 'prs') return code === 'AF' && language === 'fa';
                if (l.id === 'fa-IR' && code === 'AF') return false;
                if (l.id === 'ckb') return language === 'ckb' || language === 'ku_Arab';
                if (l.id === 'kmr') return language === 'ku' || language === 'ku_Latn';
                return language.split('_')[0] === (aliases[l.id] ?? l.id);
              }),
          )
          .map((l) => l.id),
      ];
    }),
  );
  // Disputed map units retain distinct outlines, without implying sovereignty.
  countryLanguages['NE-SOL'] = ['so', 'ar'];
  countryLanguages['NE-CYN'] = ['tr', 'el'];
  countryLanguages['NE-KAS'] = [];
  const uiLocales = locales.filter((l) => l.developmentAvailable);
  const codes = [...new Set([...Object.keys(territories), ...countries.map((c) => c.code)])];
  const names = Object.fromEntries(
    uiLocales.map((l) => {
      const display = new Intl.DisplayNames([l.id], { type: 'region' });
      return [
        l.id,
        Object.fromEntries(
          codes.map((code) => [
            code,
            code.startsWith('NE-')
              ? countries.find((c) => c.code === code)!.name
              : display.of(code)!,
          ]),
        ),
      ];
    }),
  );
  writeFileSync(
    'packages/geography/world.v1.json',
    JSON.stringify({ countries, countryLanguages, names }) + '\n',
  );
  writeFileSync(
    'packages/geography/license.v1.json',
    JSON.stringify(
      { text: readFileSync('packages/geography/UNICODE-LICENSE.txt', 'utf8') },
      null,
      2,
    ) + '\n',
  );
  writeFileSync(
    'packages/geography/sources.v1.json',
    JSON.stringify(
      sources.map(([, url], i) => ({
        url,
        sha256: createHash('sha256').update(texts[i]!).digest('hex'),
      })),
      null,
      2,
    ) + '\n',
  );
}
void main();
