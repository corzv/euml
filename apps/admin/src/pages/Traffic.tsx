// Tráfico: de dónde vienen (mapa por idioma, países, redes), qué ven, con qué entran y quién está ahora.
import { useState } from 'react';
import { ago, countryName, dur, flag, fmt, langName } from '../api';
import { BarList, HourHeat } from '../charts';
import { WorldMap, type CountryRow, type LangFilter, type Point } from '../WorldMap';
import { Card, Head, Loading, Pill, Segmented, useLoad, type PageProps } from '../ui';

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
  recent: { at: string; site: string; path: string; lang: string | null; country: string | null; city: string | null; ip_prefix: string | null;
    network: string | null; network_kind: string | null; device: string | null; browser: string | null; os: string | null; referrer: string | null;
    duration_ms: number | null; is_new: boolean; email: string | null }[];
}

const KIND: Record<string, [string, '' | 'ok' | 'warn' | 'crit' | 'muted']> = {
  edu: ['Escuela o universidad', 'ok'], isp: ['Casa u oficina', ''], mobile: ['Datos móviles', ''], hosting: ['Servidor o VPN', 'warn'], '?': ['Sin identificar', 'muted'],
};
const DEVICE: Record<string, string> = { desktop: 'Escritorio', mobile: 'Celular', tablet: 'Tableta' };

