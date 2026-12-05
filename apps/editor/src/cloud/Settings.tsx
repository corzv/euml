// Secciones de Configuración que dependen de la nube: cuenta, plan y facturación, equipo (personas, roles, asientos e
// invitaciones), subir lo guardado en este navegador y llaves de API. Usan las clases del hub (.cfg, .cfgrow, .hbtn).
import { useEffect, useState, type FormEvent } from 'react';
import type { UserIdentity } from '@supabase/supabase-js';
import { avatarUri } from '../hub/account';
import { FREE_LIMIT, useWorkspace } from '../hub/workspace';
import { cloudEnabled, supabase } from './client';
import { openAuth, openPortal, openTeam, openUpgrade, startCheckout, toast } from './CloudUI';
import { messageOf } from './errors';
import { api, PLAN_NAMES, ROLE_NAMES, useSession, type CloudWorkspace, type Role } from './session';

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
const guard = (fn: () => Promise<unknown>) => () => { void fn().catch((e) => toast(messageOf(e))); };

/** Sin sesión: invitar a entrar. Con sesión: correo, salir y plan del espacio. */
export function CloudSettings() {
  const s = useSession();
  const ws = s.current();
  if (!cloudEnabled) return null;
  if (!s.user) {
    return (
      <section className="cfg">
        <h2>Nube</h2>
        <div className="cfgrow"><span><b>Tus diagramas en cualquier computadora</b><small>Entra con GitHub, Google o tu correo. Gratis guarda 3 diagramas; Pro Personal, sin límite.</small></span>
          <button type="button" className="hbtn" onClick={() => openAuth()}>Iniciar sesión</button></div>
      </section>
    );
  }
  return (
    <>
      <section className="cfg">
        <h2>Sesión</h2>
        <div className="cfgrow"><span><b>{s.user.email}</b><small>Una sola cuenta, entres con el método que entres.</small></span>
          <button type="button" className="hbtn ghost" onClick={guard(s.signOut)}>Cerrar sesión</button></div>
      </section>
      <SignInMethods />
      {ws && <PlanSection ws={ws} />}
      {ws?.kind === 'team' && <TeamSection ws={ws} />}
      <UploadLocal />
      {ws && <KeysSection ws={ws} />}
    </>
  );
}

// ---------------------------------------------------------------- métodos para entrar

/**
 * Los métodos con que se entra a la misma cuenta. Con el mismo correo, Supabase los une solo; con correos distintos
 * (GitHub del trabajo y Google personal) se conectan aquí, ya con la sesión abierta, para no terminar con dos cuentas.
 * Conectar necesita "Manual linking" activo en Supabase → Authentication → Sign In / Providers.
 */
