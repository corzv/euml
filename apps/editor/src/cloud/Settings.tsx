// Pestañas de Configuración que dependen de la nube: seguridad (métodos para entrar y sesión), plan y facturación,
// equipo (personas, roles, asientos e invitaciones), subir lo guardado en este navegador y llaves de API.
// Usan las piezas de hub/settingsUi.tsx (Card, Grid, Field, Row) y los botones del hub (.hbtn, .hinput).
import { useEffect, useState, type FormEvent, type JSX } from 'react';
import type { Factor, UserIdentity } from '@supabase/supabase-js';
import { avatarUri } from '../hub/account';
import { Card, Field, Grid, Row } from '../hub/settingsUi';
import { GitHubMark, GoogleColor, MailMark } from './brands';
import { FREE_LIMIT, useWorkspace } from '../hub/workspace';
import { supabase } from './client';
import { askConfirm, openAuth, openPortal, openTeam, openUpgrade, startCheckout, toast } from './CloudUI';
import { Ic } from '../icons';
import { messageOf } from './errors';
import { api, PLAN_NAMES, ROLE_NAMES, useSession, type CloudWorkspace, type Role } from './session';

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
const guard = (fn: () => Promise<unknown>) => () => { void fn().catch((e) => toast(messageOf(e))); };
const ROLES: Role[] = ['admin', 'editor', 'commenter', 'viewer'];

/** Sin sesión: la invitación a entrar, en la pestaña de Perfil. */
export function SignInCard() {
  return (
    <Card icon="upload" title="Tus diagramas en la nube" text="Entra con GitHub, Google o tu correo para abrirlos en cualquier computadora.">
      <Row title="Plan Gratis" text={`Guarda ${FREE_LIMIT} diagramas en la nube; Pro Personal, sin límite. Lo de este navegador se sube al entrar.`}>
        <button type="button" className="hbtn" onClick={() => openAuth()}>Iniciar sesión</button>
      </Row>
    </Card>
  );
}

// ---------------------------------------------------------------- seguridad

/**
 * Verificación en dos pasos con una app autenticadora (TOTP de Supabase). Al activarla, entrar pide su código además de
 * la contraseña, GitHub o Google, y la base solo entrega datos a sesiones que pasaron ese paso (migración mfa_enforcement).
 * Se pueden registrar varias apps: sirve de respaldo si se pierde un teléfono.
 */