export function Traffic({ days, setDays }: PageProps) {
  const [site, setSite] = useState<'all' | 'web' | 'app'>('web');
  const [lang, setLang] = useState<LangFilter>('all');
  const { data, error } = useLoad<Traffic>('/admin/traffic', { days, site: site === 'all' ? null : site }, 30_000);
  return (
    <>
      <Head title="Tráfico" text="Ubicación aproximada (ciudad) e IP recortada; nunca la IP completa." days={days} setDays={setDays}>
        <Segmented label="Sitio" value={site} onChange={setSite} options={[{ value: 'web', label: 'Landing' }, { value: 'app', label: 'Editor' }, { value: 'all', label: 'Todo' }]} />
      </Head>
      {!data ? <Loading error={error} /> : (
        <div className="grid">
          <Card wide title="Mapa de visitantes" note="Cada punto es una ciudad; el color, el idioma de la página que vieron."
            actions={<Segmented label="Idioma" value={lang} onChange={setLang} options={[{ value: 'all', label: 'Todos' }, { value: 'es', label: 'Español' }, { value: 'en', label: 'Inglés' }, { value: 'other', label: 'Otro' }]} />}>
            <div className="map-wrap">
              <WorldMap points={data.points} countries={data.countries} filter={lang} />
              <div className="map-side">
                <h4>Países</h4>
                <table className="tbl compact">
                  <thead><tr><th>País</th><th className="n">Visitantes</th><th className="n">ES</th><th className="n">EN</th></tr></thead>
                  <tbody>{data.countries.slice(0, 18).map((c) => (
                    <tr key={c.country}><td>{flag(c.country)} {countryName(c.country)}</td><td className="n">{fmt(c.visitors)}</td><td className="n">{fmt(c.es)}</td><td className="n">{fmt(c.en)}</td></tr>
                  ))}</tbody>
                </table>
                {!data.countries.length && <p className="empty">Sin visitas en este periodo.</p>}
              </div>
            </div>
          </Card>

          <Card title="Idioma de la página">
            <BarList extra="Visitantes" rows={data.langs.map((l) => ({ label: langName(l.lang), value: l.visitors, note: `${fmt(l.pv)} vistas`, key: l.lang }))} />
          </Card>
          <Card title="Idioma del navegador" note="Útil para decidir qué traducir.">
            <BarList extra="Visitantes" rows={data.browser_langs.map((l) => ({ label: langName(l.lang), value: l.visitors, key: l.lang }))} />
          </Card>

          <Card wide title="Redes" note="Por sistema autónomo (necesita IPINFO_TOKEN). Las escolares no se fusionan por huella: muchas personas comparten IP y equipo.">
            <div className="split">
              <BarList rows={data.network_kinds.map((n) => ({ label: KIND[n.k]?.[0] ?? n.k, value: n.visitors, key: n.k }))} extra="Visitantes" />
              <table className="tbl">
                <thead><tr><th>Red</th><th>Tipo</th><th>País</th><th className="n">Visitantes</th><th className="n">Prefijos</th></tr></thead>
                <tbody>{data.networks.slice(0, 15).map((n) => (
                  <tr key={n.network}><td>{n.network}{n.asn ? <small className="muted"> AS{n.asn}</small> : null}</td>
                    <td><Pill tone={KIND[n.kind]?.[1] ?? ''}>{KIND[n.kind]?.[0] ?? n.kind}</Pill></td>
                    <td>{n.country ? countryName(n.country) : ''}</td><td className="n">{fmt(n.visitors)}</td><td className="n">{fmt(n.prefixes)}</td></tr>
                ))}</tbody>
              </table>
            </div>
          </Card>

          <Card wide title="Rutas" note="Tiempo visible en la página y hasta dónde bajaron, en promedio.">
            <table className="tbl">
              <thead><tr><th>Ruta</th><th>Sitio</th><th className="n">Vistas</th><th className="n">Visitantes</th><th className="n">Tiempo</th><th className="n">Scroll</th></tr></thead>
              <tbody>{data.paths.map((p) => (
                <tr key={p.site + p.path}><td><code>{p.path}</code></td><td>{p.site === 'web' ? 'Landing' : 'Editor'}</td><td className="n">{fmt(p.pv)}</td>
                  <td className="n">{fmt(p.visitors)}</td><td className="n">{p.avg_ms ? dur(p.avg_ms) : ''}</td><td className="n">{p.site === 'web' ? `${p.avg_scroll}%` : ''}</td></tr>
              ))}</tbody>
            </table>
          </Card>

          <Card title="Páginas de entrada">
            <BarList extra="Sesiones" rows={data.entries.map((e) => ({ label: <code>{e.path}</code>, value: e.sessions, key: e.path }))} />
          </Card>
          <Card title="Sitios de origen">
            <BarList extra="Visitantes" rows={data.referrers.map((r) => ({ label: r.referrer === 'directo' ? 'Directo o sin dato' : r.referrer, value: r.visitors, key: r.referrer }))} />
          </Card>
          <Card title="Campañas (utm)" note="También cuenta ?ref= en los enlaces.">
            <BarList extra="Visitantes" empty="Sin enlaces con utm_source todavía." rows={data.campaigns.map((c) => ({
              label: <span>{c.source}{c.medium && <small className="muted"> / {c.medium}</small>}{c.campaign && <small className="muted"> / {c.campaign}</small>}</span>,
              value: c.visitors, key: c.source + c.medium + c.campaign,
            }))} />
          </Card>
          <Card title="Nuevos y recurrentes" note={`${fmt(data.bots)} visitas de bots descartadas.`}>
            <BarList rows={[{ label: 'Primera vez', value: data.returning.new }, { label: 'Ya habían venido', value: data.returning.returning }]} extra="Visitantes" />
          </Card>

          <Card title="Dispositivos"><BarList rows={data.devices.map((d) => ({ label: DEVICE[d.k] ?? d.k, value: d.visitors, key: d.k }))} extra="Visitantes" /></Card>
          <Card title="Navegadores"><BarList rows={data.browsers.map((d) => ({ label: d.k, value: d.visitors, key: d.k }))} extra="Visitantes" /></Card>
          <Card title="Sistemas"><BarList rows={data.os.map((d) => ({ label: d.k, value: d.visitors, key: d.k }))} extra="Visitantes" /></Card>
          <Card title="Cuándo visitan" note="Hora local de cada visitante.">
            <HourHeat cells={data.hours} />
          </Card>

          <Card wide title="Últimas visitas" note="Se actualiza cada 30 segundos.">
            <div className="scroll-x">
              <table className="tbl">
                <thead><tr><th>Cuándo</th><th>Ruta</th><th>Lugar</th><th>IP</th><th>Red</th><th>Equipo</th><th>Origen</th><th className="n">Tiempo</th></tr></thead>
                <tbody>{data.recent.map((r, i) => (
                  <tr key={i}>
                    <td title={new Date(r.at).toLocaleString('es-MX')}>{ago(r.at)}{r.is_new && <Pill tone="ok">nuevo</Pill>}</td>
                    <td><code>{r.site === 'app' ? `app${r.path}` : r.path}</code>{r.lang && <small className="muted"> {r.lang}</small>}{r.email && <div className="muted">{r.email}</div>}</td>
                    <td>{flag(r.country)} {r.city ?? countryName(r.country)}</td>
                    <td><code>{r.ip_prefix ?? ''}</code></td>
                    <td>{r.network ?? ''}{r.network_kind === 'edu' && <Pill tone="ok">escuela</Pill>}{r.network_kind === 'hosting' && <Pill tone="warn">servidor</Pill>}</td>
                    <td>{DEVICE[r.device ?? ''] ?? r.device} {r.browser} {r.os}</td>
                    <td>{r.referrer ?? ''}</td>
                    <td className="n">{r.duration_ms ? dur(r.duration_ms) : ''}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
