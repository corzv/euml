// Cobro con Stripe: Checkout para suscribirse, el portal para administrar la suscripción y los asientos de un equipo.
// El plan no se escribe aquí: lo escribe el webhook cuando Stripe confirma (routes/stripe-webhook.ts).
import { PRICE_KEYS, stripeClient, supabaseAdmin, type PaidPlan } from '../clients.js';
import { env, HttpError } from '../env.js';
import { isUuid, json, readJson, requireUser, roleIn } from '../http.js';

interface Workspace {
  id: string; kind: 'personal' | 'team'; name: string; owner_id: string; plan: 'free' | 'pro' | 'team'; seats: number;
  stripe_customer_id: string | null; stripe_subscription_id: string | null; subscription_status: string | null;
}
const LIVE = ['active', 'trialing', 'past_due'];
const MIN_TEAM_SEATS = 2;

/** El espacio, si quien llama lo administra (dueño o admin). */
async function adminWorkspace(req: Request, workspaceId: unknown) {
  const user = await requireUser(req);
  if (!isUuid(workspaceId)) throw new HttpError(400, 'invalid_workspace');
  const role = await roleIn(workspaceId, user.id);
  if (role !== 'owner' && role !== 'admin') throw new HttpError(403, 'not_admin');
  const { data, error } = await supabaseAdmin().from('workspaces').select('*').eq('id', workspaceId).single<Workspace>();
  if (error || !data) throw new HttpError(404, 'workspace_not_found');
  return { user, ws: data };
}

async function memberCount(workspaceId: string) {
  const { count } = await supabaseAdmin().from('workspace_members').select('user_id', { count: 'exact', head: true }).eq('workspace_id', workspaceId);
  return count ?? 0;
}

async function priceId(plan: PaidPlan) {
  const { data } = await stripeClient().prices.list({ lookup_keys: [PRICE_KEYS[plan]], active: true, limit: 1 });
  const id = data[0]?.id;
  if (!id) throw new HttpError(500, 'price_missing', `No existe el precio ${PRICE_KEYS[plan]} en Stripe. Corre scripts/stripe-setup.mjs.`);
  return id;
}

/** El cliente de Stripe del espacio; se crea la primera vez y se guarda. */
async function customerFor(ws: Workspace, email: string | undefined) {
  if (ws.stripe_customer_id) return ws.stripe_customer_id;
  const customer = await stripeClient().customers.create({
    email, name: ws.kind === 'team' ? ws.name : undefined, metadata: { workspace_id: ws.id },
  }, { idempotencyKey: `customer-${ws.id}` });
  await supabaseAdmin().from('workspaces').update({ stripe_customer_id: customer.id }).eq('id', ws.id);
  return customer.id;
}

/** POST /api/billing/checkout { workspaceId, plan: 'pro' | 'team', seats? } → { url } */
export async function checkout(req: Request) {
  const body = await readJson<{ workspaceId?: string; plan?: string; seats?: number }>(req);
  const { user, ws } = await adminWorkspace(req, body.workspaceId);
  const plan = body.plan as PaidPlan;
  if (plan !== 'pro' && plan !== 'team') throw new HttpError(400, 'invalid_plan');
  // Pro es para el espacio Personal; Team, para un equipo.
  if (plan === 'pro' && ws.kind !== 'personal') throw new HttpError(400, 'pro_is_personal');
  if (plan === 'team' && ws.kind !== 'team') throw new HttpError(400, 'team_needs_team');
  if (ws.stripe_subscription_id && LIVE.includes(ws.subscription_status ?? '')) throw new HttpError(409, 'already_subscribed');

  const members = plan === 'team' ? await memberCount(ws.id) : 1;
  const seats = plan === 'team' ? Math.max(MIN_TEAM_SEATS, members, Math.floor(Number(body.seats) || 0)) : 1;
  if (seats > 500) throw new HttpError(400, 'too_many_seats');

  const session = await stripeClient().checkout.sessions.create({
    mode: 'subscription',
    customer: await customerFor(ws, user.email),
    client_reference_id: ws.id,
    line_items: [{
      price: await priceId(plan), quantity: seats,
      ...(plan === 'team' ? { adjustable_quantity: { enabled: true, minimum: Math.max(MIN_TEAM_SEATS, members), maximum: 500 } } : {}),
    }],
    subscription_data: { metadata: { workspace_id: ws.id, plan } },
    metadata: { workspace_id: ws.id, plan },
    allow_promotion_codes: true,
    // Si un cupón deja el total en cero, no se pide tarjeta.
    payment_method_collection: 'if_required',
    billing_address_collection: 'auto',
    success_url: `${env.appUrl}/?s=settings&billing=success`,
    cancel_url: `${env.appUrl}/?s=settings&billing=cancel&plan=${plan}&ws=${ws.id}${plan === 'team' ? `&seats=${seats}` : ''}`,
  });
  return json({ url: session.url });
}

/** POST /api/billing/portal { workspaceId } → { url }: cambiar tarjeta, ver facturas, cancelar. */
export async function portal(req: Request) {
  const body = await readJson<{ workspaceId?: string }>(req);
  const { ws } = await adminWorkspace(req, body.workspaceId);
  if (!ws.stripe_customer_id) throw new HttpError(400, 'no_billing');
  const session = await stripeClient().billingPortal.sessions.create({ customer: ws.stripe_customer_id, return_url: `${env.appUrl}/?s=settings` });
  return json({ url: session.url });
}

/** POST /api/billing/seats { workspaceId, seats } → { seats }: más o menos asientos de un equipo, con prorrateo. */
export async function seats(req: Request) {
  const body = await readJson<{ workspaceId?: string; seats?: number }>(req);
  const { ws } = await adminWorkspace(req, body.workspaceId);
  if (ws.kind !== 'team' || !ws.stripe_subscription_id || !LIVE.includes(ws.subscription_status ?? '')) throw new HttpError(400, 'team_inactive');
  const members = await memberCount(ws.id);
  const want = Math.floor(Number(body.seats));
  if (!Number.isFinite(want) || want < Math.max(MIN_TEAM_SEATS, members) || want > 500) throw new HttpError(400, 'invalid_seats');
  const sub = await stripeClient().subscriptions.retrieve(ws.stripe_subscription_id);
  const item = sub.items.data[0];
  if (!item) throw new HttpError(500, 'subscription_without_items');
  await stripeClient().subscriptions.update(sub.id, { items: [{ id: item.id, quantity: want }], proration_behavior: 'create_prorations' });
  // El webhook confirma y guarda; aquí se adelanta para que la interfaz no espere.
  await supabaseAdmin().from('workspaces').update({ billing_seats: want }).eq('id', ws.id);
  return json({ seats: want });
}
