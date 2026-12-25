// Correos: cada plantilla, lo que se ha mandado, qué decía completo y en qué quedó según Resend.
import { useMemo, useState } from 'react';
import { api, date, fmt } from '../api';
import { Empty } from '../art';
import art from '../iso/emails.svg?raw';
import { Ghost, Box, Dialog, Header, hour, nameOf, Pages, Person, plural, shortDay, Tabs, Tag, Wait, type Someone } from '../kit';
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
const STATE: Record<string, [string, '' | 'ok' | 'warn' | 'crit' | 'mut']> = {
  sent: ['Enviado', 'mut'], delivered: ['Entregado', 'ok'], opened: ['Abierto', 'ok'], clicked: ['Con clic', 'ok'], delivery_delayed: ['Demorado', 'warn'], bounced: ['Rebotó', 'crit'], complained: ['Marcado como spam', 'crit'], failed: ['Falló', 'crit'],
};
/** Llevan un código o un enlace para entrar: su contenido no se guarda ni se muestra. */
const SECRET = new Set(['auth', 'mfa_email_signin', 'mfa_email_enable', 'mfa_email_confirm', 'team_invite', 'diagram_share']);
const typeOf = (m: Mail) => TYPE[m.type ?? 'auth'] ?? m.type;
const State = ({ s }: { s: string }) => { const [t, tone] = STATE[s] ?? [s, '']; return <Tag tone={tone}>{t}</Tag>; };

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

function Body({ m }: { m: Mail }) {
  const secret = SECRET.has(m.type ?? 'auth'), { data, error, loading } = useLoad<{ body: { html: string; text: string | null } | null }>('/admin/mail', { id: m.id });
  if (secret) return <div className="mb"><Empty art="unplugged" title="Contenido oculto"><p>Este correo lleva un enlace o un código personal. El panel muestra si llegó, pero nunca lo que dice.</p></Empty></div>;
  if (!data) return <Wait error={error} />;
  if (loading) return <Wait error={null} />;
  if (!data.body) return <div className="mb"><Empty art="mail" title="De este correo no quedó copia"><p>Se envió antes de que el panel guardara el contenido. Los avisos nuevos sí se podrán leer completos. Arriba está la plantilla de este tipo.</p></Empty></div>;
  return <Content html={data.body.html} text={data.body.text} />;
}

function Trail({ m }: { m: Mail }) {
  const seen = new Map<string, string>([['sent', m.at]]);
  for (const e of m.events ?? []) { const k = e.type.replace(/^email\./, ''); if (!seen.has(k) || k === 'sent') seen.set(k, e.at); }
  const list = [...seen].sort((a, b) => Date.parse(a[1]) - Date.parse(b[1]));
  return <ul className="trail">{list.map(([k, at]) => <li key={k} className={STATE[k]?.[1] === 'crit' ? 'no' : ''}><b>{STATE[k]?.[0] ?? k}</b><small>{shortDay(at)}, {hour(at)}</small></li>)}{!seen.has('opened') && !seen.has('clicked') && !list.some(([k]) => STATE[k]?.[1] === 'crit') && <li className="wait2"><b>Abierto</b><small>Todavía no</small></li>}</ul>;
}

function Templates({ stats }: { stats: Stats | null }) {
  const { data, error } = useLoad<{ rows: Template[] }>('/admin/templates', { lang: 'es' });
  const [open, setOpen] = useState<Template | null>(null);
  if (!data) return error ? <Empty art="error" row title="No se pudieron dibujar las plantillas"><p>{error}</p></Empty> : <div className="tpl">{Array.from({ length: 5 }, (_, i) => <span key={i} className="tp sk" />)}</div>;
  return <><div className="tpl">{data.rows.map((t) => { const s = stats?.types.find((x) => x.type === t.type); return <button type="button" className="tp" key={t.type} onClick={() => setOpen(t)}><span className="im"><iframe title={`Plantilla ${TYPE[t.type] ?? t.type}`} sandbox="" tabIndex={-1} srcDoc={t.html.replace(/\(prefers-color-scheme:\s*dark\)/g, '(max-width:0)')} /></span><span className="tx"><b>{TYPE[t.type] ?? t.type}</b><small>{s ? `${plural(s.n, 'enviado', 'enviados')}${s.failed ? `, ${s.failed} con problemas` : ''}` : 'Ninguno en este periodo'}</small></span></button>; })}</div>
    {open && <Dialog title={open.subject} className="wide" onClose={() => setOpen(null)} actions={<button type="button" className="btn" onClick={() => setOpen(null)}>Cerrar</button>}><p className="muted">{TYPE[open.type]} con datos de muestra.</p><Content html={open.html} text={open.text} /></Dialog>}</>;
}

