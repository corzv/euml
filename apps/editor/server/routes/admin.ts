// Super admin (admin.euml.dev): lecturas del panel y acciones sobre cuentas, planes, alertas y configuración.
// Solo para quien está en la tabla admins, con su segundo paso dado; si ADMIN_REQUIRE_MFA no es "false", la cuenta
// además debe tener un segundo paso activo. Cada cambio queda en admin_audit.
import { stripeClient, supabaseAdmin } from '../clients.js';
import { sendEmail } from '../email.js';
import { accountRestoredEmail, accountSuspendedEmail, localeOf, planGrantedEmail } from '../emails/platform.js';
import { env, HttpError } from '../env.js';
import { caller, isUuid, json, readJson } from '../http.js';
import { googleAccess, googleEmail, googleReady } from '../google.js';
import { hideCode } from '../hide-code.js';

export interface Admin { id: string; email: string }

export async function requireAdmin(req: Request): Promise<Admin> {
  const c = await caller(req);
  const { data } = await supabaseAdmin().from('admins').select('user_id').eq('user_id', c.user.id).maybeSingle();
  if (!data) throw new HttpError(403, 'not_admin');
  if (process.env.ADMIN_REQUIRE_MFA !== 'false' && !c.mfa.totp && !c.mfa.email) throw new HttpError(403, 'admin_mfa_required');
  return { id: c.user.id, email: c.user.email ?? '' };
}

export const audit = (a: Admin, action: string, target: string | null, detail: Record<string, unknown> = {}) =>
  supabaseAdmin().from('admin_audit').insert({ admin_id: a.id, action, target, detail }).then(({ error }) => { if (error) console.error('[admin] audit', error.message); });

export const days = (v: unknown) => Math.min(400, Math.max(1, Math.floor(Number(v) || 30)));

/** Una lectura del panel: llama a la función admin_<name> de la base. */
export const reader = (fn: string, args: (b: Record<string, unknown>) => Record<string, unknown>) => async (req: Request) => {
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
export const limit = (v: unknown) => Math.min(100, Math.max(1, Math.floor(Number(v) || 25)));
export const offset = (v: unknown) => Math.max(0, Math.floor(Number(v) || 0));
const site = (v: unknown) => (v === 'web' || v === 'app' ? v : null);

/** Zona horaria de quien mira el panel, para partir los días donde los parte su reloj. */
export const tz = (v: unknown) => {
  try { return new Intl.DateTimeFormat('en', { timeZone: String(v) }).resolvedOptions().timeZone; } catch { return 'UTC'; }
};
const text = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 100) || null : null);

