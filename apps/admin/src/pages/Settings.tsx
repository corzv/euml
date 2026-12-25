// Ajustes: qué está conectado, interruptores y límites, quién administra y lo que se ha hecho desde el panel.
import { useEffect, useState, type ReactNode } from 'react';
import { api, date } from '../api';
import { Empty } from '../art';
import type { Me } from '../Auth';
import art from '../iso/settings.svg?raw';
import { Box, Dialog, Header, hour, Pages, Person, plural, shortDay, Tag, Wait } from '../kit';
import { act, useLoad, usePaged } from '../ui';

interface Data { settings: Record<string, unknown>; health: { db_ms: number; env: string; region: string | null; commit: string | null; search_email?: string | null; integrations: Record<string, boolean> } }

const TOGGLES: [string, string, string][] = [
  ['tracking_enabled', 'Registrar visitas', 'Guarda visitas y eventos del sitio y del editor.'],
  ['track_app', 'Medir el uso del editor', 'Tiempo activo, símbolos y exportaciones. Nunca el contenido.'],
  ['merge_visitors', 'Unir visitas de la misma persona', 'Reconoce a quien perdió su identificador, por huella del día. No aplica en redes escolares.'],
  ['signups_enabled', 'Permitir cuentas nuevas', 'Apágalo solo en una emergencia, como una oleada de bots.'],
];
const NUMBERS: [string, string, string][] = [
  ['track_rate_per_min', 'Eventos por minuto', 'Por red. Lo que pase se descarta.'], ['api_rate_per_min', 'Peticiones por minuto', 'Por red o llave de la API.'], ['alert_5xx_per_5min', 'Errores en 5 minutos', 'Abren un aviso crítico.'],
  ['alert_signups_per_hour', 'Cuentas por hora', 'Abren un aviso.'], ['retention_days', 'Días que se guardan', 'El aviso de privacidad promete 180 como máximo.'],
];
interface Link { name: string; text: string; needs: string[]; vars: string[]; ready: string; how: string; url: string }
const LINKS: Link[] = [
  { name: 'Stripe', text: 'Planes, cobros y pagos fallidos.', needs: ['stripe', 'stripe_webhook'], vars: ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'], ready: 'Cobros y avisos listos', how: 'Copia la llave secreta y el secreto del webhook que apunta a app.euml.dev/api/stripe/webhook.', url: 'https://dashboard.stripe.com/webhooks' },
  { name: 'Resend', text: 'Envía los correos y dice si llegaron.', needs: ['resend', 'resend_webhook'], vars: ['RESEND_API_KEY', 'RESEND_WEBHOOK_SECRET'], ready: 'Envío y estado listos', how: 'Copia una llave con permiso de envío y el secreto del webhook.', url: 'https://resend.com/webhooks' },
  { name: 'IPinfo', text: 'Nombre y tipo de red de cada visitante.', needs: ['ipinfo'], vars: ['IPINFO_TOKEN'], ready: 'Identifica redes nuevas', how: 'Copia el token de tu cuenta de IPinfo.', url: 'https://ipinfo.io/account/token' },
  { name: 'Sentry', text: 'Errores por persona y por publicación.', needs: ['sentry'], vars: ['SENTRY_PANEL_TOKEN'], ready: 'Lectura de errores lista', how: 'Copia el token de la integración interna «Panel de eUML (solo lectura)».', url: 'https://euml.sentry.io/settings/developer-settings/' },
  { name: 'Search Console', text: 'Qué busca la gente en Google.', needs: ['search'], vars: ['GOOGLE_SEARCH_KEY'], ready: 'Lectura de búsquedas lista', how: 'Pega el JSON de la cuenta de servicio, y agrégala como usuario Restringido en la propiedad euml.dev.', url: 'https://search.google.com/search-console/users?resource_id=sc-domain:euml.dev' },
  { name: 'Privacidad de las visitas', text: 'Sal de las huellas y reenvío desde euml.dev.', needs: ['track_salt', 'track_relay'], vars: ['TRACK_SALT', 'TRACK_RELAY_SECRET'], ready: 'Huellas con sal propia', how: 'Son dos textos al azar que solo conoce el servidor. El reenvío debe tener el mismo valor en el sitio y en la API.', url: 'https://vercel.com/dashboard' },
];
const cookie = (k: string) => document.cookie.match(new RegExp(`(?:^|;\\s*)${k}=([^;]+)`))?.[1] ?? null;

/** Lo que le falta a una conexión, o null si ya funciona. */
const missing = (l: Link, on: Record<string, boolean>): ReactNode | null => {
  const miss = l.vars.filter((_, i) => !on[l.needs[i]!]);
  if (miss.length) return <>Falta {miss.map((v, i) => <span key={v}>{i ? ' y ' : ''}<code>{v}</code></span>)}</>;
  return l.name === 'Search Console' && on.search_access === false ? 'La llave está lista, pero Google todavía no le da acceso' : null;
};

/** Lo que falta hacer para conectar un servicio: solo los pasos pendientes. */
function Steps({ l, on, email }: { l: Link; on: Record<string, boolean>; email: string | null }) {
  const vars = l.vars.filter((_, i) => !on[l.needs[i]!]);
  if (vars.length) return <ol className="how"><li>{l.how}</li><li>En Vercel, en el proyecto del editor, guárdalo como {vars.map((v, i) => <span key={v}>{i ? ' y ' : ''}<code>{v}</code></span>)}.</li><li>Vuelve a publicar el editor. Esta tarjeta cambia a Conectado.</li></ol>;
  return <><p className="muted">La llave ya funciona. Solo falta que Search Console le dé permiso a esta cuenta.</p>
    <ol className="how"><li>En Usuarios y permisos, toca <b>Añadir usuario</b> y pega este correo:{email && <div className="copy"><code>{email}</code><button type="button" className="btn" onClick={() => void act(() => navigator.clipboard.writeText(email), 'Correo copiado.')}>Copiar</button></div>}</li><li>Elige el permiso <b>Restringido</b> y añade.</li><li>Recarga esta página en un par de minutos. No hay que publicar de nuevo.</li></ol>
    <p className="muted top">Si Google dice que no encuentra el correo, espera unos días: a veces tarda en reconocer cuentas nuevas.</p></>;
}

function Connections({ on, email }: { on: Record<string, boolean>; email: string | null }) {
  const [open, setOpen] = useState<Link | null>(null);
  return <><div className="con">{LINKS.map((l) => { const miss = missing(l, on), ok = !miss; return <div className={`cn${ok ? '' : ' off'}`} key={l.name}><h3>{l.name}<Tag tone={ok ? 'ok' : 'mut'}>{ok ? 'Conectado' : 'Pendiente'}</Tag></h3><p className="muted">{l.text}</p><div className="cnf"><small>{miss ?? `${l.ready}${l.name === 'Stripe' && !on.stripe_live ? ', en modo de prueba' : ''}`}</small>{!ok && <button type="button" className="lk" onClick={() => setOpen(l)}>Cómo conectarlo</button>}</div></div>; })}</div>
    {open && <Dialog title={`Conectar ${open.name}`} onClose={() => setOpen(null)} actions={<><button type="button" className="btn" onClick={() => setOpen(null)}>Cerrar</button><a className="btn p" href={open.url} target="_blank" rel="noreferrer">Abrir {open.name.startsWith('Privacidad') ? 'Vercel' : open.name}</a></>}><Steps l={open} on={on} email={email} /></Dialog>}</>;
}

function Admins({ me }: { me: Me }) {
  const { data, error, reload } = useLoad<{ rows: { id: string; email: string; since: string }[] }>('/admin/admins', {}), [email, setEmail] = useState(''), [drop, setDrop] = useState<{ id: string; email: string } | null>(null);
  return (
    <Box span={5} title="Quién administra" note="Necesitan verificación en dos pasos para entrar.">
      {!data ? <Wait error={error} /> : <ul className="set">{data.rows.map((a) => <li key={a.id}><Person p={{ user_id: a.id, visitor_id: null, name: null, email: a.email }} sub={`${a.id === me.id ? 'Eres tú, desde' : 'Desde'} ${date(a.since)}`} />{a.id !== me.id && <button type="button" className="lk" onClick={() => setDrop(a)}>Quitar</button>}</li>)}</ul>}
      {data?.rows.length === 1 && <div className="slot"><i /><p>Solo tú puedes entrar. Otra persona de confianza evita quedarse fuera si pierdes tu segundo paso.</p></div>}
      <form className="line" onSubmit={(e) => { e.preventDefault(); void act(() => api('/admin/admins', { add: email }), 'Agregado.').then((ok) => { if (ok) { setEmail(''); void reload(); } }); }}><input type="email" aria-label="Correo" placeholder="Correo de una cuenta que ya existe" value={email} onChange={(e) => setEmail(e.target.value)} required /><button className="btn">Agregar</button></form>
      {drop && <Dialog title="Quitar permisos" onClose={() => setDrop(null)} actions={<><button type="button" className="btn" onClick={() => setDrop(null)}>Cancelar</button><button type="button" className="btn d" onClick={() => void act(() => api('/admin/admins', { remove: drop.id }), 'Quitado.').then((ok) => { if (ok) { setDrop(null); void reload(); } })}>Quitar</button></>}><p className="muted">{drop.email} dejará de entrar al panel. Su cuenta de eUML sigue igual.</p></Dialog>}
    </Box>
  );
}

const ACTION: Record<string, string> = {
  grant_plan: 'Otorgó un plan', revoke_grant: 'Quitó un plan otorgado', ban_user: 'Suspendió una cuenta', unban_user: 'Reactivó una cuenta', delete_user: 'Borró una cuenta', sign_out_user: 'Cerró las sesiones de una cuenta',
  revoke_key: 'Revocó una llave', add_admin: 'Agregó a un admin', remove_admin: 'Quitó a un admin', ack_alert: 'Revisó avisos', setting: 'Cambió un ajuste', resend_email: 'Reenvió un correo', note: 'Escribió una nota',
};
const settingName = (k: string | null) => TOGGLES.find((t) => t[0] === k)?.[1] ?? NUMBERS.find((t) => t[0] === k)?.[1] ?? (k === 'alert_email' ? 'Correo de avisos' : k ?? '');
function Audit() {
  const list = usePaged<{ id: number; at: string; admin: string | null; action: string; target: string | null; detail: Record<string, unknown> }>('audit', {}, 10), d = list.data;
  const say = (v: unknown) => (v === true ? 'encendido' : v === false ? 'apagado' : typeof v === 'object' ? JSON.stringify(v) : String(v));
  return <Box span={7} title="Lo que se hizo desde el panel" note="Cada cambio, con quién y cuándo." flush className="col2">{!d ? <Wait error={list.error} /> : !d.rows.length ? <Empty art="calm" row title="Ningún cambio todavía"><p>Otorgar planes, suspender cuentas o mover un límite queda anotado aquí para siempre.</p></Empty>
    : <><ul className="trail pad">{d.rows.map((r) => <li key={r.id}><b>{ACTION[r.action] ?? r.action}{r.action === 'setting' ? `: ${settingName(r.target)}` : ''}</b><small>{shortDay(r.at)}, {hour(r.at)}{r.admin ? `, ${r.admin.split('@')[0]}` : ''}</small>{Object.values(r.detail ?? {}).some((v) => v !== null && v !== '') && <span className="more1" title={JSON.stringify(r.detail)}>{Object.entries(r.detail).filter(([, v]) => v !== null && v !== '').slice(0, 4).map(([k, v]) => (r.action === 'setting' ? say(v) : `${k}: ${say(v)}`)).join(', ')}</span>}</li>)}</ul><Pages page={list.page} size={list.size} total={d.total} onPage={list.setPage} /></>}</Box>;
}

export function Settings({ me }: { me: Me }) {
  const { data: d, error, reload } = useLoad<Data>('/admin/settings', {}), [nums, setNums] = useState<Record<string, string>>({}), [mail, setMail] = useState(''), [mine, setMine] = useState(() => cookie('euml_nt') === '1');
  useEffect(() => { if (d) { setNums(Object.fromEntries(NUMBERS.map(([k]) => [k, String(d.settings[k] ?? '')]))); setMail(String(d.settings.alert_email ?? '')); } }, [d]);
  const save = (set: Record<string, unknown>) => void act(() => api('/admin/settings', { set }), 'Guardado.').then(() => reload());
  // La cookie es de .euml.dev: el sitio y el editor la leen y no cuentan este navegador.
  const skipMe = (on: boolean) => { document.cookie = `euml_nt=${on ? '1' : '0'}; path=/; max-age=${on ? 400 * 86400 : 0}; samesite=lax${/(^|\.)euml\.dev$/.test(location.hostname) ? '; domain=.euml.dev' : ''}`; setMine(on); };
  if (!d) return <><Header title="Ajustes" text="Lo que está conectado y los límites que protegen la plataforma." art={art} /><Wait error={error} retry={() => void reload()} /></>;
  const h = d.health, left = LINKS.filter((l) => missing(l, h.integrations)).length, dirty = NUMBERS.filter(([k]) => nums[k] !== undefined && nums[k] !== String(d.settings[k] ?? '')).map(([k]) => k), mailed = mail !== String(d.settings.alert_email ?? '');
  return (
    <>
      <Header title="Ajustes" text={`${left ? `${plural(left, 'servicio por conectar', 'servicios por conectar')}. ` : 'Todo está conectado. '}Los cambios se aplican al momento, sin publicar de nuevo.`} art={art} />
      <Connections on={h.integrations} email={h.search_email ?? null} />
      <div className="g top18">
        <Box span={7} title="Interruptores" note="Cada cambio queda anotado." className="full"><ul className="set">{TOGGLES.map(([k, t, s]) => <li key={k}><label htmlFor={k}><b>{t}</b><small>{s}</small></label><input id={k} type="checkbox" role="switch" checked={d.settings[k] !== false} onChange={(e) => save({ [k]: e.target.checked })} /></li>)}
          <li><label htmlFor="mine"><b>No contar mis visitas</b><small>Solo en este navegador.</small></label><input id="mine" type="checkbox" role="switch" checked={mine} onChange={(e) => skipMe(e.target.checked)} /></li></ul></Box>
        <Box span={5} title="Límites y avisos" note="Al pasarlos se abre un aviso en Salud." className="full"><form onSubmit={(e) => { e.preventDefault(); save({ ...Object.fromEntries(dirty.map((k) => [k, Number(nums[k])])), ...(mailed ? { alert_email: mail } : {}) }); }}><ul className="set">{NUMBERS.map(([k, t, s]) => <li key={k}><label htmlFor={k}><b>{t}</b><small>{s}</small></label><input id={k} type="number" min={1} required value={nums[k] ?? ''} onChange={(e) => setNums({ ...nums, [k]: e.target.value })} /></li>)}
          <li><label htmlFor="alert"><b>Correo de avisos</b><small>Vacío: solo en el panel.</small></label><input id="alert" type="email" className="mailin" value={mail} placeholder={me.email} onChange={(e) => setMail(e.target.value)} /></li></ul>
          {(dirty.length > 0 || mailed) && <div className="acts end"><button type="button" className="btn" onClick={() => { setNums(Object.fromEntries(NUMBERS.map(([k]) => [k, String(d.settings[k] ?? '')]))); setMail(String(d.settings.alert_email ?? '')); }}>Descartar</button><button className="btn p">Guardar</button></div>}</form></Box>
        <Audit /><Admins me={me} />
        <Box title="Esta versión"><dl className="vers"><dt>Entorno</dt><dd>{h.env === 'production' ? 'Producción' : h.env === 'preview' ? 'Vista previa' : 'Local'}</dd><dt>Publicación</dt><dd>{h.commit ? <code>{h.commit}</code> : 'Sin publicar'}</dd><dt>Región</dt><dd>{h.region ?? 'Esta computadora'}</dd><dt>Base de datos</dt><dd>{h.db_ms} ms</dd></dl></Box>
      </div>
    </>
  );
}
