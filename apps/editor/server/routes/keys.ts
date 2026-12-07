// Llaves de API (para el MCP y la API pública). Solo se guarda su hash; la llave completa se muestra una vez.
import { supabaseAdmin } from '../clients.js';
import { HttpError } from '../env.js';
import { isUuid, json, readJson, requireUser, roleIn } from '../http.js';

const toHex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const toB64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const hashKey = async (key: string) => toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)));

/** POST /api/keys { workspaceId, name } → { id, key, prefix }: la llave solo viaja en esta respuesta. */
export async function createKey(req: Request) {
  const user = await requireUser(req);
  const body = await readJson<{ workspaceId?: string; name?: string }>(req);
  if (!isUuid(body.workspaceId)) throw new HttpError(400, 'invalid_workspace');
  if (!(await roleIn(body.workspaceId, user.id))) throw new HttpError(403, 'not_member');
  const name = String(body.name ?? '').trim().slice(0, 60) || 'Llave sin nombre';

  const db = supabaseAdmin();
  const { count } = await db.from('api_keys').select('id', { count: 'exact', head: true }).eq('user_id', user.id).is('revoked_at', null);
  if ((count ?? 0) >= 10) throw new HttpError(400, 'too_many_keys');

  const key = `euml_${toB64url(crypto.getRandomValues(new Uint8Array(32)))}`;
  const prefix = key.slice(0, 12);
  const { data, error } = await db.from('api_keys')
    .insert({ user_id: user.id, workspace_id: body.workspaceId, name, prefix, hash: await hashKey(key) })
    .select('id').single();
  if (error || !data) throw new HttpError(500, 'key_create_failed', error?.message);
  return json({ id: data.id, key, prefix }, 201);
}