function TwoStepCard() {
  const s = useSession();
  const [factors, setFactors] = useState<Factor[]>([]);
  const [enroll, setEnroll] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState('');
  // Código por correo: la marca vive en app_metadata (la escribe la API). mailCode es null mientras no se está activando.
  const mailOn = s.user?.app_metadata?.mfa_email === true;
  const [mailCode, setMailCode] = useState<string | null>(null);
  // Quitar un segundo paso pide un código que llega al correo: qué se va a quitar y el código escrito.
  const [removing, setRemoving] = useState<{ kind: 'totp'; factor: Factor } | { kind: 'email' } | null>(null);
  const [removeCode, setRemoveCode] = useState('');
  const askCode = async () => { await api('/mfa/email/send', { purpose: 'confirm' }); toast(`Te enviamos un código a ${s.user?.email}.`); };
  const load = async () => { const { data } = await supabase!.auth.mfa.listFactors(); setFactors(data?.totp ?? []); };
  const mailStart = guard(async () => { await api('/mfa/email/send', { purpose: 'enable' }); setMailCode(''); toast(`Te enviamos un código a ${s.user?.email}.`); });
  const mailFinish = (e: FormEvent) => {
    e.preventDefault();
    guard(async () => {
      await api('/mfa/email/verify', { code: mailCode, purpose: 'enable' });
      await supabase!.auth.refreshSession();
      setMailCode(null); toast('Listo: al entrar te enviaremos un código a tu correo.');
    })();
  };
  const mailOff = guard(async () => {
    if (!await askConfirm({ title: '¿Quitar el código por correo?', text: 'Al entrar ya no te enviaremos un código. Para confirmarlo te mandamos uno ahora a tu correo.', confirm: 'Enviar código' })) return;
    await askCode(); setRemoving({ kind: 'email' }); setRemoveCode('');
  });
  const finishRemove = (e: FormEvent) => {
    e.preventDefault();
    guard(async () => {
      if (!removing) return;
      if (removing.kind === 'totp') await api('/mfa/totp/remove', { factorId: removing.factor.id, code: removeCode });
      else await api('/mfa/email/disable', { code: removeCode });
      await supabase!.auth.refreshSession(); await load();
      const lastTotp = removing.kind === 'totp' && factors.length === 1;
      toast(removing.kind === 'email' ? 'Quitaste el código por correo.' : lastTotp ? 'Quitaste tu app autenticadora.' : 'Quitaste esa app.');
      setRemoving(null); setRemoveCode('');
    })();
  };
  useEffect(() => { void load(); }, [s.user?.id]);

  const start = guard(async () => {
    // Un intento sin terminar queda guardado sin verificar: se quita antes de empezar otro.
    const { data } = await supabase!.auth.mfa.listFactors();
    for (const f of data?.all ?? []) if (f.factor_type === 'totp' && f.status === 'unverified') await supabase!.auth.mfa.unenroll({ factorId: f.id });
    const n = (data?.totp.length ?? 0) + 1;
    const r = await supabase!.auth.mfa.enroll({ factorType: 'totp', issuer: 'eUML', friendlyName: n > 1 ? `App autenticadora ${n}` : 'App autenticadora' });
    if (r.error) throw r.error;
    setEnroll({ id: r.data.id, qr: r.data.totp.qr_code, secret: r.data.totp.secret }); setCode('');
  });
  const finish = (e: FormEvent) => {
    e.preventDefault();
    guard(async () => {
      const r = await supabase!.auth.mfa.challengeAndVerify({ factorId: enroll!.id, code: code.replace(/\D/g, '') });
      if (r.error) throw r.error;
      const first = factors.length === 0;
      setEnroll(null); await load();
      toast(first ? 'Listo: al entrar te pediremos el código de tu app.' : 'Listo: agregaste otra app de respaldo.');
    })();
  };
  const cancel = guard(async () => { if (enroll) await supabase!.auth.mfa.unenroll({ factorId: enroll.id }); setEnroll(null); });
  const remove = (f: Factor) => guard(async () => {
    const last = factors.length === 1;
    if (!await askConfirm({
      title: last ? '¿Quitar tu app autenticadora?' : `¿Quitar ${f.friendly_name ?? 'esta app'}?`,
      text: `${last ? 'Entrar ya no pedirá el código de tu app. ' : ''}Para confirmarlo te mandamos un código a tu correo.`, confirm: 'Enviar código',
    })) return;
    await askCode(); setRemoving({ kind: 'totp', factor: f }); setRemoveCode('');
  });
  const copySecret = () => { if (enroll) void navigator.clipboard.writeText(enroll.secret).then(() => toast('Clave copiada.')); };
  // Activo: palomita en tinta; apagado: el círculo punteado vacío.
  const badge = (on: boolean) => <span className={on ? 'sbadge on' : 'sbadge'} aria-hidden="true">{on && <Ic k="check" />}</span>;

  return (
    <Card icon="lock" title="Verificación en dos pasos" text="Al entrar te pedimos también un código: de tu app autenticadora o por correo."
      note="Con los dos activos eliges cuál usar al entrar. Si te quedas sin acceso a ninguno, escribe a support@euml.dev.">
      {factors.map((f) => (
        <Row key={f.id} lead={badge(true)} title={f.friendly_name || 'App autenticadora'} text={`Activa desde el ${day(f.created_at)}.`}>
          <button type="button" className="hbtn ghost sm" onClick={remove(f)}>Quitar</button>
        </Row>
      ))}
      {!enroll && (
        <Row lead={factors.length ? undefined : badge(false)} title={factors.length ? 'Otra app de respaldo' : 'App autenticadora'}
          text={factors.length ? 'Un segundo teléfono o tu gestor de contraseñas.' : 'Google Authenticator, 1Password, Authy o la que uses. Apagada.'}>
          <button type="button" className={factors.length ? 'hbtn ghost sm' : 'hbtn sm'} onClick={start}>{factors.length ? 'Agregar' : 'Activar'}</button>
        </Row>
      )}
      {enroll && (
        <form className="smfa" onSubmit={finish}>
          <div className="smfa-qr"><img src={enroll.qr} alt="Código QR para tu app autenticadora" width={168} height={168} /></div>
          <ol className="smfa-steps">
            <li><b>Escanea el código</b><small>Desde tu app autenticadora, agrega una cuenta con la cámara.</small></li>
            <li><b>¿No puedes escanear?</b><small>Escribe esta clave en la app:</small>
              <button type="button" className="smfa-secret" onClick={copySecret} title="Copiar">{enroll.secret.replace(/(.{4})/g, '$1 ').trim()}</button></li>
            <li><b>Escribe el código que muestra</b>
              <span className="row">
                <input className="hinput smono-in" autoFocus required inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={code} onChange={(e) => setCode(e.target.value)} placeholder="123456" />
                <button type="submit" className="hbtn" disabled={code.replace(/\D/g, '').length < 6}>Activar</button>
                <button type="button" className="hbtn ghost" onClick={cancel}>Cancelar</button>
              </span></li>
          </ol>
        </form>
      )}
      <Row lead={badge(mailOn)} title="Código por correo"
        text={mailOn ? `Activo. Al entrar te enviamos un código a ${s.user?.email}.` : `Te enviamos un código a ${s.user?.email ?? 'tu correo'} cada vez que entras. Apagado.`}>
        {mailOn ? <button type="button" className="hbtn ghost sm" onClick={mailOff}>Quitar</button>
          : mailCode === null && <button type="button" className={factors.length ? 'hbtn ghost sm' : 'hbtn sm'} onClick={mailStart}>Activar</button>}
      </Row>
      {removing && (
        <form className="sform" onSubmit={finishRemove}>
          <Grid>
            <Field label={removing.kind === 'email' ? 'Código para quitar el código por correo' : `Código para quitar ${removing.factor.friendly_name || 'la app'}`}
              help={<>Lo enviamos a {s.user?.email}. <button type="button" className="slink" onClick={guard(askCode)}>Enviar otro</button></>}>
              <input className="hinput smono-in" autoFocus required inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={removeCode} onChange={(e) => setRemoveCode(e.target.value)} placeholder="123456" />
            </Field>
            <div className="sfield end"><span className="row"><button type="submit" className="hbtn" disabled={removeCode.replace(/\D/g, '').length < 6}>Quitar</button><button type="button" className="hbtn ghost" onClick={() => setRemoving(null)}>Cancelar</button></span></div>
          </Grid>
        </form>
      )}
      {mailCode !== null && !mailOn && (
        <form className="sform" onSubmit={mailFinish}>
          <Grid>
            <Field label="Código del correo" help={<>Lo enviamos a {s.user?.email}. <button type="button" className="slink" onClick={mailStart}>Enviar otro</button></>}>
              <input className="hinput smono-in" autoFocus required inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={mailCode} onChange={(e) => setMailCode(e.target.value)} placeholder="123456" />
            </Field>
            <div className="sfield end"><span className="row"><button type="submit" className="hbtn" disabled={mailCode.replace(/\D/g, '').length < 6}>Activar</button><button type="button" className="hbtn ghost" onClick={() => setMailCode(null)}>Cancelar</button></span></div>
          </Grid>
        </form>
      )}
    </Card>
  );
}

