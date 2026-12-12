// Cuentas: buscar, ver todo de una persona y gestionarla (plan otorgado con fin o sin fin, suspender, cerrar
// sesiones, borrar).
import { useEffect, useState } from 'react';
import { ago, api, countryName, date, fmt } from '../api';
import { Avatar } from '../people';
import { Icon } from '../icons';
import { act, CC, Card, Drawer, Empty, Grid, Head, Loading, Modal, Pager, Pill, Segmented, useLoad, type PageProps } from '../ui';
import { eventText } from './Visitors';
import type { Me } from '../Auth';

interface Row {
  id: string; email: string; name: string | null; created_at: string; last_sign_in_at: string | null; banned_until: string | null;
  email_confirmed_at: string | null; provider: string; plan: string | null; plan_source: string | null; plan_grant_until: string | null;
  workspaces: number; diagrams: number; last_seen: string | null; country: string | null; is_admin: boolean; mfa: boolean;
}

const FILTERS = [
  { value: 'all', label: 'Todas' }, { value: 'active', label: 'Activas' }, { value: 'paid', label: 'Con plan' },
  { value: 'granted', label: 'Otorgados' }, { value: 'unconfirmed', label: 'Sin confirmar' }, { value: 'banned', label: 'Suspendidas' }, { value: 'admins', label: 'Admins' },
];
const PAGE = 25;
const PROVIDER: Record<string, string> = { email: 'Correo', github: 'GitHub', google: 'Google' };

export const PlanPill = ({ plan, source, until }: { plan: string | null; source: string | null; until: string | null }) => {
  if (!plan || plan === 'free') return <Pill tone="muted">Free</Pill>;
  const name = plan === 'pro' ? 'Pro' : 'Team';
  return source === 'grant'
    ? <Pill tone="ok">{name} otorgado{until ? ` hasta ${date(until)}` : ', sin fin'}</Pill>
    : <Pill>{name}</Pill>;
};

