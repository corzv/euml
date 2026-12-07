// Deja Stripe listo para eUML: productos, precios, portal de facturación y (opcional) el webhook de producción.
// Se puede correr las veces que haga falta: busca por lookup key y metadata antes de crear, así no duplica nada.
//
//   node --env-file=.env scripts/stripe-setup.mjs                       # modo prueba (sk_test_…)
//   node --env-file=.env.live scripts/stripe-setup.mjs                  # en vivo (sk_live_… o rk_live_…, en .env.live)
//   node --env-file=.env.live scripts/stripe-setup.mjs --webhook https://app.euml.dev/api/stripe/webhook
//
// Necesita STRIPE_SECRET_KEY. Con --webhook imprime el secreto de firma (whsec_…) para ponerlo en Vercel.
import Stripe from 'stripe';

const key = process.env.STRIPE_SECRET_KEY;
if (!key) { console.error('Falta STRIPE_SECRET_KEY (usa node --env-file=.env).'); process.exit(1); }
const stripe = new Stripe(key);
const live = /^(sk|rk)_live_/.test(key); // llave secreta o restringida de la cuenta en vivo
const webhookUrl = process.argv.includes('--webhook') ? process.argv[process.argv.indexOf('--webhook') + 1] : null;

// Los precios están en la página de precios (apps/web/src/pages/pricing.astro): Pro $8 USD al mes, Team $12 USD por persona.
const PLANS = [
  { lookup: 'euml_pro_monthly', product: 'euml_pro', name: 'eUML Pro Personal', description: 'Diagramas ilimitados en la nube, exportar PNG, SVG y PDF y documentación generada.', amount: 800, seat: false },
  { lookup: 'euml_team_seat_monthly', product: 'euml_team', name: 'eUML Team', description: 'Todo lo de Pro, con espacios compartidos, invitaciones y permisos. Por persona, desde 2.', amount: 1200, seat: true },
];

// El producto se encuentra por su precio (lookup key) o recorriendo la lista. No con products.search: la búsqueda tarda
// en ver lo recién creado y volvería a crearlo en la siguiente corrida.
async function ensureProduct(p) {
  const priced = (await stripe.prices.list({ lookup_keys: [p.lookup], limit: 1 })).data[0];
  if (priced) return stripe.products.retrieve(typeof priced.product === 'string' ? priced.product : priced.product.id);
  for await (const prod of stripe.products.list({ limit: 100, active: true })) if (prod.metadata?.euml_product === p.product) return prod;
  return stripe.products.create({ name: p.name, description: p.description, metadata: { euml_product: p.product }, tax_code: 'txcd_10103001' });
}

async function ensurePrice(p, product) {
  const found = await stripe.prices.list({ lookup_keys: [p.lookup], limit: 1 });
  const cur = found.data[0];
  if (cur && cur.unit_amount === p.amount && cur.currency === 'usd' && cur.recurring?.interval === 'month' && cur.active) return cur;
  // Si cambió el monto se crea uno nuevo y la lookup key pasa a él (transfer_lookup_key); el viejo queda para quien ya paga.
  return stripe.prices.create({
    product: product.id, currency: 'usd', unit_amount: p.amount, recurring: { interval: 'month', usage_type: 'licensed' },
    lookup_key: p.lookup, transfer_lookup_key: true, tax_behavior: 'exclusive', nickname: p.name,
    metadata: { euml_plan: p.seat ? 'team' : 'pro' },
  });
}

async function ensurePortal(products) {
  const config = {
    business_profile: { headline: 'eUML: administra tu plan, tu tarjeta y tus facturas.' },
    features: {
      customer_update: { enabled: true, allowed_updates: ['email', 'name', 'address', 'tax_id'] },
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: { enabled: true, mode: 'at_period_end', cancellation_reason: { enabled: true, options: ['too_expensive', 'missing_features', 'switched_service', 'unused', 'other'] } },
      // Team puede cambiar el número de asientos desde el portal; cambiar de plan se hace desde el editor.
      subscription_update: {
        enabled: true, default_allowed_updates: ['quantity'], proration_behavior: 'create_prorations',
        products: products.filter((x) => x.seat).map((x) => ({ product: x.productId, prices: [x.priceId] })),
      },
    },
    metadata: { euml: 'portal' },
  };
  // El portal abre con la configuración predeterminada de la cuenta: se actualiza esa (o la nuestra, o se crea la primera).
  const list = await stripe.billingPortal.configurations.list({ limit: 20 });
  const target = list.data.find((c) => c.is_default) ?? list.data.find((c) => c.metadata?.euml === 'portal');
  return target ? stripe.billingPortal.configurations.update(target.id, config) : stripe.billingPortal.configurations.create(config);
}

async function ensureWebhook(url) {
  const events = ['checkout.session.completed', 'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted', 'invoice.payment_failed'];
  const list = await stripe.webhookEndpoints.list({ limit: 100 });
  const mine = list.data.find((w) => w.url === url);
  if (mine) {
    await stripe.webhookEndpoints.update(mine.id, { enabled_events: events });
    return { endpoint: mine, secret: null };
  }
  const endpoint = await stripe.webhookEndpoints.create({ url, enabled_events: events, description: 'eUML: planes y asientos' });
  return { endpoint, secret: endpoint.secret };
}

console.log(`Stripe en modo ${live ? 'VIVO' : 'prueba'}\n`);
const done = [];
for (const p of PLANS) {
  const product = await ensureProduct(p);
  const price = await ensurePrice(p, product);
  done.push({ ...p, productId: product.id, priceId: price.id });
  console.log(`  ${p.name.padEnd(20)} ${product.id}  ${price.id}  $${(p.amount / 100).toFixed(2)} USD/mes${p.seat ? ' por asiento' : ''}  (${p.lookup})`);
}
const portal = await ensurePortal(done);
console.log(`  Portal de facturación ${portal.id}${portal.is_default ? ' (predeterminado)' : ''}`);
if (webhookUrl) {
  const { endpoint, secret } = await ensureWebhook(webhookUrl);
  console.log(`  Webhook ${endpoint.id} → ${webhookUrl}`);
  console.log(secret ? `\n  STRIPE_WEBHOOK_SECRET=${secret}\n  (guárdalo en las variables de Vercel; Stripe no lo vuelve a mostrar)` : '  (ya existía; su secreto está en el dashboard de Stripe)');
}
console.log('\nListo.');
