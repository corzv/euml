// Sesión y espacios de la nube: quién entró, sus espacios (Personal y equipos) con su plan y su rol, y cuál está abierto.
// Al entrar, el almacén del hub (hub/workspace.ts) se vuelve la caché del espacio abierto; al salir, vuelve a este navegador.
import { create } from 'zustand';
import type { Provider, User } from '@supabase/supabase-js';
import { useAccount } from '../hub/account';
import { flushSync, forgetCloud, useWorkspace } from '../hub/workspace';
import { supabase } from './client';

export type Plan = 'free' | 'pro' | 'team';
export type Role = 'owner' | 'admin' | 'editor' | 'commenter' | 'viewer';
export interface CloudWorkspace {
  id: string; kind: 'personal' | 'team'; name: string; plan: Plan; seats: number; role: Role;
  subscriptionStatus: string | null; currentPeriodEnd: string | null; cancelAtPeriodEnd: boolean; hasBilling: boolean;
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
  current: () => CloudWorkspace | null;
  init: () => Promise<void>;
  reload: () => Promise<void>;
  switchTo: (id: string) => Promise<void>;
  signInWith: (provider: Extract<Provider, 'github' | 'google'>) => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (email: string, password: string, name: string) => Promise<'signed-in' | 'confirm-email'>;
  /** Confirma la cuenta con el código del correo (el mismo correo trae el enlace). */
  verifySignupCode: (email: string, code: string) => Promise<void>;
  resendSignup: (email: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  /** Segundo paso al entrar: el código de la app autenticadora. */
  verifyMfa: (code: string) => Promise<void>;
  signOut: () => Promise<void>;
  createTeam: (name: string) => Promise<string>;
  saveProfile: (p: Partial<Profile>) => Promise<void>;
}

const CURRENT = 'euml.cloud.workspace';

/** ¿La cuenta pide un segundo paso que esta sesión todavía no dio? */
async function mfaPending() {
  const { data } = await supabase!.auth.mfa.getAuthenticatorAssuranceLevel();
  return !!data && data.nextLevel === 'aal2' && data.currentLevel !== 'aal2';
}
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
  ready: false, user: null, profile: null, workspaces: [], currentId: null, recovery: false, needsMfa: false,

  current: () => get().workspaces.find((w) => w.id === get().currentId) ?? null,

  init: async () => {
    if (!supabase) { set({ ready: true }); return; }
    const { data } = await supabase.auth.getSession();
    set({ user: data.session?.user ?? null });
    if (data.session) {
      rememberSignIn(data.session.user);
      const need = await mfaPending();
      set({ needsMfa: need });
      if (!need) await get().reload().catch(() => { /* sin red: se queda la caché local */ });
    }
    set({ ready: true });
    supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') set({ recovery: true });
      const was = get().user?.id, now = session?.user?.id;
      set({ user: session?.user ?? null });
      // Dentro de este aviso no se llama a Supabase (se bloquearía): se hace en la siguiente vuelta.
      if (event === 'MFA_CHALLENGE_VERIFIED' && get().needsMfa) { set({ needsMfa: false }); setTimeout(() => void get().reload(), 0); return; }
      // Solo al cambiar de persona (entrar, salir); el refresco del token no recarga nada.
      if (was !== now) {
        if (session?.user) rememberSignIn(session.user);
        if (now) setTimeout(() => void mfaPending().then((need) => { set({ needsMfa: need }); if (!need) void get().reload(); }), 0);
        else { set({ profile: null, workspaces: [], currentId: null, needsMfa: false }); forgetCloud(); void useWorkspace.getState().bind({ kind: 'local' }); }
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
      supabase.from('profiles').select('name,avatar_seed,framework').eq('id', user.id).maybeSingle(),
      supabase.from('workspace_members').select('role, workspaces(id,kind,name,plan,seats,subscription_status,current_period_end,cancel_at_period_end,stripe_customer_id)').eq('user_id', user.id),
    ]);
    if (mem.error) throw mem.error;
    const workspaces = (mem.data ?? []).flatMap((r) => {
      const w = r.workspaces as unknown as Record<string, unknown> | null;
      return w ? [{
        id: w.id as string, kind: w.kind as CloudWorkspace['kind'], name: w.name as string, plan: w.plan as Plan, seats: w.seats as number, role: r.role as Role,
        subscriptionStatus: (w.subscription_status as string) ?? null, currentPeriodEnd: (w.current_period_end as string) ?? null,
        cancelAtPeriodEnd: !!w.cancel_at_period_end, hasBilling: !!w.stripe_customer_id,
      }] : [];
    }).sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name, 'es') : a.kind === 'personal' ? -1 : 1));
    const profile = prof.data ? { name: prof.data.name, avatarSeed: prof.data.avatar_seed, framework: prof.data.framework } : null;
    // El perfil de la nube manda sobre lo guardado en este navegador.
    if (profile) useAccount.getState().set({ name: profile.name, seed: profile.avatarSeed, framework: profile.framework as never });
    let saved: string | null = null;
    try { saved = localStorage.getItem(CURRENT); } catch { /* nada */ }
    const pick = workspaces.find((w) => w.id === (get().currentId ?? saved)) ?? workspaces.find((w) => w.kind === 'personal') ?? workspaces[0] ?? null;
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
    const { data, error } = await supabase!.auth.signUp({ email, password, options: { data: { full_name: name.trim() }, emailRedirectTo: back() } });
    if (error) throw error;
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
    const { error } = await supabase!.auth.resetPasswordForEmail(email, { redirectTo: back() });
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
  updatePassword: async (password) => {
    const { error } = await supabase!.auth.updateUser({ password });
    if (error) throw error;
    set({ recovery: false });
  },
  signOut: async () => {
    // Lo pendiente se sube antes de salir; luego se cierra la sesión y se borra la copia de la nube (forgetCloud).
    await flushSync().catch(() => {});
    await supabase!.auth.signOut();
  },

  createTeam: async (name) => {
    const { data, error } = await supabase!.rpc('create_team', { team_name: name });
    if (error) throw error;
    await get().reload();
    await get().switchTo(data as string);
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

export const PLAN_NAMES: Record<Plan, string> = { free: 'Gratis', pro: 'Pro Personal', team: 'Team' };
export const ROLE_NAMES: Record<Role, string> = { owner: 'Dueño', admin: 'Admin', editor: 'Editor', commenter: 'Comentarista', viewer: 'Lector' };
