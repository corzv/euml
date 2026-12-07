// Respuestas JSON, CORS y la sesión de quien llama.
import type { User } from '@supabase/supabase-js';
import { supabaseAdmin } from './clients.js';
import { env, HttpError } from './env.js';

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

/** La persona que llama, a partir del token de Supabase en Authorization: Bearer. */
export async function requireUser(req: Request): Promise<User> {
  const token = req.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw new HttpError(401, 'not_signed_in');
  const { data, error } = await supabaseAdmin().auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'not_signed_in');
  // Con verificación en dos pasos, la sesión tiene que haber pasado el segundo paso (aal2), igual que en la base.
  if (data.user.factors?.some((f) => f.status === 'verified') && claim(token, 'aal') !== 'aal2') throw new HttpError(401, 'mfa_required');
  return data.user;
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
