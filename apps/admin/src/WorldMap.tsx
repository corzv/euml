// Mapa de visitantes (calca del PlaceMap de hyperhub): tierra real del mundo con fronteras sobre una retícula punteada,
// los países con visitas en un tono más oscuro y un punto por ciudad del tamaño de sus visitantes. Los puntos que se
// enciman se agrupan en una burbuja con su número. La proyección encuadra los puntos ("Ajustar": Mercator si caben en
// una región, Natural Earth si cruzan medio mundo) o muestra el mundo entero. El mapa (world-atlas 1:110m) va en su
// propio chunk: no se piden teselas a nadie.
import { useEffect, useMemo, useState } from 'react';
import { geoContains, geoMercator, geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { Feature, FeatureCollection, Geometry, MultiLineString } from 'geojson';
import { countryName, fmt } from './api';
import { useWidth } from './charts';

export interface Point { city: string | null; country: string | null; lat: number; lon: number; es?: number; en?: number; other?: number; visitors: number }
export interface CountryRow { country: string; visitors: number; es: number; en: number }
export type LangFilter = 'all' | 'es' | 'en' | 'other';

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
function useWorld() {
  const [w, setW] = useState<World | null | false>(world);
  useEffect(() => {
    if (world) return;
    let on = true;
    loadWorld().then((x) => on && setW(x), () => on && setW(false));
    return () => { on = false; };
  }, []);
  return w;
}

const valueOf = (p: Point, f: LangFilter) => (f === 'all' ? p.visitors : (p[f] ?? 0));
type Cluster = { x: number; y: number; v: number; names: { label: string; v: number }[] };

export function WorldMap({ points, countries = [], filter = 'all', height = 380, mode = 'fit', minSpan = 30, compact }: {
  points: Point[]; countries?: CountryRow[]; filter?: LangFilter; height?: number; mode?: 'fit' | 'world'; minSpan?: number; compact?: boolean;
}) {
  const [ref, width] = useWidth<HTMLDivElement>(720);
  const w = useWorld();
  const [tip, setTip] = useState<{ x: number; y: number; title: string; lines: string[] } | null>(null);
  const pad = compact ? 14 : 24;

  const grid = useMemo(() => {
    let d = '';
    for (let gx = 14; gx < width; gx += 22) d += `M${gx} 0V${height}`;
    for (let gy = 11; gy < height; gy += 22) d += `M0 ${gy}H${width}`;
    return d;
  }, [width, height]);

  const drawn = useMemo(() => {
    if (!w) return null;
    const pts = points.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon) && valueOf(p, filter) > 0);
    const lons = pts.map((p) => p.lon), lats = pts.map((p) => p.lat);
    const span = pts.length ? Math.max(...lons) - Math.min(...lons) : 360;
    const wide = mode === 'world' || !pts.length || span > 90;
    let proj;
    if (wide) {
      const target = mode === 'fit' && pts.length && span < 200 ? { type: 'MultiPoint' as const, coordinates: pts.map((p) => [p.lon, p.lat]) } : { type: 'Sphere' as const };
      proj = geoNaturalEarth1().fitExtent([[pad, pad], [width - pad, height - pad]], target);
    } else {
      const cx = (Math.min(...lons) + Math.max(...lons)) / 2, cy = (Math.min(...lats) + Math.max(...lats)) / 2, half = minSpan / 2;
      const corners: [number, number][] = [[cx - half, cy], [cx + half, cy], [cx, Math.max(-80, cy - half / 2)], [cx, Math.min(80, cy + half / 2)]];
      proj = geoMercator().fitExtent([[pad, pad], [width - pad, height - pad]], { type: 'MultiPoint', coordinates: [...pts.map((p) => [p.lon, p.lat] as [number, number]), ...corners] });
    }
    proj.clipExtent([[-1, -1], [width + 1, height + 1]]);
    const path = geoPath(proj);
    // Países con visitas: un tono más oscuro según su total.
    const byCc = new Map(countries.map((c) => [c.country, filter === 'all' ? c.visitors : filter === 'other' ? Math.max(0, c.visitors - c.es - c.en) : c[filter]]));
    const cmax = Math.max(1, ...byCc.values());
    const shaded = w.countries.flatMap((f) => {
      const cc = NUM_TO_A2[String(f.id ?? '')];
      const v = cc ? byCc.get(cc) ?? 0 : 0;
      return v ? [{ d: path(f) ?? '', o: 0.35 + 0.65 * Math.sqrt(v / cmax), cc: cc!, v }] : [];
    });
    // Si no hay tabla de países, se resalta el país del punto más pesado.
    const topPt = pts.length ? pts.reduce((a, p) => (valueOf(p, filter) > valueOf(a, filter) ? p : a)) : null;
    const hi = !countries.length && topPt ? w.countries.find((c) => geoContains(c, [topPt.lon, topPt.lat])) : null;
    // Agrupar: de mayor a menor, un punto se suma a la burbuja que ya lo toca.
    const tot = pts.reduce((a, p) => a + valueOf(p, filter), 0) || 1;
    const maxR = wide ? (compact ? 11 : 15) : 18;
    const rad = (v: number) => (pts.length === 1 ? 7 : Math.min(maxR, 3 + Math.sqrt(v / tot) * maxR * 1.2));
    const cl: Cluster[] = [];
    for (const p of [...pts].sort((a, b) => valueOf(b, filter) - valueOf(a, filter))) {
      const q = proj([p.lon, p.lat]);
      if (!q) continue;
      const v = valueOf(p, filter);
      const label = `${p.city ?? 'Sin ciudad'}${p.country ? `, ${countryName(p.country)}` : ''}`;
      const hit = cl.find((c) => Math.hypot(c.x - q[0], c.y - q[1]) < Math.max(8, rad(c.v) * 0.9));
      if (hit) {
        hit.x = (hit.x * hit.v + q[0] * v) / (hit.v + v);
        hit.y = (hit.y * hit.v + q[1] * v) / (hit.v + v);
        hit.v += v;
        hit.names.push({ label, v });
      } else cl.push({ x: q[0], y: q[1], v, names: [{ label, v }] });
    }
    return { land: path(w.land) ?? '', borders: path(w.borders) ?? '', shaded, hi: hi ? path(hi) ?? '' : '', cl, rad };
  }, [w, points, countries, filter, width, height, mode, minSpan, pad, compact]);

  const show = (e: React.PointerEvent, title: string, lines: string[]) => {
    const box = (e.currentTarget as SVGElement).ownerSVGElement!.getBoundingClientRect();
    setTip({ x: e.clientX - box.left, y: e.clientY - box.top, title, lines });
  };

  return (
    <div ref={ref} className={`map${compact ? ' compact' : ''}`} onPointerLeave={() => setTip(null)}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Mapa de visitantes por lugar">
        <path d={grid} className="map-grid" />
        {drawn ? (
          <>
            <path d={drawn.land} className="map-land" />
            {drawn.shaded.map((s) => (
              <path key={s.cc} d={s.d} className="map-has" style={{ fillOpacity: s.o }}
                onPointerMove={(e) => show(e, countryName(s.cc), [`${fmt(s.v)} visitantes`])} />
            ))}
            {drawn.hi && <path d={drawn.hi} className="map-has" style={{ fillOpacity: 0.6 }} />}
            <path d={drawn.borders} className="map-borders" />
            {drawn.cl.map((c, i) => {
              const r = drawn.rad(c.v);
              const n = c.names.length;
              return (
                <g key={i} className="map-pt" onPointerMove={(e) => show(e, n > 1 ? `${n} lugares` : c.names[0]!.label,
                  n > 1 ? [...c.names.slice(0, 5).map((x) => `${x.label}: ${fmt(x.v)}`), ...(n > 5 ? [`y ${n - 5} más`] : [])] : [`${fmt(c.v)} visitantes`])}>
                  <circle cx={c.x} cy={c.y} r={r + 5} className="map-halo" />
                  <circle cx={c.x} cy={c.y} r={r} className="map-dot" />
                  {n > 1 && r >= 8 && <text x={c.x} y={c.y + 3.5} textAnchor="middle" className="map-n">{n}</text>}
                </g>
              );
            })}
          </>
        ) : w === false ? (
          <text x={width / 2} y={height / 2} textAnchor="middle" className="ax">No se pudo cargar el mapa</text>
        ) : null}
      </svg>
      {tip && (
        <div className={`tip map-tip${tip.x > width * 0.7 ? ' left' : ''}`} style={{ left: tip.x, top: tip.y }}>
          <b>{tip.title}</b>{tip.lines.map((l) => <span key={l}>{l}</span>)}
        </div>
      )}
    </div>
  );
}
