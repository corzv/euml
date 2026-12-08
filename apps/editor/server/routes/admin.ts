// Super admin (admin.euml.dev): lecturas del panel y acciones sobre cuentas, planes, alertas y configuración.
// Solo para quien está en la tabla admins, con su segundo paso dado; si ADMIN_REQUIRE_MFA no es "false", la cuenta
// además debe tener un segundo paso activo. Cada cambio queda en admin_audit.
import { stripeClient, supabaseAdmin } from '../clients.js';
import { HttpError } from '../env.js';
import { caller, isUuid, json, readJson } from '../http.js';

interface Admin { id: string; email: string }

async function requireAdmin(req: Request): Promise<Admin> {
  const c = await caller(req);
  const { data } = await supabaseAdmin().from('admins').select('user_id').eq('user_id', c.user.id).maybeSingle();
  if (!data) throw new HttpError(403, 'not_admin');
  if (process.env.ADMIN_REQUIRE_MFA !== 'false' && !c.mfa.totp && !c.mfa.email) throw new HttpError(403, 'admin_mfa_required');
  return { id: c.user.id, email: c.user.email ?? '' };
}

const audit = (a: Admin, action: string, target: string | null, detail: Record<string, unknown> = {}) =>
  supabaseAdmin().from('admin_audit').insert({ admin_id: a.id, action, target, detail }).then(({ error }) => { if (error) console.error('[admin] audit', error.message); });

const days = (v: unknown) => Math.min(400, Math.max(1, Math.floor(Number(v) || 30)));

/** Una lectura del panel: llama a la función admin_<name> de la base. */
const reader = (fn: string, args: (b: Record<string, unknown>) => Record<string, unknown>) => async (req: Request) => {
  await requireAdmin(req);
  const body = await readJson<Record<string, unknown>>(req);
  const { data, error } = await supabaseAdmin().rpc(fn, args(body));
  if (error) throw new HttpError(500, 'admin_query_failed', error.message);
  return json(data);
};

export const adminOverview = reader('admin_overview', (b) => ({ p_days: days(b.days) }));
export const adminTraffic = reader('admin_traffic', (b) => ({ p_days: days(b.days), site_: b.site === 'web' || b.site === 'app' ? b.site : null }));
export const adminEditor = reader('admin_editor', (b) => ({ p_days: days(b.days) }));
export const adminApi = reader('admin_api', (b) => ({ p_days: days(b.days) }));
export const adminEmails = reader('admin_emails', (b) => ({ p_days: days(b.days) }));
export const adminUsers = reader('admin_users', (b) => ({
  p_q: typeof b.q === 'string' ? b.q.trim().slice(0, 100) : null,
  p_filter: typeof b.filter === 'string' ? b.filter : 'all',
  p_limit: Math.min(200, Math.max(1, Math.floor(Number(b.limit) || 50))),
  p_offset: Math.max(0, Math.floor(Number(b.offset) || 0)),
}));
export const adminUser = async (req: Request) => {
  await requireAdmin(req);
  const { id } = await readJson<{ id?: string }>(req);
  if (!isUuid(id)) throw new HttpError(400, 'invalid_user');
  const { data, error } = await supabaseAdmin().rpc('admin_user', { uid: id });
  if (error) throw new HttpError(500, 'admin_query_failed', error.message);
  return json(data);
};

/** POST /api/admin/me: quién es y lo que el panel necesita para arrancar. */
export async function adminMe(req: Request) {
  const a = await requireAdmin(req);
  const db = supabaseAdmin();
  const [{ count }, { data: admins }] = await Promise.all([
    db.from('alerts').select('id', { count: 'exact', head: true }).is('acked_at', null),
    db.from('admins').select('user_id, created_at'),
  ]);
  return json({ id: a.id, email: a.email, alertsOpen: count ?? 0, admins: admins?.length ?? 0 });
}

// ---------------------------------------------------------------- planes otorgados

