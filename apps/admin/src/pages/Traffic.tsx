// Tráfico: de dónde vienen, qué leen y qué buscan en Google. Un país, un día o una fila filtran toda la página.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { countryName, dur, fmt, langName } from '../api';
import { Empty, Scene } from '../art';
import { came, dayName, knownFirst, section, sourceName, sum, uniq, useCrowd, type Soul } from '../crowd';
import { Icon } from '../icons';
import art from '../iso/traffic.svg?raw';
import { Box, Faces, Header, Ico, nameOf, personId, plural, Tabs, Wait } from '../kit';
import { openPerson } from '../nav';
import { avatarUri } from '../people';
import { Spark } from '../plot';
import { useLoad } from '../ui';
import { DEVICE } from '../visits';
import { atlasOf, MH, MW, useWorld, viewOf, WORLD, type Atlas, type Shape, type View } from '../world';

type Dim = 'path' | 'source' | 'city' | 'device' | 'browser' | 'os' | 'lang' | 'network';
type Filters = Partial<Record<Dim | 'country', string>>;
const DIM: [Dim, string][] = [['path', 'Páginas'], ['source', 'Origen'], ['city', 'Ciudad'], ['device', 'Equipo'], ['browser', 'Navegador'], ['os', 'Sistema'], ['lang', 'Idioma'], ['network', 'Red']];
const show = (k: Dim | 'country', v: string) => (k === 'country' ? countryName(v) : k === 'device' ? DEVICE[v] ?? 'Sin dato' : k === 'lang' ? langName(v) : v);
const web = (p: Soul, a: number, b: number) => p.visits.filter((v) => !v.app && v.d >= a && v.d < b);
const value = (p: Soul, k: Dim | 'country', a: number, b: number): string[] => (k === 'path' ? uniq(web(p, a, b).map((v) => v.path)) : [k === 'source' ? sourceName(p.source) : p[k] || 'Sin dato']);
const appUser = (p: Soul) => p.visits.some((v) => v.app);

// ---------------------------------------------------------------- mapa

interface City { key: string; name: string; x: number; y: number; people: Soul[] }
const cities = (a: Atlas, people: Soul[]) => {
  const m = new Map<string, City>();
  for (const p of people) {
    if (p.lat == null || p.lon == null) continue;
    const key = `${p.city}|${p.country}`, at = m.get(key);
    if (at) at.people.push(p); else { const xy = a.proj([Number(p.lon), Number(p.lat)]); if (xy) m.set(key, { key, name: p.city ?? countryName(p.country), x: xy[0], y: xy[1], people: [p] }); }
  }
  return [...m.values()].sort((x, y) => y.people.length - x.people.length);
};

