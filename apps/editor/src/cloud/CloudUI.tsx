// Diálogos de la cuenta y avisos de la nube, comunes al hub y al editor:
// entrar o crear cuenta, nueva contraseña, planes, crear equipo, aceptar una invitación y el aviso flotante.
// <CloudLayer /> los monta una vez y escucha lo que piden el almacén (eventos euml:cloud) y la URL
// (?invite=, ?upgrade=, ?billing=).
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { authError, cloudEnabled, supabase } from './client';
import { isUnconfirmed, messageOf } from './errors';
import { api, lastSignIn, PLAN_NAMES, ROLE_NAMES, useSession, type Role } from './session';
import { useWorkspace, type CloudNotice } from '../hub/workspace';
import './cloud.css';
import { t } from '../i18n';

// ---------------------------------------------------------------- cómo se piden desde cualquier parte

type Open = { dialog: 'auth'; email?: string; note?: string } | { dialog: 'upgrade'; reason?: 'limit' | 'export' | 'docs' } | { dialog: 'team' };
const OPEN = 'euml:open';
const ask = (o: Open) => dispatchEvent(new CustomEvent<Open>(OPEN, { detail: o }));
export const openAuth = (note?: string) => ask({ dialog: 'auth', note });
export const openUpgrade = (reason?: 'limit' | 'export' | 'docs') => ask({ dialog: 'upgrade', reason });
export const openTeam = () => ask({ dialog: 'team' });
export const toast = (text: string) => dispatchEvent(new CustomEvent('euml:toast', { detail: text }));

/** Confirmación con el diseño de eUML (nunca el confirm del navegador). Resuelve true si se acepta. */
export interface ConfirmOptions { title: string; text?: string; confirm?: string; cancel?: string; danger?: boolean }
type ConfirmAsk = ConfirmOptions & { resolve: (ok: boolean) => void };
export const askConfirm = (o: ConfirmOptions) => new Promise<boolean>((resolve) => dispatchEvent(new CustomEvent<ConfirmAsk>('euml:confirm', { detail: { ...o, resolve } })));

/** Anfitrión de las confirmaciones: lo monta CloudLayer (también sin nube) y atiende askConfirm. */
function ConfirmHost() {
  const [ask, setAsk] = useState<ConfirmAsk | null>(null);
  useEffect(() => {
    const on = (e: Event) => setAsk((e as CustomEvent<ConfirmAsk>).detail);
    addEventListener('euml:confirm', on);
    return () => removeEventListener('euml:confirm', on);
  }, []);
  if (!ask) return null;
  const done = (ok: boolean) => { ask.resolve(ok); setAsk(null); };
  return (
    <Dialog onClose={() => done(false)} label={ask.title}>
      <span className="kick">{t('Confirmar')}</span>
      <h2>{ask.title}</h2>
      {ask.text && <p>{ask.text}</p>}
      <div className="crow cconfirm">
        <button type="button" className="cbtn ghost" autoFocus onClick={() => done(false)}>{ask.cancel ?? t('Cancelar')}</button>
        <button type="button" className={ask.danger ? 'cbtn danger' : 'cbtn'} onClick={() => done(true)}>{ask.confirm ?? t('Continuar')}</button>
      </div>
    </Dialog>
  );
}

// Lo que se quería hacer antes de iniciar sesión (pagar Pro, crear equipo, aceptar invitación) se retoma al volver.
// Va en localStorage y no en sessionStorage: el enlace para confirmar el correo se abre en otra pestaña. Caduca en una hora.
type Intent = { kind: 'pro' } | { kind: 'team'; name?: string; seats?: number } | { kind: 'invite'; token: string } | { kind: 'save' };
const INTENT = 'euml.intent';
const INTENT_TTL = 60 * 60 * 1000;
const remember = (i: Intent) => { try { localStorage.setItem(INTENT, JSON.stringify({ ...i, at: Date.now() })); } catch { /* nada */ } };
const peek = (): Intent | null => {
  try {
    const v = JSON.parse(localStorage.getItem(INTENT) ?? 'null') as (Intent & { at?: number }) | null;
    return v && Date.now() - (v.at ?? 0) < INTENT_TTL ? v : null;
  } catch { return null; }
};
const recall = (): Intent | null => { const i = peek(); try { localStorage.removeItem(INTENT); } catch { /* nada */ } return i; };

/** Sin cuenta, en el editor: entrar (o crear cuenta) para guardar lo que se dibujó; al volver se sube a la cuenta. */
export function signInToSave() {
  remember({ kind: 'save' });
  openAuth(t('Entra o crea tu cuenta para guardar tu diagrama y verlo en tus proyectos.'));
}

/** Abre Checkout de Stripe para el plan. Sin sesión, primero pide entrar. */
export async function startCheckout(plan: 'pro' | 'team', workspaceId?: string, seats?: number) {
  const s = useSession.getState();
  if (!s.user) { remember({ kind: plan }); openAuth(plan === 'pro' ? t('Entra para activar Pro Personal.') : t('Entra para crear tu equipo.')); return; }
  const ws = workspaceId ?? s.workspaces.find((w) => w.kind === 'personal')?.id;
  const { url } = await api<{ url: string }>('/billing/checkout', { workspaceId: ws, plan, seats });
  location.href = url;
}
export async function openPortal(workspaceId: string) {
  const { url } = await api<{ url: string }>('/billing/portal', { workspaceId });
  location.href = url;
}

