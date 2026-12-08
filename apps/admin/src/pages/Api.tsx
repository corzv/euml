// API y MCP: volumen por día y estado, rutas con su latencia, quién llama más, llaves y los últimos errores.
import { ago, api, countryName, date, flag, fmt } from '../api';
import { BarList, Stat, StatusBars } from '../charts';
import { act, Card, Head, Loading, Pill, useLoad, type PageProps } from '../ui';

interface ApiData {
  totals: { requests: number; errors: number; client_errors: number; mcp: number; p95_ms: number; rate_limited: number };
  series: { d: string; ok: number; c4: number; c5: number }[];
  routes: { route: string; n: number; errors: number; client_errors: number; p50: number; p95: number }[];
  callers: { ip_prefix: string | null; country: string | null; n: number; users: number; network: string | null }[];
  keys: { id: string; name: string; prefix: string; created_at: string; last_used_at: string | null; revoked_at: string | null; email: string; n: number }[];
  errors: { at: string; route: string; method: string; status: number; error: string | null; ms: number; ip_prefix: string | null }[];
}

export function ApiPage({ days, setDays }: PageProps) {
  const { data, error, reload } = useLoad<ApiData>('/admin/api', { days }, 60_000);
  return (
    <>
      <Head title="API y MCP" text="Cada llamada a /api del editor, sin contar la analítica. El MCP y la API pública aparecen aquí al activarse." days={days} setDays={setDays} />
      {!data ? <Loading error={error} /> : (
        <div className="grid">
          <div className="stats wide">
            <Stat label="Peticiones" value={data.totals.requests} />
            <Stat label="Errores del servidor" value={data.totals.errors} hint={data.totals.requests ? `${((data.totals.errors / data.totals.requests) * 100).toFixed(1)}% del total` : undefined} />
            <Stat label="Errores del cliente" value={data.totals.client_errors} hint="Sin sesión, datos mal formados, límites" />
            <Stat label="Latencia p95" value={data.totals.p95_ms} format={(n) => `${fmt(n)} ms`} />
            <Stat label="Llamadas al MCP" value={data.totals.mcp} />
          </div>
          <Card wide title="Peticiones por día"><StatusBars data={data.series} /></Card>
          <Card wide title="Rutas">
            <div className="scroll-x">
              <table className="tbl">
                <thead><tr><th>Ruta</th><th className="n">Llamadas</th><th className="n">4xx</th><th className="n">5xx</th><th className="n">p50</th><th className="n">p95</th></tr></thead>
                <tbody>{data.routes.map((r) => (
                  <tr key={r.route}><td><code>{r.route}</code></td><td className="n">{fmt(r.n)}</td><td className="n">{fmt(r.client_errors)}</td>
                    <td className="n">{r.errors ? <Pill tone="crit">{fmt(r.errors)}</Pill> : 0}</td><td className="n">{fmt(r.p50)} ms</td><td className="n">{fmt(r.p95)} ms</td></tr>
                ))}</tbody>
              </table>
            </div>
          </Card>
          <Card title="Quién llama más" note="Por prefijo de IP.">
            <BarList rows={data.callers.map((c) => ({
              label: <span><code>{c.ip_prefix ?? '?'}</code> <small className="muted">{flag(c.country)} {c.network ?? countryName(c.country)}</small></span>,
              value: c.n, note: c.users ? `${c.users} cuentas` : undefined, key: c.ip_prefix ?? '?',
            }))} />
          </Card>
          <Card title="Llaves de API" note="Para el MCP y la API pública.">
            {!data.keys.length ? <p className="empty">Nadie ha creado llaves todavía.</p> : (
              <table className="tbl compact"><tbody>{data.keys.map((k) => (
                <tr key={k.id} className={k.revoked_at ? 'off' : ''}>
                  <td>{k.name}<div className="muted">{k.email}</div></td><td><code>{k.prefix}…</code></td>
                  <td className="n">{fmt(k.n)}</td><td>{k.revoked_at ? `Revocada ${date(k.revoked_at)}` : `Usada ${ago(k.last_used_at).toLowerCase()}`}</td>
                  <td>{!k.revoked_at && <button type="button" className="link" onClick={() => void act(() => api('/admin/keys/revoke', { id: k.id }), 'Llave revocada.').then(reload)}>Revocar</button>}</td>
                </tr>
              ))}</tbody></table>
            )}
          </Card>
          <Card wide title="Últimos errores y límites">
            {!data.errors.length ? <p className="empty">Sin errores del servidor en este periodo.</p> : (
              <div className="scroll-x"><table className="tbl">
                <thead><tr><th>Cuándo</th><th>Ruta</th><th>Estado</th><th>Código</th><th className="n">Tiempo</th><th>IP</th></tr></thead>
                <tbody>{data.errors.map((e, i) => (
                  <tr key={i}><td>{date(e.at, true)}</td><td><code>{e.method} {e.route}</code></td><td><Pill tone={e.status >= 500 ? 'crit' : 'warn'}>{e.status}</Pill></td>
                    <td><code>{e.error}</code></td><td className="n">{fmt(e.ms)} ms</td><td><code>{e.ip_prefix}</code></td></tr>
                ))}</tbody>
              </table></div>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
