// Secciones del panel que cruzan la base con otros servicios: Tráfico con Search Console, Ingresos con Stripe,
// Salud con Sentry y Correos con el contenido que mandó la plataforma. Todo es de lectura, menos reenviar un correo.
import type Stripe from 'stripe';
import { stripeClient, supabaseAdmin } from '../clients.js';
import { sendEmail } from '../email.js';
import {
  accountRestoredEmail, accountSuspendedEmail, emailCodeEmail, emailMfaChangedEmail, invitationEmail, localeOf, paymentFailedEmail, planActiveEmail, planGrantedEmail,
} from '../emails/platform.js';
import { env, HttpError } from '../env.js';
import { googleReady, searches } from '../google.js';
import { hideCode } from '../hide-code.js';
import { isUuid, json, readJson } from '../http.js';
import { issue, issues, sentryReady } from '../sentry-read.js';
import { audit, days, limit, offset, reader, requireAdmin, tz } from './admin.js';

export const adminCrowd = reader('admin_crowd', (b) => ({ p_days: Math.min(90, days(b.days)) }));
export const adminProduct = reader('admin_product', (b) => ({ p_days: days(b.days) }));

/** Cuentas por id: el nombre y el correo con los que el panel pinta a cada persona. */
async function accounts(ids: string[]) {
  const list = [...new Set(ids.filter(isUuid))];
  if (!list.length) return new Map<string, { user_id: string; email: string | null; name: string | null }>();
  const db = supabaseAdmin();
  const [{ data: names }, users] = await Promise.all([
    db.from('profiles').select('id, name').in('id', list), Promise.all(list.map((id) => db.auth.admin.getUserById(id))),
  ]);
  const name = new Map((names ?? []).map((n) => [n.id as string, n.name as string | null]));
  return new Map(users.flatMap(({ data }) => (data.user ? [[data.user.id, { user_id: data.user.id, email: data.user.email ?? null, name: name.get(data.user.id) ?? null }] as const] : [])));
}

/** Una integración: conectada con sus datos, sin conectar o con el error que dio. Nunca tumba la sección. */
async function part<T>(on: boolean, run: () => Promise<T>): Promise<{ state: 'ok'; data: T } | { state: 'off' } | { state: 'error'; error: string; message: string }> {
  if (!on) return { state: 'off' };
  try { return { state: 'ok', data: await run() }; } catch (e) {
    console.error('[admin] integration', e instanceof Error ? e.message : e);
    return { state: 'error', error: e instanceof HttpError ? e.code : 'failed', message: e instanceof HttpError ? e.message : 'No respondió.' };
  }
}

/** POST /api/admin/search { days } */
export async function adminSearch(req: Request) {
  await requireAdmin(req);
  const b = await readJson<{ days?: number }>(req);
  return json(await part(googleReady(), () => searches(Math.min(90, days(b.days)))));
}

// ---------------------------------------------------------------- ingresos

interface Account { user_id: string; customers: string[] }
const at = (s: number | null | undefined) => (s ? new Date(s * 1000).toISOString() : null);
const customerId = (c: string | { id: string } | null) => (typeof c === 'string' ? c : c?.id ?? null);

