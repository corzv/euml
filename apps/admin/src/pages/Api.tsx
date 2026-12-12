// API y MCP: volumen por día y estado, rutas con su latencia, quién llama más, llaves y los errores (paginados).
import { ago, api, countryName, date, fmt } from '../api';
import { Breakdown, RankList, Stat, StatusBars } from '../charts';
import { Icon } from '../icons';
import { Avatar } from '../people';
import { act, Card, Empty, Grid, Head, Loading, Pager, Pill, useLoad, useLocalPage, usePaged, type PageProps } from '../ui';

interface ApiData {
  totals: { requests: number; errors: number; client_errors: number; mcp: number; p95_ms: number; rate_limited: number };
  series: { d: string; ok: number; c4: number; c5: number }[];
  routes: { route: string; n: number; errors: number; client_errors: number; p50: number; p95: number }[];
  callers: { ip_prefix: string | null; country: string | null; n: number; users: number; network: string | null }[];
  keys: { id: string; name: string; prefix: string; created_at: string; last_used_at: string | null; revoked_at: string | null; email: string; n: number }[];
}
interface ErrRow { at: string; route: string; method: string; status: number; error: string | null; ms: number; ip_prefix: string | null }

export function ApiPage({ days, setDays }: PageProps) {
  const { data, error, reload } = useLoad<ApiData>('/admin/api', { days }, 60_000);
  const t = data?.totals;
  const ok = t ? t.requests - t.errors - t.client_errors : 0;
  return (
    <>
      <Head title="API y MCP" text="Cada llamada a /api del editor, sin contar la analítica. El MCP y la API pública aparecen aquí al activarse." days={days} setDays={setDays} />
      {!data || !t ? <Loading error={error} /> : (
        <>
          <div className="kpis k5">
            <Stat icon={<Icon name="pulse" />} label="Peticiones" value={t.requests} spark={data.series.map((s) => s.ok + s.c4 + s.c5)} />
            <Stat icon={<Icon name="x" />} label="Errores del servidor" value={t.errors} spark={data.series.map((s) => s.c5)} hint={t.requests ? `${((t.errors / t.requests) * 100).toFixed(1)}% del total` : undefined} />
            <Stat icon={<Icon name="minus" />} label="Errores del cliente" value={t.client_errors} spark={data.series.map((s) => s.c4)} hint={`${fmt(t.rate_limited)} por límite`} />
            <Stat icon={<Icon name="clock" />} label="Latencia p95" value={t.p95_ms} format={(n) => `${fmt(n)} ms`} />
            <Stat icon={<Icon name="link" />} label="Llamadas al MCP" value={t.mcp} hint={t.requests ? `${Math.round((t.mcp / t.requests) * 100)}% del total` : undefined} />
          </div>
          <Grid>
            <Card span={8} title="Peticiones por día"><StatusBars data={data.series} height={220} /></Card>
            <Card span={4} title="Cómo terminaron">
              <Breakdown rows={[{ key: 'ok', label: 'Correctas', value: ok }, { key: '4', label: 'Error del cliente', value: t.client_errors }, { key: '5', label: 'Error del servidor', value: t.errors }]} />
            </Card>
            <Routes rows={data.routes} />
            <Card span={4} title="Quién llama más" note="Por prefijo de IP.">
              <RankList max={10} head={['Origen', 'Llamadas']} rows={data.callers.map((c) => ({
                key: c.ip_prefix ?? '?', label: <code>{c.ip_prefix ?? '?'}</code>, value: c.n,
                note: `${c.network ?? countryName(c.country)}${c.users ? `, ${c.users} ${c.users === 1 ? 'cuenta' : 'cuentas'}` : ''}`,
              }))} />
            </Card>
            <Keys rows={data.keys} reload={reload} />
            <Errors days={days} />
          </Grid>
        </>
      )}
    </>
  );
}

function Routes({ rows }: { rows: ApiData['routes'] }) {
  const page = useLocalPage(rows, 10);
  return (
    <Card span={8} title="Rutas" flush foot={page.pager}>
      {!rows.length ? <Empty>Sin llamadas en este periodo.</Empty> : (
        <div className="scroll-x"><table className="tbl">
          <thead><tr><th>Ruta</th><th className="n">Llamadas</th><th className="n">4xx</th><th className="n">5xx</th><th className="n">p50</th><th className="n">p95</th></tr></thead>
          <tbody>{page.rows.map((r) => (
            <tr key={r.route}><td><code>{r.route}</code></td><td className="n">{fmt(r.n)}</td><td className="n dim">{fmt(r.client_errors)}</td>
              <td className="n">{r.errors ? <Pill tone="crit">{fmt(r.errors)}</Pill> : <span className="dim">0</span>}</td><td className="n">{fmt(r.p50)} ms</td><td className="n">{fmt(r.p95)} ms</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </Card>
  );
}

function Keys({ rows, reload }: { rows: ApiData['keys']; reload: () => void }) {
  const page = useLocalPage(rows, 8);
  return (
    <Card span={12} title="Llaves de API" note="Para el MCP y la API pública." flush foot={page.pager}>
      {!rows.length ? <Empty>Nadie ha creado llaves todavía.</Empty> : (
        <div className="scroll-x"><table className="tbl"><thead><tr><th>Llave</th><th>Dueño</th><th>Prefijo</th><th className="n">Llamadas</th><th>Estado</th><th /></tr></thead>
          <tbody>{page.rows.map((k) => (
            <tr key={k.id} className={k.revoked_at ? 'off' : ''}>
              <td><b>{k.name}</b><div className="muted">Creada el {date(k.created_at)}</div></td>
              <td><span className="who"><Avatar seed={k.email} size={24} /><span>{k.email}</span></span></td>
              <td><code>{k.prefix}…</code></td>
              <td className="n">{fmt(k.n)}</td><td className="dim">{k.revoked_at ? `Revocada ${date(k.revoked_at)}` : `Usada ${ago(k.last_used_at).toLowerCase()}`}</td>
              <td>{!k.revoked_at && <button type="button" className="link" onClick={() => void act(() => api('/admin/keys/revoke', { id: k.id }), 'Llave revocada.').then(reload)}>Revocar</button>}</td>
            </tr>
          ))}</tbody></table></div>
      )}
    </Card>
  );
}

function Errors({ days }: { days: number }) {
  const list = usePaged<ErrRow>('api_errors', { days }, 15, 60_000);
  const d = list.data;
  return (
    <Card span={12} title="Errores y límites" note="Errores del servidor (5xx) y peticiones frenadas por el límite (429)." flush
      foot={d && <Pager page={list.page} size={list.size} total={d.total} onPage={list.setPage} loading={list.loading} />}>
      {!d ? <Loading error={list.error} h={160} /> : !d.rows.length ? <Empty>Sin errores del servidor en este periodo.</Empty> : (
        <div className="scroll-x"><table className="tbl">
          <thead><tr><th>Cuándo</th><th>Ruta</th><th>Estado</th><th>Código</th><th className="n">Tiempo</th><th>IP</th></tr></thead>
          <tbody>{d.rows.map((e, i) => (
            <tr key={i}><td className="nw dim">{date(e.at, true)}</td><td><code>{e.method} {e.route}</code></td><td><Pill tone={e.status >= 500 ? 'crit' : 'warn'}>{e.status}</Pill></td>
              <td className="ellip"><code>{e.error}</code></td><td className="n">{fmt(e.ms)} ms</td><td><code>{e.ip_prefix}</code></td></tr>
          ))}</tbody>
        </table></div>
      )}
    </Card>
  );
}
