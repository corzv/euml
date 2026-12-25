// Sesión y espacios de la nube: quién entró, sus espacios (Personal y equipos) con su plan y su rol, y cuál está abierto.
// Al entrar, el almacén del hub (hub/workspace.ts) se vuelve la caché del espacio abierto; al salir, vuelve a este navegador.
import { create } from 'zustand';
import type { Provider, Session, User } from '@supabase/supabase-js';
import { useAccount } from '../hub/account';
import { flushSync, forgetCloud, useWorkspace } from '../hub/workspace';
import { Sentry } from '../sentry';
import { supabase } from './client';
import { chosen, lang, locale, rememberLang, t } from '../i18n';

export type Plan = 'free' | 'pro' | 'team';
export type Role = 'owner' | 'admin' | 'editor' | 'commenter' | 'viewer';
export interface CloudWorkspace {
  id: string; kind: 'personal' | 'team'; name: string; plan: Plan; seats: number; role: Role;
  subscriptionStatus: string | null; currentPeriodEnd: string | null; cancelAtPeriodEnd: boolean; hasBilling: boolean;
  /** El plan lo otorgó eUML (panel de admin), no un pago; grantUntil null es sin fecha de fin. */
  granted: boolean; grantUntil: string | null;
}
export interface Profile { name: string; avatarSeed: string; framework: string }

