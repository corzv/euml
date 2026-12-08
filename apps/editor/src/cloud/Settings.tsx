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
import { t, locale } from '../i18n';

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }) : '');
const guard = (fn: () => Promise<unknown>) => () => { void fn().catch((e) => toast(messageOf(e))); };
const ROLES: Role[] = ['admin', 'editor', 'commenter', 'viewer'];

/** Sin sesión: la invitación a entrar, en la pestaña de Perfil. */
export function SignInCard() {
  return (
    <Card icon="upload" title={t('Tus diagramas en la nube')} text={t('Entra con GitHub, Google o tu correo para abrirlos en cualquier computadora.')}>
      <Row title={t('Plan Gratis')} text={t('Guarda {0} diagramas en la nube; Pro Personal, sin límite. Lo de este navegador se sube al entrar.', FREE_LIMIT)}>
        <button type="button" className="hbtn" onClick={() => openAuth()}>{t('Iniciar sesión')}</button>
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
  const askCode = async () => { await api('/mfa/email/send', { purpose: 'confirm' }); toast(t('Te enviamos un código a {0}.', s.user?.email)); };
  const load = async () => { const { data } = await supabase!.auth.mfa.listFactors(); setFactors(data?.totp ?? []); };
  const mailStart = guard(async () => { await api('/mfa/email/send', { purpose: 'enable' }); setMailCode(''); toast(t('Te enviamos un código a {0}.', s.user?.email)); });
  const mailFinish = (e: FormEvent) => {
    e.preventDefault();
    guard(async () => {
      await api('/mfa/email/verify', { code: mailCode, purpose: 'enable' });
      await supabase!.auth.refreshSession();
      setMailCode(null); toast(t('Listo: al entrar te enviaremos un código a tu correo.'));
    })();
  };
  const mailOff = guard(async () => {
    if (!await askConfirm({ title: t('¿Quitar el código por correo?'), text: t('Al entrar ya no te enviaremos un código. Para confirmarlo te mandamos uno ahora a tu correo.'), confirm: t('Enviar código') })) return;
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
      toast(removing.kind === 'email' ? t('Quitaste el código por correo.') : lastTotp ? t('Quitaste tu app autenticadora.') : t('Quitaste esa app.'));
      setRemoving(null); setRemoveCode('');
    })();
  };
  useEffect(() => { void load(); }, [s.user?.id]);

  const start = guard(async () => {
    // Un intento sin terminar queda guardado sin verificar: se quita antes de empezar otro.
    const { data } = await supabase!.auth.mfa.listFactors();
    for (const f of data?.all ?? []) if (f.factor_type === 'totp' && f.status === 'unverified') await supabase!.auth.mfa.unenroll({ factorId: f.id });
    const n = (data?.totp.length ?? 0) + 1;
    const r = await supabase!.auth.mfa.enroll({ factorType: 'totp', issuer: 'eUML', friendlyName: n > 1 ? t('App autenticadora {0}', n) : t('App autenticadora') });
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
      toast(first ? t('Listo: al entrar te pediremos el código de tu app.') : t('Listo: agregaste otra app de respaldo.'));
    })();
  };
  const cancel = guard(async () => { if (enroll) await supabase!.auth.mfa.unenroll({ factorId: enroll.id }); setEnroll(null); });
  const remove = (f: Factor) => guard(async () => {
    const last = factors.length === 1;
    if (!await askConfirm({
      title: last ? t('¿Quitar tu app autenticadora?') : t('¿Quitar {0}?', f.friendly_name ?? t('esta app')),
      text: t('{0}Para confirmarlo te mandamos un código a tu correo.', last ? t('Entrar ya no pedirá el código de tu app. ') : ''), confirm: t('Enviar código'),
    })) return;
    await askCode(); setRemoving({ kind: 'totp', factor: f }); setRemoveCode('');
  });
  const copySecret = () => { if (enroll) void navigator.clipboard.writeText(enroll.secret).then(() => toast(t('Clave copiada.'))); };
  // Activo: palomita en tinta; apagado: el círculo punteado vacío.
  const badge = (on: boolean) => <span className={on ? 'sbadge on' : 'sbadge'} aria-hidden="true">{on && <Ic k="check" />}</span>;

  return (
    <Card icon="lock" title={t('Verificación en dos pasos')} text={t('Al entrar te pedimos también un código: de tu app autenticadora o por correo.')}
      note={t('Con los dos activos eliges cuál usar al entrar. Si te quedas sin acceso a ninguno, escribe a support@euml.dev.')}>
      {factors.map((f) => (
        <Row key={f.id} lead={badge(true)} title={f.friendly_name || t('App autenticadora')} text={t('Activa desde el {0}.', day(f.created_at))}>
          <button type="button" className="hbtn ghost sm" onClick={remove(f)}>{t('Quitar')}</button>
        </Row>
      ))}
      {!enroll && (
        <Row lead={factors.length ? undefined : badge(false)} title={factors.length ? t('Otra app de respaldo') : t('App autenticadora')}
          text={factors.length ? t('Un segundo teléfono o tu gestor de contraseñas.') : t('Google Authenticator, 1Password, Authy o la que uses. Apagada.')}>
          <button type="button" className={factors.length ? 'hbtn ghost sm' : 'hbtn sm'} onClick={start}>{factors.length ? t('Agregar') : t('Activar')}</button>
        </Row>
      )}
      {enroll && (
        <form className="smfa" onSubmit={finish}>
          <div className="smfa-qr"><img src={enroll.qr} alt={t('Código QR para tu app autenticadora')} width={168} height={168} /></div>
          <ol className="smfa-steps">
            <li><b>{t('Escanea el código')}</b><small>{t('Desde tu app autenticadora, agrega una cuenta con la cámara.')}</small></li>
            <li><b>{t('¿No puedes escanear?')}</b><small>{t('Escribe esta clave en la app:')}</small>
              <button type="button" className="smfa-secret" onClick={copySecret} title={t('Copiar')}>{enroll.secret.replace(/(.{4})/g, '$1 ').trim()}</button></li>
            <li><b>{t('Escribe el código que muestra')}</b>
              <span className="row">
                <input className="hinput smono-in" autoFocus required inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={code} onChange={(e) => setCode(e.target.value)} placeholder="123456" />
                <button type="submit" className="hbtn" disabled={code.replace(/\D/g, '').length < 6}>{t('Activar')}</button>
                <button type="button" className="hbtn ghost" onClick={cancel}>{t('Cancelar')}</button>
              </span></li>
          </ol>
        </form>
      )}
      <Row lead={badge(mailOn)} title={t('Código por correo')}
        text={mailOn ? t('Activo. Al entrar te enviamos un código a {0}.', s.user?.email) : t('Te enviamos un código a {0} cada vez que entras. Apagado.', s.user?.email ?? t('tu correo'))}>
        {mailOn ? <button type="button" className="hbtn ghost sm" onClick={mailOff}>{t('Quitar')}</button>
          : mailCode === null && <button type="button" className={factors.length ? 'hbtn ghost sm' : 'hbtn sm'} onClick={mailStart}>{t('Activar')}</button>}
      </Row>
      {removing && (
        <form className="sform" onSubmit={finishRemove}>
          <Grid>
            <Field label={removing.kind === 'email' ? t('Código para quitar el código por correo') : t('Código para quitar {0}', removing.factor.friendly_name || t('la app'))}
              help={<>{t('Lo enviamos a')} {s.user?.email}. <button type="button" className="slink" onClick={guard(askCode)}>{t('Enviar otro')}</button></>}>
              <input className="hinput smono-in" autoFocus required inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={removeCode} onChange={(e) => setRemoveCode(e.target.value)} placeholder="123456" />
            </Field>
            <div className="sfield end"><span className="row"><button type="submit" className="hbtn" disabled={removeCode.replace(/\D/g, '').length < 6}>{t('Quitar')}</button><button type="button" className="hbtn ghost" onClick={() => setRemoving(null)}>{t('Cancelar')}</button></span></div>
          </Grid>
        </form>
      )}
      {mailCode !== null && !mailOn && (
        <form className="sform" onSubmit={mailFinish}>
          <Grid>
            <Field label={t('Código del correo')} help={<>{t('Lo enviamos a')} {s.user?.email}. <button type="button" className="slink" onClick={mailStart}>{t('Enviar otro')}</button></>}>
              <input className="hinput smono-in" autoFocus required inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={mailCode} onChange={(e) => setMailCode(e.target.value)} placeholder="123456" />
            </Field>
            <div className="sfield end"><span className="row"><button type="submit" className="hbtn" disabled={mailCode.replace(/\D/g, '').length < 6}>{t('Activar')}</button><button type="button" className="hbtn ghost" onClick={() => setMailCode(null)}>{t('Cancelar')}</button></span></div>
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
    if (!await askConfirm({ title: t('¿Desconectar {0}?', name), text: t('Ya no podrás entrar con esa cuenta. Tu cuenta de eUML y tus diagramas no cambian.'), confirm: t('Desconectar') })) return;
    const { error } = await supabase!.auth.unlinkIdentity(i);
    if (error) throw error;
    await load(); toast(t('{0} ya no entra a esta cuenta.', name));
  });
  const sendCode = async () => {
    const { error } = await supabase!.auth.reauthenticate();
    if (error) throw error;
    setNonce(''); toast(t('Te enviamos un código a {0}.', s.user?.email ?? t('tu correo')));
  };
  const savePassword = (e: FormEvent) => {
    e.preventDefault();
    guard(async () => {
      if ((pass ?? '').length < 8) throw new Error(t('La contraseña debe tener al menos 8 caracteres.'));
      const had = !!of('email');
      // Primero el código al correo (aunque Supabase no lo exija por una entrada reciente): quien tenga la sesión abierta
      // no puede poner o cambiar la contraseña sin acceso al correo.
      if (nonce === null) { await sendCode(); return; }
      const { error } = await supabase!.auth.updateUser({ password: pass!, nonce: nonce.trim() });
      if (error) throw error;
      setPass(null); setNonce(null); await load();
      toast(had ? t('Listo: tu contraseña cambió.') : t('Listo: ya puedes entrar también con tu correo y contraseña.'));
    })();
  };
  // Logotipo de cada app en su mosaico; con una palomita en la esquina si ya está conectado.
  const brand = (mark: JSX.Element, on: boolean) => <span className={on ? 'sbrand on' : 'sbrand'}>{mark}{on && <i aria-label={t('Conectado')}><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 6.2 5.1 8.2 9 4" /></svg></i>}</span>;
  const provider = (key: 'github' | 'google', name: string) => {
    const i = of(key);
    return (
      <Row key={key} lead={brand(key === 'github' ? <GitHubMark /> : <GoogleColor />, !!i)} title={name}
        text={i ? t('Conectado{0}.{1}', mailOf(i) ? ` como ${mailOf(i)}` : '', i.last_sign_in_at ? t(' Último acceso el {0}.', day(i.last_sign_in_at)) : '') : t('Sin conectar. Sirve aunque tenga otro correo.')}>
        {i ? <button type="button" className="hbtn ghost sm" disabled={ids.length < 2} title={ids.length < 2 ? t('Es tu único método para entrar') : undefined} onClick={disconnect(i, name)}>{t('Desconectar')}</button>
          : <button type="button" className="hbtn ghost sm" onClick={connect(key)}>{t('Conectar')}</button>}
      </Row>
    );
  };
  const email = of('email');
  return (
    <>
      <Card icon="lock" title={t('Métodos para entrar')} text={t('Todos abren la misma cuenta, entres con el que entres.')}
        note={t('Para quitar un método necesitas al menos otro conectado.')}>
        {provider('github', 'GitHub')}
        {provider('google', 'Google')}
        <Row lead={brand(<MailMark />, !!email)} title={t('Correo y contraseña')}
          text={email ? t('Con {0}', mailOf(email) || s.user?.email) : t('Agrega una contraseña para entrar también con {0}.', s.user?.email ?? t('tu correo'))}>
          {pass === null && <button type="button" className="hbtn ghost sm" onClick={() => setPass('')}>{email ? t('Cambiar contraseña') : t('Agregar contraseña')}</button>}
        </Row>
        {pass !== null && (
          <form className="sform" onSubmit={savePassword}>
            <Grid>
              <Field label={t('Contraseña nueva')} help={nonce === null ? t('Al menos 8 caracteres. Te enviaremos un código a tu correo para confirmarla.') : t('Al menos 8 caracteres.')}>
                <input className="hinput" type="password" autoFocus autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} />
              </Field>
              {nonce !== null && (
                <Field label={t('Código del correo')} help={<>{t('Lo enviamos a')} {s.user?.email}. <button type="button" className="slink" onClick={guard(sendCode)}>{t('Enviar otro')}</button></>}>
                  <input className="hinput smono-in" required inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={nonce} onChange={(e) => setNonce(e.target.value)} placeholder="12345678" />
                </Field>
              )}
              <div className="sfield end"><span className="row"><button type="submit" className="hbtn">{nonce === null ? t('Enviar código') : t('Guardar')}</button><button type="button" className="hbtn ghost" onClick={() => { setPass(null); setNonce(null); }}>{t('Cancelar')}</button></span></div>
            </Grid>
          </form>
        )}
      </Card>
      <TwoStepCard />
      <Card icon="eye" title={t('Sesión')} text={t('Dónde está abierta tu cuenta.')}>
        <Row title={t('Este navegador')} text={s.user?.email}>
          <button type="button" className="hbtn ghost sm" onClick={guard(s.signOut)}>{t('Cerrar sesión')}</button>
        </Row>
        <Row title={t('Todos los dispositivos')} text={t('Cierra la sesión en todas las computadoras y navegadores donde entraste.')}>
          <button type="button" className="hbtn ghost sm" onClick={guard(async () => {
            if (!await askConfirm({ title: t('¿Cerrar sesión en todos lados?'), text: t('Se cierra en todas las computadoras y navegadores donde entraste, este incluido.'), confirm: t('Cerrar en todos') })) return;
            await useWorkspace.getState().pull().catch(() => {});
            const { error } = await supabase!.auth.signOut({ scope: 'global' });
            if (error) throw error;
          })}>{t('Cerrar en todos')}</button>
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
  const detail = ws.plan === 'free' ? t('Editor completo, 3 diagramas en la nube y exportar .euml.')
    : ws.granted ? (ws.grantUntil ? t('Plan otorgado por eUML hasta el {0}.', day(ws.grantUntil)) : t('Plan otorgado por eUML, sin fecha de fin.'))
    : ws.cancelAtPeriodEnd ? t('Se cancela el {0}; hasta entonces sigue activo.', day(ws.currentPeriodEnd))
    : status === 'past_due' ? t('No se pudo cobrar el último pago. Actualiza tu tarjeta en Facturación.')
    : ws.currentPeriodEnd ? t('Se renueva el {0}.', day(ws.currentPeriodEnd)) : t('Activo.');
  return (
    <>
      <Card icon="tag" title={t('Plan de {0}', ws.kind === 'personal' ? t('tu espacio Personal') : ws.name)} text={t('Cada espacio tiene su plan.')}
        note={!admin ? t('Solo quien administra el espacio puede cambiar el plan.') : undefined}>
        <div className="splan">
          <span><b>{PLAN_NAMES[ws.plan]}</b><small>{detail}</small></span>
          {ws.plan === 'free'
            ? <div className="cusage"><div className="bar"><i style={{ width: `${Math.min(100, (live / FREE_LIMIT) * 100)}%` }} /></div><small>{live} {t('de')} {FREE_LIMIT} {t('diagramas en la nube')}</small></div>
            : <small className="smono">{ws.plan === 'team' ? `${ws.seats} asientos` : t('Sin límite de diagramas')}</small>}
        </div>
        {admin && (
          <Row title={t('Facturación')} text={ws.hasBilling ? t('Tarjeta, facturas, asientos y cancelar, en el portal de Stripe.') : t('Todavía sin método de pago.')}>
            {ws.plan === 'free' && ws.kind === 'personal' && <button type="button" className="hbtn ghost" onClick={() => openUpgrade()}>{t('Ver planes')}</button>}
            {ws.plan === 'free' && ws.kind === 'personal' && <button type="button" className="hbtn" onClick={guard(() => startCheckout('pro', ws.id))}>{t('Mejorar a Pro por $8 USD al mes')}</button>}
            {ws.plan === 'free' && ws.kind === 'team' && <button type="button" className="hbtn" onClick={guard(() => startCheckout('team', ws.id, ws.seats))}>{t('Activar Team')}</button>}
            {ws.hasBilling && <button type="button" className="hbtn ghost" onClick={guard(() => openPortal(ws.id))}>{t('Abrir facturación')}</button>}
          </Row>
        )}
      </Card>
      {ws.kind === 'personal' && (
        <Card icon="connect" title={t('Equipos')} text={t('Espacios compartidos con sus propios proyectos, desde 2 personas a $12 USD por persona al mes.')}>
          <Row title={t('Crear un equipo')} text={t('Tu espacio Personal no cambia; el equipo es un espacio aparte que eliges arriba a la izquierda.')}>
            <button type="button" className="hbtn ghost" onClick={openTeam}>{t('Crear un equipo')}</button>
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
    try { await api('/invitations/email', { workspaceId: ws.id, token: data }); toast(t('Le enviamos la invitación a {0}.', sentTo)); }
    catch { toast(t('La invitación está lista, pero el correo no salió. Copia el enlace y envíaselo.')); }
  });
  const copy = (text: string) => { void navigator.clipboard.writeText(text).then(() => toast(t('Enlace copiado. Envíaselo a la persona invitada.'))); };

  return (
    <>
      <Card icon="connect" title={t('Personas')} text={t('{0} de {1} asientos en uso, contando invitaciones pendientes.', used, ws.seats)}>
        <div className="cpeople">
          {people.map((p) => (
            <div key={p.user_id} className="cperson">
              <img src={avatarUri(p.avatar_seed)} alt="" />
              <span><b>{p.name || p.email}</b><small>{p.email}</small></span>
              {admin && p.role !== 'owner' && p.user_id !== s.user?.id
                ? <select value={p.role} aria-label={t('Rol de {0}', p.name)} onChange={(e) => {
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
                    if (!await askConfirm({ title: t('¿Quitar a {0}?', p.name || p.email), text: t('Deja de ver los proyectos y diagramas del equipo. Su asiento queda libre.'), confirm: t('Quitar del equipo') })) return;
                    const { error } = await supabase!.from('workspace_members').delete().eq('workspace_id', ws.id).eq('user_id', p.user_id);
                    if (error) throw error; await load();
                  })}>{t('Quitar')}</button>
                : p.user_id === s.user?.id && p.role !== 'owner'
                  ? <button type="button" className="hbtn ghost sm" onClick={guard(async () => {
                      if (!await askConfirm({ title: t('¿Salir de este equipo?'), text: t('Dejas de ver sus proyectos y diagramas. Para volver necesitas otra invitación.'), confirm: t('Salir del equipo') })) return;
                      const { error } = await supabase!.from('workspace_members').delete().eq('workspace_id', ws.id).eq('user_id', p.user_id);
                      if (error) throw error; await s.reload();
                    })}>{t('Salir')}</button>
                  : <span />}
            </div>
          ))}
          {invites.map((i) => (
            <div key={i.id} className="cperson ghost">
              <span className="dot" />
              <span><b>{i.email}</b><small>{t('Invitación pendiente como')} {ROLE_NAMES[i.role].toLowerCase()}</small></span>
              <button type="button" className="hbtn ghost sm" onClick={() => copy(inviteLink(i.token))}>{t('Copiar enlace')}</button>
              <button type="button" className="hbtn ghost sm" onClick={guard(async () => { const { error } = await supabase!.from('invitations').delete().eq('id', i.id); if (error) throw error; await load(); })}>{t('Cancelar')}</button>
            </div>
          ))}
        </div>
      </Card>
      {admin && (ws.plan !== 'team'
        ? (
          <Card icon="plus" title={t('Invitar personas')} text={t('Activa el plan Team para invitar a tu equipo.')}>
            <Row title={t('Plan Team')} text={t('$12 USD por persona al mes, desde 2.')}><button type="button" className="hbtn" onClick={guard(() => startCheckout('team', ws.id, ws.seats))}>{t('Activar Team')}</button></Row>
          </Card>
        ) : (
          <Card icon="plus" title={t('Invitar')} text={t('Se crea un enlace para la persona; vence en 14 días.')} note={used >= ws.seats ? t('No hay asientos libres: agrega asientos para invitar a más personas.') : undefined}>
            <form className="sform" onSubmit={(e) => { e.preventDefault(); invite(); }}>
              <Grid>
                <Field label={t('Correo')}><input className="hinput" type="email" required placeholder="correo@equipo.com" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
                <Field label={t('Rol')}><select className="hinput" value={role} onChange={(e) => setRole(e.target.value as Role)}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_NAMES[r]}</option>)}</select></Field>
              </Grid>
              <div className="sfoot"><button type="submit" className="hbtn" disabled={used >= ws.seats}>{t('Crear invitación')}</button></div>
            </form>
            {link && <div className="ccode"><span>{link}</span><button type="button" className="hbtn ghost sm" onClick={() => copy(link)}>{t('Copiar')}</button></div>}
            <Grid>
              <Field label={t('Asientos')} help={t('Mínimo 2 y no menos que las personas del equipo ({0}). Se cobra prorrateado.', people.length)}>
                <span className="row">
                  <input className="hinput" type="number" min={Math.max(2, people.length)} max={500} value={seats} onChange={(e) => setSeats(Number(e.target.value))} style={{ width: 96 }} aria-label={t('Asientos')} />
                  <button type="button" className="hbtn ghost" disabled={seats === ws.seats} onClick={guard(async () => { await api('/billing/seats', { workspaceId: ws.id, seats }); await s.reload(); toast(t('El equipo ahora tiene {0} asientos.', seats)); })}>{t('Cambiar asientos')}</button>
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
    <Card icon="upload" title={t('De este navegador')} text={t('Lo que guardaste aquí antes de tener cuenta.')}>
      <Row title={t('{0} {1} sin cuenta', n, n === 1 ? t('diagrama guardado') : t('diagramas guardados'))} text={t('Súbelos a este espacio. En Gratis caben hasta {0}; los demás se quedan aquí.', FREE_LIMIT)}>
        <button type="button" className="hbtn" disabled={busy} onClick={guard(async () => {
          setBusy(true);
          try {
            const r = await ws.uploadLocal();
            toast(r.skipped ? t('Subiste {0}; {1} no {2} en el plan Gratis. Con Pro subes el resto.', r.uploaded, r.skipped, r.skipped === 1 ? t('cupo') : t('cupieron')) : t('Subiste {0} {1}.', r.uploaded, r.uploaded === 1 ? t('diagrama') : t('diagramas')));
          } finally { setBusy(false); }
        })}>{busy ? t('Subiendo…') : t('Subir a la nube')}</button>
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
    <Card icon="code" title={t('Llaves de API')} text={t('Claude (por MCP) y tus scripts leen los diagramas de {0} con una llave.', ws.kind === 'personal' ? t('tu espacio Personal') : ws.name)}
      aside={<span className="sstamp">{t('Pronto')}</span>} note={t('La llave completa se muestra una sola vez. Guárdala donde guardas tus secretos.')}>
      <form className="sform" onSubmit={(e) => { e.preventDefault(); guard(async () => { const r = await api<{ key: string }>('/keys', { workspaceId: ws.id, name }); setFresh(r.key); setName(''); await load(); })(); }}>
        <Grid>
          <Field label={t('Nombre de la llave')} help={t('Para reconocerla después, como “Claude en mi laptop”.')}>
            <input className="hinput" required value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <div className="sfield end"><span className="row"><button type="submit" className="hbtn">{t('Crear llave')}</button></span></div>
        </Grid>
      </form>
      {fresh && <div className="ccode"><span>{fresh}</span><button type="button" className="hbtn ghost sm" onClick={() => { void navigator.clipboard.writeText(fresh); toast(t('Llave copiada. No se vuelve a mostrar.')); }}>{t('Copiar')}</button></div>}
      {keys.length
        ? keys.map((k) => (
          <Row key={k.id} lead={<span className="sbadge on">#</span>} title={k.name} text={<span className="smono">{k.prefix}… {k.last_used_at ? t('usada el {0}', day(k.last_used_at)) : t('sin usar todavía')}</span>}>
            <button type="button" className="hbtn ghost sm" onClick={guard(async () => { if (!await askConfirm({ title: t('¿Revocar la llave “{0}”?', k.name), text: t('Lo que la use deja de funcionar en ese momento. No se puede deshacer.'), confirm: t('Revocar') })) return; const { error } = await supabase!.from('api_keys').update({ revoked_at: new Date().toISOString() }).eq('id', k.id); if (error) throw error; await load(); })}>{t('Revocar')}</button>
          </Row>
        ))
        : <div className="sempty">{t('Todavía no hay llaves.')}</div>}
    </Card>
  );
}