/**
 * Los métodos con que se entra a la misma cuenta. Con el mismo correo, Supabase los une solo; con correos distintos
 * (GitHub del trabajo y Google personal) se conectan aquí, ya con la sesión abierta, para no terminar con dos cuentas.
 * Conectar necesita "Manual linking" activo en Supabase → Authentication → Sign In / Providers.
 */
export function SecurityTab() {
  const s = useSession();
  const [ids, setIds] = useState<UserIdentity[]>([]);
  const [pass, setPass] = useState<string | null>(null);
  // Código del correo para confirmar el cambio: agregar o cambiar la contraseña siempre lo pide. null: todavía no se envió.
  const [nonce, setNonce] = useState<string | null>(null);
  const load = async () => { const { data } = await supabase!.auth.getUserIdentities(); setIds(data?.identities ?? []); };
  useEffect(() => { void load(); }, [s.user?.id]);
  const of = (p: string) => ids.find((i) => i.provider === p);
  const mailOf = (i?: UserIdentity) => (i?.identity_data?.email as string | undefined) ?? '';
  const connect = (provider: 'github' | 'google') => guard(async () => {
    const { error } = await supabase!.auth.linkIdentity({ provider, options: { redirectTo: `${location.origin}${location.pathname}?s=settings&t=security` } });
    if (error) throw error;
  });
  const disconnect = (i: UserIdentity, name: string) => guard(async () => {
    if (!await askConfirm({ title: `¿Desconectar ${name}?`, text: 'Ya no podrás entrar con esa cuenta. Tu cuenta de eUML y tus diagramas no cambian.', confirm: 'Desconectar' })) return;
    const { error } = await supabase!.auth.unlinkIdentity(i);
    if (error) throw error;
    await load(); toast(`${name} ya no entra a esta cuenta.`);
  });
  const sendCode = async () => {
    const { error } = await supabase!.auth.reauthenticate();
    if (error) throw error;
    setNonce(''); toast(`Te enviamos un código a ${s.user?.email ?? 'tu correo'}.`);
  };
  const savePassword = (e: FormEvent) => {
    e.preventDefault();
    guard(async () => {
      if ((pass ?? '').length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.');
      const had = !!of('email');
      // Primero el código al correo (aunque Supabase no lo exija por una entrada reciente): quien tenga la sesión abierta
      // no puede poner o cambiar la contraseña sin acceso al correo.
      if (nonce === null) { await sendCode(); return; }
      const { error } = await supabase!.auth.updateUser({ password: pass!, nonce: nonce.trim() });
      if (error) throw error;
      setPass(null); setNonce(null); await load();
      toast(had ? 'Listo: tu contraseña cambió.' : 'Listo: ya puedes entrar también con tu correo y contraseña.');
    })();
  };
  // Logotipo de cada app en su mosaico; con una palomita en la esquina si ya está conectado.
  const brand = (mark: JSX.Element, on: boolean) => <span className={on ? 'sbrand on' : 'sbrand'}>{mark}{on && <i aria-label="Conectado"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 6.2 5.1 8.2 9 4" /></svg></i>}</span>;
  const provider = (key: 'github' | 'google', name: string) => {
    const i = of(key);
    return (
      <Row key={key} lead={brand(key === 'github' ? <GitHubMark /> : <GoogleColor />, !!i)} title={name}
        text={i ? `Conectado${mailOf(i) ? ` como ${mailOf(i)}` : ''}.${i.last_sign_in_at ? ` Último acceso el ${day(i.last_sign_in_at)}.` : ''}` : 'Sin conectar. Sirve aunque tenga otro correo.'}>
        {i ? <button type="button" className="hbtn ghost sm" disabled={ids.length < 2} title={ids.length < 2 ? 'Es tu único método para entrar' : undefined} onClick={disconnect(i, name)}>Desconectar</button>
          : <button type="button" className="hbtn ghost sm" onClick={connect(key)}>Conectar</button>}
      </Row>
    );
  };
  const email = of('email');
  return (
    <>
      <Card icon="lock" title="Métodos para entrar" text="Todos abren la misma cuenta, entres con el que entres."
        note="Para quitar un método necesitas al menos otro conectado.">
        {provider('github', 'GitHub')}
        {provider('google', 'Google')}
        <Row lead={brand(<MailMark />, !!email)} title="Correo y contraseña"
          text={email ? `Con ${mailOf(email) || s.user?.email}` : `Agrega una contraseña para entrar también con ${s.user?.email ?? 'tu correo'}.`}>
          {pass === null && <button type="button" className="hbtn ghost sm" onClick={() => setPass('')}>{email ? 'Cambiar contraseña' : 'Agregar contraseña'}</button>}
        </Row>
        {pass !== null && (
          <form className="sform" onSubmit={savePassword}>
            <Grid>
              <Field label="Contraseña nueva" help={nonce === null ? 'Al menos 8 caracteres. Te enviaremos un código a tu correo para confirmarla.' : 'Al menos 8 caracteres.'}>
                <input className="hinput" type="password" autoFocus autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} />
              </Field>
              {nonce !== null && (
                <Field label="Código del correo" help={<>Lo enviamos a {s.user?.email}. <button type="button" className="slink" onClick={guard(sendCode)}>Enviar otro</button></>}>
                  <input className="hinput smono-in" required inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={nonce} onChange={(e) => setNonce(e.target.value)} placeholder="12345678" />
                </Field>
              )}
              <div className="sfield end"><span className="row"><button type="submit" className="hbtn">{nonce === null ? 'Enviar código' : 'Guardar'}</button><button type="button" className="hbtn ghost" onClick={() => { setPass(null); setNonce(null); }}>Cancelar</button></span></div>
            </Grid>
          </form>
        )}
      </Card>
      <TwoStepCard />
      <Card icon="eye" title="Sesión" text="Dónde está abierta tu cuenta.">
        <Row title="Este navegador" text={s.user?.email}>
          <button type="button" className="hbtn ghost sm" onClick={guard(s.signOut)}>Cerrar sesión</button>
        </Row>
        <Row title="Todos los dispositivos" text="Cierra la sesión en todas las computadoras y navegadores donde entraste.">
          <button type="button" className="hbtn ghost sm" onClick={guard(async () => {
            if (!await askConfirm({ title: '¿Cerrar sesión en todos lados?', text: 'Se cierra en todas las computadoras y navegadores donde entraste, este incluido.', confirm: 'Cerrar en todos' })) return;
            await useWorkspace.getState().pull().catch(() => {});
            const { error } = await supabase!.auth.signOut({ scope: 'global' });
            if (error) throw error;
          })}>Cerrar en todos</button>
        </Row>
      </Card>
    </>
  );
}

// ---------------------------------------------------------------- plan

export function PlanTab({ ws }: { ws: CloudWorkspace }) {
  const live = useWorkspace((x) => x.diagrams.filter((m) => !m.deletedAt).length);
  const admin = ws.role === 'owner' || ws.role === 'admin';
  const status = ws.subscriptionStatus;
  const detail = ws.plan === 'free' ? 'Editor completo, 3 diagramas en la nube y exportar .euml.'
    : ws.cancelAtPeriodEnd ? `Se cancela el ${day(ws.currentPeriodEnd)}; hasta entonces sigue activo.`
    : status === 'past_due' ? 'No se pudo cobrar el último pago. Actualiza tu tarjeta en Facturación.'
    : ws.currentPeriodEnd ? `Se renueva el ${day(ws.currentPeriodEnd)}.` : 'Activo.';
  return (
    <>
      <Card icon="tag" title={`Plan de ${ws.kind === 'personal' ? 'tu espacio Personal' : ws.name}`} text="Cada espacio tiene su plan."
        note={!admin ? 'Solo quien administra el espacio puede cambiar el plan.' : undefined}>
        <div className="splan">
          <span><b>{PLAN_NAMES[ws.plan]}</b><small>{detail}</small></span>
          {ws.plan === 'free'
            ? <div className="cusage"><div className="bar"><i style={{ width: `${Math.min(100, (live / FREE_LIMIT) * 100)}%` }} /></div><small>{live} de {FREE_LIMIT} diagramas en la nube</small></div>
            : <small className="smono">{ws.plan === 'team' ? `${ws.seats} asientos` : 'Sin límite de diagramas'}</small>}
        </div>
        {admin && (
          <Row title="Facturación" text={ws.hasBilling ? 'Tarjeta, facturas, asientos y cancelar, en el portal de Stripe.' : 'Todavía sin método de pago.'}>
            {ws.plan === 'free' && ws.kind === 'personal' && <button type="button" className="hbtn ghost" onClick={() => openUpgrade()}>Ver planes</button>}
            {ws.plan === 'free' && ws.kind === 'personal' && <button type="button" className="hbtn" onClick={guard(() => startCheckout('pro', ws.id))}>Mejorar a Pro por $8 USD al mes</button>}
            {ws.plan === 'free' && ws.kind === 'team' && <button type="button" className="hbtn" onClick={guard(() => startCheckout('team', ws.id, ws.seats))}>Activar Team</button>}
            {ws.hasBilling && <button type="button" className="hbtn ghost" onClick={guard(() => openPortal(ws.id))}>Abrir facturación</button>}
          </Row>
        )}
      </Card>
      {ws.kind === 'personal' && (
        <Card icon="connect" title="Equipos" text="Espacios compartidos con sus propios proyectos, desde 2 personas a $12 USD por persona al mes.">
          <Row title="Crear un equipo" text="Tu espacio Personal no cambia; el equipo es un espacio aparte que eliges arriba a la izquierda.">
            <button type="button" className="hbtn ghost" onClick={openTeam}>Crear un equipo</button>
          </Row>
        </Card>
      )}
    </>
  );
}

// ---------------------------------------------------------------- equipo

interface Person { user_id: string; name: string; avatar_seed: string; email: string; role: Role; joined_at: string }
interface Invite { id: string; email: string; role: Role; token: string; expires_at: string }

export function TeamTab({ ws }: { ws: CloudWorkspace }) {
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
    const sentTo = email;
    setLink(inviteLink(data as string)); setEmail(''); await load();
    // El correo es un extra: si no sale, queda el enlace para copiarlo.
    try { await api('/invitations/email', { workspaceId: ws.id, token: data }); toast(`Le enviamos la invitación a ${sentTo}.`); }
    catch { toast('La invitación está lista, pero el correo no salió. Copia el enlace y envíaselo.'); }
  });
  const copy = (text: string) => { void navigator.clipboard.writeText(text).then(() => toast('Enlace copiado. Envíaselo a la persona invitada.')); };

  return (
    <>
      <Card icon="connect" title="Personas" text={`${used} de ${ws.seats} asientos en uso, contando invitaciones pendientes.`}>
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
                  }}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_NAMES[r]}</option>)}</select>
                : <small>{ROLE_NAMES[p.role]}</small>}
              {admin && p.role !== 'owner'
                ? <button type="button" className="hbtn ghost sm" onClick={guard(async () => {
                    if (!await askConfirm({ title: `¿Quitar a ${p.name || p.email}?`, text: 'Deja de ver los proyectos y diagramas del equipo. Su asiento queda libre.', confirm: 'Quitar del equipo' })) return;
                    const { error } = await supabase!.from('workspace_members').delete().eq('workspace_id', ws.id).eq('user_id', p.user_id);
                    if (error) throw error; await load();
                  })}>Quitar</button>
                : p.user_id === s.user?.id && p.role !== 'owner'
                  ? <button type="button" className="hbtn ghost sm" onClick={guard(async () => {
                      if (!await askConfirm({ title: '¿Salir de este equipo?', text: 'Dejas de ver sus proyectos y diagramas. Para volver necesitas otra invitación.', confirm: 'Salir del equipo' })) return;
                      const { error } = await supabase!.from('workspace_members').delete().eq('workspace_id', ws.id).eq('user_id', p.user_id);
                      if (error) throw error; await s.reload();
                    })}>Salir</button>
                  : <span />}
            </div>
          ))}
          {invites.map((i) => (
            <div key={i.id} className="cperson ghost">
              <span className="dot" />
              <span><b>{i.email}</b><small>Invitación pendiente como {ROLE_NAMES[i.role].toLowerCase()}</small></span>
              <button type="button" className="hbtn ghost sm" onClick={() => copy(inviteLink(i.token))}>Copiar enlace</button>
              <button type="button" className="hbtn ghost sm" onClick={guard(async () => { const { error } = await supabase!.from('invitations').delete().eq('id', i.id); if (error) throw error; await load(); })}>Cancelar</button>
            </div>
          ))}
        </div>
      </Card>
      {admin && (ws.plan !== 'team'
        ? (
          <Card icon="plus" title="Invitar personas" text="Activa el plan Team para invitar a tu equipo.">
            <Row title="Plan Team" text="$12 USD por persona al mes, desde 2."><button type="button" className="hbtn" onClick={guard(() => startCheckout('team', ws.id, ws.seats))}>Activar Team</button></Row>
          </Card>
        ) : (
          <Card icon="plus" title="Invitar" text="Se crea un enlace para la persona; vence en 14 días." note={used >= ws.seats ? 'No hay asientos libres: agrega asientos para invitar a más personas.' : undefined}>
            <form className="sform" onSubmit={(e) => { e.preventDefault(); invite(); }}>
              <Grid>
                <Field label="Correo"><input className="hinput" type="email" required placeholder="correo@equipo.com" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
                <Field label="Rol"><select className="hinput" value={role} onChange={(e) => setRole(e.target.value as Role)}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_NAMES[r]}</option>)}</select></Field>
              </Grid>
              <div className="sfoot"><button type="submit" className="hbtn" disabled={used >= ws.seats}>Crear invitación</button></div>
            </form>
            {link && <div className="ccode"><span>{link}</span><button type="button" className="hbtn ghost sm" onClick={() => copy(link)}>Copiar</button></div>}
            <Grid>
              <Field label="Asientos" help={`Mínimo 2 y no menos que las personas del equipo (${people.length}). Se cobra prorrateado.`}>
                <span className="row">
                  <input className="hinput" type="number" min={Math.max(2, people.length)} max={500} value={seats} onChange={(e) => setSeats(Number(e.target.value))} style={{ width: 96 }} aria-label="Asientos" />
                  <button type="button" className="hbtn ghost" disabled={seats === ws.seats} onClick={guard(async () => { await api('/billing/seats', { workspaceId: ws.id, seats }); await s.reload(); toast(`El equipo ahora tiene ${seats} asientos.`); })}>Cambiar asientos</button>
                </span>
              </Field>
            </Grid>
          </Card>
        )
      )}
    </>
  );
}