/** POST /api/admin/grant { workspaceId, until: ISO | null, seats?, note? }: Pro al Personal, Team a un equipo. */
export async function grantPlan(req: Request) {
  const a = await requireAdmin(req);
  const b = await readJson<{ workspaceId?: string; until?: string | null; seats?: number; note?: string }>(req);
  if (!isUuid(b.workspaceId)) throw new HttpError(400, 'invalid_workspace');
  const db = supabaseAdmin();
  const { data: ws } = await db.from('workspaces').select('id, kind, name, seats').eq('id', b.workspaceId).maybeSingle<{ id: string; kind: string; name: string; seats: number }>();
  if (!ws) throw new HttpError(404, 'workspace_not_found');
  let until: string | null = null;
  if (b.until) {
    const t = Date.parse(b.until);
    if (!Number.isFinite(t) || t <= Date.now()) throw new HttpError(400, 'invalid_until');
    until = new Date(t).toISOString();
  }
  const plan = ws.kind === 'team' ? 'team' : 'pro';
  const seats = plan === 'team' ? Math.min(500, Math.max(2, Math.floor(Number(b.seats) || ws.seats || 2))) : 1;
  const note = typeof b.note === 'string' ? b.note.trim().slice(0, 300) || null : null;
  const { data, error } = await db.from('plan_grants').insert({ workspace_id: ws.id, plan, seats, expires_at: until, note, granted_by: a.id }).select('id').single();
  if (error) throw new HttpError(500, 'grant_failed', error.message);
  await audit(a, 'grant_plan', ws.id, { plan, seats, until, note, workspace: ws.name });
  return json({ id: data.id, plan, seats, until });
}

/** POST /api/admin/grant/revoke { id } */
export async function revokeGrant(req: Request) {
  const a = await requireAdmin(req);
  const { id } = await readJson<{ id?: string }>(req);
  if (!isUuid(id)) throw new HttpError(400, 'invalid_grant');
  const { data, error } = await supabaseAdmin().from('plan_grants').update({ revoked_at: new Date().toISOString() }).eq('id', id).is('revoked_at', null).select('workspace_id').maybeSingle();
  if (error) throw new HttpError(500, 'grant_failed', error.message);
  if (!data) throw new HttpError(404, 'grant_not_found');
  await audit(a, 'revoke_grant', data.workspace_id as string, { grant: id });
  return json({ ok: true });
}

// ---------------------------------------------------------------- cuentas

async function targetUser(a: Admin, id: unknown) {
  if (!isUuid(id)) throw new HttpError(400, 'invalid_user');
  if (id === a.id) throw new HttpError(400, 'not_on_self');
  const { data } = await supabaseAdmin().auth.admin.getUserById(id);
  if (!data.user) throw new HttpError(404, 'user_not_found');
  return data.user;
}

/** POST /api/admin/user/ban { id, ban } : suspende (no puede entrar) o reactiva una cuenta. */
export async function banUser(req: Request) {
  const a = await requireAdmin(req);
  const b = await readJson<{ id?: string; ban?: boolean }>(req);
  const u = await targetUser(a, b.id);
  const { error } = await supabaseAdmin().auth.admin.updateUserById(u.id, { ban_duration: b.ban ? '876000h' : 'none' });
  if (error) throw new HttpError(500, 'ban_failed', error.message);
  await audit(a, b.ban ? 'ban_user' : 'unban_user', u.id, { email: u.email });
  return json({ ok: true });
}

/** POST /api/admin/user/delete { id, confirm }: borra la cuenta y todo lo suyo (confirm debe ser su correo).
 *  Antes cancela en Stripe las suscripciones de los espacios de los que es dueña. */
