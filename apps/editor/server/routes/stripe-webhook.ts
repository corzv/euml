// Webhook de Stripe: la única fuente de verdad del plan de cada espacio.
// Verifica la firma, ignora eventos repetidos y copia el estado de la suscripción al espacio.
import Stripe from 'stripe';
import { PRICE_KEYS, stripeClient, supabaseAdmin } from '../clients.js';
import { env, HttpError } from '../env.js';
import { json } from '../http.js';

const crypto = Stripe.createSubtleCryptoProvider();
/** Estados en los que la suscripción da el plan (past_due: Stripe sigue reintentando el cobro). */
const GRANTS = ['active', 'trialing', 'past_due'];
const HANDLED = new Set(['checkout.session.completed', 'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted']);

/** POST /api/stripe/webhook */
export async function stripeWebhook(req: Request) {
  const signature = req.headers.get('stripe-signature');
  if (!signature) throw new HttpError(400, 'missing_signature');
  const raw = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripeClient().webhooks.constructEventAsync(raw, signature, env.stripeWebhookSecret, undefined, crypto);
  } catch {
    throw new HttpError(400, 'invalid_signature');
  }
  if (!HANDLED.has(event.type)) return json({ received: true, ignored: event.type });

  // Idempotencia: si ya se procesó, se responde bien sin repetir.
  const db = supabaseAdmin();
  const { error: dup } = await db.from('stripe_events').insert({ id: event.id, type: event.type });
  if (dup?.code === '23505') return json({ received: true, duplicate: true });
  if (dup) throw new HttpError(500, 'event_log_failed', dup.message);

  try {
    if (event.type === 'checkout.session.completed') {
      const s = event.data.object as Stripe.Checkout.Session;
      if (s.mode === 'subscription' && typeof s.subscription === 'string') await sync(await stripeClient().subscriptions.retrieve(s.subscription), s.client_reference_id);
    } else {
      // Se vuelve a leer la suscripción: los eventos pueden llegar en desorden y así siempre queda el estado actual.
      const sub = event.data.object as Stripe.Subscription;
      await sync(event.type === 'customer.subscription.deleted' ? sub : await stripeClient().subscriptions.retrieve(sub.id), null);
    }
  } catch (e) {
    // Si falla, se borra la marca para que el reintento de Stripe lo procese.
    await db.from('stripe_events').delete().eq('id', event.id);
    throw e;
  }
  return json({ received: true });
}

/** Copia la suscripción al espacio: plan, estado, asientos y fin del periodo. */
async function sync(sub: Stripe.Subscription, fallbackWorkspace: string | null) {
  const db = supabaseAdmin();
  const customer = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
  let workspaceId = sub.metadata?.workspace_id || fallbackWorkspace;
  if (!workspaceId) {
    const { data } = await db.from('workspaces').select('id').eq('stripe_customer_id', customer).maybeSingle();
    workspaceId = data?.id ?? null;
  }
  if (!workspaceId) throw new HttpError(500, 'workspace_unknown', `Suscripción ${sub.id} sin espacio`);

  const item = sub.items.data[0];
  const key = item?.price.lookup_key;
  const paid = key === PRICE_KEYS.team ? 'team' : key === PRICE_KEYS.pro ? 'pro' : null;
  const live = GRANTS.includes(sub.status) && paid !== null;
  const periodEnd = item?.current_period_end;

  const { error } = await db.from('workspaces').update({
    plan: live ? paid : 'free',
    seats: live && paid === 'team' ? Math.max(1, item?.quantity ?? 1) : undefined,
    stripe_customer_id: customer,
    stripe_subscription_id: sub.status === 'canceled' ? null : sub.id,
    subscription_status: sub.status,
    current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    cancel_at_period_end: sub.cancel_at_period_end,
  }).eq('id', workspaceId);
  if (error) throw new HttpError(500, 'workspace_update_failed', error.message);
}