/** La URL con que se abrió la página, leída una vez al cargar: los diálogos que pide se abren desde el primer pintado
 *  (si se abrieran en un efecto, el editor alcanzaría a verse un instante antes). */
const BOOT = new URLSearchParams(location.search);
const bootUpgrade = () => { const u = BOOT.get('upgrade'); return u === 'pro' || u === 'team' ? u : null; };

/** Lo que pasó al subir lo hecho sin cuenta, dicho tal cual (nunca "listo" si no subió nada). */
const savedNote = ({ uploaded, updated, skipped }: { uploaded: number; updated: number; skipped: number }) => {
  const done = uploaded + updated;
  const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  if (skipped && !done) return t('No se guardó: el plan Gratis guarda hasta 3 diagramas en la nube. Con Pro no hay límite, o borra alguno y vuelve a intentarlo.');
  if (skipped) return t('Guardamos {0}; {1} en el plan Gratis (3 en la nube).', n(done, t('diagrama'), t('diagramas')), n(skipped, t('no cupo'), t('no cupieron')));
  if (!done) return t('No había cambios nuevos para guardar: lo que hiciste ya estaba en tu cuenta.');
  if (updated && !uploaded) return updated === 1 ? t('Listo: actualizamos tu diagrama en tu cuenta.') : t('Listo: actualizamos {0} diagramas en tu cuenta.', updated);
  return done === 1 ? t('Listo: tu diagrama quedó guardado en tu cuenta.') : t('Listo: guardamos {0} diagramas en tu cuenta.', done);
};

const dropParam = (...names: string[]) => {
  const u = new URL(location.href);
  for (const n of names) u.searchParams.delete(n);
  history.replaceState(null, '', u);
};

// ---------------------------------------------------------------- piezas

/** gate: pantalla completa sin cerrar (entrar al gestor). solid: el mismo fondo opaco pero se puede cerrar (llegar desde la landing). */
export function Dialog({ onClose, children, wide, label, gate, solid }: { onClose: () => void; children: ReactNode; wide?: boolean; label: string; gate?: boolean; solid?: boolean }) {
  useEffect(() => {
    if (gate) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className={gate || solid ? 'cdlg-back gate' : 'cdlg-back'} onPointerDown={(e) => { if (!gate && e.target === e.currentTarget) onClose(); }}>
      <div className={wide ? 'cdlg wide' : 'cdlg'} role="dialog" aria-modal="true" aria-label={label}>
        {!gate && <button type="button" className="x" aria-label={t('Cerrar')} onClick={onClose}>×</button>}
        {children}
      </div>
    </div>
  );
}

const GitHubMark = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" /></svg>
);
const GoogleMark = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.6 12.23c0-.68-.06-1.36-.18-2.02H12v3.83h5.39a4.6 4.6 0 0 1-2 3.02v2.5h3.23c1.9-1.75 2.98-4.32 2.98-7.33ZM12 22c2.7 0 4.96-.9 6.62-2.43l-3.23-2.5c-.9.6-2.04.96-3.39.96-2.6 0-4.81-1.76-5.6-4.12H3.07v2.58A10 10 0 0 0 12 22Zm-5.6-8.09a6 6 0 0 1 0-3.82V7.51H3.07a10 10 0 0 0 0 8.98l3.33-2.58ZM12 5.96c1.47 0 2.79.5 3.83 1.5l2.86-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.93 5.51l3.33 2.58C7.19 7.72 9.4 5.96 12 5.96Z" /></svg>
);

/** El gestor de proyectos sin sesión: la pantalla de entrar, con la marca y el enlace para probar el editor. */
export function SignInGate({ note }: { note?: string }) {
  useEffect(() => { document.title = t('Entrar | eUML'); }, []);
  return (
    <>
      <AuthDialog gate onClose={() => {}} note={note ?? t('Entra para ver tus proyectos y diagramas. Con cuenta se guardan en la nube y los abres desde cualquier computadora.')} />
      <CloudLayer gate />
    </>
  );
}

/** Sin cuenta, al salir del editor con cambios (o al pulsar Guardar): entrar para guardar, salir sin guardar o seguir. */
export function GuestSaveDialog({ onClose, onDiscard, onSave, share }: { onClose: () => void; onDiscard?: () => void; onSave?: () => void; share?: boolean }) {
  return (
    <Dialog onClose={onClose} label={share ? t('Compartir tu diagrama') : t('Guardar tu diagrama')}>
      <span className="kick">{t('Sin cuenta')}</span>
      <h2>{share ? t('Guárdalo para compartirlo') : t('Guarda tu diagrama')}</h2>
      <p>{share
        ? t('Para compartir un link corto, con vista previa y la opción de ver o editar, el diagrama tiene que estar en tu cuenta. Entra o crea una gratis y queda guardado.')
        : t('Lo que dibujaste todavía no está en ninguna cuenta. Entra o crea una gratis y queda guardado en tus diagramas, para abrirlo desde cualquier computadora.')}</p>
      <div className="cgrid" style={{ display: 'grid', gap: 8 }}>
        <button type="button" className="cbtn cfull" onClick={() => { onSave?.(); onClose(); signInToSave(); }}>{t('Entrar y guardar')}</button>
        {onDiscard && <button type="button" className="cbtn ghost cfull" onClick={onDiscard}>{t('Salir sin guardar')}</button>}
        <button type="button" className="clink" onClick={onClose}>{t('Seguir editando')}</button>
      </div>
    </Dialog>
  );
}

