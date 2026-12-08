// Mapa de visitantes: países sombreados por visitantes (tinta, de claro a oscuro) y un punto por ciudad, del tamaño de
// sus visitantes y del color de su idioma. El mapa (world-atlas, Natural Earth 1:110m) va en el bundle: no se piden
// teselas a nadie. Filtro por idioma arriba; la tabla de países de al lado lleva las cifras exactas.
import { useMemo, useState } from 'react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { FeatureCollection, Geometry } from 'geojson';
import world from 'world-atlas/countries-110m.json';
import { countryName, flag, fmt } from './api';

export interface Point { city: string | null; country: string | null; lat: number; lon: number; es: number; en: number; other: number; visitors: number }
export interface CountryRow { country: string; visitors: number; es: number; en: number }
export type LangFilter = 'all' | 'es' | 'en' | 'other';

// ISO numérico (world-atlas) → alfa-2 (Vercel), solo los que hacen falta para sombrear; los demás quedan sin tono.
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

const W = 960, H = 470;
const countries = feature(world as unknown as Topology, (world as unknown as Topology).objects.countries as GeometryCollection) as unknown as FeatureCollection<Geometry, { name: string }>;
const projection = geoNaturalEarth1().fitExtent([[8, 8], [W - 8, H - 8]], countries);
const path = geoPath(projection);
const shapes = countries.features.map((f) => ({ id: String(f.id ?? ''), name: f.properties.name, d: path(f) ?? '' }));

const count = (p: Point, f: LangFilter) => (f === 'all' ? p.visitors : p[f]);
/** El idioma con más visitantes en ese punto. */
const dominant = (p: Point): 'es' | 'en' | 'other' => (p.es >= p.en && p.es >= p.other ? 'es' : p.en >= p.other ? 'en' : 'other');

export function WorldMap({ points, countries: rows, filter }: { points: Point[]; countries: CountryRow[]; filter: LangFilter }) {
  const [tip, setTip] = useState<{ x: number; y: number; title: string; lines: string[] } | null>(null);
  const byCountry = useMemo(() => new Map(rows.map((r) => [r.country, r])), [rows]);
  const cval = (cc: string | undefined) => {
    const r = cc ? byCountry.get(cc) : undefined;
    if (!r) return 0;
    return filter === 'all' ? r.visitors : filter === 'other' ? Math.max(0, r.visitors - r.es - r.en) : r[filter];
  };
  const cmax = Math.max(1, ...rows.map((r) => cval(r.country)));
  const visible = points.filter((p) => count(p, filter) > 0);
  const pmax = Math.max(1, ...visible.map((p) => count(p, filter)));
  const show = (e: React.PointerEvent, title: string, lines: string[]) => {
    const box = (e.currentTarget as SVGElement).ownerSVGElement!.getBoundingClientRect();
    setTip({ x: ((e.clientX - box.left) / box.width) * 100, y: ((e.clientY - box.top) / box.height) * 100, title, lines });
  };
  return (
    <div className="map">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Mapa de visitantes por país y ciudad" onPointerLeave={() => setTip(null)}>
        <g className="land">
          {shapes.map((s) => {
            const cc = NUM_TO_A2[s.id];
            const v = cval(cc);
            return (
              <path key={s.id + s.name} d={s.d} style={v ? { fillOpacity: 0.14 + 0.5 * Math.sqrt(v / cmax) } : undefined} className={v ? 'has' : ''}
                onPointerMove={(e) => show(e, `${flag(cc)} ${cc ? countryName(cc) : s.name}`, v ? [`${fmt(v)} visitantes`] : ['Sin visitas'])} />
            );
          })}
        </g>
        <g className="dots">
          {visible.sort((a, b) => count(b, filter) - count(a, filter)).map((p) => {
            const [x, y] = projection([p.lon, p.lat]) ?? [0, 0];
            const v = count(p, filter);
            return (
              <circle key={`${p.lat},${p.lon},${p.city}`} cx={x} cy={y} r={3 + 13 * Math.sqrt(v / pmax)} className={`dot ${filter === 'all' ? dominant(p) : filter}`}
                onPointerMove={(e) => show(e, `${flag(p.country)} ${p.city ?? 'Ciudad desconocida'}, ${countryName(p.country)}`,
                  [`${fmt(p.visitors)} visitantes`, `Español ${fmt(p.es)}, inglés ${fmt(p.en)}${p.other ? `, otro ${fmt(p.other)}` : ''}`])} />
            );
          })}
        </g>
      </svg>
      {tip && <div className="tip map-tip" style={{ left: `${tip.x}%`, top: `${tip.y}%` }}><b>{tip.title}</b>{tip.lines.map((l) => <span key={l}>{l}</span>)}</div>}
      <div className="legend map-legend">
        <span className="lg es"><i />Español</span><span className="lg en"><i />Inglés</span><span className="lg other"><i />Otro idioma</span>
        <small>El tamaño es el número de visitantes; el tono del país, su total.</small>
      </div>
    </div>
  );
}