/** Suscripciones y facturas de las cuentas de eUML (la cuenta de Stripe puede tener clientes de otras cosas). */
async function billing(people: Account[]) {
  const owner = new Map(people.flatMap((p) => p.customers.map((c) => [c, p.user_id] as const)));
  const mine = (c: Parameters<typeof customerId>[0]) => owner.get(customerId(c) ?? '') ?? null;
  const [subs, invoices] = await Promise.all([
    stripeClient().subscriptions.list({ status: 'all', limit: 100 }), stripeClient().invoices.list({ limit: 100, created: { gte: Math.floor(Date.now() / 1000) - 180 * 86400 } }),
  ]);
  const monthly = (s: Stripe.Subscription) => s.items.data.reduce((n, i) => n + ((i.price.unit_amount ?? 0) * (i.quantity ?? 1)) / (i.price.recurring?.interval === 'year' ? 12 : 1), 0);
  return {
    live: !/^(sk|rk)_test_/.test(env.stripeSecretKey),
    subscriptions: subs.data.flatMap((s) => {
      const user_id = mine(s.customer);
      return user_id ? [{ id: s.id, user_id, status: s.status, cents: Math.round(monthly(s)), seats: s.items.data[0]?.quantity ?? 1, started_at: at(s.start_date), ended_at: at(s.ended_at ?? s.canceled_at),
        next_at: at(s.items.data[0]?.current_period_end), cancels: s.cancel_at_period_end }] : [];
    }),
    invoices: invoices.data.flatMap((i) => {
      const user_id = mine(i.customer);
      return user_id && i.amount_due > 0 ? [{ id: i.id, user_id, status: i.status, cents: i.amount_due, paid: i.amount_paid, currency: i.currency, at: at(i.created), attempts: i.attempt_count, retry_at: at(i.next_payment_attempt) }] : [];
    }),
  };
}

/** POST /api/admin/revenue {} */
export async function adminRevenue(req: Request) {
  await requireAdmin(req);
  const { data, error } = await supabaseAdmin().rpc('admin_revenue');
  if (error) throw new HttpError(500, 'admin_query_failed', error.message);
  const people = (data ?? []) as Account[];
  return json({ people: people.map(({ customers, ...p }) => ({ ...p, customer: customers.length > 0 })), stripe: await part(!!process.env.STRIPE_SECRET_KEY, () => billing(people)) });
}

// ---------------------------------------------------------------- salud

/** POST /api/admin/health { tz } */
export async function adminHealth(req: Request) {
  await requireAdmin(req);
  const b = await readJson<{ tz?: string }>(req);
  const db = supabaseAdmin();
  const probe = async (url: string) => {
    const t0 = performance.now();
    try { const r = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(6000) }); return { ok: r.status < 500, ms: Math.round(performance.now() - t0) }; } catch { return { ok: false, ms: null }; }
  };
  const t0 = performance.now();
  const [read, site, editor, stripe, sentry] = await Promise.all([
    db.rpc('admin_health', { p_tz: tz(b.tz) }).then((r) => ({ ...r, ms: Math.round(performance.now() - t0) })),
    probe('https://euml.dev/'), probe('https://app.euml.dev/'),
    db.from('stripe_events').select('type, received_at').order('received_at', { ascending: false }).limit(1).then(({ data }) => data?.[0] ?? null),
    part(sentryReady(), issues),
  ]);
  if (read.error) throw new HttpError(500, 'admin_query_failed', read.error.message);
  return json({ ...(read.data as object), db_ms: read.ms, site, editor, stripe_last: stripe, stripe_on: !!process.env.STRIPE_SECRET_KEY, resend_on: !!process.env.RESEND_API_KEY, sentry });
}

/** POST /api/admin/issue { id }: un error de Sentry por dentro, con las cuentas a las que les pasó. */
export async function adminIssue(req: Request) {
  await requireAdmin(req);
  const { id } = await readJson<{ id?: string }>(req);
  if (!/^\d{1,20}$/.test(id ?? '')) throw new HttpError(400, 'invalid_issue');
  if (!sentryReady()) throw new HttpError(400, 'sentry_off');
  const out = await issue(id!);
  return json({ ...out, users: [...(await accounts(out.users)).values()] });
}

// ---------------------------------------------------------------- correos