// ---------------------------------------------------------------- datos y API

/** Lo que se guardó en este navegador antes de tener cuenta, a la nube. */
export function UploadLocalCard() {
  const ws = useWorkspace();
  const n = ws.localCount();
  const [busy, setBusy] = useState(false);
  if (!n) return null;
  return (
    <Card icon="upload" title="De este navegador" text="Lo que guardaste aquí antes de tener cuenta.">
      <Row title={`${n} ${n === 1 ? 'diagrama guardado' : 'diagramas guardados'} sin cuenta`} text={`Súbelos a este espacio. En Gratis caben hasta ${FREE_LIMIT}; los demás se quedan aquí.`}>
        <button type="button" className="hbtn" disabled={busy} onClick={guard(async () => {
          setBusy(true);
          try {
            const r = await ws.uploadLocal();
            toast(r.skipped ? `Subiste ${r.uploaded}; ${r.skipped} no ${r.skipped === 1 ? 'cupo' : 'cupieron'} en el plan Gratis. Con Pro subes el resto.` : `Subiste ${r.uploaded} ${r.uploaded === 1 ? 'diagrama' : 'diagramas'}.`);
          } finally { setBusy(false); }
        })}>{busy ? 'Subiendo…' : 'Subir a la nube'}</button>
      </Row>
    </Card>
  );
}