/** Las listas paginadas del panel ({ total, rows }): una función de la base por tipo de lista. */
const LISTS: Record<string, [string, (b: Record<string, unknown>) => Record<string, unknown>]> = {
  visitors: ['admin_visitors', (b) => ({
    p_days: days(b.days), site_: site(b.site), p_q: typeof b.q === 'string' ? b.q.trim().slice(0, 100) : null,
    p_sort: ['last', 'pv', 'time', 'first'].includes(String(b.sort)) ? b.sort : 'last', p_limit: limit(b.limit), p_offset: offset(b.offset),
  })],
  visits: ['admin_visits', (b) => ({ p_days: days(b.days), site_: site(b.site), p_limit: limit(b.limit), p_offset: offset(b.offset) })],
  sessions: ['admin_sessions', (b) => ({ p_days: days(b.days), p_tz: tz(b.tz), site_: site(b.site), p_q: text(b.q), p_bots: b.bots === true, p_limit: limit(b.limit), p_offset: offset(b.offset) })],
  views: ['admin_views', (b) => ({ p_days: days(b.days), p_tz: tz(b.tz), site_: site(b.site), p_q: text(b.q), p_bots: b.bots === true, p_limit: limit(b.limit), p_offset: offset(b.offset) })],
  visitor_list: ['admin_visitor_list', (b) => ({
    p_days: days(b.days), p_tz: tz(b.tz), site_: site(b.site), p_q: text(b.q),
    p_sort: ['last', 'pv', 'time', 'first'].includes(String(b.sort)) ? b.sort : 'last', p_limit: limit(b.limit), p_offset: offset(b.offset),
  })],
  // Personas: con board, las primeras de cada etapa; sin él, la lista completa.
  people: ['admin_people', (b) => ({
    p_days: days(b.days), p_tz: tz(b.tz), p_q: text(b.q), p_filter: String(b.filter ?? 'all'),
    p_stage: Number.isInteger(b.stage) && Number(b.stage) >= 0 && Number(b.stage) <= 4 ? b.stage : null,
    p_board: b.board === true, p_limit: limit(b.limit), p_offset: offset(b.offset),
  })],
  activity: ['admin_activity', (b) => ({ p_days: days(b.days), p_limit: limit(b.limit), p_offset: offset(b.offset) })],
  emails: ['admin_email_list', (b) => ({ p_days: days(b.days), p_problems: b.problems === true, p_limit: limit(b.limit), p_offset: offset(b.offset) })],
  api_errors: ['admin_api_errors', (b) => ({ p_days: days(b.days), p_limit: limit(b.limit), p_offset: offset(b.offset) })],
  alerts: ['admin_alert_list', (b) => ({ p_acked: b.acked === true, p_limit: limit(b.limit), p_offset: offset(b.offset) })],
  audit: ['admin_audit_list', (b) => ({ p_limit: limit(b.limit), p_offset: offset(b.offset) })],
};

/** POST /api/admin/list { kind, ...filtros, limit, offset } */
export async function adminList(req: Request) {
  await requireAdmin(req);
  const body = await readJson<Record<string, unknown>>(req);
  const list = LISTS[String(body.kind)];
  if (!list) throw new HttpError(400, 'invalid_list');
  const { data, error } = await supabaseAdmin().rpc(list[0], list[1](body));
  if (error) throw new HttpError(500, 'admin_query_failed', error.message);
  return json(data);
}

/** POST /api/admin/visitor { id, limit, offset }: la ficha de un visitante con su línea de tiempo paginada. */
export async function adminVisitor(req: Request) {
  await requireAdmin(req);
  const b = await readJson<{ id?: string; limit?: number; offset?: number }>(req);
  if (!isUuid(b.id)) throw new HttpError(400, 'invalid_visitor');
  const { data, error } = await supabaseAdmin().rpc('admin_visitor', { vid: b.id, p_limit: limit(b.limit), p_offset: offset(b.offset) });
  if (error) throw new HttpError(500, 'admin_query_failed', error.message);
  return json(data);
}

export const adminUser = async (req: Request) => {
  await requireAdmin(req);
  const { id } = await readJson<{ id?: string }>(req);
  if (!isUuid(id)) throw new HttpError(400, 'invalid_user');
  const [{ data, error }, { data: au }] = await Promise.all([supabaseAdmin().rpc('admin_user', { uid: id }), supabaseAdmin().auth.admin.getUserById(id)]);
  if (error) throw new HttpError(500, 'admin_query_failed', error.message);
  // Motivo y fecha de la suspensión (se guardan en app_metadata al suspender).
  const out = data as { user?: Record<string, unknown> | null };
  if (out.user) out.user.suspension = au.user?.app_metadata?.suspension ?? null;
  return json(out);
};

/** POST /api/admin/faces { tz }: quién vino hoy y ayer, en la hora de su última página. */
export const adminFaces = reader('admin_faces', (b) => ({ p_tz: tz(b.tz) }));

