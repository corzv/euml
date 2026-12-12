// Visitantes: cada persona que llegó a la landing o al editor, con cara y nombre (inventado si no tiene cuenta),
// de dónde es, con qué entra y cuánto se quedó. Lista paginada en el servidor y ficha con su línea de tiempo.
import { useEffect, useState } from 'react';
import { ago, countryName, date, dur, fmt, langName } from '../api';
import { DayDots, Breakdown, RankList, Stat } from '../charts';
import { Icon } from '../icons';
import { Avatar, personName } from '../people';
import { WorldMap } from '../WorldMap';
import { CC, Card, Drawer, Empty, Grid, Head, Loading, Pager, Pill, Segmented, usePaged, type PageProps } from '../ui';

export interface VisitorRow {
  /** La persona: su cuenta o, sin cuenta, su id de visitante. */
  who: string; ids: number; devices: number;
  id: string; first_seen: string; visits: number; user_id: string | null; email: string | null; name: string | null;
  first_source: string | null; first_referrer: string | null; first_path: string | null;
  pv: number; sessions: number; time_ms: number; last_at: string; first_at: string; sites: string[];
  country: string | null; region: string | null; city: string | null; device: string | null; browser: string | null; os: string | null;
  network: string | null; network_kind: string | null; lang: string | null; last_path: string | null; last_site: string | null; live: boolean;
}

export const DEVICE: Record<string, string> = { desktop: 'Escritorio', mobile: 'Celular', tablet: 'Tableta' };
export const KIND: Record<string, [string, '' | 'ok' | 'warn' | 'crit' | 'muted']> = {
  edu: ['Escuela o universidad', 'ok'], isp: ['Casa u oficina', ''], mobile: ['Datos móviles', ''], hosting: ['Servidor o VPN', 'warn'], '?': ['Sin identificar', 'muted'],
};
export const place = (city: string | null | undefined, country: string | null | undefined) =>
  country ? <span className="place"><CC c={country} /> {city ? `${city}, ` : ''}{countryName(country)}</span> : 'Lugar desconocido';
export const source = (s: string | null | undefined, r: string | null | undefined) => s || r || 'Directo';

/** Abre la ficha de un visitante desde cualquier página (el armazón la pinta encima). */
export const openVisitor = (id: string) => dispatchEvent(new CustomEvent('euml:visitor', { detail: id }));

/** Persona en una fila: avatar, nombre y una línea de contexto. */
export function Who({ id, seed, name, email, sub, live, size = 32 }: { id: string; seed?: string | null; name?: string | null; email?: string | null; sub?: React.ReactNode; live?: boolean; size?: number }) {
  const known = !!(name || email);
  return (
    <span className="who">
      <Avatar seed={seed ?? id} size={size} live={live} />
      <span><b className={known ? '' : 'anon'}>{personName({ id, name, email })}</b>{sub !== undefined ? <small>{sub}</small> : email && <small>{email}</small>}</span>
    </span>
  );
}

const SORTS = [{ value: 'last', label: 'Recientes' }, { value: 'pv', label: 'Más páginas' }, { value: 'time', label: 'Más tiempo' }, { value: 'first', label: 'Nuevos' }];