export function Users({ me }: PageProps & { me: Me }) {
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<string | null>(() => new URLSearchParams(location.search).get('u'));
  useEffect(() => { const t = setTimeout(() => { setQuery(q); setPage(0); }, 250); return () => clearTimeout(t); }, [q]);
  const { data, error, reload } = useLoad<{ total: number; rows: Row[] }>('/admin/users', { q: query, filter, limit: PAGE, offset: page * PAGE });
  return (
    <>
      <Head title="Cuentas" text={data ? `${fmt(data.total)} cuentas` : undefined}>
        <input className="search" type="search" placeholder="Buscar por correo, nombre o id" value={q} onChange={(e) => setQ(e.target.value)} />
      </Head>
      <div className="toolbar"><Segmented label="Filtro" value={filter} options={FILTERS} onChange={(v) => { setFilter(v); setPage(0); }} /></div>
      {!data ? <Loading error={error} /> : (
        <Grid>
        <Card span={12} flush foot={<Pager page={page} size={PAGE} total={data.total} onPage={setPage} />}>
          {!data.rows.length ? <Empty>Nadie coincide con la búsqueda.</Empty> : <div className="scroll-x">
            <table className="tbl rows">
              <thead><tr><th>Cuenta</th><th>Plan</th><th>Entra con</th><th className="n">Diagramas</th><th>Última actividad</th><th>Alta</th><th /></tr></thead>
              <tbody>{data.rows.map((r) => (
                <tr key={r.id} onClick={() => setOpen(r.id)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') setOpen(r.id); }}>
                  <td><span className="who"><Avatar seed={r.id} size={32} /><span><b>{r.name || r.email.split('@')[0]}</b><small>{r.email}</small></span></span></td>
                  <td><PlanPill plan={r.plan} source={r.plan_source} until={r.plan_grant_until} /></td>
                  <td>{PROVIDER[r.provider] ?? r.provider}{r.mfa && <Pill tone="ok">2 pasos</Pill>}</td>
                  <td className="n">{fmt(r.diagrams)}</td>
                  <td>{ago(r.last_seen ?? r.last_sign_in_at)}{r.country && <> <CC c={r.country} /></>}</td>
                  <td>{date(r.created_at)}</td>
                  <td>
                    {r.is_admin && <Pill>admin</Pill>}
                    {r.banned_until && Date.parse(r.banned_until) > Date.now() && <Pill tone="crit">suspendida</Pill>}
                    {!r.email_confirmed_at && <Pill tone="warn">sin confirmar</Pill>}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>}
        </Card>
        </Grid>
      )}
      {open && <UserDrawer id={open} me={me} onClose={() => { setOpen(null); void reload(); }} />}
    </>
  );
}

// ---------------------------------------------------------------- detalle de una cuenta

interface Grant { id: string; plan: string; seats: number; starts_at: string; expires_at: string | null; note: string | null; created_at: string; revoked_at: string | null; granted_by: string | null }
interface Workspace {
  id: string; kind: 'personal' | 'team'; name: string; plan: string; seats: number; billing_plan: string; billing_seats: number; plan_source: string;
  plan_grant_until: string | null; subscription_status: string | null; current_period_end: string | null; cancel_at_period_end: boolean;
  stripe_customer_id: string | null; role: string; is_owner: boolean; members: number; diagrams: number; grants: Grant[];
}
interface Suspension { at: string; until: string | null; reason: string | null; by: string | null }
interface Detail {
  user: { id: string; email: string; created_at: string; last_sign_in_at: string | null; banned_until: string | null; email_confirmed_at: string | null;
    providers: string[] | null; name: string | null; locale: string | null; framework: string | null; mfa_totp: boolean; mfa_email: boolean; is_admin: boolean;
    suspension: Suspension | null };
  workspaces: Workspace[];
  visits: { at: string; site: string; path: string; country: string | null; city: string | null; ip_prefix: string | null; network: string | null; device: string | null; browser: string | null; os: string | null }[];
  first_touch: { first_seen: string; first_path: string | null; first_referrer: string | null; first_source: string | null } | null;
  events: { at: string; name: string; props: Record<string, unknown> }[];
  usage: { minutes_30d: number; sessions_30d: number };
  keys: { id: string; name: string; prefix: string; created_at: string; last_used_at: string | null; revoked_at: string | null }[];
  emails: { at: string; type: string | null; subject: string | null; status: string }[];
}

const isSuspended = (u: { banned_until: string | null }) => !!u.banned_until && Date.parse(u.banned_until) > Date.now();
/** "Hasta el 20 dic 2026" o "Hasta reactivarla" (Supabase guarda 100 años para la suspensión sin fin). */
const suspendedUntil = (u: { banned_until: string | null }) =>
  !u.banned_until ? '' : Date.parse(u.banned_until) - Date.now() > 50 * 365 * 86400_000 ? 'hasta reactivarla' : `hasta el ${date(u.banned_until, true)}`;

function UserDrawer({ id, me, onClose }: { id: string; me: Me; onClose: () => void }) {
  const { data, error, reload } = useLoad<Detail>('/admin/user', { id });
  const [grantFor, setGrantFor] = useState<Workspace | null>(null);
  const [del, setDel] = useState(false);
  const [suspend, setSuspend] = useState<'ban' | 'unban' | null>(null);
  useEffect(() => {
    const u = new URL(location.href); u.searchParams.set('u', id); history.replaceState(null, '', u);
    return () => { const v = new URL(location.href); v.searchParams.delete('u'); history.replaceState(null, '', v); };
  }, [id]);
  const u = data?.user;
  const banned = !!u && isSuspended(u);
  const self = u?.id === me.id;
  const personal = data?.workspaces.find((w) => w.kind === 'personal' && w.is_owner);
  return (
    <Drawer label="Cuenta" onClose={onClose}
      head={<span className="who"><Avatar seed={id} size={52} /><span><b>{u?.name || u?.email.split('@')[0] || 'Cuenta'}</b>
        {u && <small>{u.email} <code className="id">{u.id.slice(0, 8)}</code></small>}</span>
        {u && <span className="head-pills">{banned ? <Pill tone="crit">Suspendida</Pill> : u.email_confirmed_at ? <Pill tone="ok">Activa</Pill> : <Pill tone="warn">Sin confirmar</Pill>}{u.is_admin && <Pill>admin</Pill>}</span>}</span>}>
      {!data || !u ? <Loading error={error} /> : (
        <div className="drawer-b">
          {banned && (
            <div className="notice crit">
              <Icon name="x" />
              <div>
                <b>Suspendida {suspendedUntil(u)}.</b>
                <span>{u.suspension?.reason ? `Motivo: ${u.suspension.reason}. ` : ''}No puede entrar ni usar la API; sus diagramas, equipos y plan se conservan tal cual.{u.suspension?.by ? ` Suspendida por ${u.suspension.by} el ${date(u.suspension.at)}.` : ''}</span>
              </div>
              {!self && <button type="button" className="btn sm" onClick={() => setSuspend('unban')}><Icon name="check" />Reactivar</button>}
            </div>
          )}

          <div className="kpis k3 strip">
            <div className="stat"><span className="stat-l"><Icon name="clock" />Uso en 30 días</span><b className="stat-v">{fmt(data.usage.minutes_30d)} <small className="u">min</small></b><small className="stat-h">{fmt(data.usage.sessions_30d)} sesiones</small></div>
            <div className="stat"><span className="stat-l"><Icon name="diagram" />Diagramas</span><b className="stat-v">{fmt(data.workspaces.reduce((a, w) => a + (w.is_owner ? w.diagrams : 0), 0))}</b><small className="stat-h">en {data.workspaces.length} {data.workspaces.length === 1 ? 'espacio' : 'espacios'}</small></div>
            <div className="stat"><span className="stat-l"><Icon name="layers" />Plan</span><b className="stat-v">{personal ? (personal.plan === 'free' ? 'Free' : personal.plan === 'pro' ? 'Pro' : 'Team') : 'Free'}</b><small className="stat-h">{personal?.plan_source === 'grant' ? 'otorgado' : personal?.plan_source === 'billing' ? 'pagado' : 'sin plan'}</small></div>
          </div>

          <section className="panel">
            <h3>Datos</h3>
            <div className="facts">
              <span><small>Alta</small>{date(u.created_at, true)}</span>
              <span><small>Último acceso</small>{date(u.last_sign_in_at, true)}</span>
              <span><small>Entra con</small>{(u.providers ?? []).map((p) => PROVIDER[p] ?? p).join(', ') || 'Correo'}</span>
              <span><small>Segundo paso</small>{u.mfa_totp ? 'App' : ''}{u.mfa_totp && u.mfa_email ? ' y ' : ''}{u.mfa_email ? 'correo' : ''}{!u.mfa_totp && !u.mfa_email ? 'No' : ''}</span>
              <span><small>Idioma</small>{u.locale === 'es' ? 'Español' : 'Inglés'}</span>
              {data.first_touch && <span><small>Llegó por</small><span>{data.first_touch.first_source || data.first_touch.first_referrer || 'Directo'} a <code>{data.first_touch.first_path}</code></span></span>}
            </div>
          </section>

          {!self && (
            <section className="panel">
              <h3>Acciones</h3>
              <div className="action-list">
                <ActionRow icon="layers" title="Otorgar un plan" text="Pro para su espacio Personal o Team con un equipo nuevo. Sin cobro, con o sin fecha de fin."
                  button={<button type="button" className="btn sm" disabled={!personal} onClick={() => personal && setGrantFor(personal)}>Otorgar</button>} />
                <ActionRow icon={banned ? 'check' : 'x'} title={banned ? 'Reactivar la cuenta' : 'Suspender la cuenta'}
                  text={banned ? 'Vuelve a entrar con todo lo que tenía.' : 'Por un tiempo o hasta reactivarla. No se borra nada: diagramas, equipos y plan se conservan.'}
                  button={<button type="button" className="btn ghost sm" onClick={() => setSuspend(banned ? 'unban' : 'ban')}>{banned ? 'Reactivar' : 'Suspender'}</button>} />
                <ActionRow icon="key" title="Cerrar sus sesiones" text="Tiene que volver a entrar en todos sus dispositivos. Útil si la cuenta parece comprometida."
                  button={<button type="button" className="btn ghost sm" onClick={() => void act(() => api('/admin/user/signout', { id }), 'Se cerraron sus sesiones.')}>Cerrar</button>} />
                <ActionRow icon="x" title="Borrar la cuenta" text="Borra la cuenta, su espacio Personal y los equipos de los que es dueña. No se puede deshacer." danger
                  button={<button type="button" className="btn danger sm" onClick={() => setDel(true)}>Borrar</button>} />
              </div>
            </section>
          )}

          <section className="panel">
            <h3>Espacios</h3>
            <div className="ws-list">
              {data.workspaces.map((w) => (
                <div className="ws" key={w.id}>
                  <div className="ws-h">
                    <span className="who"><span className="ws-ic"><Icon name={w.kind === 'team' ? 'users' : 'user'} /></span>
                      <span><b>{w.kind === 'personal' ? 'Personal' : w.name}</b><small>{w.kind === 'team' ? `Equipo, ${w.members} ${w.members === 1 ? 'miembro' : 'miembros'}${w.plan === 'team' ? ` de ${w.seats}` : ''}` : 'Espacio personal'}{w.is_owner ? '' : `, es ${w.role}`}</small></span></span>
                    <PlanPill plan={w.plan} source={w.plan_source} until={w.plan_grant_until} />
                  </div>
                  <div className="facts">
                    <span><small>Diagramas</small>{fmt(w.diagrams)}</span>
                    <span><small>Cobro</small>{w.billing_plan === 'free' ? 'Sin suscripción' : `${w.billing_plan === 'pro' ? 'Pro' : `Team de ${w.billing_seats}`} (${w.subscription_status ?? '?'})`}</span>
                    {w.current_period_end && w.billing_plan !== 'free' && <span><small>{w.cancel_at_period_end ? 'Se cancela' : 'Renueva'}</small>{date(w.current_period_end)}</span>}
                  </div>
                  {w.grants.length > 0 && (
                    <table className="tbl compact">
                      <thead><tr><th>Otorgado</th><th>Hasta</th><th>Nota</th><th /></tr></thead>
                      <tbody>{w.grants.map((g) => {
                        const live = !g.revoked_at && (!g.expires_at || Date.parse(g.expires_at) > Date.now());
                        return (
                          <tr key={g.id} className={live ? '' : 'off'}>
                            <td>{g.plan === 'pro' ? 'Pro' : `Team, ${g.seats} asientos`}<div className="muted">{date(g.created_at)}{g.granted_by ? ` por ${g.granted_by}` : ''}</div></td>
                            <td>{g.revoked_at ? `Revocado ${date(g.revoked_at)}` : g.expires_at ? date(g.expires_at, true) : 'Sin fin'}</td>
                            <td className="dim">{g.note}</td>
                            <td>{live && <button type="button" className="link" onClick={() => void act(() => api('/admin/grant/revoke', { id: g.id }), 'Plan revocado.').then(reload)}>Revocar</button>}</td>
                          </tr>
                        );
                      })}</tbody>
                    </table>
                  )}
                  {w.is_owner && w.kind === 'team' && <button type="button" className="btn ghost sm" onClick={() => setGrantFor(w)}><Icon name="layers" />Otorgar Team a este equipo</button>}
                </div>
              ))}
            </div>
          </section>

          <section className="panel">
            <h3>Actividad</h3>
            {!data.events.length ? <Empty>Sin actividad registrada.</Empty> : (
              <ul className="feed">{data.events.slice(0, 12).map((e, i) => <li key={i}><span>{eventText(e.name, e.props)}</span><small>{ago(e.at)}</small></li>)}</ul>
            )}
          </section>

          <section className="panel flush">
            <h3>Visitas</h3>
            {!data.visits.length ? <Empty>Sin visitas registradas.</Empty> : (
              <div className="scroll-x"><table className="tbl compact">
                <tbody>{data.visits.slice(0, 12).map((v, i) => (
                  <tr key={i}><td className="nw dim">{ago(v.at)}</td><td><code>{v.site === 'app' ? `app${v.path}` : v.path}</code></td><td className="nw"><CC c={v.country} /> {v.city ?? countryName(v.country)}</td>
                    <td><code>{v.ip_prefix}</code></td><td className="ellip dim">{v.network}</td><td className="nw"><span className="chip"><Icon name={v.device ?? 'desktop'} />{v.browser}{v.os ? `, ${v.os}` : ''}</span></td></tr>
                ))}</tbody>
              </table></div>
            )}
          </section>

          {data.keys.length > 0 && (
            <section className="panel flush">
              <h3>Llaves de API</h3>
              <table className="tbl compact"><tbody>{data.keys.map((k) => (
                <tr key={k.id} className={k.revoked_at ? 'off' : ''}><td>{k.name}</td><td><code>{k.prefix}…</code></td><td className="dim">Usada {ago(k.last_used_at).toLowerCase()}</td>
                  <td>{!k.revoked_at && <button type="button" className="link" onClick={() => void act(() => api('/admin/keys/revoke', { id: k.id }), 'Llave revocada.').then(reload)}>Revocar</button>}</td></tr>
              ))}</tbody></table>
            </section>
          )}

          {data.emails.length > 0 && (
            <section className="panel flush">
              <h3>Correos</h3>
              <table className="tbl compact"><tbody>{data.emails.map((m, i) => (
                <tr key={i}><td className="nw dim">{date(m.at, true)}</td><td className="ellip">{m.subject}</td><td><EmailStatus s={m.status} /></td></tr>
              ))}</tbody></table>
            </section>
          )}
        </div>
      )}
      {grantFor && <GrantModal ws={grantFor} onClose={() => setGrantFor(null)} onDone={() => { setGrantFor(null); void reload(); }} />}
      {suspend && u && <SuspendModal user={u} mode={suspend} onClose={() => setSuspend(null)} onDone={() => { setSuspend(null); void reload(); }} />}
      {del && u && <DeleteModal email={u.email} id={u.id} onClose={() => setDel(false)} onDone={() => { setDel(false); onClose(); }} />}
    </Drawer>
  );
}

function ActionRow({ icon, title, text, button, danger }: { icon: string; title: string; text: string; button: React.ReactNode; danger?: boolean }) {
  return (
    <div className={`action-row${danger ? ' danger' : ''}`}>
      <span className="ar-ic"><Icon name={icon} /></span>
      <span className="ar-t"><b>{title}</b><small>{text}</small></span>
      {button}
    </div>
  );
}

export const EmailStatus = ({ s }: { s: string }) => {
  const map: Record<string, [string, '' | 'ok' | 'warn' | 'crit' | 'muted']> = {
    sent: ['Enviado', 'muted'], delivered: ['Entregado', 'ok'], opened: ['Abierto', 'ok'], clicked: ['Con clic', 'ok'], delivery_delayed: ['Demorado', 'warn'],
    bounced: ['Rebotó', 'crit'], complained: ['Spam', 'crit'], failed: ['Falló', 'crit'],
  };
  const [label, tone] = map[s] ?? [s, ''];
  return <Pill tone={tone}>{label}</Pill>;
};

/** Casilla "Avisarle por correo" de los diálogos. */
const Notify = ({ on, set, text }: { on: boolean; set: (v: boolean) => void; text: string }) => (
  <label className="switch-row compact"><span><b>Avisarle por correo</b><small>{text}</small></span>
    <input type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} /></label>
);

// ---------------------------------------------------------------- suspender y reactivar

const BAN_LENGTHS = [
  { value: 24, label: '1 día' }, { value: 72, label: '3 días' }, { value: 168, label: '7 días' }, { value: 720, label: '30 días' }, { value: 0, label: 'Hasta reactivarla' },
];

function SuspendModal({ user, mode, onClose, onDone }: { user: Detail['user']; mode: 'ban' | 'unban'; onClose: () => void; onDone: () => void }) {
  const [hours, setHours] = useState(168);
  const [reason, setReason] = useState('');
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState(false);
  const ban = mode === 'ban';
  const until = hours ? new Date(Date.now() + hours * 3600_000).toISOString() : null;
  const submit = async () => {
    setBusy(true);
    if (await act(() => api('/admin/user/ban', { id: user.id, ban, hours: hours || null, reason, notify }), ban ? 'Cuenta suspendida.' : 'Cuenta reactivada.')) onDone();
    setBusy(false);
  };
  return (
    <Modal title={ban ? `Suspender a ${user.name || user.email}` : `Reactivar a ${user.name || user.email}`} onClose={onClose}
      actions={<><button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
        <button type="button" className={`btn${ban ? ' danger' : ''}`} disabled={busy} onClick={() => void submit()}>{ban ? 'Suspender' : 'Reactivar'}</button></>}>
      {ban ? <>
        <p className="muted">No podrá entrar ni usar la API o el MCP, y se cierran sus sesiones abiertas. No se borra nada: sus diagramas, equipos, llaves y plan se conservan, y al reactivarla todo sigue donde lo dejó.</p>
        <div className="field"><span>Por cuánto tiempo</span><Segmented label="Duración" value={hours} options={BAN_LENGTHS} onChange={setHours} size="sm" /></div>
        <label className="field"><span>Motivo (lo ve en el correo)</span><input value={reason} maxLength={300} placeholder="Por ejemplo: uso abusivo de la API" onChange={(e) => setReason(e.target.value)} /></label>
        <Notify on={notify} set={setNotify} text="Le llega un aviso con la fecha de fin y el motivo." />
        <p className="summary">{until ? `Suspendida hasta el ${date(until, true)}; después vuelve a entrar sola.` : 'Suspendida hasta que la reactives.'}</p>
      </> : <>
        <p className="muted">Vuelve a entrar con todo lo que tenía: diagramas, equipos, llaves y plan.</p>
        <Notify on={notify} set={setNotify} text="Le llega un aviso de que ya puede entrar." />
      </>}
    </Modal>
  );
}

// ---------------------------------------------------------------- otorgar un plan

const DURATIONS = [
  { value: '7', label: '7 días' }, { value: '30', label: '1 mes' }, { value: '90', label: '3 meses' }, { value: '180', label: '6 meses' },
  { value: '365', label: '1 año' }, { value: 'custom', label: 'Hasta una fecha' }, { value: 'forever', label: 'Sin fin' },
];

function GrantModal({ ws, onClose, onDone }: { ws: Workspace; onClose: () => void; onDone: () => void }) {
  const [plan, setPlan] = useState<'pro' | 'team'>(ws.kind === 'team' ? 'team' : 'pro');
  const [length, setLength] = useState('30');
  const [custom, setCustom] = useState(() => new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10));
  const [seats, setSeats] = useState(Math.max(2, ws.seats));
  const [teamName, setTeamName] = useState('');
  const [note, setNote] = useState('');
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState(false);
  const until = length === 'forever' ? null : length === 'custom' ? new Date(`${custom}T23:59:59`).toISOString() : new Date(Date.now() + Number(length) * 86400_000).toISOString();
  const name = plan === 'team' ? 'Team' : 'Pro';
  const newTeam = plan === 'team' && ws.kind === 'personal';
  const submit = async () => {
    setBusy(true);
    if (await act(() => api('/admin/grant', { workspaceId: ws.id, plan, until, seats, note, teamName, notify }), `${name} otorgado${notify ? ' y avisado por correo' : ''}.`)) onDone();
    setBusy(false);
  };
  return (
    <Modal title="Otorgar un plan" onClose={onClose}
      actions={<><button type="button" className="btn ghost" onClick={onClose}>Cancelar</button><button type="button" className="btn" disabled={busy || (newTeam && !teamName.trim())} onClick={() => void submit()}>Otorgar {name}</button></>}>
      <p className="muted">Sin cobro. Se suma a lo que paga: si ya tiene el plan por Stripe, el cobro sigue igual. Al vencer, vuelve a lo que diga el cobro y no se borra nada.</p>
      {ws.kind === 'personal' && (
        <div className="plan-pick">
          <button type="button" aria-pressed={plan === 'pro'} onClick={() => setPlan('pro')}><b>Pro Personal</b><small>Su espacio Personal: diagramas sin límite, exportar y documentación.</small></button>
          <button type="button" aria-pressed={plan === 'team'} onClick={() => setPlan('team')}><b>Team</b><small>Un equipo nuevo del que es dueña, con lugares para invitar.</small></button>
        </div>
      )}
      {newTeam && <label className="field"><span>Nombre del equipo</span><input value={teamName} maxLength={80} placeholder="Por ejemplo: Equipo de Luis" onChange={(e) => setTeamName(e.target.value)} autoFocus /></label>}
      <label className="field"><span>Duración</span>
        <select value={length} onChange={(e) => setLength(e.target.value)}>{DURATIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}</select>
      </label>
      {length === 'custom' && <label className="field"><span>Hasta el</span><input type="date" value={custom} min={new Date(Date.now() + 86400_000).toISOString().slice(0, 10)} onChange={(e) => setCustom(e.target.value)} /></label>}
      {plan === 'team' && <label className="field"><span>Lugares</span><input type="number" min={Math.max(2, ws.members)} max={500} value={seats} onChange={(e) => setSeats(Number(e.target.value))} /></label>}
      <label className="field"><span>Nota (opcional, la ve en el correo)</span><input value={note} maxLength={300} placeholder="Por qué se otorga" onChange={(e) => setNote(e.target.value)} /></label>
      <Notify on={notify} set={setNotify} text="Le llega el mismo tipo de aviso que al pagar, con lo que se activó y hasta cuándo." />
      <p className="summary">{name}{newTeam ? ` en el equipo nuevo «${teamName.trim() || '…'}»` : ws.kind === 'team' ? ` en ${ws.name}` : ' en su espacio Personal'} {until ? `hasta el ${date(until, true)}` : 'sin fecha de fin'}{plan === 'team' ? `, ${seats} lugares` : ''}.</p>
    </Modal>
  );
}

function DeleteModal({ email, id, onClose, onDone }: { email: string; id: string; onClose: () => void; onDone: () => void }) {
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Modal title="Borrar la cuenta" onClose={onClose}
      actions={<><button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
        <button type="button" className="btn danger" disabled={busy || confirm.trim().toLowerCase() !== email.toLowerCase()}
          onClick={async () => { setBusy(true); if (await act(() => api('/admin/user/delete', { id, confirm }), 'Cuenta borrada.')) onDone(); setBusy(false); }}>Borrar para siempre</button></>}>
      <p>Se borran la cuenta, su espacio Personal, los equipos de los que es dueña con todos sus diagramas, y sus llaves. Si paga, la suscripción se cancela en Stripe. No se puede deshacer.</p>
      <p className="muted">Si solo quieres frenarla un tiempo, mejor suspéndela: así no se pierde nada.</p>
      <label className="field"><span>Escribe <b>{email}</b> para confirmar</span><input value={confirm} onChange={(e) => setConfirm(e.target.value)} autoFocus /></label>
    </Modal>
  );
}
