// El mundo de los mapas: los países de world-atlas (en su propio chunk, sin pedir teselas a nadie), la proyección fija
// del mapa grande de Tráfico con el encuadre de cada país, y el mapa chico de la ficha.
import { useEffect, useMemo, useState } from 'react';
import { geoContains, geoMercator, geoNaturalEarth1, geoPath, type GeoProjection } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { Feature, FeatureCollection, Geometry, MultiLineString } from 'geojson';
import { useWidth } from './ui';

// ISO numérico (world-atlas) → alfa-2, para sombrear los países con visitas.
const NUM_TO_A2: Record<string, string> = {
  '004': 'AF', '008': 'AL', '012': 'DZ', '024': 'AO', '032': 'AR', '036': 'AU', '040': 'AT', '050': 'BD', '056': 'BE', '068': 'BO',
  '076': 'BR', '100': 'BG', '104': 'MM', '116': 'KH', '120': 'CM', '124': 'CA', '144': 'LK', '152': 'CL', '156': 'CN', '170': 'CO',
  '180': 'CD', '188': 'CR', '191': 'HR', '192': 'CU', '203': 'CZ', '208': 'DK', '214': 'DO', '218': 'EC', '222': 'SV', '231': 'ET',
  '246': 'FI', '250': 'FR', '276': 'DE', '288': 'GH', '300': 'GR', '320': 'GT', '332': 'HT', '340': 'HN', '348': 'HU', '352': 'IS',
  '356': 'IN', '360': 'ID', '364': 'IR', '368': 'IQ', '372': 'IE', '376': 'IL', '380': 'IT', '384': 'CI', '388': 'JM', '392': 'JP',
  '398': 'KZ', '400': 'JO', '404': 'KE', '408': 'KP', '410': 'KR', '414': 'KW', '418': 'LA', '422': 'LB', '434': 'LY', '440': 'LT',
  '458': 'MY', '484': 'MX', '496': 'MN', '504': 'MA', '508': 'MZ', '524': 'NP', '528': 'NL', '554': 'NZ', '558': 'NI', '566': 'NG',
  '578': 'NO', '586': 'PK', '591': 'PA', '598': 'PG', '600': 'PY', '604': 'PE', '608': 'PH', '616': 'PL', '620': 'PT', '630': 'PR',
  '642': 'RO', '643': 'RU', '682': 'SA', '686': 'SN', '688': 'RS', '703': 'SK', '705': 'SI', '710': 'ZA', '716': 'ZW', '724': 'ES',
  '729': 'SD', '752': 'SE', '756': 'CH', '760': 'SY', '764': 'TH', '788': 'TN', '792': 'TR', '800': 'UG', '804': 'UA', '784': 'AE',
  '818': 'EG', '826': 'GB', '834': 'TZ', '840': 'US', '858': 'UY', '860': 'UZ', '862': 'VE', '704': 'VN', '887': 'YE', '894': 'ZM',
  '112': 'BY', '233': 'EE', '428': 'LV', '442': 'LU', '499': 'ME', '807': 'MK', '070': 'BA', '031': 'AZ', '051': 'AM', '268': 'GE',
  '417': 'KG', '762': 'TJ', '795': 'TM', '048': 'BH', '634': 'QA', '512': 'OM', '196': 'CY', '158': 'TW', '450': 'MG', '454': 'MW',
};

interface World { land: FeatureCollection; countries: Feature<Geometry>[]; borders: MultiLineString }
let world: World | null = null;
let loading: Promise<World> | null = null;
function loadWorld() {
  loading ??= import('world-atlas/countries-110m.json').then((m) => {
    const t = (m.default ?? m) as unknown as Topology<{ countries: GeometryCollection; land: GeometryCollection }>;
    world = {
      land: feature(t, t.objects.land) as unknown as FeatureCollection,
      countries: (feature(t, t.objects.countries) as unknown as FeatureCollection).features,
      borders: mesh(t, t.objects.countries, (a, b) => a !== b),
    };
    return world;
  });
  return loading;
}
export function useWorld() {
  const [w, setW] = useState<World | null | false>(world);
  useEffect(() => {
    if (world) return;
    let on = true;
    loadWorld().then((x) => on && setW(x), () => on && setW(false));
    return () => { on = false; };
  }, []);
  return w;
}