// ---------------------------------------------------------------- entrar o crear cuenta

function AuthDialog({ onClose, email: initial = '', note, gate, solid }: { onClose: () => void; email?: string; note?: string; gate?: boolean; solid?: boolean }) {
  const s = useSession();
  const [mode, setMode] = useState<'in' | 'up' | 'reset' | 'code'>('in');
  const [code, setCode] = useState('');
  const [email, setEmail] = useState(initial), [password, setPassword] = useState(''), [name, setName] = useState('');
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [ok, setOk] = useState('');
  const last = lastSignIn();
  const lastTag = <span className="clast">{t('Último uso')}</span>;
  useEffect(() => { if (s.user) onClose(); }, [s.user, onClose]);

  const run = (fn: () => Promise<unknown>) => async (e?: FormEvent) => {
    e?.preventDefault();
    setBusy(true); setErr(''); setOk('');
    try { await fn(); } catch (x) { setErr(messageOf(x)); } finally { setBusy(false); }
  };
  const submit = run(async () => {
    if (mode === 'code') { await s.verifySignupCode(email, code); return; }
    if (mode === 'reset') { await s.resetPassword(email); setOk(t('Te enviamos un enlace para crear una contraseña nueva.')); return; }
    if (mode === 'in') {
      try { await s.signInEmail(email, password); } catch (x) {
        if (!isUnconfirmed(x)) throw x;
        // Se registró y no confirmó: pasa a escribir el código y se le manda otro (si ya salió uno hace poco, se dice).
        setCode(''); setMode('code');
        await s.resendSignup(email);
        setOk(t('Falta confirmar tu correo. Te enviamos otro código a {0}.', email));
      }
      return;
    }
    if (password.length < 8) throw new Error(t('La contraseña debe tener al menos 8 caracteres.'));
    const r = await s.signUpEmail(email, password, name);
    // Ya tiene cuenta: pasa a entrar con el correo puesto (la contraseña que escribió puede no ser la suya).
    if (r === 'exists') { setMode('in'); setPassword(''); setOk(t('Ya tienes una cuenta con {0}. Entra con tu contraseña, o con Google o GitHub si así la creaste.', email)); return; }
    if (r === 'confirm-email') { setMode('code'); setOk(t('Te enviamos un correo a {0}. Abre el enlace o escribe aquí el código.', email)); }
  });

  return (
    <Dialog onClose={onClose} label={t('Iniciar sesión')} gate={gate} solid={solid}>
      <span className="kick">{t('Tu cuenta de eUML')}</span>
      <h2>{mode === 'up' ? t('Crea tu cuenta') : mode === 'reset' ? t('Recupera tu contraseña') : mode === 'code' ? t('Confirma tu correo') : t('Entra a eUML')}</h2>
      <p>{mode === 'code' ? t('Es el último paso. El código vence pronto; si no te llegó, revisa el spam o pide otro.') : note ?? t('Guarda tus diagramas en la nube y ábrelos desde cualquier computadora.')}</p>
      {mode !== 'reset' && mode !== 'code' && (
        <>
          <div className="crow">
            <button type="button" className="cbtn ghost cfull" disabled={busy} onClick={run(() => s.signInWith('github'))}><GitHubMark />{t('Continuar con GitHub')}{last === 'github' && lastTag}</button>
            <button type="button" className="cbtn ghost cfull" disabled={busy} onClick={run(() => s.signInWith('google'))}><GoogleMark />{t('Continuar con Google')}{last === 'google' && lastTag}</button>
          </div>
          <div className="csep">{t('o con tu correo')}</div>
          <div className="ctabs" role="group" aria-label={t('Entrar o crear cuenta')} style={{ '--i': mode === 'up' ? 1 : 0 } as CSSProperties}>
            <button type="button" aria-pressed={mode === 'in'} onClick={() => setMode('in')}>{t('Entrar')}</button>
            <button type="button" aria-pressed={mode === 'up'} onClick={() => setMode('up')}>{t('Crear cuenta')}</button>
          </div>
        </>
      )}
      <form className="cfield" style={{ gap: 10 }} onSubmit={submit}>
        {mode === 'code' && <label className="cfield"><span>{t('Código de confirmación')}</span><input required inputMode="numeric" autoComplete="one-time-code" maxLength={12} value={code} onChange={(e) => setCode(e.target.value)} placeholder="12345678" style={{ fontFamily: 'var(--mono)', letterSpacing: '.3em', fontSize: 18 }} /></label>}
        {mode === 'up' && <label className="cfield"><span>{t('Nombre')}</span><input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('Cómo te llamas')} /></label>}
        {mode !== 'code' && <label className="cfield"><span>{t('Correo')}</span><input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.com" /></label>}
        {mode !== 'reset' && mode !== 'code' && <label className="cfield"><span>{t('Contraseña')}</span><input type="password" required minLength={mode === 'up' ? 8 : undefined} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={mode === 'up' ? t('Al menos 8 caracteres') : ''} /></label>}
        {err && <div className="cmsg err" role="alert">{err}</div>}
        {ok && <div className="cmsg ok" role="status">{ok}</div>}
        <button type="submit" className="cbtn cfull" disabled={busy}>{busy ? t('Un momento…') : mode === 'up' ? t('Crear cuenta') : mode === 'reset' ? t('Enviar enlace') : mode === 'code' ? t('Confirmar cuenta') : t('Entrar')}{last === 'email' && mode === 'in' && lastTag}</button>
      </form>
      <div className="crow" style={{ justifyContent: 'space-between' }}>
        {mode === 'code'
          ? <button type="button" className="clink" disabled={busy} onClick={run(async () => { await s.resendSignup(email); setOk(t('Te enviamos otro código a {0}.', email)); })}>{t('Reenviar el código')}</button>
          : mode === 'reset'
          ? <button type="button" className="clink" onClick={() => setMode('in')}>{t('Volver a entrar')}</button>
          : <button type="button" className="clink" onClick={() => setMode('reset')}>{t('¿Olvidaste tu contraseña?')}</button>}
        {gate
          ? <a className="clink" href={location.pathname}>{t('Probar el editor sin cuenta')}</a>
          : <small style={{ color: 'var(--ink-3)' }}>{t('Sin cuenta también puedes dibujar.')}</small>}
      </div>
    </Dialog>
  );
}

