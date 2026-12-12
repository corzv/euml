// Respuestas JSON, CORS y la sesión de quien llama.
import type { User } from '@supabase/supabase-js';
import { supabaseAdmin } from './clients.js';
import { env, HttpError } from './env.js';
import { noteCaller } from './track.js';

export const json = (data: unknown, status = 200, headers: HeadersInit = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });

/** Cabeceras CORS para el origen que llama, si está permitido. Las llamadas con llave de API no dependen del origen. */
export const corsHeaders = (req: Request): Record<string, string> => {
  const origin = req.headers.get('origin');
  if (!origin || !env.allowedOrigins.includes(origin)) return {};
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'access-control-allow-headers': 'authorization, content-type',
    'access-control-max-age': '86400',
    vary: 'origin',
  };
};

/** Un dato del token (ya validado por getUser): la parte del medio es JSON en base64url. */
const claim = (jwt: string, key: string) => {
  try { return (JSON.parse(atob(jwt.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/'))) as Record<string, unknown>)[key]; } catch { return undefined; }
};

/** La cuenta está suspendida (ban de Supabase vigente). */
export const suspended = (u: { banned_until?: string | null } | null | undefined) => !!u && !!u.banned_until && Date.parse(u.banned_until) > Date.now();

export interface Caller {
  user: User;
  /** La sesión de Supabase (session_id del token): el segundo paso por correo se marca por sesión. */
  sessionId: string;
  /** Qué segundo paso tiene activo la cuenta y si esta sesión ya lo pasó. */
  mfa: { totp: boolean; email: boolean; done: boolean };
}

/** Quien llama y el estado de su segundo paso. Con allowPendingMfa deja pasar sesiones que todavía no lo dan
 *  (solo para las rutas que lo resuelven: enviar y comprobar el código). */
export async function caller(req: Request, { allowPendingMfa = false } = {}): Promise<Caller> {
  const token = req.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw new HttpError(401, 'not_signed_in');
  const { data, error } = await supabaseAdmin().auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'not_signed_in');
  const user = data.user, sessionId = String(claim(token, 'session_id') ?? '');
  // Suspendida desde el panel: el token que ya tenía deja de servir aunque no haya vencido.
  if (suspended(user)) throw new HttpError(403, 'account_suspended');
  const totp = !!user.factors?.some((f) => f.status === 'verified'), email = user.app_metadata?.mfa_email === true;
  // Igual que private.mfa_ok() en la base: vale la app (aal2) o el correo (sesión verificada).
  let done = !(totp || email) || claim(token, 'aal') === 'aal2';
  if (!done && sessionId) {
    const { data: s } = await supabaseAdmin().from('mfa_email_sessions').select('session_id').eq('session_id', sessionId).eq('user_id', user.id).maybeSingle();
    done = !!s;
  }
  noteCaller(req, { userId: user.id });
  if (!done && !allowPendingMfa) throw new HttpError(401, 'mfa_required');
  return { user, sessionId, mfa: { totp, email, done } };
}

/** La persona que llama, a partir del token de Supabase en Authorization: Bearer (con el segundo paso dado). */
export async function requireUser(req: Request): Promise<User> {
  return (await caller(req)).user;
}

/** El cuerpo como JSON, con un tope para no leer de más. */
export async function readJson<T>(req: Request, max = 64 * 1024): Promise<T> {
  const text = await req.text();
  if (text.length > max) throw new HttpError(413, 'body_too_large');
  try { return (text ? JSON.parse(text) : {}) as T; } catch { throw new HttpError(400, 'invalid_json'); }
}

/** Rol de una persona en un espacio, o null si no es miembro. */
export async function roleIn(workspaceId: string, userId: string) {
  const { data } = await supabaseAdmin().from('workspace_members').select('role').eq('workspace_id', workspaceId).eq('user_id', userId).maybeSingle();
  return (data?.role as string | undefined) ?? null;
}

export const isUuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
