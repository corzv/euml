// Uso del editor: personas activas, tiempo, qué hacen en el lienzo, qué exportan y cómo están los diagramas.
import { ago, fmt } from '../api';
import { BarList, Stat, TimeChart } from '../charts';
import { Card, Head, Loading, useLoad, type PageProps } from '../ui';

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
  recent: { at: string; name: string; props: Record<string, unknown>; email: string | null }[];
}

const ACTION: Record<string, string> = { node: 'Símbolos agregados', edge: 'Conexiones', zone: 'Zonas', delete: 'Borrados', undo: 'Deshacer', redo: 'Rehacer', duplicate: 'Duplicar' };
const EVENT: Record<string, string> = {
  editor_open: 'Abrió el editor', diagram_create: 'Creó un diagrama', project_create: 'Creó un proyecto', export: 'Exportó',
  sign_in: 'Entró', sign_up: 'Creó su cuenta', sign_out: 'Salió',
};
const ORIGIN: Record<string, string> = { example: 'Ejemplo', pattern: 'Patrón de la galería', own: 'Diagrama propio', demo: 'Demo', share_view: 'Link para ver', share_edit: 'Link para editar' };

export function EditorUsage({ days, setDays }: PageProps) {
  const { data, error } = useLoad<EditorData>('/admin/editor', { days }, 60_000);
  return (
    <>
      <Head title="Editor" text="Uso agrupado por minuto: no se guarda el contenido de los diagramas, solo cuánto y qué se usa." days={days} setDays={setDays} />
      {!data ? <Loading error={error} /> : (
        <div className="grid">
          <div className="stats wide">
            <Stat label="Minutos activos" value={data.active_minutes} hint={`${fmt(data.sessions)} sesiones`} />
            <Stat label="Minutos por sesión" value={data.sessions ? Math.round(data.active_minutes / data.sessions) : 0} />
            <Stat label="Diagramas en la nube" value={data.diagrams.total ?? 0} hint={`${fmt(data.diagrams.new)} nuevos, ${fmt(data.diagrams.updated)} editados`} />
            <Stat label="Proyectos" value={data.diagrams.projects ?? 0} hint={`${fmt(data.diagrams.shares)} links compartidos activos`} />
            <Stat label="Símbolos por diagrama" value={data.diagrams.avg_nodes ?? 0} hint={`${data.diagrams.size_mb} MB en total, ${fmt(data.diagrams.trash)} en papelera`} />
          </div>
          <Card wide title="Personas en el editor por día" note="Con cuenta y sin cuenta (probando el editor).">
            <TimeChart data={data.active} series={[{ key: 'users', label: 'Con cuenta' }, { key: 'guests', label: 'Sin cuenta', dashed: true, tone: 2 }]} />
          </Card>
          <Card title="Acciones en el lienzo">
            <BarList rows={Object.entries(data.actions).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: ACTION[k] ?? k, value: v, key: k }))} />
          </Card>
          <Card title="Símbolos más usados">
            <BarList rows={data.stereotypes.map((s) => ({ label: <code>{s.stereotype}</code>, value: s.n, key: s.stereotype }))} />
          </Card>
          <Card title="Hitos">
            <BarList extra="Veces" rows={data.events.map((e) => ({ label: EVENT[e.name] ?? e.name, value: e.n, note: `${fmt(e.people)} personas`, key: e.name }))} />
          </Card>
          <Card title="Cómo abren el editor">
            <BarList rows={data.opens.map((o) => ({ label: ORIGIN[o.origin] ?? o.origin, value: o.n, key: o.origin }))} />
          </Card>
          <Card title="Exportaciones">
            <BarList rows={data.exports.map((o) => ({ label: o.format.toUpperCase(), value: o.n, key: o.format }))} empty="Nadie ha exportado en este periodo." />
          </Card>
          <Card title="Marcos de los proyectos">
            <BarList rows={data.frameworks.map((f) => ({ label: f.framework, value: f.n, key: f.framework }))} />
          </Card>
          <Card title="Quién lo usa más" note="Minutos activos en el periodo.">
            <BarList rows={data.top_users.map((u) => ({ label: <span>{u.name || u.email}<small className="muted"> {u.name ? u.email : ''}</small></span>, value: u.minutes, note: `${fmt(u.sessions)} sesiones`, key: u.id }))} />
          </Card>
          <Card title="Actividad reciente">
            <ul className="feed">
              {data.recent.map((r, i) => (
                <li key={i}><span>{EVENT[r.name] ?? r.name}{r.props.format ? ` ${String(r.props.format).toUpperCase()}` : ''}{r.props.origin ? `: ${ORIGIN[String(r.props.origin)] ?? r.props.origin}` : ''}</span>
                  <small>{r.email ?? 'Sin cuenta'}, {ago(r.at).toLowerCase()}</small></li>
              ))}
              {!data.recent.length && <p className="empty">Sin actividad todavía.</p>}
            </ul>
          </Card>
        </div>
      )}
    </>
  );
}