function NewPasswordDialog() {
  const s = useSession();
  const [password, setPassword] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const save = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await s.updatePassword(password); toast(t('Listo, tu contraseña cambió.')); } catch (x) { setErr(messageOf(x)); } finally { setBusy(false); }
  };
  return (
    <Dialog onClose={() => useSession.setState({ recovery: false })} label={t('Contraseña nueva')}>
      <span className="kick">{t('Recuperar acceso')}</span>
      <h2>{t('Elige una contraseña nueva')}</h2>
      <form className="cfield" style={{ gap: 10 }} onSubmit={save}>
        <label className="cfield"><span>{t('Contraseña nueva')}</span><input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {err && <div className="cmsg err" role="alert">{err}</div>}
        <button type="submit" className="cbtn cfull" disabled={busy}>{t('Guardar contraseña')}</button>
      </form>
    </Dialog>
  );
}

// ---------------------------------------------------------------- verificación en dos pasos al entrar

/** Con la app autenticadora activa, después de la contraseña (o de GitHub, Google) se pide su código. No se cierra:
 *  sin el segundo paso la base no entrega nada. */
function MfaGate() {
  const s = useSession();
  const { totp, email } = s.mfaMethods;
  const [via, setVia] = useState<'app' | 'email'>(totp ? 'app' : 'email');
  const [code, setCode] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [ok, setOk] = useState('');
  const sent = useRef(false);
  // Por correo, el código se pide solo al llegar (una vez; "Reenviar" pide otro).
  const send = async () => {
    setErr(''); setOk('');
    try {
      const r = await api<{ sent: boolean; email?: string; done?: boolean }>('/mfa/email/send', { purpose: 'signin' });
      if (r.done) { useSession.setState({ needsMfa: false }); await s.reload(); return; }
      setOk(t('Te enviamos un código a {0}.', r.email ?? s.user?.email ?? t('tu correo')));
    } catch (x) { setErr(messageOf(x)); }
  };
  useEffect(() => { if (via === 'email' && !sent.current) { sent.current = true; void send(); } }, [via]);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await (via === 'app' ? s.verifyMfa(code) : s.verifyEmailMfa(code)); } catch (x) { setErr(messageOf(x)); setCode(''); } finally { setBusy(false); }
  };
  const swap = () => { setVia(via === 'app' ? 'email' : 'app'); setCode(''); setErr(''); setOk(''); };
  return (
    <Dialog onClose={() => {}} label={t('Verificación en dos pasos')} gate>
      <span className="kick">{t('Verificación en dos pasos')}</span>
      <h2>{via === 'app' ? t('Escribe el código de tu app') : t('Revisa tu correo')}</h2>
      <p>{via === 'app'
        ? t('Abre tu app autenticadora y escribe el código de 6 dígitos que muestra para eUML{0}.', s.user?.email ? ` (${s.user.email})` : '')
        : t('Escribe el código de 6 dígitos que te enviamos para terminar de entrar. Vence en 10 minutos.')}</p>
      {ok && <div className="cmsg ok" role="status">{ok}</div>}
      <form className="cfield" style={{ gap: 10 }} onSubmit={submit}>
        <label className="cfield"><span>{t('Código')}</span>
          <input autoFocus required inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={code} onChange={(e) => setCode(e.target.value)} placeholder="123456" style={{ fontFamily: 'var(--mono)', letterSpacing: '.3em', fontSize: 18 }} /></label>
        {err && <div className="cmsg err" role="alert">{err}</div>}
        <button type="submit" className="cbtn cfull" disabled={busy || code.replace(/\D/g, '').length < 6}>{busy ? t('Verificando…') : t('Verificar y entrar')}</button>
      </form>
      {(via === 'email' || (totp && email)) && (
        <div className="crow" style={{ justifyContent: 'space-between' }}>
          {via === 'email' ? <button type="button" className="clink" onClick={() => void send()}>{t('Reenviar el código')}</button> : <span />}
          {totp && email && <button type="button" className="clink" onClick={swap}>{via === 'app' ? t('Usar un código por correo') : t('Usar mi app autenticadora')}</button>}
        </div>
      )}
      <div className="crow" style={{ justifyContent: 'space-between' }}>
        <button type="button" className="clink" onClick={() => void s.signOut()}>{t('Entrar con otra cuenta')}</button>
        <a className="clink" href="mailto:support@euml.dev?subject=No%20puedo%20dar%20el%20segundo%20paso">{t('¿No te llega o perdiste tu teléfono?')}</a>
      </div>
    </Dialog>
  );
}

