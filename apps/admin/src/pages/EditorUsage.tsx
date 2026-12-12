// Uso del editor: personas activas, tiempo, qué hacen en el lienzo, qué exportan y cómo están los diagramas. La
// actividad va paginada en el servidor y junta los eventos iguales y seguidos de una persona en una sola fila.
import { ago, fmt } from '../api';
import { Columns, Breakdown, Mosaic, RankList, Stat, TimeChart } from '../charts';
import { Icon } from '../icons';
import { Avatar } from '../people';
import { Card, Empty, Grid, Head, Loading, Pager, useLoad, usePaged, type PageProps } from '../ui';
import { EVENT, eventText, openVisitor, ORIGIN, Who } from './Visitors';

interface EditorData {
  active: { d: string; users: number; guests: number; minutes: number }[];
  events: { name: string; n: number; people: number }[];
  actions: Record<string, number>;
  stereotypes: { stereotype: string; n: number }[];
  exports: { format: string; n: number }[];
  opens: { origin: string; n: number }[];
  active_minutes: number; sessions: number;
  frameworks: { framework: string; n: number }[];
  diagrams: Record<string, number>;
  top_users: { id: string; email: string; name: string | null; minutes: number; sessions: number }[];
}
interface Activity { first_at: string; at: string; n: number; name: string; props: Record<string, unknown>; user_id: string | null; visitor_id: string | null; email: string | null }

const ACTION: Record<string, string> = { node: 'Símbolos', edge: 'Conexiones', zone: 'Zonas', delete: 'Borrados', undo: 'Deshacer', redo: 'Rehacer', duplicate: 'Duplicar' };

export function EditorUsage({ days, setDays }: PageProps) {
  const { data, error } = useLoad<EditorData>('/admin/editor', { days }, 60_000);
  return (
    <>
      <Head title="Editor" text="Uso agrupado por minuto: no se guarda el contenido de los diagramas, solo cuánto y qué se usa." days={days} setDays={setDays} />
      {!data ? <Loading error={error} /> : (
        <>
          <div className="kpis k5">
            <Stat icon={<Icon name="clock" />} label="Minutos activos" value={data.active_minutes} spark={data.active.map((a) => a.minutes)} hint={`${fmt(data.sessions)} sesiones`} />
            <Stat icon={<Icon name="users" />} label="Minutos por sesión" value={data.sessions ? Math.round(data.active_minutes / data.sessions) : 0} hint="Promedio del periodo" />
            <Stat icon={<Icon name="diagram" />} label="Diagramas en la nube" value={data.diagrams.total ?? 0} hint={`${fmt(data.diagrams.new)} nuevos, ${fmt(data.diagrams.updated)} editados`} />
            <Stat icon={<Icon name="layers" />} label="Proyectos" value={data.diagrams.projects ?? 0} hint={`${fmt(data.diagrams.shares)} links compartidos activos`} />
            <Stat icon={<Icon name="pages" />} label="Símbolos por diagrama" value={data.diagrams.avg_nodes ?? 0} hint={`${data.diagrams.size_mb} MB, ${fmt(data.diagrams.trash)} en papelera`} />
          </div>
          <Grid>
            <Card span={8} title="Personas en el editor por día" note="Con cuenta y sin cuenta (probando el editor).">
              <TimeChart height={240} data={data.active} series={[{ key: 'users', label: 'Con cuenta' }, { key: 'guests', label: 'Sin cuenta', dashed: true, tone: 2 }]} />
            </Card>
            <Card span={4} title="Cómo abren el editor">
              <Breakdown rows={data.opens.map((o) => ({ key: o.origin, label: ORIGIN[o.origin] ?? o.origin, value: o.n }))} />
            </Card>

            <Card span={6} title="Acciones en el lienzo">
              <Columns height={210} rows={Object.entries(data.actions).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ key: k, label: ACTION[k] ?? k, value: v }))} />
            </Card>
            <Card span={3} title="Exportaciones">
              <Breakdown rows={data.exports.map((o) => ({ key: o.format, label: o.format.toUpperCase(), value: o.n }))} empty="Nadie ha exportado en este periodo." />
            </Card>
            <Card span={3} title="Marcos de los proyectos">
              <Breakdown rows={data.frameworks.map((f) => ({ key: f.framework, label: f.framework, value: f.n }))} empty="Sin proyectos todavía." />
            </Card>

            <Card span={8} title="Símbolos más usados" note="El tamaño es cuántas veces se agregó.">
              <Mosaic height={260} max={14} rows={data.stereotypes.map((x) => ({ key: x.stereotype, label: <code>{x.stereotype}</code>, value: x.n, title: x.stereotype }))} />
            </Card>
            <Card span={4} title="Hitos">
              <RankList head={['Hito', 'Veces']} rows={data.events.map((e) => ({ key: e.name, label: EVENT[e.name] ?? e.name, note: `${fmt(e.people)} ${e.people === 1 ? 'persona' : 'personas'}`, value: e.n }))} />
            </Card>

            <Card span={5} title="Quién lo usa más" note="Minutos activos en el periodo.">
              {!data.top_users.length ? <Empty>Nadie con cuenta todavía.</Empty> : (
                <RankList head={['Persona', 'Minutos']} rows={data.top_users.slice(0, 9).map((u) => ({
                  key: u.id, lead: <Avatar seed={u.id} size={28} />, label: u.name || u.email.split('@')[0], note: `${u.email}, ${fmt(u.sessions)} sesiones`, value: u.minutes,
                }))} />
              )}
            </Card>
            <ActivityCard days={days} />
          </Grid>
        </>
      )}
    </>
  );
}

function ActivityCard({ days }: { days: number }) {
  const list = usePaged<Activity>('activity', { days }, 9, 60_000);
  const d = list.data;
  return (
    <Card span={7} title="Actividad reciente" note="Lo que se repite seguido va en una sola fila con su cuenta."
      foot={d && <Pager page={list.page} size={list.size} total={d.total} onPage={list.setPage} loading={list.loading} />}>
      {!d ? <Loading error={list.error} h={200} /> : !d.rows.length ? <Empty>Sin actividad todavía.</Empty> : (
        <ul className="feed">
          {d.rows.map((r, i) => {
            const seed = r.visitor_id ?? r.user_id ?? String(i);
            return (
              <li key={`${r.at}${i}`} style={r.visitor_id ? { cursor: 'pointer' } : undefined} onClick={() => r.visitor_id && openVisitor(r.visitor_id)}>
                <Who id={seed} seed={r.user_id} email={r.email} size={28} sub={<>{eventText(r.name, r.props)}{r.n > 1 && <span className="x-n" style={{ marginLeft: 6 }}>×{r.n}</span>}</>} />
                <small title={new Date(r.at).toLocaleString('es-MX')}>{ago(r.at)}</small>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
