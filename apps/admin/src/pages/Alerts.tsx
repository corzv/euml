// Alertas: picos de peticiones (por IP o por llave), errores del servidor, cuentas en masa y correos que rebotan.
// Una alerta abierta que se repite sube su cuenta en lugar de duplicarse. Abiertas y revisadas van paginadas.
import { ago, api, date, fmt } from '../api';
import { act, Card, Empty, Grid, Head, Loading, Pager, Pill, usePaged } from '../ui';

interface Alert { id: number; at: string; last_at: string; kind: string; severity: 'info' | 'warn' | 'critical'; title: string; detail: Record<string, unknown>; count: number; acked_at: string | null }
const SEV: Record<string, [string, 'muted' | 'warn' | 'crit']> = { info: ['Aviso', 'muted'], warn: ['Atención', 'warn'], critical: ['Crítica', 'crit'] };

function List({ rows, closed, onAck }: { rows: Alert[]; closed?: boolean; onAck?: (id: number) => void }) {
  return (
    <ul className="alerts">
      {rows.map((a) => (
        <li key={a.id} className={`${closed ? 'off' : ''}${a.severity === 'critical' && !closed ? ' crit' : ''}`}>
          <Pill tone={SEV[a.severity]?.[1] ?? 'muted'}>{SEV[a.severity]?.[0]}</Pill>
          <div>
            <b>{a.title}</b>
            <small className="muted">{a.count > 1 ? `${fmt(a.count)} veces, la última ${ago(a.last_at).toLowerCase()}` : ago(a.at)}{closed && a.acked_at ? `. Revisada el ${date(a.acked_at)}` : ''}</small>
            <code className="detail">{Object.entries(a.detail).filter(([, v]) => v !== null && v !== '').map(([k, v]) => `${k}: ${String(v)}`).join('   ')}</code>
          </div>
          {onAck && <button type="button" className="btn ghost sm" onClick={() => onAck(a.id)}>Revisada</button>}
        </li>
      ))}
    </ul>
  );
}

export function Alerts() {
  const open = usePaged<Alert>('alerts', { acked: false }, 15, 30_000);
  const done = usePaged<Alert>('alerts', { acked: true }, 15);
  const reload = () => { void open.reload(); void done.reload(); };
  const ack = (id: number | 'all') => act(() => api('/admin/alerts', { ack: id }), id === 'all' ? 'Todas revisadas.' : 'Alerta revisada.').then(reload);
  const n = open.data?.total ?? 0;
  return (
    <>
      <Head title="Alertas" text="Los límites se ajustan en Configuración. Las críticas también llegan al correo de alertas." />
      {!open.data ? <Loading error={open.error} /> : (
        <Grid>
          <Card span={12} title={n ? `${fmt(n)} sin revisar` : 'Todo en orden'} actions={n > 1 && <button type="button" className="btn ghost sm" onClick={() => void ack('all')}>Marcar todas</button>}
            foot={n > open.size && <Pager page={open.page} size={open.size} total={n} onPage={open.setPage} loading={open.loading} />}>
            {n ? <List rows={open.data.rows} onAck={(id) => void ack(id)} /> : <Empty>No hay alertas abiertas.</Empty>}
          </Card>
          {done.data && done.data.total > 0 && (
            <Card span={12} title="Revisadas" note="Se borran 90 días después de revisarse."
              foot={<Pager page={done.page} size={done.size} total={done.data.total} onPage={done.setPage} loading={done.loading} />}>
              <List rows={done.data.rows} closed />
            </Card>
          )}
        </Grid>
      )}
    </>
  );
}
