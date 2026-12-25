// Visitantes: quién vino, qué recorrió y qué hizo. Por visita, cada página o por persona, lo más reciente primero.
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { dur, fmt } from '../api';
import { Empty } from '../art';
import { Avatar } from '../people';
import { Box, DayStrip, dayKey, hour, lastDays, lastSeen, nameOf, Pages, Person, personId, PersonRow, PlanTag, plural, relDay, shortDay, Tabs, Tag, TZ, Wait, type Someone } from '../kit';
import { openPerson } from '../nav';
import type { Plan } from '../plans';
import { Search } from '../Search';
import { useLoad, usePaged } from '../ui';
import { fromText, GearCell, PathTag, PlaceCell } from '../visits';

interface Base extends Someone {
  who: string; at: string; d: string; country: string | null; city: string | null; network: string | null; network_kind: string | null;
  device: string | null; browser: string | null; os: string | null; source: string | null; live: boolean; bot: boolean;
}
interface Session extends Base { visit: number; first: boolean; paths: string[] | null; app: boolean; ms: number; views: number; signup: boolean; diagrams: number; exports: number; errors: number }
interface View extends Base { n: number; visit: number; site: 'web' | 'app'; path: string; duration_ms: number | null; is_new: boolean }
interface Visitor extends Omit<Base, 'at' | 'd' | 'bot' | 'visitor_id'> {
  id: string; pv: number; time_ms: number; last_at: string; days: string[]; plans: Plan[]; first_source: string | null; first_referrer: string | null; visits: number;
}
interface Extra { people: number; suspicious?: number; days?: Record<string, number> }
interface Face extends Someone { who: string; at: string; d: string; h: number; live: boolean }
type Mode = 'sessions' | 'views' | 'visitor_list';

const Now = () => <span className="aho"><i className="live" />Ahora</span>;
/** Rutas distintas en el orden en que las vio. */
const Trail = ({ s }: { s: Session }) => {
  const paths = [...new Set(s.paths ?? [])], shown = paths.slice(0, s.app ? 2 : 3), rest = paths.length - shown.length;
  return <span className="rus">{shown.map((p) => <PathTag key={p} path={p} />)}{rest > 0 && <small>y {rest} más</small>}{s.app && <PathTag path="" app />}</span>;
};
const Did = ({ s }: { s: Session }) => {
  const acts: ReactNode[] = [
    s.signup && <Tag key="s" tone="ok">Creó su cuenta</Tag>,
    s.diagrams > 0 && <Tag key="d">{plural(s.diagrams, 'diagrama', 'diagramas')}</Tag>,
    s.exports > 0 && <Tag key="x">Exportó</Tag>,
    s.errors > 0 && <Tag key="e" tone="crit">{plural(s.errors, 'error', 'errores')}</Tag>,
    s.bot && <Tag key="b" tone="warn">Dudosa</Tag>,
  ].filter(Boolean);
  return <span className="rus">{acts.length ? acts : <small>{s.views > 1 ? `Vio ${s.views} páginas` : 'Solo miró'}</small>}</span>;
};

/** Hoy y ayer hora por hora: cada cara está en la hora de su última página. */
function Hours() {
  const { data, error } = useLoad<Face[]>('/admin/faces', { tz: TZ }, 30_000);
  if (!data) return <Wait error={error} />;
  const [yesterday, today] = lastDays(2) as [string, string];
  const now = new Date().getHours();
  const line = (d: string, label: string) => {
    const mine = data.filter((f) => f.d === d);
    return (
      <Fragment key={d}>
        <b>{label}<small>{plural(mine.length, 'persona', 'personas')}</small></b>
        <div>
          {Array.from({ length: 24 }, (_, h) => {
            const here = mine.filter((f) => f.h === h), shown = here.slice(-4);
            return (
              <span key={h}>
                {here.length > 4 && <small>+{here.length - 4}</small>}
                {shown.map((f) => <button key={f.who} type="button" className={f.live ? 'on' : ''} title={`${nameOf(f)}, ${hour(f.at)}`} aria-label={`${nameOf(f)}, ${hour(f.at)}`} onClick={() => openPerson(personId(f))}><Avatar seed={personId(f)} size={34} /></button>)}
                {!here.length && (d !== today || h <= now) && <i />}
                {here.length > 0 && <em>{h}:00</em>}
              </span>
            );
          })}
        </div>
      </Fragment>
    );
  };
  return (
    <div className="hor">
      {line(today, 'Hoy')}{line(yesterday, 'Ayer')}
      <b /><div className="hx">{Array.from({ length: 24 }, (_, h) => <span key={h}>{h % 3 ? '' : `${h}:00`}</span>)}</div>
    </div>
  );
}

