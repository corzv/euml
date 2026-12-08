// Alertas: picos de peticiones (por IP o por llave), errores del servidor, cuentas en masa y correos que rebotan.
// Una alerta abierta que se repite sube su cuenta en lugar de duplicarse.
import { ago, api, date, fmt } from '../api';
import { act, Card, Head, Loading, Pill, useLoad } from '../ui';

interface Alert { id: number; at: string; last_at: string; kind: string; severity: 'info' | 'warn' | 'critical'; title: string; detail: Record<string, unknown>; count: number; acked_at: string | null }
const SEV: Record<string, [string, 'muted' | 'warn' | 'crit']> = { info: ['Aviso', 'muted'], warn: ['Atención', 'warn'], critical: ['Crítica', 'crit'] };

export function Alerts() {
  const { data, error, reload } = useLoad<{ rows: Alert[] }>('/admin/alerts', {}, 30_000);
  const open = data?.rows.filter((a) => !a.acked_at) ?? [];
  const done = data?.rows.filter((a) => a.acked_at) ?? [];
  const ack = (id: number | 'all') => act(() => api('/admin/alerts', { ack: id }), id === 'all' ? 'Todas revisadas.' : 'Alerta revisada.').then(reload);
  const List = ({ rows, closed }: { rows: Alert[]; closed?: boolean }) => (
    <ul className="alerts">
      {rows.map((a) => (
        <li key={a.id} className={closed ? 'off' : ''}>
          <Pill tone={SEV[a.severity]?.[1] ?? 'muted'}>{SEV[a.severity]?.[0]}</Pill>
          <div>
            <b>{a.title}</b>
            <small className="muted">{a.count > 1 ? `${fmt(a.count)} veces, la última ${ago(a.last_at).toLowerCase()}` : ago(a.at)}{closed && a.acked_at ? `. Revisada el ${date(a.acked_at)}` : ''}</small>
            <code className="detail">{Object.entries(a.detail).filter(([, v]) => v !== null && v !== '').map(([k, v]) => `${k}: ${String(v)}`).join('   ')}</code>
          </div>
          {!closed && <button type="button" className="btn ghost sm" onClick={() => void ack(a.id)}>Revisada</button>}
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <Head title="Alertas" text="Los límites se ajustan en Configuración. Las críticas también llegan al correo de alertas." />
      {!data ? <Loading error={error} /> : (
        <div className="grid">
          <Card wide title={open.length ? `${open.length} sin revisar` : 'Todo en orden'} actions={open.length > 1 && <button type="button" className="btn ghost sm" onClick={() => void ack('all')}>Marcar todas</button>}>
            {open.length ? <List rows={open} /> : <p className="empty">No hay alertas abiertas.</p>}
          </Card>
          {done.length > 0 && <Card wide title="Revisadas"><List rows={done.slice(0, 50)} closed /></Card>}
        </div>
      )}
    </>
  );
}
