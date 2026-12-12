// Configuración global: analítica, límites y alertas, registro de cuentas, estado de las integraciones, quién
// administra y el historial de lo que se hizo desde el panel.
import { useEffect, useState } from 'react';
import { api, date, fmt } from '../api';
import { Icon } from '../icons';
import { Avatar } from '../people';
import { act, Card, Empty, Grid, Head, Loading, Pager, Pill, useLoad, usePaged } from '../ui';
import type { Me } from '../Auth';

interface SettingsData {
  settings: Record<string, unknown>;
  health: { db_ms: number; env: string; region: string | null; commit: string | null; integrations: Record<string, boolean> };
}

const TOGGLES: [string, string, string][] = [
  ['tracking_enabled', 'Analítica', 'Guardar visitas y eventos de la landing y del editor.'],
  ['track_app', 'Analítica del editor', 'Además de la landing, el uso del editor (tiempo, símbolos, exportar).'],
  ['merge_visitors', 'Reconocer visitantes que perdieron su id', 'Por huella del día (red, navegador, idioma, zona y pantalla), nunca en redes escolares.'],
  ['signups_enabled', 'Registro de cuentas', 'Apagarlo frena cualquier alta nueva (para emergencias: bots o abuso).'],
];
const NUMBERS: [string, string, string][] = [
  ['track_rate_per_min', 'Eventos de analítica por minuto, por IP', 'Lo que pase se descarta y abre una alerta.'],
  ['api_rate_per_min', 'Peticiones a la API por minuto, por IP o llave', 'Al pasarlo se abre una alerta crítica.'],
  ['alert_5xx_per_5min', 'Errores del servidor en 5 minutos', 'Alerta crítica al llegar a este número.'],
  ['alert_signups_per_hour', 'Cuentas nuevas por hora', 'Alerta al llegar a este número.'],
  ['retention_days', 'Días que se guarda la analítica', 'Visitas, eventos y peticiones más viejas se borran cada hora.'],
];
const INTEGRATIONS: [string, string][] = [
  ['stripe', 'Stripe'], ['stripe_live', 'Stripe en modo real'], ['stripe_webhook', 'Webhook de Stripe'], ['resend', 'Resend'],
  ['resend_webhook', 'Webhook de Resend (estado de correos)'], ['ipinfo', 'IPinfo (redes)'], ['track_salt', 'Sal propia de los hashes'], ['track_relay', 'Reenvío desde euml.dev'],
];

const cookie = (k: string) => document.cookie.match(new RegExp(`(?:^|;\\s*)${k}=([^;]+)`))?.[1] ?? null;

export function Settings({ me }: { me: Me }) {
  const { data, error, reload } = useLoad<SettingsData>('/admin/settings', {});
  const [nums, setNums] = useState<Record<string, string>>({});
  const [alertEmail, setAlertEmail] = useState('');
  const [mine, setMine] = useState(() => cookie('euml_nt') === '1');
  useEffect(() => {
    if (!data) return;
    setNums(Object.fromEntries(NUMBERS.map(([k]) => [k, String(data.settings[k] ?? '')])));
    setAlertEmail(String(data.settings.alert_email ?? ''));
  }, [data]);
  const save = (set: Record<string, unknown>, ok = 'Guardado.') => act(() => api('/admin/settings', { set }), ok).then(reload);
  const excludeMe = (on: boolean) => {
    // La cookie es de .euml.dev: la leen la landing y el editor y no cuentan este navegador.
    const domain = /(^|\.)euml\.dev$/.test(location.hostname) ? '; domain=.euml.dev' : '';
    document.cookie = `euml_nt=${on ? '1' : '0'}; path=/; max-age=${on ? 400 * 86400 : 0}; samesite=lax${domain}`;
    setMine(on);
  };
  return (
    <>
      <Head title="Configuración" text="Los cambios se aplican al momento, sin desplegar." />
      {!data ? <Loading error={error} /> : (
        <Grid>
          <Card span={6} title="Analítica y registro" note="Qué se guarda y quién puede crear cuenta.">
            {TOGGLES.map(([k, label, note]) => (
              <label className="switch-row" key={k}>
                <span><b>{label}</b><small>{note}</small></span>
                <input type="checkbox" role="switch" checked={data.settings[k] !== false} onChange={(e) => void save({ [k]: e.target.checked })} />
              </label>
            ))}
            <label className="switch-row">
              <span><b>No contar mis visitas</b><small>Solo en este navegador (cookie de euml.dev).</small></span>
              <input type="checkbox" role="switch" checked={mine} onChange={(e) => excludeMe(e.target.checked)} />
            </label>
          </Card>

          <Card span={6} title="Límites y alertas" note="Al pasarlos se abre una alerta.">
            {NUMBERS.map(([k, label, note]) => (
              <label className="num-row" key={k}>
                <span><b>{label}</b><small>{note}</small></span>
                <input type="number" value={nums[k] ?? ''} onChange={(e) => setNums({ ...nums, [k]: e.target.value })}
                  onBlur={() => { if (String(data.settings[k]) !== nums[k]) void save({ [k]: Number(nums[k]) }); }} />
              </label>
            ))}
            <label className="num-row">
              <span><b>Correo de alertas</b><small>Recibe las alertas críticas al abrirse. Vacío: solo en el panel.</small></span>
              <input type="email" value={alertEmail} placeholder={me.email} onChange={(e) => setAlertEmail(e.target.value)}
                onBlur={() => { if (alertEmail !== String(data.settings.alert_email ?? '')) void save({ alert_email: alertEmail }); }} />
            </label>
          </Card>

          <Card span={6} title="Estado" note="Integraciones y variables del servidor.">
            <div className="health">
              <span className="chip">Entorno {data.health.env}</span>
              {data.health.region && <span className="chip">Región {data.health.region}</span>}
              {data.health.commit && <span className="chip">Versión <code>{data.health.commit}</code></span>}
              <span className="chip"><Icon name="clock" />Base de datos a {fmt(data.health.db_ms)} ms</span>
            </div>
            <ul className="checks">
              {INTEGRATIONS.map(([k, label]) => {
                const on = !!data.health.integrations[k];
                return (
                  <li key={k} className={on ? '' : k === 'stripe_live' ? 'off na' : 'off'} title={on ? 'Listo' : 'Falta configurar'}>
                    <span className="ck"><Icon name={on ? 'check' : k === 'stripe_live' ? 'minus' : 'x'} /></span>{label}
                  </li>
                );
              })}
            </ul>
          </Card>

          <Admins me={me} />
          <Audit />
        </Grid>
      )}
    </>
  );
}