/** POST /api/admin/person { id, tz, kind?, limit, offset }: la ficha de una cuenta o de un visitante. */
export async function adminPerson(req: Request) {
  await requireAdmin(req);
  const b = await readJson<Record<string, unknown>>(req);
  if (!isUuid(b.id)) throw new HttpError(400, 'invalid_person');
  const kind = ['web', 'editor', 'account', 'error', 'mail', 'plan'].includes(String(b.kind)) ? b.kind : null;
  const { data, error } = await supabaseAdmin().rpc('admin_person', { p_id: b.id, p_tz: tz(b.tz), p_kind: kind, p_limit: limit(b.limit), p_offset: offset(b.offset) });
  if (error) throw new HttpError(500, 'admin_query_failed', error.message);
  const out = data as { id: string | null; account: { id: string; suspension?: unknown } | null; rows?: { kind: string; data: Record<string, unknown> }[] };
  if (!out.id) throw new HttpError(404, 'person_not_found');
  if (out.account) {
    const { data: au } = await supabaseAdmin().auth.admin.getUserById(out.account.id);
    out.account.suspension = au.user?.app_metadata?.suspension ?? null;
  }
  for (const r of out.rows ?? []) if (r.kind === 'mail') r.data.subject = hideCode(r.data.subject);
  return json(out);
}

/** POST /api/admin/note { id, body }: la nota del equipo sobre una cuenta (vacía, se borra). */
export async function saveNote(req: Request) {
  const a = await requireAdmin(req);
  const b = await readJson<{ id?: string; body?: string }>(req);
  if (!isUuid(b.id)) throw new HttpError(400, 'invalid_user');
  const body = typeof b.body === 'string' ? b.body.trim().slice(0, 4000) : '';
  const notes = supabaseAdmin().from('admin_notes');
  const { error } = body
    ? await notes.upsert({ user_id: b.id, body, updated_at: new Date().toISOString(), updated_by: a.id })
    : await notes.delete().eq('user_id', b.id);
  if (error) throw new HttpError(500, 'note_failed', error.message);
  return json({ ok: true });
}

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
  const b = await readJson<{ workspaceId?: string; plan?: string; until?: string | null; seats?: number; note?: string; teamName?: string; notify?: boolean }>(req);
  if (!isUuid(b.workspaceId)) throw new HttpError(400, 'invalid_workspace');
  const db = supabaseAdmin();
  let { data: ws } = await db.from('workspaces').select('id, kind, name, seats, owner_id').eq('id', b.workspaceId).maybeSingle<{ id: string; kind: string; name: string; seats: number; owner_id: string }>();
  if (!ws) throw new HttpError(404, 'workspace_not_found');
  let until: string | null = null;
  if (b.until) {
    const t = Date.parse(b.until);
    if (!Number.isFinite(t) || t <= Date.now()) throw new HttpError(400, 'invalid_until');
    until = new Date(t).toISOString();
  }
  // Team se otorga a un equipo; desde el espacio Personal se le crea uno nuevo (como al contratarlo).
  const plan = b.plan === 'team' || ws.kind === 'team' ? 'team' : 'pro';
  if (plan === 'team' && ws.kind === 'personal') {
    const name = (typeof b.teamName === 'string' && b.teamName.trim()) || 'Mi equipo';
    const { data: team, error: te } = await db.from('workspaces').insert({ kind: 'team', name: name.slice(0, 80), owner_id: ws.owner_id, seats: 2 }).select('id, kind, name, seats, owner_id').single();
    if (te || !team) throw new HttpError(500, 'grant_failed', te?.message);
    const { error: me } = await db.from('workspace_members').insert({ workspace_id: team.id, user_id: ws.owner_id, role: 'owner' });
    if (me) throw new HttpError(500, 'grant_failed', me.message);
    ws = team as typeof ws;
  }
  const seats = plan === 'team' ? Math.min(500, Math.max(2, Math.floor(Number(b.seats) || ws!.seats || 2))) : 1;
  const note = typeof b.note === 'string' ? b.note.trim().slice(0, 300) || null : null;
  const { data, error } = await db.from('plan_grants').insert({ workspace_id: ws!.id, plan, seats, expires_at: until, note, granted_by: a.id }).select('id').single();
  if (error) throw new HttpError(500, 'grant_failed', error.message);
  await audit(a, 'grant_plan', ws!.id, { plan, seats, until, note, workspace: ws!.name, notify: b.notify !== false });
  // Aviso al dueño, como el de un plan pagado (si falla el correo, el plan ya quedó).
  let notified = false;
  if (b.notify !== false) {
    const { data: o } = await db.auth.admin.getUserById(ws!.owner_id);
    if (o.user?.email) {
      const mail = planGrantedEmail({ to: o.user.email, plan, workspace: ws!.name, seats, until: until ? new Date(until) : null, note, appUrl: env.appUrl, lang: localeOf(o.user.user_metadata?.locale) });
      notified = await sendEmail({ to: o.user.email, ...mail, tags: [{ name: 'type', value: 'plan_granted' }], idempotencyKey: `plan-granted-${data.id}` }).then(() => true, (e) => { console.error('[admin] grant email', e); return false; });
    }
  }
  return json({ id: data.id, plan, seats, until, workspaceId: ws!.id, notified });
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

