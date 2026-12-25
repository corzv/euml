// Entrar al panel: misma cuenta que en el editor (GitHub, Google o correo) y el segundo paso que tenga la cuenta
// (app autenticadora o código por correo). Después, /api/admin/me decide si es administradora.
import { useEffect, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { api, ApiError, errorText, supabase } from './api';
import { Logo } from './Logo';

export interface Me { id: string; email: string; alertsOpen: number; admins: number }
type Stage = { k: 'loading' } | { k: 'signin' } | { k: 'mfa'; totp: boolean; email: boolean } | { k: 'denied'; msg: string } | { k: 'in'; me: Me };

function mfaOf(s: Session) {
  const totp = !!s.user.factors?.some((f) => f.status === 'verified');
  const email = s.user.app_metadata?.mfa_email === true;
  let aal = '';
  try { aal = JSON.parse(atob(s.access_token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/'))).aal ?? ''; } catch { /* nada */ }
  return { totp, email, pending: (totp || email) && aal !== 'aal2' };
}

/** Sale solo de este navegador y de este sitio: el editor (otra sesión de la misma cuenta) sigue abierto. */
export const signOutHere = () => supabase.auth.signOut({ scope: 'local' });

export function useAuth() {
  const [stage, setStage] = useState<Stage>({ k: 'loading' });
  // La sesión guardada ya no existe en Supabase: se olvida y se vuelve a pedir entrar.
  const forget = async () => { await signOutHere().catch(() => {}); setStage({ k: 'signin' }); };
  const check = async () => {
    const { data } = await supabase.auth.getSession();
    const s = data.session;
    if (!s) return setStage({ k: 'signin' });
    const m = mfaOf(s);
    if (m.pending) {
      // Con código por correo, solo la API sabe si esta sesión ya lo dio.
      let stale = false;
      const done = m.email ? await api<{ done: boolean }>('/mfa/status').then((r) => r.done).catch((e) => { stale = e instanceof ApiError && e.code === 'not_signed_in'; return false; }) : false;
      if (stale) return forget();
      if (!done) return setStage({ k: 'mfa', totp: m.totp, email: m.email });
    }
    try { setStage({ k: 'in', me: await api<Me>('/admin/me') }); } catch (e) {
      if (e instanceof ApiError && e.code === 'not_signed_in') return forget();
      setStage({ k: 'denied', msg: errorText(e) });
    }
  };
  useEffect(() => {
    void check();
    const { data } = supabase.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') setTimeout(() => void check(), 0); });
    return () => data.subscription.unsubscribe();
  }, []);
  return { stage, recheck: check };
}

export function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const oauth = (provider: 'github' | 'google') => supabase.auth.signInWithOAuth({ provider, options: { redirectTo: `${location.origin}/` } });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setErr(error.message === 'Invalid login credentials' ? 'Correo o contraseña incorrectos.' : error.message);
    setBusy(false);
  };
  return (
    <Gate title="Panel de administración" text="Entra con tu cuenta de eUML.">
      <div className="oauth">
        <button type="button" className="btn ghost" onClick={() => void oauth('github')}>Entrar con GitHub</button>
        <button type="button" className="btn ghost" onClick={() => void oauth('google')}>Entrar con Google</button>
      </div>
      <div className="or"><span>o con correo</span></div>
      <form onSubmit={submit} className="form">
        <label>Correo<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label>Contraseña<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        {err && <p className="ferr">{err}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Entrando' : 'Entrar'}</button>
      </form>
    </Gate>
  );
}

export function MfaStep({ totp, email, done }: { totp: boolean; email: boolean; done: () => void }) {
  const [mode, setMode] = useState<'totp' | 'email'>(totp ? 'totp' : 'email');
  const [code, setCode] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setErr(null);
    try { await api('/mfa/email/send', { purpose: 'signin' }); setSent(true); } catch (e) { setErr(errorText(e)); }
  };
  useEffect(() => { if (mode === 'email' && !sent) void send(); }, [mode]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      if (mode === 'totp') {
        const { data } = await supabase.auth.mfa.listFactors();
        const f = data?.totp.find((x) => x.status === 'verified');
        if (!f) throw new Error('No hay app autenticadora.');
        const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: f.id, code: code.trim() });
        if (error) throw new Error('El código no es correcto.');
      } else {
        await api('/mfa/email/verify', { code: code.trim(), purpose: 'signin' });
      }
      done();
    } catch (e) { setErr(errorText(e)); }
    setBusy(false);
  };
  return (
    <Gate title="Segundo paso" text={mode === 'totp' ? 'Escribe el código de tu app autenticadora.' : 'Te enviamos un código de 6 dígitos a tu correo.'}>
      <form onSubmit={submit} className="form">
        <label>Código<input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} autoFocus required /></label>
        {err && <p className="ferr">{err}</p>}
        <button className="btn" disabled={busy}>Continuar</button>
        {totp && email && (
          <button type="button" className="link" onClick={() => { setMode(mode === 'totp' ? 'email' : 'totp'); setCode(''); }}>
            {mode === 'totp' ? 'Usar un código por correo' : 'Usar la app autenticadora'}
          </button>
        )}
        {mode === 'email' && sent && <button type="button" className="link" onClick={() => void send()}>Enviar otro código</button>}
      </form>
      <button type="button" className="link" onClick={() => void signOutHere()}>Salir</button>
    </Gate>
  );
}

export function Denied({ msg }: { msg: string }) {
  return (
    <Gate title="Sin acceso" text={msg}>
      <button type="button" className="btn ghost" onClick={() => void signOutHere()}>Entrar con otra cuenta</button>
    </Gate>
  );
}

function Gate({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="legacy"><main className="gate">
      <div className="gate-box">
        <div className="gate-brand"><Logo /><span><b>e</b>UML</span><em>Admin</em></div>
        <h1>{title}</h1>
        <p>{text}</p>
        {children}
      </div>
    </main></div>
  );
}
