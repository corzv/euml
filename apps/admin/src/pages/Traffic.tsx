// Tráfico: de dónde vienen (mapa, países, redes), en qué idioma, con qué entran, qué ven y cada visita, paginada.
import { useState } from 'react';
import { ago, countryName, dur, fmt, langName } from '../api';
import { Breakdown, HourHeat, Mosaic, RankList } from '../charts';
import { Icon } from '../icons';
import { WorldMap, type CountryRow, type LangFilter, type Point } from '../WorldMap';
import { CC, Card, Empty, Grid, Head, Loading, Pager, Pill, Segmented, useLoad, useLocalPage, usePaged, type PageProps } from '../ui';
import { DEVICE, KIND, KindDonut, openVisitor, Who } from './Visitors';

interface Traffic {
  countries: CountryRow[]; points: Point[];
  langs: { lang: string; visitors: number; pv: number }[]; browser_langs: { lang: string; visitors: number }[];
  paths: { site: string; path: string; pv: number; visitors: number; avg_ms: number; avg_scroll: number }[];
  entries: { path: string; sessions: number }[];
  referrers: { referrer: string; visitors: number }[];
  campaigns: { source: string; medium: string; campaign: string; visitors: number }[];
  devices: { k: string; visitors: number }[]; browsers: { k: string; visitors: number }[]; os: { k: string; visitors: number }[];
  networks: { network: string; asn: number | null; kind: string; country: string | null; visitors: number; prefixes: number }[];
  network_kinds: { k: string; visitors: number }[];
  hours: { dow: number; h: number; pv: number }[];
  returning: { new: number; returning: number };
  bots: number;
}
interface Visit {
  at: string; site: string; path: string; lang: string | null; country: string | null; city: string | null; ip_prefix: string | null;
  network: string | null; network_kind: string | null; device: string | null; browser: string | null; os: string | null; referrer: string | null;
  duration_ms: number | null; is_new: boolean; email: string | null; name: string | null; user_id: string | null; visitor_id: string;
}