function BigMap({ atlas, people, by, country, onPick }: { atlas: Atlas; people: Soul[]; by: Map<string, Soul[]>; country?: string; onPick: (cc: string | null) => void }) {
  const [view, setView] = useState<View>(WORLD), now = useRef<View>(WORLD);
  const shape = country ? atlas.shapes.get(country) : undefined;
  useEffect(() => {
    const from = now.current, to = shape ? viewOf(shape) : WORLD;
    const put = (v: View) => { now.current = v; setView(v); };
    if (from.every((v, i) => Math.abs(v - to[i]!) < 0.01)) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { put(to); return; }
    // Se acerca de forma exponencial, como al hacer zoom con la rueda: la velocidad se siente pareja.
    const t0 = performance.now(), L = Math.log(to[2] / from[2]); let id = 0;
    const step = (t: number) => {
      const u = Math.min(1, (t - t0) / 850), e = u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2, w = from[2] * Math.exp(L * e), q = Math.abs(L) < 1e-6 ? e : (from[2] - w) / (from[2] - to[2]);
      const c = (i: 0 | 1) => (from[i] + from[(i + 2) as 2 | 3] / 2) * (1 - q) + (to[i] + to[(i + 2) as 2 | 3] / 2) * q, h = (w * MH) / MW;
      put([c(0) - w / 2, c(1) - h / 2, w, h]);
      if (u < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [shape]);
  const k = view[2] / MW, near = !!shape && Math.abs(view[2] - viewOf(shape)[2]) < 1, top = Math.max(1, ...[...by.values()].map((a) => a.length));
  const grid = useMemo(() => { let d = ''; for (let x = 14; x < MW; x += 22) d += `M${x} 0V${MH}`; for (let y = 11; y < MH; y += 22) d += `M0 ${y}H${MW}`; return d; }, []);
  return (
    <div className={`map2${shape ? ' z' : ''}`}>
      <svg viewBox={view.map((v) => v.toFixed(2)).join(' ')} role="img" aria-label="Mapa de visitantes">
        <path className="gr" d={grid} /><path className="land" d={atlas.land} />
        {[...by].map(([cc, a]) => { const s = atlas.shapes.get(cc); return s && <path key={cc} className={`has${cc === country ? ' on' : ''}`} style={{ fillOpacity: 0.45 + 0.55 * Math.sqrt(a.length / top) }} d={s.d} onClick={() => onPick(cc === country ? null : cc)}><title>{`${countryName(cc)}: ${plural(a.length, 'persona', 'personas')}`}</title></path>; })}
        <path className="bd" d={atlas.borders} />
        {cities(atlas, people).slice(0, 80).map((c) => {
          const n = c.people.length, r = 3.5 + Math.min(16, Math.sqrt(n) * 2.6), faces = knownFirst(c.people).slice(0, 6);
          return <g key={c.key} transform={`translate(${c.x} ${c.y}) scale(${k})`}><circle className="halo" r={r + 5} /><circle className="dot" r={r}><title>{`${c.name}: ${n}`}</title></circle>{n > 1 && <text className="mn" y="3.2">{n}</text>}
            {near && c.people[0]!.country === country && <g className="citylab"><text y={r + 18}>{c.name}</text>{faces.map((p, i) => <g key={p.who} className="tap" transform={`translate(${-faces.length * 12 + i * 24} ${-r - 34})`} onClick={() => openPerson(personId(p))}><circle cx="12" cy="12" r="12.5" fill="var(--sheet)" stroke="var(--ink)" /><image href={avatarUri(personId(p))} width="24" height="24" /><title>{nameOf(p)}</title></g>)}</g>}</g>;
        })}
      </svg>
      {country && <button type="button" className="btn backw" onClick={() => onPick(null)}>Volver al mundo</button>}
      {!people.length && <div className="over"><Empty art="visits" title="Nadie en el mapa"><p>Ninguna visita cumple estos filtros.</p></Empty></div>}
    </div>
  );
}

function Silhouette({ shape, atlas, people }: { shape: Shape; atlas: Atlas; people: Soul[] }) {
  const b = shape.box, s = Math.max(b[2] - b[0], b[3] - b[1]) * 1.12, x = (b[0] + b[2] - s) / 2, y = (b[1] + b[3] - s) / 2;
  return <svg viewBox={`${x} ${y} ${s} ${s}`} aria-hidden="true"><path className="silp" d={shape.main} />{cities(atlas, people).map((c) => <circle key={c.key} cx={c.x} cy={c.y} r={s * (0.032 + 0.012 * Math.min(5, Math.sqrt(c.people.length)))} fill="var(--ink)" stroke="var(--sheet)" strokeWidth={s * 0.018} />)}</svg>;
}

function Countries({ atlas, by, country, days, onPick }: { atlas: Atlas; by: Map<string, Soul[]>; country?: string; days: number; onPick: (cc: string | null) => void }) {
  const list = [...by].sort((a, b) => b[1].length - a[1].length), total = sum(list.map(([, a]) => a.length)), here = country ? by.get(country) : undefined, shape = country ? atlas.shapes.get(country) : undefined;
  if (country && here) {
    const towns = new Map<string, Soul[]>(), seen = new Map<string, number>();
    for (const p of here) { const c = p.city ?? 'Ciudad sin identificar'; towns.set(c, [...(towns.get(c) ?? []), p]); for (const s of uniq(web(p, 0, days).map((v) => section(v.path)))) seen.set(s, (seen.get(s) ?? 0) + 1); }
    return <div className="pais"><div className="ph">{shape && <Silhouette shape={shape} atlas={atlas} people={here} />}<div><h2>{countryName(country)}</h2><p>{here.length} de {plural(total, 'persona', 'personas')}</p><p>{here.filter((p) => p.user_id).length} con cuenta, {here.filter(appUser).length} abrieron el editor</p></div></div>
      {[...towns].sort((a, b) => b[1].length - a[1].length).slice(0, 5).map(([c, a]) => <div className="ciu" key={c}><b>{c}</b><small>{uniq(a.map((p) => p.network ?? 'Red sin identificar')).slice(0, 2).join(', ')}</small><Faces people={knownFirst(a)} max={8} /></div>)}
      {towns.size > 5 && <small>Y {towns.size - 5} ciudades más</small>}
      <div className="ciu"><b>Qué vieron</b><p className="muted">{[...seen].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([s, n]) => `${s} (${n})`).join(', ')}</p></div></div>;
  }
  if (!list.length) return <Empty art="places" title="Ningún país"><p>Quita algún filtro para volver a ver de dónde vienen.</p></Empty>;
  return <div className="paises">{list.slice(0, 8).map(([cc, a]) => { const s = atlas.shapes.get(cc); return <button type="button" key={cc} onClick={() => onPick(cc)}>{s ? <Silhouette shape={s} atlas={atlas} people={a} /> : <span className="cc">{cc}</span>}<b>{a.length}</b><span>{countryName(cc)}</span><small>{plural(uniq(a.map((p) => p.city)).length, 'ciudad', 'ciudades')}</small></button>; })}</div>;
}

// ---------------------------------------------------------------- Google

interface Search { from: string; to: string; days: number; rows: { q: string; page: string; clicks: number; impressions: number; position: number; before: number | null }[] }
type Part<T> = { state: 'ok'; data: T } | { state: 'off' } | { state: 'error'; error: string; message: string };
const advice = (r: Search['rows'][number]) => {
  const rate = (r.clicks / Math.max(1, r.impressions)) * 100;
  if (r.position <= 3 && rate >= 8) return 'Está arriba y la gente entra. No hace falta cambiar nada.';
  if (r.position <= 10 && rate < 3) return 'Aparece en la primera página y casi nadie entra. El título o la descripción no responden lo que buscan.';
  if (r.position <= 10) return 'Está en la primera página. Un título con las mismas palabras que escriben puede subirla.';
  if (r.position <= 20) return 'Está en la segunda página, que casi nadie abre. Le falta contenido propio sobre esto o enlaces desde otras páginas.';
  return 'Muy lejos de los primeros lugares. Solo vale la pena si el tema importa para eUML.';
};
function Google({ days }: { days: number }) {
  const { data, error } = useLoad<Part<Search>>('/admin/search', { days });
  const [q, setQ] = useState<string | null>(null);
  if (!data) return <Wait error={error} />;
  if (data.state === 'off') return <Empty art="unplugged" row title="Falta conectar Search Console" action={<a className="btn p" href="https://search.google.com/search-console" target="_blank" rel="noreferrer">Abrir Search Console</a>}><p>Con la llave de la cuenta de servicio en <code>GOOGLE_SEARCH_KEY</code>, aquí se verá qué escribe la gente antes de llegar y en qué lugar aparece euml.dev.</p></Empty>;
  if (data.state === 'error') return data.error === 'google_no_access'
    ? <Empty art="unplugged" row title="Search Console no reconoce la cuenta" action={<a className="btn p" href="https://search.google.com/search-console/users" target="_blank" rel="noreferrer">Abrir usuarios y permisos</a>}><p>La llave funciona, pero falta agregar la cuenta de servicio como usuario con permiso Restringido en la propiedad euml.dev.</p></Empty>
    : <Empty art="error" row title="Google no respondió"><p>{data.message}</p></Empty>;
  const rows = [...data.data.rows].sort((a, b) => b.impressions - a.impressions).slice(0, 10).sort((a, b) => a.position - b.position);
  if (!rows.length) return <Empty art="search" row title="Google todavía no muestra euml.dev"><p>No hay búsquedas del {data.data.from} al {data.data.to}. Google publica estos datos con dos o tres días de retraso, y oculta las búsquedas que hizo muy poca gente.</p></Empty>;
  const r = rows.find((x) => x.q === q) ?? rows[0]!, path = r.page.replace(/^https?:\/\/[^/]+/, '') || '/';
  return (
    <div className="gg"><div className="lad"><div className="ladh"><span>Lo que escriben</span><span className="pgs"><em>Primera página</em><em>Segunda página</em></span><span className="r">Entraron</span></div>
      {rows.map((x) => { const n = Math.round(x.position), b = x.before === null ? null : Math.round(x.before); return (
        <button type="button" key={x.q} aria-pressed={x.q === r.q} onClick={() => setQ(x.q)}><span className="qq"><Icon name="search" /><span>{x.q}</span></span>
          <span className="slots" role="img" aria-label={`Lugar ${n}${b ? `, antes ${b}` : ''}`}>{Array.from({ length: 20 }, (_, i) => i + 1).map((s) => <i key={s} className={s === n || (n > 20 && s === 20) ? 'on' : s === b ? 'was' : b && s > Math.min(n, b) && s < Math.max(n, b) ? 'btw' : ''}>{s === n || (n > 20 && s === 20) ? n : ''}</i>)}</span>
          <span className="r"><b className="n">{fmt(x.clicks)}</b> <small>de {fmt(x.impressions)}</small></span></button>); })}
      <small className="leg"><i className="was" /> Dónde estaba en el periodo anterior <i className="on" /> Dónde está ahora</small></div>
      <div className="snip"><h3>“{r.q}”</h3><div className="res"><small>euml.dev{path === '/' ? '' : path.replace(/\/$/, '').replace(/\//g, ' › ')}</small><b>{section(path)}</b><p><a className="lk" href={r.page} target="_blank" rel="noreferrer">Abrir la página que aparece</a></p></div><p className="say">{advice(r)}</p>
        <dl><dt>Veces que apareciste</dt><dd className="n">{fmt(r.impressions)}</dd><dt>Entraron</dt><dd className="n">{((r.clicks / Math.max(1, r.impressions)) * 100).toFixed(1)} de cada 100</dd><dt>Lugar promedio</dt><dd className="n">{r.position.toFixed(1)}</dd><dt>Antes</dt><dd className="n">{r.before === null ? 'No aparecía' : r.before.toFixed(1)}</dd></dl></div></div>
  );
}

// ---------------------------------------------------------------- pantallas y visitas apartadas

function Screens({ people }: { people: Soul[] }) {
  const m = new Map<string, number>();
  for (const p of people) if (/^\d+\s*x\s*\d+$/i.test(p.screen ?? '')) m.set(p.screen!.replace(/\s/g, ''), (m.get(p.screen!.replace(/\s/g, '')) ?? 0) + 1);
  const list = [...m].map(([k, n]) => { const [w, h] = k.split('x').map(Number) as [number, number]; return { w, h, n }; }).sort((a, b) => b.n - a.n);
  if (!list.length) return <Empty art="screens" title="Sin pantallas que medir"><p>El tamaño llega con cada visita al sitio.</p></Empty>;
  const top = list[0]!.n, shown = list.slice(0, list.length > 6 ? 5 : 6), rest = list.slice(shown.length);
  return <ul className="sizes">{shown.map((s) => <li key={`${s.w}x${s.h}`}><Device w={s.w} h={s.h} /><span><b>{deviceName(s.w, s.h)}</b><small>{s.w} x {s.h}</small></span><i style={{ width: `${(s.n / top) * 100}%` }} /><strong>{s.n}</strong></li>)}
    {rest.length > 0 && <li className="rest"><span className="dev" /><span><b>Otros {rest.length} tamaños</b><small>{rest.slice(0, 3).map((s) => `${s.w} x ${s.h}`).join(', ')}{rest.length > 3 ? '…' : ''}</small></span><i style={{ width: `${Math.min(100, (sum(rest.map((s) => s.n)) / top) * 100)}%` }} /><strong>{sum(rest.map((s) => s.n))}</strong></li>}</ul>;
}

const deviceName = (w: number, h: number) => (Math.min(w, h) <= 500 ? (w > h ? 'Celular acostado' : 'Celular') : w < 1100 ? 'Tableta' : w < 1700 ? 'Laptop' : w < 2200 ? 'Monitor' : 'Monitor grande');
/** El aparato a escala: todos comparten la misma, así se comparan de un vistazo. */
function Device({ w, h }: { w: number; h: number }) {
  const k = Math.min(0.031, 78 / w, 46 / h), a = w * k, b = h * k, x = (84 - a) / 2, y = 28 - b / 2, floor = y + b, desk = w >= 1700, lap = !desk && w >= 1100 && w > h;
  return <svg className="dev" viewBox="0 0 84 60" aria-hidden="true"><rect x={x} y={y} width={a} height={b} rx={Math.min(3.5, a / 5)} />{desk && <path d={`M42 ${floor}v5M33 ${floor + 5.5}h18`} />}{lap && <path d={`M${x - 5} ${floor + 3}h${a + 10}`} />}</svg>;
}

function Aside({ people, days, showing, onToggle }: { people: Soul[]; days: number; showing: boolean; onToggle: () => void }) {
  const all = people.filter((p) => came(p, 0, days, true)), sus = all.filter((p) => p.sus), real = all.filter((p) => !p.sus);
  if (!sus.length) return <Empty art="calm" row title="Ninguna visita dudosa"><p>Nadie entró desde un servidor ni con un navegador automatizado en este periodo.</p></Empty>;
  const twins = new Map<string, number>(); for (const p of sus) twins.set(`${p.screen}|${p.lang}`, (twins.get(`${p.screen}|${p.lang}`) ?? 0) + 1);
  const S: [string, string, (p: Soul) => boolean][] = [
    ['Cero segundos en la página', 'Una persona tarda al menos en leer el título.', (p) => web(p, 0, days).every((v) => !v.ms)],
    ['Una sola página', 'También pasa con gente que llega, lee y se va.', (p) => web(p, 0, days).length === 1],
    ['Entra desde un servidor', 'Centros de datos y VPN, no casas ni oficinas.', (p) => p.network_kind === 'hosting'],
    ['Un equipo calcado', 'La misma pantalla e idioma que otras diez apartadas.', (p) => (twins.get(`${p.screen}|${p.lang}`) ?? 0) > 10],
  ];
  const doubt = real.filter((p) => S.filter(([, , f]) => f(p)).length >= 3);
  return <><div className="apa"><Scene name="filter" tags={{ came: <><b>{all.length}</b> llegaron</>, drop: <><b>{sus.length}</b> apartadas</>, pass: <><b>{real.length}</b> personas</> }} />
    <div><h3>Parecen rastreadores, no gente</h3><p>Se apartan por traer un navegador automatizado o venir de un servidor. Las otras señales ayudan a revisar que no se cuele nadie real.</p><p>{doubt.length ? `${plural(doubt.length, 'persona contada como real tiene', 'personas contadas como reales tienen')} tres señales o más: conviene mirarlas.` : 'Ninguna persona contada como real junta tres señales.'}</p>{doubt.length > 0 && <Faces people={doubt} max={8} />}<div className="acts"><button type="button" className="btn" onClick={onToggle}>{showing ? 'Volver a apartarlas' : `Sumar las ${sus.length} a la página`}</button></div></div></div>
    <div className="sen">{S.map(([t, d, f]) => { const r = real.filter(f); return <div key={t}><b>{t}</b><small>{d}</small><p><b className="big2">{sus.filter(f).length}</b> <small>de {sus.length} apartadas</small></p><div className="also">{r.length ? <><small>También {plural(r.length, 'persona real', 'personas reales')}</small><Faces people={r} max={3} /></> : <small>Ninguna persona real</small>}</div></div>; })}</div></>;
}

// ---------------------------------------------------------------- la página

const Split = ({ a, b }: { a: number; b: number }) => <div className={`split${a + b ? '' : ' none'}`}><i style={{ flex: a || 0.01 }} /><i style={{ flex: b || 0.01 }} /></div>;

export function Traffic({ days }: { days: number }) {
  const { crowd, error } = useCrowd(days), world = useWorld();
  const atlas = useMemo(() => (world ? atlasOf(world) : null), [world]);
  const [f, setF] = useState<Filters>({}), [day, setDay] = useState<number | null>(null), [hide, setHide] = useState(true), [dim, setDim] = useState<Dim>('path');
  useEffect(() => setDay(null), [days]);
  if (!crowd) return <><Header title="Tráfico" text="De dónde vienen, qué leen y qué buscan." art={art} /><Wait error={error} /></>;
  const everyone = crowd.people, pool = (a: number, b: number, skip?: string) => everyone.filter((p) => (!hide || !p.sus) && web(p, a, b).some((v) => skip === 'day' || day === null || a > 0 || v.d === day) && (Object.entries(f) as [Dim | 'country', string][]).every(([k, v]) => k === skip || value(p, k, a, b).includes(v)));
  const ps = pool(0, days), prev = pool(days, days * 2), by = new Map<string, Soul[]>();
  for (const p of pool(0, days, 'country')) if (p.country) by.set(p.country, [...(by.get(p.country) ?? []), p]);
  const perDay = pool(0, days, 'day'), bars = Array.from({ length: days }, (_, i) => { const d = days - 1 - i; return { d, n: perDay.filter((p) => came(p, d, d + 1, true)).length }; }), top = Math.max(1, ...bars.map((b) => b.n));
  const views = ps.flatMap((p) => web(p, 0, days)), fresh = ps.filter((p) => p.first !== null && p.first < days), back = ps.filter((p) => uniq(p.visits.map((v) => v.d)).length > 1), one = ps.filter((p) => p.visits.filter((v) => v.d < days).length === 1);
  const ms = views.map((v) => v.ms).filter(Boolean).sort((a, b) => a - b), typical = ms[ms.length >> 1] ?? 0, bin = (m: number) => Math.min(11, Math.floor(m / 20_000)), hist = Array.from({ length: 12 }, (_, i) => ms.filter((m) => bin(m) === i).length), histTop = Math.max(1, ...hist);
  const oneAt = [...one.reduce((m, p) => { const k = web(p, 0, days)[0]?.path; return k ? m.set(k, (m.get(k) ?? 0) + 1) : m; }, new Map<string, number>())].sort((a, b) => b[1] - a[1])[0];
  const table = new Map<string, { people: Soul[]; before: number }>();
  for (const p of ps) for (const v of value(p, dim, 0, days)) { const r = table.get(v); if (r) r.people.push(p); else table.set(v, { people: [p], before: 0 }); }
  for (const p of prev) for (const v of value(p, dim, days, days * 2)) { const r = table.get(v); if (r) r.before++; }
  const rows = [...table].sort((a, b) => b[1].people.length - a[1].people.length), most = rows[0]?.[1].people.length ?? 1, sus = everyone.filter((p) => p.sus && came(p, 0, days, true)).length;
  const set = (k: Dim | 'country', v: string | null) => setF((o) => { const n = { ...o }; if (v === null || o[k] === v) delete n[k]; else n[k] = v; return n; }), clear = () => { setF({}); setDay(null); };
  const chips: [string, string, () => void][] = [...(Object.entries(f) as [Dim | 'country', string][]).map(([k, v]): [string, string, () => void] => [k, show(k, v), () => set(k, null)]), ...(day === null ? [] : [['day', dayName(day), () => setDay(null)] as [string, string, () => void]])];
  const kp = (title: string, value_: ReactNode, viz: ReactNode, note: ReactNode) => <div><span>{title}</span><b>{value_}</b>{viz}<small>{note}</small></div>;
  return (
    <>
      <Header title="Tráfico" text={`${plural(ps.length, 'persona', 'personas')} y ${plural(views.length, 'página vista', 'páginas vistas')} en ${days === 1 ? 'el último día' : `${days} días`}. Toca un país, un día o una fila: toda la página se filtra.`} art={art} />
      <div className="flt"><label className="sw"><input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} /> {sus ? `Apartar ${plural(sus, 'visita dudosa', 'visitas dudosas')}` : 'Apartar visitas dudosas (hoy no hay)'}</label>
        {chips.map(([k, v, off]) => <button type="button" className="chip" key={k} onClick={off} aria-label={`Quitar filtro ${v}`}>{v} <span>×</span></button>)}{chips.length > 1 && <button type="button" className="lk" onClick={clear}>Quitar todos</button>}{crowd.capped && <small>Solo las últimas 20,000 páginas.</small>}</div>
      <div className="g">
        <section className="c span8">{atlas ? <BigMap atlas={atlas} people={ps} by={by} country={f.country} onPick={(cc) => set('country', cc)} /> : world === false ? <Empty art="error" row title="No se pudo cargar el mapa"><p>Lo demás de la página funciona igual. Recarga para intentarlo otra vez.</p></Empty> : <Wait error={null} />}
          <div className="dayz"><div className="days">{bars.map((b) => <button key={b.d} type="button" aria-pressed={day === b.d} aria-label={`${dayName(b.d)}: ${plural(b.n, 'persona', 'personas')}`} title={`${dayName(b.d)}: ${plural(b.n, 'persona', 'personas')}`} onClick={() => setDay(day === b.d ? null : b.d)}><i style={{ height: `${(b.n / top) * 100}%` }} /></button>)}</div>
            <div className="ax"><span>{dayName(days - 1)}</span><span>Personas por día</span><span>Hoy</span></div></div></section>
        {f.country ? <section className="c span4"><div className="b">{atlas && <Countries atlas={atlas} by={by} country={f.country} days={days} onPick={(cc) => set('country', cc)} />}</div></section>
          : <Box span={4} title="Países" note="Toca uno para acercarte." className="col2">{atlas ? <Countries atlas={atlas} by={by} days={days} onPick={(cc) => set('country', cc)} /> : <Wait error={null} />}</Box>}
        <section className="c span12"><div className="kp k4">
          {kp('Llegaron por primera vez', <>{fresh.length} de {ps.length}</>, <Split a={fresh.length} b={ps.length - fresh.length} />, `${plural(ps.length - fresh.length, 'ya había venido', 'ya habían venido')} antes`)}
          {kp('Volvieron otro día', back.length, <Split a={back.length} b={ps.length - back.length} />, back.length ? <Faces people={knownFirst(back)} max={7} /> : 'Nadie repitió día en este periodo')}
          {kp('Tiempo típico en una página', ms.length ? dur(typical) : 'Sin dato', <div className="hrs lo">{hist.map((n, i) => <i key={i} className={ms.length && bin(typical) === i ? 'on' : ''} style={{ height: `${(n / histTop) * 100}%` }} />)}</div>, 'De 0 a 4 minutos')}
          {kp('Vieron una página y se fueron', one.length, <Split a={one.length} b={ps.length - one.length} />, oneAt ? <>Sobre todo en <code>{oneAt[0]}</code></> : 'Nadie se fue tan pronto')}
        </div></section>
        <section className="c span12"><header><h2>Explorar</h2><Tabs label="Ver por" value={dim} onChange={setDim} options={DIM} /></header>
          {!rows.length ? <Empty art={chips.length ? 'search' : 'origins'} row title={chips.length ? 'Nadie cumple estos filtros' : 'Nada que explorar todavía'} action={chips.length > 0 && <button type="button" className="btn" onClick={clear}>Quitar los filtros</button>}><p>{hide && sus ? 'Las visitas dudosas están apartadas; también puedes sumarlas.' : 'Prueba con un periodo más largo.'}</p></Empty>
            : <div className="sc"><table><thead><tr><th>{DIM.find(([k]) => k === dim)![1]}</th><th>Por día</th><th className="r">Personas</th><th className="r">Antes</th><th className="r">Abrieron el editor</th><th className="r">Tienen cuenta</th><th className="r">Tiempo por persona</th><th>Quiénes</th></tr></thead><tbody>
              {rows.slice(0, 10).map(([v, r]) => { const mine = (p: Soul) => web(p, 0, days).filter((x) => dim !== 'path' || x.path === v); return (
                <tr key={v} className={`go${f[dim] === v ? ' sel' : ''}`} tabIndex={0} onClick={() => set(dim, v)} onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) set(dim, v); }}>
                  <td>{dim === 'path' ? <code>{v}</code> : show(dim, v)}<div className="bar thin" style={{ width: `${(r.people.length / most) * 180}px` }} /></td>
                  <td className="spk"><Spark now={Array.from({ length: days }, (_, i) => r.people.filter((p) => mine(p).some((x) => x.d === days - 1 - i)).length)} /></td>
                  <td className="n r"><b>{r.people.length}</b></td><td className="n r dimmed">{r.before}</td><td className="n r">{r.people.filter(appUser).length || ''}</td><td className="n r">{r.people.filter((p) => p.user_id).length || ''}</td>
                  <td className="n r">{dur(sum(r.people.flatMap(mine).map((x) => x.ms)) / r.people.length)}</td><td><Faces people={knownFirst(r.people)} max={4} /></td></tr>); })}</tbody></table></div>}
          {rows.length > 10 && <div className="pag"><small>Las 10 primeras de {fmt(rows.length)}</small></div>}</section>
        <Box title="Qué busca la gente en Google" note="En qué lugar aparece euml.dev con cada búsqueda. Toca una para ver el detalle."><Google days={days} /></Box>
        <Box span={4} title="Con qué pantallas entran" note="Para saber qué tamaños cuidar al diseñar." className="col2"><Screens people={ps} />
          {ps.length > 0 && <div className="tot">{[true, false].map((phone) => { const z = ps.filter((p) => (p.device === 'mobile') === phone); return <div key={String(phone)}><Ico name={phone ? 'mobile' : 'desktop'} /><b>{z.length}</b><small>{phone ? 'desde el celular' : 'desde computadora'}. {plural(z.filter(appUser).length, 'abrió', 'abrieron')} el editor.</small></div>; })}</div>}</Box>
        <Box span={8} title={sus ? `Por qué apartamos ${plural(sus, 'visita', 'visitas')}` : 'Visitas apartadas'} note="No se borran, por si alguna es real."><Aside people={everyone} days={days} showing={!hide} onToggle={() => setHide(!hide)} /></Box>
      </div>
    </>
  );
}