interface SessionState {
  /** Ya se sabe si hay sesión (para no pintar el hub dos veces). */
  ready: boolean;
  user: User | null;
  profile: Profile | null;
  workspaces: CloudWorkspace[];
  currentId: string | null;
  /** Lo que llega por URL al volver de Stripe o al abrir una invitación. */
  recovery: boolean;
  /** La cuenta tiene verificación en dos pasos y esta sesión todavía no pasa el segundo paso: no se carga nada. */
  needsMfa: boolean;
  /** Qué segundo paso tiene la cuenta: app autenticadora, código por correo o los dos. */
  mfaMethods: { totp: boolean; email: boolean };
  current: () => CloudWorkspace | null;
  init: () => Promise<void>;
  reload: () => Promise<void>;
  switchTo: (id: string) => Promise<void>;
  signInWith: (provider: Extract<Provider, 'github' | 'google'>) => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (email: string, password: string, name: string) => Promise<'signed-in' | 'confirm-email' | 'exists'>;
  /** Confirma la cuenta con el código del correo (el mismo correo trae el enlace). */
  verifySignupCode: (email: string, code: string) => Promise<void>;
  resendSignup: (email: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  /** Segundo paso al entrar: el código de la app autenticadora. */
  verifyMfa: (code: string) => Promise<void>;
  /** Segundo paso al entrar con el código que llegó por correo. */
  verifyEmailMfa: (code: string) => Promise<void>;
  signOut: () => Promise<void>;
  createTeam: (name: string) => Promise<string>;
  saveProfile: (p: Partial<Profile>) => Promise<void>;
}

const CURRENT = 'euml.cloud.workspace';

/** El segundo paso de la cuenta, leído de la sesión sin ir a la red: factores de la app, la marca de correo y el aal del
 *  token. pending es "le falta el paso" salvo que el correo ya se haya dado en esta sesión (eso lo dice la API). */
function mfaOf(session: Session) {
  const totp = !!session.user.factors?.some((f) => f.status === 'verified');
  const email = session.user.app_metadata?.mfa_email === true;
  let aal = '';
  try { aal = JSON.parse(atob(session.access_token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/'))).aal ?? ''; } catch { /* token raro: se trata como aal1 */ }
  return { totp, email, pending: (totp || email) && aal !== 'aal2' };
}

/** Guarda el idioma en el perfil (correos de la plataforma) y en user_metadata (correos de Supabase Auth). */
async function saveLocale(userId: string, value: string) {
  await Promise.all([
    supabase!.from('profiles').update({ locale: value }).eq('id', userId),
    supabase!.auth.updateUser({ data: { locale: value } }),
  ]).catch(() => { /* sin red: se reintenta en la siguiente carga */ });
}
// Al cambiar de idioma en Configuración se guarda antes de recargar.
addEventListener('euml:lang', (e) => {
  const u = useSession.getState().user;
  if (u) void saveLocale(u.id, (e as CustomEvent<string>).detail);
});

/** La URL de vuelta con una marca (reset=1) para reconocer a qué se volvió. */
const marked = (key: string) => { const u = new URL(back()); u.searchParams.set(key, '1'); return u.href; };
const LAST = 'euml.auth.last';

/** Cómo entró la última vez en este navegador (para la etiqueta "Último uso" del diálogo de entrar). */
export type SignInMethod = 'github' | 'google' | 'email';
export const lastSignIn = (): SignInMethod | null => {
  try { const v = localStorage.getItem(LAST); return v === 'github' || v === 'google' || v === 'email' ? v : null; } catch { return null; }
};
/** El método con el acceso más reciente según Supabase: cada identidad (GitHub, Google, correo) guarda el suyo. */
const rememberSignIn = (user: User) => {
  const latest = [...(user.identities ?? [])].sort((a, b) => Date.parse(b.last_sign_in_at ?? '') - Date.parse(a.last_sign_in_at ?? ''))[0];
  const method = latest?.provider ?? user.app_metadata?.provider;
  if (method === 'github' || method === 'google' || method === 'email') { try { localStorage.setItem(LAST, method); } catch { /* nada */ } }
};
const back = () => `${location.origin}${location.pathname}${location.search}`;

/** Llama a la API del editor (/api) con la sesión. Lanza un Error con el código del servidor. */
export async function api<T>(path: string, body: unknown): Promise<T> {
  const { data } = await supabase!.auth.getSession();
  const res = await fetch(`/api${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(data.session ? { authorization: `Bearer ${data.session.access_token}` } : {}) },
    body: JSON.stringify(body),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(out.error ?? `http_${res.status}`), { code: out.error });
  return out as T;
}

export const useSession = create<SessionState>()((set, get) => ({
  ready: false, user: null, profile: null, workspaces: [], currentId: null, recovery: false, needsMfa: false, mfaMethods: { totp: false, email: false },

  current: () => get().workspaces.find((w) => w.id === get().currentId) ?? null,

  init: async () => {
    if (!supabase) { set({ ready: true }); return; }
    const { data } = await supabase.auth.getSession();
    set({ user: data.session?.user ?? null });
    // Al volver del enlace para recuperar la contraseña (marca reset=1): Supabase avisa PASSWORD_RECOVERY dentro de
    // getSession(), antes de que haya quien escuche, así que se reconoce por la URL.
    const q = new URLSearchParams(location.search);
    if (q.has('reset')) { q.delete('reset'); history.replaceState(null, '', `${location.pathname}${q.size ? `?${q}` : ''}${location.hash}`); if (data.session) set({ recovery: true }); }
    if (data.session) {
      rememberSignIn(data.session.user);
      const m = mfaOf(data.session);
      let need = m.pending;
      // Con código por correo, solo la API sabe si esta sesión ya lo dio.
      let stale = false;
      if (need && m.email) need = !(await api<{ done: boolean }>('/mfa/status', {}).then((r) => r.done).catch((e: { code?: string }) => {
        stale = e.code === 'not_signed_in';
        return false;
      }));
      if (stale) {
        // La sesión guardada ya no existe en Supabase (se cerró en otro lado): se olvida aquí y se pide entrar de nuevo,
        // en lugar de quedarse pidiendo un código que la API no puede mandar.
        await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
        set({ user: null });
      } else {
        set({ needsMfa: need, mfaMethods: { totp: m.totp, email: m.email } });
        if (!need) await get().reload().catch(() => { /* sin red: se queda la caché local */ });
      }
    }
    set({ ready: true });
    supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') set({ recovery: true });
      const was = get().user?.id, now = session?.user?.id;
      set({ user: session?.user ?? null });
      // Dentro de este aviso no se llama a Supabase (se bloquearía): se hace en la siguiente vuelta.
      if (event === 'MFA_CHALLENGE_VERIFIED' && get().needsMfa) { set({ needsMfa: false }); setTimeout(() => void get().reload(), 0); return; }
      // Solo al cambiar de persona (entrar, salir); el refresco del token no recarga nada.
      if (session) { const m = mfaOf(session); set({ mfaMethods: { totp: m.totp, email: m.email } }); }
      if (was !== now) {
        if (session?.user) rememberSignIn(session.user);
        if (session && now) {
          // Se decide aquí mismo, con lo que trae la sesión: si se esperara, el editor alcanzaría a pintarse antes del paso.
          const need = mfaOf(session).pending;
          set({ needsMfa: need });
          if (!need) setTimeout(() => void get().reload(), 0);
        } else { set({ profile: null, workspaces: [], currentId: null, needsMfa: false }); forgetCloud(); void useWorkspace.getState().bind({ kind: 'local' }); }
      }
    });
    // Al volver a la pestaña se trae lo que otros cambiaron.
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && get().user) void useWorkspace.getState().pull().catch(() => {}); });
    // El nombre, el avatar y el marco que se cambian en Configuración van también al perfil de la nube (con una pausa al teclear).
    let timer: ReturnType<typeof setTimeout> | undefined;
    useAccount.subscribe((a, prev) => {
      const p = get().profile;
      if (!get().user || !p || (a.name === prev.name && a.framework === prev.framework && a.seed === prev.seed)) return;
      if (a.name === p.name && a.framework === p.framework && a.seed === p.avatarSeed) return;
      clearTimeout(timer);
      timer = setTimeout(() => void get().saveProfile({ name: a.name, framework: a.framework, avatarSeed: a.seed }).catch(() => {}), 800);
    });
  },

  reload: async () => {
    const user = get().user;
    if (!supabase || !user) return;
    const [prof, mem] = await Promise.all([
      supabase.from('profiles').select('name,avatar_seed,framework,locale').eq('id', user.id).maybeSingle(),
      supabase.from('workspace_members').select('role, workspaces(id,kind,name,plan,seats,subscription_status,current_period_end,cancel_at_period_end,stripe_customer_id,plan_source,plan_grant_until)').eq('user_id', user.id),
    ]);
    if (mem.error) throw mem.error;
    const workspaces = (mem.data ?? []).flatMap((r) => {
      const w = r.workspaces as unknown as Record<string, unknown> | null;
      return w ? [{
        id: w.id as string, kind: w.kind as CloudWorkspace['kind'], name: w.name as string, plan: w.plan as Plan, seats: w.seats as number, role: r.role as Role,
        subscriptionStatus: (w.subscription_status as string) ?? null, currentPeriodEnd: (w.current_period_end as string) ?? null,
        cancelAtPeriodEnd: !!w.cancel_at_period_end, hasBilling: !!w.stripe_customer_id,
        granted: w.plan_source === 'grant', grantUntil: (w.plan_grant_until as string) ?? null,
      }] : [];
    }).sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name, locale) : a.kind === 'personal' ? -1 : 1));
    const profile = prof.data ? { name: prof.data.name, avatarSeed: prof.data.avatar_seed, framework: prof.data.framework } : null;
    // El perfil de la nube manda sobre lo guardado en este navegador.
    if (profile) useAccount.getState().set({ name: profile.name, seed: profile.avatarSeed, framework: profile.framework as never });
    // Idioma: si en este navegador nunca se eligió, manda el del perfil (y se recarga para pintarlo); si se eligió aquí,
    // ese pasa al perfil y a user_metadata.locale, que es lo que leen las plantillas de correo de Supabase.
    const saved = prof.data?.locale as string | undefined;
    if (saved && saved !== lang && !chosen() && (saved === 'en' || saved === 'es')) { rememberLang(saved); location.reload(); return; }
    if (prof.data && (saved !== lang || user.user_metadata?.locale !== lang)) void saveLocale(user.id, lang);
    let current: string | null = null;
    try { current = localStorage.getItem(CURRENT); } catch { /* nada */ }
    const pick = workspaces.find((w) => w.id === (get().currentId ?? current)) ?? workspaces.find((w) => w.kind === 'personal') ?? workspaces[0] ?? null;
    set({ profile, workspaces });
    if (pick) await get().switchTo(pick.id);
  },

  switchTo: async (id) => {
    const w = get().workspaces.find((x) => x.id === id), user = get().user;
    if (!w || !user) return;
    set({ currentId: id });
    try { localStorage.setItem(CURRENT, id); } catch { /* nada */ }
    await useWorkspace.getState().bind({ kind: 'cloud', workspaceId: id, userId: user.id, plan: w.plan, canEdit: ['owner', 'admin', 'editor'].includes(w.role) });
  },

  signInWith: async (provider) => {
    const { error } = await supabase!.auth.signInWithOAuth({ provider, options: { redirectTo: back() } });
    if (error) throw error;
  },
  signInEmail: async (email, password) => {
    const { error } = await supabase!.auth.signInWithPassword({ email, password });
    if (error) throw error;
  },
  signUpEmail: async (email, password, name) => {
    const { data, error } = await supabase!.auth.signUp({ email, password, options: { data: { full_name: name.trim(), locale: lang }, emailRedirectTo: back() } });
    if (error) throw error;
    // Con un correo que ya tiene cuenta, Supabase no da error ni manda correo: responde un usuario sin identidades.
    if (!data.session && data.user?.identities?.length === 0) return 'exists';
    return data.session ? 'signed-in' : 'confirm-email';
  },
  verifySignupCode: async (email, code) => {
    const { error } = await supabase!.auth.verifyOtp({ email, token: code.replace(/\D/g, ''), type: 'signup' });
    if (error) throw error;
  },
  resendSignup: async (email) => {
    const { error } = await supabase!.auth.resend({ type: 'signup', email, options: { emailRedirectTo: back() } });
    if (error) throw error;
  },
  resetPassword: async (email) => {
    const { error } = await supabase!.auth.resetPasswordForEmail(email, { redirectTo: marked('reset') });
    if (error) throw error;
  },
  verifyMfa: async (code) => {
    const { data, error } = await supabase!.auth.mfa.listFactors();
    if (error) throw error;
    const clean = code.replace(/\D/g, '');
    // Con más de una app registrada, el código vale en la que lo generó: se prueba en cada una.
    let last: unknown = new Error('mfa_no_factor');
    for (const f of data?.totp ?? []) {
      const r = await supabase!.auth.mfa.challengeAndVerify({ factorId: f.id, code: clean });
      if (!r.error) { set({ needsMfa: false }); await get().reload(); return; }
      last = r.error;
    }
    throw last;
  },
  verifyEmailMfa: async (code) => {
    await api('/mfa/email/verify', { code, purpose: 'signin' });
    set({ needsMfa: false });
    await get().reload();
  },
  updatePassword: async (password) => {
    const { error } = await supabase!.auth.updateUser({ password });
    if (error) throw error;
    set({ recovery: false });
  },
  signOut: async () => {
    // Lo pendiente se sube antes de salir; luego se cierra la sesión y se borra la copia de la nube (forgetCloud).
    await flushSync().catch(() => {});
    // Solo este navegador (sin scope, Supabase cierra todos); cerrar en todos los dispositivos va aparte, en Configuración.
    await supabase!.auth.signOut({ scope: 'local' });
  },

  createTeam: async (name) => {
    const { data, error } = await supabase!.rpc('create_team', { team_name: name });
    if (error) throw error;
    // El equipo ya existe: si falla la recarga no se lanza el error, para que quien llama conserve su id y no cree otro.
    await get().reload().then(() => get().switchTo(data as string)).catch(() => {});
    return data as string;
  },

  saveProfile: async (p) => {
    const user = get().user;
    if (!supabase || !user) return;
    const row: Record<string, string> = {};
    if (p.name !== undefined) row.name = p.name.slice(0, 80);
    if (p.framework !== undefined) row.framework = p.framework;
    if (p.avatarSeed !== undefined) row.avatar_seed = p.avatarSeed;
    if (!Object.keys(row).length) return;
    const { error } = await supabase.from('profiles').update(row).eq('id', user.id);
    if (error) throw error;
    set({ profile: { ...(get().profile ?? { name: '', avatarSeed: '', framework: 'kruchten' }), ...p } });
  },
}));

/** El plan del espacio abierto (sin sesión, Gratis). */
export const currentPlan = (): Plan => useSession.getState().current()?.plan ?? 'free';
/** ¿El espacio abierto paga (Pro o Team)? Exportar imágenes y la documentación lo piden. */
export const isPaid = () => currentPlan() !== 'free';

export const PLAN_NAMES: Record<Plan, string> = { free: t('Gratis'), pro: t('Pro Personal'), team: t('Team') };
export const ROLE_NAMES: Record<Role, string> = { owner: t('Dueño'), admin: t('Admin'), editor: t('Editor'), commenter: t('Comentarista'), viewer: t('Lector') };

// Los errores de Sentry llevan solo el id de la cuenta, nunca el correo ni el nombre.
useSession.subscribe((s, was) => { if (s.user?.id !== was.user?.id) Sentry.setUser(s.user ? { id: s.user.id } : null); });