// ---------------------------------------------------------------- planes

const REASONS = {
  limit: t('El plan Gratis guarda hasta 3 diagramas en la nube. Tus archivos .euml no tienen límite.'),
  export: t('Exportar como PNG, SVG o PDF es de Pro Personal y Team. En Gratis exportas el archivo .euml.'),
  docs: t('La documentación generada es de Pro Personal y Team.'),
};

function UpgradeDialog({ onClose, reason, solid }: { onClose: () => void; reason?: keyof typeof REASONS; solid?: boolean }) {
  const s = useSession();
  const cur = s.current();
  const [busy, setBusy] = useState(''), [err, setErr] = useState('');
  const go = (plan: 'pro' | 'team') => async () => {
    if (plan === 'team') { onClose(); openTeam(); return; }
    setBusy(plan); setErr('');
    try { await startCheckout('pro'); } catch (x) { setErr(messageOf(x)); setBusy(''); }
  };
  const personalPaid = s.workspaces.find((w) => w.kind === 'personal')?.plan === 'pro';
  return (
    <Dialog onClose={onClose} wide label={t('Planes')} solid={solid}>
      <span className="kick">{cur ? t('Plan actual: {0}', PLAN_NAMES[cur.plan]) : t('Sin cuenta')}</span>
      <h2>{t('Más espacio para tus planos')}</h2>
      <p>{reason ? REASONS[reason] : t('Cada plan hereda todo lo del anterior. Pagas mes a mes y cancelas cuando quieras.')}</p>
      <div className="cplans">
        <div className="cplan"><small>«plan»</small><b>{t('Gratis')}</b><span className="price">$0</span>
          <ul><li>{t('Editor completo')}</li><li>{t('3 diagramas en la nube')}</li><li>{t('Exportar .euml')}</li></ul></div>
        <div className="cplan rec"><small>«plan»</small><b>{t('Pro Personal')}</b><span className="price">$8<em>{t('USD al mes')}</em></span>
          <ul><li>{t('Diagramas ilimitados')}</li><li>{t('PNG, SVG y PDF')}</li><li>{t('Documentación generada')}</li></ul>
          <button type="button" className="cbtn cfull" disabled={!!busy || personalPaid} onClick={go('pro')}>{personalPaid ? t('Ya lo tienes') : busy === 'pro' ? t('Abriendo pago…') : t('Elegir Pro')}</button></div>
        <div className="cplan"><small>«plan»</small><b>{t('Team')}</b><span className="price">$12<em>{t('USD por persona')}</em></span>
          <ul><li>{t('Todo lo de Pro')}</li><li>{t('Espacios compartidos')}</li><li>{t('Invitaciones y roles')}</li></ul>
          <button type="button" className="cbtn ghost cfull" disabled={!!busy} onClick={go('team')}>{t('Crear un equipo')}</button></div>
      </div>
      {err && <div className="cmsg err" role="alert">{err}</div>}
      <small style={{ color: 'var(--ink-3)' }}>{t('Precios en dólares estadounidenses. El cobro lo procesa Stripe.')}</small>
    </Dialog>
  );
}

