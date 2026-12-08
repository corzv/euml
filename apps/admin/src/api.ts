// Sesión de Supabase del panel (la misma base y cuentas que el editor, con su propio almacenamiento) y llamadas a la API.
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce', storageKey: 'euml.admin.auth' },
});

export class ApiError extends Error {
  constructor(public code: string, message?: string) { super(message ?? code); }
}

/** POST /api<path> con la sesión. Lanza ApiError con el código del servidor. */
export async function api<T = unknown>(path: string, body: unknown = {}): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const res = await fetch(`/api${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(data.session ? { authorization: `Bearer ${data.session.access_token}` } : {}) },
    body: JSON.stringify(body),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(out.error ?? `http_${res.status}`, out.message);
  return out as T;
}

/** Mensajes en español para los códigos de la API. */
export const errorText = (e: unknown) => {
  const code = e instanceof ApiError ? e.code : e instanceof Error ? e.message : String(e);
  const map: Record<string, string> = {
    not_admin: 'Esta cuenta no es administradora.',
    admin_mfa_required: 'Activa la verificación en dos pasos en el editor (Configuración, Seguridad) para entrar al panel.',
    mfa_required: 'Falta el segundo paso.',
    not_signed_in: 'La sesión venció. Vuelve a entrar.',
    confirm_mismatch: 'El correo de confirmación no coincide.',
    remove_admin_first: 'Quita primero sus permisos de admin.',
    not_on_self: 'No se puede hacer sobre tu propia cuenta.',
    invalid_until: 'La fecha de fin debe ser futura.',
    user_not_found: 'No hay una cuenta con ese correo.',
    mfa_code_invalid: 'El código no es correcto.',
    mfa_code_expired: 'El código venció. Pide otro.',
    invalid_setting: e instanceof ApiError ? `Valor fuera de rango. ${e.message}` : 'Valor fuera de rango.',
    invalid_email: 'Ese correo no es válido.',
  };
  return map[code] ?? (e instanceof ApiError && e.message && e.message !== code ? `${code}: ${e.message}` : code);
};

// ---------------------------------------------------------------- formato

export const fmt = (n: number | null | undefined) => (n ?? 0).toLocaleString('es-MX');
export const pct = (n: number) => `${Math.round(n)}%`;
export const dur = (ms: number) => {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m} min ${s % 60 ? `${s % 60} s` : ''}`.trim() : `${Math.floor(m / 60)} h ${m % 60} min`;
};
export const date = (iso: string | null | undefined, withTime = false) => {
  if (!iso) return 'Nunca';
  const d = new Date(iso);
  return d.toLocaleString('es-MX', withTime ? { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', year: 'numeric' });
};
export const ago = (iso: string | null | undefined) => {
  if (!iso) return 'Nunca';
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (s < 60) return 'Ahora';
  if (s < 3600) return `Hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `Hace ${Math.floor(s / 3600)} h`;
  if (s < 86400 * 30) return `Hace ${Math.floor(s / 86400)} d`;
  return date(iso);
};
/** Bandera a partir del código de país (dos letras). */
export const flag = (cc: string | null | undefined) =>
  cc && /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map((c) => 0x1f1a5 + c.charCodeAt(0))) : '';
const regionNames = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['es'], { type: 'region' }) : null;
export const countryName = (cc: string | null | undefined) => {
  if (!cc || cc === '??') return 'Desconocido';
  try { return regionNames?.of(cc) ?? cc; } catch { return cc; }
};
const langNames = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['es'], { type: 'language' }) : null;
export const langName = (l: string | null | undefined) => {
  if (!l || l === '?') return 'Sin dato';
  try { return langNames?.of(l) ?? l; } catch { return l; }
};
export const delta = (cur: number, prev: number) => (prev ? Math.round(((cur - prev) / prev) * 100) : cur ? 100 : 0);
