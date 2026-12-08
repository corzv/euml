// Webhook de Stripe: la única fuente de verdad del plan de cada espacio.
// Verifica la firma, ignora eventos repetidos y copia el estado de la suscripción al espacio.
import Stripe from 'stripe';
import { PRICE_KEYS, stripeClient, supabaseAdmin } from '../clients.js';
import { env, HttpError } from '../env.js';
import { json } from '../http.js';
import { sendEmail } from '../email.js';
import { localeOf, paymentFailedEmail, planActiveEmail } from '../emails/platform.js';

const crypto = Stripe.createSubtleCryptoProvider();
/** Estados en los que la suscripción da el plan (past_due: Stripe sigue reintentando el cobro). */
const GRANTS = ['active', 'trialing', 'past_due'];
const HANDLED = new Set(['checkout.session.completed', 'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted', 'invoice.payment_failed']);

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
      if (s.mode === 'subscription' && typeof s.subscription === 'string') {
        const sub = await stripeClient().subscriptions.retrieve(s.subscription);
        const workspaceId = await sync(sub, s.client_reference_id);
        await notify(() => planActivated(workspaceId, sub, event.id));
      }
    } else if (event.type === 'invoice.payment_failed') {
      await notify(() => paymentFailed(event.data.object as Stripe.Invoice, event.id));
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
async function sync(sub: Stripe.Subscription, fallbackWorkspace: string | null): Promise<string> {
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
    // Lo que dice el cobro; el plan efectivo (plan, seats) lo calcula la base con los planes otorgados desde el panel.
    billing_plan: live ? paid : 'free',
    billing_seats: live && paid === 'team' ? Math.max(1, item?.quantity ?? 1) : undefined,
    stripe_customer_id: customer,
    stripe_subscription_id: sub.status === 'canceled' ? null : sub.id,
    subscription_status: sub.status,
    current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    cancel_at_period_end: sub.cancel_at_period_end,
  }).eq('id', workspaceId);
  if (error) throw new HttpError(500, 'workspace_update_failed', error.message);
  return workspaceId;
}

// ---------------------------------------------------------------- correos de cobro

/** Un correo que falla no debe tumbar el webhook (Stripe lo reintentaría y repetiría el cambio de plan). */
async function notify(send: () => Promise<unknown>) {
  try { await send(); } catch (e) { console.error('[stripe-webhook] email', e); }
}

/** Dueño del espacio: a quien le llegan los avisos de cobro. */
async function owner(workspaceId: string) {
  const db = supabaseAdmin();
  const { data: ws } = await db.from('workspaces').select('name, kind, owner_id, seats').eq('id', workspaceId).single<{ name: string; kind: string; owner_id: string; seats: number }>();
  if (!ws) return null;
  const { data } = await db.auth.admin.getUserById(ws.owner_id);
  // Los avisos van en su idioma (el editor lo guarda también en user_metadata.locale).
  return data.user?.email ? { email: data.user.email, ws, lang: localeOf(data.user.user_metadata?.locale) } : null;
}

async function planActivated(workspaceId: string, sub: Stripe.Subscription, eventId: string) {
  const o = await owner(workspaceId);
  const item = sub.items.data[0];
  const plan = item?.price.lookup_key === PRICE_KEYS.team ? 'team' : item?.price.lookup_key === PRICE_KEYS.pro ? 'pro' : null;
  if (!o || !plan || !item) return;
  const seats = Math.max(1, item.quantity ?? 1);
  const mail = planActiveEmail({
    to: o.email, plan, workspace: o.ws.name, seats, amount: (item.price.unit_amount ?? 0) * seats, currency: item.price.currency,
    nextCharge: item.current_period_end ? new Date(item.current_period_end * 1000) : null, appUrl: env.appUrl, lang: o.lang,
  });
  await sendEmail({ sender: 'billing', to: o.email, ...mail, tags: [{ name: 'type', value: 'plan_active' }], idempotencyKey: `plan-active-${eventId}` });
}

async function paymentFailed(invoice: Stripe.Invoice, eventId: string) {
  const customer = typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id;
  if (!customer) return;
  const { data: ws } = await supabaseAdmin().from('workspaces').select('id, plan').eq('stripe_customer_id', customer).maybeSingle<{ id: string; plan: string }>();
  // Solo renovaciones de un plan que ya estaba activo (el primer cobro lo resuelve Checkout en pantalla).
  if (!ws || ws.plan === 'free' || invoice.billing_reason === 'subscription_create') return;
  const o = await owner(ws.id);
  if (!o) return;
  // La tarjeta, si Stripe la tiene a mano (solo para decir "termina en 4242").
  let card: string | null = null;
  try {
    const methods = await stripeClient().paymentMethods.list({ customer, type: 'card', limit: 1 });
    card = methods.data[0]?.card?.last4 ?? null;
  } catch { /* sin tarjeta visible */ }
  const mail = paymentFailedEmail({
    to: o.email, plan: o.ws.kind === 'team' ? 'team' : 'pro', workspace: o.ws.name, amount: invoice.amount_due, currency: invoice.currency,
    attempted: new Date(invoice.created * 1000), nextAttempt: invoice.next_payment_attempt ? new Date(invoice.next_payment_attempt * 1000) : null,
    card, manageUrl: `${env.appUrl}/?s=settings`, lang: o.lang,
  });
  await sendEmail({ sender: 'billing', to: o.email, ...mail, tags: [{ name: 'type', value: 'payment_failed' }], idempotencyKey: `payment-failed-${eventId}` });
}