interface Key { id: string; name: string; prefix: string; last_used_at: string | null; created_at: string }

/** Llaves para el MCP y la API: se crean en el servidor y la llave completa se ve una sola vez. */
export function ApiTab({ ws }: { ws: CloudWorkspace }) {
  const [keys, setKeys] = useState<Key[]>([]), [name, setName] = useState(''), [fresh, setFresh] = useState('');
  const load = async () => {
    const { data } = await supabase!.from('api_keys').select('id,name,prefix,last_used_at,created_at').eq('workspace_id', ws.id).is('revoked_at', null).order('created_at', { ascending: false });
    setKeys((data ?? []) as Key[]);
  };
  useEffect(() => { void load(); setFresh(''); }, [ws.id]);
  return (
    <Card icon="code" title="Llaves de API" text={`Claude (por MCP) y tus scripts leen los diagramas de ${ws.kind === 'personal' ? 'tu espacio Personal' : ws.name} con una llave.`}
      aside={<span className="sstamp">Pronto</span>} note="La llave completa se muestra una sola vez. Guárdala donde guardas tus secretos.">
      <form className="sform" onSubmit={(e) => { e.preventDefault(); guard(async () => { const r = await api<{ key: string }>('/keys', { workspaceId: ws.id, name }); setFresh(r.key); setName(''); await load(); })(); }}>
        <Grid>
          <Field label="Nombre de la llave" help="Para reconocerla después, como “Claude en mi laptop”.">
            <input className="hinput" required value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <div className="sfield end"><span className="row"><button type="submit" className="hbtn">Crear llave</button></span></div>
        </Grid>
      </form>
      {fresh && <div className="ccode"><span>{fresh}</span><button type="button" className="hbtn ghost sm" onClick={() => { void navigator.clipboard.writeText(fresh); toast('Llave copiada. No se vuelve a mostrar.'); }}>Copiar</button></div>}
      {keys.length
        ? keys.map((k) => (
          <Row key={k.id} lead={<span className="sbadge on">#</span>} title={k.name} text={<span className="smono">{k.prefix}… {k.last_used_at ? `usada el ${day(k.last_used_at)}` : 'sin usar todavía'}</span>}>
            <button type="button" className="hbtn ghost sm" onClick={guard(async () => { if (!await askConfirm({ title: `¿Revocar la llave “${k.name}”?`, text: 'Lo que la use deja de funcionar en ese momento. No se puede deshacer.', confirm: 'Revocar' })) return; const { error } = await supabase!.from('api_keys').update({ revoked_at: new Date().toISOString() }).eq('id', k.id); if (error) throw error; await load(); })}>Revocar</button>
          </Row>
        ))
        : <div className="sempty">Todavía no hay llaves.</div>}
    </Card>
  );
}