function TeamDialog({ onClose, solid }: { onClose: () => void; solid?: boolean }) {
  const s = useSession();
  // De vuelta de entrar, el nombre y los asientos que ya se habían escrito.
  const [draft] = useState(() => { const i = peek(); return i?.kind === 'team' ? i : null; });
  const [name, setName] = useState(draft?.name ?? ''), [seats, setSeats] = useState(draft?.seats ?? 2), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  // El equipo que ya se creó aquí: si falla abrir el pago, al reintentar se usa ese y no se crea otro.
  const made = useRef<{ id: string; name: string } | null>(null);
  const create = async (e: FormEvent) => {
    e.preventDefault();
    // Sin onClose: cerrar a mano olvida lo pendiente, y aquí el diálogo de entrar toma el lugar de este.
    if (!s.user) { remember({ kind: 'team', name, seats }); openAuth(t('Entra para crear tu equipo.')); return; }
    setBusy(true); setErr('');
    try {
      if (!made.current) made.current = { id: await s.createTeam(name), name };
      else if (made.current.name !== name) {
        const { error } = await supabase!.from('workspaces').update({ name: name.trim() }).eq('id', made.current.id);
        if (error) throw error;
        made.current.name = name;
      }
      await startCheckout('team', made.current.id, seats);
    } catch (x) { setErr(messageOf(x)); setBusy(false); }
  };
  return (
    <Dialog onClose={onClose} label={t('Crear un equipo')} solid={solid}>
      <span className="kick">{t('Plan Team')}</span>
      <h2>{t('Crea un equipo')}</h2>
      <p>{t('Un espacio compartido con sus propios proyectos. Pagas por persona, desde 2, y cambias los asientos cuando quieras.')}</p>
      <form className="cfield" style={{ gap: 10 }} onSubmit={create}>
        <label className="cfield"><span>{t('Nombre del equipo')}</span><input required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder={t('Plataforma Acme')} /></label>
        <label className="cfield"><span>{t('Personas (asientos)')}</span><input type="number" min={2} max={500} value={seats} onChange={(e) => setSeats(Math.max(2, Number(e.target.value) || 2))} /></label>
        <div className="cmsg ok">{seats} {t('× $12 USD =')} <b>${seats * 12} {t('USD al mes')}</b></div>
        {err && <div className="cmsg err" role="alert">{err}</div>}
        <button type="submit" className="cbtn cfull" disabled={busy || !name.trim()}>{busy ? t('Abriendo pago…') : t('Crear equipo y continuar al pago')}</button>
      </form>
    </Dialog>
  );
}

// ---------------------------------------------------------------- invitación

function InviteDialog({ token, onClose }: { token: string; onClose: () => void }) {
  const s = useSession();
  const [info, setInfo] = useState<{ workspace_name: string; invited_by_name: string | null; email: string; role: Role; expired: boolean } | null | 'missing'>(null);
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  useEffect(() => {
    void supabase!.rpc('invitation_preview', { invite_token: token }).then(({ data }) => setInfo((data as never[])?.[0] ?? 'missing'));
  }, [token]);
  const accept = async () => {
    setBusy(true); setErr('');
    try {
      const { data, error } = await supabase!.rpc('accept_invitation', { invite_token: token });
      if (error) throw error;
      await s.reload();
      await s.switchTo(data as string);
      toast(t('Ya eres parte de {0}.', typeof info === 'object' && info ? info.workspace_name : t('el equipo')));
      onClose();
    } catch (x) { setErr(messageOf(x)); setBusy(false); }
  };
  const close = () => { dropParam('invite'); onClose(); };
  return (
    <Dialog onClose={close} label={t('Invitación')}>
      <span className="kick">{t('Invitación a un equipo')}</span>
      {info === null ? <p>{t('Buscando la invitación…')}</p>
        : info === 'missing' ? <><h2>{t('Esa invitación no existe')}</h2><p>{t('Revisa el enlace o pide uno nuevo a quien te invitó.')}</p></>
        : info.expired ? <><h2>{t('La invitación ya no es válida')}</h2><p>{t('Se usó o venció. Pide una nueva a')} {info.invited_by_name ?? t('quien te invitó')}.</p></>
        : (
          <>
            <h2>{info.workspace_name}</h2>
            <p>{info.invited_by_name ?? t('Alguien')} {t('te invitó como')} <b>{ROLE_NAMES[info.role].toLowerCase()}</b>{t('. La invitación es para')} <b>{info.email}</b>.</p>
            {err && <div className="cmsg err" role="alert">{err}</div>}
            {s.user
              ? <button type="button" className="cbtn cfull" disabled={busy} onClick={accept}>{busy ? t('Entrando…') : t('Aceptar y entrar al equipo')}</button>
              : <button type="button" className="cbtn cfull" onClick={() => { remember({ kind: 'invite', token }); openAuth(t('Entra o crea tu cuenta con {0} para unirte.', info.email)); }}>{t('Entrar para aceptar')}</button>}
          </>
        )}
    </Dialog>
  );
}

// ---------------------------------------------------------------- anfitrión