export const MW = 1000, MH = 470;
export type View = [number, number, number, number];
export interface Shape { cc: string; d: string; /** Solo el territorio principal: sin islas lejanas que alejen la vista. */ main: string; box: View }
export interface Atlas { proj: GeoProjection; land: string; borders: string; shapes: Map<string, Shape> }

export function atlasOf(w: World): Atlas {
  const proj = geoNaturalEarth1().fitExtent([[6, 6], [MW - 6, MH + 40]], { type: 'Sphere' });
  const path = geoPath(proj), shapes = new Map<string, Shape>();
  for (const f of w.countries) {
    const cc = NUM_TO_A2[String(f.id ?? '')], d = path(f);
    if (!cc || !d) continue;
    const rings = d.split('Z').filter(Boolean).map((s) => {
      const q = [...s.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const), xs = q.map((a) => a[0]), ys = q.map((a) => a[1]);
      const area = Math.abs(q.reduce((t, a, i) => { const b = q[(i + 1) % q.length]!; return t + a[0] * b[1] - b[0] * a[1]; }, 0));
      return { s: `${s}Z`, area, b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as View };
    }).sort((a, b) => b.area - a.area);
    const b = rings[0]!.b, mid = (z: View) => [(z[0] + z[2]) / 2, (z[1] + z[3]) / 2] as const, m0 = mid(b);
    const near = rings.filter((r) => { const m = mid(r.b); return Math.abs(m[0] - m0[0]) < 0.6 * (b[2] - b[0]) && Math.abs(m[1] - m0[1]) < 1.1 * (b[3] - b[1]); });
    shapes.set(cc, { cc, d, main: near.map((r) => r.s).join(''), box: [Math.min(...near.map((r) => r.b[0])), Math.min(...near.map((r) => r.b[1])), Math.max(...near.map((r) => r.b[2])), Math.max(...near.map((r) => r.b[3]))] });
  }
  return { proj, land: path(w.land) ?? '', borders: path(w.borders) ?? '', shapes };
}
export const WORLD: View = [0, 0, MW, MH];
export function viewOf(s: Shape): View {
  const b = s.box, w0 = Math.max(46, (b[2] - b[0]) * 1.7), h0 = Math.max((46 * MH) / MW, (b[3] - b[1]) * 1.35), w = Math.max(w0, (h0 * MW) / MH), h = (w * MH) / MW;
  return [(b[0] + b[2] - w) / 2, (b[1] + b[3] - h) / 2, w, h];
}

/** Un lugar en su región, con su país resaltado. */
export function PlaceMap({ lat, lon, label, height = 200 }: { lat: number; lon: number; label: string; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>(400), w = useWorld();
  const drawn = useMemo(() => {
    if (!w) return null;
    const proj = geoMercator().fitExtent([[0, 0], [width, height]], { type: 'MultiPoint', coordinates: [[lon - 13, lat], [lon + 13, lat], [lon, Math.max(-80, lat - 5)], [lon, Math.min(80, lat + 5)]] }).clipExtent([[-1, -1], [width + 1, height + 1]]);
    const path = geoPath(proj), here = w.countries.find((c) => geoContains(c, [lon, lat]));
    return { land: path(w.land) ?? '', borders: path(w.borders) ?? '', here: here ? path(here) ?? '' : '', at: proj([lon, lat]) };
  }, [w, lat, lon, width, height]);
  return (
    <div ref={ref} className="map" style={{ height }}>{drawn && <svg width={width} height={height} role="img" aria-label={label}>
      <path d={drawn.land} className="map-land" /><path d={drawn.here} className="map-has" /><path d={drawn.borders} className="map-borders" />
      {drawn.at && <><circle cx={drawn.at[0]} cy={drawn.at[1]} r="13" className="map-halo" /><circle cx={drawn.at[0]} cy={drawn.at[1]} r="7" className="map-dot"><title>{label}</title></circle></>}</svg>}</div>
  );
}
