// Correos: cada plantilla, lo que se ha mandado, qué decía completo y en qué quedó según Resend.
import { useMemo, useState } from 'react';
import { api, fmt } from '../api';
import { Empty } from '../art';
import art from '../iso/emails.svg?raw';
import { Icon } from '../icons';
import { Ghost, Box, Dialog, Header, hour, nameOf, Pages, Person, plural, shortDay, Tabs, Wait, type Someone } from '../kit';
import { openPerson } from '../nav';
import { Avatar } from '../people';
import { act, useLoad, type Paged } from '../ui';

interface Mail { id: string; at: string; to_email: string | null; sender: string | null; type: string | null; subject: string | null; status: string; last_event_at: string | null; events: { type: string; at: string }[]; person: { user_id: string; email: string; name: string | null } | null }
interface Stats { status: Record<string, number>; types: { type: string; n: number; delivered: number; failed: number }[] }
interface Template { type: string; subject: string; html: string; text: string }

const TYPE: Record<string, string> = {
  auth: 'Acceso a la cuenta', plan_active: 'Plan activado', payment_failed: 'Pago fallido', diagram_share: 'Diagrama compartido', team_invite: 'Invitación a equipo', admin_alert: 'Alerta del panel',
  mfa_email_signin: 'Código para entrar', mfa_email_enable: 'Código para activar el correo', mfa_email_confirm: 'Código para confirmar', mfa_email_on: 'Segundo paso activado', mfa_email_off: 'Segundo paso desactivado',
  plan_granted: 'Plan otorgado', account_suspended: 'Cuenta suspendida', account_restored: 'Cuenta reactivada',
};
const STATE: Record<string, [string, '' | 'crit']> = {
  sent: ['Enviado', ''], delivered: ['Entregado', ''], opened: ['Abierto', ''], clicked: ['Con clic', ''], delivery_delayed: ['Demorado', ''], bounced: ['Rebotó', 'crit'], complained: ['Marcado como spam', 'crit'], failed: ['Falló', 'crit'],
};
/** Llevan un código o un enlace para entrar: su contenido no se guarda ni se muestra. */
const SECRET = new Set(['auth', 'mfa_email_signin', 'mfa_email_enable', 'mfa_email_confirm', 'team_invite', 'diagram_share']);
const typeOf = (m: Mail) => TYPE[m.type ?? 'auth'] ?? m.type;
/** En la lista: un signo y una palabra, sin pastilla. */
const SIGN: Record<string, string> = { sent: 'up', delivered: 'check', opened: 'view', clicked: 'link', delivery_delayed: 'clock' };
const State = ({ s }: { s: string }) => { const [t, tone] = STATE[s] ?? [s, '']; return <span className={`stt${tone === 'crit' ? ' bad' : ''}`}><Icon name={SIGN[s] ?? 'bug'} />{t}</span>; };
/** Los códigos comparten plantilla; de los demás tipos cada uno tiene la suya. */
const templateOf = (type: string | null) => (type?.startsWith('mfa_email_') && !/_(on|off)$/.test(type) ? 'mfa_email_signin' : type);

/** El correo tal como llega, a todo su alto: solo se desplaza la página. Aislado y sin scripts. */
function Letter({ html, dark, phone }: { html: string; dark: boolean; phone: boolean }) {
  const [h, setH] = useState(700);
  const doc = useMemo(() => html.replace(/\(prefers-color-scheme:\s*dark\)/g, dark ? '(min-width:0)' : '(max-width:0)').replace(/color-scheme:\s*light dark/g, `color-scheme:${dark ? 'dark' : 'light'}`), [html, dark]);
  return <iframe key={`${dark}${phone}`} title="Vista previa del correo" sandbox="allow-same-origin" scrolling="no" srcDoc={doc} style={{ height: h, maxWidth: phone ? 390 : undefined }}
    onLoad={(e) => { const d = e.currentTarget.contentDocument; if (!d) return; const fit = () => setH(Math.max(200, d.documentElement.scrollHeight)); d.documentElement.style.height = 'auto'; d.body.style.minHeight = '0'; fit(); void d.fonts?.ready.then(fit); d.querySelectorAll('img').forEach((i) => i.addEventListener('load', fit)); d.addEventListener('click', (x) => x.preventDefault()); }} />;
}

function Content({ html, text }: { html: string; text: string | null }) {
  const [as, setAs] = useState<'view' | 'text' | 'html'>('view'), [dark, setDark] = useState(false), [phone, setPhone] = useState(false);
  return <><div className="mt2"><Tabs label="Contenido" value={as} onChange={setAs} options={[['view', 'Vista previa'], ['text', 'Texto'], ['html', 'HTML']]} />{as === 'view' && <span className="pair"><Tabs label="Tema" value={dark ? 'd' : 'l'} onChange={(v) => setDark(v === 'd')} options={[['l', 'Claro'], ['d', 'Oscuro']]} /><Tabs label="Ancho" value={phone ? 'p' : 'w'} onChange={(v) => setPhone(v === 'p')} options={[['w', 'Escritorio'], ['p', 'Celular']]} /></span>}</div>
    <div className={`mb${dark && as === 'view' ? ' dk' : ''}`}>{as === 'view' ? <Letter html={html} dark={dark} phone={phone} /> : <pre>{as === 'text' ? text ?? 'Este correo no lleva versión de texto.' : html}</pre>}</div></>;
}