interface MailRow { id: string; subject?: string | null; to_email: string | null; user_id?: string | null }
/** POST /api/admin/mailbox { days, problems, type, limit, offset }: la lista con la cuenta de cada destinatario. */
export async function adminMailbox(req: Request) {
  await requireAdmin(req);
  const b = await readJson<Record<string, unknown>>(req);
  const db = supabaseAdmin();
  const [{ data, error }, { data: users }] = await Promise.all([
    db.rpc('admin_email_list', { p_days: days(b.days), p_problems: b.problems === true, p_limit: limit(b.limit), p_offset: offset(b.offset) }), db.auth.admin.listUsers({ perPage: 1000 }),
  ]);
  if (error) throw new HttpError(500, 'admin_query_failed', error.message);
  const out = data as { total: number; rows: MailRow[] };
  const byMail = new Map(users.users.map((u) => [u.email?.toLowerCase(), u.id]));
  const ids = out.rows.map((r) => byMail.get(r.to_email?.toLowerCase()) ?? null);
  const known = await accounts(ids.filter((x): x is string => !!x));
  return json({ total: out.total, rows: out.rows.map((r, i) => ({ ...r, subject: hideCode(r.subject), person: known.get(ids[i] ?? '') ?? null })) });
}

/** POST /api/admin/mail { id }: lo que decía un correo, si se guardó. */
export async function adminMail(req: Request) {
  await requireAdmin(req);
  const { id } = await readJson<{ id?: string }>(req);
  if (!id || id.length > 80) throw new HttpError(400, 'invalid_email_id');
  const { data } = await supabaseAdmin().from('email_bodies').select('html, text').eq('id', id).maybeSingle();
  return json({ body: data ?? null });
}

/** POST /api/admin/mail/resend { id }: vuelve a mandar un correo guardado a la misma dirección. */
export async function resendMail(req: Request) {
  const a = await requireAdmin(req);
  const { id } = await readJson<{ id?: string }>(req);
  if (!id || id.length > 80) throw new HttpError(400, 'invalid_email_id');
  const db = supabaseAdmin();
  const [{ data: row }, { data: body }] = await Promise.all([
    db.from('email_log').select('to_email, subject, sender, type').eq('id', id).maybeSingle(), db.from('email_bodies').select('html, text').eq('id', id).maybeSingle(),
  ]);
  if (!row?.to_email || !body) throw new HttpError(404, 'email_not_stored');
  const sent = await sendEmail({
    sender: row.sender === 'billing' ? 'billing' : 'notifications', to: row.to_email as string, subject: (row.subject as string) ?? 'eUML', html: body.html as string, text: (body.text as string) ?? undefined,
    tags: row.type ? [{ name: 'type', value: row.type as string }] : [],
  });
  await audit(a, 'resend_email', sent, { to: row.to_email, type: row.type, from: id });
  return json({ ok: true, id: sent });
}

/** POST /api/admin/templates { lang }: cada plantilla con datos de muestra, tal como la manda la plataforma. */
export async function adminTemplates(req: Request) {
  await requireAdmin(req);
  const { lang: raw } = await readJson<{ lang?: string }>(req);
  const lang = localeOf(raw), to = 'persona@example.com', appUrl = env.appUrl, day = (n: number) => new Date(Date.now() + n * 86400_000);
  const all = {
    payment_failed: paymentFailedEmail({ to, plan: 'team', workspace: 'Estudio Norte', amount: 3600, currency: 'usd', attempted: new Date(), nextAttempt: day(3), card: '4242', manageUrl: appUrl, lang }),
    plan_active: planActiveEmail({ to, plan: 'pro', workspace: 'Personal', seats: 1, amount: 800, currency: 'usd', nextCharge: day(30), appUrl, lang }),
    team_invite: invitationEmail({ to, inviter: 'Valeria Soto', workspace: 'Estudio Norte', role: 'editor', members: 3, expires: day(7), link: appUrl, lang }),
    plan_granted: planGrantedEmail({ to, plan: 'pro', workspace: 'Personal', seats: 1, until: day(30), note: null, appUrl, lang }),
    mfa_email_signin: emailCodeEmail({ to, code: '000000', purpose: 'signin', minutes: 10, lang }),
    mfa_email_on: emailMfaChangedEmail({ to, on: true, appUrl, lang }),
    account_suspended: accountSuspendedEmail({ to, until: day(14), reason: null, lang }),
    account_restored: accountRestoredEmail({ to, appUrl, lang }),
  };
  return json({ rows: Object.entries(all).map(([type, m]) => ({ type, subject: m.subject, html: m.html, text: m.text })) });
}
