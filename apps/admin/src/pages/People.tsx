// Personas: la misma gente antes y después de registrarse, en un tablero por etapa o en una lista.
import { useEffect, useState } from 'react';
import { dur } from '../api';
import { Empty } from '../art';
import { Box, DayStrip, Ghost, Header, lastSeen, Pages, Person, personId, PersonRow, PlanTag, plural, Tabs, Tag, TZ, Wait, type Someone } from '../kit';
import { openPerson } from '../nav';
import { daysLeft, payerName, planName, type Plan } from '../plans';
import { usePaged, type Paged } from '../ui';
import { PlaceCell, source } from '../visits';
import { Search } from '../Search';
import art from '../iso/people.svg?raw';

export interface PersonRowData extends Someone {
  who: string; created_at: string | null; last_at: string | null; sus: boolean; app: boolean; pages: number; days: string[]; app_ms: number;
  country: string | null; city: string | null; network: string | null; network_kind: string | null;
  source: string | null; referrer: string | null; first_path: string | null;
  unconfirmed: boolean; banned: boolean; is_admin: boolean; diagrams: number; errors: number; bad_mail: boolean; late: boolean; plans: Plan[]; stage: number;
}
type Counts = Record<'all' | 'accounts' | 'plan' | 'problems' | 'anon' | 'suspicious', number>;
type Filter = keyof Counts;

export const STAGES = [
  ['Visita', 'Solo ha visto el sitio'], ['Explora', 'Abrió el editor sin cuenta'], ['Se registró', 'Tiene cuenta, sin diagramas'],
  ['Dibuja', 'Ya hizo diagramas'], ['Tiene plan', 'Pagado, otorgado o de equipo'],
] as const;
const FILTERS: [Filter, string][] = [['all', 'Todas'], ['accounts', 'Con cuenta'], ['plan', 'Con plan'], ['problems', 'Con problemas'], ['anon', 'Sin cuenta'], ['suspicious', 'Dudosas']];

export const Problems = ({ p }: { p: PersonRowData }) => <>
  {p.banned && <Tag tone="crit">Suspendida</Tag>}
  {p.errors > 0 && <Tag tone="crit">{plural(p.errors, 'error', 'errores')}</Tag>}
  {p.bad_mail && <Tag tone="crit">No recibe correos</Tag>}
  {p.unconfirmed && <Tag tone="warn">Sin confirmar</Tag>}
</>;

/** La razón por la que vale la pena mirarla, en una línea. */
function why(p: PersonRowData) {
  const plan = p.plans[0];
  if (p.late) return 'Su último pago no pasó';
  if (p.bad_mail) return 'Su correo no recibe mensajes';
  if (plan?.source === 'grant' && plan.until) return `Su ${planName(plan)} otorgado vence en ${plural(daysLeft(plan.until), 'día', 'días')}`;
  if (plan?.source === 'team') return `Tiene plan por el equipo de ${payerName(plan)}`;
  if (p.unconfirmed) return 'Todavía no confirma su correo';
  if (p.days.length > 2) return `Ha venido ${p.days.length} días`;
  if (p.app_ms > 60_000) return `${dur(p.app_ms)} en el editor`;
  return p.first_path ? `Entró por ${p.first_path}` : 'Sin visitas registradas';
}

function PersonCard({ p, days }: { p: PersonRowData; days: number }) {
  return (
    <button type="button" className="pc" onClick={() => openPerson(personId(p))}>
      <Person p={p} sub={`${p.city ? `${p.city}, ` : ''}${lastSeen(p.last_at).toLowerCase()}`} />
      <p>{why(p)}</p>
      <span className="ps">
        {p.plans.length > 0 && <PlanTag plans={p.plans} known />}
        <Problems p={p} />
        {p.diagrams > 0 && <Tag>{plural(p.diagrams, 'diagrama', 'diagramas')}</Tag>}
      </span>
      <DayStrip days={p.days} n={days} />
    </button>
  );
}

/** Qué significa que una etapa esté vacía. */
const NOBODY = ['Nadie se quedó solo en el sitio', 'Nadie probó el editor sin cuenta', 'Todas las cuentas ya dibujaron', 'Falta que alguien guarde su primer diagrama', 'Todavía nadie tiene un plan'];

