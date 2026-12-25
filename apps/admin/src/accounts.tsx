// Diálogos sobre una cuenta: otorgar un plan (o alargarlo), suspender, reactivar y borrar.
import { useState } from 'react';
import { api, date } from './api';
import { Dialog, Tabs } from './kit';
import { act } from './ui';

export interface Grant { id: string; plan: string; seats: number; starts_at: string; expires_at: string | null; note: string | null; created_at: string; revoked_at: string | null; granted_by: string | null }
export interface Workspace {
  id: string; kind: 'personal' | 'team'; name: string; plan: string; seats: number; billing_plan: string; billing_seats: number; plan_source: string;
  plan_grant_until: string | null; subscription_status: string | null; current_period_end: string | null; cancel_at_period_end: boolean;
  stripe_customer_id: string | null; role: string; is_owner: boolean; members: number; diagrams: number; grants: Grant[];
}
export const isLiveGrant = (g: Grant) => !g.revoked_at && (!g.expires_at || Date.parse(g.expires_at) > Date.now());

/** Casilla "Avisarle por correo" de los diálogos. */
const Notify = ({ on, set, text }: { on: boolean; set: (v: boolean) => void; text: string }) => (
  <label className="o"><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} /><span><b>Avisarle por correo</b><small>{text}</small></span></label>
);

// ---------------------------------------------------------------- suspender y reactivar

const BAN_LENGTHS: [number, string][] = [[24, '1 día'], [72, '3 días'], [168, '7 días'], [720, '30 días'], [0, 'Hasta reactivarla']];

export function SuspendDialog({ user, mode, onClose, onDone }: { user: { id: string; email: string; name: string | null }; mode: 'ban' | 'unban'; onClose: () => void; onDone: () => void }) {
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
    <Dialog title={ban ? `Suspender a ${user.name || user.email}` : `Reactivar a ${user.name || user.email}`} onClose={onClose}
      actions={<><button type="button" className="btn" onClick={onClose}>Cancelar</button>
        <button type="button" className={`btn ${ban ? 'd' : 'p'}`} disabled={busy} onClick={() => void submit()}>{ban ? 'Suspender' : 'Reactivar'}</button></>}>
      {ban ? <>
        <p className="muted">No podrá entrar ni usar la API o el MCP, y se cierran sus sesiones abiertas. No se borra nada: sus diagramas, equipos, llaves y plan se conservan, y al reactivarla todo sigue donde lo dejó.</p>
        <div className="field"><span>Por cuánto tiempo</span><Tabs label="Duración" value={hours} options={BAN_LENGTHS} onChange={setHours} /></div>
        <label className="field"><span>Motivo (lo ve en el correo)</span><input value={reason} maxLength={300} placeholder="Por ejemplo: uso abusivo de la API" onChange={(e) => setReason(e.target.value)} /></label>
        <Notify on={notify} set={setNotify} text="Le llega un aviso con la fecha de fin y el motivo." />
        <p className="summary">{until ? `Suspendida hasta el ${date(until, true)}; después vuelve a entrar sola.` : 'Suspendida hasta que la reactives.'}</p>
      </> : <>
        <p className="muted">Vuelve a entrar con todo lo que tenía: diagramas, equipos, llaves y plan.</p>
        <Notify on={notify} set={setNotify} text="Le llega un aviso de que ya puede entrar." />
      </>}
    </Dialog>
  );
}

// ---------------------------------------------------------------- otorgar un plan

const DURATIONS = [
  { value: '7', label: '7 días' }, { value: '30', label: '1 mes' }, { value: '90', label: '3 meses' }, { value: '180', label: '6 meses' },
  { value: '365', label: '1 año' }, { value: 'custom', label: 'Hasta una fecha' }, { value: 'forever', label: 'Sin fin' },
];

export function GrantDialog({ ws, onClose, onDone }: { ws: Workspace; onClose: () => void; onDone: () => void }) {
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
    <Dialog title="Otorgar un plan" onClose={onClose}
      actions={<><button type="button" className="btn" onClick={onClose}>Cancelar</button><button type="button" className="btn p" disabled={busy || (newTeam && !teamName.trim())} onClick={() => void submit()}>Otorgar {name}</button></>}>
      <p className="muted">Sin cobro. Se suma a lo que paga: si ya tiene el plan por Stripe, el cobro sigue igual. Al vencer, vuelve a lo que diga el cobro y no se borra nada.</p>
      {ws.kind === 'personal' && (
        <div className="plan-pick">
          <button type="button" aria-pressed={plan === 'pro'} onClick={() => setPlan('pro')}><b>Pro Personal</b><small>Su espacio Personal: diagramas sin límite, exportar y documentación.</small></button>
          <button type="button" aria-pressed={plan === 'team'} onClick={() => setPlan('team')}><b>Team</b><small>Un equipo nuevo de su propiedad, con lugares para invitar.</small></button>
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
      <p className="summary">{name}{newTeam ? ` en el equipo nuevo «${teamName.trim() || '…'}»` : ws.kind === 'team' ? ` en ${ws.name}` : ' en su espacio Personal'} {until ? `hasta el ${date(until)}` : 'sin fecha de fin'}{plan === 'team' ? `, ${seats} lugares` : ''}.</p>
    </Dialog>
  );
}

export function DeleteDialog({ email, id, onClose, onDone }: { email: string; id: string; onClose: () => void; onDone: () => void }) {
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Dialog title="Borrar la cuenta" onClose={onClose}
      actions={<><button type="button" className="btn" onClick={onClose}>Cancelar</button>
        <button type="button" className="btn d" disabled={busy || confirm.trim().toLowerCase() !== email.toLowerCase()}
          onClick={async () => { setBusy(true); if (await act(() => api('/admin/user/delete', { id, confirm }), 'Cuenta borrada.')) onDone(); setBusy(false); }}>Borrar para siempre</button></>}>
      <p>Se borran la cuenta, su espacio Personal, los equipos que le pertenecen con todos sus diagramas, y sus llaves. Si paga, la suscripción se cancela en Stripe. No se puede deshacer.</p>
      <p className="muted">Si solo quieres frenarla un tiempo, mejor suspéndela: así no se pierde nada.</p>
      <label className="field"><span>Escribe <b>{email}</b> para confirmar</span><input value={confirm} onChange={(e) => setConfirm(e.target.value)} autoFocus /></label>
    </Dialog>
  );
}