export async function deleteUser(req: Request) {
  const a = await requireAdmin(req);
  const b = await readJson<{ id?: string; confirm?: string }>(req);
  const u = await targetUser(a, b.id);
  if ((b.confirm ?? '').trim().toLowerCase() !== (u.email ?? '').toLowerCase()) throw new HttpError(400, 'confirm_mismatch');
  const db = supabaseAdmin();
  const { data: isAdmin } = await db.from('admins').select('user_id').eq('user_id', u.id).maybeSingle();
  if (isAdmin) throw new HttpError(400, 'remove_admin_first');
  const { data: owned } = await db.from('workspaces').select('id, stripe_subscription_id, subscription_status').eq('owner_id', u.id);
  const canceled: string[] = [];
  for (const w of owned ?? []) {
    if (w.stripe_subscription_id && ['active', 'trialing', 'past_due', 'unpaid'].includes(w.subscription_status ?? '')) {
      await stripeClient().subscriptions.cancel(w.stripe_subscription_id as string).catch((e) => { throw new HttpError(502, 'stripe_cancel_failed', String(e)); });
      canceled.push(w.stripe_subscription_id as string);
    }
  }
  const { error } = await db.auth.admin.deleteUser(u.id);
  if (error) throw new HttpError(500, 'delete_failed', error.message);
  await audit(a, 'delete_user', u.id, { email: u.email, workspaces: owned?.length ?? 0, canceled });
  return json({ ok: true, canceled: canceled.length });
}

/** POST /api/admin/user/signout { id }: cierra todas sus sesiones. */
export async function signOutUser(req: Request) {
  const a = await requireAdmin(req);
  const b = await readJson<{ id?: string }>(req);
  const u = await targetUser(a, b.id);
  // Sin un JWT de la persona, la forma de cerrar sus sesiones es borrar sus refresh tokens con SQL.
  const { error } = await supabaseAdmin().rpc('admin_sign_out', { uid: u.id });
  if (error) throw new HttpError(500, 'signout_failed', error.message);
  await audit(a, 'sign_out_user', u.id, { email: u.email });
  return json({ ok: true });
}

/** POST /api/admin/keys/revoke { id }: apaga una llave de API (abuso del MCP o de la API). */
export async function revokeKey(req: Request) {
  const a = await requireAdmin(req);
  const { id } = await readJson<{ id?: string }>(req);
  if (!isUuid(id)) throw new HttpError(400, 'invalid_key');
  const { data, error } = await supabaseAdmin().from('api_keys').update({ revoked_at: new Date().toISOString() }).eq('id', id).is('revoked_at', null).select('user_id, name').maybeSingle();
  if (error) throw new HttpError(500, 'key_revoke_failed', error.message);
  if (!data) throw new HttpError(404, 'key_not_found');
  await audit(a, 'revoke_key', id, { user: data.user_id, name: data.name });
  return json({ ok: true });
}

// ---------------------------------------------------------------- admins

/** POST /api/admin/admins { } → lista; { add: email } o { remove: userId }. */
export async function admins(req: Request) {
  const a = await requireAdmin(req);
  const b = await readJson<{ add?: string; remove?: string }>(req);
  const db = supabaseAdmin();
  if (b.add) {
    const email = b.add.trim().toLowerCase();
    const { data } = await db.rpc('admin_users', { p_q: email, p_filter: 'all', p_limit: 5, p_offset: 0 });
    const row = ((data as { rows?: { id: string; email: string }[] })?.rows ?? []).find((r) => r.email.toLowerCase() === email);
    if (!row) throw new HttpError(404, 'user_not_found');
    await db.from('admins').upsert({ user_id: row.id, added_by: a.id });
    await audit(a, 'add_admin', row.id, { email });
  } else if (b.remove) {
    if (!isUuid(b.remove)) throw new HttpError(400, 'invalid_user');
    if (b.remove === a.id) throw new HttpError(400, 'not_on_self');
    await db.from('admins').delete().eq('user_id', b.remove);
    await audit(a, 'remove_admin', b.remove);
  }
  const { data: list } = await db.from('admins').select('user_id, created_at');
  const rows = await Promise.all((list ?? []).map(async (r) => {
    const { data } = await db.auth.admin.getUserById(r.user_id as string);
    return { id: r.user_id, email: data.user?.email ?? '?', since: r.created_at };
  }));
  return json({ rows });
}

// ---------------------------------------------------------------- alertas, configuración y auditoría