export function Visitors({ days }: { days: number }) {
  const [mode, setMode] = useState<Mode>('sessions');
  const [site, setSite] = useState<'all' | 'web' | 'app'>('all');
  const [sort, setSort] = useState<'last' | 'pv' | 'time' | 'first'>('last');
  const [q, setQ] = useState('');
  const [hide, setHide] = useState(true);
  const list = usePaged<Session | View | Visitor, Extra>(mode, { days, tz: TZ, site: site === 'all' ? null : site, q, sort, bots: !hide }, 25, 30_000);
  // Las filas de una vista no sirven para otra: mientras llega la nueva, se espera.
  const [ready, setReady] = useState<Mode | null>(null);
  useEffect(() => { if (list.data && !list.loading) setReady(mode); }, [list.data, list.loading]);
  const d = ready === mode ? list.data : null;
  const head = mode === 'sessions' ? ['Hora', 'Visitante', 'Recorrido', 'Qué hizo', 'Lugar y red', 'Equipo', 'Tiempo']
    : mode === 'views' ? ['Hora', 'Visitante', 'Página', 'Lugar y red', 'Equipo', 'Llegó por', 'Tiempo']
      : ['Visitante', 'Plan', 'Días con visitas', 'Lugar y red', 'Equipo', 'Páginas', 'Tiempo', 'Última vez'];
  const right = (h: string) => ['Tiempo', 'Páginas'].includes(h);
  const dayRow = (x: string, i: number, rows: Base[]) => (i === 0 || rows[i - 1]!.d !== x) && (
    <tr className="dia"><td colSpan={head.length}><b>{relDay(x)}</b> {x < lastDays(2)[0]! ? `${shortDay(x)}, ` : ''}{plural(d?.days?.[x] ?? 0, mode === 'views' ? 'página' : 'visita', mode === 'views' ? 'páginas' : 'visitas')}</td></tr>
  );
  const turn = (p: number) => { list.setPage(p); document.querySelector('.vis')?.scrollIntoView({ block: 'start' }); };
  return (
    <>
      <header className="hd"><div><h1>Visitantes</h1>
        <p>{d ? `${plural(d.people, 'persona', 'personas')}${mode === 'sessions' ? ` en ${plural(d.total, 'visita', 'visitas')}` : ''} durante ${days === 1 ? 'el último día' : `${days} días`}, lo más reciente primero.` : 'Lo más reciente primero.'} Toca una fila para abrir su historia.</p></div></header>
      <Box title="Quién vino hoy y ayer" note="Cada cara está en la hora de su última página. Con borde, quien sigue dentro."><Hours /></Box>
      <div className="flt top18">
        <Tabs label="Vista" value={mode} onChange={setMode} options={[['sessions', 'Por visita'], ['views', 'Cada página'], ['visitor_list', 'Por persona']]} />
        <Tabs label="Sitio" value={site} onChange={setSite} options={[['all', 'Todo'], ['web', 'Sitio'], ['app', 'Editor']]} />
        <Search value={q} onChange={setQ} placeholder="Nombre, correo, ciudad, red u origen" />
        {mode !== 'visitor_list' && <label className="sw"><input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} /> Apartar {d?.suspicious ? `${fmt(d.suspicious)} ` : ''}dudosas</label>}
        {mode === 'visitor_list' && <Tabs label="Orden" value={sort} onChange={setSort} options={[['last', 'Recientes'], ['pv', 'Más páginas'], ['time', 'Más tiempo'], ['first', 'Nuevos']]} />}
      </div>
      <Box flush className="vis">
        {!d ? <Wait error={list.error} retry={() => void list.reload()} /> : !d.rows.length ? (q || site !== 'all'
          ? <Empty row art="search" title={q ? `Nadie coincide con «${q}»` : `Nadie usó ${site === 'web' ? 'el sitio' : 'el editor'} en este periodo`} action={<button type="button" className="btn" onClick={() => { setQ(''); setSite('all'); }}>Quitar los filtros</button>}><p>Prueba con otro nombre, ciudad, red u origen, o amplía el periodo.</p></Empty>
          : <Empty row art="visits" title="Nadie ha venido en este periodo"><p>{hide && d.suspicious ? `Hubo ${plural(d.suspicious, 'visita dudosa', 'visitas dudosas')}, apartadas de la lista. Desmarca «Apartar dudosas» para verlas.` : 'En cuanto alguien abra euml.dev o el editor aparecerá aquí, sin recargar.'}</p></Empty>) : <>
          <div className="sc"><table>
            <thead><tr>{head.map((h) => <th key={h} className={right(h) ? 'r' : ''}>{h}</th>)}</tr></thead>
            <tbody>
              {mode === 'sessions' && (d.rows as Session[]).map((s, i, all) => (
                <Fragment key={`${s.who}-${s.visit}`}>{dayRow(s.d, i, all)}
                  <PersonRow p={s}>
                    <td className="n nw">{s.live ? <Now /> : hour(s.at)}</td>
                    <td><Person p={s} live={s.live} sub={s.email ?? (s.first ? 'Primera vez' : 'Ya había venido')} /></td>
                    <td><Trail s={s} /><small className="de">{fromText(s.source)}</small></td>
                    <td><Did s={s} /></td>
                    <td className="nw"><PlaceCell p={s} /></td><td><GearCell p={s} /></td>
                    <td className="n r nw">{s.ms ? dur(s.ms) : ''}</td>
                  </PersonRow></Fragment>))}
              {mode === 'views' && (d.rows as View[]).map((v, i, all) => (
                <Fragment key={`${v.who}-${v.at}`}>{dayRow(v.d, i, all)}
                  <PersonRow p={v}>
                    <td className="n nw">{v.live ? <Now /> : hour(v.at)}</td>
                    <td><Person p={v} live={v.live} sub={v.email ?? (v.is_new ? 'Primera vez' : 'Ya había venido')} /></td>
                    <td><PathTag path={v.path} app={v.site === 'app'} /></td>
                    <td className="nw"><PlaceCell p={v} /></td><td><GearCell p={v} /></td>
                    <td>{v.source ?? 'Directo'}</td><td className="n r nw">{v.duration_ms ? dur(v.duration_ms) : ''}</td>
                  </PersonRow></Fragment>))}
              {mode === 'visitor_list' && (d.rows as Visitor[]).map((v) => {
                const p = { ...v, visitor_id: v.id };
                return (
                  <PersonRow key={v.who} p={p}>
                    <td><Person p={p} live={v.live} sub={v.email ?? (v.visits > 1 ? 'Ya había venido' : 'Primera vez')} /></td>
                    <td><PlanTag plans={v.plans} known={!!v.user_id} /></td>
                    <td><DayStrip days={v.days} n={days} /><small className="de">{fromText(v.first_source || v.first_referrer)}</small></td>
                    <td className="nw"><PlaceCell p={v} /></td><td><GearCell p={v} /></td>
                    <td className="n r">{fmt(v.pv)}</td><td className="n r nw">{v.time_ms ? dur(v.time_ms) : ''}</td>
                    <td className="nw">{v.live ? <Now /> : dayKey(v.last_at) === dayKey() ? hour(v.last_at) : lastSeen(v.last_at)}</td>
                  </PersonRow>
                );
              })}
            </tbody>
          </table></div>
          <Pages page={list.page} size={list.size} total={d.total} onPage={turn} />
        </>}
      </Box>
    </>
  );
}