export function Visitors({ days, setDays }: PageProps) {
  const [site, setSite] = useState<'all' | 'web' | 'app'>('all');
  const [sort, setSort] = useState('last');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => { const t = setTimeout(() => setQuery(q.trim()), 250); return () => clearTimeout(t); }, [q]);
  const list = usePaged<VisitorRow, { live: number; known: number }>('visitors', { days, site: site === 'all' ? null : site, q: query, sort }, 25, 30_000);
  const d = list.data;
  return (
    <>
      <Head title="Visitantes" text="Cada persona por separado. Sin cuenta, se le da un nombre inventado que no cambia; con cuenta, su nombre." days={days} setDays={setDays}>
        <Segmented label="Sitio" value={site} onChange={setSite} options={[{ value: 'all', label: 'Todo' }, { value: 'web', label: 'Landing' }, { value: 'app', label: 'Editor' }]} />
      </Head>
      <div className="kpis k3 strip">
        <Stat label="Visitantes" value={d?.total ?? 0} icon={<Icon name="users" />} />
        <Stat label="Ahora mismo" value={d?.live ?? 0} icon={<span className="live-dot" />} hint="Con una página vista en los últimos 5 minutos" />
        <Stat label="Con cuenta" value={d?.known ?? 0} icon={<Icon name="user" />} hint={d?.total ? `${Math.round(((d.known ?? 0) / d.total) * 100)}% de los visitantes` : undefined} />
      </div>
      <div className="toolbar">
        <input className="search" type="search" placeholder="Buscar por correo, nombre, ciudad, red o país (MX)" value={q} onChange={(e) => setQ(e.target.value)} />
        <Segmented label="Orden" value={sort} onChange={setSort} options={SORTS} />
      </div>
      {!d ? <Loading error={list.error} /> : (
        <Grid>
          <Card span={12} flush foot={<Pager page={list.page} size={list.size} total={d.total} onPage={list.setPage} loading={list.loading} />}>
            {!d.rows.length ? <Empty>Nadie coincide con la búsqueda en {days === 1 ? 'las últimas 24 horas' : `los últimos ${days} días`}.</Empty> : (
              <div className="scroll-x">
                <table className="tbl rows">
                  <thead><tr><th>Visitante</th><th>Lugar</th><th>Equipo</th><th>Llegó por</th><th className="n">Páginas</th><th className="n">Tiempo</th><th className="n">Sesiones</th><th>Última vez</th></tr></thead>
                  <tbody>{d.rows.map((r) => (
                    <tr key={r.who} onClick={() => openVisitor(r.id)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') openVisitor(r.id); }}>
                      <td><Who id={r.id} seed={r.user_id} name={r.name} email={r.email} live={r.live}
                        sub={r.email ?? <>{r.sites.includes('app') && r.sites.includes('web') ? 'Landing y editor' : r.sites.includes('app') ? 'Editor' : 'Landing'}{r.last_path ? <>, <code>{r.last_path}</code></> : null}</>} /></td>
                      <td className="nw">{place(r.city, r.country)}{r.network_kind === 'edu' && <Pill tone="ok">escuela</Pill>}{r.network_kind === 'hosting' && <Pill tone="warn">VPN</Pill>}</td>
                      <td className="nw"><span className="chip"><Icon name={r.device ?? 'desktop'} />{r.browser ?? '?'}{r.os ? `, ${r.os}` : ''}</span>{r.devices > 1 && <span className="x-n" title="Navegadores o equipos distintos en el periodo">+{r.devices - 1}</span>}</td>
                      <td className="ellip dim">{source(r.first_source, r.first_referrer)}</td>
                      <td className="n">{fmt(r.pv)}</td>
                      <td className="n">{r.time_ms ? dur(r.time_ms) : ''}</td>
                      <td className="n">{fmt(r.sessions)}</td>
                      <td className="nw" title={new Date(r.last_at).toLocaleString('es-MX')}>{r.live ? <><span className="live-dot" /> Ahora</> : ago(r.last_at)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </Card>
        </Grid>
      )}
    </>
  );
}

// ---------------------------------------------------------------- ficha de un visitante

interface TL { at: string; kind: 'view' | 'event'; site: string; path: string | null; name: string | null; props: Record<string, unknown>; session_id: string | null; duration_ms: number | null; scroll: number | null; referrer: string | null }
interface VisitorDetail {
  visitor: { id: string; first_seen: string; last_seen: string; user_id: string | null; email: string | null; name: string | null; first_site: string | null;
    first_path: string | null; first_referrer: string | null; first_source: string | null; country: string | null; lang: string | null; visits: number; ids: number } | null;
  last: { at: string; country: string | null; region: string | null; city: string | null; lat: number | null; lon: number | null; timezone: string | null; ip_prefix: string | null;
    network: string | null; network_kind: string | null; device: string | null; browser: string | null; os: string | null; screen: string | null; lang: string | null; browser_lang: string | null } | null;
  stats: { pv: number; sessions: number; time_ms: number; scroll: number; events: number };
  days: { d: string; n: number }[];
  paths: { site: string; path: string; n: number; ms: number }[];
  devices: { browser: string | null; os: string | null; device: string | null; n: number; last_at: string }[];
  related: { id: string; user_id: string | null; email: string | null; name: string | null; last_at: string; browsers: string | null; os: string | null }[];
}

export const EVENT: Record<string, string> = {
  editor_open: 'Abrió el editor', diagram_create: 'Creó un diagrama', project_create: 'Creó un proyecto', export: 'Exportó',
  sign_in: 'Entró', sign_up: 'Creó su cuenta', sign_out: 'Salió', click: 'Hizo clic',
};
export const ORIGIN: Record<string, string> = { example: 'Ejemplo', pattern: 'Patrón de la galería', own: 'Diagrama propio', demo: 'Demo', share_view: 'Link para ver', share_edit: 'Link para editar' };
export const eventText = (name: string | null, props: Record<string, unknown>) =>
  `${EVENT[name ?? ''] ?? name}${props.format ? ` ${String(props.format).toUpperCase()}` : ''}${props.origin ? `: ${ORIGIN[String(props.origin)] ?? props.origin}` : ''}${props.label ? `: ${String(props.label).replace(/\s+/g, ' ').slice(0, 60)}${String(props.label).length > 60 ? '…' : ''}` : ''}`;

export function VisitorDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const tl = usePaged<TL, VisitorDetail>('visitor', { id }, 25);
  const d = tl.data;
  const v = d?.visitor;
  useEffect(() => {
    const u = new URL(location.href); u.searchParams.set('v', id); history.replaceState(null, '', u);
    return () => { const x = new URL(location.href); x.searchParams.delete('v'); history.replaceState(null, '', x); };
  }, [id]);
  const l = d?.last;
  const live = !!l && Date.now() - Date.parse(l.at) < 5 * 60_000;
  return (
    <Drawer label="Visitante" onClose={onClose}
      head={<Who id={id} seed={v?.user_id} size={52} live={live} name={v?.name} email={v?.email}
        sub={v ? <>{v.email ? `${v.email}, ` : 'Sin cuenta, '}visto por primera vez el {date(v.first_seen)}</> : 'Cargando'} />}>
      {!d || !v ? <Loading error={tl.error} /> : (
        <div className="drawer-b">
          <div className="kpis k5 strip">
            <Stat label="Páginas" value={d.stats.pv} />
            <Stat label="Sesiones" value={d.stats.sessions} />
            <Stat label="Tiempo" value={d.stats.time_ms} format={dur} />
            <Stat label="Eventos" value={d.stats.events} />
            <Stat label="Scroll medio" value={d.stats.scroll} format={(n) => `${n}%`} />
          </div>
          <Grid>
            <Card span={7} title="Dónde está" note={l?.timezone ? `Zona horaria ${l.timezone}` : undefined} flush>
              <WorldMap compact height={210} minSpan={18} points={l?.lat != null && l?.lon != null ? [{ city: l.city, country: l.country, lat: Number(l.lat), lon: Number(l.lon), visitors: 1 }] : []} />
              <div className="facts" style={{ padding: '14px 20px 18px' }}>
                <span><small>Lugar</small>{place(l?.city, l?.country ?? v.country)}</span>
                <span><small>Red</small>{l?.network ?? 'Sin identificar'}{l?.network_kind && l.network_kind !== 'isp' && <Pill tone={KIND[l.network_kind]?.[1] ?? ''}>{KIND[l.network_kind]?.[0] ?? l.network_kind}</Pill>}</span>
                <span><small>IP recortada</small><code>{l?.ip_prefix ?? 'Sin dato'}</code></span>
              </div>
            </Card>
            <Card span={5} title="Quién es">
              <div className="facts" style={{ gridTemplateColumns: '1fr 1fr' }}>
                <span><small>Equipo</small>{DEVICE[l?.device ?? ''] ?? l?.device ?? 'Sin dato'}</span>
                <span><small>Pantalla</small>{l?.screen ?? 'Sin dato'}</span>
                <span><small>Navegador</small>{l?.browser ?? '?'}</span>
                <span><small>Sistema</small>{l?.os ?? '?'}</span>
                <span><small>Idioma de la página</small>{langName(l?.lang ?? v.lang)}</span>
                <span><small>Idioma del navegador</small>{langName(l?.browser_lang?.split('-')[0])}</span>
                <span><small>Llegó por</small>{source(v.first_source, v.first_referrer)}</span>
                <span><small>Primera página</small><code>{v.first_site === 'app' ? 'app' : ''}{v.first_path ?? '/'}</code></span>
              </div>
            </Card>
            <Card span={5} title="Últimos 30 días" note={`${fmt(d.days.length)} ${d.days.length === 1 ? 'día' : 'días'} con visitas en total`}>
              <DayDots days={d.days} />
            </Card>
            <Card span={7} title="Lo que más vio">
              <RankList head={['Página', 'Vistas']} rows={d.paths.map((p) => ({ key: p.site + p.path, label: <code>{p.site === 'app' ? `app${p.path}` : p.path}</code>, value: p.n, note: p.ms ? dur(p.ms) : undefined }))} />
            </Card>
            {d.devices.length > 1 && (
              <Card span={12} title="Desde dónde entra" note={`${d.devices.length} navegadores o equipos${v.user_id ? ' con la misma cuenta' : ''}. Todo lo de abajo los junta.`}>
                <ul className="feed">
                  {d.devices.map((x, i) => (
                    <li key={i}><span className="who"><span className="ws-ic"><Icon name={x.device ?? 'desktop'} /></span><span><b>{x.browser ?? '?'}{x.os ? ` en ${x.os}` : ''}</b><small>{DEVICE[x.device ?? ''] ?? 'Equipo'}, {fmt(x.n)} {x.n === 1 ? 'página' : 'páginas'}</small></span></span><small>{ago(x.last_at)}</small></li>
                  ))}
                </ul>
              </Card>
            )}
            {d.related.length > 0 && (
              <Card span={12} title="Misma red ese día" note="Otros visitantes con la misma IP recortada el mismo día (sin redes escolares, móviles ni VPN). Puede ser la misma persona en otro navegador, o alguien de su casa u oficina.">
                <ul className="feed">
                  {d.related.map((x) => (
                    <li key={x.id} style={{ cursor: 'pointer' }} onClick={() => openVisitor(x.id)}>
                      <Who id={x.id} seed={x.user_id} name={x.name} email={x.email} size={28} sub={`${x.email ? `${x.email}, ` : 'Sin cuenta, '}${x.browsers ?? '?'}${x.os ? ` en ${x.os}` : ''}`} />
                      <small>{ago(x.last_at)}</small>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
            <Card span={12} title="Línea de tiempo" note="Páginas vistas y eventos, lo más reciente primero."
              foot={<Pager page={tl.page} size={tl.size} total={d.total} onPage={tl.setPage} loading={tl.loading} />}>
              <Timeline rows={d.rows} />
            </Card>
          </Grid>
        </div>
      )}
    </Drawer>
  );
}

/** Un evento del editor y la página vista que lo acompaña (misma sesión, segundos de diferencia) son una sola cosa. */
function merge(rows: TL[]) {
  const out: (TL & { ev?: TL })[] = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]!, n = rows[i + 1];
    if (r.kind === 'event' && n?.kind === 'view' && n.session_id === r.session_id && Math.abs(Date.parse(r.at) - Date.parse(n.at)) < 15_000) {
      out.push({ ...n, ev: r });
      i++;
    } else out.push(r);
  }
  return out;
}

function Timeline({ rows }: { rows: TL[] }) {
  if (!rows.length) return <Empty>Sin actividad registrada.</Empty>;
  const list = merge(rows);
  return (
    <ol className="timeline">
      {list.map((r, i) => {
        const newSess = i > 0 && r.session_id !== list[i - 1]!.session_id;
        const ev = r.kind === 'event' ? r : r.ev;
        const path = r.kind === 'view' ? <code>{r.site === 'app' ? `app${r.path}` : r.path}</code> : null;
        const facts = r.kind === 'view' ? [r.duration_ms ? `${dur(r.duration_ms)} en la página` : null, r.scroll ? `bajó al ${r.scroll}%` : null, r.referrer ? `desde ${r.referrer}` : null].filter(Boolean).join(', ') : '';
        return (
          <li key={i} className={`${ev ? 'ev' : ''}${newSess ? ' sess' : ''}`} data-sess={newSess ? 'Otra sesión' : undefined}>
            <span className="tl-dot"><Icon name={ev ? 'event' : 'view'} /></span>
            <span className="tl-b">
              {ev ? <b>{eventText(ev.name, ev.props)}</b> : <span>{path}</span>}
              <small>{ev && path ? <>{path}{facts ? `, ${facts}` : ''}</> : facts || (r.kind === 'view' ? 'Página vista' : r.site === 'app' ? 'En el editor' : 'En la landing')}</small>
            </span>
            <time title={new Date(r.at).toLocaleString('es-MX')}>{ago(r.at)}</time>
          </li>
        );
      })}
    </ol>
  );
}

/** Lo que el resumen y tráfico muestran de los visitantes: un donut por tipo de red, para no repetir la tabla. */
export const KindDonut = ({ rows }: { rows: { k: string; visitors: number }[] }) => (
  <Breakdown rows={rows.map((n) => ({ key: n.k, label: KIND[n.k]?.[0] ?? n.k, value: n.visitors }))} />
);