function Body({ m, templates }: { m: Mail; templates: Template[] | null }) {
  const secret = SECRET.has(m.type ?? 'auth'), { data, error, loading } = useLoad<{ body: { html: string; text: string | null } | null }>('/admin/mail', { id: m.id });
  if (!secret && (!data || loading)) return <Wait error={data ? null : error} />;
  if (!secret && data?.body) return <Content html={data.body.html} text={data.body.text} />;
  const sample = templates?.find((t) => t.type === templateOf(m.type));
  const [title, why] = secret ? ['Contenido oculto', 'Lleva un código o un enlace personal, así que el panel solo dice si llegó.'] : ['No quedó copia', 'Se envió antes de que el panel guardara el contenido. Los nuevos sí se leen completos.'];
  if (!sample) return <div className="mb"><Empty art={secret ? 'unplugged' : 'mail'} title={title}><p>{why}</p></Empty></div>;
  return <><div className="aviso"><span className="ic"><Icon name={secret ? 'lock' : 'pages'} /></span><p><b>{title}.</b> {why} <b>Esta es su plantilla, con datos de muestra.</b></p></div><Content html={sample.html} text={sample.text} /></>;
}

function Trail({ m }: { m: Mail }) {
  const seen = new Map<string, string>([['sent', m.at]]);
  for (const e of m.events ?? []) { const k = e.type.replace(/^email\./, ''); if (!seen.has(k) || k === 'sent') seen.set(k, e.at); }
  const list = [...seen].sort((a, b) => Date.parse(a[1]) - Date.parse(b[1])), failed = list.some(([k]) => STATE[k]?.[1] === 'crit');
  const wait = failed ? [] : [...(seen.has('delivered') || seen.has('opened') || seen.has('clicked') ? [] : ['Entregado']), ...(seen.has('opened') || seen.has('clicked') ? [] : ['Abierto'])];
  return <ol className="pasos">{list.map(([k, at]) => <li key={k} className={STATE[k]?.[1] === 'crit' ? 'no' : ''}><b>{STATE[k]?.[0] ?? k}</b><small>{shortDay(at)}, {hour(at)}</small></li>)}{wait.map((x) => <li key={x} className="wait2"><b>{x}</b><small>Todavía no</small></li>)}</ol>;
}

function Templates({ stats, data, error }: { stats: Stats | null; data: { rows: Template[] } | null; error: string | null }) {
  const [open, setOpen] = useState<Template | null>(null);
  if (!data) return error ? <Empty art="error" row title="No se pudieron dibujar las plantillas"><p>{error}</p></Empty> : <div className="tpl">{Array.from({ length: 5 }, (_, i) => <span key={i} className="tp sk" />)}</div>;
  return <><div className="tpl">{data.rows.map((t) => { const s = stats?.types.find((x) => x.type === t.type); return <button type="button" className="tp" key={t.type} onClick={() => setOpen(t)}><span className="im"><iframe title={`Plantilla ${TYPE[t.type] ?? t.type}`} sandbox="" tabIndex={-1} srcDoc={t.html.replace(/\(prefers-color-scheme:\s*dark\)/g, '(max-width:0)')} /></span><span className="tx"><b>{TYPE[t.type] ?? t.type}</b><small>{s ? `${plural(s.n, 'enviado', 'enviados')}${s.failed ? `, ${s.failed} con problemas` : ''}` : 'Ninguno en este periodo'}</small></span></button>; })}</div>
    {open && <Dialog title={open.subject} className="wide" onClose={() => setOpen(null)} actions={<button type="button" className="btn" onClick={() => setOpen(null)}>Cerrar</button>}><p className="muted">{TYPE[open.type]} con datos de muestra.</p><Content html={open.html} text={open.text} /></Dialog>}</>;
}