export function Traffic({ days, setDays }: PageProps) {
  const [site, setSite] = useState<'all' | 'web' | 'app'>('web');
  const [lang, setLang] = useState<LangFilter>('all');
  const [mode, setMode] = useState<'fit' | 'world'>('fit');
  const siteArg = site === 'all' ? null : site;
  const { data, error } = useLoad<Traffic>('/admin/traffic', { days, site: siteArg }, 60_000);
  return (
    <>
      <Head title="Tráfico" text="Ubicación aproximada (ciudad) e IP recortada; nunca la IP completa." days={days} setDays={setDays}>
        <Segmented label="Sitio" value={site} onChange={setSite} options={[{ value: 'web', label: 'Landing' }, { value: 'app', label: 'Editor' }, { value: 'all', label: 'Todo' }]} />
      </Head>
      {!data ? <Loading error={error} /> : (
        <Grid>
          <Card span={12} title="Mapa de visitantes" note="Cada punto es una ciudad, del tamaño de sus visitantes; el tono del país, su total." flush
            actions={<div className="map-tools">
              <Segmented size="sm" label="Idioma" value={lang} onChange={setLang} options={[{ value: 'all', label: 'Todos' }, { value: 'es', label: 'Español' }, { value: 'en', label: 'Inglés' }, { value: 'other', label: 'Otro' }]} />
              <Segmented size="sm" label="Encuadre" value={mode} onChange={setMode} options={[{ value: 'fit', label: 'Ajustar' }, { value: 'world', label: 'Mundo' }]} />
            </div>}>
            <div className="map-wrap">
              <WorldMap points={data.points} countries={data.countries} filter={lang} mode={mode} height={420} />
              <Countries rows={data.countries} lang={lang} />
            </div>
          </Card>

          <Card span={4} title="Idioma de la página">
            <Breakdown rows={data.langs.map((l) => ({ key: l.lang, label: langName(l.lang), value: l.visitors, title: `${fmt(l.pv)} vistas` }))} />
          </Card>
          <Card span={4} title="Idioma del navegador" note="Útil para decidir qué traducir.">
            <Breakdown rows={data.browser_langs.map((l) => ({ key: l.lang, label: langName(l.lang), value: l.visitors }))} />
          </Card>
          <Card span={4} title="Nuevos y recurrentes" note={`${fmt(data.bots)} visitas de bots descartadas.`}>
            <Breakdown rows={[{ key: 'n', label: 'Primera vez', value: data.returning.new }, { key: 'r', label: 'Ya habían venido', value: data.returning.returning }]} />
          </Card>

          <Card span={4} title="Dispositivos"><Breakdown rows={data.devices.map((d) => ({ key: d.k, label: DEVICE[d.k] ?? d.k, value: d.visitors }))} /></Card>
          <Card span={4} title="Navegadores"><Breakdown rows={data.browsers.map((d) => ({ key: d.k, label: d.k, value: d.visitors }))} /></Card>
          <Card span={4} title="Sistemas"><Breakdown rows={data.os.map((d) => ({ key: d.k, label: d.k, value: d.visitors }))} /></Card>

          <Card span={6} title="Rutas más vistas" note="El tamaño es el número de vistas.">
            <Mosaic height={260} rows={data.paths.map((p) => ({ key: p.site + p.path, label: <code>{p.site === 'app' ? `app${p.path}` : p.path}</code>, value: p.pv, title: p.path }))} />
          </Card>
          <Card span={6} title="Cuándo visitan" note="Hora local de cada visitante.">
            <HourHeat cells={data.hours} />
          </Card>

          <Card span={4} title="Páginas de entrada">
            <RankList max={8} head={['Ruta', 'Sesiones']} rows={data.entries.map((e) => ({ key: e.path, label: <code>{e.path}</code>, value: e.sessions }))} />
          </Card>
          <Card span={4} title="Sitios de origen">
            <RankList max={8} head={['Origen', 'Visitantes']} rows={data.referrers.map((r) => ({ key: r.referrer, label: r.referrer === 'directo' ? 'Directo o sin dato' : r.referrer, value: r.visitors }))} />
          </Card>
          <Card span={4} title="Campañas (utm)" note="También cuenta ?ref= en los enlaces.">
            <RankList max={8} head={['Campaña', 'Visitantes']} empty="Sin enlaces con utm_source todavía." rows={data.campaigns.map((c) => ({
              key: c.source + c.medium + c.campaign, label: c.source, note: [c.medium, c.campaign].filter(Boolean).join(' / ') || undefined, value: c.visitors,
            }))} />
          </Card>

          <Routes rows={data.paths} />
          <Networks rows={data.networks} kinds={data.network_kinds} />
          <Visits days={days} site={siteArg} />
        </Grid>
      )}
    </>
  );
}