/** POST /api/admin/user/ban { id, ban, hours?, reason?, notify? }: suspende (no puede entrar ni usar la API, y se
 *  cierran sus sesiones) por unas horas o hasta reactivarla, o la reactiva. No se borra ni se toca nada de lo suyo. */
export async function banUser(req: Request) {
  const a = await requireAdmin(req);
  const b = await readJson<{ id?: string; ban?: boolean; hours?: number | null; reason?: string; notify?: boolean }>(req);
  const u = await targetUser(a, b.id);
  const db = supabaseAdmin();
  const hours = b.ban && b.hours ? Math.min(24 * 3650, Math.max(1, Math.floor(Number(b.hours)))) : null;
  const until = b.ban ? (hours ? new Date(Date.now() + hours * 3600_000) : null) : null;
  const reason = b.ban && typeof b.reason === 'string' ? b.reason.trim().slice(0, 300) || null : null;
  const { error } = await db.auth.admin.updateUserById(u.id, {
    ban_duration: b.ban ? `${hours ?? 876000}h` : 'none',
    // El motivo y hasta cuándo, para el panel (app_metadata se combina: no toca mfa_email ni lo demás).
    app_metadata: { suspension: b.ban ? { at: new Date().toISOString(), until: until?.toISOString() ?? null, reason, by: a.email } : null },
  });
  if (error) throw new HttpError(500, 'ban_failed', error.message);
  if (b.ban) await db.rpc('admin_sign_out', { uid: u.id });
  await audit(a, b.ban ? 'ban_user' : 'unban_user', u.id, { email: u.email, until: until?.toISOString() ?? null, reason });
  let notified = false;
  if (b.notify !== false && u.email) {
    const lang = localeOf(u.user_metadata?.locale);
    const mail = b.ban ? accountSuspendedEmail({ to: u.email, until, reason, lang }) : accountRestoredEmail({ to: u.email, appUrl: env.appUrl, lang });
    notified = await sendEmail({ to: u.email, ...mail, tags: [{ name: 'type', value: b.ban ? 'account_suspended' : 'account_restored' }] })
      .then(() => true, (e) => { console.error('[admin] ban email', e); return false; });
  }
  return json({ ok: true, until: until?.toISOString() ?? null, notified });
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
  const searchAccess = googleReady() ? await googleAccess() : null;
  return json({
    settings: Object.fromEntries((data ?? []).map((r) => [r.key, r.value])),
    health: {
      db_ms: dbMs, env: process.env.VERCEL_ENV ?? 'development', region: process.env.VERCEL_REGION ?? null,
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
      search_email: googleReady() ? googleEmail() : null,
      integrations: {
        stripe: has('STRIPE_SECRET_KEY'), stripe_live: /^(sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY ?? ''), stripe_webhook: has('STRIPE_WEBHOOK_SECRET'),
        resend: has('RESEND_API_KEY'), resend_webhook: has('RESEND_WEBHOOK_SECRET'), ipinfo: has('IPINFO_TOKEN'),
        sentry: has('SENTRY_PANEL_TOKEN'), search: googleReady(), search_access: searchAccess !== false,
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