/** POST /api/admin/alerts { ack?: id | 'all', open?: boolean } */
export async function alerts(req: Request) {
  const a = await requireAdmin(req);
  const b = await readJson<{ ack?: number | 'all' }>(req);
  const db = supabaseAdmin();
  if (b.ack !== undefined) {
    let q = db.from('alerts').update({ acked_at: new Date().toISOString(), acked_by: a.id }).is('acked_at', null);
    if (b.ack !== 'all') q = q.eq('id', Number(b.ack));
    await q;
    await audit(a, 'ack_alert', String(b.ack));
  }
  const { data } = await db.from('alerts').select('*').order('acked_at', { ascending: false, nullsFirst: true }).order('last_at', { ascending: false }).limit(200);
  return json({ rows: data ?? [] });
}

/** Configuración que el panel puede cambiar y cómo se valida cada valor. */
const SETTINGS: Record<string, (v: unknown) => unknown> = {
  tracking_enabled: Boolean, track_app: Boolean, merge_visitors: Boolean, signups_enabled: Boolean,
  track_rate_per_min: (v) => clamp(v, 10, 10000), api_rate_per_min: (v) => clamp(v, 10, 100000),
  alert_5xx_per_5min: (v) => clamp(v, 1, 10000), alert_signups_per_hour: (v) => clamp(v, 1, 100000),
  retention_days: (v) => clamp(v, 7, 1095),
  alert_email: (v) => { const s = String(v ?? '').trim(); if (s && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw new HttpError(400, 'invalid_email'); return s; },
};
function clamp(v: unknown, min: number, max: number) {
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n) || n < min || n > max) throw new HttpError(400, 'invalid_setting', `Entre ${min} y ${max}.`);
  return n;
}

/** POST /api/admin/settings { set?: { key: value } } → configuración y estado de las integraciones. */
export async function settings(req: Request) {
  const a = await requireAdmin(req);
  const b = await readJson<{ set?: Record<string, unknown> }>(req);
  const db = supabaseAdmin();
  if (b.set && typeof b.set === 'object') {
    for (const [key, raw] of Object.entries(b.set)) {
      const check = SETTINGS[key];
      if (!check) throw new HttpError(400, 'unknown_setting', key);
      const value = check(raw);
      const { error } = await db.from('app_settings').upsert({ key, value, updated_at: new Date().toISOString(), updated_by: a.id });
      if (error) throw new HttpError(500, 'setting_failed', error.message);
      await audit(a, 'setting', key, { value });
    }
  }
  const t0 = performance.now();
  const { data } = await db.from('app_settings').select('key, value, updated_at');
  const dbMs = Math.round(performance.now() - t0);
  // Qué integraciones están configuradas (sin mostrar los secretos).
  const has = (k: string) => !!process.env[k];
  return json({
    settings: Object.fromEntries((data ?? []).map((r) => [r.key, r.value])),
    health: {
      db_ms: dbMs, env: process.env.VERCEL_ENV ?? 'development', region: process.env.VERCEL_REGION ?? null,
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
      integrations: {
        stripe: has('STRIPE_SECRET_KEY'), stripe_live: (process.env.STRIPE_SECRET_KEY ?? '').startsWith('sk_live_'), stripe_webhook: has('STRIPE_WEBHOOK_SECRET'),
        resend: has('RESEND_API_KEY'), resend_webhook: has('RESEND_WEBHOOK_SECRET'), ipinfo: has('IPINFO_TOKEN'),
        track_salt: has('TRACK_SALT'), track_relay: has('TRACK_RELAY_SECRET'),
      },
    },
  });
}

/** POST /api/admin/audit { } → las últimas acciones del panel. */
export async function auditLog(req: Request) {
  await requireAdmin(req);
  const db = supabaseAdmin();
  const { data } = await db.from('admin_audit').select('*').order('at', { ascending: false }).limit(200);
  const ids = [...new Set((data ?? []).map((r) => r.admin_id as string).filter(Boolean))];
  const emails = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, (await db.auth.admin.getUserById(id)).data.user?.email ?? '?'])));
  return json({ rows: (data ?? []).map((r) => ({ ...r, admin: emails[r.admin_id as string] ?? null })) });
}