function Countries({ rows, lang }: { rows: CountryRow[]; lang: LangFilter }) {
  const v = (c: CountryRow) => (lang === 'all' ? c.visitors : lang === 'other' ? Math.max(0, c.visitors - c.es - c.en) : c[lang]);
  const sorted = rows.map((c) => ({ c, n: v(c) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  const page = useLocalPage(sorted, 9);
  return (
    <div className="map-side">
      <h4>{fmt(sorted.length)} {sorted.length === 1 ? 'país' : 'países'}</h4>
      {!sorted.length ? <Empty>Sin visitas en este periodo.</Empty> : (
        <RankList rows={page.rows.map(({ c, n }) => ({ key: c.country, lead: <CC c={c.country} />, label: countryName(c.country), value: n }))} />
      )}
      {sorted.length > 9 && <div className="card-f">{page.pager}</div>}
    </div>
  );
}

function Routes({ rows }: { rows: Traffic['paths'] }) {
  const page = useLocalPage(rows, 10);
  return (
    <Card span={12} title="Rutas" note="Tiempo visible en la página y hasta dónde bajaron, en promedio." flush foot={page.pager}>
      {!rows.length ? <Empty>Sin páginas vistas.</Empty> : (
        <div className="scroll-x"><table className="tbl">
          <thead><tr><th>Ruta</th><th>Sitio</th><th className="n">Vistas</th><th className="n">Visitantes</th><th className="n">Vistas por persona</th><th className="n">Tiempo</th><th className="n">Scroll</th></tr></thead>
          <tbody>{page.rows.map((p) => (
            <tr key={p.site + p.path}><td><code>{p.path}</code></td><td className="dim">{p.site === 'web' ? 'Landing' : 'Editor'}</td><td className="n">{fmt(p.pv)}</td>
              <td className="n">{fmt(p.visitors)}</td><td className="n dim">{p.visitors ? (p.pv / p.visitors).toFixed(1) : ''}</td>
              <td className="n">{p.avg_ms ? dur(p.avg_ms) : ''}</td><td className="n">{p.site === 'web' ? `${p.avg_scroll}%` : ''}</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </Card>
  );
}

function Networks({ rows, kinds }: { rows: Traffic['networks']; kinds: Traffic['network_kinds'] }) {
  const page = useLocalPage(rows, 8);
  return (
    <>
      <Card span={4} title="Tipo de red" note="Por sistema autónomo (necesita IPINFO_TOKEN).">
        <KindDonut rows={kinds} />
      </Card>
      <Card span={8} title="Redes" note="Las escolares no se fusionan por huella: muchas personas comparten IP y equipo." flush foot={page.pager}>
        {!rows.length ? <Empty>Sin redes identificadas.</Empty> : (
          <div className="scroll-x"><table className="tbl">
            <thead><tr><th>Red</th><th>Tipo</th><th>País</th><th className="n">Visitantes</th><th className="n">Prefijos</th></tr></thead>
            <tbody>{page.rows.map((n) => (
              <tr key={n.network}><td className="ellip">{n.network}{n.asn ? <small className="muted"> AS{n.asn}</small> : null}</td>
                <td><Pill tone={KIND[n.kind]?.[1] ?? ''}>{KIND[n.kind]?.[0] ?? n.kind}</Pill></td>
                <td className="nw">{n.country && <><CC c={n.country} /> {countryName(n.country)}</>}</td><td className="n">{fmt(n.visitors)}</td><td className="n">{fmt(n.prefixes)}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </Card>
    </>
  );
}

function Visits({ days, site }: { days: number; site: string | null }) {
  const list = usePaged<Visit>('visits', { days, site }, 15, 30_000);
  const d = list.data;
  return (
    <Card span={12} title="Cada visita" note="Una fila por página vista, lo más reciente primero. Se actualiza cada 30 segundos." flush
      foot={d && <Pager page={list.page} size={list.size} total={d.total} onPage={list.setPage} loading={list.loading} />}>
      {!d ? <Loading error={list.error} h={200} /> : !d.rows.length ? <Empty>Sin visitas en este periodo.</Empty> : (
        <div className="scroll-x">
          <table className="tbl rows">
            <thead><tr><th>Visitante</th><th>Ruta</th><th>Lugar</th><th>Red</th><th>Equipo</th><th>Origen</th><th className="n">Tiempo</th><th>Cuándo</th></tr></thead>
            <tbody>{d.rows.map((r, i) => (
              <tr key={i} onClick={() => openVisitor(r.visitor_id)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') openVisitor(r.visitor_id); }}>
                <td><Who id={r.visitor_id} seed={r.user_id} name={r.name} email={r.email} size={28} sub={r.email ?? (r.is_new ? 'Primera visita' : 'Ya había venido')} /></td>
                <td><code>{r.site === 'app' ? `app${r.path}` : r.path}</code>{r.lang && <small className="muted"> {r.lang}</small>}</td>
                <td className="nw"><CC c={r.country} /> {r.city ?? countryName(r.country)}</td>
                <td className="ellip dim">{r.network ?? ''}{r.network_kind === 'edu' && <Pill tone="ok">escuela</Pill>}{r.network_kind === 'hosting' && <Pill tone="warn">VPN</Pill>}</td>
                <td className="nw"><span className="chip"><Icon name={r.device ?? 'desktop'} />{r.browser}{r.os ? `, ${r.os}` : ''}</span></td>
                <td className="ellip dim">{r.referrer ?? ''}</td>
                <td className="n">{r.duration_ms ? dur(r.duration_ms) : ''}</td>
                <td className="nw dim" title={new Date(r.at).toLocaleString('es-MX')}>{ago(r.at)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