/** gate: debajo ya está la pantalla de entrar, así que los avisos no ofrecen abrirla otra vez. */
export function CloudLayer({ gate = false }: { gate?: boolean } = {}) {
  const s = useSession();
  // Lo que se abre de entrada: los planes desde la landing (?upgrade=) o lo que se pidió antes de entrar.
  const [open, setOpen] = useState<Open | null>(() => {
    if (!cloudEnabled) return null;
    const up = bootUpgrade(), intent = s.user && !s.needsMfa ? peek() : null;
    if (up === 'team' || intent?.kind === 'team') return { dialog: 'team' };
    if (up === 'pro' && !(s.user && intent?.kind === 'pro')) return { dialog: 'upgrade' };
    return null;
  });
  const [note, setNote] = useState<{ text: string; action?: [string, () => void] } | null>(() => {
    // Volvió de Google, GitHub o de un enlace de correo sin entrar: se dice, y lo pendiente (pagar, crear equipo) sigue guardado.
    if (!cloudEnabled || !authError) return null;
    const text = authError.denied ? t('No terminaste de entrar. Puedes intentarlo otra vez o usar otro método.') : t('No se pudo entrar: {0}', messageOf(authError));
    return { text, action: s.user || gate ? undefined : [t('Intentar de nuevo'), () => { setNote(null); openAuth(); }] };
  });
  const [invite, setInvite] = useState<string | null>(() => {
    const i = s.user && !s.needsMfa ? peek() : null;
    return new URLSearchParams(location.search).get('invite') ?? (i?.kind === 'invite' ? i.token : null);
  });
  // Desde la página de precios (?upgrade=) o de vuelta para pagar: los diálogos tapan el editor por completo.
  const [solid, setSolid] = useState(() => new URLSearchParams(location.search).has('upgrade') || ['pro', 'team'].includes(peek()?.kind ?? ''));
  const savedShown = useRef<string | null>(null);
  // Subiendo lo hecho sin cuenta: pantalla opaca hasta que lleva al gestor (sin dejar ver el editor en medio).
  const [saving, setSaving] = useState(false);
  // De vuelta de entrar para pagar Pro: la pantalla de "Abriendo el pago" va desde el primer pintado.
  const [paying, setPaying] = useState(() => !!s.user && !s.needsMfa && peek()?.kind === 'pro');

  useEffect(() => {
    const onOpen = (e: Event) => setOpen((e as CustomEvent<Open>).detail);
    const onToast = (e: Event) => setNote({ text: (e as CustomEvent<string>).detail });
    const onCloud = (e: Event) => {
      const n = (e as CustomEvent<CloudNotice>).detail;
      if (n.kind === 'limit') setOpen({ dialog: 'upgrade', reason: 'limit' });
      else if (n.kind === 'readonly') setNote({ text: t('Tienes acceso de lectura en este espacio: no puedes cambiar nada.') });
      else setNote({ text: t('No se pudo guardar en la nube: {0}', n.message) });
    };
    addEventListener(OPEN, onOpen); addEventListener('euml:toast', onToast); addEventListener('euml:cloud', onCloud);
    return () => { removeEventListener(OPEN, onOpen); removeEventListener('euml:toast', onToast); removeEventListener('euml:cloud', onCloud); };
  }, []);

  // Los avisos informativos se van solos; los que piden una decisión (tienen botón) esperan a que se cierren.
  useEffect(() => { if (!note || note.action) return; const t = setTimeout(() => setNote(null), 6000); return () => clearTimeout(t); }, [note]);

  // Lo que llega por la URL: la vuelta de Stripe y los enlaces de la página de precios.
  useEffect(() => {
    if (!s.ready || !cloudEnabled) return;
    const q = new URLSearchParams(location.search);
    const billing = q.get('billing'), upgrade = q.get('upgrade');
    if (billing) {
      const plan = q.get('plan'), ws = q.get('ws') ?? undefined, seats = Number(q.get('seats')) || undefined;
      dropParam('billing', 'plan', 'ws', 'seats');
      if (billing === 'success') {
        setNote({ text: t('Pago recibido. Activando tu plan…') });
        // El webhook de Stripe tarda unos segundos: se vuelve a leer hasta ver el plan nuevo.
        let tries = 0;
        const tick = async () => {
          await s.reload().catch(() => {});
          if (useSession.getState().current()?.plan !== 'free' || ++tries > 8) { setNote({ text: t('Listo: tu plan es {0}.', PLAN_NAMES[useSession.getState().current()?.plan ?? 'free']) }); return; }
          setTimeout(tick, 2000);
        };
        void tick();
      } else if (billing === 'cancel') {
        // Se retoma el mismo pago (el mismo equipo y asientos), sin volver a llenar nada.
        const text = t('No terminaste el pago y no se te cobró nada.');
        const again = plan === 'pro' || plan === 'team' ? () => {
          setNote({ text: t('Abriendo pago…') });
          void startCheckout(plan, ws, seats).catch((x) => setNote({ text: messageOf(x) }));
        } : null;
        setNote({ text, action: again ? [t('Retomar el pago'), again] : undefined });
      }
    }
    // El diálogo ya se abrió desde el primer pintado (estado inicial); aquí solo se limpia la URL.
    if (upgrade === 'pro' || upgrade === 'team') dropParam('upgrade');
  }, [s.ready]);

  // Al entrar con diagramas guardados sin cuenta en este navegador, se ofrece subirlos (una vez por sesión del navegador).
  useEffect(() => {
    const u = s.user, ws = s.current();
    if (!u || !ws) return;
    // Si entró para guardar desde el editor, se sube solo (sin preguntar); aquí solo se avisa del resultado.
    // El resultado de guardar lo hecho sin cuenta se muestra una vez (y gana a la oferta de subir de abajo).
    try { const saved = sessionStorage.getItem('euml.saved-note'); if (saved) { sessionStorage.removeItem('euml.saved-note'); savedShown.current = saved; } } catch { /* nada */ }
    if (savedShown.current) { setNote({ text: savedShown.current }); return; }
    // De vuelta de Stripe el aviso del pago va primero; la oferta de subir sale en la siguiente visita.
    if (peek()?.kind === 'save' || BOOT.has('billing')) return;
    const n = useWorkspace.getState().localCount(), key = `euml.offered-upload.${u.id}`;
    try { if (!n || sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1'); } catch { return; }
    setNote({
      text: t('Tienes {0} {1} en este navegador sin cuenta.', n, n === 1 ? t('diagrama guardado') : t('diagramas guardados')),
      action: [t('Subirlos a la nube'), () => {
        setNote({ text: t('Subiendo…') });
        void useWorkspace.getState().uploadLocal()
          .then((r) => setNote({ text: savedNote(r) }))
          .catch((x) => setNote({ text: messageOf(x) }));
      }],
    });
  }, [s.user?.id, s.currentId]);

  // Al entrar, se retoma lo que se había pedido antes, cuando ya está abierto un espacio (currentId): antes, la lista de
  // espacios llega sin que el espacio esté listo y subir lo hecho sin cuenta no vería lo que ya hay en la nube.
  useEffect(() => {
    if (!s.user || !s.currentId) return;
    const i = recall();
    if (!i) return;
    if (i.kind === 'save') {
      // Lo dibujado sin cuenta se sube al espacio y se va al gestor, donde ya aparece.
      setSaving(true);
      void useWorkspace.getState().uploadLocal()
        .then((r) => {
          try { sessionStorage.setItem('euml.saved-note', savedNote(r)); } catch { /* nada */ }
          location.href = `${import.meta.env.BASE_URL}?s=home`;
        })
        .catch((x) => { setSaving(false); setNote({ text: messageOf(x) }); });
    } else if (i.kind === 'pro') {
      setPaying(true);
      void startCheckout('pro').catch((x) => { setPaying(false); setSolid(false); setNote({ text: messageOf(x) }); });
    } else if (i.kind === 'team') setOpen({ dialog: 'team' });
    else setInvite(i.token);
  }, [s.user?.id, s.currentId]);

  if (!cloudEnabled) return <ConfirmHost />;
  // Lo que se pidió antes de entrar (pagar Pro, crear equipo) se muestra en el mismo render en que llega la sesión.
  // Si esperara al efecto de arriba (que corre cuando ya cargaron los espacios), el gestor se vería un momento.
  const pending = s.user && !s.needsMfa ? peek() : null;
  const showPaying = paying || pending?.kind === 'pro';
  const showSaving = saving || pending?.kind === 'save';
  const showTeam = open?.dialog === 'team' || (!open && pending?.kind === 'team');
  // Cerrar lleva al editor y los diálogos vuelven a ser transparentes. Si se cerró porque ya entró (el diálogo de entrar se
  // cierra solo), lo pendiente sigue con fondo sólido; si se cerró a mano sin entrar, se olvida lo que se iba a hacer.
  const close = () => {
    setOpen(null);
    const signedIn = !!useSession.getState().user, next = peek()?.kind;
    if (signedIn && (next === 'pro' || next === 'team')) return;
    if (!signedIn) recall();
    setSolid(false);
  };
  return (
    <>
      {open?.dialog === 'auth' && <AuthDialog onClose={close} email={open.email} note={open.note} solid={solid} />}
      {open?.dialog === 'upgrade' && <UpgradeDialog onClose={close} reason={open.reason} solid={solid} />}
      {showTeam && <TeamDialog onClose={close} solid={solid || pending?.kind === 'team'} />}
      {showSaving && (
        <Dialog onClose={() => {}} label={t('Guardando tu diagrama')} gate>
          <span className="kick">{t('Tu cuenta')}</span>
          <h2>{t('Guardando tu diagrama…')}</h2>
          <p>{t('Lo subimos a tu cuenta y te llevamos a tus diagramas.')}</p>
        </Dialog>
      )}
      {showPaying && (
        <Dialog onClose={() => {}} label={t('Abriendo el pago')} gate>
          <span className="kick">{t('Pro Personal')}</span>
          <h2>{t('Abriendo el pago…')}</h2>
          <p>{t('Te llevamos a Stripe para terminar la suscripción.')}</p>
        </Dialog>
      )}
      {invite && !open && <InviteDialog token={invite} onClose={() => { dropParam('invite'); setInvite(null); }} />}
      {s.recovery && <NewPasswordDialog />}
      {s.user && s.needsMfa && <MfaGate />}
      <ConfirmHost />
      {note && (
        <div className="ctoast" role="status">
          <span>{note.text}</span>
          {note.action && <button type="button" className="ctoast-b" onClick={note.action[1]}>{note.action[0]}</button>}
          <button type="button" className={note.action ? 'ctoast-b ghost' : 'ctoast-b'} aria-label={t('Cerrar aviso')} onClick={() => setNote(null)}>{note.action ? t('Ahora no') : t('Cerrar')}</button>
        </div>
      )}
    </>
  );
}
