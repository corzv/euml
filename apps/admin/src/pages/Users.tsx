// Cuentas: buscar, ver todo de una persona y gestionarla (plan otorgado con fin o sin fin, suspender, cerrar
// sesiones, borrar).
import { useEffect, useState } from 'react';
import { ago, api, countryName, date, flag, fmt } from '../api';
import { act, Card, Head, Loading, Modal, Pill, Segmented, useLoad, type PageProps } from '../ui';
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
const PAGE = 50;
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
        <Card wide>
          <div className="scroll-x">
            <table className="tbl rows">
              <thead><tr><th>Cuenta</th><th>Plan</th><th>Entra con</th><th className="n">Diagramas</th><th>Última actividad</th><th>Alta</th><th /></tr></thead>
              <tbody>{data.rows.map((r) => (
                <tr key={r.id} onClick={() => setOpen(r.id)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') setOpen(r.id); }}>
                  <td><b>{r.name || r.email.split('@')[0]}</b><div className="muted">{r.email}</div></td>
                  <td><PlanPill plan={r.plan} source={r.plan_source} until={r.plan_grant_until} /></td>
                  <td>{PROVIDER[r.provider] ?? r.provider}{r.mfa && <Pill tone="ok">2 pasos</Pill>}</td>
                  <td className="n">{fmt(r.diagrams)}</td>
                  <td>{ago(r.last_seen ?? r.last_sign_in_at)}{r.country && <small className="muted"> {flag(r.country)}</small>}</td>
                  <td>{date(r.created_at)}</td>
                  <td>
                    {r.is_admin && <Pill>admin</Pill>}
                    {r.banned_until && Date.parse(r.banned_until) > Date.now() && <Pill tone="crit">suspendida</Pill>}
                    {!r.email_confirmed_at && <Pill tone="warn">sin confirmar</Pill>}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {!data.rows.length && <p className="empty">Nadie coincide con la búsqueda.</p>}
          {data.total > PAGE && (
            <div className="pager">
              <button type="button" className="btn ghost sm" disabled={!page} onClick={() => setPage(page - 1)}>Anteriores</button>
              <span>{page * PAGE + 1} a {Math.min(data.total, (page + 1) * PAGE)} de {fmt(data.total)}</span>
              <button type="button" className="btn ghost sm" disabled={(page + 1) * PAGE >= data.total} onClick={() => setPage(page + 1)}>Siguientes</button>
            </div>
          )}
        </Card>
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
interface Detail {
  user: { id: string; email: string; created_at: string; last_sign_in_at: string | null; banned_until: string | null; email_confirmed_at: string | null;
    providers: string[] | null; name: string | null; locale: string | null; framework: string | null; mfa_totp: boolean; mfa_email: boolean; is_admin: boolean };
  workspaces: Workspace[];
  visits: { at: string; site: string; path: string; country: string | null; city: string | null; ip_prefix: string | null; network: string | null; device: string | null; browser: string | null; os: string | null }[];
  first_touch: { first_seen: string; first_path: string | null; first_referrer: string | null; first_source: string | null } | null;
  events: { at: string; name: string; props: Record<string, unknown> }[];
  usage: { minutes_30d: number; sessions_30d: number };
  keys: { id: string; name: string; prefix: string; created_at: string; last_used_at: string | null; revoked_at: string | null }[];
  emails: { at: string; type: string | null; subject: string | null; status: string }[];
}

function UserDrawer({ id, me, onClose }: { id: string; me: Me; onClose: () => void }) {
  const { data, error, reload } = useLoad<Detail>('/admin/user', { id });
  const [grantFor, setGrantFor] = useState<Workspace | null>(null);
  const [del, setDel] = useState(false);
  useEffect(() => {
    const u = new URL(location.href); u.searchParams.set('u', id); history.replaceState(null, '', u);
    return () => { const v = new URL(location.href); v.searchParams.delete('u'); history.replaceState(null, '', v); };
  }, [id]);
  const u = data?.user;
  const banned = !!u?.banned_until && Date.parse(u.banned_until) > Date.now();
  const self = u?.id === me.id;
  return (
    <div className="drawer-bg" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <aside className="drawer" aria-label="Cuenta">
        <header>
          <div><h2>{u?.name || u?.email || 'Cuenta'}</h2>{u && <p className="muted">{u.email} <code className="id">{u.id}</code></p>}</div>
          <button type="button" className="x" onClick={onClose} aria-label="Cerrar">×</button>
        </header>
        {!data || !u ? <Loading error={error} /> : (
          <div className="drawer-b">
            <div className="facts">
              <span><small>Alta</small>{date(u.created_at, true)}</span>
              <span><small>Último acceso</small>{date(u.last_sign_in_at, true)}</span>
              <span><small>Entra con</small>{(u.providers ?? []).map((p) => PROVIDER[p] ?? p).join(', ') || 'Correo'}</span>
              <span><small>Segundo paso</small>{u.mfa_totp ? 'App' : ''}{u.mfa_totp && u.mfa_email ? ' y ' : ''}{u.mfa_email ? 'correo' : ''}{!u.mfa_totp && !u.mfa_email ? 'No' : ''}</span>
              <span><small>Idioma</small>{u.locale === 'es' ? 'Español' : 'Inglés'}</span>
              <span><small>Uso en 30 días</small>{fmt(data.usage.minutes_30d)} min en {fmt(data.usage.sessions_30d)} sesiones</span>
              {data.first_touch && <span><small>Llegó por</small>{data.first_touch.first_source || data.first_touch.first_referrer || 'Directo'} a <code>{data.first_touch.first_path}</code></span>}
              <span><small>Estado</small>{banned ? <Pill tone="crit">Suspendida</Pill> : u.email_confirmed_at ? 'Activa' : <Pill tone="warn">Sin confirmar</Pill>}{u.is_admin && <Pill>admin</Pill>}</span>
            </div>

            {!self && (
              <div className="actions">
                <button type="button" className="btn ghost sm" onClick={() => void act(() => api('/admin/user/ban', { id, ban: !banned }), banned ? 'Cuenta reactivada.' : 'Cuenta suspendida.').then(reload)}>
                  {banned ? 'Reactivar' : 'Suspender'}
                </button>
                <button type="button" className="btn ghost sm" onClick={() => void act(() => api('/admin/user/signout', { id }), 'Se cerraron sus sesiones.')}>Cerrar sus sesiones</button>
                <button type="button" className="btn danger sm" onClick={() => setDel(true)}>Borrar cuenta</button>
              </div>
            )}

            <h3>Espacios</h3>
            {data.workspaces.map((w) => (
              <div className="ws" key={w.id}>
                <div className="ws-h">
                  <div><b>{w.kind === 'personal' ? 'Personal' : w.name}</b><small className="muted"> {w.kind === 'team' ? `equipo, ${w.members} miembros` : ''} {w.is_owner ? '' : `(${w.role})`}</small></div>
                  <PlanPill plan={w.plan} source={w.plan_source} until={w.plan_grant_until} />
                </div>
                <p className="muted">
                  {fmt(w.diagrams)} diagramas. Cobro: {w.billing_plan === 'free' ? 'sin suscripción' : `${w.billing_plan === 'pro' ? 'Pro' : `Team de ${w.billing_seats}`} (${w.subscription_status ?? '?'})`}
                  {w.current_period_end && w.billing_plan !== 'free' ? `, ${w.cancel_at_period_end ? 'se cancela' : 'renueva'} el ${date(w.current_period_end)}` : ''}.
                  {w.plan === 'team' && ` ${w.seats} asientos.`}
                </p>
                {w.is_owner && <button type="button" className="btn sm" onClick={() => setGrantFor(w)}>Otorgar {w.kind === 'team' ? 'Team' : 'Pro'}</button>}
                {w.grants.length > 0 && (
                  <table className="tbl compact">
                    <thead><tr><th>Otorgado</th><th>Hasta</th><th>Nota</th><th /></tr></thead>
                    <tbody>{w.grants.map((g) => {
                      const live = !g.revoked_at && (!g.expires_at || Date.parse(g.expires_at) > Date.now());
                      return (
                        <tr key={g.id} className={live ? '' : 'off'}>
                          <td>{g.plan === 'pro' ? 'Pro' : `Team, ${g.seats} asientos`}<div className="muted">{date(g.created_at)}{g.granted_by ? ` por ${g.granted_by}` : ''}</div></td>
                          <td>{g.revoked_at ? `Revocado ${date(g.revoked_at)}` : g.expires_at ? date(g.expires_at, true) : 'Sin fin'}</td>
                          <td>{g.note}</td>
                          <td>{live && <button type="button" className="link" onClick={() => void act(() => api('/admin/grant/revoke', { id: g.id }), 'Plan revocado.').then(reload)}>Revocar</button>}</td>
                        </tr>
                      );
                    })}</tbody>
                  </table>
                )}
              </div>
            ))}

            <h3>Visitas</h3>
            <table className="tbl compact">
              <tbody>{data.visits.slice(0, 15).map((v, i) => (
                <tr key={i}><td>{ago(v.at)}</td><td><code>{v.site === 'app' ? `app${v.path}` : v.path}</code></td><td>{flag(v.country)} {v.city ?? countryName(v.country)}</td>
                  <td><code>{v.ip_prefix}</code></td><td>{v.network}</td><td>{v.browser} {v.os}</td></tr>
              ))}</tbody>
            </table>
            {!data.visits.length && <p className="empty">Sin visitas registradas.</p>}

            <h3>Hitos</h3>
            <ul className="feed">{data.events.slice(0, 15).map((e, i) => <li key={i}><span>{e.name}{e.props.format ? ` ${String(e.props.format)}` : ''}</span><small>{ago(e.at)}</small></li>)}</ul>

            {data.keys.length > 0 && (<>
              <h3>Llaves de API</h3>
              <table className="tbl compact"><tbody>{data.keys.map((k) => (
                <tr key={k.id} className={k.revoked_at ? 'off' : ''}><td>{k.name}</td><td><code>{k.prefix}…</code></td><td>Usada {ago(k.last_used_at).toLowerCase()}</td>
                  <td>{!k.revoked_at && <button type="button" className="link" onClick={() => void act(() => api('/admin/keys/revoke', { id: k.id }), 'Llave revocada.').then(reload)}>Revocar</button>}</td></tr>
              ))}</tbody></table>
            </>)}

            {data.emails.length > 0 && (<>
              <h3>Correos</h3>
              <table className="tbl compact"><tbody>{data.emails.map((m, i) => (
                <tr key={i}><td>{date(m.at, true)}</td><td>{m.subject}</td><td><EmailStatus s={m.status} /></td></tr>
              ))}</tbody></table>
            </>)}
          </div>
        )}
      </aside>
      {grantFor && <GrantModal ws={grantFor} onClose={() => setGrantFor(null)} onDone={() => { setGrantFor(null); void reload(); }} />}
      {del && u && <DeleteModal email={u.email} id={u.id} onClose={() => setDel(false)} onDone={() => { setDel(false); onClose(); }} />}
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

// ---------------------------------------------------------------- otorgar un plan

const DURATIONS = [
  { value: '7', label: '7 días' }, { value: '30', label: '1 mes' }, { value: '90', label: '3 meses' }, { value: '180', label: '6 meses' },
  { value: '365', label: '1 año' }, { value: 'custom', label: 'Hasta una fecha' }, { value: 'forever', label: 'Sin fin' },
];

function GrantModal({ ws, onClose, onDone }: { ws: Workspace; onClose: () => void; onDone: () => void }) {
  const [length, setLength] = useState('30');
  const [custom, setCustom] = useState(() => new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10));
  const [seats, setSeats] = useState(Math.max(2, ws.seats));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const until = length === 'forever' ? null : length === 'custom' ? new Date(`${custom}T23:59:59`).toISOString() : new Date(Date.now() + Number(length) * 86400_000).toISOString();
  const plan = ws.kind === 'team' ? 'Team' : 'Pro';
  const submit = async () => {
    setBusy(true);
    if (await act(() => api('/admin/grant', { workspaceId: ws.id, until, seats, note }), `${plan} otorgado.`)) onDone();
    setBusy(false);
  };
  return (
    <Modal title={`Otorgar ${plan} a ${ws.kind === 'personal' ? 'su espacio Personal' : ws.name}`} onClose={onClose}
      actions={<><button type="button" className="btn ghost" onClick={onClose}>Cancelar</button><button type="button" className="btn" disabled={busy} onClick={() => void submit()}>Otorgar</button></>}>
      <p className="muted">Se suma a lo que paga: si ya tiene el plan por Stripe, el cobro sigue igual. Al vencer, vuelve a lo que diga el cobro.</p>
      <label className="field"><span>Duración</span>
        <select value={length} onChange={(e) => setLength(e.target.value)}>{DURATIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}</select>
      </label>
      {length === 'custom' && <label className="field"><span>Hasta el</span><input type="date" value={custom} min={new Date(Date.now() + 86400_000).toISOString().slice(0, 10)} onChange={(e) => setCustom(e.target.value)} /></label>}
      {ws.kind === 'team' && <label className="field"><span>Asientos</span><input type="number" min={Math.max(2, ws.members)} max={500} value={seats} onChange={(e) => setSeats(Number(e.target.value))} /></label>}
      <label className="field"><span>Nota (opcional)</span><input value={note} maxLength={300} placeholder="Por qué se otorga" onChange={(e) => setNote(e.target.value)} /></label>
      <p className="summary">{plan} {until ? `hasta el ${date(until, true)}` : 'sin fecha de fin'}{ws.kind === 'team' ? ` con ${seats} asientos` : ''}.</p>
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
      <label className="field"><span>Escribe <b>{email}</b> para confirmar</span><input value={confirm} onChange={(e) => setConfirm(e.target.value)} autoFocus /></label>
    </Modal>
  );
}