function Admins({ me }: { me: Me }) {
  const { data, reload } = useLoad<{ rows: { id: string; email: string; since: string }[] }>('/admin/admins', {});
  const [email, setEmail] = useState('');
  return (
    <Card span={6} title="Quién administra" note="Necesitan verificación en dos pasos activa para entrar.">
      <ul className="feed">
        {data?.rows.map((a) => (
          <li key={a.id}><span className="who"><Avatar seed={a.id} size={30} /><span><b>{a.email.split('@')[0]}{a.id === me.id && <Pill>tú</Pill>}</b><small>{a.email}</small></span></span>
            <small>Desde {date(a.since)}{a.id !== me.id && <> <button type="button" className="link" onClick={() => void act(() => api('/admin/admins', { remove: a.id }), 'Quitado.').then(reload)}>Quitar</button></>}</small></li>
        ))}
      </ul>
      <form className="inline" onSubmit={(e) => { e.preventDefault(); void act(() => api('/admin/admins', { add: email }), 'Agregado.').then(() => { setEmail(''); void reload(); }); }}>
        <input type="email" placeholder="Correo de una cuenta existente" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <button className="btn sm">Agregar</button>
      </form>
    </Card>
  );
}

const ACTION: Record<string, string> = {
  grant_plan: 'Otorgó un plan', revoke_grant: 'Revocó un plan', ban_user: 'Suspendió una cuenta', unban_user: 'Reactivó una cuenta',
  delete_user: 'Borró una cuenta', sign_out_user: 'Cerró las sesiones de una cuenta', revoke_key: 'Revocó una llave', add_admin: 'Agregó un admin',
  remove_admin: 'Quitó un admin', ack_alert: 'Revisó alertas', setting: 'Cambió la configuración',
};

function Audit() {
  const list = usePaged<{ id: number; at: string; admin: string | null; action: string; target: string | null; detail: Record<string, unknown> }>('audit', {}, 15);
  const d = list.data;
  return (
    <Card span={12} title="Historial del panel" note="Cada cambio hecho desde aquí, con quién lo hizo." flush
      foot={d && <Pager page={list.page} size={list.size} total={d.total} onPage={list.setPage} loading={list.loading} />}>
      {!d ? <Loading error={list.error} h={140} /> : !d.rows.length ? <Empty>Todavía no hay cambios.</Empty> : (
        <div className="scroll-x"><table className="tbl">
          <thead><tr><th>Cuándo</th><th>Quién</th><th>Qué</th><th>Detalle</th></tr></thead>
          <tbody>{d.rows.map((r) => (
            <tr key={r.id}><td className="nw dim">{date(r.at, true)}</td><td className="nw">{r.admin}</td><td>{ACTION[r.action] ?? r.action}{r.action === 'setting' ? `: ${r.target}` : ''}</td>
              <td className="muted ellip">{Object.entries(r.detail).filter(([, v]) => v !== null && v !== '').map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`).join(', ')}</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </Card>
  );
}