export function People({ days }: { days: number }) {
  const [view, setView] = useState<'board' | 'list'>(() => (localStorage.getItem('euml.admin.people') === 'list' ? 'list' : 'board'));
  const [filter, setFilter] = useState<Filter>('all');
  const [stage, setStage] = useState<number | null>(null);
  const [q, setQ] = useState('');
  const pick = (v: 'board' | 'list') => { setView(v); setStage(null); localStorage.setItem('euml.admin.people', v); };
  const board = view === 'board';
  const list = usePaged<PersonRowData, { counts: Counts; stages: number[] }>('people', { days, tz: TZ, q, filter, stage, board }, board ? 6 : 25);
  // Al cambiar entre tablero y lista, lo que hay en pantalla es de la otra vista hasta que llega lo nuevo.
  const d = list.data as (Paged<PersonRowData> & { counts: Counts; stages: number[] }) | null;
  useEffect(() => { if (filter === 'suspicious' && board) pick('list'); }, [filter]);
  const see = (n: number) => { setView('list'); setStage(n); };
  return (
    <>
      <Header title="Personas" text="La misma gente antes y después de registrarse, acomodada por hasta dónde ha llegado." art={art}>
        <Tabs label="Vista" value={view} onChange={pick} options={[['board', 'Por etapa'], ['list', 'En lista']]} />
      </Header>
      <div className="flt">
        <Search value={q} onChange={setQ} placeholder="Nombre, correo, ciudad o red" />
        <Tabs label="Filtro" value={filter} onChange={(v) => { setFilter(v); setStage(null); }} options={FILTERS.map(([k, l]) => [k, d ? `${l} ${d.counts[k]}` : l])} />
        {stage !== null && <button type="button" className="chip" onClick={() => setStage(null)}>{STAGES[stage]![0]}<span aria-label="Quitar">×</span></button>}
      </div>
      {!d ? <Wait error={list.error} retry={() => void list.reload()} /> : board ? (
        <div className="board">
          {STAGES.map(([name, text], i) => {
            const rows = d.rows.filter((r) => r.stage === i).slice(0, 6), n = d.stages[i] ?? 0;
            return (
              <div className="col" key={name}>
                <header><b>{name}</b><em>{n}</em><small>{text}</small></header>
                {rows.map((p) => <PersonCard key={p.who} p={p} days={days} />)}
                {!n && <Ghost rows={2}>{q || filter !== 'all' ? 'Nadie con estos filtros' : NOBODY[i]}</Ghost>}
                {n > rows.length && <button type="button" className="btn" onClick={() => see(i)}>Ver las {n}</button>}
              </div>
            );
          })}
        </div>
      ) : (
        <Box flush className="vis">
          {!d.rows.length ? <Empty row art="search" title={q ? `Nadie coincide con «${q}»` : 'Nadie con estos filtros'}
            action={<button type="button" className="btn" onClick={() => { setQ(''); setFilter('all'); setStage(null); }}>Quitar los filtros</button>}><p>Se busca en el nombre, el correo, la ciudad y la red de quienes vinieron en este periodo.</p></Empty> : <><div className="sc"><table>
            <thead><tr><th>Persona</th><th>Etapa</th><th>Plan</th><th>Días con visitas</th><th>Última visita</th><th className="r">En el editor</th><th className="r">Diagramas</th><th>Lugar y red</th><th>Problemas</th></tr></thead>
            <tbody>
              {d.rows.map((p) => (
                <PersonRow key={p.who} p={p}>
                  <td><Person p={p} /></td>
                  <td className="nw">{p.sus ? 'Dudosa' : STAGES[p.stage]![0]}</td>
                  <td><PlanTag plans={p.plans} known={!!p.user_id} /></td>
                  <td><DayStrip days={p.days} n={days} /><small className="de">{p.source || p.referrer ? `Desde ${source(p.source, p.referrer)}` : p.first_path ? 'Escribió la dirección' : ''}</small></td>
                  <td className="nw">{lastSeen(p.last_at)}</td>
                  <td className="n r">{p.app_ms ? dur(p.app_ms) : ''}</td>
                  <td className="n r">{p.diagrams || ''}</td>
                  <td className="nw"><PlaceCell p={p} /></td>
                  <td><span className="ps"><Problems p={p} /></span></td>
                </PersonRow>
              ))}
            </tbody>
          </table></div>
          <Pages page={list.page} size={list.size} total={d.total} onPage={list.setPage} /></>}
        </Box>
      )}
    </>
  );
}