export function Emails({ days }: { days: number }) {
  const [only, setOnly] = useState<'all' | 'bad'>('all'), [page, setPage] = useState(0), [pick, setPick] = useState<string | null>(null), [ask, setAsk] = useState(false);
  const stats = useLoad<Stats>('/admin/emails', { days }, 60_000).data, size = 12;
  const list = useLoad<Paged<Mail>>('/admin/mailbox', { days, problems: only === 'bad', limit: size, offset: page * size }, 60_000);
  const s = stats?.status ?? {}, total = Object.values(s).reduce((a, b) => a + b, 0), read = (s.opened ?? 0) + (s.clicked ?? 0), ok = (s.delivered ?? 0) + read, bad = (s.bounced ?? 0) + (s.failed ?? 0) + (s.complained ?? 0) + (s.delivery_delayed ?? 0);
  const d = list.data, m = d?.rows.find((x) => x.id === pick) ?? d?.rows[0], who: Someone | null = m?.person ? { ...m.person, visitor_id: null } : null;
  const kept = m && !SECRET.has(m.type ?? 'auth') && m.type !== 'admin_alert';
  return (
    <>
      <Header title="Correos" text={!stats ? 'Lo que manda la plataforma y en qué quedó.' : total ? `${plural(total, 'enviado', 'enviados')} en ${days === 1 ? 'el último día' : `${days} días`}: ${plural(ok, 'llegó', 'llegaron')}, ${plural(read, 'se abrió', 'se abrieron')} y ${bad ? plural(bad, 'tuvo problemas', 'tuvieron problemas') : 'ninguno tuvo problemas'}.` : 'No se envió ningún correo en este periodo.'} art={art} />
      <Templates stats={stats} />
      {!d ? <Box><Wait error={list.error} retry={() => void list.reload()} /></Box> : (
        <div className="c mail"><div className="ml"><div className="mf"><Tabs label="Mostrar" value={only} onChange={(v) => { setOnly(v); setPage(0); setPick(null); }} options={[['all', `Todos ${total || ''}`], ['bad', `Con problemas ${bad}`]]} /></div>
          {d.rows.map((x) => <button type="button" key={x.id} aria-pressed={x.id === m?.id} onClick={() => setPick(x.id)}><Avatar seed={x.person?.user_id ?? x.to_email ?? x.id} size={36} /><span><span className="t"><b>{x.person ? nameOf({ ...x.person, visitor_id: null }) : x.to_email}</b><small>{shortDay(x.at)}</small></span><span className="su">{x.subject ?? typeOf(x)}</span><State s={x.status} /></span></button>)}
          {!d.rows.length && <Ghost rows={4}>{only === 'bad' ? 'Aquí saldría cada rebote' : 'Aquí sale cada correo, con a quién y si llegó'}</Ghost>}
          {d.total > size && <Pages page={page} size={size} total={d.total} onPage={(p) => { setPage(p); setPick(null); }} />}</div>
          {!m ? <div className="mv solo">{only === 'bad' ? <Empty art="calm" tone="ok" title="Ningún correo con problemas" action={<button type="button" className="btn" onClick={() => setOnly('all')}>Ver todos</button>}><p>Todo lo que se mandó en este periodo llegó o sigue en camino.</p></Empty> : <Empty art="mail" title="Buzón vacío"><p>Cuando la plataforma mande un correo aparecerá aquí con su contenido y su estado. Prueba con un periodo más largo.</p></Empty>}</div> : <>
            <div className="mv"><div className="mh"><div><h2>{m.subject ?? typeOf(m)}</h2><small>De {m.sender ?? 'account'}@euml.dev para {m.to_email}</small></div>{kept && <button type="button" className="btn" onClick={() => setAsk(true)}>Reenviar</button>}</div><Body key={m.id} m={m} /></div>
            <aside className="md2"><h3>Qué pasó</h3><Trail m={m} /><h3>A quién</h3>{who ? <button type="button" className="pc" onClick={() => openPerson(m.person!.user_id)}><Person p={who} /></button> : <div className="slot"><i /><p>{m.to_email} no tiene cuenta</p></div>}
              <h3>Detalles</h3><dl><dt>Tipo</dt><dd>{typeOf(m)}</dd><dt>De este tipo</dt><dd>{fmt(stats?.types.find((t) => t.type === (m.type ?? 'auth'))?.n ?? 1)}</dd><dt>Enviado</dt><dd>{date(m.at, true)}</dd><dt>Id en Resend</dt><dd><code>{m.id.slice(0, 13)}</code></dd></dl></aside></>}
        </div>
      )}
      {ask && m && <Dialog title="Reenviar este correo" onClose={() => setAsk(false)} actions={<><button type="button" className="btn" onClick={() => setAsk(false)}>Cancelar</button><button type="button" className="btn p" onClick={() => void act(() => api('/admin/mail/resend', { id: m.id }), 'Correo reenviado.').then((ok2) => { if (ok2) { setAsk(false); void list.reload(); } })}>Reenviar</button></>}><p className="muted">Se manda otra vez a {m.to_email}, igual que la primera. Solo se puede si el panel guardó una copia.</p></Dialog>}
    </>
  );
}