export function Emails({ days }: { days: number }) {
  const [only, setOnly] = useState<'all' | 'bad'>('all'), [page, setPage] = useState(0), [pick, setPick] = useState<string | null>(null), [ask, setAsk] = useState(false);
  const stats = useLoad<Stats>('/admin/emails', { days }, 60_000).data, size = 12;
  const tpl = useLoad<{ rows: Template[] }>('/admin/templates', { lang: 'es' });
  const list = useLoad<Paged<Mail>>('/admin/mailbox', { days, problems: only === 'bad', limit: size, offset: page * size }, 60_000);
  const s = stats?.status ?? {}, total = Object.values(s).reduce((a, b) => a + b, 0), read = (s.opened ?? 0) + (s.clicked ?? 0), ok = (s.delivered ?? 0) + read, bad = (s.bounced ?? 0) + (s.failed ?? 0) + (s.complained ?? 0) + (s.delivery_delayed ?? 0);
  const d = list.data, m = d?.rows.find((x) => x.id === pick) ?? d?.rows[0], who: Someone | null = m?.person ? { ...m.person, visitor_id: null } : null;
  const kindN = m ? stats?.types.find((x) => x.type === (m.type ?? 'auth'))?.n ?? 1 : 0;
  const kept = m && !SECRET.has(m.type ?? 'auth') && m.type !== 'admin_alert';
  return (
    <>
      <Header title="Correos" text={!stats ? 'Lo que manda la plataforma y en qué quedó.' : total ? `${plural(total, 'enviado', 'enviados')} en ${days === 1 ? 'el último día' : `${days} días`}: ${plural(ok, 'llegó', 'llegaron')}, ${plural(read, 'se abrió', 'se abrieron')} y ${bad ? plural(bad, 'tuvo problemas', 'tuvieron problemas') : 'ninguno tuvo problemas'}.` : 'No se envió ningún correo en este periodo.'} art={art} />
      <Templates stats={stats} data={tpl.data} error={tpl.error} />
      {!d ? <Box><Wait error={list.error} retry={() => void list.reload()} /></Box> : (
        <div className="c mail"><div className="ml"><div className="mf"><Tabs label="Mostrar" value={only} onChange={(v) => { setOnly(v); setPage(0); setPick(null); }} options={[['all', `Todos ${total || ''}`], ['bad', `Con problemas ${bad}`]]} /></div>
          {d.rows.map((x) => <button type="button" key={x.id} aria-pressed={x.id === m?.id} onClick={() => setPick(x.id)}><Avatar seed={x.person?.user_id ?? x.to_email ?? x.id} size={36} /><span><span className="t"><b>{x.person ? nameOf({ ...x.person, visitor_id: null }) : x.to_email}</b><small>{shortDay(x.at)}</small></span><span className="t"><span className="su">{x.subject ?? typeOf(x)}</span><State s={x.status} /></span></span></button>)}
          {!d.rows.length && <Ghost rows={4}>{only === 'bad' ? 'Aquí saldría cada rebote' : 'Aquí sale cada correo, con a quién y si llegó'}</Ghost>}
          {d.total > size && <Pages page={page} size={size} total={d.total} onPage={(p) => { setPage(p); setPick(null); }} />}</div>
          {!m ? <div className="mv solo">{only === 'bad' ? <Empty art="calm" title="Ningún correo con problemas" action={<button type="button" className="btn" onClick={() => setOnly('all')}>Ver todos</button>}><p>Todo lo que se mandó en este periodo llegó o sigue en camino.</p></Empty> : <Empty art="mail" title="Buzón vacío"><p>Cuando la plataforma mande un correo aparecerá aquí con su contenido y su estado. Prueba con un periodo más largo.</p></Empty>}</div> : <>
            <div className="mv"><header className="mh"><div><h2>{m.subject ?? typeOf(m)}</h2><small>{typeOf(m)}, desde {m.sender ?? 'account'}@euml.dev</small></div>{kept && <button type="button" className="btn" onClick={() => setAsk(true)}>Reenviar</button>}</header>
              <div className="mdt"><div><small>Para</small>{who ? <button type="button" className="para" onClick={() => openPerson(m.person!.user_id)}><Person p={who} /></button> : <span className="who"><Avatar seed={m.to_email ?? m.id} size={36} /><span><b>{m.to_email}</b><small>No tiene cuenta</small></span></span>}</div>
                <div><small>Qué pasó</small><Trail m={m} /></div>
                <div><small>De este tipo</small><p><b className="big2">{fmt(kindN)}</b> {kindN === 1 ? 'enviado' : 'enviados'} en {days === 1 ? '1 día' : `${days} días`}</p></div></div>
              <Body key={m.id} m={m} templates={tpl.data?.rows ?? null} /></div></>}
        </div>
      )}
      {ask && m && <Dialog title="Reenviar este correo" onClose={() => setAsk(false)} actions={<><button type="button" className="btn" onClick={() => setAsk(false)}>Cancelar</button><button type="button" className="btn p" onClick={() => void act(() => api('/admin/mail/resend', { id: m.id }), 'Correo reenviado.').then((ok2) => { if (ok2) { setAsk(false); void list.reload(); } })}>Reenviar</button></>}><p className="muted">Se manda otra vez a {m.to_email}, igual que la primera. Solo se puede si el panel guardó una copia.</p></Dialog>}
    </>
  );
}