function SignInMethods() {
  const s = useSession();
  const [ids, setIds] = useState<UserIdentity[]>([]);
  const [pass, setPass] = useState<string | null>(null);
  const load = async () => { const { data } = await supabase!.auth.getUserIdentities(); setIds(data?.identities ?? []); };
  useEffect(() => { void load(); }, [s.user?.id]);
  const of = (p: string) => ids.find((i) => i.provider === p);
  const mailOf = (i?: UserIdentity) => (i?.identity_data?.email as string | undefined) ?? '';
  const connect = (provider: 'github' | 'google') => guard(async () => {
    const { error } = await supabase!.auth.linkIdentity({ provider, options: { redirectTo: `${location.origin}${location.pathname}?s=settings` } });
    if (error) throw error;
  });
  const disconnect = (i: UserIdentity, name: string) => guard(async () => {
    if (!window.confirm(`¿Quitar ${name} como método para entrar? Tu cuenta y tus diagramas no cambian.`)) return;
    const { error } = await supabase!.auth.unlinkIdentity(i);
    if (error) throw error;
    await load(); toast(`${name} ya no entra a esta cuenta.`);
  });
  const savePassword = (e: FormEvent) => {
    e.preventDefault();
    guard(async () => {
      if ((pass ?? '').length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.');
      const { error } = await supabase!.auth.updateUser({ password: pass! });
      if (error) throw error;
      setPass(null); await load(); toast('Listo: ya puedes entrar también con tu correo y contraseña.');
    })();
  };
  const row = (provider: 'github' | 'google', name: string) => {
    const i = of(provider);
    return (
      <div className="cfgrow" key={provider}><span><b>{name}</b><small>{i ? `Conectado${mailOf(i) ? ` como ${mailOf(i)}` : ''}${i.last_sign_in_at ? ` · último acceso ${day(i.last_sign_in_at)}` : ''}` : 'Sin conectar. Úsalo aunque tenga otro correo.'}</small></span>
        {i ? <button type="button" className="hbtn ghost sm" disabled={ids.length < 2} title={ids.length < 2 ? 'Es tu único método para entrar' : undefined} onClick={disconnect(i, name)}>Desconectar</button>
          : <button type="button" className="hbtn ghost sm" onClick={connect(provider)}>Conectar</button>}
      </div>
    );
  };
  const email = of('email');
  return (
    <section className="cfg">
      <h2>Métodos para entrar</h2>
      {row('github', 'GitHub')}
      {row('google', 'Google')}
      <div className="cfgrow"><span><b>Correo y contraseña</b><small>{email ? `Con ${mailOf(email) || s.user?.email}` : `Agrega una contraseña para entrar también con ${s.user?.email ?? 'tu correo'}.`}</small></span>
        {pass === null
          ? <button type="button" className="hbtn ghost sm" onClick={() => setPass('')}>{email ? 'Cambiar contraseña' : 'Agregar contraseña'}</button>
          : <form className="row" onSubmit={savePassword}>
              <input className="hinput" type="password" autoFocus autoComplete="new-password" placeholder="Al menos 8 caracteres" value={pass} onChange={(e) => setPass(e.target.value)} aria-label="Contraseña nueva" />
              <button type="submit" className="hbtn sm">Guardar</button>
              <button type="button" className="hbtn ghost sm" onClick={() => setPass(null)}>Cancelar</button>
            </form>}
      </div>
    </section>
  );
}

function PlanSection({ ws }: { ws: CloudWorkspace }) {
  const live = useWorkspace((x) => x.diagrams.filter((m) => !m.deletedAt).length);
  const admin = ws.role === 'owner' || ws.role === 'admin';
  const status = ws.subscriptionStatus;
  return (
    <section className="cfg">
      <h2>Plan de {ws.kind === 'personal' ? 'tu espacio Personal' : ws.name}</h2>
      <div className="cfgrow">
        <span><b>{PLAN_NAMES[ws.plan]}</b><small>
          {ws.plan === 'free' ? 'Editor completo, 3 diagramas en la nube y exportar .euml.'
            : ws.cancelAtPeriodEnd ? `Se cancela el ${day(ws.currentPeriodEnd)}; hasta entonces sigue activo.`
            : status === 'past_due' ? 'No se pudo cobrar el último pago. Actualiza tu tarjeta en Facturación.'
            : ws.currentPeriodEnd ? `Se renueva el ${day(ws.currentPeriodEnd)}.` : 'Activo.'}
        </small></span>
        {ws.plan === 'free'
          ? <div className="cusage"><div className="bar"><i style={{ width: `${Math.min(100, (live / FREE_LIMIT) * 100)}%` }} /></div><small>{live} de {FREE_LIMIT} diagramas en la nube</small></div>
          : <small style={{ color: 'var(--ink-3)' }}>{ws.plan === 'team' ? `${ws.seats} asientos` : 'Sin límite de diagramas'}</small>}
      </div>
      {admin && (
        <div className="cfgrow"><span><b>Facturación</b><small>{ws.hasBilling ? 'Tarjeta, facturas, asientos y cancelar, en el portal de Stripe.' : 'Todavía sin método de pago.'}</small></span>
          <span className="row">
            {ws.plan === 'free' && ws.kind === 'personal' && <button type="button" className="hbtn" onClick={guard(() => startCheckout('pro', ws.id))}>Mejorar a Pro · $8 USD al mes</button>}
            {ws.plan === 'free' && ws.kind === 'team' && <button type="button" className="hbtn" onClick={guard(() => startCheckout('team', ws.id, ws.seats))}>Activar Team</button>}
            {ws.plan === 'free' && ws.kind === 'personal' && <button type="button" className="hbtn ghost" onClick={() => openUpgrade()}>Ver planes</button>}
            {ws.hasBilling && <button type="button" className="hbtn ghost" onClick={guard(() => openPortal(ws.id))}>Abrir facturación</button>}
          </span>
        </div>
      )}
      {ws.kind === 'personal' && <div className="cfgrow"><span><b>Equipos</b><small>Espacios compartidos con sus propios proyectos, desde 2 personas.</small></span><button type="button" className="hbtn ghost" onClick={openTeam}>Crear un equipo</button></div>}
    </section>
  );
}

interface Person { user_id: string; name: string; avatar_seed: string; email: string; role: Role; joined_at: string }
interface Invite { id: string; email: string; role: Role; token: string; expires_at: string }

function TeamSection({ ws }: { ws: CloudWorkspace }) {
  const s = useSession();
  const admin = ws.role === 'owner' || ws.role === 'admin';
  const [people, setPeople] = useState<Person[]>([]), [invites, setInvites] = useState<Invite[]>([]);
  const [email, setEmail] = useState(''), [role, setRole] = useState<Role>('editor'), [link, setLink] = useState('');
  const [seats, setSeats] = useState(ws.seats);
  const load = async () => {
    const [p, i] = await Promise.all([
      supabase!.rpc('workspace_people', { ws: ws.id }),
      admin ? supabase!.from('invitations').select('id,email,role,token,expires_at').eq('workspace_id', ws.id).is('accepted_at', null).gt('expires_at', new Date().toISOString()) : Promise.resolve({ data: [] }),
    ]);
    setPeople((p.data ?? []) as Person[]); setInvites((i.data ?? []) as Invite[]);
  };
  useEffect(() => { void load(); setSeats(ws.seats); }, [ws.id, ws.seats]);
  const used = people.length + invites.length;
  const inviteLink = (token: string) => `${location.origin}${location.pathname}?invite=${token}`;

  const invite = guard(async () => {
    const { data, error } = await supabase!.rpc('invite_member', { ws: ws.id, invite_email: email, invite_role: role });
    if (error) throw error;
    setLink(inviteLink(data as string)); setEmail(''); await load();
  });
  const copy = (text: string) => { void navigator.clipboard.writeText(text).then(() => toast('Enlace copiado. Envíaselo a la persona invitada.')); };

  return (
    <section className="cfg">
      <h2>Equipo</h2>
      <div className="cfgrow"><span><b>Asientos</b><small>{used} de {ws.seats} en uso (personas e invitaciones pendientes).</small></span>
        {admin && ws.plan === 'team' && (
          <span className="row"><input className="hinput" type="number" min={Math.max(2, people.length)} max={500} value={seats} onChange={(e) => setSeats(Number(e.target.value))} style={{ width: 80 }} aria-label="Asientos" />
            <button type="button" className="hbtn ghost" disabled={seats === ws.seats} onClick={guard(async () => { await api('/billing/seats', { workspaceId: ws.id, seats }); await s.reload(); toast(`El equipo ahora tiene ${seats} asientos.`); })}>Cambiar asientos</button></span>
        )}
      </div>
      <div className="cpeople">
        {people.map((p) => (
          <div key={p.user_id} className="cperson">
            <img src={avatarUri(p.avatar_seed)} alt="" />
            <span><b>{p.name || p.email}</b><small>{p.email}</small></span>
            {admin && p.role !== 'owner' && p.user_id !== s.user?.id
              ? <select value={p.role} aria-label={`Rol de ${p.name}`} onChange={(e) => {
                  const next = e.target.value as Role;
                  guard(async () => {
                    const { error } = await supabase!.from('workspace_members').update({ role: next }).eq('workspace_id', ws.id).eq('user_id', p.user_id);
                    if (error) throw error;
                    await load();
                  })();
                }}>{(['admin', 'editor', 'commenter', 'viewer'] as Role[]).map((r) => <option key={r} value={r}>{ROLE_NAMES[r]}</option>)}</select>
              : <small>{ROLE_NAMES[p.role]}</small>}
            {admin && p.role !== 'owner'
              ? <button type="button" className="hbtn ghost sm" onClick={guard(async () => {
                  if (!window.confirm(`¿Sacar a ${p.name || p.email} del equipo?`)) return;
                  const { error } = await supabase!.from('workspace_members').delete().eq('workspace_id', ws.id).eq('user_id', p.user_id);
                  if (error) throw error; await load();
                })}>Quitar</button>
              : p.user_id === s.user?.id && p.role !== 'owner'
                ? <button type="button" className="hbtn ghost sm" onClick={guard(async () => {
                    if (!window.confirm('¿Salir de este equipo?')) return;
                    const { error } = await supabase!.from('workspace_members').delete().eq('workspace_id', ws.id).eq('user_id', p.user_id);
                    if (error) throw error; await s.reload();
                  })}>Salir</button>
                : <span />}
          </div>
        ))}
        {invites.map((i) => (
          <div key={i.id} className="cperson ghost">
            <span className="dot" />
            <span><b>{i.email}</b><small>Invitación pendiente · {ROLE_NAMES[i.role]}</small></span>
            <button type="button" className="hbtn ghost sm" onClick={() => copy(inviteLink(i.token))}>Copiar enlace</button>
            <button type="button" className="hbtn ghost sm" onClick={guard(async () => { const { error } = await supabase!.from('invitations').delete().eq('id', i.id); if (error) throw error; await load(); })}>Cancelar</button>
          </div>
        ))}
      </div>
      {admin && (
        ws.plan !== 'team'
          ? <div className="cfgrow"><span><b>Invitar personas</b><small>Activa el plan Team para invitar a tu equipo.</small></span><button type="button" className="hbtn" onClick={guard(() => startCheckout('team', ws.id, ws.seats))}>Activar Team</button></div>
          : (
            <div className="cfgrow"><span><b>Invitar</b><small>Se crea un enlace para la persona; vence en 14 días.</small></span>
              <form className="row" onSubmit={(e) => { e.preventDefault(); invite(); }}>
                <input className="hinput" type="email" required placeholder="correo@equipo.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Correo" />
                <select className="hinput" value={role} onChange={(e) => setRole(e.target.value as Role)} aria-label="Rol">{(['admin', 'editor', 'commenter', 'viewer'] as Role[]).map((r) => <option key={r} value={r}>{ROLE_NAMES[r]}</option>)}</select>
                <button type="submit" className="hbtn" disabled={used >= ws.seats}>Invitar</button>
              </form>
            </div>
          )
      )}
      {link && <div className="ccode"><span>{link}</span><button type="button" className="hbtn ghost sm" onClick={() => copy(link)}>Copiar</button></div>}
    </section>
  );
}

/** Lo que se guardó en este navegador antes de tener cuenta, a la nube. */
function UploadLocal() {
  const ws = useWorkspace();
  const n = ws.localCount();
  const [busy, setBusy] = useState(false);
  if (!n) return null;
  return (
    <section className="cfg">
      <h2>De este navegador</h2>
      <div className="cfgrow"><span><b>{n} {n === 1 ? 'diagrama guardado' : 'diagramas guardados'} sin cuenta</b><small>Súbelos a este espacio. En Gratis caben hasta {FREE_LIMIT}; los demás se quedan aquí.</small></span>
        <button type="button" className="hbtn" disabled={busy} onClick={guard(async () => {
          setBusy(true);
          try {
            const r = await ws.uploadLocal();
            toast(r.skipped ? `Subiste ${r.uploaded}; ${r.skipped} no ${r.skipped === 1 ? 'cupo' : 'cupieron'} en el plan Gratis. Con Pro subes el resto.` : `Subiste ${r.uploaded} ${r.uploaded === 1 ? 'diagrama' : 'diagramas'}.`);
          } finally { setBusy(false); }
        })}>{busy ? 'Subiendo…' : 'Subir a la nube'}</button></div>
    </section>
  );
}

interface Key { id: string; name: string; prefix: string; last_used_at: string | null; created_at: string }

/** Llaves para el MCP y la API: se crean en el servidor y la llave completa se ve una sola vez. */
function KeysSection({ ws }: { ws: CloudWorkspace }) {
  const [keys, setKeys] = useState<Key[]>([]), [name, setName] = useState(''), [fresh, setFresh] = useState('');
  const load = async () => {
    const { data } = await supabase!.from('api_keys').select('id,name,prefix,last_used_at,created_at').eq('workspace_id', ws.id).is('revoked_at', null).order('created_at', { ascending: false });
    setKeys((data ?? []) as Key[]);
  };
  useEffect(() => { void load(); setFresh(''); }, [ws.id]);
  return (
    <section className="cfg">
      <h2>Llaves de API</h2>
      <div className="cfgrow"><span><b>Para el MCP y la API</b><small>Claude y tus scripts leen los diagramas de este espacio con una llave. Pronto.</small></span>
        <form className="row" onSubmit={(e) => { e.preventDefault(); guard(async () => { const r = await api<{ key: string }>('/keys', { workspaceId: ws.id, name }); setFresh(r.key); setName(''); await load(); })(); }}>
          <input className="hinput" placeholder="Nombre de la llave" value={name} onChange={(e) => setName(e.target.value)} aria-label="Nombre de la llave" />
          <button type="submit" className="hbtn ghost">Crear llave</button>
        </form></div>
      {fresh && <div className="ccode"><span>{fresh}</span><button type="button" className="hbtn ghost sm" onClick={() => { void navigator.clipboard.writeText(fresh); toast('Llave copiada. No se vuelve a mostrar.'); }}>Copiar</button></div>}
      {keys.map((k) => (
        <div key={k.id} className="cfgrow"><span><b>{k.name}</b><small>{k.prefix}… · {k.last_used_at ? `usada ${day(k.last_used_at)}` : 'sin usar'}</small></span>
          <button type="button" className="hbtn ghost sm" onClick={guard(async () => { const { error } = await supabase!.from('api_keys').update({ revoked_at: new Date().toISOString() }).eq('id', k.id); if (error) throw error; await load(); })}>Revocar</button></div>
      ))}
    </section>
  );
}
